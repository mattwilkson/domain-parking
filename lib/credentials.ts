import { scryptSync, timingSafeEqual, randomBytes } from "crypto";

/**
 * Admin password hashing. Node-only (uses scrypt), so this lives in its own
 * module that the Edge middleware never imports — keep it out of lib/auth.ts.
 *
 * ADMIN_PASSWORD_HASH is stored as "<saltHex>:<hashHex>". Generate one with:
 *   npm run hash-password -- 'your-password'
 */
const KEYLEN = 32;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, KEYLEN);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  let salt: Buffer;
  let expected: Buffer;
  try {
    salt = Buffer.from(saltHex, "hex");
    expected = Buffer.from(hashHex, "hex");
  } catch {
    return false;
  }
  if (expected.length === 0) return false;
  const actual = scryptSync(password, salt, expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Constant-time string compare that doesn't leak length via early return. */
function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) {
    timingSafeEqual(ab, ab); // keep timing flat on length mismatch
    return false;
  }
  return timingSafeEqual(ab, bb);
}

export function checkCredentials(email: string, password: string): boolean {
  const adminEmail = process.env.ADMIN_EMAIL;
  const stored = process.env.ADMIN_PASSWORD_HASH;
  if (!adminEmail || !stored) return false;
  // Compute both before combining so a wrong email and a wrong password take
  // the same path (no short-circuit timing signal).
  const emailOk = safeEqual(email.trim().toLowerCase(), adminEmail.toLowerCase());
  const passOk = verifyPassword(password, stored);
  return emailOk && passOk;
}
