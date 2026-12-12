import { NextResponse } from "next/server";
import { env } from "@/lib/env";

function firstValue(value: string | null) {
  return (value ?? "").split(",")[0].trim();
}

/**
 * 后台可能部署在反向代理之后：request.url 是内部地址，
 * 浏览器带来的 Origin 却是对外域名，因此需要把代理转发头与 APP_URL 一并纳入允许列表。
 */
function allowedOrigins(request: Request) {
  const origins = new Set<string>();

  try {
    origins.add(new URL(request.url).origin);
  } catch {
    // request.url 不可解析时忽略
  }

  const host = firstValue(request.headers.get("x-forwarded-host")) || firstValue(request.headers.get("host"));
  if (host) {
    const proto = firstValue(request.headers.get("x-forwarded-proto")) || "https";
    origins.add(`${proto}://${host}`);
    origins.add(`https://${host}`);
    origins.add(`http://${host}`);
  }

  try {
    origins.add(new URL(env.appUrl).origin);
  } catch {
    // APP_URL 未配置或非法时忽略
  }

  return origins;
}

function candidateOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== "null") return origin;

  // 少数代理会剥离 Origin，此时退回 Referer 的源，二者都缺失则拒绝
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).origin;
    } catch {
      return null;
    }
  }

  return null;
}

export function isSameOrigin(request: Request): boolean {
  // 浏览器保证该头不可伪造；同源请求直接放行，可兼容任意代理域名
  if ((request.headers.get("sec-fetch-site") ?? "").toLowerCase() === "same-origin") return true;

  const raw = candidateOrigin(request);
  if (!raw) return false;

  let normalized: string;
  try {
    normalized = new URL(raw).origin;
  } catch {
    return false;
  }

  return allowedOrigins(request).has(normalized);
}

export function sameOriginError() {
  return NextResponse.json({ error: "请求来源校验失败，请刷新后台页面后重试。" }, { status: 403 });
}
