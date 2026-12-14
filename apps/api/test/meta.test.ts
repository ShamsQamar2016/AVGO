import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config';
import { client, createTestApp, type TestApp } from './helpers';

let t: TestApp;
let api: ReturnType<typeof client>;

beforeAll(async () => {
  t = await createTestApp();
  api = client(t);
});
afterAll(() => t.close());

const PLAY = 'https://play.google.com/store/apps/details?id=uz.avgo.app';
const APK = 'https://github.com/ShamsQamar2016/AVGO/releases/latest/download/avgo.apk';

describe('Android app link', () => {
  it('is not offered until ANDROID_APP_URL is set', async () => {
    const res = await api('GET', '/meta');
    expect(res.status).toBe(200);
    expect(res.body.androidApp).toBeNull();
  });

  it('tells the website where to get the app', async () => {
    t.ctx.config.androidApp = { url: PLAY, store: 'play' };
    try {
      const res = await api('GET', '/meta');
      expect(res.body.androidApp).toEqual({ url: PLAY, store: 'play' });
    } finally {
      t.ctx.config.androidApp = null;
    }
  });

  it('tells a Google Play page from an APK file and refuses links that are not https', () => {
    const env = (url: string) => ({ NODE_ENV: 'test', JWT_SECRET: 'x'.repeat(32), ANDROID_APP_URL: url });
    expect(loadConfig(env('')).androidApp).toBeNull();
    expect(loadConfig(env('  ')).androidApp).toBeNull();
    expect(loadConfig(env(` ${PLAY} `)).androidApp).toEqual({ url: PLAY, store: 'play' });
    expect(loadConfig(env(APK)).androidApp).toEqual({ url: APK, store: 'apk' });
    for (const bad of ['http://avgo.uz/avgo.apk', 'avgo.apk', 'play.google.com/store/apps/details?id=uz.avgo.app', 'javascript:alert(1)']) {
      expect(() => loadConfig(env(bad)), bad).toThrow(/ANDROID_APP_URL/);
    }
  });
});
