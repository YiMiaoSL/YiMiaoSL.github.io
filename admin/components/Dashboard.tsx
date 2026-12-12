"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, ExternalLink, FilePlus2, FileText, Globe2, LoaderCircle, Music2, PenLine, Rocket, Send } from "lucide-react";
import { apiFetch, displayDate } from "@/lib/client";
import { Empty, ErrorMessage, Loading, SuccessMessage } from "@/components/Feedback";
import { env } from "@/lib/env";

type DashboardData = {
  stats: { total: number; published: number; drafts: number };
  recentArticles: Array<{ id: string; title: string; date: string; published: boolean; slug: string }>;
  runs: Array<{ id: number; name: string; status: string | null; conclusion: string | null; html_url: string; created_at: string }>;
};

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [publishing, setPublishing] = useState(false);
  const load = useCallback(async () => {
    setError("");
    try { setData(await apiFetch<DashboardData>("/api/dashboard")); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "加载失败"); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function publish() {
    setPublishing(true); setError(""); setNotice("");
    try {
      const result = await apiFetch<{ message: string }>("/api/publish", { method: "POST" });
      setNotice(result.message);
      window.setTimeout(() => void load(), 1500);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "发布失败"); }
    finally { setPublishing(false); }
  }

  if (!data && !error) return <Loading label="正在汇总你的博客内容…" />;
  return <>
    <ErrorMessage message={error} /><SuccessMessage message={notice} />
    {data && <>
      <section className="stats-grid">
        <div className="card stat-card"><span className="stat-icon"><FileText size={23} /></span><div><p className="stat-value">{data.stats.total}</p><p className="stat-label">全部文章</p></div></div>
        <div className="card stat-card"><span className="stat-icon green"><CheckCircle2 size={23} /></span><div><p className="stat-value">{data.stats.published}</p><p className="stat-label">已发布内容</p></div></div>
        <div className="card stat-card"><span className="stat-icon orange"><PenLine size={23} /></span><div><p className="stat-value">{data.stats.drafts}</p><p className="stat-label">待完成草稿</p></div></div>
      </section>
      <div className="dashboard-grid">
        <section className="card">
          <div className="card-header"><div><h2>最近文章</h2><p>最近更新的创作内容</p></div><Link href="/articles" className="text-button">全部文章<ArrowRight size={14} /></Link></div>
          {data.recentArticles.length ? data.recentArticles.map((article) => <div className="list-row" key={article.id}><span className={`status-dot ${article.published ? "success" : "running"}`} /><div className="list-main"><Link className="list-title" href={`/articles/${article.id}/edit`}>{article.title}</Link><div className="list-meta"><span>{displayDate(article.date)}</span><span>/{article.slug}</span></div></div><span className={`badge ${article.published ? "badge-success" : "badge-draft"}`}>{article.published ? "已发布" : "草稿"}</span></div>) : <Empty title="还没有文章" description="从第一篇记录开始，让博客逐渐丰富起来。" action={<Link className="button button-primary" href="/articles/new">写第一篇</Link>} />}
        </section>
        <div>
          <section className="card"><div className="card-header"><h2>快速开始</h2></div><div className="card-body quick-actions"><Link className="quick-action" href="/articles/new"><FilePlus2 size={18} />新建文章</Link><Link className="quick-action" href="/life?type=essay"><PenLine size={18} />写条碎碎念</Link><Link className="quick-action" href="/life?type=music"><Music2 size={18} />添加音乐</Link><a className="quick-action" href={env.siteUrl} target="_blank" rel="noreferrer"><Globe2 size={18} />查看网站</a></div></section>
          <section className="card publish-banner"><div><h3>内容已准备好？</h3><p>触发 GitHub Actions，将最新内容发布到线上博客。</p></div><button className="button button-primary" onClick={publish} disabled={publishing}>{publishing ? <LoaderCircle className="spin" size={17} /> : <Rocket size={17} />}{publishing ? "正在触发" : "立即发布"}</button></section>
        </div>
      </div>
      <section className="card" style={{ marginTop: 20 }}><div className="card-header"><div><h2>最近发布</h2><p>GitHub Actions 工作流运行状态</p></div><a className="text-button" href={`https://github.com/${env.owner}/${env.repo}/actions`} target="_blank" rel="noreferrer">Actions<ExternalLink size={14} /></a></div>
        {data.runs.length ? data.runs.map((run) => <a className="list-row" href={run.html_url} target="_blank" rel="noreferrer" key={run.id}><span className={`status-dot ${run.conclusion === "success" ? "success" : run.conclusion && run.conclusion !== "success" ? "failed" : "running"}`} /><div className="list-main"><span className="list-title">{run.name || "部署工作流"}</span><div className="list-meta">{displayDate(run.created_at)} · {run.status}{run.conclusion ? ` / ${run.conclusion}` : ""}</div></div><ExternalLink size={15} className="muted" /></a>) : <Empty title="暂无工作流记录" description="点击“立即发布”后，可在这里跟踪部署状态。" action={<button className="button button-secondary" onClick={publish}><Send size={15} />触发发布</button>} />}
      </section>
    </>}
  </>;
}
