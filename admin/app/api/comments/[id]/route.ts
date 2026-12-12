import { NextResponse } from "next/server";
import { jsonError, requireMutation } from "@/lib/api";
import { GitHubClient } from "@/lib/github/client";
import { deleteComment } from "@/lib/content/comments";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireMutation(request);
  if (auth.response) return auth.response;
  try {
    await deleteComment(new GitHubClient(auth.session.token), (await context.params).id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error, "评论删除失败。");
  }
}
