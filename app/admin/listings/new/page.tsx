import { ListingForm } from "@/components/ListingForm";

export default function NewListingPage() {
  return (
    <div>
      <h1 className="text-xl font-semibold mb-6">Add domain</h1>
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <ListingForm />
      </div>
    </div>
  );
}
