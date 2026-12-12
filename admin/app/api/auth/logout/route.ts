import { NextResponse } from "next/server";
import { requireMutation } from "@/lib/api";
import { cookieOptions, SESSION_COOKIE } from "@/lib/auth/session";

export async function POST(request: Request) {
  const auth = await requireMutation(request);
  if (auth.response) return auth.response;
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", cookieOptions(0));
  return response;
}
