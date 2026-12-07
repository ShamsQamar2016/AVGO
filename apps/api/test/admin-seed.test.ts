import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { reindexSearch } from '../src/db/reindex';
import { DEMO_USERS, seedDemo } from '../src/db/seed';
import { businessPayload, client, createTestApp, createUser, type TestApp } from './helpers';

let t: TestApp;
let api: ReturnType<typeof client>;

beforeAll(async () => {
  t = await createTestApp();
  api = client(t);
});
afterAll(() => t.close());

describe('admin', () => {
  it('is closed to regular users', async () => {
    const user = await createUser(t);
    expect((await api('GET', '/admin/stats', { token: user.token })).status).toBe(403);
    expect((await api('GET', '/admin/stats')).status).toBe(401);
  });

  it('moderates businesses, listings and users', async () => {
    const admin = await createUser(t, { isAdmin: true });
    const owner = await createUser(t, { name: 'Qoidabuzar' });
    const biz = await api('POST', '/businesses', { token: owner.token, body: businessPayload({ name: 'Shubhali Do‘kon', providesServices: false }) });
    const listing = await api('POST', '/listings', {
      token: owner.token,
      body: { businessId: biz.body.id, title: 'Shubhali qism', categorySlug: 'other', condition: 'used', price: 1000 },
    });

    const stats = await api('GET', '/admin/stats', { token: admin.token });
    expect(stats.body).toMatchObject({ businesses: 1, pendingVerification: 1, activeListings: 1 });

    const verified = await api('PATCH', `/admin/businesses/${biz.body.id}`, { token: admin.token, body: { isVerified: true } });
    expect(verified.body.isVerified).toBe(true);
    const unverified = await api('GET', '/admin/businesses', { token: admin.token, query: { verified: 'false' } });
    expect(unverified.body.total).toBe(0);

    const blocked = await api('PATCH', `/admin/listings/${listing.body.id}`, { token: admin.token, body: { status: 'blocked' } });
    expect(blocked.body.status).toBe('blocked');
    expect((await api('GET', '/listings', { query: { q: 'shubhali' } })).body.total).toBe(0);
    // The owner cannot put a blocked listing back.
    const sneaky = await api('PATCH', `/listings/${listing.body.id}`, { token: owner.token, body: { status: 'active' } });
    expect(sneaky.status).toBe(403);

    const hidden = await api('PATCH', `/admin/businesses/${biz.body.id}`, { token: admin.token, body: { status: 'hidden' } });
    expect(hidden.body.status).toBe('hidden');
    expect((await api('GET', `/businesses/${biz.body.id}`)).status).toBe(404);
    expect((await api('GET', `/businesses/${biz.body.id}`, { token: owner.token })).status).toBe(200);

    const found = await api('GET', '/admin/users', { token: admin.token, query: { q: owner.phone.slice(-7) } });
    expect(found.body.items.map((u: { id: string }) => u.id)).toEqual([owner.id]);
    const ban = await api('PATCH', `/admin/users/${owner.id}`, { token: admin.token, body: { isBlocked: true } });
    expect(ban.body.isBlocked).toBe(true);
    const after = await api('GET', '/me', { token: owner.token });
    expect(after.status).toBe(403);
    expect(after.body.error.code).toBe('BLOCKED');
    expect((await api('PATCH', `/admin/users/${admin.id}`, { token: admin.token, body: { isBlocked: true } })).status).toBe(400);
  });
});

describe('demo data', () => {
  it('seeds once and is searchable', async () => {
    const summary = await seedDemo(t.database.db);
    expect(summary).toMatchObject({ businesses: 7, listings: 19, reviews: 9, requests: 3 });
    expect(await seedDemo(t.database.db)).toBeNull();

    const pads = await api('GET', '/listings', { query: { q: 'колодка кобальт' } });
    expect(pads.body.items[0].title).toContain('kolodka');
    const oilFilter = await api('GET', '/listings', { query: { q: 'фильтр масла джентра' } });
    expect(oilFilter.body.items.map((l: { title: string }) => l.title)).toContain('Moy filtri — Gentra, Lacetti, Cobalt');

    const services = await api('GET', '/businesses', { query: { kind: 'services', category: 'diagnostics', region: 'toshkent-sh' } });
    expect(services.body.items[0]).toMatchObject({ slug: 'motor-servis-yunusobod', ratingCount: 3 });
    expect(services.body.items[0].ratingAvg).toBeCloseTo(4.7, 1);

    const near = await api('GET', '/businesses', { query: { sort: 'distance', lat: 41.2756, lng: 69.2034 } });
    expect(near.body.items[0].slug).toBe('avto-detal-chilonzor');

    // Demo sellers can sign in and see their work.
    const otp = await api('POST', '/auth/otp/request', { body: { phone: DEMO_USERS.sardor.phone } });
    const login = await api('POST', '/auth/otp/verify', { body: { phone: DEMO_USERS.sardor.phone, code: otp.body.devCode } });
    const mine = await api('GET', '/me/businesses', { token: login.body.token });
    expect(mine.body.map((b: { slug: string }) => b.slug)).toEqual(['avto-detal-chilonzor']);
    const orders = await api('GET', `/businesses/${mine.body[0].id}/orders`, { token: login.body.token, query: { status: 'new' } });
    expect(orders.body.total).toBe(1);
  });

  it('rebuilds search text without touching edit dates', async () => {
    const before = await api('GET', '/listings', { query: { pageSize: 50 } });
    const result = await reindexSearch(t.database.db);
    expect(result.listings).toBeGreaterThanOrEqual(19);
    const after = await api('GET', '/listings', { query: { pageSize: 50 } });
    expect(after.body.items.map((l: { updatedAt: string }) => l.updatedAt)).toEqual(before.body.items.map((l: { updatedAt: string }) => l.updatedAt));
  });
});
