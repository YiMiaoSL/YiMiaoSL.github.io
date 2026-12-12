"use client";

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Info, LoaderCircle, Plus, Save, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { emptySettings, type Settings } from "@/lib/content/settings";
import { ErrorMessage, Loading, SuccessMessage } from "@/components/Feedback";
import ImageUpload from "@/components/ImageUpload";

type Section = "site" | "appearance" | "comments";
type Shas = { site: string | null; theme: string | null };

export default function SettingsManager() {
  const [settings, setSettings] = useState<Settings>(() => structuredClone(emptySettings));
  const [shas, setShas] = useState<Shas>({ site: null, theme: null });
  const [section, setSection] = useState<Section>("site");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const result = await apiFetch<{ settings: Settings; shas: Shas }>("/api/settings"); setSettings(result.settings); setShas(result.shas); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "设置加载失败"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  function updateSite(key: keyof Settings["site"], value: string) { setSettings((current) => ({ ...current, site: { ...current.site, [key]: value } })); }
  function updateAppearance(patch: Partial<Settings["appearance"]>) { setSettings((current) => ({ ...current, appearance: { ...current.appearance, ...patch } })); }
  function updateComments(patch: Partial<Settings["comments"]>) { setSettings((current) => ({ ...current, comments: { ...current.comments, ...patch } })); }
  function updateGiscus(key: keyof Settings["comments"]["giscus"], value: string) { setSettings((current) => ({ ...current, comments: { ...current.comments, giscus: { ...current.comments.giscus, [key]: value } } })); }
  const menuEntries = Object.entries(settings.appearance.menu) as Array<[string, string | Record<string, string>]>;
  function commitMenu(entries: Array<[string, string | Record<string, string>]>) { updateAppearance({ menu: Object.fromEntries(entries) }); }
  function addMenuItem() {
    let name = "新导航";
    for (let index = 2; name in settings.appearance.menu; index += 1) name = `新导航 ${index}`;
    commitMenu([...menuEntries, [name, "/"]]);
  }
  function updateMenuLabel(index: number, name: string) { commitMenu(menuEntries.map((entry, i) => i === index ? [name, entry[1]] : entry)); }
  function updateMenuPath(index: number, url: string) { commitMenu(menuEntries.map((entry, i) => i === index ? [entry[0], url] : entry)); }
  function removeMenu(index: number) { commitMenu(menuEntries.filter((_, i) => i !== index)); }
  function addMenuChild(index: number) {
    const value = menuEntries[index]?.[1];
    if (!value || typeof value === "string") return;
    let name = "子项";
    for (let child = 2; name in value; child += 1) name = `子项 ${child}`;
    commitMenu(menuEntries.map((entry, i) => i === index ? [entry[0], { ...value, [name]: "/" }] : entry));
  }
  function updateMenuChild(index: number, childIndex: number, patch: { name?: string; url?: string }) {
    const value = menuEntries[index]?.[1];
    if (!value || typeof value === "string") return;
    const children = Object.entries(value);
    const [name, url] = children[childIndex];
    children[childIndex] = [patch.name ?? name, patch.url ?? url];
    commitMenu(menuEntries.map((entry, i) => i === index ? [entry[0], Object.fromEntries(children)] : entry));
  }
  function removeMenuChild(index: number, childIndex: number) {
    const value = menuEntries[index]?.[1];
    if (!value || typeof value === "string") return;
    const children = Object.entries(value).filter((_, i) => i !== childIndex);
    commitMenu(menuEntries.map((entry, i) => i === index ? [entry[0], Object.fromEntries(children)] : entry));
  }
  async function save() {
    setSaving(true); setError(""); setNotice("");
    try {
      const result = await apiFetch<{ settings: Settings; shas: Shas }>("/api/settings", { method: "PUT", body: JSON.stringify({ settings, shas }) });
      setSettings(result.settings); setShas(result.shas); setNotice("站点设置已保存。其他 YAML 配置键保持不变。");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "设置保存失败"); }
    finally { setSaving(false); }
  }

  if (loading) return <Loading label="正在读取站点 YAML 配置…" />;
  return <>
    <ErrorMessage message={error} /><SuccessMessage message={notice} />
    <div className="settings-nav" role="tablist"><button className={section === "site" ? "active" : ""} onClick={() => setSection("site")}>站点资料</button><button className={section === "appearance" ? "active" : ""} onClick={() => setSection("appearance")}>外观与导航</button><button className={section === "comments" ? "active" : ""} onClick={() => setSection("comments")}>Giscus 评论</button></div>
    {section === "site" && <section className="card form-section"><h2 className="form-section-title">基础资料</h2><div className="form-grid"><div className="field"><label>站点标题</label><input value={settings.site.title} onChange={(event) => updateSite("title", event.target.value)} placeholder="我的博客" /></div><div className="field"><label>副标题</label><input value={settings.site.subtitle} onChange={(event) => updateSite("subtitle", event.target.value)} /></div><div className="field"><label>作者</label><input value={settings.site.author} onChange={(event) => updateSite("author", event.target.value)} /></div><div className="field"><label>时区</label><input value={settings.site.timezone} onChange={(event) => updateSite("timezone", event.target.value)} placeholder="Asia/Shanghai" /></div><div className="field field-full"><label>站点描述</label><textarea value={settings.site.description} onChange={(event) => updateSite("description", event.target.value)} /></div></div><div className="notice" style={{ marginTop: 20 }}><Info size={17} /><span>这里仅修改 _config.yml 中的 title、subtitle、description、author 和 timezone，不会覆盖主题、插件或部署配置。</span></div></section>}
    {section === "appearance" && <>
      <section className="card form-section"><h2 className="form-section-title">品牌与首页</h2><div className="form-grid"><ImageUpload label="头像（brand.avatar）" value={settings.appearance.avatar} onChange={(avatar) => updateAppearance({ avatar })} /><ImageUpload label="网站图标（brand.favicon）" value={settings.appearance.favicon} onChange={(favicon) => updateAppearance({ favicon })} /><div className="field field-full"><label className="checkbox-field"><input type="checkbox" checked={settings.appearance.homeTop.enable} onChange={(event) => updateAppearance({ homeTop: { ...settings.appearance.homeTop, enable: event.target.checked } })} /><span><strong>启用首页顶部区域</strong><small>hero.enable</small></span></label></div><div className="field"><label>首页主标题（hero.title）</label><input value={settings.appearance.homeTop.title} onChange={(event) => updateAppearance({ homeTop: { ...settings.appearance.homeTop, title: event.target.value } })} /></div><div className="field"><label>首页副标题（hero.subtitle）</label><input value={settings.appearance.homeTop.subTitle} onChange={(event) => updateAppearance({ homeTop: { ...settings.appearance.homeTop, subTitle: event.target.value } })} /></div></div></section>
      <section className="card form-section"><div className="section-heading"><div><h2 className="form-section-title" style={{ border: 0, padding: 0, margin: 0 }}>导航菜单</h2><p>保存为 nav 列表：单项填地址，分组填子项</p></div><button className="button button-secondary button-small" onClick={addMenuItem}><Plus size={15} />添加导航</button></div><div className="record-list">{menuEntries.map(([name, value], index) => <div className="record-card" key={index}><div className="record-heading"><span className="record-number">{index + 1}</span><strong>{name || "新导航"}{typeof value === "string" ? "" : "（分组）"}</strong><button className="icon-button text-danger" onClick={() => removeMenu(index)}><Trash2 size={15} /></button></div><div className="form-grid"><div className="field"><label>显示名称</label><input value={name} onChange={(event) => updateMenuLabel(index, event.target.value)} /></div>{typeof value === "string" && <div className="field"><label>链接地址</label><input value={value} onChange={(event) => updateMenuPath(index, event.target.value)} placeholder="/archives/" /></div>}</div>{typeof value !== "string" && <div className="form-grid" style={{ marginTop: 12 }}>{Object.entries(value).map(([childName, childUrl], childIndex) => <div className="field field-full" key={childIndex}><label>子项 {childIndex + 1}</label><div className="image-input-row" style={{ margin: 0 }}><input value={childName} onChange={(event) => updateMenuChild(index, childIndex, { name: event.target.value })} placeholder="归档" /><input value={childUrl} onChange={(event) => updateMenuChild(index, childIndex, { url: event.target.value })} placeholder="/archives/" /><button className="icon-button text-danger" onClick={() => removeMenuChild(index, childIndex)}><Trash2 size={15} /></button></div></div>)}<div className="field"><button className="button button-secondary button-small" onClick={() => addMenuChild(index)}><Plus size={15} />添加子项</button></div></div>}</div>)}</div></section>
      <section className="card form-section"><div className="section-heading"><div><h2 className="form-section-title" style={{ border: 0, padding: 0, margin: 0 }}>社交链接</h2><p>图标 class 作为键，链接作为值</p></div><button className="button button-secondary button-small" onClick={() => updateAppearance({ social: [...settings.appearance.social, { icon: "", url: "" }] })}><Plus size={15} />添加社交链接</button></div><div className="record-list">{settings.appearance.social.map((item, index) => <div className="record-card" key={index}><div className="form-grid"><div className="field"><label>图标 class</label><input value={item.icon} onChange={(event) => updateAppearance({ social: settings.appearance.social.map((entry, i) => i === index ? { ...entry, icon: event.target.value } : entry) })} placeholder="fab fa-github" /></div><div className="field"><label>链接</label><div className="image-input-row" style={{ margin: 0 }}><input value={item.url} onChange={(event) => updateAppearance({ social: settings.appearance.social.map((entry, i) => i === index ? { ...entry, url: event.target.value } : entry) })} /><button className="icon-button text-danger" onClick={() => updateAppearance({ social: settings.appearance.social.filter((_, i) => i !== index) })}><Trash2 size={15} /></button></div></div></div></div>)}</div></section>
    </>}
    {section === "comments" && <section className="card form-section"><h2 className="form-section-title">Giscus 评论设置</h2><div className="notice" style={{ marginBottom: 20 }}><Info size={18} /><span>repo_id 与 category_id 请在 <a href="https://giscus.app/zh-CN" target="_blank" rel="noreferrer">giscus.app<ExternalLink size={12} /></a> 按指引获取。目标仓库必须是公开仓库、启用 Discussions，并安装 Giscus App。</span></div><div className="field" style={{ marginBottom: 18 }}><label className="checkbox-field"><input type="checkbox" checked={settings.comments.use.includes("Giscus")} onChange={(event) => updateComments({ use: event.target.checked ? ["Giscus"] : [] })} /><span><strong>使用 Giscus 评论</strong><small>关闭后 comments.use 保存为空数组</small></span></label></div><div className="form-grid"><div className="field"><label>仓库（owner/repo）</label><input value={settings.comments.giscus.repo} onChange={(event) => updateGiscus("repo", event.target.value)} placeholder="YiMiaoSL/YiMiaoSL.github.io" /></div><div className="field"><label>repo_id</label><input value={settings.comments.giscus.repo_id} onChange={(event) => updateGiscus("repo_id", event.target.value)} /></div><div className="field field-full"><label>category_id</label><input value={settings.comments.giscus.category_id} onChange={(event) => updateGiscus("category_id", event.target.value)} /></div><div className="field field-full"><label>附加 option</label><textarea value={settings.comments.giscus.option} onChange={(event) => updateGiscus("option", event.target.value)} placeholder="保持为空，或填写主题所需的 option 字符串" /></div></div></section>}
    <div className="sticky-actions"><span className="muted small spacer">配置文件：_config.yml · _config.fuyu.yml</span><button className="button button-primary" onClick={save} disabled={saving}>{saving ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />}{saving ? "正在保存" : "保存全部设置"}</button></div>
  </>;
}
