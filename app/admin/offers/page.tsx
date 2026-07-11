import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { formatCents } from "@/lib/money";

export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<string, string> = {
  new: "bg-blue-100 text-blue-800",
  countered: "bg-amber-100 text-amber-800",
  accepted: "bg-emerald-100 text-emerald-800",
  declined: "bg-stone-200 text-stone-600",
  expired: "bg-stone-200 text-stone-600",
};

export default async function OffersInboxPage({
  searchParams,
}: {
  searchParams: Promise<{ listing?: string }>;
}) {
  const { listing: listingFilter } = await searchParams;
  const db = await getDb();
  const offers = await db.query.offers.findMany({
    where: listingFilter ? eq(schema.offers.listingId, listingFilter) : undefined,
    with: { listing: true },
    orderBy: [desc(schema.offers.updatedAt)],
  });

  const needsAction = offers.filter(
    (o) =>
      (o.status === "new" || o.status === "countered") && o.lastActor === "buyer"
  );
  const rest = offers.filter((o) => !needsAction.includes(o));

  const OfferRow = ({ offer }: { offer: (typeof offers)[number] }) => (
    <Link
      href={`/admin/offers/${offer.id}`}
      className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-sm transition hover:border-stone-300"
    >
      <span className="font-mono text-sm font-medium min-w-40">
        {offer.listing.domain}
      </span>
      <span className="text-sm font-semibold">{formatCents(offer.currentAmount)}</span>
      <span className="text-sm text-stone-500">
        {offer.buyerName} · {offer.buyerEmail}
      </span>
      <span className={`ml-auto rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[offer.status]}`}>
        {offer.status}
      </span>
      <span className="text-xs text-stone-400">
        {offer.updatedAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
      </span>
    </Link>
  );

  return (
    <div>
      <h1 className="text-xl font-semibold mb-6">
        Offers{" "}
        <span className="text-stone-400 font-normal">({offers.length})</span>
      </h1>

      {offers.length === 0 && (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center text-stone-500">
          No offers yet.
        </div>
      )}

      {needsAction.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-amber-700">
            Needs your response ({needsAction.length})
          </h2>
          <div className="space-y-2">
            {needsAction.map((o) => (
              <OfferRow key={o.id} offer={o} />
            ))}
          </div>
        </section>
      )}

      {rest.length > 0 && (
        <section>
          {needsAction.length > 0 && (
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-stone-400">
              Everything else
            </h2>
          )}
          <div className="space-y-2">
            {rest.map((o) => (
              <OfferRow key={o.id} offer={o} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
