import type { Metadata } from "next";
import { StudioShell } from "@/components/StudioShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "WALLSTREET STUDIO — 本地全赛道视频制片台",
  description: "财经深度解说 · 商业带货工坊 · 实体探访工坊 — 0 元本地动效与免费语音一站式出片",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>
        <StudioShell>{children}</StudioShell>
      </body>
    </html>
  );
}
