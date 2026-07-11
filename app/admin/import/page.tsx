import { ImportForm } from "@/components/ImportForm";

export default function ImportPage() {
  return (
    <div>
      <h1 className="text-xl font-semibold mb-2">Bulk import domains</h1>
      <p className="text-sm text-stone-500 mb-6 max-w-lg">
        One domain per line. Optionally add a buy-now price
        (<code className="font-mono">example.com, 2500</code>) or a minimum
        offer (<code className="font-mono">example.com, min, 500</code>).
        Plain lines import as “make offer”. CSV headers are skipped.
      </p>
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <ImportForm />
      </div>
    </div>
  );
}
