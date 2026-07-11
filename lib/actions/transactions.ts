"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { isAdminSession } from "@/lib/auth";

/**
 * Closing a transaction is the manual "deal done on escrow.com" step:
 * it flips the listing to sold. Cancelling reactivates nothing on its own.
 */
export async function updateTransaction(formData: FormData): Promise<void> {
  if (!(await isAdminSession())) return;
  // TODO(multi-tenant): scope the transaction/listing lookup by owner.

  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "");
  const notes = String(formData.get("notes") || "").trim() || null;

  if (!id) return;

  const db = await getDb();
  const txn = await db.query.transactions.findFirst({
    where: eq(schema.transactions.id, id),
  });
  if (!txn) return;

  const set: Partial<typeof schema.transactions.$inferInsert> = {
    notes,
    updatedAt: new Date(),
  };
  if (["pending", "closed", "cancelled"].includes(status)) {
    set.status = status as "pending" | "closed" | "cancelled";
  }

  await db.update(schema.transactions).set(set).where(eq(schema.transactions.id, id));

  if (set.status === "closed") {
    await db
      .update(schema.listings)
      .set({ status: "sold", updatedAt: new Date() })
      .where(eq(schema.listings.id, txn.listingId));
  }

  revalidatePath("/admin/transactions");
  revalidatePath("/admin");
}
