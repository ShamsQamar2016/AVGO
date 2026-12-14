import { existsSync } from 'node:fs';
import path from 'node:path';
import { addDays, tashkentDate, tashkentToUtc } from '@avgo/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { media, users } from '../src/db/schema';
import type { DiskStorage } from '../src/services/storage';
import { businessPayload, client, createUser, createTestApp, uploadPhotos, type TestApp, type TestUser } from './helpers';

let t: TestApp;
let api: ReturnType<typeof client>;

beforeAll(async () => {
  t = await createTestApp();
  api = client(t);
});
afterAll(() => t.close());

const ALL_DAY = { mon: ['00:00', '24:00'], tue: ['00:00', '24:00'], wed: ['00:00', '24:00'], thu: ['00:00', '24:00'], fri: ['00:00', '24:00'], sat: ['00:00', '24:00'], sun: ['00:00', '24:00'] };
const at = (time: string) => tashkentToUtc(addDays(tashkentDate(), 1), time).toISOString();

async function notificationsOf(user: TestUser): Promise<Array<{ type: string; body: string }>> {
  await t.ctx.notify.idle();
  return (await api('GET', '/me/notifications', { token: user.token })).body.items;
}

async function filesOf(userId: string): Promise<string[]> {
  const rows = await t.database.db.select().from(media).where(eq(media.ownerId, userId));
  return rows.flatMap((m) => [m.path, m.thumbPath]).map((rel) => path.join((t.ctx.storage as DiskStorage).root, rel));
}

describe('deleting an account', () => {
  let seller: TestUser;
  let mechanic: TestUser;
  let shopId: string;
  let garageId: string;
  let listingId: string;

  beforeAll(async () => {
    seller = await createUser(t, { name: 'Sotuvchi' });
    mechanic = await createUser(t, { name: 'Usta' });
    shopId = (await api('POST', '/businesses', { token: seller.token, body: businessPayload({ name: 'Qism Savdo', providesServices: false }) })).body.id;
    garageId = (
      await api('POST', '/businesses', {
        token: mechanic.token,
        body: businessPayload({ name: 'Usta Garaj', sellsParts: false, workingHours: ALL_DAY, bays: 2 }),
      })
    ).body.id;
    listingId = (
      await api('POST', '/listings', {
        token: seller.token,
        body: { businessId: shopId, title: 'Starter Cobalt', categorySlug: 'electrical', condition: 'new', price: 500_000, stock: 2 },
      })
    ).body.id;
  });

  it('needs a signed-in, unblocked user', async () => {
    expect((await api('DELETE', '/me')).status).toBe(401);
    const blocked = await createUser(t);
    await t.database.db.update(users).set({ isBlocked: true }).where(eq(users.id, blocked.id));
    expect((await api('DELETE', '/me', { token: blocked.token })).status).toBe(403);
  });

  it('removes a driver with everything they made and frees what they held', async () => {
    const driver = await createUser(t, { name: 'Haydovchi' });
    await api('POST', '/me/vehicles', { token: driver.token, body: { makeSlug: 'chevrolet', modelSlug: 'cobalt', year: 2020 } });
    const mediaIds = await uploadPhotos(t, driver.token, 2);
    const request = await api('POST', '/requests', {
      token: driver.token,
      body: { title: 'Cobalt uchun generator', regionSlug: 'toshkent-sh', mediaIds },
    });
    expect(request.status).toBe(201);

    // A finished visit with a low review, and one still ahead.
    const done = await api('POST', '/bookings', { token: driver.token, body: { businessId: garageId, startsAt: at('10:00') } });
    await api('PATCH', `/bookings/${done.body.id}/status`, { token: mechanic.token, body: { status: 'completed' } });
    expect((await api('POST', `/businesses/${garageId}/reviews`, { token: driver.token, body: { rating: 2 } })).status).toBe(201);
    expect((await api('GET', `/businesses/${garageId}`)).body).toMatchObject({ ratingAvg: 2, ratingCount: 1 });
    expect((await api('POST', '/bookings', { token: driver.token, body: { businessId: garageId, startsAt: at('15:00') } })).status).toBe(201);

    // A confirmed order takes the whole stock, so the listing is sold out.
    const order = await api('POST', '/orders', { token: driver.token, body: { listingId, quantity: 2 } });
    await api('PATCH', `/orders/${order.body.id}/status`, { token: seller.token, body: { status: 'confirmed' } });
    expect((await api('GET', `/listings/${listingId}`)).body).toMatchObject({ stock: 0, status: 'sold' });

    const files = await filesOf(driver.id);
    expect(files).toHaveLength(4);
    expect(files.every((f) => existsSync(f))).toBe(true);

    expect((await api('DELETE', '/me', { token: driver.token })).status).toBe(204);

    expect((await api('GET', '/me', { token: driver.token })).status).toBe(401);
    expect(await t.database.db.select().from(users).where(eq(users.id, driver.id))).toEqual([]);
    expect(files.some((f) => existsSync(f))).toBe(false);
    expect((await api('GET', `/requests/${request.body.id}`)).status).toBe(404);
    // The stock is back on sale and the review no longer counts.
    expect((await api('GET', `/listings/${listingId}`)).body).toMatchObject({ stock: 2, status: 'active' });
    expect((await api('GET', `/businesses/${garageId}`)).body).toMatchObject({ ratingAvg: 0, ratingCount: 0 });
    // The seller and the mechanic learn that the open order and the coming visit are off.
    const sellerNews = await notificationsOf(seller);
    expect(sellerNews[0]).toMatchObject({ type: 'orderStatus' });
    expect(sellerNews[0]!.body).toContain('Starter Cobalt');
    const mechanicNews = (await notificationsOf(mechanic)).filter((n) => n.type === 'bookingStatus');
    expect(mechanicNews).toHaveLength(1);
    expect(mechanicNews[0]!.body).toContain('Haydovchi');

    // The phone number is free for a new account.
    const again = await createUser(t, { phone: driver.phone });
    expect(again.id).not.toBe(driver.id);
    expect((await api('GET', '/me/vehicles', { token: again.token })).body).toEqual([]);
  });

  it('closes an owner’s businesses and tells their customers', async () => {
    const customer = await createUser(t, { name: 'Mijoz' });
    expect((await api('POST', '/orders', { token: customer.token, body: { listingId } })).status).toBe(201);
    expect((await api('POST', '/bookings', { token: customer.token, body: { businessId: garageId, startsAt: at('17:00') } })).status).toBe(201);

    expect((await api('DELETE', '/me', { token: seller.token })).status).toBe(204);
    expect((await api('DELETE', '/me', { token: mechanic.token })).status).toBe(204);

    expect((await api('GET', `/businesses/${shopId}`)).status).toBe(404);
    expect((await api('GET', `/businesses/${garageId}`)).status).toBe(404);
    expect((await api('GET', `/listings/${listingId}`)).status).toBe(404);
    expect((await api('GET', '/me/orders', { token: customer.token })).body.items).toEqual([]);
    expect((await api('GET', '/me/bookings', { token: customer.token })).body.items).toEqual([]);
    const news = await notificationsOf(customer);
    expect(news.map((n) => n.type).sort()).toEqual(['bookingStatus', 'orderStatus']);
    expect(news.find((n) => n.type === 'bookingStatus')!.body).toContain('Usta Garaj');
    expect(news.find((n) => n.type === 'orderStatus')!.body).toContain('Starter Cobalt');
  });
});
