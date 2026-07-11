import { NextRequest, NextResponse } from "next/server";
import { parkedRewritePath } from "@/lib/host";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

/**
 * Two jobs, both keyed on the Host header:
 *
 * 1. Parked domains: any host other than APP_PRIMARY_HOST is rewritten to
 *    /parked/{host}{path}. This means a parked domain can NEVER reach
 *    /admin or /login — those paths just become part of the (nonexistent)
 *    parked page lookup and render the for-sale / fallback page.
 *
 * 2. Primary host: guard /admin behind the session cookie.
 */
export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const rewrite = parkedRewritePath(req.headers.get("host"), pathname);
  if (rewrite) {
    const url = req.nextUrl.clone();
    // Parked domains serve exactly two things: the landing page and offer
    // threads. Anything else (including /admin probes) goes home.
    if (pathname !== "/" && !pathname.startsWith("/offer/")) {
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
    url.pathname = rewrite;
    return NextResponse.rewrite(url);
  }

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const ok = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
    if (!ok) {
      const url = req.nextUrl.clone();
      url.pathname = "/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  // Skip static assets and Next internals; everything else needs host routing.
  matcher: ["/((?!_next/|favicon.ico|robots.txt|.*\\.(?:png|jpg|jpeg|svg|ico|webp|css|js|map)$).*)"],
};
