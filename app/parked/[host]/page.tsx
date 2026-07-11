import type { Metadata } from "next";
import { after } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { normalizeHost } from "@/lib/host";
import { recordView } from "@/lib/views";
import { formatCents } from "@/lib/money";
import { OfferForm } from "@/components/OfferForm";

export const dynamic = "force-dynamic";

async function getListing(hostParam: string) {
  const domain = normalizeHost(decodeURIComponent(hostParam));
  const db = await getDb();
  const listing = await db.query.listings.findFirst({
    where: eq(schema.listings.domain, domain),
  });
  return { domain, listing };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ host: string }>;
}): Promise<Metadata> {
  const { host } = await params;
  const { domain, listing } = await getListing(host);

  if (!listing || listing.status !== "active") {
    return {
      title: `${domain}`,
      robots: { index: false, follow: false },
    };
  }

  const priceText =
    listing.pricingMode === "buy_now" && listing.buyNowPrice
      ? ` for ${formatCents(listing.buyNowPrice)}`
      : "";
  const title = `${domain} is for sale${priceText}`;
  const description =
    listing.description ||
    `The premium domain name ${domain} is available for purchase. Secure the perfect name for your business today.`;

  return {
    title,
    description,
    keywords: listing.keywords || undefined,
    openGraph: {
      title,
      description,
      type: "website",
      url: `https://${domain}/`,
    },
    twitter: { card: "summary", title, description },
    alternates: { canonical: `https://${domain}/` },
  };
}

function ParkedFallback({ domain }: { domain: string }) {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-24">
      <div className="text-center">
        <p className="font-mono text-2xl sm:text-4xl font-semibold tracking-tight break-all">
          {domain || "This domain"}
        </p>
        <p className="mt-4 text-stone-500">This domain is parked.</p>
      </div>
    </main>
  );
}

function SoldPage({ domain }: { domain: string }) {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-24">
      <div className="text-center max-w-lg">
        <p className="font-mono text-2xl sm:text-4xl font-semibold tracking-tight break-all">
          {domain}
        </p>
        <p className="mt-4 inline-block rounded-full bg-stone-200 px-4 py-1 text-sm font-medium text-stone-600">
          Sold
        </p>
        <p className="mt-4 text-stone-500">
          This domain has found a new owner and is no longer available.
        </p>
      </div>
    </main>
  );
}

export default async function ParkedPage({
  params,
}: {
  params: Promise<{ host: string }>;
}) {
  const { host } = await params;
  const { domain, listing } = await getListing(host);

  if (!listing || listing.status === "paused") {
    return <ParkedFallback domain={domain} />;
  }
  if (listing.status === "sold") {
    return <SoldPage domain={domain} />;
  }

  // Count the view after the response is sent; never slows the page.
  after(() => recordView(listing.id));

  const buyNow =
    listing.pricingMode === "buy_now" && listing.buyNowPrice
      ? listing.buyNowPrice
      : null;
  const minOffer =
    listing.pricingMode === "min_offer" && listing.minOffer
      ? listing.minOffer
      : null;

  return (
    <main className="flex flex-1 flex-col">
      <div className="flex flex-1 items-center justify-center px-4 sm:px-6 py-12 sm:py-20">
        <div className="w-full max-w-xl">
          <div className="text-center mb-10">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-emerald-700 mb-4">
              This domain is for sale
            </p>
            <h1 className="font-mono text-3xl sm:text-5xl font-semibold tracking-tight break-all">
              {domain}
            </h1>
            {buyNow && (
              <p className="mt-5 text-2xl sm:text-3xl font-semibold text-stone-800">
                {formatCents(buyNow)}
              </p>
            )}
            {minOffer && (
              <p className="mt-5 text-lg text-stone-600">
                Accepting offers from{" "}
                <span className="font-semibold text-stone-800">
                  {formatCents(minOffer)}
                </span>
              </p>
            )}
            {listing.pricingMode === "make_offer" && (
              <p className="mt-5 text-lg text-stone-600">Make an offer</p>
            )}
            {listing.description && (
              <p className="mt-4 text-stone-600 leading-relaxed">
                {listing.description}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-8 shadow-sm">
            <OfferForm
              domain={domain}
              buyNowPrice={buyNow}
              minOffer={minOffer}
            />
          </div>

          <div className="mt-8 flex items-center justify-center gap-6 text-xs text-stone-400">
            <span className="flex items-center gap-1.5">
              <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
                <path fillRule="evenodd" d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1Zm3 8V5.5a3 3 0 1 0-6 0V9h6Z" clipRule="evenodd" />
              </svg>
              Secure transfer via Escrow.com
            </span>
            <span>No payment taken on this site</span>
          </div>
        </div>
      </div>
    </main>
  );
}
