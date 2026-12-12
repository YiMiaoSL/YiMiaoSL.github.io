import { NextResponse } from "next/server";
import { cookieOptions, OAUTH_STATE_COOKIE, randomState } from "@/lib/auth/session";
import { env, oauthConfigured } from "@/lib/env";

export function GET() {
  if (!oauthConfigured()) {
    return NextResponse.redirect(new URL("/login?error=oauth_not_configured", env.appUrl));
  }
  const state = randomState();
  const params = new URLSearchParams({
    client_id: env.githubClientId,
    redirect_uri: `${env.appUrl}/api/auth/callback`,
    scope: "read:user repo",
    state,
    allow_signup: "false",
  });
  const response = NextResponse.redirect(`https://github.com/login/oauth/authorize?${params}`);
  response.cookies.set(OAUTH_STATE_COOKIE, state, cookieOptions(600));
  return response;
}
