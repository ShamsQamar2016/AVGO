import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loginTokens, otpCodes, users, vehicles } from '../src/db/schema';
import { createTelegramBot, type TelegramBot } from '../src/services/telegram';
import { signInitData, validateInitData } from '../src/services/telegram-auth';
import { client, createTestApp, createUser, nextPhone, type TestApp } from './helpers';

const BOT_TOKEN = '123456:TEST-token-for-garago';
const TG_ENV = { TELEGRAM_BOT_TOKEN: BOT_TOKEN, TELEGRAM_BOT_USERNAME: '@garago_test_bot', TELEGRAM_MODE: 'off' };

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
      first_name: 'Garago',
      username: 'garago_test_bot',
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
    expect(link.body.url).toBe(`https://t.me/garago_test_bot?start=login_${link.body.token}`);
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
