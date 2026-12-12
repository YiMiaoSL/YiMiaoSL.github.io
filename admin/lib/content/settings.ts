import YAML from "yaml";
import { z } from "zod";

const text = z.string().trim().max(1000);
const link = z.string().trim().max(2000);

export const settingsSchema = z.object({
  site: z.object({ title: text, subtitle: text, description: z.string().max(5000), author: text, timezone: z.string().trim().max(80) }),
  appearance: z.object({
    avatar: link,
    favicon: link,
    menu: z.array(z.object({ name: z.string().trim().min(1).max(100), url: link, icon: z.string().trim().max(200) })).max(100),
    social: z.array(z.object({ icon: z.string().trim().min(1).max(200), url: z.string().trim().max(2000) })).max(100),
    homeTop: z.object({ enable: z.boolean(), title: text, subTitle: text }),
  }),
  comments: z.object({
    use: z.array(z.literal("Giscus")).max(1),
    giscus: z.object({ repo: text, repo_id: text, category_id: text, option: z.string().max(10_000) }),
  }),
});

export type Settings = z.infer<typeof settingsSchema>;

export const emptySettings: Settings = {
  site: { title: "", subtitle: "", description: "", author: "", timezone: "Asia/Shanghai" },
  appearance: { avatar: "", favicon: "", menu: [], social: [], homeTop: { enable: true, title: "", subTitle: "" } },
  comments: { use: [], giscus: { repo: "", repo_id: "", category_id: "", option: "" } },
};

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function str(value: unknown) { return typeof value === "string" || typeof value === "number" ? String(value) : ""; }
function parseMenu(value: unknown): Settings["appearance"]["menu"] {
  return Object.entries(object(value)).slice(0, 100).map(([name, raw]) => {
    const [url, ...iconParts] = str(raw).split("||");
    return { name, url: url.trim(), icon: iconParts.join("||").trim() };
  });
}
function parseSocial(value: unknown): Settings["appearance"]["social"] {
  return Object.entries(object(value)).slice(0, 100).map(([icon, url]) => ({ icon, url: str(url) }));
}
function optionString(value: unknown) {
  if (typeof value === "string") return value;
  if (value === undefined || value === null) return "";
  return YAML.stringify(value).trim();
}

export function readSettings(siteSource: string, themeSource: string): Settings {
  const site = object(YAML.parse(siteSource || "{}"));
  const theme = object(YAML.parse(themeSource || "{}"));
  const avatar = object(theme.avatar);
  const homeTop = object(theme.home_top);
  const comments = object(theme.comments);
  const giscus = object(theme.giscus);
  const rawUse = comments.use;
  return {
    site: {
      title: str(site.title), subtitle: str(site.subtitle), description: str(site.description),
      author: str(site.author), timezone: str(site.timezone) || "Asia/Shanghai",
    },
    appearance: {
      avatar: str(avatar.img), favicon: str(theme.favicon), menu: parseMenu(theme.menu), social: parseSocial(theme.social),
      homeTop: { enable: homeTop.enable !== false, title: str(homeTop.title), subTitle: str(homeTop.subTitle) },
    },
    comments: {
      use: rawUse === "Giscus" || (Array.isArray(rawUse) && rawUse.includes("Giscus")) ? ["Giscus"] : [],
      giscus: { repo: str(giscus.repo), repo_id: str(giscus.repo_id), category_id: str(giscus.category_id), option: optionString(giscus.option) },
    },
  };
}

export function writeSettings(siteSource: string, themeSource: string, value: Settings) {
  const settings = settingsSchema.parse(value);
  const site = YAML.parseDocument(siteSource || "{}");
  const theme = YAML.parseDocument(themeSource || "{}");
  for (const key of ["title", "subtitle", "description", "author", "timezone"] as const) site.set(key, settings.site[key]);
  theme.setIn(["avatar", "img"], settings.appearance.avatar);
  theme.set("favicon", settings.appearance.favicon);
  const menu: Record<string, string> = {};
  for (const item of settings.appearance.menu) menu[item.name] = `${item.url}${item.icon ? ` || ${item.icon}` : ""}`;
  theme.set("menu", menu);
  const social: Record<string, string> = {};
  for (const item of settings.appearance.social) social[item.icon] = item.url;
  theme.set("social", social);
  theme.setIn(["home_top", "enable"], settings.appearance.homeTop.enable);
  theme.setIn(["home_top", "title"], settings.appearance.homeTop.title);
  theme.setIn(["home_top", "subTitle"], settings.appearance.homeTop.subTitle);
  theme.setIn(["comments", "use"], settings.comments.use);
  for (const key of ["repo", "repo_id", "category_id"] as const) theme.setIn(["giscus", key], settings.comments.giscus[key]);
  const optionText = settings.comments.giscus.option.trim();
  const option = optionText ? YAML.parse(optionText) : "";
  if (optionText && (!option || typeof option !== "object" || Array.isArray(option))) {
    throw new Error("Giscus option 必须是 YAML 键值对象");
  }
  theme.setIn(["giscus", "option"], option);
  return { siteSource: site.toString(), themeSource: theme.toString() };
}
