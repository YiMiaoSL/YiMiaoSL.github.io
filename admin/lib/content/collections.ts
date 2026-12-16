import YAML from "yaml";
import { z } from "zod";

export const collectionTypes = ["link", "essay", "equipment", "album", "music", "bangumi"] as const;
export type CollectionType = (typeof collectionTypes)[number];

export function isCollectionType(value: string): value is CollectionType {
  return (collectionTypes as readonly string[]).includes(value);
}

// 站点 YAML 经常把空值写成 `cover:` / `top_background:`，解析结果是 null。
// 统一归一为空串，避免单个空值导致整个集合无法读取。
function blankToEmpty(value: unknown) {
  return value === null || value === undefined ? "" : value;
}

const text = (max: number) => z.preprocess(blankToEmpty, z.string().trim().max(max, `最多 ${max} 个字符。`));
const short = text(300);
const long = text(5000);
const date = text(40);

function isSafeUrl(value: string) {
  if (value === "") return true;
  if (/^\/(?!\/)/.test(value)) return !/[\u0000-\u001f]/.test(value);
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

const url = z.preprocess(blankToEmpty, z.string().trim().max(2000).refine(isSafeUrl, "仅支持 http(s) 地址或以 / 开头的站内地址。"));
const imageList = z.array(url).max(30);

// 数字字段允许写成字符串（YAML 中常见 "10"），空值回落默认值，再校验整数范围。
const integer = (min: number, max: number, label: string, fallback: number) => z.preprocess((value) => {
  if (value === null || value === undefined || (typeof value === "string" && value.trim() === "")) return fallback;
  return typeof value === "string" ? Number(value) : value;
}, z.number(`${label}必须是数字。`).int(`${label}必须是整数。`).min(min, `${label}不能小于 ${min}。`).max(max, `${label}不能大于 ${max}。`));

// 布尔字段兼容 true/false、"true"/"1"/"yes"/"on" 等写法，空值视为 false。
const boolean = z.preprocess((value) => {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "yes", "1", "on"].includes(normalized)) return true;
    if (["false", "no", "0", "off", ""].includes(normalized)) return false;
  }
  if (typeof value === "number") return value !== 0;
  return value;
}, z.boolean());

// path_name 允许编辑，但必须指向站点里真实存在的相册页面目录。
const albumPath = z.preprocess(
  (value) => (value === null || value === undefined ? "/album/daily/" : value),
  z.string().trim().max(200).refine(
    (value) => value.startsWith("/album/") && value.endsWith("/") && value.length > "/album/".length,
    "相册路径必须以 /album/ 开头并以 / 结尾，例如 /album/daily/。",
  ),
);

const albumType = z.preprocess(
  (value) => (value === null || value === undefined || (typeof value === "string" && value.trim() === "") ? 2 : typeof value === "string" ? Number(value) : value),
  z.number().int().refine((value) => value === 1 || value === 2, "相册类型只支持 1 或 2。"),
);

const linkSchema = z.array(z.object({
  class_name: short.default("友情链接"),
  class_desc: short.default(""),
  flink_style: short.default("anzhiyu"),
  link_list: z.array(z.object({ name: short, link: url, avatar: url, descr: long, recommend: boolean })).max(300).default([]),
})).min(0).max(10);

const essaySchema = z.array(z.object({
  title: short.default("闲言碎语"),
  subTitle: short.default(""),
  tips: long.default(""),
  buttonLink: url.default("/essay/"),
  buttonText: short.default("查看全部"),
  limit: integer(1, 200, "条数上限", 50),
  top_background: url,
  essay_list: z.array(z.object({ content: long, date, image: imageList, link: url, from: short, address: short })).max(500).default([]),
})).min(0).max(10);

const equipmentSchema = z.array(z.object({
  class_name: short.default("我的装备"),
  description: long.default(""),
  tip: long.default(""),
  top_background: url,
  good_things: z.array(z.object({
    title: short.default("装备清单"),
    description: long.default(""),
    equipment_list: z.array(z.object({ name: short, specification: long, description: long, image: url, link: url })).max(500).default([]),
  })).min(0).max(10).default([]),
})).min(0).max(10);

const albumSchema = z.array(z.object({
  class_name: short.default("日常相册"),
  description: long.default(""),
  path_name: albumPath,
  cover: url,
  top_background: url,
  type: albumType,
  album_list: z.array(z.object({ content: long, date, image: imageList, address: short, from: short, link: url })).max(1000).default([]),
})).min(0).max(10);

const musicSchema = z.array(z.object({ name: short, artist: short, url, cover: url, lrc: text(100_000) })).max(1000);
const bangumiSchema = z.array(z.object({
  title: short,
  cover: url,
  url,
  status: short.default("想看"),
  progress: integer(0, 100_000, "当前集数", 0),
  total: integer(0, 100_000, "总集数", 0),
  description: long,
})).max(1000);

export const collectionSchemas = {
  link: linkSchema,
  essay: essaySchema,
  equipment: equipmentSchema,
  album: albumSchema,
  music: musicSchema,
  bangumi: bangumiSchema,
};

export type CollectionData = {
  link: z.infer<typeof linkSchema>;
  essay: z.infer<typeof essaySchema>;
  equipment: z.infer<typeof equipmentSchema>;
  album: z.infer<typeof albumSchema>;
  music: z.infer<typeof musicSchema>;
  bangumi: z.infer<typeof bangumiSchema>;
};

export const collectionPaths: Record<CollectionType, string> = {
  link: "site/source/_data/link.yml",
  essay: "site/source/_data/essay.yml",
  equipment: "site/source/_data/equipment.yml",
  album: "site/source/_data/album.yml",
  music: "site/json/music.json",
  bangumi: "site/source/_data/bangumi.yml",
};

function emptyEquipmentGoodThings() {
  return [{ title: "装备清单", description: "", equipment_list: [] }];
}

export function emptyCollection<T extends CollectionType>(type: T): CollectionData[T] {
  const empty = {
    link: [{ class_name: "友情链接", class_desc: "", flink_style: "anzhiyu", link_list: [] }],
    essay: [{ title: "闲言碎语", subTitle: "", tips: "", buttonLink: "/essay/", buttonText: "查看全部", limit: 50, top_background: "", essay_list: [] }],
    equipment: [{ class_name: "我的装备", description: "", tip: "", top_background: "", good_things: emptyEquipmentGoodThings() }],
    album: [{ class_name: "日常相册", description: "", path_name: "/album/daily/", cover: "", top_background: "", type: 2, album_list: [] }],
    music: [],
    bangumi: [],
  };
  return structuredClone(empty[type]) as CollectionData[T];
}

// 列表为空时补一份默认分组，保证编辑器永远有可编辑的分组对象。
function withEditableGroups(type: CollectionType, value: CollectionData[CollectionType]): CollectionData[CollectionType] {
  if (type === "music" || type === "bangumi") return value;
  if (value.length === 0) return emptyCollection(type);
  if (type === "equipment") {
    const [page, ...rest] = value as CollectionData["equipment"];
    if (page.good_things.length === 0) return [{ ...page, good_things: emptyEquipmentGoodThings() }, ...rest];
  }
  return value;
}

function readableError(error: unknown) {
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    const path = issue && issue.path.length > 0 ? `${issue.path.join(".")}：` : "";
    return new Error(`集合数据格式不正确，${path}${issue?.message ?? "请检查内容后重试。"}`);
  }
  return error instanceof Error ? error : new Error("集合数据格式不正确。");
}

export function parseCollection<T extends CollectionType>(type: T, source: string): CollectionData[T] {
  let raw: unknown;
  try {
    raw = type === "music" ? JSON.parse(source || "[]") : YAML.parse(source || "");
  } catch (cause) {
    throw new Error(`集合文件格式无法解析：${cause instanceof Error ? cause.message : "未知错误"}`);
  }
  if (raw === null || raw === undefined || (Array.isArray(raw) && raw.length === 0)) return emptyCollection(type);
  try {
    const parsed = collectionSchemas[type].parse(raw) as CollectionData[T];
    return withEditableGroups(type, parsed as CollectionData[CollectionType]) as CollectionData[T];
  } catch (cause) {
    throw readableError(cause);
  }
}

export function serializeCollection<T extends CollectionType>(type: T, value: CollectionData[T]) {
  let parsed: CollectionData[T];
  try {
    parsed = collectionSchemas[type].parse(withEditableGroups(type, value as CollectionData[CollectionType])) as CollectionData[T];
  } catch (cause) {
    throw readableError(cause);
  }
  return type === "music" ? `${JSON.stringify(parsed, null, 2)}\n` : YAML.stringify(parsed, { indent: 2, lineWidth: 0 });
}

export function parseImageInput(value: string) {
  return [...new Set(value.split(/[\n,，]/).map((item) => item.trim()).filter(Boolean))].slice(0, 30);
}
