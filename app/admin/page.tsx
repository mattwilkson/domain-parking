import Link from "next/link";
import { desc, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { formatCents } from "@/lib/money";
import { setListingStatus } from "@/lib/actions/listings";
import { parkedPageUrl } from "@/lib/urls";

export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-800",
  paused: "bg-amber-100 text-amber-800",
  sold: "bg-stone-200 text-stone-600",
};

function priceLabel(l: {
  pricingMode: string;
  buyNowPrice: number | null;
  minOffer: number | null;
}) {
  if (l.pricingMode === "buy_now" && l.buyNowPrice)
    return `${formatCents(l.buyNowPrice)} (buy now)`;
  if (l.pricingMode === "min_offer" && l.minOffer)
    return `${formatCents(l.minOffer)}+ (min offer)`;
  return "Make offer";
}

export default async function AdminListingsPage() {
  const db = await getDb();
  const listings = await db
    .select()
    .from(schema.listings)
    .orderBy(desc(schema.listings.createdAt));

  const counts = listings.length
    ? await db
        .select({
          listingId: schema.offers.listingId,
          total: sql<number>`count(*)::int`,
          open: sql<number>`count(*) filter (where ${schema.offers.status} in ('new','countered'))::int`,
        })
        .from(schema.offers)
        .where(inArray(schema.offers.listingId, listings.map((l) => l.id)))
        .groupBy(schema.offers.listingId)
    : [];
  const countByListing = new Map(counts.map((c) => [c.listingId, c]));

  const rows = listings.map((listing) => ({
    listing,
    offerCount: countByListing.get(listing.id)?.total ?? 0,
    newOfferCount: countByListing.get(listing.id)?.open ?? 0,
  }));

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">
          Listings <span className="text-stone-400 font-normal">({rows.length})</span>
        </h1>
        <div className="flex gap-2">
          <Link
            href="/admin/import"
            className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium hover:bg-stone-100"
          >
            Bulk import
          </Link>
          <Link
            href="/admin/listings/new"
            className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-700"
          >
            Add domain
          </Link>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center text-stone-500">
          No listings yet. Add a domain or run <code className="font-mono text-sm">npm run db:seed</code>.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-400">
                <th className="px-4 py-3 font-medium">Domain</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Price</th>
                <th className="px-4 py-3 font-medium text-right">Offers</th>
                <th className="px-4 py-3 font-medium text-right">Views</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ listing, offerCount, newOfferCount }) => (
                <tr key={listing.id} className="border-b border-stone-100 last:border-0">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/listings/${listing.id}`}
                      className="font-mono font-medium hover:underline"
                    >
                      {listing.domain}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[listing.status]}`}>
                      {listing.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-stone-600">{priceLabel(listing)}</td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/admin/offers?listing=${listing.id}`} className="hover:underline">
                      {offerCount}
                      {newOfferCount > 0 && (
                        <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800">
                          {newOfferCount} open
                        </span>
                      )}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-right text-stone-600">{listing.viewCount}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <a
                        href={parkedPageUrl(listing.domain)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-stone-400 hover:text-stone-700"
                      >
                        View page
                      </a>
                      {listing.status !== "sold" && (
                        <form action={setListingStatus}>
                          <input type="hidden" name="id" value={listing.id} />
                          <input
                            type="hidden"
                            name="status"
                            value={listing.status === "active" ? "paused" : "active"}
                          />
                          <button className="text-xs text-stone-400 hover:text-stone-700">
                            {listing.status === "active" ? "Pause" : "Activate"}
                          </button>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
