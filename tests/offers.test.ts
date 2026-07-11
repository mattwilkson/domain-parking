import { describe, it, expect } from "vitest";
import {
  transition,
  isTerminal,
  isThreadExpired,
  newThreadExpiry,
  OfferTransitionError,
  type OfferStatus,
  type Actor,
  type OfferAction,
} from "@/lib/offers";

const t = (
  status: OfferStatus,
  actor: Actor,
  action: OfferAction,
  lastActor: Actor
) => transition({ status, actor, action, lastActor });

describe("owner actions", () => {
  it("accepts a new offer", () => {
    expect(t("new", "owner", "accept", "buyer")).toBe("accepted");
  });

  it("declines a new offer", () => {
    expect(t("new", "owner", "decline", "buyer")).toBe("declined");
  });

  it("counters a new offer", () => {
    expect(t("new", "owner", "counter", "buyer")).toBe("countered");
  });

  it("expires a stale offer", () => {
    expect(t("new", "owner", "expire", "buyer")).toBe("expired");
    expect(t("countered", "owner", "expire", "owner")).toBe("expired");
  });

  it("accepts a buyer's counter", () => {
    expect(t("countered", "owner", "accept", "buyer")).toBe("accepted");
  });

  it("cannot accept its own outstanding counter", () => {
    expect(() => t("countered", "owner", "accept", "owner")).toThrow(
      OfferTransitionError
    );
  });

  it("can re-counter its own counter (revise the number)", () => {
    expect(t("countered", "owner", "counter", "owner")).toBe("countered");
  });
});

describe("buyer actions", () => {
  it("accepts the owner's counter", () => {
    expect(t("countered", "buyer", "accept", "owner")).toBe("accepted");
  });

  it("counters the owner's counter", () => {
    expect(t("countered", "buyer", "counter", "owner")).toBe("countered");
  });

  it("declines the owner's counter (walks away)", () => {
    expect(t("countered", "buyer", "decline", "owner")).toBe("declined");
  });

  it("cannot act while the ball is in the owner's court", () => {
    expect(() => t("new", "buyer", "accept", "buyer")).toThrow(
      OfferTransitionError
    );
    expect(() => t("countered", "buyer", "accept", "buyer")).toThrow(
      OfferTransitionError
    );
  });

  it("cannot expire an offer", () => {
    expect(() => t("countered", "buyer", "expire", "owner")).toThrow(
      OfferTransitionError
    );
  });
});

describe("terminal states", () => {
  const terminals: OfferStatus[] = ["accepted", "declined", "expired"];

  it("isTerminal identifies them", () => {
    for (const s of terminals) expect(isTerminal(s)).toBe(true);
    expect(isTerminal("new")).toBe(false);
    expect(isTerminal("countered")).toBe(false);
  });

  it("no actor can transition out of a terminal state", () => {
    const actions: OfferAction[] = ["accept", "decline", "counter", "expire"];
    for (const status of terminals) {
      for (const action of actions) {
        expect(() => t(status, "owner", action, "buyer")).toThrow(
          OfferTransitionError
        );
        expect(() => t(status, "buyer", action, "owner")).toThrow(
          OfferTransitionError
        );
      }
    }
  });
});

describe("thread token expiry", () => {
  it("a fresh expiry is in the future and not expired", () => {
    const exp = newThreadExpiry();
    expect(exp.getTime()).toBeGreaterThan(Date.now());
    expect(isThreadExpired(exp)).toBe(false);
  });

  it("a past timestamp is expired", () => {
    expect(isThreadExpired(new Date(Date.now() - 1000))).toBe(true);
  });

  it("null/undefined (legacy rows) fail closed as expired", () => {
    expect(isThreadExpired(null)).toBe(true);
    expect(isThreadExpired(undefined)).toBe(true);
  });
});
