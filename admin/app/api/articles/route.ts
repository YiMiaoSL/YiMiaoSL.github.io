import { NextResponse } from "next/server";
import { jsonError, requireMutation, requireSession } from "@/lib/api";
import { GitHubClient } from "@/lib/github/client";
import { articleInputSchema, articlePath, parseArticle, serializeArticle, uniqueArticleId } from "@/lib/content/article";

function now() {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}

async function readArticles(client: GitHubClient) {
  const names = await client.listFiles("site/source/_posts");
  const markdownNames = names.filter((name) => name.toLowerCase().endsWith(".md"));
  const articles = await Promise.all(markdownNames.map(async (name) => {
    const id = name.slice(0, -3);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) return null;
    const file = await client.getFile(articlePath(id));
    return file ? parseArticle(id, file.content, file.sha) : null;
  }));
  return articles.filter((article) => article !== null).sort((a, b) => b.date.localeCompare(a.date));
}

export async function GET() {
  const auth = await requireSession();
  if (auth.response) return auth.response;
  try {
    const articles = await readArticles(new GitHubClient(auth.session.token));
    return NextResponse.json({ articles });
  } catch (error) {
    return jsonError(error, "文章加载失败。");
  }
}

export async function POST(request: Request) {
  const auth = await requireMutation(request);
  if (auth.response) return auth.response;
  try {
    const body = await request.json() as { article?: unknown };
    const input = articleInputSchema.parse(body.article ?? body);
    const client = new GitHubClient(auth.session.token);
    const articles = await readArticles(client);
    const id = uniqueArticleId(input.title, input.date, articles.map((article) => article.id));
    const timestamp = now();
    const article = { ...input, date: input.date || timestamp, updated: timestamp };
    const file = await client.putFile(articlePath(id), serializeArticle(article), `content: create ${id}`);
    return NextResponse.json({ article: parseArticle(id, file.content, file.sha) }, { status: 201 });
  } catch (error) {
    return jsonError(error, "文章创建失败。");
  }
}
