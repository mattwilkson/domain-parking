/**
 * Seed: one owner, three sample listings, one demo offer thread.
 * Idempotent — safe to run repeatedly.
 *
 *   npm run db:seed
 */
import { eq } from "drizzle-orm";
import { getDb, schema } from "../lib/db";
import { createId } from "../lib/id";

async function main() {
  const db = await getDb();

  const ownerEmail = process.env.ADMIN_EMAIL || "owner@example.com";
  let owner = await db.query.owners.findFirst({
    where: eq(schema.owners.email, ownerEmail),
  });
  if (!owner) {
    [owner] = await db
      .insert(schema.owners)
      .values({ name: "Portfolio Owner", email: ownerEmail })
      .returning();
    console.log(`Created owner ${owner.email}`);
  }

  const samples = [
    {
      domain: "sunsetcoffeeroasters.com",
      pricingMode: "buy_now" as const,
      buyNowPrice: 450_000, // $4,500
      description:
        "A warm, memorable brand name for a coffee roaster, café chain, or beverage brand.",
      keywords: "coffee, roasters, cafe, brand name",
    },
    {
      domain: "coloradotrailguides.com",
      pricingMode: "min_offer" as const,
      minOffer: 100_000, // $1,000
      description:
        "Perfect for an outdoor adventure company, hiking guide service, or Colorado tourism brand.",
      keywords: "colorado, hiking, trails, outdoors, tourism",
    },
    {
      domain: "quantumleapdigital.com",
      pricingMode: "make_offer" as const,
      description:
        "A bold name for a digital agency, consultancy, or tech startup ready to make the leap.",
      keywords: "digital agency, consulting, startup, technology",
    },
  ];

  for (const s of samples) {
    const existing = await db.query.listings.findFirst({
      where: eq(schema.listings.domain, s.domain),
    });
    if (existing) {
      console.log(`Listing ${s.domain} already exists, skipping`);
      continue;
    }
    await db.insert(schema.listings).values({ ...s, ownerId: owner.id });
    console.log(`Created listing ${s.domain}`);
  }

  // Demo offer thread on the min-offer listing (only once)
  const trailListing = await db.query.listings.findFirst({
    where: eq(schema.listings.domain, "coloradotrailguides.com"),
  });
  if (trailListing) {
    const existingOffer = await db.query.offers.findFirst({
      where: eq(schema.offers.listingId, trailListing.id),
    });
    if (!existingOffer) {
      const token = createId() + createId();
      const [offer] = await db
        .insert(schema.offers)
        .values({
          listingId: trailListing.id,
          buyerName: "Jamie Rivera",
          buyerEmail: "jamie.rivera@example.com",
          currentAmount: 120_000,
          status: "new",
          lastActor: "buyer",
          threadToken: token,
          tokenExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        })
        .returning();
      await db.insert(schema.offerMessages).values({
        offerId: offer.id,
        actor: "buyer",
        amount: 120_000,
        message:
          "Hi — I run a small guiding outfit out of Estes Park and this name would be perfect for us. Would you take $1,200?",
      });
      console.log(`Created demo offer on ${trailListing.domain}`);
      console.log(`  Buyer magic link token: ${token}`);
    }
  }

  console.log("Seed complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
