/**
 * Rebuilds the search text of every listing and business, e.g. after the search rules or the
 * synonym list changed:  npm run db:reindex
 */
import { asc, eq, gt, inArray } from 'drizzle-orm';
import { listingSearchText } from '../lib/search';
import { refreshBusinessSearch } from '../routes/businesses';
import type { Db } from './index';
import { businesses, listingCompat, listings } from './schema';

const BATCH = 500;

export async function reindexSearch(db: Db): Promise<{ listings: number; businesses: number }> {
  let listingCount = 0;
  let lastId: string | null = null;
  for (;;) {
    const rows: Array<typeof listings.$inferSelect> = await db
      .select()
      .from(listings)
      .where(lastId ? gt(listings.id, lastId) : undefined)
      .orderBy(asc(listings.id))
      .limit(BATCH);
    if (!rows.length) break;
    const compat = await db
      .select()
      .from(listingCompat)
      .where(inArray(listingCompat.listingId, rows.map((r) => r.id)));
    for (const row of rows) {
      const searchText = listingSearchText({ ...row, compat: compat.filter((c) => c.listingId === row.id) });
      if (searchText !== row.searchText) {
        // Keep updatedAt: reindexing is not an edit by the seller.
        await db.update(listings).set({ searchText, updatedAt: row.updatedAt }).where(eq(listings.id, row.id));
      }
    }
    listingCount += rows.length;
    lastId = rows[rows.length - 1]!.id;
  }

  const bizRows = await db.select({ id: businesses.id }).from(businesses);
  for (const { id } of bizRows) await refreshBusinessSearch(db, id);
  return { listings: listingCount, businesses: bizRows.length };
}
