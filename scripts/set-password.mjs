// Troca a senha (ou o usuário) de acesso.
// Uso:  npm run senha -- NovaSenha            (mantém o usuário atual)
//       npm run senha -- NovaSenha NovoUsuario
import "dotenv/config";
import pg from "pg";
import bcrypt from "bcryptjs";

const [password, username] = process.argv.slice(2);
if (!password || password.length < 6) {
  console.error("Informe a nova senha (mínimo 6 caracteres):  npm run senha -- NovaSenha");
  process.exit(1);
}
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
try {
  const hash = await bcrypt.hash(password, 12);
  const { rows } = await pool.query("SELECT id, username FROM users ORDER BY created_at LIMIT 1");
  if (rows.length === 0) {
    await pool.query("INSERT INTO users (username, password_hash) VALUES ($1, $2)", [username || "AbattiMari", hash]);
  } else {
    await pool.query("UPDATE users SET password_hash = $1, username = COALESCE($2, username) WHERE id = $3", [hash, username || null, rows[0].id]);
  }
  console.log("Senha atualizada com sucesso.");
} finally {
  await pool.end();
}
