"use client";

import { useActionState, useState } from "react";
import { createListing, updateListing } from "@/lib/actions/listings";
import type { FormState } from "@/lib/actions/offers";

const initial: FormState = { ok: false };

type ListingValues = {
  id?: string;
  domain?: string;
  status?: string;
  pricingMode?: string;
  buyNowPrice?: number | null;
  minOffer?: number | null;
  description?: string | null;
  keywords?: string | null;
};

const inputCls =
  "w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-200";

export function ListingForm({ listing }: { listing?: ListingValues }) {
  const isEdit = Boolean(listing?.id);
  const [state, formAction, pending] = useActionState(
    isEdit ? updateListing : createListing,
    initial
  );
  const [mode, setMode] = useState(listing?.pricingMode || "make_offer");

  return (
    <form action={formAction} className="space-y-5 max-w-lg">
      {isEdit && <input type="hidden" name="id" value={listing!.id} />}

      <div>
        <label htmlFor="domain" className="block text-sm font-medium text-stone-700 mb-1">
          Domain
        </label>
        <input
          id="domain"
          name="domain"
          required
          defaultValue={listing?.domain}
          placeholder="example.com"
          className={`${inputCls} font-mono`}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="status" className="block text-sm font-medium text-stone-700 mb-1">
            Status
          </label>
          <select id="status" name="status" defaultValue={listing?.status || "active"} className={inputCls}>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="sold">Sold</option>
          </select>
        </div>
        <div>
          <label htmlFor="pricingMode" className="block text-sm font-medium text-stone-700 mb-1">
            Pricing mode
          </label>
          <select
            id="pricingMode"
            name="pricingMode"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className={inputCls}
          >
            <option value="make_offer">Make offer (no floor)</option>
            <option value="min_offer">Minimum offer</option>
            <option value="buy_now">Buy now</option>
          </select>
        </div>
      </div>

      {mode === "buy_now" && (
        <div>
          <label htmlFor="buyNowPrice" className="block text-sm font-medium text-stone-700 mb-1">
            Buy-now price (USD)
          </label>
          <input
            id="buyNowPrice"
            name="buyNowPrice"
            inputMode="decimal"
            required
            defaultValue={listing?.buyNowPrice ? listing.buyNowPrice / 100 : ""}
            className={inputCls}
          />
        </div>
      )}

      {mode === "min_offer" && (
        <div>
          <label htmlFor="minOffer" className="block text-sm font-medium text-stone-700 mb-1">
            Minimum offer (USD)
          </label>
          <input
            id="minOffer"
            name="minOffer"
            inputMode="decimal"
            required
            defaultValue={listing?.minOffer ? listing.minOffer / 100 : ""}
            className={inputCls}
          />
        </div>
      )}

      <div>
        <label htmlFor="description" className="block text-sm font-medium text-stone-700 mb-1">
          Description <span className="text-stone-400">(shown on the landing page)</span>
        </label>
        <textarea
          id="description"
          name="description"
          rows={3}
          maxLength={2000}
          defaultValue={listing?.description || ""}
          className={inputCls}
        />
      </div>

      <div>
        <label htmlFor="keywords" className="block text-sm font-medium text-stone-700 mb-1">
          Keywords <span className="text-stone-400">(comma-separated, for SEO meta)</span>
        </label>
        <input
          id="keywords"
          name="keywords"
          maxLength={500}
          defaultValue={listing?.keywords || ""}
          className={inputCls}
        />
      </div>

      {state.error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-700 disabled:opacity-50"
      >
        {pending ? "Saving…" : isEdit ? "Save changes" : "Create listing"}
      </button>
    </form>
  );
}
