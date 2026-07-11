import { desc, gte, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";

export const dynamic = "force-dynamic";

function thirtyDaysAgoIso(): string {
  return new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

export default async function AnalyticsPage() {
  const db = await getDb();
  const since = thirtyDaysAgoIso();

  const viewRows = await db
    .select({
      domain: schema.listings.domain,
      day: schema.listingStats.day,
      views: schema.listingStats.views,
    })
    .from(schema.listingStats)
    .innerJoin(
      schema.listings,
      sql`${schema.listingStats.listingId} = ${schema.listings.id}`
    )
    .where(gte(schema.listingStats.day, since))
    .orderBy(desc(schema.listingStats.day));

  const offerRows = await db
    .select({
      domain: schema.listings.domain,
      day: sql<string>`to_char(${schema.offers.createdAt}, 'YYYY-MM-DD')`,
      offers: sql<number>`count(*)::int`,
    })
    .from(schema.offers)
    .innerJoin(
      schema.listings,
      sql`${schema.offers.listingId} = ${schema.listings.id}`
    )
    .where(gte(schema.offers.createdAt, new Date(since)))
    .groupBy(
      schema.listings.domain,
      sql`to_char(${schema.offers.createdAt}, 'YYYY-MM-DD')`
    );

  // Merge views + offers into one {domain, day} table
  const byKey = new Map<string, { domain: string; day: string; views: number; offers: number }>();
  for (const r of viewRows) {
    byKey.set(`${r.domain}|${r.day}`, {
      domain: r.domain,
      day: r.day,
      views: r.views,
      offers: 0,
    });
  }
  for (const r of offerRows) {
    const key = `${r.domain}|${r.day}`;
    const existing = byKey.get(key);
    if (existing) existing.offers = r.offers;
    else byKey.set(key, { domain: r.domain, day: r.day, views: 0, offers: r.offers });
  }
  const rows = [...byKey.values()].sort(
    (a, b) => b.day.localeCompare(a.day) || a.domain.localeCompare(b.domain)
  );

  const totals = rows.reduce(
    (acc, r) => ({ views: acc.views + r.views, offers: acc.offers + r.offers }),
    { views: 0, offers: 0 }
  );

  return (
    <div>
      <h1 className="text-xl font-semibold mb-2">Analytics</h1>
      <p className="text-sm text-stone-500 mb-6">
        Last 30 days · {totals.views} views · {totals.offers} offers
      </p>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center text-stone-500">
          No activity in the last 30 days.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-400">
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Domain</th>
                <th className="px-4 py-3 font-medium text-right">Views</th>
                <th className="px-4 py-3 font-medium text-right">Offers</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.domain}|${r.day}`} className="border-b border-stone-100 last:border-0">
                  <td className="px-4 py-2.5 text-stone-500">{r.day}</td>
                  <td className="px-4 py-2.5 font-mono">{r.domain}</td>
                  <td className="px-4 py-2.5 text-right">{r.views || "—"}</td>
                  <td className="px-4 py-2.5 text-right">{r.offers || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
