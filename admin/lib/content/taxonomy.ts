import matter from "gray-matter";
import YAML from "yaml";
import type { GitHubClient } from "@/lib/github/client";

export const TAXONOMY_PATH = "site/source/_data/taxonomy.yml";

export type TaxonomyKind = "categories" | "tags";
export type TaxonomyRef = { id: string; title: string };
export type TaxonomyItem = { name: string; count: number; posts: TaxonomyRef[] };
export type TaxonomyEntry = TaxonomyItem & { inRegistry: boolean };
export type TaxonomyRegistry = { categories: string[]; tags: string[] };
export type TaxonomyPost = { id: string; title: string; data: Record<string, unknown> };

// gray-matter 默认用 js-yaml 解析，会把 `date: 2024-05-01 12:00:00` 转成 Date 再写回 UTC 时间，
// 改写分类标签时会把整篇 front matter 的日期改坏。这里改用 yaml 包，标量保持原始字符串与键顺序。
const yamlEngine = {
  engines: {
    yaml: {
      parse: (source: string) => {
        const value: unknown = YAML.parse(source);
        return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
      },
      stringify: (data: object) => YAML.stringify(data),
    },
  },
};

function taxonomyError(message: string) {
  return Object.assign(new Error(message), { status: 400 });
}

function flatten(value: unknown, names: string[]) {
  if (Array.isArray(value)) {
    for (const item of value) flatten(item, names);
    return names;
  }
  if (typeof value === "string") {
    const name = value.trim();
    if (name) names.push(name);
  }
  return names;
}

export function isTaxonomyKind(value: string): value is TaxonomyKind {
  return value === "categories" || value === "tags";
}

export function parsePostSource(source: string): { data: Record<string, unknown>; content: string } {
  const parsed = matter(source, yamlEngine);
  return { data: (parsed.data ?? {}) as Record<string, unknown>, content: parsed.content };
}

export function serializePostSource(data: Record<string, unknown>, content: string) {
  const output = matter.stringify(content, data, yamlEngine);
  return content.trim() ? output : output.replace(/\n+$/, "\n");
}

/** 读取 front matter 里的分类或标签，兼容字符串、字符串数组与嵌套数组。 */
export function readTaxonomy(data: unknown, kind: TaxonomyKind): string[] {
  const source = data && typeof data === "object" ? (data as Record<string, unknown>)[kind] : undefined;
  return [...new Set(flatten(source, []))];
}

/** 聚合所有文章的分类与标签，按文章数降序、同数量按名称排序。 */
export function collectTaxonomy(posts: TaxonomyPost[]): { categories: TaxonomyItem[]; tags: TaxonomyItem[] } {
  const build = (kind: TaxonomyKind) => {
    const items = new Map<string, TaxonomyItem>();
    for (const post of posts) {
      for (const name of readTaxonomy(post.data, kind)) {
        const item = items.get(name) ?? { name, count: 0, posts: [] };
        item.count += 1;
        item.posts.push({ id: post.id, title: post.title });
        items.set(name, item);
      }
    }
    return [...items.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "zh-CN"));
  };
  return { categories: build("categories"), tags: build("tags") };
}

function registryNames(value: unknown): string[] {
  return [...new Set(flatten(value, []))];
}

/** 解析注册表文件：缺 key、null、空文件都按空数组处理，并兼容字符串与字符串数组。 */
export function readTaxonomyRegistry(source: string | null | undefined): TaxonomyRegistry {
  let parsed: unknown;
  try {
    parsed = YAML.parse(source ?? "");
  } catch (cause) {
    throw new Error(`分类与标签注册表格式无法解析：${cause instanceof Error ? cause.message : "未知错误"}`);
  }
  const data = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  return { categories: registryNames(data.categories), tags: registryNames(data.tags) };
}

/** 固定键顺序 categories / tags，每项写成字符串，并顺手去掉重复项。 */
export function serializeTaxonomyRegistry(registry: TaxonomyRegistry): string {
  return YAML.stringify({ categories: [...new Set(registry.categories)], tags: [...new Set(registry.tags)] }, { indent: 2, lineWidth: 0 });
}

export async function readTaxonomyFile(client: GitHubClient): Promise<{ registry: TaxonomyRegistry; sha: string | null }> {
  const file = await client.getFile(TAXONOMY_PATH);
  return { registry: file ? readTaxonomyRegistry(file.content) : { categories: [], tags: [] }, sha: file?.sha ?? null };
}

export async function writeTaxonomyFile(client: GitHubClient, registry: TaxonomyRegistry): Promise<{ registry: TaxonomyRegistry; sha: string | null }> {
  const current = await client.getFile(TAXONOMY_PATH);
  const file = await client.putFile(TAXONOMY_PATH, serializeTaxonomyRegistry(registry), "content: update taxonomy registry", current?.sha);
  return { registry: readTaxonomyRegistry(file.content), sha: file.sha };
}

function replaceNames(registry: TaxonomyRegistry, kind: TaxonomyKind, names: string[]): TaxonomyRegistry {
  return { ...registry, [kind]: names };
}

/** 往词表追加名称；已存在时原样返回并标记 unchanged，避免重复项。 */
export function addName(registry: TaxonomyRegistry, kind: TaxonomyKind, name: unknown): { registry: TaxonomyRegistry; unchanged: boolean } {
  const value = validateTaxonomyName(name);
  if (registry[kind].includes(value)) return { registry, unchanged: true };
  return { registry: replaceNames(registry, kind, [...registry[kind], value]), unchanged: false };
}

/** 从词表移除名称；不存在时原样返回并标记 removed: false。 */
export function removeName(registry: TaxonomyRegistry, kind: TaxonomyKind, name: unknown): { registry: TaxonomyRegistry; removed: boolean } {
  const value = validateTaxonomyName(name);
  const names = registry[kind].filter((item) => item !== value);
  return names.length === registry[kind].length ? { registry, removed: false } : { registry: replaceNames(registry, kind, names), removed: true };
}

/** 词表内重命名，替换后去重；名称不存在或新旧相同时原样返回并标记 changed: false。 */
export function renameName(registry: TaxonomyRegistry, kind: TaxonomyKind, from: unknown, to: unknown): { registry: TaxonomyRegistry; changed: boolean } {
  const source = validateTaxonomyName(from);
  const target = validateTaxonomyName(to);
  const current = registry[kind];
  const names = [...new Set(current.map((item) => (item === source ? target : item)))];
  const changed = names.length !== current.length || names.some((item, index) => item !== current[index]);
  return changed ? { registry: replaceNames(registry, kind, names), changed } : { registry, changed: false };
}

/** 文章聚合结果与注册表取并集：注册表里有但没人用的条目 count 为 0。 */
export function buildTaxonomyView(posts: TaxonomyPost[], registry: TaxonomyRegistry): { categories: TaxonomyEntry[]; tags: TaxonomyEntry[] } {
  const aggregated = collectTaxonomy(posts);
  const build = (kind: TaxonomyKind) => {
    const entries = new Map<string, TaxonomyEntry>();
    for (const item of aggregated[kind]) entries.set(item.name, { ...item, inRegistry: registry[kind].includes(item.name) });
    for (const name of registry[kind]) {
      if (!entries.has(name)) entries.set(name, { name, count: 0, posts: [], inRegistry: true });
    }
    return [...entries.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "zh-CN"));
  };
  return { categories: build("categories"), tags: build("tags") };
}

function mapValue(value: unknown, transform: (name: string) => string | null): unknown {
  if (Array.isArray(value)) {
    const seen = new Set<string>();
    const items: unknown[] = [];
    for (const entry of value) {
      if (Array.isArray(entry)) {
        const nested = mapValue(entry, transform) as unknown[];
        if (nested.length) items.push(nested);
        continue;
      }
      if (typeof entry === "string") {
        const key = entry.trim();
        const next = transform(key);
        if (!next || seen.has(next)) continue;
        seen.add(next);
        items.push(next);
        continue;
      }
      items.push(entry);
    }
    return items;
  }
  if (typeof value === "string") {
    const key = value.trim();
    return transform(key) ?? undefined;
  }
  return value;
}

/** 跨文章重命名：不修改入参，保持原有的字符串 / 数组形态，并去掉重复项。 */
export function renameTaxonomy(data: Record<string, unknown>, kind: TaxonomyKind, from: string, to: string): Record<string, unknown> {
  const source = from.trim();
  const target = to.trim();
  const current = data[kind];
  if (current === undefined || current === null) return { ...data };
  const next = mapValue(current, (name) => (name === source ? target : name));
  return { ...data, [kind]: next === undefined ? [] : next };
}

/** 删除分类或标签；删除后为空时保留空数组。 */
export function removeTaxonomy(data: Record<string, unknown>, kind: TaxonomyKind, name: string): Record<string, unknown> {
  const source = name.trim();
  const current = data[kind];
  if (current === undefined || current === null) return { ...data };
  const next = mapValue(current, (value) => (value === source ? null : value));
  return { ...data, [kind]: next === undefined ? [] : next };
}

/** 校验分类 / 标签名称，返回去掉首尾空格后的值，非法时抛出中文错误。 */
export function validateTaxonomyName(value: unknown) {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name) throw taxonomyError("名称不能为空。");
  if (name.length > 50) throw taxonomyError("名称最多 50 个字符。");
  if (name.includes("/") || name.includes("..")) throw taxonomyError("名称不能包含斜杠或连续两点。");
  if (/[\u0000-\u001f\u007f]/.test(name)) throw taxonomyError("名称不能包含控制字符。");
  if (!/^[\p{L}\p{N}]/u.test(name) || !/[\p{L}\p{N}]$/u.test(name)) throw taxonomyError("名称不能以特殊符号开头或结尾。");
  return name;
}
