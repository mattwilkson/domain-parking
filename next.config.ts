import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite (local dev database) ships wasm that must not be bundled
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default nextConfig;
