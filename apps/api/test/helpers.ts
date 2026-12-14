import type { FastifyInstance, FastifyServerOptions } from 'fastify';
import sharp from 'sharp';
import { buildApp } from '../src/app';
import { loadConfig } from '../src/config';
import type { AppContext } from '../src/context';
import { createDatabase, type Database } from '../src/db';
import { users } from '../src/db/schema';
import { wipeAllData } from '../src/db/seed';
import type { AiModel } from '../src/services/ai';
import { ConsoleSms } from '../src/services/sms';

export interface TestApp {
  app: FastifyInstance;
  ctx: AppContext;
  sms: ConsoleSms;
  database: Database;
  close(): Promise<void>;
}

/** A fresh app on an emptied test database. AI is off unless a fake model is given. */
export async function createTestApp(
  options: {
    aiModel?: AiModel | null;
    env?: Record<string, string>;
    logger?: FastifyServerOptions['logger'];
    /** Runs before the app is ready, e.g. to add hooks a test watches. */
    setup?: (app: FastifyInstance) => void;
  } = {},
): Promise<TestApp> {
  const config = loadConfig({ ...process.env, ...options.env });
  const database = createDatabase(config.databaseUrl, 4);
  await wipeAllData(database.db);
  const sms = new ConsoleSms();
  const { app, ctx } = await buildApp({ config, db: database.db, sms, aiModel: options.aiModel ?? null, logger: options.logger });
  options.setup?.(app);
  await app.ready();
  return {
    app,
    ctx,
    sms,
    database,
    close: async () => {
      await app.close();
      await database.close();
    },
  };
}

let phoneCounter = 0;
/** A valid, unused Uzbek phone number. */
export function nextPhone(): string {
  phoneCounter += 1;
  return `+99891${String(1_000_000 + phoneCounter).slice(-7)}`;
}

export interface TestUser {
  id: string;
  phone: string;
  token: string;
}

/** Creates a user directly and signs a session token for it. */
export async function createUser(t: TestApp, opts: { name?: string; phone?: string; isAdmin?: boolean } = {}): Promise<TestUser> {
  const phone = opts.phone ?? nextPhone();
  const [row] = await t.database.db
    .insert(users)
    .values({ phone, name: opts.name ?? 'Test', isAdmin: opts.isAdmin ?? false })
    .returning();
  return { id: row!.id, phone, token: await t.ctx.tokens.sign(row!.id) };
}

export interface ApiResult<T = any> {
  status: number;
  body: T;
}

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

/** Calls /api/v1 routes in-process. */
export function client(t: TestApp) {
  return async function call<T = any>(
    method: Method,
    url: string,
    opts: { token?: string; body?: unknown; query?: Record<string, string | number>; headers?: Record<string, string> } = {},
  ): Promise<ApiResult<T>> {
    const query = opts.query ? Object.fromEntries(Object.entries(opts.query).map(([k, v]) => [k, String(v)])) : undefined;
    const res = await t.app.inject({
      method,
      url: `/api/v1${url}`,
      query,
      payload: opts.body as never,
      headers: { ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}), ...opts.headers },
    });
    return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : null };
  };
}

/** Builds a multipart body with image files for POST /uploads. */
export function multipart(files: Array<{ name?: string; filename: string; content: Buffer; type?: string }>) {
  const boundary = `----avgo${Math.random().toString(16).slice(2)}`;
  const chunks: Buffer[] = [];
  for (const f of files) {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${f.name ?? 'files'}"; filename="${f.filename}"\r\nContent-Type: ${f.type ?? 'image/jpeg'}\r\n\r\n`,
      ),
      f.content,
      Buffer.from('\r\n'),
    );
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return { payload: Buffer.concat(chunks), headers: { 'content-type': `multipart/form-data; boundary=${boundary}` } };
}

/** A small JPEG photo. */
export function samplePhoto(width = 640, height = 480): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r: 200, g: 60, b: 40 } } })
    .jpeg({ quality: 80 })
    .toBuffer();
}

/** Uploads images and returns the media ids. */
export async function uploadPhotos(t: TestApp, token: string, count = 1): Promise<string[]> {
  const files = await Promise.all(
    Array.from({ length: count }, async (_, i) => ({ filename: `photo${i}.jpg`, content: await samplePhoto() })),
  );
  const { payload, headers } = multipart(files);
  const res = await t.app.inject({
    method: 'POST',
    url: '/api/v1/uploads',
    payload,
    headers: { ...headers, authorization: `Bearer ${token}` },
  });
  if (res.statusCode !== 201) throw new Error(`upload failed: ${res.statusCode} ${res.body}`);
  return (JSON.parse(res.body) as Array<{ id: string }>).map((m) => m.id);
}

/** A Tashkent business payload for POST /businesses. */
export function businessPayload(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Test Avto Servis',
    sellsParts: true,
    providesServices: true,
    phone: '+998901112233',
    address: "Chilonzor tumani, Bunyodkor ko'chasi, 1",
    regionSlug: 'toshkent-sh',
    lat: 41.2756,
    lng: 69.2034,
    ...overrides,
  };
}
