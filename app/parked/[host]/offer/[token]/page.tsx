import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { normalizeHost } from "@/lib/host";
import { formatCents } from "@/lib/money";
import { isThreadExpired } from "@/lib/offers";
import { BuyerRespondForm } from "@/components/BuyerRespondForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your offer",
  robots: { index: false, follow: false },
};

const STATUS_LABEL: Record<string, string> = {
  new: "Awaiting owner response",
  countered: "Counter-offer on the table",
  accepted: "Accepted",
  declined: "Declined",
  expired: "Expired",
};

export default async function OfferThreadPage({
  params,
}: {
  params: Promise<{ host: string; token: string }>;
}) {
  const { host, token } = await params;
  const domain = normalizeHost(decodeURIComponent(host));

  const db = await getDb();
  const offer = await db.query.offers.findFirst({
    where: eq(schema.offers.threadToken, token),
    with: {
      listing: true,
      messages: { orderBy: (m, { asc }) => [asc(m.createdAt)] },
    },
  });

  if (
    !offer ||
    offer.listing.domain !== domain ||
    isThreadExpired(offer.tokenExpiresAt)
  ) {
    return (
      <main className="flex flex-1 items-center justify-center px-6 py-24">
        <p className="text-stone-500">This link is invalid or has expired.</p>
      </main>
    );
  }

  const awaitingBuyer =
    offer.status === "countered" && offer.lastActor === "owner";

  return (
    <main className="flex flex-1 justify-center px-4 sm:px-6 py-12">
      <div className="w-full max-w-xl">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-stone-400 mb-2">
          Offer thread
        </p>
        <h1 className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight break-all">
          {domain}
        </h1>
        <p className="mt-3">
          <span
            className={`inline-block rounded-full px-3 py-1 text-xs font-medium ${
              offer.status === "accepted"
                ? "bg-emerald-100 text-emerald-800"
                : offer.status === "declined" || offer.status === "expired"
                  ? "bg-stone-200 text-stone-600"
                  : "bg-amber-100 text-amber-800"
            }`}
          >
            {STATUS_LABEL[offer.status]}
          </span>
        </p>

        <div className="mt-8 space-y-3">
          {offer.messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-xl border p-4 ${
                m.actor === "buyer"
                  ? "border-stone-200 bg-white"
                  : "border-emerald-200 bg-emerald-50/60"
              }`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                  {m.actor === "buyer" ? "You" : "Owner"}
                </span>
                <span className="text-xs text-stone-400">
                  {m.createdAt.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
              </div>
              {m.amount !== null && (
                <p className="mt-1 text-lg font-semibold">{formatCents(m.amount)}</p>
              )}
              {m.message && (
                <p className="mt-1 text-sm text-stone-600 leading-relaxed">
                  {m.message}
                </p>
              )}
            </div>
          ))}
        </div>

        {offer.status === "accepted" && (
          <div className="mt-8 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm leading-relaxed text-emerald-900">
            <p className="font-semibold">Agreed price: {formatCents(offer.currentAmount)}</p>
            <p className="mt-2">
              The transaction completes through Escrow.com. Watch your inbox for
              payment instructions — you never pay the seller directly.
            </p>
          </div>
        )}

        {awaitingBuyer && (
          <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold mb-1">
              Respond to the counter-offer
            </h2>
            <p className="text-sm text-stone-500 mb-4">
              The owner countered at{" "}
              <span className="font-semibold text-stone-800">
                {formatCents(offer.currentAmount)}
              </span>
              .
            </p>
            <BuyerRespondForm
              token={token}
              counterAmount={offer.currentAmount}
            />
          </div>
        )}
      </div>
    </main>
  );
}
