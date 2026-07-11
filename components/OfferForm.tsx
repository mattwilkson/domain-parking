"use client";

import { useActionState, useState } from "react";
import { submitOffer, type FormState } from "@/lib/actions/offers";
import { formatCents } from "@/lib/money";

const initial: FormState = { ok: false };

export function OfferForm({
  domain,
  buyNowPrice,
  minOffer,
}: {
  domain: string;
  buyNowPrice: number | null;
  minOffer: number | null;
}) {
  const [tab, setTab] = useState<"buy_now" | "offer">(
    buyNowPrice ? "buy_now" : "offer"
  );
  const [state, formAction, pending] = useActionState(submitOffer, initial);

  if (state.ok) {
    return (
      <div className="text-center py-6">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
          <svg className="h-6 w-6 text-emerald-700" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
            <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clipRule="evenodd" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold">
          {tab === "buy_now" ? "Purchase request received" : "Offer submitted"}
        </h2>
        <p className="mt-2 text-sm text-stone-600 leading-relaxed">
          {tab === "buy_now"
            ? "We've emailed you the next steps. The purchase completes securely through Escrow.com — you'll receive payment instructions shortly."
            : "You'll receive a confirmation email, and the owner will respond to your offer by email."}
        </p>
      </div>
    );
  }

  return (
    <div>
      {buyNowPrice && (
        <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl bg-stone-100 p-1">
          <button
            type="button"
            onClick={() => setTab("buy_now")}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
              tab === "buy_now" ? "bg-white shadow-sm" : "text-stone-500 hover:text-stone-700"
            }`}
          >
            Buy now
          </button>
          <button
            type="button"
            onClick={() => setTab("offer")}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
              tab === "offer" ? "bg-white shadow-sm" : "text-stone-500 hover:text-stone-700"
            }`}
          >
            Make an offer
          </button>
        </div>
      )}

      <form action={formAction} className="space-y-4">
        <input type="hidden" name="domain" value={domain} />
        <input
          type="hidden"
          name="intent"
          value={tab === "buy_now" ? "buy_now" : "offer"}
        />
        {/* Honeypot — hidden from real users */}
        <div className="absolute -left-[9999px]" aria-hidden="true">
          <label>
            Website
            <input type="text" name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-stone-700 mb-1">
              Your name
            </label>
            <input
              id="name"
              name="name"
              required
              maxLength={120}
              defaultValue={state.values?.name}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-200"
            />
          </div>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-stone-700 mb-1">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              maxLength={254}
              defaultValue={state.values?.email}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-200"
            />
          </div>
        </div>

        {tab === "offer" && (
          <div>
            <label htmlFor="amount" className="block text-sm font-medium text-stone-700 mb-1">
              Offer amount (USD)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400">
                $
              </span>
              <input
                id="amount"
                name="amount"
                inputMode="decimal"
                required
                defaultValue={state.values?.amount}
                placeholder={minOffer ? `${minOffer / 100} or more` : "Your best offer"}
                className="w-full rounded-lg border border-stone-300 pl-7 pr-3 py-2 text-sm focus:border-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-200"
              />
            </div>
            {minOffer && (
              <p className="mt-1 text-xs text-stone-500">
                Minimum offer: {formatCents(minOffer)}
              </p>
            )}
          </div>
        )}

        <div>
          <label htmlFor="message" className="block text-sm font-medium text-stone-700 mb-1">
            Message <span className="text-stone-400">(optional)</span>
          </label>
          <textarea
            id="message"
            name="message"
            rows={3}
            maxLength={2000}
            defaultValue={state.values?.message}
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
            ? "Submitting…"
            : tab === "buy_now" && buyNowPrice
              ? `Buy now for ${formatCents(buyNowPrice)}`
              : "Submit offer"}
        </button>

        {tab === "buy_now" && (
          <p className="text-xs leading-relaxed text-stone-500">
            No payment is taken on this site. Your purchase completes securely
            through <span className="font-medium">Escrow.com</span>: the seller
            starts an escrow transaction, you pay Escrow.com directly, and the
            domain transfers to you before funds are released.
          </p>
        )}
      </form>
    </div>
  );
}
