import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "一新内容管理", template: "%s · 一新内容管理" },
  description: "YiMiaoSL 的私有内容管理后台",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
