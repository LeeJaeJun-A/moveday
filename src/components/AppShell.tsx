import React from "react";
import Link from "next/link";
import { IconExternal } from "./Icons";

interface AppShellProps {
  latestWeek?: string | null;
  regionSlug?: string | null;
  children: React.ReactNode;
}

export function AppShell({ latestWeek, regionSlug, children }: AppShellProps) {
  const genrankHref = regionSlug
    ? `https://www.genrank.com/ko-kr/r/${encodeURIComponent(regionSlug)}`
    : "https://www.genrank.com/ko-kr";

  return (
    <>
      <header className="topbar no-print">
        <div className="topbar-inner">
          <Link href="/" className="brand">
            이사날
          </Link>
          <a href={genrankHref} target="_blank" rel="noopener noreferrer" className="source-link tabular">
            출처: GenRank.com{latestWeek ? ` (${latestWeek} 기준)` : ""}
            <IconExternal size={12} />
          </a>
        </div>
      </header>

      <main className="shell">{children}</main>

      <footer className="shell site-footer no-print">
        <p>
          업체·병원 추천 출처는{" "}
          <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer">
            GenRank.com
          </a>
          {latestWeek ? ` (${latestWeek} 기준)` : ""}이며, AI 언급 빈도일 뿐 실력·만족도 순위는 아니에요.
        </p>
        <div className="link-row">
          <a href="https://www.genrank.com/methodology?hl=ko" target="_blank" rel="noopener noreferrer">
            어떻게 조사하나요
          </a>
          <a href="https://www.genrank.com/ko-kr/r" target="_blank" rel="noopener noreferrer">
            지역별 원본 데이터
          </a>
          <a href="https://www.genrank.com/ko-kr/sources" target="_blank" rel="noopener noreferrer">
            AI가 참고하는 사이트
          </a>
        </div>
      </footer>
    </>
  );
}
