import { NextResponse } from "next/server";
import { jsonError, requireMutation, requireSession } from "@/lib/api";
import { GitHubClient } from "@/lib/github/client";
import { articleInputSchema, articlePath, assertArticleId, parseArticle, serializeArticle } from "@/lib/content/article";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const auth = await requireSession();
  if (auth.response) return auth.response;
  try {
    const id = assertArticleId((await context.params).id);
    const file = await new GitHubClient(auth.session.token).getFile(articlePath(id));
    if (!file) return NextResponse.json({ error: "文章不存在。" }, { status: 404 });
    return NextResponse.json({ article: parseArticle(id, file.content, file.sha) });
  } catch (error) {
    return jsonError(error, "文章加载失败。");
  }
}

export async function PUT(request: Request, context: Context) {
  const auth = await requireMutation(request);
  if (auth.response) return auth.response;
  try {
    const id = assertArticleId((await context.params).id);
    const body = await request.json() as { article?: unknown; sha?: string };
    if (!body.sha) return NextResponse.json({ error: "缺少文件版本，请刷新后重试。" }, { status: 409 });
    const article = articleInputSchema.parse(body.article);
    const client = new GitHubClient(auth.session.token);
    const file = await client.putFile(articlePath(id), serializeArticle(article), `content: update ${id}`, body.sha);
    return NextResponse.json({ article: parseArticle(id, file.content, file.sha) });
  } catch (error) {
    return jsonError(error, "文章保存失败，可能存在版本冲突。");
  }
}

export async function DELETE(request: Request, context: Context) {
  const auth = await requireMutation(request);
  if (auth.response) return auth.response;
  try {
    const id = assertArticleId((await context.params).id);
    const body = await request.json() as { sha?: string };
    if (!body.sha) return NextResponse.json({ error: "缺少文件版本，请刷新后重试。" }, { status: 409 });
    await new GitHubClient(auth.session.token).deleteFile(articlePath(id), body.sha, `content: delete ${id}`);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error, "文章删除失败。");
  }
}
