import { NextResponse } from "next/server";
import { jsonError, requireSession } from "@/lib/api";
import { ARTICLE_DIRECTORY } from "@/lib/content/article";
import { buildTaxonomyView, parsePostSource, readTaxonomyFile, type TaxonomyPost } from "@/lib/content/taxonomy";
import { GitHubClient } from "@/lib/github/client";

const MAX_CONCURRENCY = 4;

// 每篇文章都要单独请求一次 GitHub contents API，用固定并发数避免一次性打出上百个请求。
async function mapLimited<T, R>(items: T[], limit: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await run(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

export async function GET() {
  const auth = await requireSession();
  if (auth.response) return auth.response;
  try {
    const client = new GitHubClient(auth.session.token);
    const { registry } = await readTaxonomyFile(client);
    const names = (await client.listFiles(ARTICLE_DIRECTORY)).filter((name) => name.toLowerCase().endsWith(".md"));
    const posts = await mapLimited<string, TaxonomyPost | null>(names, MAX_CONCURRENCY, async (name) => {
      const id = name.replace(/\.md$/i, "");
      try {
        const file = await client.getFile(`${ARTICLE_DIRECTORY}/${name}`);
        if (!file) return null;
        const { data } = parsePostSource(file.content);
        const title = typeof data.title === "string" && data.title.trim() ? data.title.trim() : id;
        return { id, title, data };
      } catch {
        return null;
      }
    });
    const view = buildTaxonomyView(posts.filter((post): post is TaxonomyPost => post !== null), registry);
    return NextResponse.json({ ...view, registry });
  } catch (error) {
    return jsonError(error, "分类与标签加载失败。");
  }
}
