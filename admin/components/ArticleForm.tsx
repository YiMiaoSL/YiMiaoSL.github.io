"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowLeft, Check, ExternalLink, Eye, LoaderCircle, Plus, Save } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { articlePermalink, normalizeSeriesOrder, type Article, type ArticleInput } from "@/lib/content/article";
import type { SeriesItem } from "@/lib/content/series";
import type { TaxonomyEntry, TaxonomyKind } from "@/lib/content/taxonomy";
import { Empty, ErrorMessage, Loading, SuccessMessage } from "@/components/Feedback";
import ImageUpload from "@/components/ImageUpload";
import { env } from "@/lib/env";

function localNow() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 19).replace("T", " ");
}
function inputDate(value: string) { return value ? value.slice(0, 16).replace(" ", "T") : ""; }
function storedDate(value: string) { return value ? `${value.replace("T", " ").slice(0, 16)}:00` : ""; }
function initialArticle(): ArticleInput { const now = localNow(); return { title: "", slug: "", date: now, updated: now, tags: [], categories: [], series: "", seriesOrder: "", cover: "", top: false, description: "", published: false, content: "" }; }

export default function ArticleForm({ id }: { id?: string }) {
  const [currentId, setCurrentId] = useState(id);
  const [article, setArticle] = useState<ArticleInput>(initialArticle);
  const [sha, setSha] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [seriesList, setSeriesList] = useState<SeriesItem[]>([]);
  const [taxonomyOptions, setTaxonomyOptions] = useState<{ categories: string[]; tags: string[] }>({ categories: [], tags: [] });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadSeries = useCallback(async () => {
    // 合集列表只是辅助选项，读取失败时降级为空列表，不影响文章编辑与保存。
    try { const result = await apiFetch<{ series: SeriesItem[] }>("/api/series"); setSeriesList(result.series); }
    catch { setSeriesList([]); }
  }, []);
  useEffect(() => { void loadSeries(); }, [loadSeries]);

  // 分类与标签改成从词表勾选：读取失败时降级为空列表，文章里已有的值仍会作为选项展示。
  const loadTaxonomy = useCallback(async () => {
    try {
      const result = await apiFetch<{ categories: TaxonomyEntry[]; tags: TaxonomyEntry[] }>("/api/taxonomy");
      setTaxonomyOptions({ categories: result.categories.map((item) => item.name), tags: result.tags.map((item) => item.name) });
    } catch { setTaxonomyOptions({ categories: [], tags: [] }); }
  }, []);
  useEffect(() => { void loadTaxonomy(); }, [loadTaxonomy]);

  async function createTaxonomy(kind: TaxonomyKind, name: string) {
    try {
      await apiFetch(`/api/taxonomy/${kind}`, { method: "POST", body: JSON.stringify({ action: "create", name }) });
    } catch (cause) {
      // 词表里已经有同名条目时按成功处理，直接勾选即可。
      if (!(cause instanceof Error) || !cause.message.includes("已在词表中")) throw cause;
    }
    setTaxonomyOptions((current) => ({ ...current, [kind]: current[kind].includes(name) ? current[kind] : [...current[kind], name] }));
  }

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true); setError("");
    try {
      const result = await apiFetch<{ article: Article }>(`/api/articles/${id}`);
      const { id: savedId, sha: savedSha, ...value } = result.article;
      setCurrentId(savedId); setSha(savedSha); setArticle(value);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "文章加载失败"); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  function update<K extends keyof ArticleInput>(key: K, value: ArticleInput[K]) { setArticle((current) => ({ ...current, [key]: value })); }
  // 选择合集时补一个默认序号 1；取消合集时清空，避免残留 series_order。
  function selectSeries(id: string) { setArticle((current) => ({ ...current, series: id, seriesOrder: id ? normalizeSeriesOrder(current.seriesOrder) || "1" : "" })); }
  function defaultSlug() {
    if (!article.slug && article.title) update("slug", article.title.trim().replace(/[/\\]/g, "-").replace(/\.\.+/g, ".").replace(/\s+/g, "-").slice(0, 160));
  }
  async function save(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const value = { ...article, updated: localNow() };
      const result = await apiFetch<{ article: Article }>(currentId ? `/api/articles/${currentId}` : "/api/articles", { method: currentId ? "PUT" : "POST", body: JSON.stringify({ article: value, ...(currentId ? { sha } : {}) }) });
      const { id: savedId, sha: savedSha, ...savedArticle } = result.article;
      setCurrentId(savedId); setSha(savedSha); setArticle(savedArticle);
      setNotice(`《${savedArticle.title}》已保存到 GitHub${savedArticle.published ? "，发布网站后线上可见" : "（草稿）"}。`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) { setError(cause instanceof Error ? `${cause.message}${cause instanceof Error && /409|冲突/.test(cause.message) ? " 请刷新文章获取最新版本。" : ""}` : "保存失败"); }
    finally { setSaving(false); }
  }

  if (loading) return <Loading label="正在加载文章内容…" />;
  if (id && error && !article.title) return <><ErrorMessage message={error} /><Empty title="无法打开文章" description="文章可能已被删除，或文件 ID 不符合安全规则。" action={<Link className="button button-secondary" href="/articles">返回文章列表</Link>} /></>;
  // 文章已归属的合集可能已被删除，仍保留成一个选项，避免保存时丢字段。
  const seriesOptions = article.series && !seriesList.some((item) => item.id === article.series)
    ? [...seriesList, { id: article.series, title: `${article.series}（不在合集列表中）`, description: "", cover: "", order: 0 }]
    : seriesList;
  return <form onSubmit={save}>
    <ErrorMessage message={error} /><SuccessMessage message={notice} />
    <div className="toolbar"><Link href="/articles" className="button button-ghost"><ArrowLeft size={17} />返回列表</Link><div className="button-row">{currentId && <a className="button button-secondary" target="_blank" rel="noreferrer" href={`${env.siteUrl}${articlePermalink(article)}`}><ExternalLink size={16} />文章预览</a>}<button className="button button-primary" disabled={saving} type="submit">{saving ? <LoaderCircle className="spin" size={17} /> : <Save size={17} />}{saving ? "正在保存" : "保存文章"}</button></div></div>
    <div className="editor-layout">
      <div>
        <section className="card form-section"><h2 className="form-section-title">文章信息</h2><div className="form-grid">
          <div className="field field-full"><label htmlFor="title">标题 *</label><input id="title" required maxLength={200} value={article.title} onChange={(event) => update("title", event.target.value)} onBlur={defaultSlug} placeholder="给这篇文章一个标题" /></div>
          <div className="field field-full"><label htmlFor="slug">固定链接（slug）*</label><input id="slug" required value={article.slug} onChange={(event) => update("slug", event.target.value)} placeholder="支持中文，例如：我的第一篇博客" /><small className="field-hint">预览路径：{articlePermalink(article)}</small></div>
          <div className="field"><label htmlFor="date">发布日期</label><input id="date" type="datetime-local" value={inputDate(article.date)} onChange={(event) => update("date", storedDate(event.target.value))} /></div>
          <TaxonomyPicker kind="categories" label="分类" max={20} selected={article.categories} options={taxonomyOptions.categories} onChange={(next) => update("categories", next)} onCreate={(name) => createTaxonomy("categories", name)} />
          <div className="field"><label htmlFor="series">所属合集</label><select id="series" value={article.series} onChange={(event) => selectSeries(event.target.value)}><option value="">不属于任何合集</option>{seriesOptions.map((item) => <option key={item.id} value={item.id}>{item.title}（{item.id}）</option>)}</select></div>
          {article.series && <div className="field"><label htmlFor="seriesOrder">连载序号</label><input id="seriesOrder" type="number" min={1} max={999} value={article.seriesOrder} onChange={(event) => update("seriesOrder", event.target.value)} /><small className="field-hint">合集页按序号升序排列</small></div>}
          <TaxonomyPicker kind="tags" label="标签" max={30} full selected={article.tags} options={taxonomyOptions.tags} onChange={(next) => update("tags", next)} onCreate={(name) => createTaxonomy("tags", name)} />
          <div className="field field-full"><label htmlFor="description">摘要</label><textarea id="description" maxLength={1000} value={article.description} onChange={(event) => update("description", event.target.value)} placeholder="用于文章列表和搜索结果的简短介绍" /></div>
        </div></section>
        <section className="card form-section"><div className="card-header" style={{ padding: 0, marginBottom: 16 }}><h2 className="form-section-title" style={{ border: 0, margin: 0, padding: 0 }}>正文</h2><div className="editor-tabs"><button type="button" className={mode === "write" ? "active" : ""} onClick={() => setMode("write")}>Markdown</button><button type="button" className={mode === "preview" ? "active" : ""} onClick={() => setMode("preview")}><Eye size={13} />预览</button></div></div>
          {mode === "write" ? <textarea className="markdown-editor" aria-label="Markdown 正文" value={article.content} onChange={(event) => update("content", event.target.value)} placeholder="# 从这里开始…" /> : <div className="markdown-preview">{article.content ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{article.content}</ReactMarkdown> : <span className="muted">正文还是空白，切换回 Markdown 开始写作。</span>}</div>}
        </section>
      </div>
      <aside className="editor-sidebar"><section className="card form-section"><h2 className="form-section-title">发布设置</h2><div className="field" style={{ marginBottom: 18 }}><label className="checkbox-field"><input type="checkbox" checked={article.published} onChange={(event) => update("published", event.target.checked)} /><span><strong>公开发布</strong><small>关闭时保存为 published: false 草稿</small></span></label></div><div className="field" style={{ marginBottom: 18 }}><label className="checkbox-field"><input type="checkbox" checked={article.top} onChange={(event) => update("top", event.target.checked)} /><span><strong>置顶文章</strong><small>在支持的主题中优先展示</small></span></label></div><ImageUpload label="文章封面" value={article.cover} onChange={(value) => update("cover", value)} /><p className="field-hint" style={{ marginTop: 16 }}>支持 JPG、PNG、WebP、GIF，单张不超过 5MB。上传文件会存入 source/uploads。</p></section></aside>
    </div>
    <div className="sticky-actions"><span className="muted small spacer">{currentId ? `文件：source/_posts/${currentId}.md` : "保存时自动生成稳定 ASCII 文件 ID"}</span><button className="button button-primary" type="submit" disabled={saving}><Save size={16} />{currentId ? "保存更改" : "创建文章"}</button></div>
  </form>;
}

type TaxonomyPickerProps = {
  kind: TaxonomyKind;
  label: string;
  max: number;
  selected: string[];
  options: string[];
  full?: boolean;
  onChange: (next: string[]) => void;
  onCreate: (name: string) => Promise<void>;
};

function TaxonomyPicker({ kind, label, max, selected, options, full, onChange, onCreate }: TaxonomyPickerProps) {
  const [draft, setDraft] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // 老文章里的历史值可能已经不在词表里，仍然合并成可点击的选项，避免显示不出来或被误删。
  const all = [...options, ...selected.filter((name) => !options.includes(name))];

  function toggle(name: string) {
    setError(""); setNotice("");
    if (selected.includes(name)) { onChange(selected.filter((item) => item !== name)); return; }
    if (selected.length >= max) { setError(`${label}最多 ${max} 个，请先取消一个再勾选。`); return; }
    onChange([...selected, name]);
  }

  async function create() {
    const name = draft.trim();
    if (!name) return;
    setError(""); setNotice("");
    if (selected.includes(name)) { setNotice(`「${name}」已经选中`); setDraft(""); return; }
    if (selected.length >= max) { setError(`${label}最多 ${max} 个，请先取消一个再勾选。`); return; }
    setCreating(true);
    try {
      if (!all.includes(name)) await onCreate(name);
      onChange([...selected, name]);
      setDraft("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `新建${label}失败`);
    } finally {
      setCreating(false);
    }
  }

  return <div className={`field${full ? " field-full" : ""}`}>
    <div className="field-inline-label"><span>{label}</span><span className="muted small">已选 {selected.length} / {max}</span></div>
    <div className="chip-group">
      {selected.length
        ? <div className="chip-list" role="group" aria-label={`已选${label}`}>{selected.map((name) => <button key={name} type="button" className="chip" aria-pressed={true} onClick={() => toggle(name)} title={`取消${label}「${name}」`}><Check size={12} />{name}</button>)}</div>
        : <p className="chip-empty">还没有选择{label}，从下面的列表勾选，或输入新名称新建。</p>}
      {all.length ? <><small className="field-hint">全部{label}（点击切换选中）</small><div className="chip-list" role="group" aria-label={`全部${label}`}>{all.map((name) => <button key={name} type="button" className="chip" aria-pressed={selected.includes(name)} onClick={() => toggle(name)}>{name}</button>)}</div></> : null}
      <div className="chip-create">
        <input id={kind} value={draft} maxLength={50} onChange={(event) => { setDraft(event.target.value); setError(""); setNotice(""); }} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void create(); } }} placeholder={`新建${label}并自动选中`} aria-label={`新建${label}名称`} />
        <button type="button" className="button button-secondary" onClick={() => void create()} disabled={creating || !draft.trim()}>{creating ? <LoaderCircle className="spin" size={14} /> : <Plus size={14} />}新建并选中</button>
      </div>
      {error ? <small className="field-hint field-error">{error}</small> : notice ? <small className="field-hint">{notice}</small> : null}
    </div>
  </div>;
}
