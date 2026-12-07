import { addDays, tashkentDate, tashkentToUtc } from '@garago/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bookings } from '../src/db/schema';
import { businessPayload, client, createTestApp, createUser, type TestApp, type TestUser } from './helpers';

let t: TestApp;
let api: ReturnType<typeof client>;

beforeAll(async () => {
  t = await createTestApp();
  api = client(t);
});
afterAll(() => t.close());

const ALL_DAY = { mon: ['00:00', '24:00'], tue: ['00:00', '24:00'], wed: ['00:00', '24:00'], thu: ['00:00', '24:00'], fri: ['00:00', '24:00'], sat: ['00:00', '24:00'], sun: ['00:00', '24:00'] };
const tomorrow = () => addDays(tashkentDate(), 1);
const at = (time: string, date = tomorrow()) => tashkentToUtc(date, time).toISOString();

async function notificationsOf(user: TestUser) {
  await t.ctx.notify.idle();
  return (await api('GET', '/me/notifications', { token: user.token })).body;
}

describe('service bookings', () => {
  let owner: TestUser;
  let alice: TestUser;
  let bob: TestUser;
  let bizId: string;
  let offeringId: string;
  let bookingId: string;

  beforeAll(async () => {
    owner = await createUser(t, { name: 'Usta' });
    alice = await createUser(t, { name: 'Alisa' });
    bob = await createUser(t, { name: 'Bobur' });
    const biz = await api('POST', '/businesses', {
      token: owner.token,
      body: businessPayload({ name: 'Navbat Servis', sellsParts: false, workingHours: ALL_DAY, bays: 1 }),
    });
    bizId = biz.body.id;
    const offering = await api('POST', `/businesses/${bizId}/offerings`, {
      token: owner.token,
      body: { categorySlug: 'diagnostics', name: 'Kompyuter diagnostikasi', priceFrom: 100_000, durationMin: 60 },
    });
    offeringId = offering.body.id;
  });

  it('lists free slots of a day', async () => {
    const slots = await api('GET', `/businesses/${bizId}/slots`, { query: { date: tomorrow(), offeringId } });
    expect(slots.status).toBe(200);
    expect(slots.body.find((s: { time: string }) => s.time === '10:00')).toMatchObject({ available: true, startsAt: at('10:00') });
    // A 60-minute service cannot start in the last half hour of the day.
    expect(slots.body.at(-1).time).toBe('23:00');
    expect((await api('GET', `/businesses/${bizId}/slots`, { query: { date: addDays(tashkentDate(), 45) } })).body).toEqual([]);
  });

  it('books a slot and tells the business', async () => {
    const res = await api('POST', '/bookings', {
      token: alice.token,
      body: { businessId: bizId, offeringId, startsAt: at('10:00'), vehicleLabel: 'Cobalt 2021', customerNote: 'Chiroq yonyapti' },
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ status: 'pending', offering: { id: offeringId }, canReview: false });
    expect(new Date(res.body.endsAt).getTime() - new Date(res.body.startsAt).getTime()).toBe(3_600_000);
    bookingId = res.body.id;

    const notes = await notificationsOf(owner);
    expect(notes.unread).toBe(1);
    expect(notes.items[0]).toMatchObject({ type: 'newBooking' });
    expect(notes.items[0].body).toContain('Alisa');
    expect(notes.items[0].data.path).toBe(`/dashboard/${bizId}/bookings`);
  });

  it('protects capacity and the time grid', async () => {
    const taken = await api('POST', '/bookings', { token: bob.token, body: { businessId: bizId, offeringId, startsAt: at('10:30') } });
    expect(taken.status).toBe(409);
    expect(taken.body.error.code).toBe('SLOT_TAKEN');

    const twice = await api('POST', '/bookings', { token: alice.token, body: { businessId: bizId, startsAt: at('10:30') } });
    expect(twice.body.error.code).toBe('CONFLICT');

    const offGrid = await api('POST', '/bookings', { token: bob.token, body: { businessId: bizId, startsAt: at('12:15') } });
    expect(offGrid.body.error.code).toBe('SLOT_INVALID');

    const past = await api('POST', '/bookings', { token: bob.token, body: { businessId: bizId, startsAt: at('10:00', addDays(tashkentDate(), -1)) } });
    expect(past.body.error.code).toBe('SLOT_INVALID');

    const own = await api('POST', '/bookings', { token: owner.token, body: { businessId: bizId, startsAt: at('15:00') } });
    expect(own.body.error.code).toBe('OWN_BUSINESS');

    const slots = await api('GET', `/businesses/${bizId}/slots`, { query: { date: tomorrow(), offeringId } });
    const byTime = new Map(slots.body.map((s: { time: string; available: boolean }) => [s.time, s.available]));
    expect(byTime.get('09:30')).toBe(false);
    expect(byTime.get('10:00')).toBe(false);
    expect(byTime.get('11:00')).toBe(true);
  });

  it('runs the confirm / cancel flow with the right permissions', async () => {
    expect((await api('PATCH', `/bookings/${bookingId}/status`, { token: bob.token, body: { status: 'cancelled' } })).status).toBe(403);
    const early = await api('PATCH', `/bookings/${bookingId}/status`, { token: owner.token, body: { status: 'no_show' } });
    expect(early.body.error.code).toBe('INVALID_STATUS');
    const selfConfirm = await api('PATCH', `/bookings/${bookingId}/status`, { token: alice.token, body: { status: 'confirmed' } });
    expect(selfConfirm.status).toBe(409);

    const confirmed = await api('PATCH', `/bookings/${bookingId}/status`, {
      token: owner.token,
      body: { status: 'confirmed', businessNote: 'Kutamiz' },
    });
    expect(confirmed.body).toMatchObject({ status: 'confirmed', businessNote: 'Kutamiz' });
    const aliceNotes = await notificationsOf(alice);
    expect(aliceNotes.items[0].type).toBe('bookingStatus');

    const cancelled = await api('PATCH', `/bookings/${bookingId}/status`, { token: alice.token, body: { status: 'cancelled' } });
    expect(cancelled.body.status).toBe('cancelled');
    // The slot is free again.
    const retry = await api('POST', '/bookings', { token: bob.token, body: { businessId: bizId, offeringId, startsAt: at('10:00') } });
    expect(retry.status).toBe(201);
    expect((await api('PATCH', `/bookings/${bookingId}/status`, { token: owner.token, body: { status: 'confirmed' } })).status).toBe(409);
  });

  it('lets a customer review a finished visit once', async () => {
    const booked = await api('POST', '/bookings', { token: alice.token, body: { businessId: bizId, startsAt: at('16:00') } });
    // Nothing to review before the visit is completed.
    const early = await api('POST', `/businesses/${bizId}/reviews`, { token: alice.token, body: { rating: 5 } });
    expect(early.body.error.code).toBe('REVIEW_NOT_ALLOWED');

    await api('PATCH', `/bookings/${booked.body.id}/status`, { token: owner.token, body: { status: 'completed' } });
    const mine = await api('GET', '/me/bookings', { token: alice.token });
    expect(mine.body.items.find((b: { id: string }) => b.id === booked.body.id).canReview).toBe(true);

    const review = await api('POST', `/businesses/${bizId}/reviews`, { token: alice.token, body: { rating: 4, text: 'Yaxshi' } });
    expect(review.status).toBe(201);
    expect(review.body).toMatchObject({ rating: 4, author: { name: 'Alisa' } });
    expect((await api('POST', `/businesses/${bizId}/reviews`, { token: alice.token, body: { rating: 1 } })).status).toBe(403);
    expect((await api('POST', `/businesses/${bizId}/reviews`, { token: owner.token, body: { rating: 5 } })).status).toBe(403);

    const biz = await api('GET', `/businesses/${bizId}`);
    expect(biz.body).toMatchObject({ ratingAvg: 4, ratingCount: 1 });
    expect(biz.body.reviews[0].text).toBe('Yaxshi');

    expect((await api('POST', `/reviews/${review.body.id}/reply`, { token: bob.token, body: { reply: 'X' } })).status).toBe(403);
    const reply = await api('POST', `/reviews/${review.body.id}/reply`, { token: owner.token, body: { reply: 'Rahmat!' } });
    expect(reply.body.reply).toBe('Rahmat!');
  });

  it('shows the owner a dashboard of bookings', async () => {
    const list = await api('GET', `/businesses/${bizId}/bookings`, { token: owner.token, query: { from: tomorrow(), to: tomorrow() } });
    expect(list.body.total).toBe(3);
    expect(list.body.items[0].customer.phone).toBeTruthy();
    const pending = await api('GET', `/businesses/${bizId}/bookings`, { token: owner.token, query: { status: 'pending' } });
    expect(pending.body.items.map((b: { customer: { name: string } }) => b.customer.name)).toEqual(['Bobur']);
    expect((await api('GET', `/businesses/${bizId}/bookings`, { token: alice.token })).status).toBe(403);

    const stats = await api('GET', `/businesses/${bizId}/stats`, { token: owner.token });
    expect(stats.body).toMatchObject({ pendingBookings: 1, ratingAvg: 4, ratingCount: 1 });
  });

  it('marks no-shows only after the start time', async () => {
    const [row] = await t.database.db
      .insert(bookings)
      .values({
        businessId: bizId,
        customerId: bob.id,
        startsAt: new Date(Date.now() - 3_600_000),
        endsAt: new Date(Date.now() - 1_800_000),
        status: 'confirmed',
      })
      .returning();
    const late = await api('PATCH', `/bookings/${row!.id}/status`, { token: bob.token, body: { status: 'cancelled' } });
    expect(late.body.error.code).toBe('INVALID_STATUS');
    const noShow = await api('PATCH', `/bookings/${row!.id}/status`, { token: owner.token, body: { status: 'no_show' } });
    expect(noShow.body.status).toBe('no_show');
    const [stored] = await t.database.db.select().from(bookings).where(eq(bookings.id, row!.id));
    expect(stored!.status).toBe('no_show');
  });
});

describe('part orders', () => {
  let seller: TestUser;
  let buyer: TestUser;
  let shopId: string;
  let listingId: string;

  beforeAll(async () => {
    seller = await createUser(t, { name: 'Sotuvchi' });
    buyer = await createUser(t, { name: 'Xaridor' });
    const shop = await api('POST', '/businesses', { token: seller.token, body: businessPayload({ name: 'Qism Market', providesServices: false }) });
    shopId = shop.body.id;
    const listing = await api('POST', '/listings', {
      token: seller.token,
      body: { businessId: shopId, title: 'Generator Damas', categorySlug: 'electrical', condition: 'used', price: 650_000, stock: 2 },
    });
    listingId = listing.body.id;
  });

  it('checks stock, delivery address and ownership', async () => {
    const tooMany = await api('POST', '/orders', { token: buyer.token, body: { listingId, quantity: 3 } });
    expect(tooMany.body.error).toMatchObject({ code: 'OUT_OF_STOCK', params: { stock: 2 } });
    expect((await api('POST', '/orders', { token: buyer.token, body: { listingId, delivery: 'delivery' } })).status).toBe(400);
    expect((await api('POST', '/orders', { token: seller.token, body: { listingId } })).body.error.code).toBe('OWN_BUSINESS');
  });

  it('reserves stock on confirmation and gives it back on cancel', async () => {
    const order = await api('POST', '/orders', {
      token: buyer.token,
      body: { listingId, quantity: 2, delivery: 'delivery', address: 'Chilonzor 9' },
    });
    expect(order.status).toBe(201);
    expect(order.body).toMatchObject({ total: 1_300_000, unitPrice: 650_000, status: 'new', listing: { id: listingId } });
    expect((await notificationsOf(seller)).items[0].type).toBe('newOrder');

    expect((await api('PATCH', `/orders/${order.body.id}/status`, { token: buyer.token, body: { status: 'confirmed' } })).status).toBe(409);
    const confirmed = await api('PATCH', `/orders/${order.body.id}/status`, { token: seller.token, body: { status: 'confirmed' } });
    expect(confirmed.body.status).toBe('confirmed');

    const soldOut = await api('GET', `/listings/${listingId}`, { token: seller.token });
    expect(soldOut.body).toMatchObject({ stock: 0, status: 'sold' });
    const search = await api('GET', '/listings', { query: { q: 'generator' } });
    expect(search.body.items).toHaveLength(0);
    expect((await api('POST', '/orders', { token: buyer.token, body: { listingId } })).status).toBe(404);

    const cancelled = await api('PATCH', `/orders/${order.body.id}/status`, { token: buyer.token, body: { status: 'cancelled' } });
    expect(cancelled.body.status).toBe('cancelled');
    const back = await api('GET', `/listings/${listingId}`, { token: seller.token });
    expect(back.body).toMatchObject({ stock: 2, status: 'active' });
  });

  it('completes an order and allows a review of it', async () => {
    const order = await api('POST', '/orders', { token: buyer.token, body: { listingId } });
    for (const status of ['confirmed', 'ready', 'completed']) {
      const res = await api('PATCH', `/orders/${order.body.id}/status`, { token: seller.token, body: { status } });
      expect(res.body.status).toBe(status);
    }
    expect((await api('PATCH', `/orders/${order.body.id}/status`, { token: seller.token, body: { status: 'cancelled' } })).status).toBe(409);

    const mine = await api('GET', '/me/orders', { token: buyer.token });
    expect(mine.body.items[0]).toMatchObject({ id: order.body.id, canReview: true });
    const review = await api('POST', `/businesses/${shopId}/reviews`, { token: buyer.token, body: { rating: 5, orderId: order.body.id } });
    expect(review.status).toBe(201);
    const after = await api('GET', '/me/orders', { token: buyer.token });
    expect(after.body.items[0].canReview).toBe(false);

    const sellerView = await api('GET', `/businesses/${shopId}/orders`, { token: seller.token, query: { status: 'completed' } });
    expect(sellerView.body.items.map((o: { id: string }) => o.id)).toEqual([order.body.id]);
  });

  it('keeps the order when the listing is deleted', async () => {
    const extra = await api('POST', '/listings', {
      token: seller.token,
      body: { businessId: shopId, title: 'Radiator', categorySlug: 'cooling', condition: 'new', price: 500_000 },
    });
    const order = await api('POST', '/orders', { token: buyer.token, body: { listingId: extra.body.id } });
    await api('DELETE', `/listings/${extra.body.id}`, { token: seller.token });
    const mine = await api('GET', '/me/orders', { token: buyer.token });
    expect(mine.body.items.find((o: { id: string }) => o.id === order.body.id).listing).toMatchObject({ id: null, title: 'Radiator' });
  });
});

describe('part requests and offers', () => {
  let driver: TestUser;
  let sellerA: TestUser;
  let sellerB: TestUser;
  let shopA: string;
  let shopB: string;
  let requestId: string;

  beforeAll(async () => {
    driver = await createUser(t, { name: 'Haydovchi' });
    sellerA = await createUser(t, { name: 'A' });
    sellerB = await createUser(t, { name: 'B' });
    shopA = (await api('POST', '/businesses', { token: sellerA.token, body: businessPayload({ name: 'Shop A', providesServices: false }) })).body.id;
    shopB = (await api('POST', '/businesses', { token: sellerB.token, body: businessPayload({ name: 'Shop B', providesServices: false }) })).body.id;
    // A seller in another region is not asked.
    const far = await createUser(t);
    await api('POST', '/businesses', { token: far.token, body: businessPayload({ name: 'Far Shop', regionSlug: 'samarqand', providesServices: false }) });
  });

  it('posts a request and tells the sellers of the region', async () => {
    const res = await api('POST', '/requests', {
      token: driver.token,
      body: { title: 'Nexia 3 uchun generator', makeSlug: 'chevrolet', modelSlug: 'nexia-3', year: 2018, regionSlug: 'toshkent-sh' },
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ carLabel: 'Chevrolet Nexia 3 2018', status: 'open', offersCount: 0 });
    requestId = res.body.id;
    expect((await notificationsOf(sellerA)).items.map((n: { type: string }) => n.type)).toContain('newRequest');
  });

  it('masks the driver’s phone for sellers', async () => {
    const feed = await api('GET', `/businesses/${shopA}/request-feed`, { token: sellerA.token });
    const item = feed.body.items.find((r: { id: string }) => r.id === requestId);
    expect(item.customer.phone).toMatch(/\*\*\* \*\*/);
    expect(item.myOffer).toBeNull();
    const anonymous = await api('GET', `/requests/${requestId}`);
    expect(anonymous.body.customer.phone).toMatch(/\*\*\*/);
    const own = await api('GET', `/requests/${requestId}`, { token: driver.token });
    expect(own.body.customer.phone).toBe(driver.phone);
  });

  it('collects offers, one per seller', async () => {
    const first = await api('POST', `/requests/${requestId}/offers`, {
      token: sellerA.token,
      body: { businessId: shopA, price: 700_000, condition: 'used', note: 'Bugun olib ketsa bo‘ladi' },
    });
    expect(first.status).toBe(201);
    const updated = await api('POST', `/requests/${requestId}/offers`, {
      token: sellerA.token,
      body: { businessId: shopA, price: 650_000, condition: 'used' },
    });
    expect(updated.status).toBe(200);
    expect(updated.body.id).toBe(first.body.id);
    await api('POST', `/requests/${requestId}/offers`, { token: sellerB.token, body: { businessId: shopB, price: 900_000, condition: 'new' } });

    const offerNotes = (await notificationsOf(driver)).items.filter((n: { type: string }) => n.type === 'newOffer');
    expect(offerNotes).toHaveLength(2);

    const asDriver = await api('GET', `/requests/${requestId}`, { token: driver.token });
    expect(asDriver.body.offersCount).toBe(2);
    expect(asDriver.body.offers.map((o: { price: number }) => o.price)).toEqual([650_000, 900_000]);
    const asSellerB = await api('GET', `/requests/${requestId}`, { token: sellerB.token });
    expect(asSellerB.body.offers.map((o: { business: { id: string } }) => o.business.id)).toEqual([shopB]);
    expect(asSellerB.body.myOffer.price).toBe(900_000);

    const ownRequest = await api('POST', `/requests/${requestId}/offers`, { token: driver.token, body: { businessId: shopA, price: 1, condition: 'new' } });
    expect(ownRequest.status).toBe(403);
  });

  it('reveals the phone to the seller whose offer is accepted', async () => {
    const asDriver = await api('GET', `/requests/${requestId}`, { token: driver.token });
    const offerA = asDriver.body.offers.find((o: { business: { id: string } }) => o.business.id === shopA);
    expect((await api('PATCH', `/offers/${offerA.id}`, { token: sellerB.token, body: { status: 'accepted' } })).status).toBe(403);

    const accepted = await api('PATCH', `/offers/${offerA.id}`, { token: driver.token, body: { status: 'accepted' } });
    expect(accepted.body.status).toBe('accepted');
    const note = (await notificationsOf(sellerA)).items.find((n: { type: string }) => n.type === 'offerAccepted');
    expect(note.body).toContain(driver.phone.slice(-2));

    expect((await api('GET', `/requests/${requestId}`, { token: sellerA.token })).body.customer.phone).toBe(driver.phone);
    expect((await api('GET', `/requests/${requestId}`, { token: sellerB.token })).body.customer.phone).toMatch(/\*\*\*/);

    const change = await api('POST', `/requests/${requestId}/offers`, { token: sellerA.token, body: { businessId: shopA, price: 1, condition: 'used' } });
    expect(change.status).toBe(409);
  });

  it('closes a request', async () => {
    expect((await api('POST', `/requests/${requestId}/close`, { token: sellerA.token })).status).toBe(403);
    const closed = await api('POST', `/requests/${requestId}/close`, { token: driver.token });
    expect(closed.body.status).toBe('closed');
    const feed = await api('GET', `/businesses/${shopB}/request-feed`, { token: sellerB.token });
    expect(feed.body.items.map((r: { id: string }) => r.id)).not.toContain(requestId);
    const late = await api('POST', `/requests/${requestId}/offers`, { token: sellerB.token, body: { businessId: shopB, price: 1, condition: 'new' } });
    expect(late.status).toBe(409);
  });

  it('limits open requests per driver', async () => {
    const busy = await createUser(t);
    for (let i = 0; i < 10; i++) {
      const res = await api('POST', '/requests', { token: busy.token, body: { title: `Qism ${i}`, regionSlug: 'andijon' } });
      expect(res.status).toBe(201);
    }
    const res = await api('POST', '/requests', { token: busy.token, body: { title: 'Yana bitta', regionSlug: 'andijon' } });
    expect(res.body.error.code).toBe('LIMIT_REACHED');
  });
});

describe('notifications', () => {
  it('marks notifications as read', async () => {
    const owner = await createUser(t);
    const customer = await createUser(t, { name: 'Mijoz' });
    const biz = await api('POST', '/businesses', {
      token: owner.token,
      body: businessPayload({ name: 'Bildirishnoma Servis', sellsParts: false, workingHours: ALL_DAY, bays: 3 }),
    });
    await api('POST', '/bookings', { token: customer.token, body: { businessId: biz.body.id, startsAt: at('09:00') } });
    await api('POST', '/bookings', { token: customer.token, body: { businessId: biz.body.id, startsAt: at('13:00') } });
    let notes = await notificationsOf(owner);
    expect(notes.unread).toBe(2);
    await api('POST', '/me/notifications/read', { token: owner.token, body: { ids: [notes.items[0].id] } });
    notes = await notificationsOf(owner);
    expect(notes.unread).toBe(1);
    await api('POST', '/me/notifications/read', { token: owner.token, body: {} });
    notes = await notificationsOf(owner);
    expect(notes.unread).toBe(0);
    expect(notes.total).toBe(2);
  });

  it('writes notifications in the recipient’s language', async () => {
    const owner = await createUser(t);
    await api('PATCH', '/me', { token: owner.token, body: { lang: 'ru' } });
    const customer = await createUser(t, { name: 'Mijoz' });
    const biz = await api('POST', '/businesses', {
      token: owner.token,
      body: businessPayload({ name: 'Til Servis', sellsParts: false, workingHours: ALL_DAY }),
    });
    await api('POST', '/bookings', { token: customer.token, body: { businessId: biz.body.id, startsAt: at('18:00') } });
    const notes = await notificationsOf(owner);
    expect(notes.items[0].body).toMatch(/[а-яё]/i);
  });
});
