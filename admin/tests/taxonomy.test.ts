import { describe, expect, it } from "vitest";
import matter from "gray-matter";
import type { GitHubClient } from "@/lib/github/client";
import {
  addName,
  buildTaxonomyView,
  collectTaxonomy,
  parsePostSource,
  readTaxonomy,
  readTaxonomyFile,
  readTaxonomyRegistry,
  removeName,
  removeTaxonomy,
  renameName,
  renameTaxonomy,
  serializePostSource,
  serializeTaxonomyRegistry,
  TAXONOMY_PATH,
  validateTaxonomyName,
  writeTaxonomyFile,
  type TaxonomyRegistry,
} from "@/lib/content/taxonomy";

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

describe("readTaxonomyRegistry", () => {
  it("空文件、null 与缺 key 都返回空数组", () => {
    expect(readTaxonomyRegistry("")).toEqual({ categories: [], tags: [] });
    expect(readTaxonomyRegistry(null)).toEqual({ categories: [], tags: [] });
    expect(readTaxonomyRegistry("null\n")).toEqual({ categories: [], tags: [] });
    expect(readTaxonomyRegistry("categories:\ntags:\n")).toEqual({ categories: [], tags: [] });
    expect(readTaxonomyRegistry("tags:\n  - Hexo\n")).toEqual({ categories: [], tags: ["Hexo"] });
  });

  it("兼容字符串并去重保序", () => {
    const source = ["categories:", "  - 技术", "  - 生活", "  - 技术", "tags: Hexo"].join("\n");
    expect(readTaxonomyRegistry(source)).toEqual({ categories: ["技术", "生活"], tags: ["Hexo"] });
  });

  it("忽略空值与非法结构", () => {
    expect(readTaxonomyRegistry("categories:\n  - ''\n  - '  '\ntags: []\n")).toEqual({ categories: [], tags: [] });
    expect(readTaxonomyRegistry("- 技术\n- 生活\n")).toEqual({ categories: [], tags: [] });
  });

  it("格式错误时抛中文错误", () => {
    expect(() => readTaxonomyRegistry("categories: [技术\n")).toThrow(/注册表格式无法解析/);
  });
});

describe("serializeTaxonomyRegistry", () => {
  it("固定键顺序并保持往返一致", () => {
    const registry: TaxonomyRegistry = { categories: ["技术", "生活"], tags: ["Hexo", "前端"] };
    const source = serializeTaxonomyRegistry(registry);
    expect(source.indexOf("categories:")).toBeLessThan(source.indexOf("tags:"));
    expect(readTaxonomyRegistry(source)).toEqual(registry);
  });

  it("空词表往返一致", () => {
    expect(readTaxonomyRegistry(serializeTaxonomyRegistry({ categories: [], tags: [] }))).toEqual({ categories: [], tags: [] });
  });

  it("写出时去掉重复项", () => {
    expect(readTaxonomyRegistry(serializeTaxonomyRegistry({ categories: ["技术", "技术"], tags: [] })).categories).toEqual(["技术"]);
  });
});

describe("词表增删改", () => {
  const registry: TaxonomyRegistry = { categories: ["技术"], tags: ["Hexo", "前端"] };

  it("addName 追加并返回 unchanged: false", () => {
    const result = addName(registry, "tags", "  随笔  ");
    expect(result.unchanged).toBe(false);
    expect(result.registry.tags).toEqual(["Hexo", "前端", "随笔"]);
    expect(registry.tags).toEqual(["Hexo", "前端"]);
  });

  it("addName 已存在时标记 unchanged 且不重复", () => {
    expect(addName(registry, "tags", "Hexo")).toEqual({ registry, unchanged: true });
    expect(addName(registry, "categories", "技术").registry.categories).toEqual(["技术"]);
  });

  it("addName 非法名称抛中文错误", () => {
    expect(() => addName(registry, "tags", "  ")).toThrow("名称不能为空。");
    expect(() => addName(registry, "tags", "#前端")).toThrow("名称不能以特殊符号开头或结尾。");
  });

  it("removeName 只删除匹配项", () => {
    const result = removeName(registry, "tags", "前端");
    expect(result.removed).toBe(true);
    expect(result.registry.tags).toEqual(["Hexo"]);
    expect(result.registry.categories).toEqual(["技术"]);
    expect(removeName(registry, "tags", "不存在")).toEqual({ registry, removed: false });
  });

  it("renameName 替换后去重", () => {
    const result = renameName({ categories: [], tags: ["Hexo", "博客", "前端"] }, "tags", "Hexo", "博客");
    expect(result.changed).toBe(true);
    expect(result.registry.tags).toEqual(["博客", "前端"]);
  });

  it("renameName 名称不存在或新旧相同时不变化", () => {
    expect(renameName(registry, "tags", "Hexo", "Hexo")).toEqual({ registry, changed: false });
    expect(renameName(registry, "tags", "不存在", "目标")).toEqual({ registry, changed: false });
  });
});

describe("buildTaxonomyView", () => {
  const posts = [
    { id: "a", title: "A", data: { categories: "技术", tags: ["Hexo"] } },
    { id: "b", title: "B", data: { categories: ["技术"], tags: ["Hexo", "随笔"] } },
  ];

  it("注册表条目并入结果，未被使用时 count 为 0", () => {
    const view = buildTaxonomyView(posts, { categories: ["技术", "生活"], tags: ["Hexo", "未使用"] });
    expect(view.categories.map((item) => [item.name, item.count, item.inRegistry])).toEqual([["技术", 2, true], ["生活", 0, true]]);
    expect(view.tags.map((item) => [item.name, item.count, item.inRegistry])).toEqual([["Hexo", 2, true], ["随笔", 1, false], ["未使用", 0, true]]);
    expect(view.categories[1].posts).toEqual([]);
    expect(view.categories[0].posts).toEqual([{ id: "a", title: "A" }, { id: "b", title: "B" }]);
  });

  it("没有文章与词表时返回空列表", () => {
    expect(buildTaxonomyView([], { categories: [], tags: [] })).toEqual({ categories: [], tags: [] });
  });
});

describe("注册表文件读写", () => {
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

  it("文件不存在时按空词表处理", async () => {
    const { client } = fakeClient({});
    expect(await readTaxonomyFile(client)).toEqual({ registry: { categories: [], tags: [] }, sha: null });
  });

  it("写入 taxonomy.yml 并带上已有 sha", async () => {
    const { client, writes } = fakeClient({ [TAXONOMY_PATH]: { content: "categories: []\ntags: []\n", sha: "old-sha" } });
    const result = await writeTaxonomyFile(client, { categories: ["技术"], tags: ["Hexo"] });
    expect(writes).toEqual([{ path: "site/source/_data/taxonomy.yml", message: "content: update taxonomy registry", sha: "old-sha" }]);
    expect(result.registry).toEqual({ categories: ["技术"], tags: ["Hexo"] });
    expect(result.sha).toBe("new-sha");
  });

  it("文件不存在时不传 sha", async () => {
    const { client, writes } = fakeClient({});
    await writeTaxonomyFile(client, { categories: ["技术"], tags: [] });
    expect(writes[0].sha).toBeUndefined();
  });
});
