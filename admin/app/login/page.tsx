import { redirect } from "next/navigation";
import { Github, ShieldCheck } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { ErrorMessage } from "@/components/Feedback";

export const dynamic = "force-dynamic";

const errors: Record<string, string> = {
  oauth_not_configured: "GitHub OAuth 尚未配置完整，请检查 AUTH_SECRET、APP_URL、GITHUB_CLIENT_ID 和 GITHUB_CLIENT_SECRET。",
  invalid_state: "登录状态校验失败，请重新发起登录。",
  not_allowed: "此 GitHub 账号没有后台访问权限。",
  oauth_failed: "GitHub 登录未完成，请检查 OAuth 配置和网络后重试。",
  session_expired: "登录已过期，请重新登录。",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getSession()) redirect("/");
  const { error } = await searchParams;
  return <main className="login-page">
    <section className="login-art">
      <div className="brand"><span className="brand-mark">Y</span><span><strong>一新</strong><small>CONTENT STUDIO</small></span></div>
      <div className="login-quote"><small>YOUR STORIES, BEAUTIFULLY KEPT</small><h1>记录生活，<br />让每份灵感有处安放。</h1><p>一个专属于你的内容空间。文章、照片、音乐与碎碎念，都将在 GitHub 中安全保存。</p></div>
      <div className="login-foot">YiMiaoSL · 以 GitHub 为唯一内容数据库</div>
    </section>
    <section className="login-form-wrap"><div className="login-form">
      <h2>欢迎回来</h2><p>使用被授权的 GitHub 账号进入内容后台</p>
      {error && <ErrorMessage message={errors[error] ?? "登录失败，请重试。"} />}
      <a className="button github-button" href="/api/auth/login"><Github size={19} />使用 GitHub 继续</a>
      <div className="login-security"><ShieldCheck size={17} /><span>仅限 YiMiaoSL 登录。会话采用加密 Cookie，8 小时后自动失效，访问令牌不会发送到页面。</span></div>
    </div></section>
  </main>;
}
