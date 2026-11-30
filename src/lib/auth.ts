import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { count, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { SESSION_COOKIE, SESSION_MAX_AGE, signSession, verifySession } from "./session";

export async function getSession() {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

/** Use em toda página/ação protegida (defesa em profundidade além do proxy). */
export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function createSessionCookie(user: { id: string; username: string }) {
  const token = await signSession({ sub: user.id, username: user.username });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

let adminEnsured = false;

/** Cria o usuário administrador na primeira execução (senha com hash bcrypt). */
export async function ensureAdminUser() {
  if (adminEnsured) return;
  const [{ value }] = await db.select({ value: count() }).from(schema.users);
  if (value === 0) {
    const username = process.env.ADMIN_USERNAME;
    const password = process.env.ADMIN_PASSWORD;
    if (!username || !password) {
      throw new Error("ADMIN_USERNAME e ADMIN_PASSWORD precisam estar configurados para criar o administrador.");
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await db.insert(schema.users).values({ username, passwordHash }).onConflictDoNothing();
  }
  adminEnsured = true;
}

export async function findUserByUsername(username: string) {
  const [user] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.username, username))
    .limit(1);
  return user ?? null;
}

// Hash "falso" usado para manter o tempo de resposta igual quando o usuário não existe.
const DUMMY_HASH = "$2b$12$Re3.66BufwmbbrmA1B/oSu.F5G9P9e1790UMCVsE27WmqGZQIG1QG";

export async function verifyCredentials(username: string, password: string) {
  const user = await findUserByUsername(username);
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  return ok && user ? user : null;
}
