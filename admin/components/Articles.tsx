"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLink, FilePlus2, Pencil, Search, Trash2 } from "lucide-react";
import { apiFetch, displayDate } from "@/lib/client";
import type { Article } from "@/lib/content/article";
import { articlePermalink } from "@/lib/content/article";
import { Empty, ErrorMessage, Loading, SuccessMessage } from "@/components/Feedback";
import { env } from "@/lib/env";

export default function Articles() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState("");
  const load = useCallback(async () => {
    setError("");
    try { const data = await apiFetch<{ articles: Article[] }>("/api/articles"); setArticles(data.articles); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "文章加载失败"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const filtered = useMemo(() => articles.filter((article) => `${article.title} ${article.slug} ${article.tags.join(" ")}`.toLowerCase().includes(query.toLowerCase())), [articles, query]);

  async function remove(article: Article) {
    if (!window.confirm(`确定删除《${article.title}》吗？此操作会在 GitHub 中删除对应 Markdown 文件。`)) return;
    setDeleting(article.id); setError(""); setNotice("");
    try {
      await apiFetch(`/api/articles/${article.id}`, { method: "DELETE", body: JSON.stringify({ sha: article.sha }) });
      setArticles((items) => items.filter((item) => item.id !== article.id));
      setNotice(`《${article.title}》已删除。`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "删除失败"); }
    finally { setDeleting(""); }
  }

  if (loading) return <Loading label="正在读取 Markdown 文章…" />;
  return <>
    <ErrorMessage message={error} /><SuccessMessage message={notice} />
    <div className="toolbar"><div className="search-box"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索标题、固定链接或标签" aria-label="搜索文章" /></div><Link className="button button-primary" href="/articles/new"><FilePlus2 size={17} />新建文章</Link></div>
    <section className="card">
      {filtered.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>文章</th><th>状态</th><th>合集 / 分类 / 标签</th><th>发布日期</th><th style={{ textAlign: "right" }}>操作</th></tr></thead><tbody>
        {filtered.map((article) => <tr key={article.id}><td className="article-title"><strong>{article.title}</strong><small>/{article.slug}</small></td><td><span className={`badge ${article.published ? "badge-success" : "badge-draft"}`}>{article.published ? "已发布" : "草稿"}</span>{article.top && <span className="badge" style={{ marginLeft: 5 }}>置顶</span>}</td><td><div className="list-meta">{article.series && <span className="badge" title="所属合集">合集：{article.series}{article.seriesOrder ? ` 第 ${article.seriesOrder} 篇` : ""}</span>}{article.categories.map((item) => <span className="badge" key={item}>{item}</span>)}{article.tags.slice(0, 3).map((item) => <span key={item}>#{item}</span>)}{!article.series && !article.categories.length && !article.tags.length && "—"}</div></td><td className="muted small">{displayDate(article.date)}</td><td><div className="table-actions"><a className="icon-button" title="预览文章" href={`${env.siteUrl}${articlePermalink(article)}`} target="_blank" rel="noreferrer"><ExternalLink size={15} /></a><Link className="icon-button" title="编辑文章" href={`/articles/${article.id}/edit`}><Pencil size={15} /></Link><button className="icon-button text-danger" title="删除文章" disabled={deleting === article.id} onClick={() => remove(article)}><Trash2 size={15} /></button></div></td></tr>)}
      </tbody></table></div> : <Empty title={query ? "没有匹配的文章" : "开始你的第一篇创作"} description={query ? "换一个关键词试试，或清除搜索条件。" : "文章以 Markdown 保存在仓库中，草稿不会被公开发布。"} action={query ? <button className="button button-secondary" onClick={() => setQuery("")}>清除搜索</button> : <Link className="button button-primary" href="/articles/new"><FilePlus2 size={16} />新建文章</Link>} />}
    </section>
  </>;
}
