import { describe, expect, it } from "vitest";
import matter from "gray-matter";
import { collectTaxonomy, parsePostSource, readTaxonomy, removeTaxonomy, renameTaxonomy, serializePostSource, validateTaxonomyName } from "@/lib/content/taxonomy";

describe("readTaxonomy", () => {
  it("兼容字符串、字符串数组与去重", () => {
    expect(readTaxonomy({ tags: "Hexo" }, "tags")).toEqual(["Hexo"]);
    expect(readTaxonomy({ tags: ["Hexo", " 前端 ", "Hexo", ""] }, "tags")).toEqual(["Hexo", "前端"]);
    expect(readTaxonomy({}, "tags")).toEqual([]);
    expect(readTaxonomy(null, "categories")).toEqual([]);
  });

  it("展平嵌套数组并过滤空值", () => {
    expect(readTaxonomy({ categories: [["前端", "React"], ["前端", "Vue"], null, "  "] }, "categories")).toEqual(["前端", "React", "Vue"]);
  });

  it("只读取对应字段", () => {
    const data = { categories: ["生活"], tags: ["随笔"] };
    expect(readTaxonomy(data, "categories")).toEqual(["生活"]);
    expect(readTaxonomy(data, "tags")).toEqual(["随笔"]);
  });
});

describe("collectTaxonomy", () => {
  it("按文章数降序、同数量按名称排序", () => {
    const result = collectTaxonomy([
      { id: "a", title: "A", data: { categories: "生活", tags: ["Hexo", "TypeScript"] } },
      { id: "b", title: "B", data: { categories: ["生活", "技术"], tags: ["Hexo"] } },
      { id: "c", title: "C", data: { categories: [["生活"]], tags: ["acg"] } },
    ]);
    expect(result.categories.map((item) => [item.name, item.count])).toEqual([["生活", 3], ["技术", 1]]);
    expect(result.tags.map((item) => [item.name, item.count])).toEqual([["Hexo", 2], ["acg", 1], ["TypeScript", 1]]);
    expect(result.categories[0].posts).toEqual([{ id: "a", title: "A" }, { id: "b", title: "B" }, { id: "c", title: "C" }]);
  });

  it("没有文章时返回空列表", () => {
    expect(collectTaxonomy([])).toEqual({ categories: [], tags: [] });
  });
});

describe("renameTaxonomy", () => {
  it("字符串形态改写后仍是字符串", () => {
    const next = renameTaxonomy({ tags: "Hexo" }, "tags", "Hexo", "博客");
    expect(next.tags).toBe("博客");
  });

  it("数组形态改写后仍是数组并保留其他字段与顺序", () => {
    const data = { title: "测试", tags: ["Hexo", "前端"], date: "2024-05-01 12:00:00" };
    const next = renameTaxonomy(data, "tags", "Hexo", "博客");
    expect(next.tags).toEqual(["博客", "前端"]);
    expect(Object.keys(next)).toEqual(["title", "tags", "date"]);
    expect(next.title).toBe("测试");
    expect(data.tags).toEqual(["Hexo", "前端"]);
    expect(next).not.toBe(data);
  });

  it("重命名时去重", () => {
    expect(renameTaxonomy({ tags: ["Hexo", "博客", "前端"] }, "tags", "Hexo", "博客").tags).toEqual(["博客", "前端"]);
    expect(renameTaxonomy({ categories: [["前端", "React"], ["前端", "Vue"]] }, "categories", "前端", "FE").categories).toEqual([["FE", "React"], ["FE", "Vue"]]);
  });

  it("名称不存在时不改动内容", () => {
    const data = { tags: ["Hexo"] };
    expect(renameTaxonomy(data, "tags", "不存在", "目标").tags).toEqual(["Hexo"]);
    expect(renameTaxonomy({}, "tags", "Hexo", "博客")).toEqual({});
  });
});

describe("removeTaxonomy", () => {
  it("删除后为空时保留空数组", () => {
    expect(removeTaxonomy({ tags: ["Hexo"] }, "tags", "Hexo").tags).toEqual([]);
    expect(removeTaxonomy({ categories: "生活" }, "categories", "生活").categories).toEqual([]);
  });

  it("只删除匹配项并保留其他项", () => {
    const next = removeTaxonomy({ title: "测试", categories: ["生活", "技术"], tags: "随笔" }, "categories", "生活");
    expect(next.categories).toEqual(["技术"]);
    expect(next.tags).toBe("随笔");
    expect(next.title).toBe("测试");
    expect(removeTaxonomy({ categories: [["前端", "React"], ["后端"]] }, "categories", "React").categories).toEqual([["前端"], ["后端"]]);
  });
});

describe("validateTaxonomyName", () => {
  it("去首尾空格并返回名称", () => {
    expect(validateTaxonomyName("  Hexo  ")).toBe("Hexo");
    expect(validateTaxonomyName("前端")).toBe("前端");
  });

  it.each([
    ["空字符串", ""],
    ["只有空格", "   "],
    ["超长名称", "长".repeat(51)],
    ["包含斜杠", "前端/React"],
    ["包含连续两点", "前端..React"],
    ["包含控制字符", `前端${String.fromCharCode(7)}React`],
    ["首尾是特殊符号", "#前端"],
  ])("非法名称抛错：%s", (_label, value) => {
    expect(() => validateTaxonomyName(value)).toThrow();
    try {
      validateTaxonomyName(value);
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect((error as Error & { status?: number }).status).toBe(400);
    }
  });
});

describe("front matter 读写", () => {
  it("改写分类标签时保留正文与原始日期字符串", () => {
    const source = [
      "---",
      "title: 测试文章",
      "date: 2024-05-01 12:00:00",
      "tags:",
      "  - Hexo",
      "  - 前端",
      "---",
      "",
      "正文内容",
      "",
      "第二段",
      "",
    ].join("\n");
    const { data, content } = parsePostSource(source);
    expect(data.date).toBe("2024-05-01 12:00:00");
    const output = serializePostSource(renameTaxonomy(data, "tags", "Hexo", "博客"), content);
    const reparsed = parsePostSource(output);
    expect(readTaxonomy(reparsed.data, "tags")).toEqual(["博客", "前端"]);
    expect(reparsed.data.date).toBe("2024-05-01 12:00:00");
    expect(reparsed.data.title).toBe("测试文章");
    expect(reparsed.content).toBe(content);
    expect(matter(output).content).toBe(content);
  });

  it("正文为空时不产生多余空行", () => {
    const source = "---\ntitle: 空文章\ntags: []\n---\n";
    const { data, content } = parsePostSource(source);
    expect(serializePostSource(removeTaxonomy(data, "tags", "Hexo"), content)).toBe("---\ntitle: 空文章\ntags: []\n---\n");
  });
});
