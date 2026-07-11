import { headers } from "next/headers";

/**
 * Trusted client IP for rate limiting.
 *
 * We read `x-real-ip`, which Vercel sets to the real client IP and overwrites
 * on every request. We deliberately do NOT use the leftmost value of
 * `x-forwarded-for`: that entry is client-supplied and therefore spoofable, so
 * an attacker could rotate it to defeat the rate limiter. `x-real-ip` is set by
 * the platform edge and cannot be forged by the client.
 *
 * Locally there is no proxy setting the header, so this returns a constant —
 * dev doesn't need real per-IP limiting.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip")?.trim() || "local";
}
