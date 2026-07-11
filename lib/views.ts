import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "./db";

/**
 * Server-side only (called from the parked page render, via after()).
 * Deliberately NOT a "use server" action — view counts must not be a
 * public endpoint anyone can POST to.
 */
export async function recordView(listingId: string): Promise<void> {
  const db = await getDb();
  const today = new Date().toISOString().slice(0, 10);
  await db
    .update(schema.listings)
    .set({ viewCount: sql`${schema.listings.viewCount} + 1` })
    .where(eq(schema.listings.id, listingId));
  await db
    .insert(schema.listingStats)
    .values({ listingId, day: today, views: 1 })
    .onConflictDoUpdate({
      target: [schema.listingStats.listingId, schema.listingStats.day],
      set: { views: sql`${schema.listingStats.views} + 1` },
    });
}
