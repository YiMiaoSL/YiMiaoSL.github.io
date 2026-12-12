import { describe, expect, it } from "vitest";
import { articlePath, articlePermalink, isSafeArticleId, isSafeSlug, parseArticle, serializeArticle, uniqueArticleId, type ArticleInput } from "@/lib/content/article";

const draft: ArticleInput = {
  title: "第一篇中文文章",
  slug: "你好世界",
  permalink: "2026/12/11/你好世界/",
  date: "2026-12-11 10:20:30",
  updated: "2026-12-11 10:20:30",
  tags: ["生活", "测试"],
  categories: ["随笔"],
  cover: "/uploads/2026/12/cover.webp",
  top: true,
  description: "一篇用于测试的草稿",
  published: false,
  content: "# 标题\n\n正文 **加粗**，front matter 往返不能丢失。",
};

describe("文章 front matter", () => {
  it("序列化与解析往返保留内容和草稿状态", () => {
    const article = parseArticle("post-20261211", serializeArticle(draft), "sha-1");
    expect(article).toEqual({ ...draft, id: "post-20261211", sha: "sha-1" });
  });

  it("兼容缺少 published 的旧文章并默认发布", () => {
    const article = parseArticle("hello", "---\ntitle: Hello\ndate: 2026-01-02\n---\n正文");
    expect(article.published).toBe(true);
    expect(article.slug).toBe("hello");
  });

  it("生成安全、稳定且去重的 ASCII ID", () => {
    expect(uniqueArticleId("Hello, World!", draft.date, [])).toBe("hello-world");
    expect(uniqueArticleId("你好", draft.date, ["post-20261211"])).toBe("post-20261211-2");
    expect(articlePath("hello-world")).toBe("site/source/_posts/hello-world.md");
    expect(isSafeArticleId("../secret")).toBe(false);
    expect(() => articlePath("../secret")).toThrow();
  });

  it("允许中文 slug，拒绝路径穿越和控制符", () => {
    expect(isSafeSlug("中文 标题")).toBe(true);
    expect(isSafeSlug("../secret")).toBe(false);
    expect(isSafeSlug("a/b")).toBe(false);
    expect(isSafeSlug("bad\u0000slug")).toBe(false);
    expect(articlePermalink(draft)).toBe("/2026/12/11/%E4%BD%A0%E5%A5%BD%E4%B8%96%E7%95%8C/");
  });

  it("保存时始终写入 permalink，避免改标题后旧链接失效", () => {
    const generated = serializeArticle({ ...draft, permalink: undefined });
    expect(parseArticle("generated", generated).permalink).toBe("2026/12/11/你好世界/");
  });

  it("把带时区的日期转换为上海时间，避免日期偏一天", () => {
    const generated = serializeArticle({ ...draft, permalink: undefined, date: "2024-05-23T01:20:22.000Z", updated: "" });
    const parsed = parseArticle("legacy", generated);
    expect(parsed.date).toBe("2024-05-23 09:20:22");
    expect(parsed.permalink).toBe("2024/05/23/你好世界/");
  });
});
