/**
 * Offer negotiation state machine.
 *
 * A row in `offers` is a thread. Transitions:
 *
 *   new       --owner accept-->   accepted
 *   new       --owner decline-->  declined
 *   new       --owner counter-->  countered
 *   new       --owner expire-->   expired
 *   countered --owner accept-->   accepted   (only if buyer moved last)
 *   countered --owner counter/decline/expire--> ...
 *   countered --buyer accept-->   accepted   (only if owner moved last)
 *   countered --buyer counter-->  countered
 *   countered --buyer decline-->  declined   (buyer walks away)
 *
 * accepted / declined / expired are terminal.
 */

export type OfferStatus = "new" | "countered" | "accepted" | "declined" | "expired";
export type Actor = "buyer" | "owner";
export type OfferAction = "accept" | "decline" | "counter" | "expire";

export const TERMINAL_STATUSES: readonly OfferStatus[] = [
  "accepted",
  "declined",
  "expired",
];

/**
 * Magic-link tokens are bearer credentials, so they expire. The window is
 * refreshed on every new message (see the offer actions), so a live
 * negotiation never breaks; a leaked/forgotten link goes stale 30 days after
 * the last activity.
 */
export const THREAD_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function newThreadExpiry(): Date {
  return new Date(Date.now() + THREAD_TOKEN_TTL_MS);
}

/** Null (legacy rows) is treated as expired — fail closed. */
export function isThreadExpired(expiresAt: Date | null | undefined): boolean {
  return !expiresAt || expiresAt.getTime() < Date.now();
}

export class OfferTransitionError extends Error {}

export function isTerminal(status: OfferStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

export interface TransitionInput {
  status: OfferStatus;
  actor: Actor;
  action: OfferAction;
  /** Who made the most recent move on the thread. */
  lastActor: Actor;
}

/** Returns the next status, or throws OfferTransitionError. */
export function transition(input: TransitionInput): OfferStatus {
  const { status, actor, action, lastActor } = input;

  if (isTerminal(status)) {
    throw new OfferTransitionError(
      `Offer is already ${status}; no further actions allowed`
    );
  }

  if (actor === "owner") {
    switch (action) {
      case "accept":
        if (lastActor !== "buyer") {
          throw new OfferTransitionError(
            "Nothing to accept: the last move on this thread is your own counter"
          );
        }
        return "accepted";
      case "decline":
        return "declined";
      case "expire":
        return "expired";
      case "counter":
        return "countered";
    }
  }

  // Buyer actions beyond the initial submission are only valid on a
  // countered thread where the owner moved last.
  if (status !== "countered" || lastActor !== "owner") {
    throw new OfferTransitionError(
      "No counter-offer is awaiting your response"
    );
  }
  switch (action) {
    case "accept":
      return "accepted";
    case "counter":
      return "countered";
    case "decline":
      return "declined";
    case "expire":
      throw new OfferTransitionError("Buyers cannot expire an offer");
  }
}
