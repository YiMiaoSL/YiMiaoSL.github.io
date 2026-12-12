"use client";

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, MessageSquare, RefreshCw, Settings, Trash2 } from "lucide-react";
import Link from "next/link";
import { apiFetch, displayDate } from "@/lib/client";
import { Empty, ErrorMessage, Loading, SuccessMessage } from "@/components/Feedback";
import type { CommentItem } from "@/lib/content/comments";
import { env } from "@/lib/env";

export default function Comments() {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [discussionsUrl, setDiscussionsUrl] = useState(`https://github.com/${env.owner}/${env.repo}/discussions`);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const result = await apiFetch<{ comments: CommentItem[]; discussionsUrl: string }>("/api/comments"); setComments(result.comments); setDiscussionsUrl(result.discussionsUrl); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "评论加载失败"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function remove(comment: CommentItem) {
    if (!window.confirm(`确定删除 ${comment.author} 的这条评论吗？删除后无法恢复。`)) return;
    setDeleting(comment.id); setError(""); setNotice("");
    try { await apiFetch(`/api/comments/${encodeURIComponent(comment.id)}`, { method: "DELETE" }); setComments((items) => items.filter((item) => item.id !== comment.id)); setNotice("评论已从 GitHub Discussions 删除。"); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "删除失败"); }
    finally { setDeleting(""); }
  }

  return <>
    <ErrorMessage message={error} /><SuccessMessage message={notice} />
    {error && <div className="notice" style={{ marginBottom: 18 }}><Settings size={18} /><span>请先在“站点设置 → Giscus 评论”填写正确参数，并确认仓库已开启 Discussions。评论接口不会生成演示数据。<Link href="/settings" style={{ marginLeft: 8 }}>前往设置</Link></span></div>}
    <div className="toolbar"><span className="muted small">共 {comments.length} 条最近评论</span><div className="button-row"><button className="button button-secondary" onClick={load}><RefreshCw size={15} />刷新</button><a className="button button-primary" href={discussionsUrl} target="_blank" rel="noreferrer">管理 Discussions<ExternalLink size={15} /></a></div></div>
    {loading ? <Loading label="正在读取 Discussions 最近评论…" /> : comments.length ? <div className="comment-list">{comments.map((comment) => <article className="card comment-card" key={comment.id}><div className="comment-head"><span className="comment-avatar">{comment.author.slice(0, 1).toUpperCase()}</span><div className="comment-author"><strong>{comment.author}</strong><small>{displayDate(comment.createdAt)}</small></div><a className="icon-button" href={comment.url} target="_blank" rel="noreferrer" title="在 GitHub 查看"><ExternalLink size={15} /></a><button className="icon-button text-danger" disabled={deleting === comment.id} onClick={() => remove(comment)} title="删除评论"><Trash2 size={15} /></button></div><div className="comment-body">{comment.body}</div><div className="comment-discussion"><span>来自讨论：{comment.discussionTitle}</span><a href={comment.discussionUrl} target="_blank" rel="noreferrer">查看讨论<ExternalLink size={11} /></a></div></article>)}</div> : <section className="card"><Empty title="还没有评论留言" description="当读者通过 Giscus 参与讨论后，最近评论会显示在这里。" action={<a className="button button-secondary" href={discussionsUrl} target="_blank" rel="noreferrer"><MessageSquare size={16} />打开 Discussions</a>} /></section>}
  </>;
}
