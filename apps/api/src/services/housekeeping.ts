import { and, lt, sql } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import type { Db } from '../db';
import { loginTokens, media, mediaFiles, otpCodes } from '../db/schema';

const HOUR_MS = 3600_000;

/** Code requests are kept two days: the SMS limits look one day back, and nothing needs them after that. */
export const OTP_KEEP_MS = 48 * HOUR_MS;
/** Telegram sign-in links live ten minutes; a day later they are gone. */
const LOGIN_TOKEN_KEEP_MS = 24 * HOUR_MS;
/** An upload writes its files a moment before its media row; a day is far past any upload in progress. */
const ORPHAN_FILE_KEEP_MS = 24 * HOUR_MS;

/**
 * Deletes records nobody needs any more. A code request holds the phone number even when no
 * account was ever opened, so it must not stay forever.
 */
export async function purgeExpired(db: Db, now = Date.now()): Promise<{ otpCodes: number; loginTokens: number; mediaFiles: number }> {
  const codes = await db
    .delete(otpCodes)
    .where(lt(otpCodes.createdAt, new Date(now - OTP_KEEP_MS)))
    .returning({ id: otpCodes.id });
  const links = await db
    .delete(loginTokens)
    .where(lt(loginTokens.expiresAt, new Date(now - LOGIN_TOKEN_KEEP_MS)))
    .returning({ token: loginTokens.token });
  // Photos kept in the database (UPLOAD_STORAGE=db) that no media row points to: an upload cut short, or a
  // deleted account whose files could not be removed at once. Nobody can see them; they must not stay.
  const used = sql`(select ${media.path} from ${media} union all select ${media.thumbPath} from ${media})`;
  const files = await db
    .delete(mediaFiles)
    .where(and(lt(mediaFiles.createdAt, new Date(now - ORPHAN_FILE_KEEP_MS)), sql`${mediaFiles.path} not in ${used}`))
    .returning({ path: mediaFiles.path });
  return { otpCodes: codes.length, loginTokens: links.length, mediaFiles: files.length };
}

/** Runs `purgeExpired` at start and then every hour. Returns a function that stops it. */
export function startHousekeeping(db: Db, log: FastifyBaseLogger, everyMs = HOUR_MS): () => void {
  const run = () =>
    purgeExpired(db).then(
      (deleted) => {
        if (deleted.otpCodes || deleted.loginTokens || deleted.mediaFiles) log.info(deleted, 'Housekeeping: old records deleted');
      },
      (err: unknown) => log.error({ err }, 'Housekeeping failed'),
    );
  void run();
  const timer = setInterval(() => void run(), everyMs);
  timer.unref();
  return () => clearInterval(timer);
}
