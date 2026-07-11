import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { formatCents } from "@/lib/money";
import { AdminOfferActions } from "@/components/AdminOfferActions";
import { buildEscrowStartLink } from "@/lib/escrow";
import { isTerminal, type OfferStatus } from "@/lib/offers";

export const dynamic = "force-dynamic";

export default async function AdminOfferPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = await getDb();
  const offer = await db.query.offers.findFirst({
    where: eq(schema.offers.id, id),
    with: {
      listing: true,
      messages: { orderBy: (m, { asc }) => [asc(m.createdAt)] },
    },
  });
  if (!offer) notFound();

  const transaction = await db.query.transactions.findFirst({
    where: eq(schema.transactions.offerId, offer.id),
  });

  const open = !isTerminal(offer.status as OfferStatus);
  const ownerMovedLast = offer.lastActor === "owner";

  return (
    <div className="max-w-2xl">
      <Link href="/admin/offers" className="text-sm text-stone-400 hover:text-stone-700">
        ← All offers
      </Link>
      <div className="mt-3 mb-1 flex flex-wrap items-baseline gap-x-3">
        <h1 className="font-mono text-xl font-semibold">{offer.listing.domain}</h1>
        <span className="text-lg font-semibold">{formatCents(offer.currentAmount)}</span>
        <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-medium text-stone-600">
          {offer.status}
        </span>
      </div>
      <p className="text-sm text-stone-500 mb-6">
        {offer.buyerName} ·{" "}
        <a href={`mailto:${offer.buyerEmail}`} className="hover:underline">
          {offer.buyerEmail}
        </a>
      </p>

      <div className="space-y-3 mb-8">
        {offer.messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-xl border p-4 ${
              m.actor === "owner"
                ? "border-emerald-200 bg-emerald-50/60"
                : "border-stone-200 bg-white"
            }`}
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                {m.actor === "owner" ? "You" : offer.buyerName}
              </span>
              <span className="text-xs text-stone-400">
                {m.createdAt.toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </div>
            {m.amount !== null && (
              <p className="mt-1 text-base font-semibold">{formatCents(m.amount)}</p>
            )}
            {m.message && (
              <p className="mt-1 text-sm text-stone-600 leading-relaxed">{m.message}</p>
            )}
          </div>
        ))}
      </div>

      {open && (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold mb-4">Respond</h2>
          {ownerMovedLast && (
            <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              You countered at {formatCents(offer.currentAmount)} — waiting on
              the buyer. You can still send a new counter, decline, or mark it
              expired.
            </p>
          )}
          <AdminOfferActions
            offerId={offer.id}
            currentAmount={offer.currentAmount}
            canAccept={!ownerMovedLast}
          />
        </div>
      )}

      {offer.status === "accepted" && transaction && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
          <h2 className="text-base font-semibold text-emerald-900 mb-2">
            Accepted — close the deal on Escrow.com
          </h2>
          <p className="text-sm text-emerald-800 leading-relaxed mb-4">
            Agreed price {formatCents(transaction.agreedPrice)} with{" "}
            {offer.buyerName} ({offer.buyerEmail}). Start the escrow transaction,
            then mark the transaction closed once funds clear and the domain has
            transferred.
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href={buildEscrowStartLink({
                domain: offer.listing.domain,
                priceCents: transaction.agreedPrice,
                buyerEmail: offer.buyerEmail,
              })}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Start transaction on Escrow.com →
            </a>
            <Link
              href="/admin/transactions"
              className="rounded-lg border border-emerald-300 px-4 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
            >
              Manage transaction
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
