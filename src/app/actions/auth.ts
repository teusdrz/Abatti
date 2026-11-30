"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, count, eq, gte, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  clearSessionCookie,
  createSessionCookie,
  ensureAdminUser,
  verifyCredentials,
} from "@/lib/auth";
import { loginSchema } from "@/lib/validators";

export type LoginState = { error?: string } | undefined;

const WINDOW_MIN = 15;
const MAX_FAILS = 8;

async function clientIp() {
  const h = await headers();
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown"
  ).slice(0, 64);
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos" };

  const ip = await clientIp();
  const since = new Date(Date.now() - WINDOW_MIN * 60_000);

  try {
    await ensureAdminUser();

    const [{ value: fails }] = await db
      .select({ value: count() })
      .from(schema.loginAttempts)
      .where(
        and(
          eq(schema.loginAttempts.ip, ip),
          eq(schema.loginAttempts.success, false),
          gte(schema.loginAttempts.createdAt, since),
        ),
      );
    if (fails >= MAX_FAILS) {
      return { error: `Muitas tentativas. Aguarde ${WINDOW_MIN} minutos e tente novamente.` };
    }

    const user = await verifyCredentials(parsed.data.username, parsed.data.password);
    await db.insert(schema.loginAttempts).values({ ip, success: !!user });

    // Limpeza ocasional de registros antigos (mantém a tabela pequena)
    if (Math.random() < 0.05) {
      await db
        .delete(schema.loginAttempts)
        .where(lt(schema.loginAttempts.createdAt, new Date(Date.now() - 7 * 86_400_000)));
    }

    if (!user) return { error: "Usuário ou senha incorretos." };
    await createSessionCookie(user);
  } catch (err) {
    console.error("[login]", err);
    return { error: "Não foi possível conectar. Tente novamente em instantes." };
  }

  redirect("/");
}

export async function logoutAction() {
  await clearSessionCookie();
  redirect("/login");
}
