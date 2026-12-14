import { existsSync } from 'node:fs';
import { connect, type AddressInfo } from 'node:net';
import path from 'node:path';
import { Writable } from 'node:stream';
import { eq, sql } from 'drizzle-orm';
import type { FastifyRequest } from 'fastify';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadConfig, telegramSecret } from '../src/config';
import { media, mediaFiles } from '../src/db/schema';
import { purgeExpired } from '../src/services/housekeeping';
import { DbStorage } from '../src/services/storage';
import { client, createTestApp, createUser, uploadPhotos, type TestApp } from './helpers';

/** Settings from the given variables alone (a session secret keeps the dev warning out of the test log). */
const settings = (env: Record<string, string>) => loadConfig({ JWT_SECRET: 'test-secret-test-secret-test-secret-123', ...env });

/** Hosts without a lasting disk (Render): UPLOAD_STORAGE=db keeps the photos in the database. */
describe('photos in the database', () => {
  let t: TestApp;
  let api: ReturnType<typeof client>;

  beforeAll(async () => {
    t = await createTestApp({ env: { UPLOAD_STORAGE: 'db' } });
    api = client(t);
  });
  afterAll(() => t.close());

  async function pathsOf(mediaId: string): Promise<[string, string]> {
    const [row] = await t.database.db.select().from(media).where(eq(media.id, mediaId));
    return [row!.path, row!.thumbPath];
  }

  it('stores and serves them without touching the disk', async () => {
    expect(t.ctx.storage.kind).toBe('db');
    const user = await createUser(t);
    const [id] = await uploadPhotos(t, user.token);
    const [main, thumb] = await pathsOf(id!);
    const uploadDir = path.resolve(t.ctx.config.uploadDir);
    expect(existsSync(path.join(uploadDir, main))).toBe(false);

    const stored = await t.database.db.select({ path: mediaFiles.path }).from(mediaFiles);
    expect(stored.map((r) => r.path)).toEqual(expect.arrayContaining([main, thumb]));

    for (const rel of [main, thumb]) {
      const res = await t.app.inject({ method: 'GET', url: `/uploads/${rel}` });
      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toBe('image/webp');
      expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
      expect((await sharp(res.rawPayload).metadata()).format).toBe('webp');
      // The AI reads the same bytes.
      expect((await t.ctx.storage.read(rel)).equals(res.rawPayload)).toBe(true);
    }
    const head = await t.app.inject({ method: 'HEAD', url: `/uploads/${thumb}` });
    expect(head.statusCode).toBe(200);
    expect(head.headers['content-type']).toBe('image/webp');
  });

  it('answers 404 for files that are not there or paths it never makes', async () => {
    for (const rel of ['2026/12/00000000-0000-4000-8000-000000000000.webp', '../../etc/passwd', '2026/12/x.webp', '']) {
      const res = await t.app.inject({ method: 'GET', url: `/uploads/${rel}` });
      expect(res.statusCode, rel).toBe(404);
      expect(res.json().error.code).toBe('NOT_FOUND');
    }
    await expect(t.ctx.storage.read('2026/12/00000000-0000-4000-8000-000000000000.webp')).rejects.toThrow();
  });

  it('deletes them with the account', async () => {
    const user = await createUser(t);
    const ids = await uploadPhotos(t, user.token, 2);
    const paths = (await Promise.all(ids.map(pathsOf))).flat();
    const count = async () =>
      (await t.database.db.select({ path: mediaFiles.path }).from(mediaFiles)).filter((r) => paths.includes(r.path)).length;
    expect(await count()).toBe(4);
    expect((await api('DELETE', '/me', { token: user.token })).status).toBe(204);
    expect(await count()).toBe(0);
  });

  it('sweeps away files no photo points to, once a day has passed', async () => {
    const user = await createUser(t);
    const [id] = await uploadPhotos(t, user.token);
    const [main, thumb] = await pathsOf(id!);
    const old = new Date(Date.now() - 2 * 24 * 3600_000);
    const orphanOld = '2026/01/11111111-1111-4111-8111-111111111111.webp';
    const orphanNew = '2026/01/22222222-2222-4222-8222-222222222222.webp';
    await t.database.db.insert(mediaFiles).values([
      { path: orphanOld, data: Buffer.from('x'), createdAt: old },
      { path: orphanNew, data: Buffer.from('y') },
    ]);
    // A photo in use stays however old its files are.
    await t.database.db.update(mediaFiles).set({ createdAt: old }).where(sql`${mediaFiles.path} in (${main}, ${thumb})`);

    const deleted = await purgeExpired(t.database.db);
    expect(deleted.mediaFiles).toBe(1);
    const left = (await t.database.db.select({ path: mediaFiles.path }).from(mediaFiles)).map((r) => r.path);
    expect(left).not.toContain(orphanOld);
    expect(left).toEqual(expect.arrayContaining([orphanNew, main, thumb]));
  });

  it('is chosen by UPLOAD_STORAGE', () => {
    expect(t.ctx.storage).toBeInstanceOf(DbStorage);
    expect(settings({ UPLOAD_STORAGE: '' }).uploadStorage).toBe('disk');
    expect(settings({ UPLOAD_STORAGE: 'DB' }).uploadStorage).toBe('db');
    expect(() => settings({ UPLOAD_STORAGE: 's3' })).toThrow(/UPLOAD_STORAGE/);
  });
});

/**
 * In production every visitor's request passes the host's edge proxy, which adds X-Forwarded-For; the
 * website's server calls the API from inside the private network without it.
 */
describe('request limits', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp({ env: { NODE_ENV: 'production', CLIENT_IP_HEADER: 'True-Client-IP' } });
  });
  afterAll(() => t.close());

  const meta = (headers: Record<string, string>, remoteAddress = '10.20.30.40') =>
    t.app.inject({ method: 'GET', url: '/api/v1/meta', headers, remoteAddress });

  it('count each visitor by the address the edge gives, however X-Forwarded-For is forged', async () => {
    for (let i = 0; i < 300; i++) {
      const res = await meta({ 'x-forwarded-for': `198.51.100.${i % 250}, 203.0.113.9`, 'true-client-ip': '203.0.113.9' });
      expect(res.statusCode).toBe(200);
    }
    expect((await meta({ 'x-forwarded-for': '198.51.100.1', 'true-client-ip': '203.0.113.9' })).statusCode).toBe(429);
    // Another visitor is not held back.
    expect((await meta({ 'x-forwarded-for': '203.0.113.10', 'true-client-ip': '203.0.113.10' })).statusCode).toBe(200);
  });

  it('do not hold back the website server rendering pages', async () => {
    for (let i = 0; i < 320; i++) {
      expect((await meta({})).statusCode).toBe(200);
    }
    // The same address with X-Forwarded-For is a visitor's request.
    expect((await meta({ 'x-forwarded-for': '203.0.113.9', 'true-client-ip': '203.0.113.9' })).statusCode).toBe(429);
    // A public address without the header is not the website either (counted by its own address).
    for (let i = 0; i < 300; i++) await meta({}, '198.51.100.77');
    expect((await meta({}, '198.51.100.77')).statusCode).toBe(429);
  });
});

/** Waits until the check passes, polling briefly; fails after a few seconds. */
async function waitFor(check: () => boolean): Promise<void> {
  const until = Date.now() + 5000;
  while (!check()) {
    if (Date.now() > until) throw new Error('Timed out waiting');
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

/** Mobile connections drop mid-upload; the host's proxies then close the connection to the API. */
describe('a visitor whose connection drops during an upload', () => {
  let t: TestApp;
  let port: number;
  const logs: Array<{ level: number; msg: string; reqId?: string }> = [];
  const requests: FastifyRequest[] = [];
  /** How each request's handler ended: the code of the error it stopped with. */
  const endedWith = new Map<string, string>();

  beforeAll(async () => {
    const stream = new Writable({
      write(chunk, _encoding, done) {
        logs.push(JSON.parse(String(chunk)));
        done();
      },
    });
    t = await createTestApp({
      logger: { level: 'info', stream },
      setup: (app) => {
        app.addHook('onRequest', async (request) => {
          requests.push(request);
        });
        // Lets the test reach the upload only once the visitor has gone.
        app.addHook('preHandler', async (request) => {
          if (request.headers['x-test-hold']) await waitFor(() => request.raw.destroyed);
        });
        app.addHook('onError', async (request, _reply, error) => {
          endedWith.set(request.id, (error as { code?: string }).code ?? 'none');
        });
      },
    });
    await t.app.listen({ port: 0, host: '127.0.0.1' });
    port = (t.app.server.address() as AddressInfo).port;
  });
  afterAll(() => t.close());

  /** Starts a photo upload by hand and sends only the start of the photo, as a dropping connection does. */
  async function startUpload(extraHeaders = '') {
    const user = await createUser(t);
    const socket = connect(port, '127.0.0.1');
    await new Promise((resolve) => socket.once('connect', resolve));
    const boundary = 'avgo-test';
    socket.write(
      `POST /api/v1/uploads HTTP/1.1\r\nhost: localhost\r\nauthorization: Bearer ${user.token}\r\n${extraHeaders}` +
        `content-type: multipart/form-data; boundary=${boundary}\r\ncontent-length: 200000\r\n\r\n` +
        `--${boundary}\r\ncontent-disposition: form-data; name="file"; filename="a.jpg"\r\ncontent-type: image/jpeg\r\n\r\n` +
        'x'.repeat(1000),
    );
    const known = requests.length;
    await waitFor(() => requests.length > known);
    return { socket, request: requests.at(-1)! };
  }

  it('while the photo is being read is no server error', async () => {
    const { socket, request } = await startUpload();
    await waitFor(() => request.raw.readableFlowing === true);
    socket.destroy();
    await waitFor(() => endedWith.has(request.id));
    expect(endedWith.get(request.id)).toBe('ECONNRESET');
    const lines = logs.filter((line) => line.reqId === request.id);
    expect(lines.map((line) => line.msg)).toContain('The connection closed before the request finished');
    expect(lines.filter((line) => line.level >= 50)).toEqual([]);
  });

  it('before the photo is read does not leave the request waiting for ever', async () => {
    const { socket, request } = await startUpload('x-test-hold: 1\r\n');
    socket.destroy();
    await waitFor(() => endedWith.has(request.id));
    expect(endedWith.get(request.id)).toBe('ABORTED');
    expect(logs.filter((line) => line.reqId === request.id && line.level >= 50)).toEqual([]);
  });
});

describe('settings for hosts', () => {
  it('turns a generated secret into one Telegram accepts', () => {
    expect(telegramSecret('')).toBe('');
    expect(telegramSecret('abc_DEF-123')).toBe('abc_DEF-123');
    const fromBase64 = telegramSecret('q8l+Vx/2Zk3eYt9Rr0aH1cJmNoPq4sTuVwXyZ5b6C7D=');
    expect(fromBase64).toMatch(/^[0-9a-f]{64}$/);
    expect(telegramSecret('q8l+Vx/2Zk3eYt9Rr0aH1cJmNoPq4sTuVwXyZ5b6C7D=')).toBe(fromBase64);
    expect(settings({ TELEGRAM_WEBHOOK_SECRET: ' a+b ' }).telegram.webhookSecret).toBe(telegramSecret('a+b'));
  });

  it('sends SMS through Eskiz once its sign-in is set, unless told otherwise', () => {
    expect(settings({}).sms.provider).toBe('console');
    expect(settings({ ESKIZ_EMAIL: 'a@b.uz', ESKIZ_PASSWORD: 'x' }).sms.provider).toBe('eskiz');
    expect(settings({ SMS_PROVIDER: 'console', ESKIZ_EMAIL: 'a@b.uz', ESKIZ_PASSWORD: 'x' }).sms.provider).toBe('console');
    expect(settings({ SMS_PROVIDER: 'eskiz' }).sms.provider).toBe('eskiz');
  });

  it('reads the visitor address header in lower case', () => {
    expect(settings({ CLIENT_IP_HEADER: ' True-Client-IP ' }).clientIpHeader).toBe('true-client-ip');
    expect(settings({}).clientIpHeader).toBe('');
  });
});
