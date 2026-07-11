import { describe, it, expect } from "vitest";
import { formatCents, parseDollarsToCents } from "@/lib/money";

describe("parseDollarsToCents", () => {
  it("parses plain and formatted amounts", () => {
    expect(parseDollarsToCents("4500")).toBe(450_000);
    expect(parseDollarsToCents("$4,500")).toBe(450_000);
    expect(parseDollarsToCents("1200.50")).toBe(120_050);
    expect(parseDollarsToCents(" 99 ")).toBe(9_900);
  });

  it("rejects invalid input", () => {
    expect(parseDollarsToCents("")).toBeNull();
    expect(parseDollarsToCents("abc")).toBeNull();
    expect(parseDollarsToCents("-50")).toBeNull();
    expect(parseDollarsToCents("0")).toBeNull();
    expect(parseDollarsToCents("1.234")).toBeNull();
    expect(parseDollarsToCents("1e10")).toBeNull();
  });
});

describe("formatCents", () => {
  it("drops cents for whole dollars", () => {
    expect(formatCents(450_000)).toBe("$4,500");
  });
  it("keeps cents otherwise", () => {
    expect(formatCents(120_050)).toBe("$1,200.50");
  });
});
