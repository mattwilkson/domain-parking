"use client";

import { useActionState, useState } from "react";
import { adminOfferAction, type FormState } from "@/lib/actions/offers";
import { formatCents } from "@/lib/money";

const initial: FormState = { ok: false };

export function AdminOfferActions({
  offerId,
  currentAmount,
  canAccept,
}: {
  offerId: string;
  currentAmount: number;
  canAccept: boolean;
}) {
  const [mode, setMode] = useState<"accept" | "counter" | "decline" | "expire">(
    canAccept ? "accept" : "counter"
  );
  const [state, formAction, pending] = useActionState(adminOfferAction, initial);

  const tabs: Array<{ key: typeof mode; label: string; show: boolean }> = [
    { key: "accept", label: `Accept ${formatCents(currentAmount)}`, show: canAccept },
    { key: "counter", label: "Counter", show: true },
    { key: "decline", label: "Decline", show: true },
    { key: "expire", label: "Expire", show: true },
  ];

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="offerId" value={offerId} />
      <input type="hidden" name="action" value={mode} />

      <div className={`grid gap-2 rounded-xl bg-stone-100 p-1 ${canAccept ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}>
        {tabs
          .filter((t) => t.show)
          .map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setMode(t.key)}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                mode === t.key ? "bg-white shadow-sm" : "text-stone-500 hover:text-stone-700"
              }`}
            >
              {t.label}
            </button>
          ))}
      </div>

      {mode === "counter" && (
        <div>
          <label htmlFor="admin-counter-amount" className="block text-sm font-medium text-stone-700 mb-1">
            Counter amount (USD)
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400">$</span>
            <input
              id="admin-counter-amount"
              name="amount"
              inputMode="decimal"
              required
              className="w-full rounded-lg border border-stone-300 pl-7 pr-3 py-2 text-sm focus:border-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-200"
            />
          </div>
          <p className="mt-1 text-xs text-stone-500">
            The buyer gets an email with a secure link back to the thread on the domain&apos;s page.
          </p>
        </div>
      )}

      {(mode === "counter" || mode === "decline") && (
        <div>
          <label htmlFor="admin-message" className="block text-sm font-medium text-stone-700 mb-1">
            Message to buyer <span className="text-stone-400">(optional)</span>
          </label>
          <textarea
            id="admin-message"
            name="message"
            rows={2}
            maxLength={2000}
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-200"
          />
        </div>
      )}

      {state.error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}

      <button
        type="submit"
        disabled={pending}
        className={`rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50 ${
          mode === "accept"
            ? "bg-emerald-700 hover:bg-emerald-800"
            : mode === "counter"
              ? "bg-stone-900 hover:bg-stone-700"
              : "bg-red-700 hover:bg-red-800"
        }`}
      >
        {pending
          ? "Working…"
          : mode === "accept"
            ? `Accept ${formatCents(currentAmount)}`
            : mode === "counter"
              ? "Send counter-offer"
              : mode === "decline"
                ? "Decline offer"
                : "Mark expired"}
      </button>
    </form>
  );
}
