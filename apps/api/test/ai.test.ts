import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { aiUsage, vehicles } from '../src/db/schema';
import { AiFailedError, AiRefusedError, type AiModel, type AiUsage, type ChatRequest, type StructuredRequest } from '../src/services/ai/model';
import { businessPayload, client, createTestApp, createUser, uploadPhotos, type TestApp, type TestUser } from './helpers';

const USAGE: AiUsage = { model: 'fake-model', inputTokens: 1200, outputTokens: 300, cacheReadTokens: 1000, cacheWriteTokens: 0 };

/** Stands in for Claude: returns scripted outputs, validated against the real output schemas. */
class FakeModel implements AiModel {
  readonly model = 'fake-model';
  structuredCalls: Array<StructuredRequest<unknown>> = [];
  chatCalls: ChatRequest[] = [];
  next: unknown = null;
  chatScript: (request: ChatRequest) => Promise<string> = async () => 'Salom!';

  async structured<T>(request: StructuredRequest<T>) {
    this.structuredCalls.push(request as StructuredRequest<unknown>);
    if (this.next instanceof Error) throw this.next;
    return { data: request.schema.parse(this.next), usage: USAGE };
  }

  async chat(request: ChatRequest) {
    this.chatCalls.push(request);
    return { text: await this.chatScript(request), usage: USAGE };
  }
}

/** Runs one of the chat tools the way the SDK tool runner does. */
async function runTool(request: ChatRequest, name: string, input: unknown): Promise<any> {
  const tool = request.tools.find((x) => x.name === name);
  if (!tool) throw new Error(`no tool ${name}`);
  const output = await tool.run(tool.parse(input));
  return JSON.parse(String(output));
}

let off: TestApp;
let t: TestApp;
let fake: FakeModel;
let api: ReturnType<typeof client>;
let seller: TestUser;
let driver: TestUser;
let shopId: string;
let serviceId: string;
let padsId: string;

beforeAll(async () => {
  off = await createTestApp({ aiModel: null });
  fake = new FakeModel();
  t = await createTestApp({ aiModel: fake });
  api = client(t);

  seller = await createUser(t, { name: 'Sotuvchi' });
  driver = await createUser(t, { name: 'Haydovchi' });
  shopId = (await api('POST', '/businesses', { token: seller.token, body: businessPayload({ name: 'Kolodka Market', providesServices: false }) })).body.id;
  const listing = (title: string, price: number) =>
    api('POST', '/listings', {
      token: seller.token,
      body: { businessId: shopId, title, categorySlug: 'brakes', condition: 'new', price, compat: [{ makeSlug: 'chevrolet', modelSlug: 'cobalt' }] },
    });
  padsId = (await listing('Old tormoz kolodkasi Cobalt', 180_000)).body.id;
  await listing('Orqa tormoz kolodkasi Cobalt', 150_000);
  await listing('Tormoz kolodkasi to‘plami Cobalt', 300_000);

  const owner = await createUser(t, { name: 'Usta' });
  serviceId = (await api('POST', '/businesses', { token: owner.token, body: businessPayload({ name: 'Tormoz Servis', sellsParts: false }) })).body.id;
  await api('POST', `/businesses/${serviceId}/offerings`, {
    token: owner.token,
    body: { categorySlug: 'brake-service', name: 'Kolodka almashtirish', priceFrom: 80_000 },
  });
  await t.database.db.insert(vehicles).values({ userId: driver.id, makeSlug: 'chevrolet', modelSlug: 'cobalt', year: 2021 });
});
afterAll(async () => {
  await t.close();
  await off.close();
});

describe('without an API key', () => {
  it('reports AI as off and refuses AI features', async () => {
    const offApi = client(off);
    expect((await offApi('GET', '/ai/status')).body).toEqual({ enabled: false, model: null });
    const user = await createUser(off);
    const res = await offApi('POST', '/ai/chat', { token: user.token, body: { messages: [{ role: 'user', content: 'Salom' }] } });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('AI_DISABLED');
  });

  it('still parses searches with the rules', async () => {
    const res = await client(off)('POST', '/ai/search', { body: { q: 'Cobalt 2019 uchun old kolodka kerak' } });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ source: 'rules', kind: 'parts', makeSlug: 'chevrolet', modelSlug: 'cobalt', year: 2019, partCategory: 'brakes' });
  });
});

describe('listing draft from photos', () => {
  it('drafts a listing, cleans compatibility and suggests prices', async () => {
    const mediaIds = await uploadPhotos(t, seller.token, 2);
    fake.next = {
      title: '  Old tormoz kolodkalari — Cobalt  ',
      description: 'Yangi, qutisida.',
      categorySlug: 'brakes',
      condition: 'new',
      brand: ' ',
      oemNumber: '96534653',
      isUniversal: false,
      compat: [
        { makeSlug: 'chevrolet', modelSlug: 'cobalt', yearFrom: 2020, yearTo: 2012 },
        { makeSlug: 'chevrolet', modelSlug: 'cobalt', yearFrom: 2012, yearTo: 2020 },
        { makeSlug: 'chevrolet', modelSlug: 'no-such-model', yearFrom: null, yearTo: null },
        { makeSlug: 'other', modelSlug: null, yearFrom: null, yearTo: null },
      ],
      confidence: 'high',
      notes: null,
      searchQuery: 'tormoz kolodka',
    };
    const res = await api('POST', '/ai/listing-draft', { token: seller.token, body: { mediaIds, businessId: shopId, lang: 'ru' } });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: 'Old tormoz kolodkalari — Cobalt', brand: null, oemNumber: '96534653', confidence: 'high' });
    expect(res.body.compat).toEqual([
      { makeSlug: 'chevrolet', modelSlug: 'cobalt', yearFrom: 2012, yearTo: 2020 },
      { makeSlug: 'chevrolet', modelSlug: null, yearFrom: null, yearTo: null },
    ]);
    expect(res.body.priceStats).toMatchObject({ count: 3, min: 150_000, median: 180_000, max: 300_000 });

    const call = fake.structuredCalls.at(-1)!;
    expect(call.effort).toBe('medium');
    const content = call.content as Array<{ type: string; source?: { media_type: string; data: string }; text?: string }>;
    expect(content.filter((b) => b.type === 'image')).toHaveLength(2);
    expect(content[0]!.source!.media_type).toBe('image/webp');
    expect(content.at(-1)!.text).toContain('Russian');

    const [usage] = await t.database.db.select().from(aiUsage).where(eq(aiUsage.feature, 'listing_draft'));
    expect(usage).toMatchObject({ userId: seller.id, ok: true, inputTokens: 1200, cacheReadTokens: 1000, model: 'fake-model' });
  });

  it('only uses the caller’s own photos and businesses', async () => {
    const foreign = await uploadPhotos(t, driver.token);
    const photo = await api('POST', '/ai/listing-draft', { token: seller.token, body: { mediaIds: foreign } });
    expect(photo.body.error.code).toBe('UPLOAD_INVALID');
    const mine = await uploadPhotos(t, driver.token);
    const biz = await api('POST', '/ai/listing-draft', { token: driver.token, body: { mediaIds: mine, businessId: shopId } });
    expect(biz.status).toBe(403);
    expect((await api('POST', '/ai/listing-draft', { body: { mediaIds: mine } })).status).toBe(401);
  });
});

describe('identify a part or a problem', () => {
  it('explains the problem and finds parts and workshops', async () => {
    fake.next = {
      kind: 'problem',
      summary: 'Old tormoz kolodkalari yeyilgan bo‘lishi mumkin.',
      partName: 'Tormoz kolodkasi',
      partCategory: 'brakes',
      serviceCategory: 'brake-service',
      urgency: 'high',
      advice: ['  Tezlikni kamaytiring ', '', 'Ustaga ko‘rsating'],
      searchQuery: 'kolodka',
    };
    const vehicle = await api('GET', '/me/vehicles', { token: driver.token });
    const res = await api('POST', '/ai/identify', {
      token: driver.token,
      body: { text: 'Tormoz bosganda g‘ichirlaydi', vehicleId: vehicle.body[0].id, regionSlug: 'toshkent-sh' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ kind: 'problem', urgency: 'high', advice: ['Tezlikni kamaytiring', 'Ustaga ko‘rsating'] });
    expect(res.body.parts.map((l: { id: string }) => l.id)).toContain(padsId);
    expect(res.body.services.map((b: { id: string }) => b.id)).toEqual([serviceId]);
    const text = (fake.structuredCalls.at(-1)!.content as Array<{ text?: string }>).at(-1)!.text!;
    expect(text).toContain('Chevrolet Cobalt 2021');
    expect(text).toContain('g‘ichirlaydi');
  });

  it('needs a photo or a description', async () => {
    const res = await api('POST', '/ai/identify', { token: driver.token, body: {} });
    expect(res.status).toBe(400);
  });
});

describe('assistant chat', () => {
  it('answers with tool results turned into cards', async () => {
    fake.chatScript = async (request) => {
      const found = await runTool(request, 'search_parts', { query: 'old kolodka', make: 'chevrolet', model: 'cobalt' });
      expect(found.items[0]).toMatchObject({ seller: 'Kolodka Market', fits: 'Chevrolet Cobalt' });
      const shops = await runTool(request, 'search_services', { category: 'brake-service' });
      expect(shops.items[0].name).toBe('Tormoz Servis');
      return `Topdim: ${found.total} ta e'lon.`;
    };
    const res = await api('POST', '/ai/chat', {
      token: driver.token,
      body: {
        messages: [
          { role: 'assistant', content: 'Salom! Qanday yordam beray?' },
          { role: 'user', content: 'Cobalt uchun old kolodka kerak' },
        ],
        regionSlug: 'toshkent-sh',
      },
    });
    expect(res.status).toBe(200);
    expect(res.body.reply).toMatch(/^Topdim: \d+ ta e'lon\.$/);
    expect(res.body.cards.map((c: { type: string }) => c.type)).toContain('listing');
    expect(res.body.cards.map((c: { type: string }) => c.type)).toContain('business');

    const call = fake.chatCalls.at(-1)!;
    expect(call.messages[0]!.role).toBe('user');
    const context = call.messages.at(-1)!;
    expect(context.role).toBe('system');
    expect(String(context.content)).toContain('Chevrolet Cobalt 2021');
    expect(call.tools.map((x) => x.name).sort()).toEqual(['price_stats', 'search_parts', 'search_services']);
    expect(call.effort).toBe('low');
  });

  it('gives sellers tools about their own business', async () => {
    await api('POST', '/requests', { token: driver.token, body: { title: 'Cobalt fonari', regionSlug: 'toshkent-sh' } });
    fake.chatScript = async (request) => {
      const overview = await runTool(request, 'business_overview', {});
      expect(overview).toMatchObject({ business: 'Kolodka Market', activeListings: 3, openRequestsInRegion: 1 });
      const requests = await runTool(request, 'open_requests', {});
      expect(requests.items[0].title).toBe('Cobalt fonari');
      return 'Tayyor';
    };
    const res = await api('POST', '/ai/chat', {
      token: seller.token,
      body: { mode: 'seller', messages: [{ role: 'user', content: 'Do‘konim qanday ishlayapti?' }] },
    });
    expect(res.status).toBe(200);
    expect(res.body.cards.map((c: { type: string }) => c.type)).toEqual(['request']);
    expect(fake.chatCalls.at(-1)!.tools.map((x) => x.name)).toContain('open_requests');
  });

  it('rejects a conversation that does not end with the user', async () => {
    const res = await api('POST', '/ai/chat', { token: driver.token, body: { messages: [{ role: 'assistant', content: 'Salom' }] } });
    expect(res.status).toBe(400);
  });
});

describe('smart search', () => {
  it('uses the rules for short clear queries', async () => {
    const before = fake.structuredCalls.length;
    const res = await api('POST', '/ai/search', { body: { q: 'kolodka cobalt' } });
    expect(res.body).toMatchObject({ source: 'rules', partCategory: 'brakes', makeSlug: 'chevrolet', modelSlug: 'cobalt' });
    expect(fake.structuredCalls.length).toBe(before);
  });

  it('asks the model for longer queries and keeps only valid values', async () => {
    fake.next = {
      kind: 'parts',
      q: ' old kolodka ',
      partCategory: 'brakes',
      serviceCategory: null,
      makeSlug: 'chevrolet',
      modelSlug: 'not-a-model',
      year: 1950,
      regionSlug: 'toshkent-sh',
      condition: 'new',
      maxPrice: 0,
    };
    const res = await api('POST', '/ai/search', { body: { q: 'Toshkentda Cobalt uchun arzon yangi old kolodka qayerda bor' } });
    expect(res.body).toEqual({
      kind: 'parts',
      q: 'old kolodka',
      partCategory: 'brakes',
      serviceCategory: null,
      makeSlug: 'chevrolet',
      modelSlug: null,
      year: null,
      regionSlug: 'toshkent-sh',
      condition: 'new',
      maxPrice: null,
      source: 'ai',
    });
  });

  it('falls back to the rules when the model fails', async () => {
    fake.next = new Error('network down');
    const res = await api('POST', '/ai/search', { body: { q: 'Gentra 2018 uchun orqa amortizator kerak edi' } });
    expect(res.body).toMatchObject({ source: 'rules', makeSlug: 'chevrolet', modelSlug: 'gentra', year: 2018 });
  });
});

describe('errors and limits', () => {
  it('maps a refusal and a failure to clear errors and logs them', async () => {
    const user = await createUser(t);
    fake.next = new AiRefusedError(USAGE);
    const refused = await api('POST', '/ai/identify', { token: user.token, body: { text: 'Nima bu?' } });
    expect(refused.status).toBe(422);
    expect(refused.body.error.code).toBe('AI_REFUSED');

    fake.next = new AiFailedError('no output');
    const failed = await api('POST', '/ai/identify', { token: user.token, body: { text: 'Nima bu?' } });
    expect(failed.status).toBe(502);
    expect(failed.body.error.code).toBe('AI_FAILED');

    const rows = await t.database.db.select().from(aiUsage).where(eq(aiUsage.userId, user.id));
    expect(rows.map((r) => [r.ok, r.error])).toEqual(
      expect.arrayContaining([
        [false, 'refusal'],
        [false, 'no output'],
      ]),
    );
  });

  it('enforces the hourly limit per user', async () => {
    const user = await createUser(t);
    const limit = t.ctx.config.ai.hourlyLimit;
    await t.database.db.insert(aiUsage).values(Array.from({ length: limit }, () => ({ userId: user.id, feature: 'chat_customer', model: 'fake-model', ok: true })));
    const res = await api('POST', '/ai/chat', { token: user.token, body: { messages: [{ role: 'user', content: 'Salom' }] } });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('AI_LIMIT');
    // Search keeps working on the rules.
    const search = await api('POST', '/ai/search', { token: user.token, body: { q: 'Toshkentda Cobalt uchun arzon yangi old kolodka qayerda bor' } });
    expect(search.body.source).toBe('rules');
  });
});
