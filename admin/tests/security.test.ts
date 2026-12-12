import { describe, expect, it } from "vitest";
import { isSameOrigin } from "@/lib/security";
import { detectImageType, safeFileStem } from "@/lib/content/media";

function request(origin: string | null) {
  return new Request("https://admin.example.com/api/articles", { headers: origin ? { origin } : {} });
}

function proxiedRequest(origin: string | null, publicHost = "admin.traesite.cn") {
  return new Request("http://10.0.0.8:8000/api/articles", {
    headers: {
      ...(origin ? { origin } : {}),
      "x-forwarded-host": publicHost,
      "x-forwarded-proto": "https",
    },
  });
}

describe("mutation 同源校验", () => {
  it("仅接受精确同源 Origin", () => {
    expect(isSameOrigin(request("https://admin.example.com"))).toBe(true);
    expect(isSameOrigin(request("https://evil.example.com"))).toBe(false);
    expect(isSameOrigin(request("https://admin.example.com.evil.com"))).toBe(false);
    expect(isSameOrigin(request("http://admin.example.com"))).toBe(false);
    expect(isSameOrigin(request(null))).toBe(false);
    expect(isSameOrigin(request("null"))).toBe(false);
  });

  it("反向代理后按转发头放行对外域名", () => {
    expect(isSameOrigin(proxiedRequest("https://admin.traesite.cn"))).toBe(true);
    expect(isSameOrigin(proxiedRequest("https://evil.example.com"))).toBe(false);
    expect(isSameOrigin(proxiedRequest(null))).toBe(false);
  });

  it("信任浏览器同源标记，兼容任意代理域名", () => {
    const sameSite = new Request("http://10.0.0.8:8000/api/articles", {
      headers: { origin: "https://any-preview.example.com", "sec-fetch-site": "same-origin" },
    });
    expect(isSameOrigin(sameSite)).toBe(true);

    const crossSite = new Request("http://10.0.0.8:8000/api/articles", {
      headers: { origin: "https://evil.example.com", "sec-fetch-site": "cross-site" },
    });
    expect(isSameOrigin(crossSite)).toBe(false);
  });
});

describe("图片安全", () => {
  it("通过文件签名识别 PNG，拒绝伪装 SVG", () => {
    expect(detectImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("png");
    expect(detectImageType(new TextEncoder().encode("<svg><script>alert(1)</script></svg>"))).toBeNull();
  });

  it("净化上传文件名", () => {
    expect(safeFileStem("../../我的 封面?.PNG")).toBe("image");
    expect(safeFileStem("My Cover!.PNG")).toBe("my-cover");
  });
});
