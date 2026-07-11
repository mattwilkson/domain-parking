import { describe, it, expect, beforeEach } from "vitest";
import { hashPassword, checkCredentials } from "@/lib/credentials";

describe("password hashing", () => {
  beforeEach(() => {
    process.env.ADMIN_EMAIL = "admin@example.com";
    process.env.ADMIN_PASSWORD_HASH = hashPassword("s3cret-pw");
  });

  it("accepts correct credentials", () => {
    expect(checkCredentials("admin@example.com", "s3cret-pw")).toBe(true);
  });

  it("treats the email case-insensitively but not the password", () => {
    expect(checkCredentials("ADMIN@example.com", "s3cret-pw")).toBe(true);
    expect(checkCredentials("admin@example.com", "S3CRET-PW")).toBe(false);
  });

  it("rejects a wrong password", () => {
    expect(checkCredentials("admin@example.com", "wrong")).toBe(false);
  });

  it("rejects a wrong email", () => {
    expect(checkCredentials("nobody@example.com", "s3cret-pw")).toBe(false);
  });

  it("rejects everything when the hash env var is missing", () => {
    delete process.env.ADMIN_PASSWORD_HASH;
    expect(checkCredentials("admin@example.com", "s3cret-pw")).toBe(false);
  });

  it("rejects a malformed hash without throwing", () => {
    process.env.ADMIN_PASSWORD_HASH = "not-a-valid-hash";
    expect(checkCredentials("admin@example.com", "s3cret-pw")).toBe(false);
  });

  it("uses a random salt (same password → different hash)", () => {
    expect(hashPassword("x")).not.toBe(hashPassword("x"));
  });
});
