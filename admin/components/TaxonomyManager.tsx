"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, FolderTree, Hash, Info, LoaderCircle, Pencil, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/client";
import type { TaxonomyItem, TaxonomyKind } from "@/lib/content/taxonomy";
import { Empty, ErrorMessage, Loading, SuccessMessage } from "@/components/Feedback";

type TaxonomyData = { categories: TaxonomyItem[]; tags: TaxonomyItem[] };

const tabs = [
  { kind: "categories", label: "分类", icon: FolderTree },
  { kind: "tags", label: "标签", icon: Hash },
] as const;

export default function TaxonomyManager() {
  const [kind, setKind] = useState<TaxonomyKind>("categories");
  const [data, setData] = useState<TaxonomyData>({ categories: [], tags: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState("");
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState("");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try { setData(await apiFetch<TaxonomyData>("/api/taxonomy")); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "分类与标签加载失败"); }
    finally { if (!silent) setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const items = data[kind];
  const label = kind === "categories" ? "分类" : "标签";

  function cancel() {
    setEditing("");
    setDraft("");
  }

  async function submit(name: string, action: "rename" | "delete", to?: string) {
    setPending(name); setError(""); setNotice("");
    try {
      const result = await apiFetch<{ updated: number }>(`/api/taxonomy/${kind}`, {
        method: "POST",
        body: JSON.stringify(action === "rename" ? { action, from: name, to } : { action, name }),
      });
      cancel();
      setNotice(action === "rename" ? `已重命名，影响 ${result.updated} 篇文章` : `已删除，影响 ${result.updated} 篇文章`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "操作失败");
    } finally {
      setPending("");
      await load(true);
    }
  }

  function startEdit(item: TaxonomyItem) {
    setEditing(item.name);
    setDraft(item.name);
    setError(""); setNotice("");
  }

  function remove(item: TaxonomyItem) {
    if (!window.confirm(`确定删除${label}「${item.name}」吗？它会从 ${item.count} 篇文章的 front matter 中移除，并直接提交到 GitHub。`)) return;
    void submit(item.name, "delete");
  }

  return <>
    <div className="notice"><Info size={16} /><span>这是跨文章操作：重命名或删除会直接改写所有相关文章的 front matter，提交到 GitHub 并触发网站重新发布。</span></div>
    <div className="collection-tabs" role="tablist" aria-label="分类与标签">{tabs.map((tab) => <button type="button" role="tab" aria-selected={kind === tab.kind} key={tab.kind} className={kind === tab.kind ? "active" : ""} onClick={() => { setKind(tab.kind); cancel(); }}><tab.icon size={16} />{tab.label}<span className="badge">{data[tab.kind].length}</span></button>)}</div>
    <ErrorMessage message={error} /><SuccessMessage message={notice} />
    <section className="card">
      {loading ? <Loading label="正在汇总文章分类与标签…" /> : items.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>名称</th><th>文章数</th><th style={{ textAlign: "right" }}>操作</th></tr></thead><tbody>
        {items.map((item) => <tr key={item.name}>
          <td>{editing === item.name ? <input autoFocus value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void submit(item.name, "rename", draft); } else if (event.key === "Escape") cancel(); }} aria-label={`重命名${label} ${item.name}`} style={{ minWidth: 200 }} /> : <strong>{item.name}</strong>}</td>
          <td><span className="badge" title={item.posts.map((post) => post.title).join("、")}>{item.count} 篇</span></td>
          <td><div className="table-actions">{editing === item.name
            ? <><button type="button" className="button button-primary button-small" onClick={() => void submit(item.name, "rename", draft)} disabled={pending === item.name}>{pending === item.name ? <LoaderCircle className="spin" size={14} /> : <Check size={14} />}保存</button><button type="button" className="button button-secondary button-small" onClick={cancel}>取消</button></>
            : <><button type="button" className="button button-secondary button-small" onClick={() => startEdit(item)} disabled={pending === item.name}><Pencil size={14} />重命名</button><button type="button" className="button button-secondary button-small text-danger" onClick={() => remove(item)} disabled={pending === item.name}>{pending === item.name ? <LoaderCircle className="spin" size={14} /> : <Trash2 size={14} />}删除</button></>}
          </div></td>
        </tr>)}
      </tbody></table></div> : <Empty title={`还没有${label}`} description={`在文章 front matter 的 ${kind} 字段填写内容后，这里会自动汇总所有文章。`} />}
    </section>
  </>;
}
