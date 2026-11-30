import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "abatti_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 dias

function secretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET ausente ou curta (mínimo 32 caracteres).");
    }
    return new TextEncoder().encode("dev-only-insecure-secret-change-me-0000000000");
  }
  return new TextEncoder().encode(secret);
}

export type SessionPayload = { sub: string; username: string };

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ username: payload.username })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secretKey());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.username !== "string") return null;
    return { sub: payload.sub, username: payload.username };
  } catch {
    return null;
  }
}
