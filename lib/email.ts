import { Resend } from "resend";
import { formatCents } from "./money";
import { buyerThreadUrl as threadUrl } from "./urls";

/**
 * All transactional email goes through sendMail. Without RESEND_API_KEY the
 * payload is logged instead of sent, so local dev works with no account.
 */
async function sendMail(to: string, subject: string, html: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "Domain Sales <onboarding@resend.dev>";
  if (!key) {
    // In production, never print magic-link URLs (they contain bearer tokens)
    // to the logs. Locally, keep them for convenience during manual testing.
    let line = `[email:dry-run] to=${to} subject="${subject}"`;
    if (process.env.NODE_ENV !== "production") {
      const links = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
      if (links.length) line += `\n  links: ${links.join(" ")}`;
    }
    console.log(line);
    return;
  }
  try {
    const resend = new Resend(key);
    await resend.emails.send({ from, to, subject, html });
  } catch (err) {
    // Email must never take down an offer submission.
    console.error(`[email] failed to send "${subject}" to ${to}:`, err);
  }
}

function layout(body: string): string {
  return `<div style="font-family:ui-sans-serif,system-ui,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1c1917">
    ${body}
    <p style="color:#78716c;font-size:12px;margin-top:32px">This is a transactional message about a domain purchase inquiry.</p>
  </div>`;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function emailBuyerOfferReceived(opts: {
  buyerEmail: string;
  buyerName: string;
  domain: string;
  amount: number;
  token: string;
}) {
  await sendMail(
    opts.buyerEmail,
    `Your offer for ${opts.domain} was received`,
    layout(`
      <h2 style="margin:0 0 12px">Offer received</h2>
      <p>Hi ${esc(opts.buyerName)},</p>
      <p>Your offer of <strong>${formatCents(opts.amount)}</strong> for <strong>${esc(opts.domain)}</strong> has been received. The owner will review it and respond by email.</p>
      <p>You can follow the conversation here: <a href="${threadUrl(opts.domain, opts.token)}">view your offer</a>.</p>
    `)
  );
}

export async function emailOwnerNewOffer(opts: {
  ownerEmail: string;
  domain: string;
  buyerName: string;
  buyerEmail: string;
  amount: number;
  message?: string | null;
  isBuyNow: boolean;
  adminOfferUrl: string;
}) {
  await sendMail(
    opts.ownerEmail,
    `${opts.isBuyNow ? "Buy-now request" : "New offer"}: ${opts.domain} — ${formatCents(opts.amount)}`,
    layout(`
      <h2 style="margin:0 0 12px">${opts.isBuyNow ? "Buy-now request" : "New offer"} on ${esc(opts.domain)}</h2>
      <p><strong>${formatCents(opts.amount)}</strong> from ${esc(opts.buyerName)} (${esc(opts.buyerEmail)})</p>
      ${opts.message ? `<blockquote style="border-left:3px solid #d6d3d1;margin:12px 0;padding:4px 12px;color:#57534e">${esc(opts.message)}</blockquote>` : ""}
      <p><a href="${opts.adminOfferUrl}">Open in dashboard</a></p>
    `)
  );
}

export async function emailBuyerCounter(opts: {
  buyerEmail: string;
  buyerName: string;
  domain: string;
  amount: number;
  message?: string | null;
  token: string;
}) {
  await sendMail(
    opts.buyerEmail,
    `Counter-offer for ${opts.domain}: ${formatCents(opts.amount)}`,
    layout(`
      <h2 style="margin:0 0 12px">Counter-offer on ${esc(opts.domain)}</h2>
      <p>Hi ${esc(opts.buyerName)},</p>
      <p>The owner has countered at <strong>${formatCents(opts.amount)}</strong>.</p>
      ${opts.message ? `<blockquote style="border-left:3px solid #d6d3d1;margin:12px 0;padding:4px 12px;color:#57534e">${esc(opts.message)}</blockquote>` : ""}
      <p><a href="${threadUrl(opts.domain, opts.token)}" style="display:inline-block;background:#1c1917;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Respond to counter-offer</a></p>
    `)
  );
}

export async function emailBuyerAccepted(opts: {
  buyerEmail: string;
  buyerName: string;
  domain: string;
  amount: number;
  token: string;
}) {
  await sendMail(
    opts.buyerEmail,
    `Offer accepted — next steps for ${opts.domain}`,
    layout(`
      <h2 style="margin:0 0 12px">Your offer for ${esc(opts.domain)} was accepted 🎉</h2>
      <p>Hi ${esc(opts.buyerName)},</p>
      <p>The agreed price is <strong>${formatCents(opts.amount)}</strong>.</p>
      <p><strong>Next steps:</strong> the transaction will be completed through <a href="https://www.escrow.com">Escrow.com</a>, a licensed third-party escrow service. The seller will initiate the escrow transaction and you'll receive an email from Escrow.com with payment instructions. The domain transfers to you once escrow verifies your payment — you're never asked to pay the seller directly.</p>
      <p>Reference: <a href="${threadUrl(opts.domain, opts.token)}">your offer thread</a>.</p>
    `)
  );
}

export async function emailBuyerDeclined(opts: {
  buyerEmail: string;
  buyerName: string;
  domain: string;
}) {
  await sendMail(
    opts.buyerEmail,
    `Update on your offer for ${opts.domain}`,
    layout(`
      <p>Hi ${esc(opts.buyerName)},</p>
      <p>Thanks for your interest in <strong>${esc(opts.domain)}</strong>. The owner has decided not to move forward with your offer. You're welcome to submit a new offer at any time.</p>
    `)
  );
}

export async function emailOwnerBuyerReplied(opts: {
  ownerEmail: string;
  domain: string;
  buyerName: string;
  action: "accepted your counter" | "countered" | "declined your counter";
  amount: number;
  adminOfferUrl: string;
}) {
  await sendMail(
    opts.ownerEmail,
    `${opts.domain}: ${opts.buyerName} ${opts.action} (${formatCents(opts.amount)})`,
    layout(`
      <p><strong>${esc(opts.buyerName)}</strong> ${opts.action} on <strong>${esc(opts.domain)}</strong> — ${formatCents(opts.amount)}.</p>
      <p><a href="${opts.adminOfferUrl}">Open in dashboard</a></p>
    `)
  );
}
