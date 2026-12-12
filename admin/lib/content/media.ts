import { randomBytes } from "node:crypto";

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const extensions = ["jpg", "jpeg", "png", "webp", "gif"] as const;
export type ImageExtension = (typeof extensions)[number];

export function detectImageType(bytes: Uint8Array): ImageExtension | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte)) return "png";
  if (bytes.length >= 6 && ["G", "I", "F", "8"].every((char, index) => bytes[index] === char.charCodeAt(0)) && [0x37, 0x39].includes(bytes[4]) && bytes[5] === 0x61) return "gif";
  if (bytes.length >= 12 && Buffer.from(bytes.subarray(0, 4)).toString("ascii") === "RIFF" && Buffer.from(bytes.subarray(8, 12)).toString("ascii") === "WEBP") return "webp";
  return null;
}

export function safeFileStem(name: string) {
  const basename = name.split(/[\\/]/).pop() ?? "image";
  const withoutExtension = basename.replace(/\.[^.]+$/, "");
  return withoutExtension.normalize("NFKD").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "image";
}

export function mediaDestination(originalName: string, detected: ImageExtension, now = new Date()) {
  const requested = originalName.split(".").pop()?.toLowerCase();
  if (!requested || !extensions.includes(requested as ImageExtension)) throw Object.assign(new Error("仅支持 JPG、PNG、WebP、GIF 图片，不支持 SVG。"), { status: 400 });
  if ((requested === "jpeg" ? "jpg" : requested) !== detected) throw Object.assign(new Error("图片扩展名与实际文件内容不一致。"), { status: 400 });
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const filename = `${safeFileStem(originalName)}-${randomBytes(8).toString("hex")}.${detected}`;
  return { path: `site/source/uploads/${year}/${month}/${filename}`, url: `/uploads/${year}/${month}/${filename}` };
}
