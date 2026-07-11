import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // Only needed for push/studio against a real database
    url: process.env.DATABASE_URL || "postgres://localhost/unused",
  },
});
