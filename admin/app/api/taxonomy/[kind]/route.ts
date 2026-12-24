import { NextResponse } from "next/server";
import { jsonError, requireMutation } from "@/lib/api";
import { ARTICLE_DIRECTORY } from "@/lib/content/article";
import {
  addName,
  isTaxonomyKind,
  parsePostSource,
  readTaxonomy,
  readTaxonomyFile,
  removeName,
  removeTaxonomy,
  renameName,
  renameTaxonomy,
  serializePostSource,
  validateTaxonomyName,
  writeTaxonomyFile,
  type TaxonomyKind,
} from "@/lib/content/taxonomy";
import { GitHubClient } from "@/lib/github/client";

type Context = { params: Promise<{ kind: string }> };

const labels: Record<TaxonomyKind, string> = { categories: "分类", tags: "标签" };
const commitNames: Record<TaxonomyKind, string> = { categories: "category", tags: "tag" };

export async function POST(request: Request, context: Context) {
  const auth = await requireMutation(request);
  if (auth.response) return auth.response;
  const kind = (await context.params).kind;
  if (!isTaxonomyKind(kind)) return NextResponse.json({ error: "只支持 categories 或 tags。" }, { status: 404 });
  try {
    const body = await request.json().catch(() => ({})) as { action?: unknown; from?: unknown; to?: unknown; name?: unknown };
    const label = labels[kind];
    const action = body.action;
    const client = new GitHubClient(auth.session.token);

    if (action === "create") {
      const name = validateTaxonomyName(body.name);
      const current = await readTaxonomyFile(client);
      const result = addName(current.registry, kind, name);
      if (result.unchanged) return NextResponse.json({ error: `${label}「${name}」已在词表中，写文章时直接勾选即可。` }, { status: 409 });
      await writeTaxonomyFile(client, result.registry);
      return NextResponse.json({ created: true });
    }

    let from: string;
    let to = "";
    if (action === "rename") {
      from = validateTaxonomyName(body.from);
      to = validateTaxonomyName(body.to);
      if (from === to) return NextResponse.json({ error: "新名称与原名称相同。" }, { status: 400 });
    } else if (action === "delete") {
      from = validateTaxonomyName(body.name);
    } else {
      return NextResponse.json({ error: "action 只支持 create、rename 或 delete。" }, { status: 400 });
    }

    // 先改词表再改文章：文章改到一半失败时，重试仍然能识别出待处理的名称。
    const current = await readTaxonomyFile(client);
    let registryUpdated = false;
    if (action === "rename") {
      const updatedRegistry = renameName(current.registry, kind, from, to);
      if (updatedRegistry.changed) {
        await writeTaxonomyFile(client, updatedRegistry.registry);
        registryUpdated = true;
      }
    } else {
      const updatedRegistry = removeName(current.registry, kind, from);
      if (updatedRegistry.removed) {
        await writeTaxonomyFile(client, updatedRegistry.registry);
        registryUpdated = true;
      }
    }

    const names = (await client.listFiles(ARTICLE_DIRECTORY)).filter((name) => name.toLowerCase().endsWith(".md"));
    const message = action === "rename"
      ? `content: rename ${commitNames[kind]} ${from} -> ${to}`
      : `content: remove ${commitNames[kind]} ${from}`;
    let updated = 0;
    const failures: string[] = [];
    for (const name of names) {
      const path = `${ARTICLE_DIRECTORY}/${name}`;
      try {
        const file = await client.getFile(path);
        if (!file) continue;
        const { data, content } = parsePostSource(file.content);
        if (!readTaxonomy(data, kind).includes(from)) continue;
        // 每篇文章单独提交：中途失败时已提交的文章保持新名称，失败原因带回前端提示重试。
        const nextData = action === "rename" ? renameTaxonomy(data, kind, from, to) : removeTaxonomy(data, kind, from);
        await client.putFile(path, serializePostSource(nextData, content), message, file.sha);
        updated += 1;
      } catch (error) {
        failures.push(`${name}：${error instanceof Error ? error.message : "未知错误"}`);
      }
    }
    if (!updated && !registryUpdated && !failures.length) {
      return NextResponse.json({ error: `没有文章使用该${label}，词表里也没有「${from}」。` }, { status: 404 });
    }
    if (failures.length) {
      throw Object.assign(new Error(`已更新 ${updated} 篇文章，${failures.length} 篇失败（${failures[0]}），可刷新后重试。`), { status: 502 });
    }
    return NextResponse.json(action === "rename" ? { updated, registryUpdated } : { updated });
  } catch (error) {
    return jsonError(error, "分类与标签更新失败。");
  }
}
