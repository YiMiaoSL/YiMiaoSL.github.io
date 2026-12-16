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

const yaml = (...lines: string[]) => lines.join("\n");

describe("站点真实配置兼容", () => {
  it("空值与 null 归一为空串", () => {
    const essay = parseCollection("essay", yaml(
      "- title: 闲言碎语",
      "  subTitle: 记录一些即时想法",
      "  tips: 简短的想法与生活片段",
      "  buttonLink: /about/",
      "  buttonText: 关于我",
      "  limit: 10",
      "  top_background:",
      "  essay_list: []",
    ));
    expect(essay[0].top_background).toBe("");

    const equipment = parseCollection("equipment", yaml(
      "- class_name: 我的装备",
      "  description: 记录日常使用的装备",
      "  tip: 装备清单持续整理中",
      "  top_background: null",
      "  good_things: []",
    ));
    expect(equipment[0].top_background).toBe("");
    expect(equipment[0].good_things).toHaveLength(1);
    expect(equipment[0].good_things[0].equipment_list).toEqual([]);

    const album = parseCollection("album", yaml(
      "- class_name: 日常",
      "  description: 日常相册",
      "  path_name: /album/daily/",
      "  cover:",
      "  top_background: null",
      "  type: 2",
      "  album_list: []",
    ));
    expect(album[0].cover).toBe("");
    expect(album[0].top_background).toBe("");
    expect(album[0].class_name).toBe("日常");
  });

  it("按钮链接允许站内其它页面", () => {
    const page = parseCollection("essay", yaml(
      "- title: 闲言碎语",
      "  subTitle: 记录一些即时想法",
      "  tips: 简短的想法与生活片段",
      "  buttonLink: /about/",
      "  buttonText: 关于我",
      "  limit: 10",
      "  top_background:",
      "  essay_list: []",
    ))[0];
    expect(page.buttonLink).toBe("/about/");
    expect(page.title).toBe("闲言碎语");
    expect(page.buttonText).toBe("关于我");
  });

  it("友链样式与类名可自由配置", () => {
    const [anzhiyu] = parseCollection("link", yaml(
      "- class_name: 友情链接",
      "  class_desc: 欢迎交换友链。",
      "  flink_style: anzhiyu",
      "  link_list: []",
    ));
    expect(anzhiyu.flink_style).toBe("anzhiyu");
    expect(anzhiyu.class_desc).toBe("欢迎交换友链。");

    const [custom] = parseCollection("link", yaml(
      "- class_name: 常来往的朋友",
      "  class_desc: 自定义分组说明",
      "  flink_style: classic",
      "  link_list:",
      "    - name: GitHub",
      "      link: https://github.com/YiMiaoSL",
      "      avatar:",
      "      descr: 主页",
      "      recommend: \"true\"",
    ));
    expect(custom.class_name).toBe("常来往的朋友");
    expect(custom.flink_style).toBe("classic");
    expect(custom.link_list[0].recommend).toBe(true);
    expect(custom.link_list[0].avatar).toBe("");
  });

  it("允许多个分组", () => {
    const groups = parseCollection("link", yaml(
      "- class_name: 友情链接",
      "  class_desc: 第一组",
      "  flink_style: anzhiyu",
      "  link_list: []",
      "- class_name: 朋友们",
      "  class_desc: 第二组",
      "  flink_style: anzhiyu",
      "  link_list: []",
    ));
    expect(groups).toHaveLength(2);
    expect(groups[1].class_desc).toBe("第二组");
  });

  it.each(["link", "essay", "equipment", "album"] as const)("%s 空数组补一份默认分组", (type) => {
    const parsed = parseCollection(type, "[]");
    expect(parsed).toEqual(emptyCollection(type));
    expect(parsed).toHaveLength(1);
  });

  it("数字字符串归一为 number", () => {
    const [page] = parseCollection("essay", yaml(
      "- title: 闲言碎语",
      "  subTitle: 记录一些即时想法",
      "  tips: 简短的想法与生活片段",
      "  buttonLink: /about/",
      "  buttonText: 关于我",
      "  limit: \"10\"",
      "  top_background:",
      "  essay_list: []",
    ));
    expect(page.limit).toBe(10);
    expect(typeof page.limit).toBe("number");
  });

  it("相册类型支持 1 和 2", () => {
    const [one] = parseCollection("album", yaml(
      "- class_name: 日常",
      "  description: 日常相册",
      "  path_name: /album/daily/",
      "  cover:",
      "  top_background:",
      "  type: 1",
      "  album_list: []",
    ));
    expect(one.type).toBe(1);
    const [two] = parseCollection("album", serializeCollection("album", [one]));
    expect(two.type).toBe(1);
  });

  it("非法相册路径报可读错误", () => {
    expect(() => parseCollection("album", yaml(
      "- class_name: 日常",
      "  description: 日常相册",
      "  path_name: /daily/",
      "  cover:",
      "  top_background:",
      "  type: 2",
      "  album_list: []",
    ))).toThrow(/相册路径必须以 \/album\/ 开头并以 \/ 结尾/);
  });

  it("序列化后再解析结果一致", () => {
    const source = yaml(
      "- class_name: 日常",
      "  description: 日常相册",
      "  path_name: /album/daily/",
      "  cover:",
      "  top_background:",
      "  type: 2",
      "  album_list:",
      "    - content: 傍晚的江边",
      "      date: 2026-12-11 20:00:00",
      "      image:",
      "        - /uploads/2026/12/a.jpg",
      "      address: 江边",
      "      from: 相册",
      "      link:",
    );
    const first = parseCollection("album", source);
    const serialized = serializeCollection("album", first);
    expect(parseCollection("album", serialized)).toEqual(first);
    expect(serialized).toContain("path_name: /album/daily/");
  });
});
