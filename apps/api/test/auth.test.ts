import { count, eq, gt } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config';
import { loginTokens, otpCodes, users, vehicles } from '../src/db/schema';
import { purgeExpired } from '../src/services/housekeeping';
import { createTelegramBot, type TelegramBot } from '../src/services/telegram';
import { signInitData, validateInitData } from '../src/services/telegram-auth';
import { client, createTestApp, createUser, nextPhone, type TestApp } from './helpers';

const BOT_TOKEN = '123456:TEST-token-for-avgo';
const TG_ENV = { TELEGRAM_BOT_TOKEN: BOT_TOKEN, TELEGRAM_BOT_USERNAME: '@avgo_test_bot', TELEGRAM_MODE: 'off' };

let t: TestApp;
let api: ReturnType<typeof client>;

beforeAll(async () => {
  t = await createTestApp({ env: TG_ENV });
  api = client(t);
});
afterAll(() => t.close());

async function otpLogin(phone: string, opts: { name?: string; token?: string } = {}) {
  const req = await api('POST', '/auth/otp/request', { body: { phone } });
  expect(req.status).toBe(200);
  return api('POST', '/auth/otp/verify', { body: { phone, code: req.body.devCode, name: opts.name }, token: opts.token });
}

const HOUR = 3600_000;

/** Code requests made earlier, `hoursAgo` each, as if their SMS had been sent. */
async function pastCodes(phone: string, hoursAgo: number[]) {
  const now = Date.now();
  await t.database.db
    .insert(otpCodes)
    .values(hoursAgo.map((h) => ({ phone, codeHash: 'past', expiresAt: new Date(now - h * HOUR), createdAt: new Date(now - h * HOUR) })));
}

function initDataFor(user: Record<string, unknown>, authDate = Math.floor(Date.now() / 1000)) {
  return signInitData({ auth_date: String(authDate), query_id: 'AAE1', user: JSON.stringify(user) }, BOT_TOKEN);
}

describe('OTP login', () => {
  it('signs in with the SMS code and normalizes the phone', async () => {
    const res = await otpLogin('90 555 12 34', { name: 'Ali' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({ phone: '+998905551234', name: 'Ali', isAdmin: false, telegramLinked: false });
    expect(t.sms.sent.at(-1)?.text).toMatch(/\d{6}/);

    const me = await api('GET', '/me', { token: res.body.token });
    expect(me.status).toBe(200);
    expect(me.body.phone).toBe('+998905551234');
  });

  it('rejects a bad phone number', async () => {
    const res = await api('POST', '/auth/otp/request', { body: { phone: '12345' } });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('PHONE_INVALID');
  });

  it('asks to wait before sending another code', async () => {
    const phone = nextPhone();
    expect((await api('POST', '/auth/otp/request', { body: { phone } })).status).toBe(200);
    const again = await api('POST', '/auth/otp/request', { body: { phone } });
    expect(again.status).toBe(429);
    expect(again.body.error.code).toBe('OTP_TOO_SOON');
    expect(again.body.error.params.sec).toBeGreaterThan(0);
  });

  it('locks the code after too many wrong attempts', async () => {
    const phone = nextPhone();
    const req = await api('POST', '/auth/otp/request', { body: { phone } });
    const wrong = req.body.devCode === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) {
      const res = await api('POST', '/auth/otp/verify', { body: { phone, code: wrong } });
      expect(res.body.error.code).toBe('OTP_INVALID');
    }
    const right = await api('POST', '/auth/otp/verify', { body: { phone, code: req.body.devCode } });
    expect(right.status).toBe(400);
  });

  it('does not accept a code twice', async () => {
    const phone = nextPhone();
    const req = await api('POST', '/auth/otp/request', { body: { phone } });
    expect((await api('POST', '/auth/otp/verify', { body: { phone, code: req.body.devCode } })).status).toBe(200);
    expect((await api('POST', '/auth/otp/verify', { body: { phone, code: req.body.devCode } })).status).toBe(400);
  });

  it('rejects an expired code', async () => {
    const phone = nextPhone();
    const req = await api('POST', '/auth/otp/request', { body: { phone } });
    await t.database.db.update(otpCodes).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(otpCodes.phone, phone));
    expect((await api('POST', '/auth/otp/verify', { body: { phone, code: req.body.devCode } })).status).toBe(400);
  });

  it('gives admin rights to ADMIN_PHONES', async () => {
    const res = await otpLogin('+998900000001');
    expect(res.body.user.isAdmin).toBe(true);
  });

  it('does not let a blocked user in', async () => {
    const phone = nextPhone();
    await t.database.db.insert(users).values({ phone, isBlocked: true });
    const res = await otpLogin(phone);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('BLOCKED');
  });

  it('removes the code when the SMS cannot be sent', async () => {
    const phone = nextPhone();
    const original = t.ctx.sms.send;
    t.ctx.sms.send = async () => {
      throw new Error('gateway down');
    };
    try {
      const res = await api('POST', '/auth/otp/request', { body: { phone } });
      expect(res.status).toBe(502);
      expect(res.body.error.code).toBe('SMS_FAILED');
    } finally {
      t.ctx.sms.send = original;
    }
    // No code was kept, so the user can retry at once.
    expect((await api('POST', '/auth/otp/request', { body: { phone } })).status).toBe(200);
  });
});

describe('Store review sign-in', () => {
  const REVIEW = { phone: '+998901112233', code: '583920' };

  /** Runs `fn` with the review sign-in turned on, as REVIEW_PHONE and REVIEW_CODE would. */
  async function withReview(fn: () => Promise<void>) {
    await t.database.db.delete(otpCodes).where(eq(otpCodes.phone, REVIEW.phone));
    t.ctx.config.review = { ...REVIEW };
    try {
      await fn();
    } finally {
      t.ctx.config.review = null;
    }
  }

  it('signs the review number in with its fixed code and sends no SMS', () =>
    withReview(async () => {
      const smsBefore = t.sms.sent.length;
      expect((await api('POST', '/auth/otp/request', { body: { phone: '90 111 22 33' } })).status).toBe(200);
      expect(t.sms.sent).toHaveLength(smsBefore);

      const wrong = await api('POST', '/auth/otp/verify', { body: { phone: REVIEW.phone, code: '111111' } });
      expect(wrong.body.error.code).toBe('OTP_INVALID');
      const res = await api('POST', '/auth/otp/verify', { body: { phone: REVIEW.phone, code: REVIEW.code } });
      expect(res.status).toBe(200);
      expect(res.body.user).toMatchObject({ phone: REVIEW.phone, isAdmin: false });
    }));

  it('keeps the limits for the review number, so its code cannot be guessed', () =>
    withReview(async () => {
      await pastCodes(REVIEW.phone, [0.1, 0.3, 0.5, 0.7, 0.9]);
      const res = await api('POST', '/auth/otp/request', { body: { phone: REVIEW.phone } });
      expect(res.status).toBe(429);
      expect(res.body.error.code).toBe('RATE_LIMITED');
    }));

  it('works when the SMS budget is used up, and does not use it', () =>
    withReview(async () => {
      const limit = t.ctx.config.sms.dailyLimit;
      const [sent] = await t.database.db
        .select({ n: count() })
        .from(otpCodes)
        .where(gt(otpCodes.createdAt, new Date(Date.now() - 24 * HOUR)));
      // No SMS left for today. (Another number is not tried here: that would use up the admins' alert, which
      // the limit test below expects.)
      t.ctx.config.sms.dailyLimit = sent!.n;
      try {
        expect((await api('POST', '/auth/otp/request', { body: { phone: REVIEW.phone } })).status).toBe(200);
        // Room for one more SMS: the review code did not take it.
        t.ctx.config.sms.dailyLimit = sent!.n + 1;
        expect((await api('POST', '/auth/otp/request', { body: { phone: nextPhone() } })).status).toBe(200);
      } finally {
        t.ctx.config.sms.dailyLimit = limit;
      }
    }));

  it('sends other numbers their SMS as before', () =>
    withReview(async () => {
      const phone = nextPhone();
      expect((await api('POST', '/auth/otp/request', { body: { phone } })).status).toBe(200);
      expect(t.sms.sent.at(-1)?.phone).toBe(phone);
    }));

  it('refuses a review setting that is incomplete, guessable or an admin number', () => {
    const env = (extra: Record<string, string>) => ({ NODE_ENV: 'test', JWT_SECRET: 'x'.repeat(32), ADMIN_PHONES: '+998900000001', ...extra });
    expect(loadConfig(env({})).review).toBeNull();
    expect(loadConfig(env({ REVIEW_PHONE: '90 111 22 33', REVIEW_CODE: ' 583920 ' })).review).toEqual(REVIEW);
    expect(() => loadConfig(env({ REVIEW_PHONE: '+998901112233' }))).toThrow(/REVIEW_CODE/);
    expect(() => loadConfig(env({ REVIEW_CODE: '583920' }))).toThrow(/REVIEW_PHONE/);
    expect(() => loadConfig(env({ REVIEW_PHONE: '12345', REVIEW_CODE: '583920' }))).toThrow(/REVIEW_PHONE/);
    for (const code of ['000000', '123456', '654321', '121212', '58392', '58392a']) {
      expect(() => loadConfig(env({ REVIEW_PHONE: '+998901112233', REVIEW_CODE: code }))).toThrow(/REVIEW_CODE/);
    }
    expect(() => loadConfig(env({ REVIEW_PHONE: '+998900000001', REVIEW_CODE: '583920' }))).toThrow(/ADMIN_PHONES/);
  });
});

describe('SMS limits', () => {
  it('allows five codes an hour for one number', async () => {
    const phone = nextPhone();
    await pastCodes(phone, [0.1, 0.3, 0.5, 0.7, 0.9]);
    const res = await api('POST', '/auth/otp/request', { body: { phone } });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });

  it('allows ten codes a day for one number', async () => {
    const phone = nextPhone();
    await pastCodes(phone, [2, 3, 4, 5, 6, 7, 8, 9, 10]);
    // The tenth code of the day is sent, the eleventh is not.
    expect((await api('POST', '/auth/otp/request', { body: { phone } })).status).toBe(200);
    await t.database.db.delete(otpCodes).where(eq(otpCodes.phone, phone));
    await pastCodes(phone, [1.5, 2, 3, 4, 5, 6, 7, 8, 9, 23.5]);
    const res = await api('POST', '/auth/otp/request', { body: { phone } });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('OTP_DAILY_LIMIT');

    // Codes older than a day no longer count.
    await t.database.db.delete(otpCodes).where(eq(otpCodes.phone, phone));
    await pastCodes(phone, [1.5, 2, 3, 4, 5, 6, 7, 8, 9, 24.5]);
    expect((await api('POST', '/auth/otp/request', { body: { phone } })).status).toBe(200);
  });

  it('sends one code when the same number asks several times at once', async () => {
    const phone = nextPhone();
    // Open every pooled connection first, so the requests really run side by side.
    await Promise.all(Array.from({ length: 4 }, () => t.database.pool.query('select pg_sleep(0.05)')));
    const results = await Promise.all(Array.from({ length: 5 }, () => api('POST', '/auth/otp/request', { body: { phone } })));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.body.error?.code === 'OTP_TOO_SOON')).toHaveLength(4);
    expect(t.sms.sent.filter((m) => m.phone === phone)).toHaveLength(1);
  });

  it('stops at the daily limit for all numbers and warns the admins once', async () => {
    const adminTelegramId = 9_900_001;
    await t.database.db.insert(users).values({ phone: nextPhone(), isAdmin: true, telegramId: adminTelegramId, lang: 'ru' });
    const alerts: Array<{ chatId: number; html: string }> = [];
    const limit = t.ctx.config.sms.dailyLimit;
    const [sent] = await t.database.db
      .select({ n: count() })
      .from(otpCodes)
      .where(gt(otpCodes.createdAt, new Date(Date.now() - 24 * HOUR)));
    t.ctx.config.sms.dailyLimit = sent!.n + 1;
    t.ctx.notify.telegram = {
      send: async (chatId, html) => {
        alerts.push({ chatId, html });
      },
    };
    try {
      expect((await api('POST', '/auth/otp/request', { body: { phone: nextPhone() } })).status).toBe(200);
      const refused = nextPhone();
      const res = await api('POST', '/auth/otp/request', { body: { phone: refused } });
      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe('SMS_LIMIT');
      expect(t.sms.sent.some((m) => m.phone === refused)).toBe(false);
      // Sign-in through Telegram is not affected.
      expect((await api('POST', '/auth/telegram/link')).status).toBe(200);

      expect((await api('POST', '/auth/otp/request', { body: { phone: nextPhone() } })).status).toBe(503);
      await t.ctx.notify.idle();
      const mine = alerts.filter((a) => a.chatId === adminTelegramId);
      expect(mine).toHaveLength(1);
      expect(mine[0]!.html).toContain('SMS_DAILY_LIMIT');
      expect(mine[0]!.html).toContain('лимит');
    } finally {
      t.ctx.config.sms.dailyLimit = limit;
      t.ctx.notify.telegram = null;
    }
  });

  it('forgets code requests after two days and stale sign-in links after one', async () => {
    const phone = nextPhone();
    await pastCodes(phone, [47, 49]);
    const now = Date.now();
    await t.database.db.insert(loginTokens).values([
      { token: 'stale-link-for-housekeeping', expiresAt: new Date(now - 25 * HOUR) },
      { token: 'recent-link-for-housekeeping', expiresAt: new Date(now - 23 * HOUR) },
    ]);
    const deleted = await purgeExpired(t.database.db, now);
    expect(deleted.otpCodes).toBeGreaterThanOrEqual(1);
    expect(deleted.loginTokens).toBeGreaterThanOrEqual(1);

    const codes = await t.database.db.select({ createdAt: otpCodes.createdAt }).from(otpCodes).where(eq(otpCodes.phone, phone));
    expect(codes).toHaveLength(1);
    expect(now - codes[0]!.createdAt.getTime()).toBeLessThan(48 * HOUR);
    const links = (await t.database.db.select({ token: loginTokens.token }).from(loginTokens)).map((r) => r.token);
    expect(links).toContain('recent-link-for-housekeeping');
    expect(links).not.toContain('stale-link-for-housekeeping');
  });
});

describe('profile', () => {
  it('requires a session', async () => {
    const res = await api('GET', '/me');
    expect(res.status).toBe(401);
    expect((await api('GET', '/me', { token: 'not-a-token' })).status).toBe(401);
  });

  it('updates name and language', async () => {
    const u = await createUser(t);
    const res = await api('PATCH', '/me', { token: u.token, body: { name: 'Bobur', lang: 'ru' } });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'Bobur', lang: 'ru' });
  });

  it('manages saved cars', async () => {
    const u = await createUser(t);
    const add = await api('POST', '/me/vehicles', {
      token: u.token,
      body: { makeSlug: 'chevrolet', modelSlug: 'cobalt', year: 2021, vin: '' },
    });
    expect(add.status).toBe(201);
    expect(add.body.label).toBe('Chevrolet Cobalt 2021');
    expect(add.body.vin).toBeNull();

    const bad = await api('POST', '/me/vehicles', { token: u.token, body: { makeSlug: 'chevrolet', vin: 'SHORT' } });
    expect(bad.status).toBe(400);

    const patched = await api('PATCH', `/me/vehicles/${add.body.id}`, { token: u.token, body: { year: 2022, nickname: 'Oq' } });
    expect(patched.status).toBe(200);
    expect(patched.body).toMatchObject({ year: 2022, nickname: 'Oq', modelSlug: 'cobalt' });

    const other = await createUser(t);
    expect((await api('DELETE', `/me/vehicles/${add.body.id}`, { token: other.token })).status).toBe(404);
    expect((await api('DELETE', `/me/vehicles/${add.body.id}`, { token: u.token })).status).toBe(204);
    expect((await api('GET', '/me/vehicles', { token: u.token })).body).toEqual([]);
  });
});

describe('Telegram Mini App', () => {
  it('validates init data signatures and age', () => {
    const data = initDataFor({ id: 42, first_name: 'Ali' });
    expect(validateInitData(data, BOT_TOKEN)?.id).toBe(42);
    expect(validateInitData(data, 'other:token')).toBeNull();
    expect(validateInitData(data.replace('Ali', 'Vali'), BOT_TOKEN)).toBeNull();
    const old = initDataFor({ id: 42 }, Math.floor(Date.now() / 1000) - 2 * 86400);
    expect(validateInitData(old, BOT_TOKEN)).toBeNull();
    expect(validateInitData(initDataFor({ id: 43, is_bot: true }), BOT_TOKEN)).toBeNull();
  });

  it('signs in from the Mini App and keeps one account per Telegram user', async () => {
    const first = await api('POST', '/auth/telegram/webapp', {
      body: { initData: initDataFor({ id: 7001, first_name: 'Dilshod', language_code: 'ru' }) },
    });
    expect(first.status).toBe(200);
    expect(first.body.user).toMatchObject({ name: 'Dilshod', lang: 'ru', phone: null, telegramLinked: true });

    const again = await api('POST', '/auth/telegram/webapp', { body: { initData: initDataFor({ id: 7001, first_name: 'D' }) } });
    expect(again.body.user.id).toBe(first.body.user.id);
    expect(again.body.user.name).toBe('Dilshod');

    const forged = await api('POST', '/auth/telegram/webapp', { body: { initData: initDataFor({ id: 7001 }).replace(/hash=\w+/, `hash=${'a'.repeat(64)}`) } });
    expect(forged.status).toBe(401);
  });

  it('attaches a verified phone to a Telegram account', async () => {
    const tg = await api('POST', '/auth/telegram/webapp', { body: { initData: initDataFor({ id: 7002, first_name: 'Kamola' }) } });
    const phone = nextPhone();
    const res = await otpLogin(phone, { token: tg.body.token });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ id: tg.body.user.id, phone, telegramLinked: true });
  });

  it('merges a Telegram account into the existing phone account', async () => {
    const phone = nextPhone();
    const phoneLogin = await otpLogin(phone, { name: 'Sanjar' });
    const tg = await api('POST', '/auth/telegram/webapp', { body: { initData: initDataFor({ id: 7003, first_name: 'S' }) } });
    // Something the Telegram account owns must move over.
    await t.database.db.insert(vehicles).values({ userId: tg.body.user.id, makeSlug: 'kia', modelSlug: 'k5' });

    await t.database.db.delete(otpCodes).where(eq(otpCodes.phone, phone));
    const res = await otpLogin(phone, { token: tg.body.token });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ id: phoneLogin.body.user.id, phone, name: 'Sanjar', telegramLinked: true });

    const [gone] = await t.database.db.select().from(users).where(eq(users.id, tg.body.user.id));
    expect(gone).toBeUndefined();
    const cars = await api('GET', '/me/vehicles', { token: res.body.token });
    expect(cars.body.map((v: { makeSlug: string }) => v.makeSlug)).toEqual(['kia']);
  });

  it('refuses a phone that belongs to another Telegram account', async () => {
    const owner = await api('POST', '/auth/telegram/webapp', { body: { initData: initDataFor({ id: 7004 }) } });
    const phone = nextPhone();
    await otpLogin(phone, { token: owner.body.token });
    const intruder = await api('POST', '/auth/telegram/webapp', { body: { initData: initDataFor({ id: 7005 }) } });
    await t.database.db.delete(otpCodes).where(eq(otpCodes.phone, phone));
    const res = await otpLogin(phone, { token: intruder.body.token });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PHONE_TAKEN');
  });
});

describe('website login through the bot', () => {
  let tg: TelegramBot;
  const calls: Array<{ method: string; payload: any }> = [];
  let updateId = 1;
  const from = { id: 8001, is_bot: false, first_name: 'Nilufar', language_code: 'uz' };
  const chat = { id: 8001, type: 'private' as const, first_name: 'Nilufar' };

  beforeAll(() => {
    tg = createTelegramBot(t.ctx);
    tg.bot.botInfo = {
      id: 1,
      is_bot: true,
      first_name: 'AVGO',
      username: 'avgo_test_bot',
      can_join_groups: false,
      can_read_all_group_messages: false,
      supports_inline_queries: false,
      can_connect_to_business: false,
      has_main_web_app: false,
    } as never;
    // Record outgoing Bot API calls instead of sending them.
    tg.bot.api.config.use(async (_prev, method, payload) => {
      calls.push({ method, payload });
      return { ok: true, result: true } as never;
    });
  });

  const send = (text: string) =>
    tg.bot.handleUpdate({
      update_id: updateId++,
      message: {
        message_id: updateId,
        date: Math.floor(Date.now() / 1000),
        chat,
        from,
        text,
        entities: text.startsWith('/') ? [{ type: 'bot_command', offset: 0, length: text.split(' ')[0]!.length }] : undefined,
      },
    } as never);
  const press = (data: string) =>
    tg.bot.handleUpdate({
      update_id: updateId++,
      callback_query: {
        id: String(updateId),
        from,
        chat_instance: '1',
        data,
        message: { message_id: 1, date: Math.floor(Date.now() / 1000), chat, text: '?' },
      },
    } as never);

  it('asks first, then confirms the login and hands the session out once', async () => {
    const link = await api('POST', '/auth/telegram/link');
    expect(link.status).toBe(200);
    expect(link.body.url).toBe(`https://t.me/avgo_test_bot?start=login_${link.body.token}`);
    expect((await api('GET', `/auth/telegram/link/${link.body.token}`)).body.status).toBe('pending');

    calls.length = 0;
    await send(`/start login_${link.body.token}`);
    const question = calls.find((c) => c.method === 'sendMessage');
    const buttons = question?.payload.reply_markup.inline_keyboard[0].map((b: { callback_data: string }) => b.callback_data);
    expect(buttons).toEqual([`login:${link.body.token}`, `cancel:${link.body.token}`]);
    // Opening the link alone does not log anyone in.
    expect((await api('GET', `/auth/telegram/link/${link.body.token}`)).body.status).toBe('pending');

    await press(`login:${link.body.token}`);
    expect(calls.some((c) => c.method === 'editMessageText')).toBe(true);
    // No phone yet: the bot asks for it.
    expect(calls.some((c) => c.method === 'sendMessage' && c.payload.reply_markup?.keyboard)).toBe(true);

    const done = await api('GET', `/auth/telegram/link/${link.body.token}`);
    expect(done.body.status).toBe('confirmed');
    expect(done.body.auth.user).toMatchObject({ name: 'Nilufar', telegramLinked: true });
    expect((await api('GET', `/auth/telegram/link/${link.body.token}`)).body.status).toBe('expired');
  });

  it('stores the shared phone only when it is the sender’s own', async () => {
    calls.length = 0;
    await tg.bot.handleUpdate({
      update_id: updateId++,
      message: {
        message_id: 99,
        date: Math.floor(Date.now() / 1000),
        chat,
        from,
        contact: { phone_number: '+998 90 777 66 55', first_name: 'Someone', user_id: 9999 },
      },
    } as never);
    let [row] = await t.database.db.select().from(users).where(eq(users.telegramId, from.id));
    expect(row?.phone).toBeNull();

    await tg.bot.handleUpdate({
      update_id: updateId++,
      message: {
        message_id: 100,
        date: Math.floor(Date.now() / 1000),
        chat,
        from,
        contact: { phone_number: '998907776655', first_name: 'Nilufar', user_id: from.id },
      },
    } as never);
    [row] = await t.database.db.select().from(users).where(eq(users.telegramId, from.id));
    expect(row?.phone).toBe('+998907776655');
  });

  it('links Telegram to the signed-in account', async () => {
    const u = await createUser(t, { name: 'Zafar' });
    const link = await api('POST', '/auth/telegram/link', { token: u.token });
    const other = { ...from, id: 8002, first_name: 'Z' };
    await tg.bot.handleUpdate({
      update_id: updateId++,
      callback_query: {
        id: 'x',
        from: other,
        chat_instance: '1',
        data: `login:${link.body.token}`,
        message: { message_id: 1, date: Math.floor(Date.now() / 1000), chat: { ...chat, id: other.id }, text: '?' },
      },
    } as never);
    const done = await api('GET', `/auth/telegram/link/${link.body.token}`);
    expect(done.body.auth.user).toMatchObject({ id: u.id, name: 'Zafar', telegramLinked: true });
  });

  it('cancels a login on request', async () => {
    const link = await api('POST', '/auth/telegram/link');
    await press(`cancel:${link.body.token}`);
    expect((await api('GET', `/auth/telegram/link/${link.body.token}`)).body.status).toBe('expired');
    await press(`login:${link.body.token}`);
    expect((await api('GET', `/auth/telegram/link/${link.body.token}`)).body.status).toBe('expired');
  });

  it('expires unknown and malformed tokens', async () => {
    expect((await api('GET', '/auth/telegram/link/short')).body.status).toBe('expired');
    expect((await api('GET', `/auth/telegram/link/${'x'.repeat(32)}`)).body.status).toBe('expired');
    const [row] = await t.database.db.select().from(loginTokens).limit(1);
    expect(row).toBeDefined();
  });
});

describe('CORS', () => {
  it('lets browser clients on other origins send updates and deletes', async () => {
    const res = await t.app.inject({
      method: 'OPTIONS',
      url: '/api/v1/me',
      headers: { origin: 'http://localhost:8081', 'access-control-request-method': 'PATCH' },
    });
    expect(res.statusCode).toBe(204);
    expect(res.headers['access-control-allow-methods']).toContain('PATCH');
    expect(res.headers['access-control-allow-methods']).toContain('DELETE');
  });
});
