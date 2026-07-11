import { and, eq, gt, lt, sql } from "drizzle-orm";
import { getDb, schema } from "./db";

/**
 * DB-backed sliding window: at most `limit` hits per `windowSeconds` per key.
 * Plenty for offer forms; no Redis/Upstash dependency.
 */
export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<{ ok: boolean }> {
  const db = await getDb();
  const windowStart = new Date(Date.now() - windowSeconds * 1000);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.rateLimitHits)
    .where(
      and(
        eq(schema.rateLimitHits.key, key),
        gt(schema.rateLimitHits.createdAt, windowStart)
      )
    );

  if (count >= limit) return { ok: false };

  await db.insert(schema.rateLimitHits).values({ key });

  // Opportunistic cleanup of expired rows (~2% of requests)
  if (Math.random() < 0.02) {
    await db
      .delete(schema.rateLimitHits)
      .where(lt(schema.rateLimitHits.createdAt, windowStart));
  }
  return { ok: true };
}
