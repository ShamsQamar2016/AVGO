import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { otpRequestSchema, otpVerifySchema, telegramWebAppSchema, type AuthResponse } from '@avgo/shared';
import { and, count, desc, eq, gt, isNull, ne, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';
import { loginTokens, otpCodes, users } from '../db/schema';
import type { UserRow } from '../lib/auth';
import { AppError, badRequest, conflict, parse } from '../lib/errors';
import { validateInitData } from '../services/telegram-auth';
import { attachPhone, upsertTelegramUser } from '../services/users';

const HOUR_MS = 3600_000;
const DAY_MS = 24 * HOUR_MS;
const OTP_TTL_MS = 5 * 60_000;
const OTP_RESEND_SEC = 60;
const OTP_MAX_PER_HOUR = 5;
/** Codes one number can get in 24 hours: nobody can flood a stranger's phone with them. */
const OTP_MAX_PER_DAY = 10;
const OTP_MAX_ATTEMPTS = 5;
/** Admins hear that the daily SMS limit was reached at most this often. */
const SMS_LIMIT_ALERT_EVERY_MS = 12 * HOUR_MS;
const LOGIN_TOKEN_TTL_MS = 10 * 60_000;

export function authRoutes(app: FastifyInstance, ctx: AppContext) {
  const { db, config, tokens, map } = ctx;

  const hashCode = (phone: string, code: string) => createHmac('sha256', config.jwtSecret).update(`${phone}:${code}`).digest('hex');

  async function issue(user: UserRow): Promise<AuthResponse> {
    if (user.isBlocked) throw new AppError(403, 'BLOCKED', 'Account is blocked');
    return { token: await tokens.sign(user.id), user: map.user(user) };
  }

  let smsLimitAlertedAt = 0;

  app.post('/auth/otp/request', { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } } }, async (request) => {
    const { phone } = parse(otpRequestSchema, request.body);
    // The app store reviewers' number gets its fixed code and no SMS. The limits below still apply to it, so its
    // code cannot be guessed: at most 10 codes a day with 5 tries each.
    const review = config.review?.phone === phone ? config.review : null;
    const code = review?.code ?? String(randomInt(0, 1_000_000)).padStart(6, '0');

    const id = await db.transaction(async (tx) => {
      // One code request at a time, so parallel requests cannot slip past the limits together.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('avgo:otp-request'))`);
      const now = Date.now();
      const recent = await tx
        .select({ createdAt: otpCodes.createdAt })
        .from(otpCodes)
        .where(and(eq(otpCodes.phone, phone), gt(otpCodes.createdAt, new Date(now - DAY_MS))))
        .orderBy(desc(otpCodes.createdAt));
      const last = recent[0]?.createdAt.getTime();
      if (last && now - last < OTP_RESEND_SEC * 1000) {
        const sec = Math.ceil((OTP_RESEND_SEC * 1000 - (now - last)) / 1000);
        throw new AppError(429, 'OTP_TOO_SOON', 'Too soon', { sec });
      }
      if (recent.length >= OTP_MAX_PER_DAY) throw new AppError(429, 'OTP_DAILY_LIMIT', 'Too many codes for this number today');
      if (recent.filter((r) => now - r.createdAt.getTime() < HOUR_MS).length >= OTP_MAX_PER_HOUR) {
        throw new AppError(429, 'RATE_LIMITED', 'Too many codes');
      }

      // The SMS budget for all numbers together: past it, sign-in goes on through Telegram. The reviewers' codes
      // are not SMS: they neither count nor stop.
      const notReview = config.review ? ne(otpCodes.phone, config.review.phone) : undefined;
      const [sent] = await tx
        .select({ n: count() })
        .from(otpCodes)
        .where(and(gt(otpCodes.createdAt, new Date(now - DAY_MS)), notReview));
      const limit = config.sms.dailyLimit;
      if (!review && sent!.n >= limit) {
        if (now - smsLimitAlertedAt >= SMS_LIMIT_ALERT_EVERY_MS) {
          smsLimitAlertedAt = now;
          request.log.error({ sent: sent!.n, limit }, 'Daily SMS limit reached: sign-in codes are not sent (SMS_DAILY_LIMIT)');
          ctx.notify.queueAdminAlert('admin.smsLimitAlert', { limit, setting: 'SMS_DAILY_LIMIT (.env)' });
        }
        throw new AppError(503, 'SMS_LIMIT', 'Daily SMS limit reached');
      }

      const [row] = await tx
        .insert(otpCodes)
        .values({ phone, codeHash: hashCode(phone, code), expiresAt: new Date(now + OTP_TTL_MS) })
        .returning({ id: otpCodes.id });
      return row!.id;
    });

    if (review) {
      request.log.info('Sign-in code for the app store review number (REVIEW_PHONE): no SMS sent');
    } else {
      try {
        await ctx.sms.send(phone, config.sms.template.replace('{code}', code));
      } catch (err) {
        request.log.error({ err }, 'OTP SMS failed');
        await db.delete(otpCodes).where(eq(otpCodes.id, id));
        throw new AppError(502, 'SMS_FAILED', 'Could not send SMS');
      }
    }
    return { ok: true as const, retryAfterSec: OTP_RESEND_SEC, ...(config.sms.devMode ? { devCode: code } : {}) };
  });

  app.post('/auth/otp/verify', { config: { rateLimit: { max: 20, timeWindow: '10 minutes' } } }, async (request) => {
    const { phone, code, name } = parse(otpVerifySchema, request.body);
    const [otp] = await db
      .select()
      .from(otpCodes)
      .where(and(eq(otpCodes.phone, phone), isNull(otpCodes.consumedAt)))
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);
    if (!otp || otp.expiresAt.getTime() < Date.now() || otp.attempts >= OTP_MAX_ATTEMPTS) throw badRequest('OTP_INVALID');

    const matches = timingSafeEqual(Buffer.from(otp.codeHash, 'hex'), Buffer.from(hashCode(phone, code), 'hex'));
    if (!matches) {
      await db
        .update(otpCodes)
        .set({ attempts: sql`${otpCodes.attempts} + 1` })
        .where(eq(otpCodes.id, otp.id));
      throw badRequest('OTP_INVALID');
    }
    const consumed = await db
      .update(otpCodes)
      .set({ consumedAt: new Date() })
      .where(and(eq(otpCodes.id, otp.id), isNull(otpCodes.consumedAt)))
      .returning({ id: otpCodes.id });
    if (!consumed.length) throw badRequest('OTP_INVALID');

    // A signed-in account without a phone (e.g. opened from Telegram) gets the phone attached.
    const current = request.authUser;
    let user: UserRow;
    if (current && !current.phone && !current.isBlocked) {
      const result = await attachPhone(db, current.id, phone, config.adminPhones);
      if ('error' in result) throw conflict('PHONE_TAKEN', 'Phone is linked to another Telegram account');
      user = result.user;
    } else {
      const isAdmin = config.adminPhones.includes(phone);
      const [row] = await db
        .insert(users)
        .values({ phone, name: name ?? null, lang: request.lang, isAdmin })
        .onConflictDoUpdate({
          target: users.phone,
          set: { name: sql`coalesce(${users.name}, excluded.name)`, ...(isAdmin ? { isAdmin: true } : {}) },
        })
        .returning();
      user = row!;
    }
    if (name && !user.name) {
      const [row] = await db.update(users).set({ name }).where(eq(users.id, user.id)).returning();
      user = row!;
    }
    return issue(user);
  });

  app.post('/auth/telegram/webapp', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (request) => {
    const { initData } = parse(telegramWebAppSchema, request.body);
    if (!config.telegram.token) throw new AppError(400, 'TELEGRAM_DISABLED', 'Telegram is not configured');
    const tg = validateInitData(initData, config.telegram.token);
    if (!tg) throw new AppError(401, 'UNAUTHORIZED', 'Invalid Telegram init data');
    return issue(await upsertTelegramUser(db, tg));
  });

  /** Website/app login through the bot: open the returned t.me link, confirm in Telegram, poll for the result. */
  app.post('/auth/telegram/link', { config: { rateLimit: { max: 20, timeWindow: '10 minutes' } } }, async (request) => {
    if (!config.telegram.token || !config.telegram.username) {
      throw new AppError(400, 'TELEGRAM_DISABLED', 'Telegram is not configured');
    }
    const token = randomBytes(24).toString('base64url');
    const expiresAt = new Date(Date.now() + LOGIN_TOKEN_TTL_MS);
    // When signed in, the confirmation links Telegram to this account instead of logging in.
    await db.insert(loginTokens).values({ token, userId: request.authUser?.id ?? null, expiresAt });
    return {
      token,
      url: `https://t.me/${config.telegram.username}?start=login_${token}`,
      expiresAt: expiresAt.toISOString(),
    };
  });

  app.get('/auth/telegram/link/:token', async (request) => {
    const token = String((request.params as { token?: string }).token ?? '');
    const expired = { status: 'expired' as const };
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return expired;
    const [row] = await db.select().from(loginTokens).where(eq(loginTokens.token, token));
    if (!row) return expired;
    if (row.status === 'pending') return row.expiresAt.getTime() < Date.now() ? expired : { status: 'pending' as const };
    if (row.status !== 'confirmed' || !row.userId) return expired;

    // Hand out the session exactly once.
    const claimed = await db
      .update(loginTokens)
      .set({ status: 'used' })
      .where(and(eq(loginTokens.token, token), eq(loginTokens.status, 'confirmed')))
      .returning({ userId: loginTokens.userId });
    const userId = claimed[0]?.userId;
    if (!userId) return expired;
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    if (!user || user.isBlocked) return expired;
    return { status: 'confirmed' as const, auth: await issue(user) };
  });
}
