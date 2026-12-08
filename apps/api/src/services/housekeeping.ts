import { lt } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import type { Db } from '../db';
import { loginTokens, otpCodes } from '../db/schema';

const HOUR_MS = 3600_000;

/** Code requests are kept two days: the SMS limits look one day back, and nothing needs them after that. */
export const OTP_KEEP_MS = 48 * HOUR_MS;
/** Telegram sign-in links live ten minutes; a day later they are gone. */
const LOGIN_TOKEN_KEEP_MS = 24 * HOUR_MS;

/**
 * Deletes records nobody needs any more. A code request holds the phone number even when no
 * account was ever opened, so it must not stay forever.
 */
export async function purgeExpired(db: Db, now = Date.now()): Promise<{ otpCodes: number; loginTokens: number }> {
  const codes = await db
    .delete(otpCodes)
    .where(lt(otpCodes.createdAt, new Date(now - OTP_KEEP_MS)))
    .returning({ id: otpCodes.id });
  const links = await db
    .delete(loginTokens)
    .where(lt(loginTokens.expiresAt, new Date(now - LOGIN_TOKEN_KEEP_MS)))
    .returning({ token: loginTokens.token });
  return { otpCodes: codes.length, loginTokens: links.length };
}

/** Runs `purgeExpired` at start and then every hour. Returns a function that stops it. */
export function startHousekeeping(db: Db, log: FastifyBaseLogger, everyMs = HOUR_MS): () => void {
  const run = () =>
    purgeExpired(db).then(
      (deleted) => {
        if (deleted.otpCodes || deleted.loginTokens) log.info(deleted, 'Housekeeping: old records deleted');
      },
      (err: unknown) => log.error({ err }, 'Housekeeping failed'),
    );
  void run();
  const timer = setInterval(() => void run(), everyMs);
  timer.unref();
  return () => clearInterval(timer);
}
