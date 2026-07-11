import { desc } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { formatCents } from "@/lib/money";
import { updateTransaction } from "@/lib/actions/transactions";
import { buildEscrowStartLink } from "@/lib/escrow";

export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  closed: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-stone-200 text-stone-600",
};

export default async function TransactionsPage() {
  const db = await getDb();
  const txns = await db.query.transactions.findMany({
    with: { listing: true, offer: true },
    orderBy: [desc(schema.transactions.createdAt)],
  });

  return (
    <div>
      <h1 className="text-xl font-semibold mb-2">Transactions</h1>
      <p className="text-sm text-stone-500 mb-6 max-w-xl">
        Deals close manually on Escrow.com. Mark a transaction{" "}
        <strong>closed</strong> once funds clear and the domain has transferred
        — that flips the listing to sold.
      </p>

      {txns.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center text-stone-500">
          No transactions yet. Accepting an offer creates one.
        </div>
      ) : (
        <div className="space-y-4">
          {txns.map((t) => (
            <div key={t.id} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-3">
                <span className="font-mono font-semibold">{t.listing.domain}</span>
                <span className="font-semibold">{formatCents(t.agreedPrice)}</span>
                <span className="text-sm text-stone-500">
                  {t.offer.buyerName} · {t.offer.buyerEmail}
                </span>
                <span className={`ml-auto rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[t.status]}`}>
                  {t.status}
                </span>
              </div>

              {t.status === "pending" && (
                <a
                  href={buildEscrowStartLink({
                    domain: t.listing.domain,
                    priceCents: t.agreedPrice,
                    buyerEmail: t.offer.buyerEmail,
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block mb-3 text-sm font-medium text-emerald-700 hover:underline"
                >
                  Start transaction on Escrow.com →
                </a>
              )}

              <form action={updateTransaction} className="flex flex-wrap items-end gap-3">
                <input type="hidden" name="id" value={t.id} />
                <div className="flex-1 min-w-60">
                  <label htmlFor={`notes-${t.id}`} className="block text-xs font-medium text-stone-500 mb-1">
                    Deal notes
                  </label>
                  <input
                    id={`notes-${t.id}`}
                    name="notes"
                    defaultValue={t.notes || ""}
                    placeholder="Escrow # / status / anything useful"
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-200"
                  />
                </div>
                <div>
                  <label htmlFor={`status-${t.id}`} className="block text-xs font-medium text-stone-500 mb-1">
                    Status
                  </label>
                  <select
                    id={`status-${t.id}`}
                    name="status"
                    defaultValue={t.status}
                    className="rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-stone-500 focus:outline-none"
                  >
                    <option value="pending">Pending</option>
                    <option value="closed">Closed (marks domain sold)</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <button className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700">
                  Save
                </button>
              </form>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
