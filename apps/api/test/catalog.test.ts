import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { businessPayload, client, createTestApp, createUser, uploadPhotos, type TestApp, type TestUser } from './helpers';

let t: TestApp;
let api: ReturnType<typeof client>;
let seller: TestUser;
let shopId: string;

beforeAll(async () => {
  t = await createTestApp();
  api = client(t);
  seller = await createUser(t, { name: 'Sotuvchi' });
  const shop = await api('POST', '/businesses', {
    token: seller.token,
    body: businessPayload({ name: "Avto Detal Ko'kcha", providesServices: false, description: 'Chevrolet ehtiyot qismlari' }),
  });
  expect(shop.status).toBe(201);
  shopId = shop.body.id;
});
afterAll(() => t.close());

const listing = (overrides: Record<string, unknown> = {}) => ({
  businessId: shopId,
  title: 'Old tormoz kolodkasi',
  categorySlug: 'brakes',
  condition: 'new',
  price: 180_000,
  ...overrides,
});

describe('businesses', () => {
  it('creates a business with a readable slug and default hours', async () => {
    const owner = await createUser(t);
    const res = await api('POST', '/businesses', { token: owner.token, body: businessPayload({ name: 'Мотор Сервис' }) });
    expect(res.status).toBe(201);
    expect(res.body.slug).toBe('motor-servis');
    expect(res.body.workingHours.sun).toBeNull();
    expect(res.body.bays).toBe(1);
    expect(res.body.ownerId).toBe(owner.id);

    const second = await api('POST', '/businesses', { token: owner.token, body: businessPayload({ name: 'Motor Servis' }) });
    expect(second.body.slug).toMatch(/^motor-servis-[0-9a-f]{4}$/);

    const bySlug = await api('GET', '/businesses/motor-servis');
    expect(bySlug.status).toBe(200);
    expect(bySlug.body.id).toBe(res.body.id);
    expect(bySlug.body.ownerId).toBeUndefined();
  });

  it('requires at least one activity and valid hours', async () => {
    const owner = await createUser(t);
    const none = await api('POST', '/businesses', { token: owner.token, body: businessPayload({ sellsParts: false, providesServices: false }) });
    expect(none.status).toBe(400);
    const hours = await api('POST', '/businesses', {
      token: owner.token,
      body: businessPayload({ workingHours: { mon: ['19:00', '09:00'], tue: null, wed: null, thu: null, fri: null, sat: null, sun: null } }),
    });
    expect(hours.status).toBe(400);
    expect((await api('POST', '/businesses', { body: businessPayload() })).status).toBe(401);
  });

  it('keeps fields that a partial update does not send', async () => {
    const owner = await createUser(t);
    const hours = { mon: ['08:00', '20:00'], tue: ['08:00', '20:00'], wed: null, thu: null, fri: null, sat: null, sun: null };
    const created = await api('POST', '/businesses', {
      token: owner.token,
      body: businessPayload({ workingHours: hours, bays: 4, district: 'Chilonzor', description: 'Eski tavsif' }),
    });
    const patched = await api('PATCH', `/businesses/${created.body.id}`, { token: owner.token, body: { name: 'Yangi nom' } });
    expect(patched.status).toBe(200);
    expect(patched.body).toMatchObject({ name: 'Yangi nom', bays: 4, workingHours: hours, district: 'Chilonzor', description: 'Eski tavsif' });

    const cleared = await api('PATCH', `/businesses/${created.body.id}`, { token: owner.token, body: { description: '', district: null } });
    expect(cleared.body).toMatchObject({ description: null, district: null, bays: 4 });

    const stranger = await createUser(t);
    expect((await api('PATCH', `/businesses/${created.body.id}`, { token: stranger.token, body: { name: 'X' } })).status).toBe(403);
    expect((await api('PATCH', `/businesses/${created.body.id}`, { token: owner.token, body: { sellsParts: false, providesServices: false } })).status).toBe(400);
  });

  it('manages services and finds businesses by service', async () => {
    const owner = await createUser(t);
    const biz = await api('POST', '/businesses', {
      token: owner.token,
      body: businessPayload({ name: 'Tez Shina', sellsParts: true, providesServices: false, lat: 41.326, lng: 69.334 }),
    });
    const id = biz.body.id;
    const offering = await api('POST', `/businesses/${id}/offerings`, {
      token: owner.token,
      body: { categorySlug: 'tire-service', name: 'Shina montaj', priceFrom: 80_000, priceTo: 120_000, durationMin: 40 },
    });
    expect(offering.status).toBe(201);
    expect(offering.body).toMatchObject({ isActive: true, durationMin: 40 });

    const badRange = await api('PATCH', `/businesses/${id}/offerings/${offering.body.id}`, { token: owner.token, body: { priceTo: 10_000 } });
    expect(badRange.status).toBe(400);
    const renamed = await api('PATCH', `/businesses/${id}/offerings/${offering.body.id}`, {
      token: owner.token,
      body: { name: 'Shinomontaj (4 g‘ildirak)' },
    });
    expect(renamed.body).toMatchObject({ priceFrom: 80_000, priceTo: 120_000, durationMin: 40, isActive: true });

    // Adding a service turns on "provides services" and makes the business findable by it.
    const detail = await api('GET', `/businesses/${id}`);
    expect(detail.body.providesServices).toBe(true);
    expect(detail.body.serviceCategories).toEqual(['tire-service']);
    expect(detail.body.minPrice).toBe(80_000);

    const byCategory = await api('GET', '/businesses', { query: { kind: 'services', category: 'tire-service' } });
    expect(byCategory.body.items.map((b: { id: string }) => b.id)).toContain(id);
    const byWords = await api('GET', '/businesses', { query: { q: 'шиномонтаж' } });
    expect(byWords.body.items.map((b: { id: string }) => b.id)).toContain(id);

    const near = await api('GET', '/businesses', { query: { sort: 'distance', lat: 41.33, lng: 69.33 } });
    expect(near.body.items[0].id).toBe(id);
    expect(near.body.items[0].distanceKm).toBeLessThan(1);

    expect((await api('DELETE', `/businesses/${id}/offerings/${offering.body.id}`, { token: owner.token })).status).toBe(204);
    const after = await api('GET', '/businesses', { query: { category: 'tire-service' } });
    expect(after.body.items.map((b: { id: string }) => b.id)).not.toContain(id);
  });

  it('limits businesses per user', async () => {
    const owner = await createUser(t);
    for (let i = 0; i < 5; i++) {
      expect((await api('POST', '/businesses', { token: owner.token, body: businessPayload({ name: `Do'kon ${i}` }) })).status).toBe(201);
    }
    const sixth = await api('POST', '/businesses', { token: owner.token, body: businessPayload({ name: 'Oltinchi' }) });
    expect(sixth.status).toBe(400);
    expect(sixth.body.error.code).toBe('LIMIT_REACHED');
  });
});

describe('listings', () => {
  it('creates a listing with photos and car compatibility', async () => {
    const mediaIds = await uploadPhotos(t, seller.token, 2);
    const res = await api('POST', '/listings', {
      token: seller.token,
      body: listing({
        title: 'Old tormoz kolodkalari Cobalt',
        oemNumber: '96-534-653',
        mediaIds,
        compat: [
          { makeSlug: 'chevrolet', modelSlug: 'cobalt', yearFrom: 2020, yearTo: 2012 },
          { makeSlug: 'chevrolet', modelSlug: 'cobalt', yearFrom: 2012, yearTo: 2020 },
        ],
      }),
    });
    expect(res.status).toBe(201);
    expect(res.body.images).toHaveLength(2);
    expect(res.body.images[0].url).toMatch(/^\/uploads\/\d{4}\/\d{2}\/[0-9a-f-]+\.webp$/);
    // Reversed years are swapped and the duplicate is dropped.
    expect(res.body.compat).toEqual([{ makeSlug: 'chevrolet', modelSlug: 'cobalt', yearFrom: 2012, yearTo: 2020 }]);
    expect(res.body.business.id).toBe(shopId);

    // Someone else's photo cannot be attached.
    const other = await createUser(t);
    const foreign = await uploadPhotos(t, other.token);
    const stolen = await api('POST', '/listings', { token: seller.token, body: listing({ mediaIds: foreign }) });
    expect(stolen.status).toBe(400);
    expect(stolen.body.error.code).toBe('UPLOAD_INVALID');
  });

  it('only lets the owner of a parts business post', async () => {
    const stranger = await createUser(t);
    expect((await api('POST', '/listings', { token: stranger.token, body: listing() })).status).toBe(403);

    const owner = await createUser(t);
    const service = await api('POST', '/businesses', { token: owner.token, body: businessPayload({ sellsParts: false }) });
    const res = await api('POST', '/listings', { token: owner.token, body: listing({ businessId: service.body.id }) });
    expect(res.status).toBe(400);
  });

  it('finds listings across spellings, scripts and car names', async () => {
    await api('POST', '/listings', {
      token: seller.token,
      body: listing({
        title: 'Moy filtri Gentra',
        categorySlug: 'filters',
        price: 45_000,
        compat: [{ makeSlug: 'chevrolet', modelSlug: 'gentra' }],
      }),
    });
    await api('POST', '/listings', {
      token: seller.token,
      body: listing({ title: 'Motor moyi 5W-30, 4 litr', categorySlug: 'oils', price: 320_000, isUniversal: true }),
    });
    await api('POST', '/listings', {
      token: seller.token,
      body: listing({
        title: 'Amortizator old',
        categorySlug: 'suspension',
        price: 260_000,
        compat: [{ makeSlug: 'chevrolet', modelSlug: 'spark', yearFrom: 2010, yearTo: 2015 }],
      }),
    });

    const titles = async (query: Record<string, string | number>) =>
      (await api('GET', '/listings', { query })).body.items.map((l: { title: string }) => l.title);

    expect(await titles({ q: 'kolodka' })).toContain('Old tormoz kolodkalari Cobalt');
    expect(await titles({ q: 'колодка кобальт' })).toContain('Old tormoz kolodkalari Cobalt');
    expect(await titles({ q: 'kolodka gentra' })).not.toContain('Old tormoz kolodkalari Cobalt');
    expect(await titles({ q: 'фильтр масла джентра' })).toContain('Moy filtri Gentra');
    // OEM numbers match with or without separators.
    expect(await titles({ q: '96534653' })).toContain('Old tormoz kolodkalari Cobalt');

    // Car filters: declared compatibility or universal parts.
    const cobalt = await titles({ make: 'chevrolet', model: 'cobalt' });
    expect(cobalt).toContain('Old tormoz kolodkalari Cobalt');
    expect(cobalt).toContain('Motor moyi 5W-30, 4 litr');
    expect(cobalt).not.toContain('Moy filtri Gentra');
    // A year outside the declared range excludes the listing.
    expect(await titles({ make: 'chevrolet', model: 'spark', year: 2019 })).not.toContain('Amortizator old');
    expect(await titles({ make: 'chevrolet', model: 'spark', year: 2012 })).toContain('Amortizator old');

    const cheapFirst = await titles({ sort: 'price_asc', priceMax: 300_000 });
    expect(cheapFirst[0]).toBe('Moy filtri Gentra');
    expect(cheapFirst).not.toContain('Motor moyi 5W-30, 4 litr');
  });

  it('reports price statistics', async () => {
    const stats = await api('GET', '/listings/price-stats', { query: { category: 'brakes' } });
    expect(stats.status).toBe(200);
    expect(stats.body.count).toBeGreaterThanOrEqual(1);
    expect(stats.body.min).toBeLessThanOrEqual(stats.body.median);
  });

  it('counts views from visitors only and shows similar parts', async () => {
    const created = await api('POST', '/listings', { token: seller.token, body: listing({ title: 'Tormoz diski Cobalt' }) });
    const id = created.body.id;
    await api('GET', `/listings/${id}`);
    await api('GET', `/listings/${id}`);
    await api('GET', `/listings/${id}`, { token: seller.token });
    const detail = await api('GET', `/listings/${id}`, { token: seller.token });
    expect(detail.body.views).toBe(2);
    expect(detail.body.similar.map((l: { id: string }) => l.id)).not.toContain(id);
    expect((await api('GET', '/listings/not-a-uuid')).status).toBe(404);
  });

  it('updates stock and status the way sellers expect', async () => {
    const created = await api('POST', '/listings', { token: seller.token, body: listing({ title: 'Svecha NGK', stock: 2 }) });
    const id = created.body.id;

    const soldOut = await api('PATCH', `/listings/${id}`, { token: seller.token, body: { stock: 0 } });
    expect(soldOut.body.status).toBe('sold');
    // Sold listings stay reachable by link.
    expect((await api('GET', `/listings/${id}`)).status).toBe(200);

    const restocked = await api('PATCH', `/listings/${id}`, { token: seller.token, body: { stock: 5 } });
    expect(restocked.body.status).toBe('active');

    const edited = await api('PATCH', `/listings/${id}`, {
      token: seller.token,
      body: { title: 'Svecha NGK (4 dona)', brand: 'NGK', compat: [{ makeSlug: 'chevrolet', modelSlug: 'nexia-3' }] },
    });
    expect(edited.body).toMatchObject({ title: 'Svecha NGK (4 dona)', brand: 'NGK', price: 180_000, stock: 5 });
    const found = await api('GET', '/listings', { query: { q: 'svecha nexia 3' } });
    expect(found.body.items.map((l: { id: string }) => l.id)).toContain(id);

    const cleared = await api('PATCH', `/listings/${id}`, { token: seller.token, body: { brand: '' } });
    expect(cleared.body.brand).toBeNull();

    const archived = await api('PATCH', `/listings/${id}`, { token: seller.token, body: { status: 'archived' } });
    expect(archived.body.status).toBe('archived');
    expect((await api('GET', `/listings/${id}`)).status).toBe(404);
    const own = await api('GET', `/businesses/${shopId}/listings`, { token: seller.token, query: { status: 'archived' } });
    expect(own.body.items.map((l: { id: string }) => l.id)).toEqual([id]);

    const stranger = await createUser(t);
    expect((await api('DELETE', `/listings/${id}`, { token: stranger.token })).status).toBe(403);
    expect((await api('DELETE', `/listings/${id}`, { token: seller.token })).status).toBe(204);
    expect((await api('GET', `/listings/${id}`, { token: seller.token })).status).toBe(404);
  });
});

describe('uploads', () => {
  it('stores photos as WebP with a thumbnail', async () => {
    const [id] = await uploadPhotos(t, seller.token);
    const listingRes = await api('POST', '/listings', { token: seller.token, body: listing({ mediaIds: [id] }) });
    const image = listingRes.body.images[0];
    expect(image.width).toBeLessThanOrEqual(1568);
    const file = await t.app.inject({ method: 'GET', url: image.thumbUrl });
    expect(file.statusCode).toBe(200);
    expect(file.headers['content-type']).toBe('image/webp');
  });

  it('refuses files that are not photos', async () => {
    const { multipart } = await import('./helpers');
    const svg = multipart([
      { filename: 'x.svg', type: 'image/svg+xml', content: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>') },
    ]);
    const res = await t.app.inject({
      method: 'POST',
      url: '/api/v1/uploads',
      payload: svg.payload,
      headers: { ...svg.headers, authorization: `Bearer ${seller.token}` },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('UPLOAD_INVALID');

    const text = multipart([{ filename: 'a.jpg', content: Buffer.from('not an image at all') }]);
    const res2 = await t.app.inject({
      method: 'POST',
      url: '/api/v1/uploads',
      payload: text.payload,
      headers: { ...text.headers, authorization: `Bearer ${seller.token}` },
    });
    expect(res2.statusCode).toBe(400);

    const anonymous = await t.app.inject({ method: 'POST', url: '/api/v1/uploads', payload: text.payload, headers: text.headers });
    expect(anonymous.statusCode).toBe(401);
  });
});
