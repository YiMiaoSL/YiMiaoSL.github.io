import { NextResponse } from "next/server";
import { jsonError, requireMutation, requireSession } from "@/lib/api";
import { GitHubClient } from "@/lib/github/client";
import { collectionPaths, emptyCollection, isCollectionType, parseCollection, serializeCollection, type CollectionData, type CollectionType } from "@/lib/content/collections";

type Context = { params: Promise<{ type: string }> };

function validType(value: string): CollectionType {
  if (!isCollectionType(value)) throw Object.assign(new Error("不支持的内容集合。"), { status: 404 });
  return value;
}

export async function GET(_request: Request, context: Context) {
  const auth = await requireSession();
  if (auth.response) return auth.response;
  try {
    const type = validType((await context.params).type);
    const file = await new GitHubClient(auth.session.token).getFile(collectionPaths[type]);
    return NextResponse.json({ data: file ? parseCollection(type, file.content) : emptyCollection(type), sha: file?.sha ?? null });
  } catch (error) {
    return jsonError(error, "集合内容加载失败。");
  }
}

export async function PUT(request: Request, context: Context) {
  const auth = await requireMutation(request);
  if (auth.response) return auth.response;
  try {
    const type = validType((await context.params).type);
    const body = await request.json() as { data?: CollectionData[CollectionType]; sha?: string | null };
    const data = parseCollection(type, "");
    Object.assign(data, {});
    const serialized = serializeCollection(type, body.data as CollectionData[typeof type]);
    const client = new GitHubClient(auth.session.token);
    const current = await client.getFile(collectionPaths[type]);
    if (current && body.sha && current.sha !== body.sha) {
      return NextResponse.json({ error: "文件已在其他地方更新，请刷新后再保存。" }, { status: 409 });
    }
    if (current && !body.sha) return NextResponse.json({ error: "缺少文件版本，请刷新后重试。" }, { status: 409 });
    const file = await client.putFile(collectionPaths[type], serialized, `content: update ${type}`, current?.sha);
    return NextResponse.json({ data: parseCollection(type, file.content), sha: file.sha });
  } catch (error) {
    return jsonError(error, "集合保存失败。");
  }
}
