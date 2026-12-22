import type { Metadata, Viewport } from "next";
import "./globals.css";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://moveday-five.vercel.app";

export const viewport: Viewport = {
  themeColor: "#fdfeff",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "이사날, 이사 비용부터 동네 병원까지",
    template: "%s | 이사날",
  },
  description:
    "날짜와 평수만 고르면 이사 비용을 계산해 드려요. 손없는날을 피하면 얼마나 아끼는지 비교하고, 새 동네 병원과 업체도 미리 골라두세요. (출처: GenRank.com)",
  keywords: [
    "이사 체크리스트",
    "포장이사 비용 계산기",
    "손없는날 계산",
    "입주청소 비용",
    "동네 병원 찾기",
    "이사 할 일",
    "GenRank",
    "젠랭크",
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "이사날 (MoveDay)",
    title: "이사날, 이사 비용부터 동네 병원까지",
    description:
    "날짜와 평수만 고르면 이사 비용을 계산해 드려요. 손없는날을 피하면 얼마나 아끼는지 비교하고, 새 동네 병원과 업체도 미리 골라두세요. (출처: GenRank.com)",
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: "이사날, 이사 비용부터 동네 병원까지",
    description:
    "날짜와 평수만 고르면 이사 비용을 계산해 드려요. 손없는날을 피하면 얼마나 아끼는지 비교하고, 새 동네 병원과 업체도 미리 골라두세요. (출처: GenRank.com)",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          as="style"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
