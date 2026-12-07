import { detectLang } from '@garago/shared';
import { eq, sql } from 'drizzle-orm';
import type { Db, DbOrTx } from '../db';
import {
  aiUsage,
  bookings,
  businesses,
  loginTokens,
  media,
  notifications,
  orders,
  partRequests,
  reviews,
  users,
  vehicles,
} from '../db/schema';
import type { UserRow } from '../lib/dto';
import type { TelegramUser } from './telegram-auth';

const displayName = (tg: TelegramUser) => [tg.first_name, tg.last_name].filter(Boolean).join(' ').trim().slice(0, 60) || null;

/** Finds or creates the user of a Telegram account. */
export async function upsertTelegramUser(db: DbOrTx, tg: TelegramUser): Promise<UserRow> {
  const [row] = await db
    .insert(users)
    .values({
      telegramId: tg.id,
      telegramUsername: tg.username ?? null,
      name: displayName(tg),
      lang: detectLang(tg.language_code),
    })
    .onConflictDoUpdate({
      target: users.telegramId,
      set: {
        telegramUsername: sql`excluded.telegram_username`,
        name: sql`coalesce(${users.name}, excluded.name)`,
      },
    })
    .returning();
  return row!;
}

/**
 * Moves everything owned by `fromId` to `intoId` and deletes `fromId`.
 * Used when one person turns out to have two accounts (e.g. Telegram-only and phone).
 */
export async function mergeUsers(tx: DbOrTx, fromId: string, intoId: string): Promise<void> {
  if (fromId === intoId) return;
  const [from] = await tx.select().from(users).where(eq(users.id, fromId));
  if (!from) return;
  await tx.update(vehicles).set({ userId: intoId }).where(eq(vehicles.userId, fromId));
  await tx.update(businesses).set({ ownerId: intoId }).where(eq(businesses.ownerId, fromId));
  await tx.update(bookings).set({ customerId: intoId }).where(eq(bookings.customerId, fromId));
  await tx.update(orders).set({ customerId: intoId }).where(eq(orders.customerId, fromId));
  await tx.update(partRequests).set({ customerId: intoId }).where(eq(partRequests.customerId, fromId));
  await tx.update(reviews).set({ authorId: intoId }).where(eq(reviews.authorId, fromId));
  await tx.update(notifications).set({ userId: intoId }).where(eq(notifications.userId, fromId));
  await tx.update(media).set({ ownerId: intoId }).where(eq(media.ownerId, fromId));
  await tx.update(loginTokens).set({ userId: intoId }).where(eq(loginTokens.userId, fromId));
  await tx.update(aiUsage).set({ userId: intoId }).where(eq(aiUsage.userId, fromId));
  await tx.delete(users).where(eq(users.id, fromId));
  await tx
    .update(users)
    .set({
      name: sql`coalesce(${users.name}, ${from.name})`,
      isAdmin: sql`${users.isAdmin} or ${from.isAdmin}`,
    })
    .where(eq(users.id, intoId));
}

/**
 * Links a Telegram account to an existing user. A separate Telegram-only account of the same
 * person is merged in; a Telegram account linked to another phone is moved over.
 */
export async function linkTelegram(db: Db, userId: string, tg: TelegramUser): Promise<UserRow> {
  return db.transaction(async (tx) => {
    const [target] = await tx.select().from(users).where(eq(users.id, userId)).for('update');
    if (!target) throw new Error('User not found');
    const [existing] = await tx.select().from(users).where(eq(users.telegramId, tg.id));
    if (existing && existing.id !== target.id) {
      if (existing.phone && existing.phone !== target.phone) {
        await tx.update(users).set({ telegramId: null, telegramUsername: null }).where(eq(users.id, existing.id));
      } else {
        await mergeUsers(tx, existing.id, target.id);
      }
    }
    const [row] = await tx
      .update(users)
      .set({ telegramId: tg.id, telegramUsername: tg.username ?? null, name: sql`coalesce(${users.name}, ${displayName(tg)})` })
      .where(eq(users.id, target.id))
      .returning();
    return row!;
  });
}

/**
 * Attaches a verified phone number to a user. When another account already has the phone,
 * the two accounts are merged into the phone account, unless both are linked to different
 * Telegram accounts.
 */
export async function attachPhone(
  db: Db,
  userId: string,
  phone: string,
  adminPhones: string[],
): Promise<{ user: UserRow } | { error: 'PHONE_TAKEN' }> {
  const isAdmin = adminPhones.includes(phone);
  return db.transaction(async (tx) => {
    const [target] = await tx.select().from(users).where(eq(users.id, userId)).for('update');
    if (!target) throw new Error('User not found');
    if (target.phone === phone) return { user: target };
    const [other] = await tx.select().from(users).where(eq(users.phone, phone)).for('update');
    if (!other) {
      const [row] = await tx
        .update(users)
        .set({ phone, ...(isAdmin ? { isAdmin: true } : {}) })
        .where(eq(users.id, target.id))
        .returning();
      return { user: row! };
    }
    if (other.telegramId != null && target.telegramId != null && other.telegramId !== target.telegramId) {
      return { error: 'PHONE_TAKEN' as const };
    }
    const telegramId = other.telegramId ?? target.telegramId;
    const telegramUsername = other.telegramUsername ?? target.telegramUsername;
    await mergeUsers(tx, target.id, other.id);
    const [row] = await tx
      .update(users)
      .set({ telegramId, telegramUsername, ...(isAdmin ? { isAdmin: true } : {}) })
      .where(eq(users.id, other.id))
      .returning();
    return { user: row! };
  });
}
