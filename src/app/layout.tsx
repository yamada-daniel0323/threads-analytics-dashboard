import React from "react";
import "../../globals.css";
import Providers from "@/app/providers";

export const metadata = {
  title: "設定",
  description: "ユーザー設定ページ",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body className="min-h-screen antialiased">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
