import { createHash, randomBytes } from 'node:crypto';
import { normalizePhone, type AndroidAppDto } from '@avgo/shared';

function bool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
}

function int(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && value !== undefined && value !== '' ? n : fallback;
}

export interface Config {
  env: 'development' | 'production' | 'test';
  port: number;
  host: string;
  databaseUrl: string;
  jwtSecret: string;
  /** Public origin of the site, e.g. https://avgo.uz — used in links sent by the bot. */
  publicUrl: string;
  /** Telegram Mini App URL (defaults to publicUrl). */
  webAppUrl: string;
  uploadDir: string;
  /** UPLOAD_STORAGE: photos on the disk (UPLOAD_DIR) or in the database (hosts with no lasting disk, e.g. Render). */
  uploadStorage: 'disk' | 'db';
  /** URL prefix the uploaded files are served under. */
  uploadsBaseUrl: string;
  corsOrigins: string[] | true;
  /**
   * CLIENT_IP_HEADER: a header the host's edge sets to the visitor's address (Render: true-client-ip), for the
   * request limits. Empty: the address comes from X-Forwarded-For, as the server's own proxy (Caddy) sets it.
   */
  clientIpHeader: string;
  adminPhones: string[];
  sms: {
    provider: 'console' | 'eskiz';
    /** Show OTP codes in API responses (never enable on a public production server). */
    devMode: boolean;
    eskizEmail: string;
    eskizPassword: string;
    eskizFrom: string;
    /** SMS text with a {code} placeholder; with Eskiz it must match an approved template. */
    template: string;
    /** Sign-in codes sent in any 24 hours, for all numbers together: caps the SMS bill if someone abuses the form. */
    dailyLimit: number;
  };
  ai: {
    /** True when an Anthropic API key (or another SDK credential, via AI_ENABLED=true) is configured. */
    enabled: boolean;
    apiKey: string;
    model: string;
    /** AI calls allowed per user per hour. */
    hourlyLimit: number;
  };
  telegram: {
    token: string;
    username: string;
    mode: 'polling' | 'webhook' | 'off';
    /** Telegram accepts only A-Z, a-z, 0-9, _ and - here; see telegramSecret(). */
    webhookSecret: string;
  };
  /**
   * The sign-in for app store reviewers (REVIEW_PHONE, REVIEW_CODE): this number gets this fixed code instead of an
   * SMS. Reviewers cannot receive an SMS in Uzbekistan, and the stores require a sign-in that always works.
   */
  review: { phone: string; code: string } | null;
  /** Where users reach the team: shown in the privacy policy and on the account deletion page. */
  support: {
    email: string;
    /** Normalized +998 number, or empty. */
    phone: string;
  };
  /** ANDROID_APP_URL: the website offers the app to Android visitors once it is set. */
  androidApp: AndroidAppDto | null;
}

/** REVIEW_PHONE and REVIEW_CODE: both or neither, a valid number that is not an admin's, and a code not easy to guess. */
function reviewSignIn(env: NodeJS.ProcessEnv, adminPhones: string[]): Config['review'] {
  const rawPhone = env.REVIEW_PHONE?.trim() ?? '';
  const code = env.REVIEW_CODE?.trim() ?? '';
  if (!rawPhone && !code) return null;
  const phone = normalizePhone(rawPhone);
  if (!phone) throw new Error('REVIEW_PHONE must be an Uzbek mobile number, e.g. +998901234567');
  if (adminPhones.includes(phone)) throw new Error('REVIEW_PHONE must not be one of ADMIN_PHONES: reviewers get no admin rights');
  // The code never changes, so it must not be one of the first an attacker would try.
  const easy = new Set(code).size < 3 || '0123456789'.includes(code) || '9876543210'.includes(code);
  if (!/^\d{6}$/.test(code) || easy) throw new Error('REVIEW_CODE must be 6 random digits (not 000000, 123456 and the like)');
  return { phone, code };
}

/** ANDROID_APP_URL: the app's Google Play page, or the APK file while the app is not on Google Play yet. */
function androidApp(env: NodeJS.ProcessEnv): AndroidAppDto | null {
  const raw = env.ANDROID_APP_URL?.trim() ?? '';
  if (!raw) return null;
  let url: URL | null = null;
  try {
    url = new URL(raw);
  } catch {
    // Reported below.
  }
  if (url?.protocol !== 'https:' || !url.hostname) {
    throw new Error('ANDROID_APP_URL must be an https:// link: the Google Play page of the app or its APK file');
  }
  return { url: url.href, store: url.hostname === 'play.google.com' ? 'play' : 'apk' };
}

/**
 * TELEGRAM_WEBHOOK_SECRET as Telegram accepts it (1-256 of A-Z, a-z, 0-9, _ and -). Hosts generate secrets in
 * base64 (Render's generateValue), with + / and =: such a value is used through its SHA-256 instead.
 */
export function telegramSecret(raw: string): string {
  if (!raw || /^[A-Za-z0-9_-]{1,256}$/.test(raw)) return raw;
  return createHash('sha256').update(raw).digest('hex');
}

function uploadStorage(env: NodeJS.ProcessEnv): Config['uploadStorage'] {
  const raw = env.UPLOAD_STORAGE?.trim().toLowerCase() || 'disk';
  if (raw !== 'disk' && raw !== 'db') throw new Error('UPLOAD_STORAGE must be "disk" or "db"');
  return raw;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const nodeEnv = (env.NODE_ENV === 'production' || env.NODE_ENV === 'test' ? env.NODE_ENV : 'development') as Config['env'];
  const publicUrl = (env.PUBLIC_URL ?? 'http://localhost:3000').replace(/\/$/, '');

  let jwtSecret = env.JWT_SECRET ?? '';
  if (jwtSecret.length < 32) {
    if (nodeEnv === 'production') {
      throw new Error('JWT_SECRET must be set to at least 32 characters in production');
    }
    jwtSecret = randomBytes(32).toString('hex');
    console.warn('[config] JWT_SECRET is not set; using a random secret (sessions reset on restart).');
  }

  const corsRaw = env.CORS_ORIGINS?.trim();
  const corsOrigins = !corsRaw || corsRaw === '*' ? true : corsRaw.split(',').map((s) => s.trim()).filter(Boolean);

  const adminPhones = (env.ADMIN_PHONES ?? '')
    .split(',')
    .map((p) => normalizePhone(p))
    .filter((p): p is string => !!p);

  const telegramToken = env.TELEGRAM_BOT_TOKEN ?? '';
  const telegramMode = (env.TELEGRAM_MODE as Config['telegram']['mode']) ?? (telegramToken ? 'polling' : 'off');

  return {
    env: nodeEnv,
    port: int(env.PORT, 4000),
    host: env.HOST ?? '0.0.0.0',
    databaseUrl: env.DATABASE_URL ?? 'postgresql://avgo:avgo@localhost:5432/avgo',
    jwtSecret,
    publicUrl,
    webAppUrl: (env.WEBAPP_URL ?? publicUrl).replace(/\/$/, ''),
    uploadDir: env.UPLOAD_DIR ?? './uploads',
    uploadStorage: uploadStorage(env),
    uploadsBaseUrl: (env.UPLOADS_BASE_URL ?? '/uploads').replace(/\/$/, ''),
    corsOrigins,
    clientIpHeader: (env.CLIENT_IP_HEADER ?? '').trim().toLowerCase(),
    adminPhones,
    sms: {
      // Unset: Eskiz once its sign-in is given, so a host's settings page needs no extra switch.
      provider: (env.SMS_PROVIDER?.trim() || (env.ESKIZ_EMAIL && env.ESKIZ_PASSWORD ? 'eskiz' : 'console')) === 'eskiz' ? 'eskiz' : 'console',
      devMode: bool(env.SMS_DEV_MODE, nodeEnv !== 'production'),
      eskizEmail: env.ESKIZ_EMAIL ?? '',
      eskizPassword: env.ESKIZ_PASSWORD ?? '',
      eskizFrom: env.ESKIZ_FROM ?? '4546',
      template: env.SMS_TEMPLATE || 'AVGO: tasdiqlash kodi {code}. Kodni hech kimga bermang.',
      dailyLimit: Math.max(1, Math.floor(int(env.SMS_DAILY_LIMIT, 300))),
    },
    ai: {
      enabled: bool(env.AI_ENABLED, !!env.ANTHROPIC_API_KEY),
      apiKey: env.ANTHROPIC_API_KEY ?? '',
      model: env.AI_MODEL || 'claude-opus-5-5',
      hourlyLimit: int(env.AI_HOURLY_LIMIT, 40),
    },
    telegram: {
      token: telegramToken,
      username: (env.TELEGRAM_BOT_USERNAME ?? '').replace(/^@/, ''),
      mode: telegramToken ? telegramMode : 'off',
      webhookSecret: telegramSecret(env.TELEGRAM_WEBHOOK_SECRET?.trim() ?? ''),
    },
    review: reviewSignIn(env, adminPhones),
    support: {
      email: (env.SUPPORT_EMAIL ?? '').trim(),
      phone: normalizePhone(env.SUPPORT_PHONE ?? '') ?? '',
    },
    androidApp: androidApp(env),
  };
}
