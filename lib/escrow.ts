/**
 * Escrow.com has no public "prefill a transaction" URL contract, so this
 * builds a best-effort link: unsupported params are simply ignored by their
 * site, and the admin UI shows the same details as copy-paste text.
 */
export function buildEscrowStartLink(opts: {
  domain: string;
  priceCents: number;
  buyerEmail: string;
}): string {
  const params = new URLSearchParams({
    type: "domain_name",
    title: opts.domain,
    price: (opts.priceCents / 100).toFixed(2),
    non_initiator_email: opts.buyerEmail,
    non_initiator_role: "buyer",
  });
  return `https://www.escrow.com/transaction/start?${params.toString()}`;
}
