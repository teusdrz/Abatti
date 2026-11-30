import "server-only";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

/**
 * Um único pool de conexões por processo (reaproveitado entre hot-reloads em dev).
 * Em hospedagens serverless (Vercel), use a URL "pooled" do provedor (ex.: Neon / Supabase pooler).
 */
const globalForDb = globalThis as unknown as { __abattiPool?: Pool };

function createPool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não configurada.");
  return new Pool({
    connectionString: url,
    max: Number(process.env.DB_POOL_MAX ?? 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
}

export const pool = globalForDb.__abattiPool ?? createPool();
globalForDb.__abattiPool = pool;

export const db = drizzle(pool, { schema });
export { schema };
