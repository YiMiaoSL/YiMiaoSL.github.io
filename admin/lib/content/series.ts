import YAML from "yaml";
import { z } from "zod";
import type { GitHubClient } from "@/lib/github/client";

export const SERIES_PATH = "site/source/_data/series.yml";

export type SeriesItem = {
  id: string;
  title: string;
  description: string;
  cover: string;
  order: number;
};

// 站点 YAML 经常把空值写成 `cover:`，解析结果是 null。统一归一为空串，避免单个空值导致整份合集无法读取。
function blankToEmpty(value: unknown) {
  return value === null || value === undefined ? "" : value;
}

function isSafeCover(value: string) {
  if (value === "") return true;
  if (/^\/(?!\/)/.test(value)) return !/[\u0000-\u001f]/.test(value);
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

// 序号允许写成字符串（表单输入与 YAML 中常见），空值走兜底补号逻辑。
const order = z.preprocess(
  (value) => (typeof value === "string" ? Number(value.trim()) : value),
  z.number("序号必须是数字。").int("序号必须是整数。").min(1, "序号不能小于 1。").max(999, "序号不能大于 999。"),
);

export const seriesItemSchema = z.object({
  id: z.preprocess(
    blankToEmpty,
    z.string().trim()
      .min(1, "请填写合集 ID。")
      .max(60, "合集 ID 最多 60 个字符。")
      .regex(/^[a-z0-9][a-z0-9-]*$/, "合集 ID 只能包含小写字母、数字和连字符，且必须以字母或数字开头。"),
  ),
  title: z.preprocess(blankToEmpty, z.string().trim().min(1, "请填写合集标题。").max(80, "合集标题最多 80 个字符。")),
  description: z.preprocess(blankToEmpty, z.string().trim().max(300, "合集简介最多 300 个字符。")),
  cover: z.preprocess(
    blankToEmpty,
    z.string().trim().max(2000, "封面地址最多 2000 个字符。").refine(isSafeCover, "封面仅支持 http(s) 地址或以 / 开头的站内地址。"),
  ),
  order,
});

export const seriesSchema = z.array(seriesItemSchema).superRefine((items, context) => {
  const seen = new Set<string>();
  items.forEach((item, index) => {
    if (seen.has(item.id)) context.addIssue({ code: "custom", message: `合集 ID「${item.id}」重复，请保持唯一。`, path: [index, "id"] });
    seen.add(item.id);
  });
});

// 缺少 order 时按数组顺序补号，方便直接用站点手写的 YAML。
function withDefaultOrder(raw: unknown[]) {
  return raw.map((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return item;
    const entry = item as Record<string, unknown>;
    const value = entry.order;
    const blank = value === null || value === undefined || (typeof value === "string" && value.trim() === "");
    return blank ? { ...entry, order: index + 1 } : entry;
  });
}

function readableError(error: unknown) {
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    const [index, field] = (issue?.path ?? []) as [unknown, unknown];
    const where = typeof index === "number" ? `第 ${index + 1} 个合集${typeof field === "string" ? `的 ${field}` : ""}：` : "";
    return new Error(`合集数据格式不正确，${where}${issue?.message ?? "请检查内容后重试。"}`);
  }
  return error instanceof Error ? error : new Error("合集数据格式不正确。");
}

export function parseSeries(source: string): SeriesItem[] {
  let raw: unknown;
  try {
    raw = YAML.parse(source ?? "");
  } catch (cause) {
    throw new Error(`合集文件格式无法解析：${cause instanceof Error ? cause.message : "未知错误"}`);
  }
  if (raw === null || raw === undefined) return [];
  if (!Array.isArray(raw)) throw new Error("合集数据格式不正确，顶层必须是列表。");
  if (raw.length === 0) return [];
  try {
    return seriesSchema.parse(withDefaultOrder(raw));
  } catch (cause) {
    throw readableError(cause);
  }
}

export function serializeSeries(list: SeriesItem[]) {
  if (!Array.isArray(list)) throw new Error("合集数据格式不正确，顶层必须是列表。");
  let parsed: SeriesItem[];
  try {
    parsed = seriesSchema.parse(withDefaultOrder(list));
  } catch (cause) {
    throw readableError(cause);
  }
  return YAML.stringify(parsed.map(({ id, title, description, cover, order: position }) => ({ id, title, description, cover, order: position })), { indent: 2, lineWidth: 0 });
}

export async function readSeriesFile(client: GitHubClient): Promise<{ series: SeriesItem[]; sha: string | null }> {
  const file = await client.getFile(SERIES_PATH);
  return { series: file ? parseSeries(file.content) : [], sha: file?.sha ?? null };
}

export async function writeSeriesFile(client: GitHubClient, list: SeriesItem[]): Promise<{ series: SeriesItem[]; sha: string | null }> {
  const source = serializeSeries(list);
  const current = await client.getFile(SERIES_PATH);
  const file = await client.putFile(SERIES_PATH, source, "content: update series", current?.sha);
  return { series: parseSeries(file.content), sha: file.sha };
}
