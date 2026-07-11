import { describe, it, expect, beforeEach } from "vitest";
import {
  normalizeHost,
  parkedRewritePath,
  isPrimaryHost,
  isPlausibleDomain,
} from "@/lib/host";

beforeEach(() => {
  process.env.APP_PRIMARY_HOST = "app.example.com";
});

describe("normalizeHost", () => {
  it("lowercases and strips port", () => {
    expect(normalizeHost("CoolName.COM:3000")).toBe("coolname.com");
  });

  it("strips a single leading www.", () => {
    expect(normalizeHost("www.coolname.com")).toBe("coolname.com");
    expect(normalizeHost("www.www.coolname.com")).toBe("www.coolname.com");
  });

  it("strips trailing dot (FQDN spelling)", () => {
    expect(normalizeHost("coolname.com.")).toBe("coolname.com");
  });

  it("handles bracketed IPv6 with port", () => {
    expect(normalizeHost("[::1]:3000")).toBe("[::1]");
  });

  it("handles null/empty", () => {
    expect(normalizeHost(null)).toBe("");
    expect(normalizeHost(undefined)).toBe("");
    expect(normalizeHost("  ")).toBe("");
  });
});

describe("isPrimaryHost", () => {
  it("matches the primary host regardless of case/port/www", () => {
    expect(isPrimaryHost("app.example.com")).toBe(true);
    expect(isPrimaryHost("APP.example.com:443")).toBe(true);
    expect(isPrimaryHost("www.app.example.com")).toBe(true);
  });

  it("rejects other hosts", () => {
    expect(isPrimaryHost("coolname.com")).toBe(false);
    expect(isPrimaryHost("evil-app.example.com")).toBe(false);
  });
});

describe("parkedRewritePath", () => {
  it("returns null for the primary host (admin app served as-is)", () => {
    expect(parkedRewritePath("app.example.com", "/admin")).toBeNull();
    expect(parkedRewritePath("app.example.com:443", "/")).toBeNull();
  });

  it("rewrites parked domains to /parked/{host}", () => {
    expect(parkedRewritePath("coolname.com", "/")).toBe("/parked/coolname.com");
    expect(parkedRewritePath("www.CoolName.com:8080", "/")).toBe(
      "/parked/coolname.com"
    );
  });

  it("preserves subpaths (magic links)", () => {
    expect(parkedRewritePath("coolname.com", "/offer/abc123")).toBe(
      "/parked/coolname.com/offer/abc123"
    );
  });

  it("a parked domain can never reach admin paths directly", () => {
    expect(parkedRewritePath("coolname.com", "/admin")).toBe(
      "/parked/coolname.com/admin"
    );
    expect(parkedRewritePath("coolname.com", "/login")).toBe(
      "/parked/coolname.com/login"
    );
  });

  it("returns null for a missing host header", () => {
    // No host: treat as primary (Next itself rejects truly hostless requests)
    expect(parkedRewritePath(null, "/")).toBeNull();
  });
});

describe("isPlausibleDomain", () => {
  it("accepts normal domains", () => {
    expect(isPlausibleDomain("coolname.com")).toBe(true);
    expect(isPlausibleDomain("sub.coolname.co.uk")).toBe(true);
    expect(isPlausibleDomain("my-brand.io")).toBe(true);
  });

  it("rejects garbage", () => {
    expect(isPlausibleDomain("localhost")).toBe(false);
    expect(isPlausibleDomain("not a domain")).toBe(false);
    expect(isPlausibleDomain("http://x.com")).toBe(false);
    expect(isPlausibleDomain("-bad.com")).toBe(false);
    expect(isPlausibleDomain("")).toBe(false);
  });
});
