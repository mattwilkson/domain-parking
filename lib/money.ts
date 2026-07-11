const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const usdExact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

/** Format integer cents; whole-dollar amounts drop the ".00". */
export function formatCents(cents: number): string {
  return cents % 100 === 0 ? usd.format(cents / 100) : usdExact.format(cents / 100);
}

// $10,000,000 ceiling. Keeps values well under the DB's 32-bit integer max
// (~$21.4M), so an absurd amount is rejected cleanly instead of overflowing
// the column and throwing an unhandled 500.
export const MAX_CENTS = 1_000_000_000;

/** Parse a user-typed dollar amount ("4,500", "$1200.50") into cents. */
export function parseDollarsToCents(raw: string): number | null {
  const cleaned = raw.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const cents = Math.round(parseFloat(cleaned) * 100);
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_CENTS) return null;
  return cents;
}
