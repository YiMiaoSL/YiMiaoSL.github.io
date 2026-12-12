import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSessionToken, cookieOptions, OAUTH_STATE_COOKIE, SESSION_COOKIE } from "@/lib/auth/session";
import { env, oauthConfigured } from "@/lib/env";

function loginRedirect(code: string) {
  const response = NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(code)}`, env.appUrl));
  response.cookies.set(OAUTH_STATE_COOKIE, "", cookieOptions(0));
  return response;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieStore = await cookies();
  const expectedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value;

  if (!oauthConfigured()) return loginRedirect("oauth_not_configured");
  if (!code || !state || !expectedState || state !== expectedState) return loginRedirect("invalid_state");

  try {
    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.githubClientId,
        client_secret: env.githubClientSecret,
        code,
        redirect_uri: `${env.appUrl}/api/auth/callback`,
      }),
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
    if (!tokenResponse.ok) throw new Error("token_exchange");
    const tokenData = await tokenResponse.json() as { access_token?: string; error?: string };
    if (!tokenData.access_token) throw new Error("token_exchange");

    const userResponse = await fetch("https://api.github.com/user", {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${tokenData.access_token}`,
        "User-Agent": "YiMiaoSL-Content-Admin",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
    if (!userResponse.ok) throw new Error("user_fetch");
    const user = await userResponse.json() as { login?: string; name?: string | null; avatar_url?: string };
    if (!user.login || user.login.toLowerCase() !== env.allowedLogin.toLowerCase()) {
      return loginRedirect("not_allowed");
    }

    const session = await createSessionToken({
      login: user.login,
      name: user.name || user.login,
      avatar: user.avatar_url || "",
      token: tokenData.access_token,
    });
    const response = NextResponse.redirect(new URL("/", env.appUrl));
    response.cookies.set(SESSION_COOKIE, session, cookieOptions(8 * 60 * 60));
    response.cookies.set(OAUTH_STATE_COOKIE, "", cookieOptions(0));
    return response;
  } catch {
    return loginRedirect("oauth_failed");
  }
}
