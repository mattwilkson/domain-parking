"use server";

import { z } from "zod";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { normalizeHost } from "@/lib/host";
import { createId } from "@/lib/id";
import {
  transition,
  OfferTransitionError,
  newThreadExpiry,
  isThreadExpired,
  type OfferAction,
} from "@/lib/offers";
import { parseDollarsToCents } from "@/lib/money";
import { rateLimit } from "@/lib/ratelimit";
import { clientIp } from "@/lib/client-ip";
import { adminOfferUrl } from "@/lib/urls";
import { isAdminSession } from "@/lib/auth";
import {
  emailBuyerOfferReceived,
  emailBuyerCounter,
  emailBuyerAccepted,
  emailBuyerDeclined,
  emailOwnerNewOffer,
  emailOwnerBuyerReplied,
} from "@/lib/email";

export type FormState = {
  ok: boolean;
  error?: string;
  token?: string;
  /** Echo of the submitted fields so failed forms can re-fill (React 19 resets them). */
  values?: Record<string, string>;
};

const offerFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().email("Enter a valid email").max(254),
  amount: z.string().trim().optional(),
  message: z.string().trim().max(2000).optional(),
});

/**
 * Public: buyer submits an offer (or buy-now request) from a parked page.
 * mode=buy_now creates the offer pre-accepted at the buy-now price.
 */
export async function submitOffer(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  // Honeypot: real users never fill the hidden "website" field.
  if (typeof formData.get("website") === "string" && formData.get("website")) {
    return { ok: true }; // pretend success to the bot
  }

  const domain = normalizeHost(String(formData.get("domain") || ""));
  const isBuyNow = formData.get("intent") === "buy_now";

  // Echoed back on errors so the form can re-fill what the buyer typed
  const values: Record<string, string> = {
    name: String(formData.get("name") || ""),
    email: String(formData.get("email") || ""),
    amount: String(formData.get("amount") || ""),
    message: String(formData.get("message") || ""),
  };
  const fail = (error: string): FormState => ({ ok: false, error, values });

  const parsed = offerFormSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    amount: formData.get("amount") ?? undefined,
    message: formData.get("message") ?? undefined,
  });
  if (!parsed.success) {
    return fail(parsed.error.issues[0].message);
  }

  const ip = await clientIp();
  const rl = await rateLimit(`offer:${ip}`, 5, 60 * 60);
  if (!rl.ok) {
    return fail("Too many submissions. Please try again later.");
  }

  const db = await getDb();
  const listing = await db.query.listings.findFirst({
    where: eq(schema.listings.domain, domain),
    with: { owner: true },
  });
  if (!listing || listing.status !== "active") {
    return fail("This domain is not currently accepting offers.");
  }

  let amount: number;
  if (isBuyNow) {
    if (listing.pricingMode !== "buy_now" || !listing.buyNowPrice) {
      return fail("Buy-now is not available for this domain.");
    }
    amount = listing.buyNowPrice;
  } else {
    const cents = parseDollarsToCents(parsed.data.amount || "");
    if (cents === null) {
      return fail("Enter a valid offer amount.");
    }
    if (listing.pricingMode === "min_offer" && listing.minOffer && cents < listing.minOffer) {
      return fail(
        `The minimum offer for this domain is $${(listing.minOffer / 100).toLocaleString()}.`
      );
    }
    amount = cents;
  }

  const token = createId() + createId();
  const [offer] = await db
    .insert(schema.offers)
    .values({
      listingId: listing.id,
      buyerName: parsed.data.name,
      buyerEmail: parsed.data.email,
      currentAmount: amount,
      status: isBuyNow ? "accepted" : "new",
      lastActor: "buyer",
      threadToken: token,
      tokenExpiresAt: newThreadExpiry(),
    })
    .returning();

  await db.insert(schema.offerMessages).values({
    offerId: offer.id,
    actor: "buyer",
    amount,
    message: parsed.data.message || (isBuyNow ? "Buy-now purchase request" : null),
  });

  if (isBuyNow) {
    await db.insert(schema.transactions).values({
      listingId: listing.id,
      offerId: offer.id,
      agreedPrice: amount,
    });
    await emailBuyerAccepted({
      buyerEmail: parsed.data.email,
      buyerName: parsed.data.name,
      domain,
      amount,
      token,
    });
  } else {
    await emailBuyerOfferReceived({
      buyerEmail: parsed.data.email,
      buyerName: parsed.data.name,
      domain,
      amount,
      token,
    });
  }

  await emailOwnerNewOffer({
    ownerEmail: listing.owner.email,
    domain,
    buyerName: parsed.data.name,
    buyerEmail: parsed.data.email,
    amount,
    message: parsed.data.message,
    isBuyNow,
    adminOfferUrl: adminOfferUrl(offer.id),
  });

  return { ok: true, token };
}

/** Public: buyer responds to a counter via their magic-link thread. */
export async function buyerRespond(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  if (typeof formData.get("website") === "string" && formData.get("website")) {
    return { ok: true };
  }

  const token = String(formData.get("token") || "");
  const action = String(formData.get("action") || "") as OfferAction;
  if (!token || !["accept", "counter", "decline"].includes(action)) {
    return { ok: false, error: "Invalid request." };
  }

  const ip = await clientIp();
  const rl = await rateLimit(`respond:${ip}`, 10, 60 * 60);
  if (!rl.ok) {
    return { ok: false, error: "Too many submissions. Please try again later." };
  }

  const db = await getDb();
  const offer = await db.query.offers.findFirst({
    where: eq(schema.offers.threadToken, token),
    with: { listing: { with: { owner: true } } },
  });
  if (!offer) return { ok: false, error: "This link is no longer valid." };
  if (isThreadExpired(offer.tokenExpiresAt)) {
    return {
      ok: false,
      error: "This offer link has expired. Please submit a new offer.",
    };
  }

  let amount = offer.currentAmount;
  if (action === "counter") {
    const cents = parseDollarsToCents(String(formData.get("amount") || ""));
    if (cents === null) return { ok: false, error: "Enter a valid amount." };
    amount = cents;
  }

  let nextStatus;
  try {
    nextStatus = transition({
      status: offer.status,
      actor: "buyer",
      action,
      lastActor: offer.lastActor,
    });
  } catch (err) {
    if (err instanceof OfferTransitionError) {
      return { ok: false, error: err.message };
    }
    throw err;
  }

  const message = String(formData.get("message") || "").trim().slice(0, 2000) || null;

  await db
    .update(schema.offers)
    .set({
      status: nextStatus,
      currentAmount: amount,
      lastActor: "buyer",
      updatedAt: new Date(),
      tokenExpiresAt: newThreadExpiry(),
    })
    .where(eq(schema.offers.id, offer.id));

  await db.insert(schema.offerMessages).values({
    offerId: offer.id,
    actor: "buyer",
    amount: action === "decline" ? null : amount,
    message,
  });

  if (action === "accept") {
    await db.insert(schema.transactions).values({
      listingId: offer.listingId,
      offerId: offer.id,
      agreedPrice: amount,
    });
    await emailBuyerAccepted({
      buyerEmail: offer.buyerEmail,
      buyerName: offer.buyerName,
      domain: offer.listing.domain,
      amount,
      token,
    });
  }

  await emailOwnerBuyerReplied({
    ownerEmail: offer.listing.owner.email,
    domain: offer.listing.domain,
    buyerName: offer.buyerName,
    action:
      action === "accept"
        ? "accepted your counter"
        : action === "counter"
          ? "countered"
          : "declined your counter",
    amount,
    adminOfferUrl: adminOfferUrl(offer.id),
  });

  revalidatePath(`/parked/${offer.listing.domain}/offer/${token}`);
  return { ok: true };
}

/** Admin: accept / decline / counter / expire an offer. */
export async function adminOfferAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  if (!(await isAdminSession())) return { ok: false, error: "Not authorized." };
  // TODO(multi-tenant): scope the offer lookup by the logged-in owner.

  const offerId = String(formData.get("offerId") || "");
  const action = String(formData.get("action") || "") as OfferAction;
  if (!offerId || !["accept", "decline", "counter", "expire"].includes(action)) {
    return { ok: false, error: "Invalid request." };
  }

  const db = await getDb();
  const offer = await db.query.offers.findFirst({
    where: eq(schema.offers.id, offerId),
    with: { listing: true },
  });
  if (!offer) return { ok: false, error: "Offer not found." };

  let amount = offer.currentAmount;
  if (action === "counter") {
    const cents = parseDollarsToCents(String(formData.get("amount") || ""));
    if (cents === null) return { ok: false, error: "Enter a valid counter amount." };
    amount = cents;
  }

  let nextStatus;
  try {
    nextStatus = transition({
      status: offer.status,
      actor: "owner",
      action,
      lastActor: offer.lastActor,
    });
  } catch (err) {
    if (err instanceof OfferTransitionError) {
      return { ok: false, error: err.message };
    }
    throw err;
  }

  const message = String(formData.get("message") || "").trim().slice(0, 2000) || null;

  await db
    .update(schema.offers)
    .set({
      status: nextStatus,
      currentAmount: amount,
      lastActor: "owner",
      updatedAt: new Date(),
      // Countering emails the buyer a fresh link, so keep the token alive.
      tokenExpiresAt: newThreadExpiry(),
    })
    .where(eq(schema.offers.id, offer.id));

  await db.insert(schema.offerMessages).values({
    offerId: offer.id,
    actor: "owner",
    amount: action === "decline" || action === "expire" ? null : amount,
    message,
  });

  const domain = offer.listing.domain;

  if (action === "accept") {
    await db.insert(schema.transactions).values({
      listingId: offer.listingId,
      offerId: offer.id,
      agreedPrice: amount,
    });
    await emailBuyerAccepted({
      buyerEmail: offer.buyerEmail,
      buyerName: offer.buyerName,
      domain,
      amount,
      token: offer.threadToken,
    });
  } else if (action === "counter") {
    await emailBuyerCounter({
      buyerEmail: offer.buyerEmail,
      buyerName: offer.buyerName,
      domain,
      amount,
      message,
      token: offer.threadToken,
    });
  } else if (action === "decline") {
    await emailBuyerDeclined({
      buyerEmail: offer.buyerEmail,
      buyerName: offer.buyerName,
      domain,
    });
  }

  revalidatePath("/admin/offers");
  revalidatePath(`/admin/offers/${offer.id}`);
  return { ok: true };
}
