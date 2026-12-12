import YAML from "yaml";
import { z } from "zod";

export const collectionTypes = ["link", "essay", "equipment", "album", "music", "bangumi"] as const;
export type CollectionType = (typeof collectionTypes)[number];

export function isCollectionType(value: string): value is CollectionType {
  return (collectionTypes as readonly string[]).includes(value);
}

const short = z.string().trim().max(300);
const long = z.string().trim().max(5000);
const url = z.string().trim().max(2000).refine((value) => {
  if (value === "") return true;
  if (/^\/(?!\/)/.test(value)) return !/[\u0000-\u001f]/.test(value);
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}, "仅支持 http(s) 地址或以 / 开头的站内地址。");
const imageList = z.array(url).max(30);
const date = z.string().trim().max(40);

const linkSchema = z.array(z.object({
  class_name: z.literal("友情链接").default("友情链接"),
  class_desc: short,
  flink_style: z.literal("anzhiyu").default("anzhiyu"),
  link_list: z.array(z.object({ name: short, link: url, avatar: url, descr: long, recommend: z.boolean() })).max(300),
})).length(1);

const essaySchema = z.array(z.object({
  title: z.literal("闲言碎语").default("闲言碎语"),
  subTitle: short,
  tips: long,
  buttonLink: z.literal("/essay/").default("/essay/"),
  buttonText: short,
  limit: z.number().int().min(1).max(200).default(50),
  top_background: url,
  essay_list: z.array(z.object({ content: long, date, image: imageList, link: url, from: short, address: short })).max(500),
})).length(1);

const equipmentSchema = z.array(z.object({
  class_name: z.literal("我的装备").default("我的装备"),
  description: long,
  tip: long,
  top_background: url,
  good_things: z.array(z.object({
    title: z.literal("装备清单").default("装备清单"),
    description: long,
    equipment_list: z.array(z.object({ name: short, specification: long, description: long, image: url, link: url })).max(500),
  })).length(1),
})).length(1);

const albumSchema = z.array(z.object({
  class_name: short,
  description: long,
  path_name: z.literal("/album/daily/").default("/album/daily/"),
  cover: url,
  top_background: url,
  type: z.literal(2).default(2),
  album_list: z.array(z.object({ content: long, date, image: imageList, address: short, from: short, link: url })).max(1000),
})).length(1);

const musicSchema = z.array(z.object({ name: short, artist: short, url, cover: url, lrc: z.string().max(100_000) })).max(1000);
const bangumiSchema = z.array(z.object({
  title: short,
  cover: url,
  url,
  status: short,
  progress: z.number().int().min(0).max(100_000),
  total: z.number().int().min(0).max(100_000),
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

export function emptyCollection<T extends CollectionType>(type: T): CollectionData[T] {
  const empty = {
    link: [{ class_name: "友情链接", class_desc: "", flink_style: "anzhiyu", link_list: [] }],
    essay: [{ title: "闲言碎语", subTitle: "", tips: "", buttonLink: "/essay/", buttonText: "查看全部", limit: 50, top_background: "", essay_list: [] }],
    equipment: [{ class_name: "我的装备", description: "", tip: "", top_background: "", good_things: [{ title: "装备清单", description: "", equipment_list: [] }] }],
    album: [{ class_name: "日常相册", description: "", path_name: "/album/daily/", cover: "", top_background: "", type: 2, album_list: [] }],
    music: [],
    bangumi: [],
  };
  return structuredClone(empty[type]) as CollectionData[T];
}

export function parseCollection<T extends CollectionType>(type: T, source: string): CollectionData[T] {
  const raw = type === "music" ? JSON.parse(source || "[]") : YAML.parse(source || "");
  if (raw === null || raw === undefined) return emptyCollection(type);
  return collectionSchemas[type].parse(raw) as CollectionData[T];
}

export function serializeCollection<T extends CollectionType>(type: T, value: CollectionData[T]) {
  const parsed = collectionSchemas[type].parse(value) as CollectionData[T];
  return type === "music" ? `${JSON.stringify(parsed, null, 2)}\n` : YAML.stringify(parsed, { indent: 2, lineWidth: 0 });
}

export function parseImageInput(value: string) {
  return [...new Set(value.split(/[\n,，]/).map((item) => item.trim()).filter(Boolean))].slice(0, 30);
}
