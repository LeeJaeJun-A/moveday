import type { Metadata } from "next";
import "./globals.css";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://moveday-genrank.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "이사날 — 새 동네 이사 정착표와 부대비용 계산기",
    template: "%s | 이사날",
  },
  description:
    "전국 75개 시·군·구 이사 전후 2주, 음력 손없는날 이사 비용 계산부터 치과·청소·동물병원·정비소 6개 AI 검색 교차 언급 후보와 출처 검증까지 우리 집 정착표를 만듭니다. (출처: GenRank.com)",
  keywords: [
    "이사 체크리스트",
    "포장이사 비용 계산기",
    "손없는날 계산",
    "입주청소 비용",
    "동네 병원 찾기",
    "이사 정착표",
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
    title: "이사날 — 새 동네 이사 정착표와 부대비용 계산기",
    description:
      "이사 갈 동네와 가구 구성을 고르면 손없는날 이사 예산과 6개 AI 교차 언급 병원·청소·정비소 비상연락망을 만듭니다. (출처: GenRank.com)",
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: "이사날 — 새 동네 이사 정착표와 부대비용 계산기",
    description:
      "전국 75개 시·군·구 이사 예산 계산 및 6개 AI 교차 언급 동네 인프라 정착 시트 (출처: GenRank.com)",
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
