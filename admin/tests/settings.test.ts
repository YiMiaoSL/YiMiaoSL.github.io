import { describe, expect, it } from "vitest";
import YAML from "yaml";
import { emptySettings, readSettings, writeSettings } from "@/lib/content/settings";

const siteFixture = "title: Old\ncustom: keep\nplugins:\n  - test\n";
const themeFixture = [
  "custom_theme: untouched",
  "brand:",
  "  avatar: old.png",
  "  favicon: old.ico",
  "  other: keep",
  "nav:",
  "  - label: 旧导航",
  "    path: /old",
  "hero:",
  "  enable: false",
  "  title: 旧标题",
  "  subtitle: 旧副标题",
].join("\n");

describe("站点设置", () => {
  it("只更新允许字段并保留其他 YAML 键", () => {
    const settings = structuredClone(emptySettings);
    settings.site.title = "一新标题";
    settings.appearance.avatar = "/uploads/avatar.png";
    settings.appearance.menu = { 首页: "/", 更多: { 归档: "/archives/", 标签: "/tags/" } };
    settings.appearance.social = [{ icon: "fab fa-github", url: "https://github.com/YiMiaoSL" }];
    settings.appearance.homeTop = { enable: true, title: "你好", subTitle: "世界" };
    settings.comments.use = ["Giscus"];
    settings.comments.giscus = {
      repo: "YiMiaoSL/YiMiaoSL.github.io",
      repo_id: "R_kgDOL_ZHZQ",
      category_id: "DIC_kwDOL_ZHZc4DNQ7H",
      option: "data-mapping: pathname\ndata-category: Announcements",
    };
    const output = writeSettings(siteFixture, themeFixture, settings);
    const site = YAML.parse(output.siteSource);
    const theme = YAML.parse(output.themeSource);
    expect(site).toMatchObject({ title: "一新标题", custom: "keep", plugins: ["test"] });
    expect(theme.custom_theme).toBe("untouched");
    expect(theme.brand.other).toBe("keep");
    expect(theme.nav).toEqual([
      { label: "首页", path: "/" },
      { label: "更多", items: [{ label: "归档", path: "/archives/" }, { label: "标签", path: "/tags/" }] },
    ]);
    expect(theme.hero).toEqual({ enable: true, title: "你好", subtitle: "世界" });
    expect(theme.comments.use).toEqual(["Giscus"]);
    expect(theme.giscus.option).toEqual({ "data-mapping": "pathname", "data-category": "Announcements" });
    expect(readSettings(output.siteSource, output.themeSource)).toEqual(settings);
  });

  it("在 nav 列表与嵌套映射之间双向转换", () => {
    const themeSource = [
      "nav:",
      "  - label: 首页",
      "    path: /",
      "  - label: 更多",
      "    items:",
      "      - label: 归档",
      "        path: /archives/",
      "      - label: 标签",
      "        path: /tags/",
    ].join("\n");
    const read = readSettings("", themeSource);
    expect(read.appearance.menu).toEqual({ 首页: "/", 更多: { 归档: "/archives/", 标签: "/tags/" } });
    const written = writeSettings("", themeSource, read);
    expect(YAML.parse(written.themeSource).nav).toEqual([
      { label: "首页", path: "/" },
      { label: "更多", items: [{ label: "归档", path: "/archives/" }, { label: "标签", path: "/tags/" }] },
    ]);
  });

  it("映射键顺序决定 nav 顺序", () => {
    const settings = structuredClone(emptySettings);
    settings.appearance.menu = { 归档: "/archives/", 关于: { 关于我: "/about/", 留言: "/message/" }, 首页: "/" };
    const written = writeSettings("", "", settings);
    expect(YAML.parse(written.themeSource).nav).toEqual([
      { label: "归档", path: "/archives/" },
      { label: "关于", items: [{ label: "关于我", path: "/about/" }, { label: "留言", path: "/message/" }] },
      { label: "首页", path: "/" },
    ]);
    expect(readSettings("", written.themeSource).appearance.menu).toEqual(settings.appearance.menu);
  });

  it("hero 键映射到 homeTop 并保留其他键", () => {
    const read = readSettings("", "hero:\n  enable: false\n  title: 你好\n  subtitle: 世界\nextra: 1\n");
    expect(read.appearance.homeTop).toEqual({ enable: false, title: "你好", subTitle: "世界" });
    read.appearance.homeTop = { enable: true, title: "改后标题", subTitle: "改后副标题" };
    const parsed = YAML.parse(writeSettings("", "hero:\n  enable: false\nextra: 1\n", read).themeSource);
    expect(parsed.hero).toEqual({ enable: true, title: "改后标题", subtitle: "改后副标题" });
    expect(parsed.extra).toBe(1);
  });

  it("giscus option 以 YAML 对象往返并保留校验", () => {
    const settings = structuredClone(emptySettings);
    settings.comments.giscus.repo = "YiMiaoSL/YiMiaoSL.github.io";
    settings.comments.giscus.option = "data-mapping: pathname\ndata-category: Announcements";
    const output = writeSettings("", "", settings);
    expect(YAML.parse(output.themeSource).giscus.option).toEqual({ "data-mapping": "pathname", "data-category": "Announcements" });
    const option = readSettings("", output.themeSource).comments.giscus.option;
    expect(typeof option).toBe("string");
    expect(YAML.parse(option)).toEqual({ "data-mapping": "pathname", "data-category": "Announcements" });
    const invalid = structuredClone(emptySettings);
    invalid.comments.giscus.option = "just-a-string";
    expect(() => writeSettings("", "", invalid)).toThrow("Giscus option 必须是 YAML 键值对象");
  });

  it("主题配置缺失时返回默认值并可创建文件", () => {
    const defaults = readSettings("", "");
    expect(defaults.site.timezone).toBe("Asia/Shanghai");
    expect(defaults.appearance).toEqual({ avatar: "", favicon: "", menu: {}, social: [], homeTop: { enable: true, title: "", subTitle: "" } });
    expect(defaults.comments).toEqual({ use: [], giscus: { repo: "", repo_id: "", category_id: "", option: "" } });
    const created = writeSettings("", "", structuredClone(emptySettings));
    expect(YAML.parse(created.siteSource)).toEqual({ title: "", subtitle: "", description: "", author: "", timezone: "Asia/Shanghai" });
    expect(YAML.parse(created.themeSource)).toEqual({
      brand: { avatar: "", favicon: "" },
      nav: [],
      social: {},
      hero: { enable: true, title: "", subtitle: "" },
      comments: { use: [] },
      giscus: { repo: "", repo_id: "", category_id: "", option: "" },
    });
  });
});
