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

/** Parse a user-typed dollar amount ("4,500", "$1200.50") into cents. */
export function parseDollarsToCents(raw: string): number | null {
  const cleaned = raw.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const cents = Math.round(parseFloat(cleaned) * 100);
  if (!Number.isSafeInteger(cents) || cents <= 0) return null;
  return cents;
}
