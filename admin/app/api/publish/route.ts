import { NextResponse } from "next/server";
import { jsonError, requireMutation } from "@/lib/api";
import { GitHubClient } from "@/lib/github/client";

export async function POST(request: Request) {
  const auth = await requireMutation(request);
  if (auth.response) return auth.response;
  try {
    await new GitHubClient(auth.session.token).dispatchPublish();
    return NextResponse.json({ ok: true, message: "发布工作流已触发，请稍后在 Actions 中查看进度。" });
  } catch (error) {
    return jsonError(error, "发布失败，请确认 deploy.yml 支持 workflow_dispatch。");
  }
}
