import { NextResponse } from "next/server";
import { jsonError, requireMutation, requireSession } from "@/lib/api";
import { GitHubClient } from "@/lib/github/client";
import { readSettings, settingsSchema, writeSettings } from "@/lib/content/settings";

const SITE_CONFIG = "site/_config.yml";
const THEME_CONFIG = "site/_config.anzhiyu.yml";

export async function GET() {
  const auth = await requireSession();
  if (auth.response) return auth.response;
  try {
    const client = new GitHubClient(auth.session.token);
    const [site, theme] = await Promise.all([client.getFile(SITE_CONFIG), client.getFile(THEME_CONFIG)]);
    return NextResponse.json({
      settings: readSettings(site?.content ?? "", theme?.content ?? ""),
      shas: { site: site?.sha ?? null, theme: theme?.sha ?? null },
    });
  } catch (error) {
    return jsonError(error, "站点设置加载失败。");
  }
}

export async function PUT(request: Request) {
  const auth = await requireMutation(request);
  if (auth.response) return auth.response;
  try {
    const body = await request.json() as { settings?: unknown; shas?: { site?: string | null; theme?: string | null } };
    const settings = settingsSchema.parse(body.settings);
    const client = new GitHubClient(auth.session.token);
    const [site, theme] = await Promise.all([client.getFile(SITE_CONFIG), client.getFile(THEME_CONFIG)]);
    if ((site && site.sha !== body.shas?.site) || (theme && theme.sha !== body.shas?.theme)) {
      return NextResponse.json({ error: "配置已在其他地方更新，请刷新后再保存。" }, { status: 409 });
    }
    const output = writeSettings(site?.content ?? "", theme?.content ?? "", settings);
    const savedSite = await client.putFile(SITE_CONFIG, output.siteSource, "config: update site settings", site?.sha);
    try {
      const savedTheme = await client.putFile(THEME_CONFIG, output.themeSource, "config: update theme settings", theme?.sha);
      return NextResponse.json({ settings, shas: { site: savedSite.sha, theme: savedTheme.sha } });
    } catch (error) {
      throw Object.assign(new Error(`站点资料已保存，但主题设置保存失败：${error instanceof Error ? error.message : "版本冲突"}`), { status: 409 });
    }
  } catch (error) {
    return jsonError(error, "设置保存失败。");
  }
}
