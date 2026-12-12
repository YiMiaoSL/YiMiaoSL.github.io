import YAML from "yaml";
import { z } from "zod";

const text = z.string().trim().max(1000);
const link = z.string().trim().max(2000);
const label = z.string().min(1).max(100);

const menuValue = z.union([link, z.record(label, link)]);

export const settingsSchema = z.object({
  site: z.object({ title: text, subtitle: text, description: z.string().max(5000), author: text, timezone: z.string().trim().max(80) }),
  appearance: z.object({
    avatar: link,
    favicon: link,
    menu: z.record(label, menuValue).refine((value) => Object.keys(value).length <= 100, { message: "导航最多 100 项" }),
    social: z.array(z.object({ icon: z.string().trim().min(1).max(200), url: z.string().trim().max(2000) })).max(100),
    homeTop: z.object({ enable: z.boolean(), title: text, subTitle: text }),
  }),
  comments: z.object({
    use: z.array(z.literal("Giscus")).max(1),
    giscus: z.object({ repo: text, repo_id: text, category_id: text, option: z.string().max(10_000) }),
  }),
});

export type Settings = z.infer<typeof settingsSchema>;
export type Menu = Settings["appearance"]["menu"];

export const emptySettings: Settings = {
  site: { title: "", subtitle: "", description: "", author: "", timezone: "Asia/Shanghai" },
  appearance: { avatar: "", favicon: "", menu: {}, social: [], homeTop: { enable: true, title: "", subTitle: "" } },
  comments: { use: [], giscus: { repo: "", repo_id: "", category_id: "", option: "" } },
};

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function str(value: unknown) { return typeof value === "string" || typeof value === "number" ? String(value) : ""; }
function parseSocial(value: unknown): Settings["appearance"]["social"] {
  return Object.entries(object(value)).slice(0, 100).map(([icon, url]) => ({ icon, url: str(url) }));
}
/** 主题 nav 列表 -> 后台嵌套映射：{ 首页: "/" } / { 更多: { 归档: "/archives/" } } */
function parseNav(value: unknown): Menu {
  const menu: Menu = {};
  if (!Array.isArray(value)) return menu;
  for (const raw of value.slice(0, 100)) {
    const entry = object(raw);
    const name = str(entry.label).trim();
    if (!name) continue;
    if (Array.isArray(entry.items)) {
      const children: Record<string, string> = {};
      for (const childRaw of entry.items.slice(0, 100)) {
        const child = object(childRaw);
        const childName = str(child.label).trim();
        if (childName) children[childName] = str(child.path);
      }
      if (Object.keys(children).length) menu[name] = children;
      continue;
    }
    menu[name] = str(entry.path);
  }
  return menu;
}
/** 后台嵌套映射 -> 主题 nav 列表，顺序按映射键顺序 */
type NavItem = { label: string; path: string } | { label: string; items: Array<{ label: string; path: string }> };
function buildNav(menu: Menu): NavItem[] {
  const nav: NavItem[] = [];
  for (const [name, value] of Object.entries(menu).slice(0, 100)) {
    if (typeof value === "string") { nav.push({ label: name, path: value }); continue; }
    const items = Object.entries(value).slice(0, 100).map(([childName, childPath]) => ({ label: childName, path: childPath }));
    if (items.length) nav.push({ label: name, items });
  }
  return nav;
}
function optionString(value: unknown) {
  if (typeof value === "string") return value;
  if (value === undefined || value === null) return "";
  return YAML.stringify(value).trim();
}

export function readSettings(siteSource: string, themeSource: string): Settings {
  const site = object(YAML.parse(siteSource || "{}"));
  const theme = object(YAML.parse(themeSource || "{}"));
  const brand = object(theme.brand);
  const hero = object(theme.hero);
  const comments = object(theme.comments);
  const giscus = object(theme.giscus);
  const rawUse = comments.use;
  return {
    site: {
      title: str(site.title), subtitle: str(site.subtitle), description: str(site.description),
      author: str(site.author), timezone: str(site.timezone) || "Asia/Shanghai",
    },
    appearance: {
      avatar: str(brand.avatar), favicon: str(brand.favicon), menu: parseNav(theme.nav), social: parseSocial(theme.social),
      homeTop: { enable: hero.enable !== false, title: str(hero.title), subTitle: str(hero.subtitle) },
    },
    comments: {
      use: rawUse === "Giscus" || (Array.isArray(rawUse) && rawUse.includes("Giscus")) ? ["Giscus"] : [],
      giscus: { repo: str(giscus.repo), repo_id: str(giscus.repo_id), category_id: str(giscus.category_id), option: optionString(giscus.option) },
    },
  };
}

export function writeSettings(siteSource: string, themeSource: string, value: Settings) {
  const settings = settingsSchema.parse(value);
  const site = YAML.parseDocument(siteSource || "");
  const theme = YAML.parseDocument(themeSource || "");
  for (const key of ["title", "subtitle", "description", "author", "timezone"] as const) site.set(key, settings.site[key]);
  theme.setIn(["brand", "avatar"], settings.appearance.avatar);
  theme.setIn(["brand", "favicon"], settings.appearance.favicon);
  theme.set("nav", buildNav(settings.appearance.menu));
  const social: Record<string, string> = {};
  for (const item of settings.appearance.social) social[item.icon] = item.url;
  theme.set("social", social);
  theme.setIn(["hero", "enable"], settings.appearance.homeTop.enable);
  theme.setIn(["hero", "title"], settings.appearance.homeTop.title);
  theme.setIn(["hero", "subtitle"], settings.appearance.homeTop.subTitle);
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
