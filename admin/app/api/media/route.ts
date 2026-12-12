import { NextResponse } from "next/server";
import { jsonError, requireMutation } from "@/lib/api";
import { GitHubClient } from "@/lib/github/client";
import { detectImageType, MAX_IMAGE_SIZE, mediaDestination } from "@/lib/content/media";

export async function POST(request: Request) {
  const auth = await requireMutation(request);
  if (auth.response) return auth.response;
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "请选择要上传的图片。" }, { status: 400 });
    if (file.size === 0 || file.size > MAX_IMAGE_SIZE) return NextResponse.json({ error: "图片大小必须在 5MB 以内。" }, { status: 400 });
    if (file.type && !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      return NextResponse.json({ error: "图片格式不受支持，SVG 已禁用。" }, { status: 400 });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const detected = detectImageType(bytes);
    if (!detected) return NextResponse.json({ error: "无法识别图片内容，请上传真实的 JPG、PNG、WebP 或 GIF 文件。" }, { status: 400 });
    const destination = mediaDestination(file.name, detected);
    const client = new GitHubClient(auth.session.token);
    await client.putFile(destination.path, Buffer.from(bytes).toString("base64"), `media: upload ${destination.url}`, undefined);
    return NextResponse.json({ url: destination.url }, { status: 201 });
  } catch (error) {
    return jsonError(error, "图片上传失败。");
  }
}
