import {
  pgTable,
  pgEnum,
  text,
  integer,
  timestamp,
  jsonb,
  date,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
// Relative import so scripts (seed/migrate) run under tsx without alias config
import { createId } from "../id";

export const listingStatusEnum = pgEnum("listing_status", [
  "active",
  "paused",
  "sold",
]);

export const pricingModeEnum = pgEnum("pricing_mode", [
  "buy_now",
  "min_offer",
  "make_offer",
]);

export const offerStatusEnum = pgEnum("offer_status", [
  "new",
  "countered",
  "accepted",
  "declined",
  "expired",
]);

export const offerActorEnum = pgEnum("offer_actor", ["buyer", "owner"]);

export const transactionStatusEnum = pgEnum("transaction_status", [
  "pending",
  "closed",
  "cancelled",
]);

export const owners = pgTable("owners", {
  id: text("id").primaryKey().$defaultFn(createId),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  payoutPreferences: jsonb("payout_preferences")
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const listings = pgTable(
  "listings",
  {
    id: text("id").primaryKey().$defaultFn(createId),
    ownerId: text("owner_id")
      .notNull()
      .references(() => owners.id),
    // Stored normalized: lowercase, no port, no leading "www."
    domain: text("domain").notNull(),
    status: listingStatusEnum("status").notNull().default("active"),
    pricingMode: pricingModeEnum("pricing_mode").notNull().default("make_offer"),
    // All money in integer cents
    buyNowPrice: integer("buy_now_price"),
    minOffer: integer("min_offer"),
    description: text("description"),
    keywords: text("keywords"),
    viewCount: integer("view_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("listings_domain_idx").on(t.domain)]
);

export const offers = pgTable(
  "offers",
  {
    id: text("id").primaryKey().$defaultFn(createId),
    listingId: text("listing_id")
      .notNull()
      .references(() => listings.id),
    buyerName: text("buyer_name").notNull(),
    buyerEmail: text("buyer_email").notNull(),
    // Latest amount on the table, in cents
    currentAmount: integer("current_amount").notNull(),
    status: offerStatusEnum("status").notNull().default("new"),
    // Who moved last; buyer may only accept/counter when the owner moved last
    lastActor: offerActorEnum("last_actor").notNull().default("buyer"),
    // Magic-link token for the buyer's thread view on the parked domain
    threadToken: text("thread_token").notNull().unique(),
    // The token only works until this time; refreshed on each new message so
    // an active negotiation stays live, and a leaked link goes stale.
    tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("offers_listing_idx").on(t.listingId)]
);

export const offerMessages = pgTable(
  "offer_messages",
  {
    id: text("id").primaryKey().$defaultFn(createId),
    offerId: text("offer_id")
      .notNull()
      .references(() => offers.id),
    actor: offerActorEnum("actor").notNull(),
    // The amount proposed with this message (cents); null for pure notes
    amount: integer("amount"),
    message: text("message"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("offer_messages_offer_idx").on(t.offerId)]
);

export const transactions = pgTable("transactions", {
  id: text("id").primaryKey().$defaultFn(createId),
  listingId: text("listing_id")
    .notNull()
    .references(() => listings.id),
  offerId: text("offer_id")
    .notNull()
    .references(() => offers.id),
  agreedPrice: integer("agreed_price").notNull(),
  status: transactionStatusEnum("status").notNull().default("pending"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Daily per-listing view rollup for the analytics table
export const listingStats = pgTable(
  "listing_stats",
  {
    id: text("id").primaryKey().$defaultFn(createId),
    listingId: text("listing_id")
      .notNull()
      .references(() => listings.id),
    day: date("day").notNull(),
    views: integer("views").notNull().default(0),
  },
  (t) => [uniqueIndex("listing_stats_day_idx").on(t.listingId, t.day)]
);

// Sliding-window rate limiting for public offer forms (no external service)
export const rateLimitHits = pgTable(
  "rate_limit_hits",
  {
    id: text("id").primaryKey().$defaultFn(createId),
    key: text("key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("rate_limit_key_idx").on(t.key, t.createdAt)]
);

export const ownersRelations = relations(owners, ({ many }) => ({
  listings: many(listings),
}));

export const listingsRelations = relations(listings, ({ one, many }) => ({
  owner: one(owners, { fields: [listings.ownerId], references: [owners.id] }),
  offers: many(offers),
  stats: many(listingStats),
}));

export const offersRelations = relations(offers, ({ one, many }) => ({
  listing: one(listings, {
    fields: [offers.listingId],
    references: [listings.id],
  }),
  messages: many(offerMessages),
}));

export const offerMessagesRelations = relations(offerMessages, ({ one }) => ({
  offer: one(offers, {
    fields: [offerMessages.offerId],
    references: [offers.id],
  }),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  listing: one(listings, {
    fields: [transactions.listingId],
    references: [listings.id],
  }),
  offer: one(offers, {
    fields: [transactions.offerId],
    references: [offers.id],
  }),
}));

export const listingStatsRelations = relations(listingStats, ({ one }) => ({
  listing: one(listings, {
    fields: [listingStats.listingId],
    references: [listings.id],
  }),
}));
