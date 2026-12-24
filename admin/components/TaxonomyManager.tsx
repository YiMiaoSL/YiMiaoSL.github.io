"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, FolderTree, Hash, Info, LoaderCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/client";
import type { TaxonomyEntry, TaxonomyKind } from "@/lib/content/taxonomy";
import { Empty, ErrorMessage, Loading, SuccessMessage } from "@/components/Feedback";

type TaxonomyData = { categories: TaxonomyEntry[]; tags: TaxonomyEntry[]; registry: { categories: string[]; tags: string[] } };

const tabs = [
  { kind: "categories", label: "分类", icon: FolderTree },
  { kind: "tags", label: "标签", icon: Hash },
] as const;

export default function TaxonomyManager() {
  const [kind, setKind] = useState<TaxonomyKind>("categories");
  const [data, setData] = useState<TaxonomyData>({ categories: [], tags: [], registry: { categories: [], tags: [] } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState("");
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState("");
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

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

  async function create() {
    const name = newName.trim();
    if (!name) return;
    setCreating(true); setError(""); setNotice("");
    try {
      await apiFetch(`/api/taxonomy/${kind}`, { method: "POST", body: JSON.stringify({ action: "create", name }) });
      setNewName("");
      setNotice(`已新建${label}「${name}」，写文章时即可勾选`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "新建失败");
    } finally {
      setCreating(false);
      await load(true);
    }
  }

  async function submit(name: string, action: "rename" | "delete", to?: string) {
    setPending(name); setError(""); setNotice("");
    try {
      const result = await apiFetch<{ updated: number }>(`/api/taxonomy/${kind}`, {
        method: "POST",
        body: JSON.stringify(action === "rename" ? { action, from: name, to } : { action, name }),
      });
      cancel();
      setNotice(action === "rename" ? `已重命名，更新 ${result.updated} 篇文章` : `已删除，更新 ${result.updated} 篇文章`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "操作失败");
    } finally {
      setPending("");
      await load(true);
    }
  }

  function startEdit(item: TaxonomyEntry) {
    setEditing(item.name);
    setDraft(item.name);
    setError(""); setNotice("");
  }

  function remove(item: TaxonomyEntry) {
    const usage = item.count ? `并会从 ${item.count} 篇文章的 front matter 中移除` : "该名称还没有被文章使用";
    if (!window.confirm(`确定删除${label}「${item.name}」吗？它会从词表中删除，${usage}，修改会直接提交到 GitHub。`)) return;
    void submit(item.name, "delete");
  }

  return <>
    <div className="notice"><Info size={16} /><span>词表决定写文章时能勾选哪些分类与标签；重命名和删除是跨文章操作，会直接改写所有相关文章的 front matter，提交到 GitHub 并触发网站重新发布。</span></div>
    <div className="collection-tabs" role="tablist" aria-label="分类与标签">{tabs.map((tab) => <button type="button" role="tab" aria-selected={kind === tab.kind} key={tab.kind} className={kind === tab.kind ? "active" : ""} onClick={() => { setKind(tab.kind); cancel(); setNewName(""); }}><tab.icon size={16} />{tab.label}<span className="badge">{data[tab.kind].length}</span></button>)}</div>
    <ErrorMessage message={error} /><SuccessMessage message={notice} />
    <section className="card">
      <div className="card-header" style={{ flexWrap: "wrap" }}>
        <div><h2>{label}词表</h2><p>可以直接新建；还没有文章使用的条目也会保留在词表里。</p></div>
        <div className="chip-create" style={{ width: "100%", maxWidth: 340 }}>
          <input value={newName} maxLength={50} onChange={(event) => setNewName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void create(); } }} placeholder={`新建${label}名称`} aria-label={`新建${label}名称`} />
          <button type="button" className="button button-primary" onClick={() => void create()} disabled={creating || !newName.trim()}>{creating ? <LoaderCircle className="spin" size={15} /> : <Plus size={15} />}新建</button>
        </div>
      </div>
      {loading ? <Loading label="正在汇总文章分类与标签…" /> : items.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>名称</th><th>使用情况</th><th style={{ textAlign: "right" }}>操作</th></tr></thead><tbody>
        {items.map((item) => <tr key={item.name}>
          <td>{editing === item.name ? <input autoFocus value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void submit(item.name, "rename", draft); } else if (event.key === "Escape") cancel(); }} aria-label={`重命名${label} ${item.name}`} style={{ minWidth: 200 }} /> : <strong>{item.name}</strong>}</td>
          <td>{item.count
            ? <span className="badge badge-success" title={item.posts.map((post) => post.title).join("、")}>已用于 {item.count} 篇文章</span>
            : <span className="badge" title="词表中的条目，还没有文章使用">尚未使用</span>}</td>
          <td><div className="table-actions">{editing === item.name
            ? <><button type="button" className="button button-primary button-small" onClick={() => void submit(item.name, "rename", draft)} disabled={pending === item.name}>{pending === item.name ? <LoaderCircle className="spin" size={14} /> : <Check size={14} />}保存</button><button type="button" className="button button-secondary button-small" onClick={cancel}>取消</button></>
            : <><button type="button" className="button button-secondary button-small" onClick={() => startEdit(item)} disabled={pending === item.name}><Pencil size={14} />重命名</button><button type="button" className="button button-secondary button-small text-danger" onClick={() => remove(item)} disabled={pending === item.name}>{pending === item.name ? <LoaderCircle className="spin" size={14} /> : <Trash2 size={14} />}删除</button></>}
          </div></td>
        </tr>)}
      </tbody></table></div> : <Empty title={`还没有${label}`} description={`在上方输入框新建${label}，写文章时就能直接勾选；已有文章的 ${kind} 也会自动汇总到这里。`} />}
    </section>
  </>;
}
