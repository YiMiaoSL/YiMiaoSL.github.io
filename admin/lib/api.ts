import { NextResponse } from "next/server";
import { getSession, type Session } from "@/lib/auth/session";
import { isSameOrigin, sameOriginError } from "@/lib/security";

export function jsonError(error: unknown, fallback = "操作失败，请稍后重试。") {
  const message = error instanceof Error ? error.message : fallback;
  const status = typeof error === "object" && error !== null && "status" in error
    ? Number((error as { status: unknown }).status) || 500
    : 500;
  return NextResponse.json({ error: message }, { status });
}

export async function requireSession(): Promise<{ session: Session; response?: never } | { session?: never; response: NextResponse }> {
  const session = await getSession();
  return session
    ? { session }
    : { response: NextResponse.json({ error: "登录已过期，请重新登录。" }, { status: 401 }) };
}

export async function requireMutation(request: Request) {
  if (!isSameOrigin(request)) return { response: sameOriginError() };
  return requireSession();
}
