"use server";

import { z } from "zod";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/lib/db";
import { isAdminSession } from "@/lib/auth";
import { normalizeHost, isPlausibleDomain } from "@/lib/host";
import { parseDollarsToCents } from "@/lib/money";
import type { FormState } from "./offers";

const listingSchema = z.object({
  domain: z.string().trim().min(4).max(253),
  status: z.enum(["active", "paused", "sold"]),
  pricingMode: z.enum(["buy_now", "min_offer", "make_offer"]),
  buyNowPrice: z.string().trim().optional(),
  minOffer: z.string().trim().optional(),
  description: z.string().trim().max(2000).optional(),
  keywords: z.string().trim().max(500).optional(),
});

async function requireAdmin(): Promise<string | null> {
  // TODO(multi-tenant): every listing mutation below must also verify the
  // target row belongs to the logged-in owner before writing.
  return (await isAdminSession()) ? null : "Not authorized.";
}

async function defaultOwnerId(): Promise<string> {
  const db = await getDb();
  const owner = await db.query.owners.findFirst();
  if (owner) return owner.id;
  const [created] = await db
    .insert(schema.owners)
    .values({
      name: "Portfolio Owner",
      email: process.env.ADMIN_EMAIL || "owner@example.com",
    })
    .returning();
  return created.id;
}

function parseListingForm(formData: FormData):
  | { ok: true; values: {
      domain: string;
      status: "active" | "paused" | "sold";
      pricingMode: "buy_now" | "min_offer" | "make_offer";
      buyNowPrice: number | null;
      minOffer: number | null;
      description: string | null;
      keywords: string | null;
    } }
  | { ok: false; error: string } {
  const parsed = listingSchema.safeParse({
    domain: formData.get("domain"),
    status: formData.get("status") || "active",
    pricingMode: formData.get("pricingMode"),
    buyNowPrice: formData.get("buyNowPrice") ?? undefined,
    minOffer: formData.get("minOffer") ?? undefined,
    description: formData.get("description") ?? undefined,
    keywords: formData.get("keywords") ?? undefined,
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const domain = normalizeHost(parsed.data.domain);
  if (!isPlausibleDomain(domain)) {
    return { ok: false, error: `"${parsed.data.domain}" doesn't look like a valid domain.` };
  }

  let buyNowPrice: number | null = null;
  let minOffer: number | null = null;
  if (parsed.data.pricingMode === "buy_now") {
    buyNowPrice = parseDollarsToCents(parsed.data.buyNowPrice || "");
    if (buyNowPrice === null) return { ok: false, error: "Buy-now mode requires a valid price." };
  }
  if (parsed.data.pricingMode === "min_offer") {
    minOffer = parseDollarsToCents(parsed.data.minOffer || "");
    if (minOffer === null) return { ok: false, error: "Min-offer mode requires a valid minimum." };
  }

  return {
    ok: true,
    values: {
      domain,
      status: parsed.data.status,
      pricingMode: parsed.data.pricingMode,
      buyNowPrice,
      minOffer,
      description: parsed.data.description || null,
      keywords: parsed.data.keywords || null,
    },
  };
}

export async function createListing(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const authErr = await requireAdmin();
  if (authErr) return { ok: false, error: authErr };

  const parsed = parseListingForm(formData);
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const db = await getDb();
  const existing = await db.query.listings.findFirst({
    where: eq(schema.listings.domain, parsed.values.domain),
  });
  if (existing) return { ok: false, error: `${parsed.values.domain} is already listed.` };

  await db.insert(schema.listings).values({
    ...parsed.values,
    ownerId: await defaultOwnerId(),
  });

  revalidatePath("/admin");
  redirect("/admin");
}

export async function updateListing(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const authErr = await requireAdmin();
  if (authErr) return { ok: false, error: authErr };

  const id = String(formData.get("id") || "");
  if (!id) return { ok: false, error: "Missing listing id." };

  const parsed = parseListingForm(formData);
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const db = await getDb();
  await db
    .update(schema.listings)
    .set({ ...parsed.values, updatedAt: new Date() })
    .where(eq(schema.listings.id, id));

  revalidatePath("/admin");
  redirect("/admin");
}

export async function setListingStatus(formData: FormData): Promise<void> {
  if (!(await isAdminSession())) return;
  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "");
  if (!id || !["active", "paused", "sold"].includes(status)) return;
  const db = await getDb();
  await db
    .update(schema.listings)
    .set({ status: status as "active" | "paused" | "sold", updatedAt: new Date() })
    .where(eq(schema.listings.id, id));
  revalidatePath("/admin");
}

/**
 * Bulk import. One entry per line:
 *   domain.com
 *   domain.com, 2500            (buy-now at $2,500)
 *   domain.com, min, 500        (min offer $500)
 * CSV headers are skipped automatically.
 */
export async function bulkImport(
  _prev: FormState & { imported?: number; skipped?: string[] },
  formData: FormData
): Promise<FormState & { imported?: number; skipped?: string[] }> {
  const authErr = await requireAdmin();
  if (authErr) return { ok: false, error: authErr };

  const raw = String(formData.get("list") || "");
  if (!raw.trim()) return { ok: false, error: "Paste at least one domain." };

  const db = await getDb();
  const ownerId = await defaultOwnerId();
  const skipped: string[] = [];
  let imported = 0;

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split(",").map((p) => p.trim());
    const domain = normalizeHost(parts[0]);

    if (/^domain$/i.test(parts[0])) continue; // CSV header row
    if (!isPlausibleDomain(domain)) {
      skipped.push(`${parts[0]} (invalid domain)`);
      continue;
    }
    const existing = await db.query.listings.findFirst({
      where: eq(schema.listings.domain, domain),
    });
    if (existing) {
      skipped.push(`${domain} (already listed)`);
      continue;
    }

    let pricingMode: "buy_now" | "min_offer" | "make_offer" = "make_offer";
    let buyNowPrice: number | null = null;
    let minOffer: number | null = null;

    if (parts.length >= 3 && /^min/i.test(parts[1])) {
      const cents = parseDollarsToCents(parts[2]);
      if (cents) {
        pricingMode = "min_offer";
        minOffer = cents;
      }
    } else if (parts.length >= 2 && parts[1]) {
      const cents = parseDollarsToCents(parts[1]);
      if (cents) {
        pricingMode = "buy_now";
        buyNowPrice = cents;
      } else {
        skipped.push(`${domain} (unparseable price "${parts[1]}", imported as make-offer)`);
      }
    }

    await db.insert(schema.listings).values({
      ownerId,
      domain,
      pricingMode,
      buyNowPrice,
      minOffer,
    });
    imported++;
  }

  revalidatePath("/admin");
  return { ok: true, imported, skipped };
}
