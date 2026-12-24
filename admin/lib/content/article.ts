import matter from "gray-matter";
import { z } from "zod";

export const ARTICLE_DIRECTORY = "site/source/_posts";

export function isSafeArticleId(id: string) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) && id.length <= 80;
}

export function assertArticleId(id: string) {
  if (!isSafeArticleId(id)) throw Object.assign(new Error("文章 ID 只能包含小写 ASCII 字母、数字和连字符。"), { status: 400 });
  return id;
}

export function isSafeSlug(slug: string) {
  return slug.length > 0 && slug.length <= 160 && !/[/\\]/.test(slug) && !slug.includes("..") && !/[\u0000-\u001f\u007f]/.test(slug) && slug !== ".";
}

/**
 * 连载序号：只接受 1~999 的正整数，其余（"abc"、"-1"、"0"）归一为空，不写入 front matter。
 */
export function normalizeSeriesOrder(value: unknown) {
  const text = typeof value === "number" && Number.isFinite(value) ? String(value) : typeof value === "string" ? value.trim() : "";
  return /^[1-9]\d{0,2}$/.test(text) ? text : "";
}

function optionalText(value: unknown) {
  return typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";
}

export const articleInputSchema = z.object({
  title: z.string().trim().min(1, "请填写标题。").max(200),
  slug: z.string().trim().min(1, "请填写固定链接。").max(160).refine(isSafeSlug, "固定链接不能包含斜杠、连续两点或控制字符。"),
  permalink: z.string().trim().max(300).optional(),
  date: z.string().trim().max(40),
  updated: z.string().trim().max(40),
  tags: z.array(z.string().trim().min(1).max(50)).max(30),
  categories: z.array(z.string().trim().min(1).max(50)).max(20),
  series: z.preprocess(optionalText, z.string().max(60)),
  seriesOrder: z.preprocess(normalizeSeriesOrder, z.string().max(3)),
  cover: z.string().trim().max(2000),
  top: z.boolean(),
  description: z.string().trim().max(1000),
  published: z.boolean(),
  content: z.string().max(300_000),
});

export type ArticleInput = z.infer<typeof articleInputSchema>;
export type Article = ArticleInput & { id: string; sha: string | null };

function dateString(value: unknown) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return normalizeDate(value.toISOString());
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

/**
 * 统一成 Asia/Shanghai 的无时区时间字符串，避免 Hexo 按 UTC 解析导致日期和链接偏移一天。
 */
export function normalizeDate(value: string) {
  const raw = value.trim();
  if (!raw) return "";
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
  if (!hasZone) return raw.replace("T", " ").slice(0, 19);
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

/**
 * Hexo front matter 里的 permalink（不带前导斜杠）。
 * 保存时必须显式写入，否则 Hexo 会退回文件名生成链接，导致既有中文链接失效。
 */
export function permalinkField(date: string, slug: string) {
  const match = normalizeDate(date).match(/^(\d{4})-(\d{2})-(\d{2})/);
  const [, year = "1970", month = "01", day = "01"] = match ?? [];
  return `${year}/${month}/${day}/${slug}/`;
}

function stringList(value: unknown) {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return values.filter((item): item is string | number => typeof item === "string" || typeof item === "number").map(String).slice(0, 30);
}

export function parseArticle(id: string, raw: string, sha: string | null = null): Article {
  assertArticleId(id);
  const parsed = matter(raw);
  const data = parsed.data as Record<string, unknown>;
  const title = String(data.title ?? id);
  const slug = typeof data.slug === "string" && isSafeSlug(data.slug) ? data.slug : id;
  const date = dateString(data.date);
  return {
    id,
    sha,
    title,
    slug,
    permalink: typeof data.permalink === "string" ? data.permalink.trim() : "",
    date,
    updated: dateString(data.updated) || date,
    tags: stringList(data.tags),
    categories: stringList(data.categories),
    series: optionalText(data.series).trim().slice(0, 60),
    seriesOrder: normalizeSeriesOrder(data.series_order),
    cover: typeof data.cover === "string" ? data.cover : "",
    top: data.top === true,
    description: typeof data.description === "string" ? data.description : "",
    published: data.published !== false,
    content: parsed.content.replace(/^\n+/, "").replace(/\n+$/, ""),
  };
}

export function serializeArticle(input: ArticleInput) {
  const value = articleInputSchema.parse(input);
  const date = normalizeDate(value.date);
  const updated = normalizeDate(value.updated) || date;
  const permalink = (value.permalink ?? "").replace(/^\/+/, "").trim() || permalinkField(date, value.slug);
  const frontMatter: Record<string, unknown> = {
    title: value.title,
    slug: value.slug,
    permalink,
    date,
    updated,
    tags: value.tags,
    categories: value.categories,
    cover: value.cover,
    top: value.top,
    description: value.description,
    published: value.published,
  };
  // 只有选择了合集才写入这两个键，避免改动旧文章的 front matter。
  if (value.series) frontMatter.series = value.series;
  if (value.seriesOrder) frontMatter.series_order = Number(value.seriesOrder);
  return matter.stringify(`\n${value.content.trim()}\n`, frontMatter).replace(/\n{3,}/g, "\n\n");
}

export function asciiIdBase(title: string, date: string) {
  const ascii = title.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  if (ascii) return ascii;
  const compactDate = date.match(/\d{4}-\d{2}-\d{2}/)?.[0].replace(/-/g, "") ?? "untitled";
  return `post-${compactDate}`;
}

export function uniqueArticleId(title: string, date: string, existingIds: string[]) {
  const base = asciiIdBase(title, date);
  const existing = new Set(existingIds);
  if (!existing.has(base)) return base;
  for (let index = 2; index < 10_000; index += 1) {
    const candidate = `${base}-${index}`;
    if (!existing.has(candidate)) return candidate;
  }
  throw new Error("无法生成唯一文章 ID。");
}

export function articlePath(id: string) {
  return `${ARTICLE_DIRECTORY}/${assertArticleId(id)}.md`;
}

export function articlePermalink(article: Pick<Article, "date" | "slug">) {
  const match = article.date.match(/(\d{4})-(\d{2})-(\d{2})/);
  const [, year = "1970", month = "01", day = "01"] = match ?? [];
  return `/${year}/${month}/${day}/${encodeURI(article.slug)}/`;
}
