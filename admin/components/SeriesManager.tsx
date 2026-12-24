"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Info, LoaderCircle, Plus, Save, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { seriesItemSchema, type SeriesItem } from "@/lib/content/series";
import { Empty, ErrorMessage, Loading, SuccessMessage } from "@/components/Feedback";

type Draft = { id: string; title: string; description: string; cover: string; order: string };
type Field = keyof Draft;
type RowErrors = Partial<Record<Field, string>>;

function emptyDraft(order: number): Draft {
  return { id: "", title: "", description: "", cover: "", order: String(order) };
}

function toDraft(item: SeriesItem): Draft {
  return { id: item.id, title: item.title, description: item.description, cover: item.cover, order: String(item.order) };
}

function renumber(list: Draft[]) {
  return list.map((item, index) => ({ ...item, order: String(index + 1) }));
}

// 逐行校验，错误就地展示：字段规则与后端保持一致，另外补充 ID 重名提示。
function collectErrors(list: Draft[]): RowErrors[] {
  const used = new Set<string>();
  return list.map((draft) => {
    const errors: RowErrors = {};
    const parsed = seriesItemSchema.safeParse(draft);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (typeof field === "string" && !(field in errors)) errors[field as Field] = issue.message;
      }
    }
    const id = draft.id.trim();
    if (id && used.has(id)) errors.id = `合集 ID「${id}」重复，请保持唯一。`;
    if (id) used.add(id);
    return errors;
  });
}

export default function SeriesManager() {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const result = await apiFetch<{ series: SeriesItem[] }>("/api/series");
      setDrafts(result.series.map(toDraft));
      setDirty(false);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "合集加载失败"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const errors = useMemo(() => collectErrors(drafts), [drafts]);
  const invalid = errors.some((row) => Object.keys(row).length > 0);

  function commit(next: Draft[]) { setDrafts(next); setDirty(true); setNotice(""); }
  function update(index: number, field: Field, value: string) {
    commit(drafts.map((item, i) => i === index ? { ...item, [field]: value } : item));
  }
  function add() { commit([...drafts, emptyDraft(drafts.length + 1)]); }
  function remove(index: number) { commit(renumber(drafts.filter((_, i) => i !== index))); }
  function move(index: number, offset: number) {
    const target = index + offset;
    if (target < 0 || target >= drafts.length) return;
    const next = [...drafts];
    [next[index], next[target]] = [next[target], next[index]];
    commit(renumber(next));
  }

  async function save() {
    if (invalid) { setError("请先修正标红的字段再保存。"); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      const series = drafts.map((draft, index) => ({
        id: draft.id.trim(),
        title: draft.title.trim(),
        description: draft.description.trim(),
        cover: draft.cover.trim(),
        order: Number(draft.order) || index + 1,
      }));
      const result = await apiFetch<{ series: SeriesItem[] }>("/api/series", { method: "PUT", body: JSON.stringify({ series }) });
      setDrafts(result.series.map(toDraft));
      setDirty(false);
      setNotice("已保存，网站将在流水线完成后更新");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "合集保存失败"); }
    finally { setSaving(false); }
  }

  if (loading) return <Loading label="正在读取合集配置…" />;
  return <>
    <div className="notice"><Info size={16} /><span>合集对应网站的 /series/&lt;id&gt;/ 页面，修改 id 会改变链接；文章在编辑页选择所属合集与连载序号后即可出现在合集页。</span></div>
    <ErrorMessage message={error} /><SuccessMessage message={notice} />
    <section className="card form-section">
      <div className="section-heading">
        <div><h2 className="form-section-title" style={{ border: 0, margin: 0, padding: 0 }}>合集列表</h2><p>共 {drafts.length} 个合集，序号越小越靠前</p></div>
        <button type="button" className="button button-secondary button-small" onClick={add}><Plus size={15} />添加合集</button>
      </div>
      {drafts.length === 0 ? <Empty title="还没有合集" description="新建一个合集，把同主题的连载文章串起来。" action={<button type="button" className="button button-primary" onClick={add}><Plus size={16} />添加合集</button>} /> : <div className="record-list">
        {drafts.map((draft, index) => <div className="record-card" key={index}>
          <div className="record-heading">
            <span className="record-number">{index + 1}</span>
            <strong>{draft.title || draft.id || "新合集"}</strong>
            <button type="button" className="icon-button" title="上移" aria-label="上移" disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={15} /></button>
            <button type="button" className="icon-button" title="下移" aria-label="下移" disabled={index === drafts.length - 1} onClick={() => move(index, 1)}><ArrowDown size={15} /></button>
            <button type="button" className="icon-button text-danger" title="删除合集" aria-label="删除合集" onClick={() => remove(index)}><Trash2 size={15} /></button>
          </div>
          <div className="form-grid">
            <div className="field"><label htmlFor={`series-id-${index}`}>合集 ID *</label><input id={`series-id-${index}`} value={draft.id} onChange={(event) => update(index, "id", event.target.value)} placeholder="airline-ticket" aria-invalid={Boolean(errors[index]?.id)} />{errors[index]?.id ? <small className="field-error">{errors[index].id}</small> : <small className="field-hint">页面地址：/series/{draft.id.trim() || "<id>"}/</small>}</div>
            <div className="field"><label htmlFor={`series-title-${index}`}>标题 *</label><input id={`series-title-${index}`} value={draft.title} onChange={(event) => update(index, "title", event.target.value)} placeholder="航空订票系统实战" aria-invalid={Boolean(errors[index]?.title)} />{errors[index]?.title && <small className="field-error">{errors[index].title}</small>}</div>
            <div className="field"><label htmlFor={`series-order-${index}`}>序号</label><input id={`series-order-${index}`} type="number" min={1} max={999} value={draft.order} onChange={(event) => update(index, "order", event.target.value)} aria-invalid={Boolean(errors[index]?.order)} />{errors[index]?.order ? <small className="field-error">{errors[index].order}</small> : <small className="field-hint">1 ~ 999 的整数</small>}</div>
            <div className="field"><label htmlFor={`series-cover-${index}`}>封面</label><input id={`series-cover-${index}`} value={draft.cover} onChange={(event) => update(index, "cover", event.target.value)} placeholder="留空，或 /uploads/… 与 http(s) 地址" aria-invalid={Boolean(errors[index]?.cover)} />{errors[index]?.cover ? <small className="field-error">{errors[index].cover}</small> : <small className="field-hint">可留空</small>}</div>
            <div className="field field-full"><label htmlFor={`series-description-${index}`}>简介</label><textarea id={`series-description-${index}`} value={draft.description} onChange={(event) => update(index, "description", event.target.value)} placeholder="从需求到上线的完整记录" aria-invalid={Boolean(errors[index]?.description)} />{errors[index]?.description && <small className="field-error">{errors[index].description}</small>}</div>
          </div>
        </div>)}
      </div>}
    </section>
    <div className="sticky-actions"><span className="muted small spacer">文件：site/source/_data/series.yml{dirty ? " · 有未保存的修改" : ""}</span><button type="button" className="button button-primary" onClick={() => void save()} disabled={saving}>{saving ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />}{saving ? "正在保存" : "保存合集"}</button></div>
  </>;
}
