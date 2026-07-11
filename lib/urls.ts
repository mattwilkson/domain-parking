/** Absolute URL helpers that work in dev (no real DNS) and production. */

function primaryOrigin(): string {
  const host = process.env.APP_PRIMARY_HOST || "localhost:3000";
  const proto =
    process.env.NODE_ENV === "production" && !host.startsWith("localhost")
      ? "https"
      : "http";
  return `${proto}://${host}`;
}

/** Public landing page for a listing (dev uses the internal /parked path). */
export function parkedPageUrl(domain: string): string {
  if (process.env.NODE_ENV === "production") {
    return `https://${domain}/`;
  }
  return `${primaryOrigin()}/parked/${domain}`;
}

/** Buyer-facing magic link to an offer thread. */
export function buyerThreadUrl(domain: string, token: string): string {
  if (process.env.NODE_ENV === "production") {
    return `https://${domain}/offer/${token}`;
  }
  // In dev the parked domain has no DNS; use the internal /parked path.
  return `${primaryOrigin()}/parked/${domain}/offer/${token}`;
}

/** Admin dashboard link for an offer. */
export function adminOfferUrl(offerId: string): string {
  return `${primaryOrigin()}/admin/offers/${offerId}`;
}
