import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite (local dev database) ships wasm that must not be bundled
  serverExternalPackages: ["@electric-sql/pglite"],

  async headers() {
    return [
      {
        // Applied to every route (parked pages, admin, offer threads).
        source: "/:path*",
        headers: [
          // Clickjacking: admin actions are one-click and destructive, so the
          // whole app refuses to be framed.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Keep magic-link tokens out of Referer headers on outbound clicks.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
