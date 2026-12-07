import { and, eq, inArray } from 'drizzle-orm';
import type { FastifyRequest } from 'fastify';
import type { AppContext } from '../context';
import { businesses, media, type MediaRef } from '../db/schema';
import { requireUser, type UserRow } from '../lib/auth';
import type { BusinessRow } from '../lib/dto';
import { AppError, forbidden, notFound } from '../lib/errors';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID_RE.test(value);

/** A UUID route parameter; anything else is a 404, not a validation error. */
export function idParam(request: FastifyRequest, key = 'id'): string {
  const value = (request.params as Record<string, unknown> | undefined)?.[key];
  if (!isUuid(value)) throw notFound();
  return value.toLowerCase();
}

/** Loads a business the current user owns (admins pass too). */
export async function ownedBusiness(
  ctx: AppContext,
  request: FastifyRequest,
  businessId: string,
): Promise<{ user: UserRow; business: BusinessRow }> {
  const user = requireUser(request);
  const [business] = await ctx.db.select().from(businesses).where(eq(businesses.id, businessId));
  if (!business) throw notFound('Business');
  if (business.ownerId !== user.id && !user.isAdmin) throw forbidden();
  return { user, business };
}

export async function ownedBusinessIds(ctx: AppContext, userId: string): Promise<string[]> {
  const rows = await ctx.db.select({ id: businesses.id }).from(businesses).where(eq(businesses.ownerId, userId));
  return rows.map((r) => r.id);
}

/** Turns uploaded media ids into stored references, in the given order. Only the uploader may use them. */
export async function resolveMedia(ctx: AppContext, userId: string, ids: string[] | undefined | null): Promise<MediaRef[]> {
  const list = [...new Set(ids ?? [])];
  if (!list.length) return [];
  const rows = await ctx.db
    .select()
    .from(media)
    .where(and(inArray(media.id, list), eq(media.ownerId, userId)));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const missing = list.filter((id) => !byId.has(id));
  if (missing.length) throw new AppError(400, 'UPLOAD_INVALID', 'Unknown image', { count: missing.length });
  return list.map((id) => ctx.map.mediaRef(byId.get(id)!));
}

/** Keeps media references the entity already has and resolves new ones (so admins/editors keep foreign images). */
export async function resolveMediaKeeping(
  ctx: AppContext,
  userId: string,
  ids: string[],
  existing: MediaRef[],
): Promise<MediaRef[]> {
  const known = new Map(existing.map((m) => [m.id, m]));
  const fresh = await resolveMedia(
    ctx,
    userId,
    ids.filter((id) => !known.has(id)),
  );
  const freshById = new Map(fresh.map((m) => [m.id, m]));
  return [...new Set(ids)].map((id) => known.get(id) ?? freshById.get(id)!);
}

export function pageOf(query: { page: number; pageSize: number }) {
  return { limit: query.pageSize, offset: (query.page - 1) * query.pageSize };
}
