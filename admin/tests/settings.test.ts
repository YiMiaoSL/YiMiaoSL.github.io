import { describe, expect, it } from "vitest";
import YAML from "yaml";
import { emptySettings, readSettings, writeSettings } from "@/lib/content/settings";

describe("站点设置", () => {
  it("只更新允许字段并保留其他 YAML 键", () => {
    const settings = structuredClone(emptySettings);
    settings.site.title = "一新标题";
    settings.appearance.menu = [{ name: "首页", url: "/", icon: "fas fa-home" }];
    settings.appearance.social = [{ icon: "fab fa-github", url: "https://github.com/YiMiaoSL" }];
    settings.comments.use = ["Giscus"];
    settings.comments.giscus = {
      repo: "YiMiaoSL/YiMiaoSL.github.io",
      repo_id: "R_kgDOL_ZHZQ",
      category_id: "DIC_kwDOL_ZHZc4DNQ7H",
      option: "data-mapping: pathname\ndata-category: Announcements",
    };
    const output = writeSettings("title: Old\ncustom: keep\nplugins:\n  - test\n", "menu:\n  旧导航: /old\ncustom_theme: untouched\navatar:\n  img: old.png\n  other: yes\n", settings);
    const site = YAML.parse(output.siteSource);
    const theme = YAML.parse(output.themeSource);
    expect(site).toMatchObject({ title: "一新标题", custom: "keep", plugins: ["test"] });
    expect(theme.custom_theme).toBe("untouched");
    expect(theme.avatar.other).toBe("yes");
    expect(theme.menu).toEqual({ 首页: "/ || fas fa-home" });
    expect(theme.comments.use).toEqual(["Giscus"]);
    expect(theme.giscus.option).toEqual({ "data-mapping": "pathname", "data-category": "Announcements" });
    expect(readSettings(output.siteSource, output.themeSource)).toEqual(settings);
  });
});
