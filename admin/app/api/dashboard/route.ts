import { NextResponse } from "next/server";
import { jsonError, requireSession } from "@/lib/api";
import { GitHubClient } from "@/lib/github/client";
import { articlePath, parseArticle } from "@/lib/content/article";

export async function GET() {
  const auth = await requireSession();
  if (auth.response) return auth.response;
  try {
    const client = new GitHubClient(auth.session.token);
    const names = (await client.listFiles("site/source/_posts")).filter((name) => /^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.test(name));
    const articles = (await Promise.all(names.map(async (name) => {
      const id = name.slice(0, -3);
      const file = await client.getFile(articlePath(id));
      return file ? parseArticle(id, file.content, file.sha) : null;
    }))).filter((article) => article !== null).sort((a, b) => b.date.localeCompare(a.date));
    const runs = await client.workflowRuns().catch(() => []);
    return NextResponse.json({
      stats: { total: articles.length, published: articles.filter((article) => article.published).length, drafts: articles.filter((article) => !article.published).length },
      recentArticles: articles.slice(0, 6).map(({ id, title, date, published, slug }) => ({ id, title, date, published, slug })),
      runs,
    });
  } catch (error) {
    return jsonError(error, "概览数据加载失败。");
  }
}
