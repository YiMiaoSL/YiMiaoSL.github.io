import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { EncryptJWT, jwtDecrypt } from "jose";
import { env } from "@/lib/env";

export const SESSION_COOKIE = "yimiao_admin_session";
export const OAUTH_STATE_COOKIE = "yimiao_oauth_state";

export type Session = {
  login: string;
  name: string;
  avatar: string;
  token: string;
};

function encryptionKey() {
  if (!env.authSecret) throw new Error("服务端尚未配置 AUTH_SECRET。");
  return createHash("sha256").update(env.authSecret).digest();
}

export function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export function randomState() {
  return randomBytes(32).toString("base64url");
}

export async function createSessionToken(session: Session) {
  return new EncryptJWT({
    login: session.login,
    name: session.name,
    avatar: session.avatar,
    token: session.token,
  })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setSubject(session.login)
    .setIssuedAt()
    .setExpirationTime("8h")
    .encrypt(encryptionKey());
}

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  const value = store.get(SESSION_COOKIE)?.value;
  if (!value || !env.authSecret) return null;
  try {
    const { payload } = await jwtDecrypt(value, encryptionKey(), {
      keyManagementAlgorithms: ["dir"],
      contentEncryptionAlgorithms: ["A256GCM"],
    });
    if (
      typeof payload.login !== "string" ||
      typeof payload.token !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.avatar !== "string"
    ) return null;
    return {
      login: payload.login,
      token: payload.token,
      name: payload.name,
      avatar: payload.avatar,
    };
  } catch {
    return null;
  }
}
