"use client";

import { useActionState } from "react";
import Link from "next/link";
import { bulkImport } from "@/lib/actions/listings";

const initial = { ok: false as boolean, error: undefined as string | undefined, imported: undefined as number | undefined, skipped: undefined as string[] | undefined };

export function ImportForm() {
  const [state, formAction, pending] = useActionState(bulkImport, initial);

  return (
    <form action={formAction} className="space-y-4 max-w-lg">
      <textarea
        name="list"
        rows={10}
        required
        placeholder={"coolstartup.com, 4500\nmountainguides.co, min, 800\nanotherdomain.io"}
        className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm focus:border-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-200"
      />

      {state.error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}

      {state.ok && (
        <div className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <p className="font-medium">
            Imported {state.imported} domain{state.imported === 1 ? "" : "s"}.{" "}
            <Link href="/admin" className="underline">View listings</Link>
          </p>
          {state.skipped && state.skipped.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-emerald-700">
              {state.skipped.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-700 disabled:opacity-50"
      >
        {pending ? "Importing…" : "Import domains"}
      </button>
    </form>
  );
}
