import { NextResponse } from "next/server";

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export function sameOriginError() {
  return NextResponse.json({ error: "请求来源校验失败，请从后台页面重试。" }, { status: 403 });
}
