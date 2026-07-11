"use client";

import { useActionState, useState } from "react";
import { buyerRespond, type FormState } from "@/lib/actions/offers";
import { formatCents } from "@/lib/money";

const initial: FormState = { ok: false };

export function BuyerRespondForm({
  token,
  counterAmount,
}: {
  token: string;
  counterAmount: number;
}) {
  const [mode, setMode] = useState<"accept" | "counter" | "decline">("accept");
  const [state, formAction, pending] = useActionState(buyerRespond, initial);

  if (state.ok) {
    return (
      <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
        Response sent — refresh the page to see the updated thread.
      </p>
    );
  }

  const btn = (m: typeof mode, label: string) => (
    <button
      type="button"
      onClick={() => setMode(m)}
      className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
        mode === m ? "bg-white shadow-sm" : "text-stone-500 hover:text-stone-700"
      }`}
    >
      {label}
    </button>
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="action" value={mode} />
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="grid grid-cols-3 gap-2 rounded-xl bg-stone-100 p-1">
        {btn("accept", `Accept ${formatCents(counterAmount)}`)}
        {btn("counter", "Counter")}
        {btn("decline", "Decline")}
      </div>

      {mode === "counter" && (
        <div>
          <label htmlFor="buyer-counter-amount" className="block text-sm font-medium text-stone-700 mb-1">
            Your counter (USD)
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400">
              $
            </span>
            <input
              id="buyer-counter-amount"
              name="amount"
              inputMode="decimal"
              required
              className="w-full rounded-lg border border-stone-300 pl-7 pr-3 py-2 text-sm focus:border-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-200"
            />
          </div>
        </div>
      )}

      <div>
        <label htmlFor="buyer-message" className="block text-sm font-medium text-stone-700 mb-1">
          Message <span className="text-stone-400">(optional)</span>
        </label>
        <textarea
          id="buyer-message"
          name="message"
          rows={2}
          maxLength={2000}
          className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-200"
        />
      </div>

      {state.error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-stone-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-stone-700 disabled:opacity-50"
      >
        {pending
          ? "Sending…"
          : mode === "accept"
            ? `Accept ${formatCents(counterAmount)}`
            : mode === "counter"
              ? "Send counter-offer"
              : "Decline offer"}
      </button>
    </form>
  );
}
