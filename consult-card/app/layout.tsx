import type { Metadata, Viewport } from "next";
import { SITE } from "@/lib/model";
import "./globals.css";

export const metadata: Metadata = {
  title: "点击咨询",
  description: "点击咨询卡片，查看微信二维码，扫码或长按识别添加微信。",
  icons: { icon: "/favicon.svg" },
  robots: { index: false, follow: false },
  openGraph: {
    title: "有需求点击图片咨询",
    description: "点击查看微信二维码",
    type: "website",
    images: [
      { url: SITE + "/cover.png", width: 1200, height: 720, alt: "点击咨询" },
    ],
  },
  other: { referrer: "no-referrer" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#fbf8ee",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
