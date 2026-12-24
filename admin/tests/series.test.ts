import { describe, expect, it } from "vitest";
import type { GitHubClient } from "@/lib/github/client";
import { parseSeries, readSeriesFile, serializeSeries, seriesItemSchema, writeSeriesFile, type SeriesItem } from "@/lib/content/series";

const yaml = (...lines: string[]) => lines.join("\n");

const list: SeriesItem[] = [
  { id: "airline-ticket", title: "航空订票系统实战", description: "从需求到上线的完整记录", cover: "", order: 1 },
  { id: "nextjs-notes", title: "Next.js 笔记", description: "", cover: "/uploads/2026/12/cover.webp", order: 2 },
];

describe("parseSeries", () => {
  it("空文件与 null 返回空数组", () => {
    expect(parseSeries("")).toEqual([]);
    expect(parseSeries("null\n")).toEqual([]);
    expect(parseSeries("[]\n")).toEqual([]);
  });

  it("缺字段时归一为空串与空简介", () => {
    const [item] = parseSeries(yaml("- id: airline-ticket", "  title: 航空订票系统实战"));
    expect(item).toEqual({ id: "airline-ticket", title: "航空订票系统实战", description: "", cover: "", order: 1 });
  });

  it("null 封面归一为空串", () => {
    const [item] = parseSeries(yaml("- id: daily", "  title: 日常", "  cover: null", "  order: 3"));
    expect(item.cover).toBe("");
    expect(item.order).toBe(3);
  });

  it("order 缺省时按数组顺序补号", () => {
    const parsed = parseSeries(yaml("- id: a", "  title: 一", "- id: b", "  title: 二", "  order: 9", "- id: c", "  title: 三"));
    expect(parsed.map((item) => item.order)).toEqual([1, 9, 3]);
  });

  it.each([
    ["大写字母", "Airline"],
    ["连字符开头", "-airline"],
    ["包含下划线", "air_line"],
    ["包含中文", "合集"],
    ["超长", "a".repeat(61)],
    ["空字符串", ""],
  ])("非法 ID 抛中文错误：%s", (_label, id) => {
    expect(() => parseSeries(yaml(`- id: "${id}"`, "  title: 标题"))).toThrow(/合集 ID/);
  });

  it("ID 重复时报错", () => {
    expect(() => parseSeries(yaml("- id: airline", "  title: 一", "- id: airline", "  title: 二"))).toThrow(/重复/);
  });

  it("序号越界与非整数被拒绝", () => {
    expect(() => parseSeries(yaml("- id: a", "  title: 一", "  order: 0"))).toThrow(/序号/);
    expect(() => parseSeries(yaml("- id: a", "  title: 一", "  order: 1000"))).toThrow(/序号/);
    expect(() => parseSeries(yaml("- id: a", "  title: 一", "  order: 1.5"))).toThrow(/整数/);
  });

  it("标题为空与超长被拒绝", () => {
    expect(() => parseSeries(yaml("- id: a", "  title: \"\""))).toThrow(/标题/);
    expect(() => parseSeries(yaml("- id: a", `  title: ${"长".repeat(81)}`))).toThrow(/80/);
  });

  it("顶层不是数组时报可读错误", () => {
    expect(() => parseSeries("id: a\n")).toThrow(/顶层必须是列表/);
  });
});

describe("封面字段", () => {
  it.each([[""], ["/uploads/2026/12/cover.webp"], ["https://example.com/a.png"], ["http://example.com/a.png"]])("允许 %s", (cover) => {
    expect(seriesItemSchema.safeParse({ id: "a", title: "标题", description: "", cover, order: 1 }).success).toBe(true);
  });

  it.each([["javascript:alert(1)"], ["//example.com/a.png"], ["ftp://example.com/a.png"], ["相对路径.png"]])("拒绝 %s", (cover) => {
    const result = seriesItemSchema.safeParse({ id: "a", title: "标题", description: "", cover, order: 1 });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toContain("封面");
  });
});

describe("serializeSeries", () => {
  it("写回相同的字段顺序与结构", () => {
    const source = serializeSeries(list);
    expect(source.startsWith("- id: airline-ticket\n")).toBe(true);
    expect(source.indexOf("id:")).toBeLessThan(source.indexOf("title:"));
    expect(source.indexOf("title:")).toBeLessThan(source.indexOf("description:"));
    expect(source.indexOf("description:")).toBeLessThan(source.indexOf("cover:"));
    expect(source.indexOf("cover:")).toBeLessThan(source.indexOf("order:"));
    expect(source).toContain("order: 1");
  });

  it("序列化与解析往返一致", () => {
    expect(parseSeries(serializeSeries(list))).toEqual(list);
  });

  it("空列表往返仍为空数组", () => {
    expect(parseSeries(serializeSeries([]))).toEqual([]);
  });

  it("写入前同样拒绝非法数据", () => {
    expect(() => serializeSeries([{ id: "Bad", title: "标题", description: "", cover: "", order: 1 }])).toThrow(/合集 ID/);
    expect(() => serializeSeries([{ id: "dup", title: "一", description: "", cover: "", order: 1 }, { id: "dup", title: "二", description: "", cover: "", order: 2 }])).toThrow(/重复/);
  });
});

describe("GitHub 读写", () => {
  function fakeClient(files: Record<string, { content: string; sha: string }>) {
    const writes: Array<{ path: string; message: string; sha?: string }> = [];
    const client = {
      async getFile(path: string) {
        const file = files[path];
        return file ? { content: file.content, sha: file.sha, path } : null;
      },
      async putFile(path: string, content: string, message: string, sha?: string) {
        writes.push({ path, message, sha });
        files[path] = { content, sha: "new-sha" };
        return { content, sha: "new-sha", path };
      },
    };
    return { client: client as unknown as GitHubClient, writes };
  }

  it("文件不存在时按空数组处理", async () => {
    const { client } = fakeClient({});
    expect(await readSeriesFile(client)).toEqual({ series: [], sha: null });
  });

  it("写入 series.yml 并带上已有 sha", async () => {
    const files = { "site/source/_data/series.yml": { content: serializeSeries(list), sha: "old-sha" } };
    const { client, writes } = fakeClient(files);
    const result = await writeSeriesFile(client, [...list].reverse().map((item, index) => ({ ...item, order: index + 1 })));
    expect(writes).toEqual([{ path: "site/source/_data/series.yml", message: "content: update series", sha: "old-sha" }]);
    expect(result.series.map((item) => item.id)).toEqual(["nextjs-notes", "airline-ticket"]);
    expect(result.sha).toBe("new-sha");
  });

  it("文件不存在时不传 sha", async () => {
    const { client, writes } = fakeClient({});
    await writeSeriesFile(client, list);
    expect(writes[0].sha).toBeUndefined();
  });
});
