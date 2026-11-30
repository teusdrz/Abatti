// Aplica as migrações do banco (seguro para rodar várias vezes: só aplica o que falta).
import "dotenv/config";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("[migrate] DATABASE_URL não configurada.");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: url, max: 1 });
try {
  await migrate(drizzle(pool), { migrationsFolder: new URL("../drizzle", import.meta.url).pathname });
  console.log("[migrate] Banco de dados atualizado.");
} catch (err) {
  console.error("[migrate] Falha:", err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
