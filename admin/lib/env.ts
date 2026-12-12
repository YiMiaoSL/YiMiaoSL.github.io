export const env = {
  authSecret: process.env.AUTH_SECRET ?? "",
  appUrl: (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  githubClientId: process.env.GITHUB_CLIENT_ID ?? "",
  githubClientSecret: process.env.GITHUB_CLIENT_SECRET ?? "",
  allowedLogin: process.env.GITHUB_ALLOWED_LOGIN ?? "YiMiaoSL",
  owner: process.env.GITHUB_OWNER ?? "YiMiaoSL",
  repo: process.env.GITHUB_REPO ?? "YiMiaoSL.github.io",
  branch: process.env.GITHUB_BRANCH ?? "main",
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://yimiaosl.github.io").replace(/\/$/, ""),
};

export function oauthConfigured() {
  return Boolean(env.authSecret && env.githubClientId && env.githubClientSecret);
}
