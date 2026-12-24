"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ExternalLink, FileText, Layers, LayoutDashboard, LifeBuoy, LogOut, Menu, MessageSquare, Settings, Tags, X } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { env } from "@/lib/env";

const navigation = [
  { href: "/", label: "概览", icon: LayoutDashboard },
  { href: "/articles", label: "文章", icon: FileText },
  { href: "/series", label: "合集", icon: Layers },
  { href: "/taxonomy", label: "分类标签", icon: Tags },
  { href: "/life", label: "生活内容", icon: LifeBuoy },
  { href: "/settings", label: "站点设置", icon: Settings },
  { href: "/comments", label: "评论留言", icon: MessageSquare },
];

const titles: Record<string, { title: string; subtitle: string }> = {
  "/": { title: "早上好，内容创作者", subtitle: "这里是你的博客指挥中心，继续记录值得留下的瞬间。" },
  "/articles": { title: "文章管理", subtitle: "创作、编辑并发布你的每一篇内容。" },
  "/series": { title: "合集", subtitle: "管理专栏合集与连载顺序。" },
  "/taxonomy": { title: "分类标签", subtitle: "统一重命名和清理文章的分类与标签。" },
  "/life": { title: "生活内容", subtitle: "用结构化字段维护友链、动态、装备与生活收藏。" },
  "/settings": { title: "站点设置", subtitle: "管理站点资料、导航外观与 Giscus 评论。" },
  "/comments": { title: "评论留言", subtitle: "查看来自 GitHub Discussions 的最新互动。" },
};

export default function AdminShell({ children, user }: { children: React.ReactNode; user: { login: string; name: string } }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const base = pathname.startsWith("/articles") ? "/articles" : pathname;
  const heading = titles[base] ?? titles["/articles"];

  async function logout() {
    setLoggingOut(true);
    try { await apiFetch("/api/auth/logout", { method: "POST" }); }
    finally { window.location.assign("/login"); }
  }

  return <div className="admin-layout">
    {open && <button className="sidebar-backdrop" aria-label="关闭导航" onClick={() => setOpen(false)} />}
    <aside className={`sidebar ${open ? "is-open" : ""}`}>
      <div className="brand"><span className="brand-mark">Y</span><span><strong>一新</strong><small>CONTENT STUDIO</small></span><button className="mobile-close" onClick={() => setOpen(false)} aria-label="关闭"><X size={20} /></button></div>
      <nav className="sidebar-nav" aria-label="后台导航">
        <span className="nav-caption">工作空间</span>
        {navigation.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return <Link key={href} href={href} className={active ? "active" : ""} onClick={() => setOpen(false)}><Icon size={19} /><span>{label}</span>{active && <i />}</Link>;
        })}
      </nav>
      <div className="sidebar-bottom">
        <a href={env.siteUrl} target="_blank" rel="noreferrer" className="site-card"><span className="site-dot" /><span><strong>我的博客</strong><small>网站运行中</small></span><ExternalLink size={16} /></a>
        <div className="sidebar-user"><span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span><span><strong>{user.name}</strong><small>@{user.login}</small></span><button onClick={logout} disabled={loggingOut} title="退出登录" aria-label="退出登录"><LogOut size={17} /></button></div>
      </div>
    </aside>
    <main className="main-area">
      <header className="topbar"><button className="menu-button" onClick={() => setOpen(true)} aria-label="打开导航"><Menu size={21} /></button><div><h1>{heading.title}</h1><p>{heading.subtitle}</p></div><a className="button button-secondary topbar-site" href={env.siteUrl} target="_blank" rel="noreferrer">查看网站<ExternalLink size={16} /></a></header>
      <div className="page-content">{children}</div>
      <footer className="admin-footer">一新内容管理 · 所有更改直接提交至 GitHub</footer>
    </main>
  </div>;
}
