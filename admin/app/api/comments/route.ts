import { NextResponse } from "next/server";
import { jsonError, requireSession } from "@/lib/api";
import { GitHubClient } from "@/lib/github/client";
import { recentComments } from "@/lib/content/comments";
import { env } from "@/lib/env";

export async function GET() {
  const auth = await requireSession();
  if (auth.response) return auth.response;
  try {
    const comments = await recentComments(new GitHubClient(auth.session.token));
    return NextResponse.json({ comments, discussionsUrl: `https://github.com/${env.owner}/${env.repo}/discussions` });
  } catch (error) {
    return jsonError(error, "评论加载失败。请确认仓库已启用 Discussions，并已在站点设置中配置 Giscus。");
  }
}
