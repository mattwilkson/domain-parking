/**
 * Host-header handling. Every parked domain is served by this one app;
 * the proxy rewrites requests for non-primary hosts to /parked/{host}.
 */

/** Lowercase, strip port and a single leading "www.". */
export function normalizeHost(raw: string | null | undefined): string {
  if (!raw) return "";
  let host = raw.trim().toLowerCase();
  // strip port (IPv6 hosts come bracketed, e.g. [::1]:3000)
  const bracket = host.lastIndexOf("]");
  const colon = host.lastIndexOf(":");
  if (colon > bracket) host = host.slice(0, colon);
  if (host.startsWith("www.")) host = host.slice(4);
  // trailing dot is a valid FQDN spelling of the same host
  if (host.endsWith(".")) host = host.slice(0, -1);
  return host;
}

/** The host that serves the admin dashboard (and only that host). */
export function primaryHost(): string {
  return normalizeHost(process.env.APP_PRIMARY_HOST || "localhost");
}

export function isPrimaryHost(rawHost: string | null | undefined): boolean {
  return normalizeHost(rawHost) === primaryHost();
}

/**
 * Rewrite target for a parked-domain request, or null when the request
 * should be served as-is (primary host -> admin app).
 */
export function parkedRewritePath(
  rawHost: string | null | undefined,
  pathname: string
): string | null {
  const host = normalizeHost(rawHost);
  if (!host || host === primaryHost()) return null;
  const suffix = pathname === "/" ? "" : pathname;
  return `/parked/${encodeURIComponent(host)}${suffix}`;
}

/** Loose sanity check used on import + host lookups; not a full RFC parser. */
export function isPlausibleDomain(domain: string): boolean {
  return /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(
    domain
  );
}
