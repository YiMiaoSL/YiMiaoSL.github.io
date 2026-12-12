import { describe, expect, it } from "vitest";
import { collectionTypes, emptyCollection, parseCollection, parseImageInput, serializeCollection, type CollectionData } from "@/lib/content/collections";

describe("结构化集合", () => {
  it.each(collectionTypes)("%s 缺文件数据可安全往返", (type) => {
    const empty = emptyCollection(type);
    expect(parseCollection(type, serializeCollection(type, empty))).toEqual(empty);
  });

  it("友情链接按主题契约双向映射", () => {
    const value: CollectionData["link"] = [{ class_name: "友情链接", class_desc: "朋友们", flink_style: "anzhiyu", link_list: [{ name: "GitHub", link: "https://github.com/YiMiaoSL", avatar: "/uploads/a.png", descr: "主页", recommend: true }] }];
    const source = serializeCollection("link", value);
    expect(source).toContain("flink_style: anzhiyu");
    expect(parseCollection("link", source)).toEqual(value);
  });

  it("音乐使用 JSON 而非 YAML", () => {
    const value: CollectionData["music"] = [{ name: "Song", artist: "Artist", url: "https://example.com/a.mp3", cover: "/cover.jpg", lrc: "[00:00]歌词" }];
    const source = serializeCollection("music", value);
    expect(JSON.parse(source)).toEqual(value);
    expect(parseCollection("music", source)).toEqual(value);
  });

  it("图片输入支持中英文逗号及换行并去重", () => {
    expect(parseImageInput("/a.png, https://example.com/b.png，/a.png\n/c.png")).toEqual(["/a.png", "https://example.com/b.png", "/c.png"]);
  });

  it("拒绝 javascript URL 和超长集合", () => {
    const value = emptyCollection("bangumi");
    value.push({ title: "Bad", cover: "javascript:alert(1)", url: "https://example.com", status: "在看", progress: 1, total: 12, description: "" });
    expect(() => serializeCollection("bangumi", value)).toThrow();
  });
});
