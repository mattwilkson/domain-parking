import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "./schema";

export type Db = ReturnType<typeof buildNeonDb>;

function buildNeonDb(url: string) {
  return drizzleNeon(neon(url), { schema });
}

const globalForDb = globalThis as unknown as {
  __db?: Db;
  __dbPromise?: Promise<Db>;
};

/**
 * DATABASE_URL set  -> Neon over HTTP (production / real Postgres).
 * DATABASE_URL unset -> embedded PGlite persisted to .data/pglite, with
 * migrations applied automatically (local dev + demo, no server needed).
 */
export async function getDb(): Promise<Db> {
  if (globalForDb.__db) return globalForDb.__db;
  if (!globalForDb.__dbPromise) {
    globalForDb.__dbPromise = (async () => {
      const url = process.env.DATABASE_URL;
      if (url) {
        globalForDb.__db = buildNeonDb(url);
      } else {
        const { PGlite } = await import("@electric-sql/pglite");
        const { drizzle: drizzlePglite } = await import("drizzle-orm/pglite");
        const { migrate } = await import("drizzle-orm/pglite/migrator");
        const path = await import("path");
        const fs = await import("fs");
        const dataDir = path.join(process.cwd(), ".data", "pglite");
        fs.mkdirSync(dataDir, { recursive: true });
        const client = new PGlite(dataDir);
        const db = drizzlePglite(client, { schema });
        await migrate(db, {
          migrationsFolder: path.join(process.cwd(), "drizzle"),
        });
        // Same drizzle query API; the driver difference is invisible to callers.
        globalForDb.__db = db as unknown as Db;
      }
      return globalForDb.__db;
    })();
  }
  return globalForDb.__dbPromise;
}

export { schema };
