import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { ListingForm } from "@/components/ListingForm";
import { parkedPageUrl } from "@/lib/urls";

export const dynamic = "force-dynamic";

export default async function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = await getDb();
  const listing = await db.query.listings.findFirst({
    where: eq(schema.listings.id, id),
  });
  if (!listing) notFound();

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-semibold font-mono">{listing.domain}</h1>
        <a
          href={parkedPageUrl(listing.domain)}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-stone-400 hover:text-stone-700"
        >
          View live page →
        </a>
      </div>
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <ListingForm listing={listing} />
      </div>
    </div>
  );
}
