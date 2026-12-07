import { createHmac, timingSafeEqual } from 'node:crypto';

/** The `user` object Telegram puts into Mini App init data. */
export interface TelegramUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_bot?: boolean;
}

function dataCheckString(params: URLSearchParams): string {
  const pairs: Array<[string, string]> = [];
  params.forEach((value, key) => {
    if (key !== 'hash') pairs.push([key, value]);
  });
  pairs.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return pairs.map(([k, v]) => `${k}=${v}`).join('\n');
}

function signature(botToken: string, data: string): string {
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
  return createHmac('sha256', secret).update(data).digest('hex');
}

/**
 * Validates Telegram Mini App init data (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app).
 * Returns the user when the hash matches the bot token and the data is fresh, otherwise null.
 */
export function validateInitData(
  initData: string,
  botToken: string,
  options: { maxAgeSec?: number; now?: number } = {},
): TelegramUser | null {
  if (!botToken) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash || !/^[0-9a-f]{64}$/.test(hash)) return null;

  const expected = signature(botToken, dataCheckString(params));
  if (!timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(hash, 'hex'))) return null;

  const authDate = Number(params.get('auth_date'));
  const nowSec = (options.now ?? Date.now()) / 1000;
  if (!Number.isFinite(authDate) || authDate <= 0 || nowSec - authDate > (options.maxAgeSec ?? 24 * 3600)) return null;

  const raw = params.get('user');
  if (!raw) return null;
  try {
    const user = JSON.parse(raw) as TelegramUser;
    if (typeof user?.id !== 'number' || user.is_bot) return null;
    return user;
  } catch {
    return null;
  }
}

/** Builds signed init data; used by tests and local tooling. */
export function signInitData(fields: Record<string, string>, botToken: string): string {
  const params = new URLSearchParams(fields);
  params.set('hash', signature(botToken, dataCheckString(params)));
  return params.toString();
}
