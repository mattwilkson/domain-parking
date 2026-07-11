/**
 * Apply SQL migrations to a real Postgres (Neon) database.
 * Local PGlite dev auto-migrates; this is for production:
 *
 *   DATABASE_URL=postgres://... npm run db:migrate
 */
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is required (local dev auto-migrates PGlite).");
    process.exit(1);
  }
  const db = drizzle(neon(url));
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("Migrations applied.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
