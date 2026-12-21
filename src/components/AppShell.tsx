import React from "react";
import Link from "next/link";
import { IconExternal } from "./Icons";

interface AppShellProps {
  latestWeek?: string | null;
  regionSlug?: string | null;
  regionName?: string | null;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  latestWeek,
  regionSlug,
  regionName,
  headerAction,
  children,
}: AppShellProps) {
  const genrankHref = regionSlug
    ? `https://www.genrank.com/ko-kr/r/${encodeURIComponent(regionSlug)}`
    : "https://www.genrank.com/ko-kr";

  return (
    <div>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <Link href="/" className="brand-mark">
              <span className="brand-logo-box">M</span>
              <span>이사날</span>
            </Link>
            <span className="brand-divider" aria-hidden="true">
              /
            </span>
            <span className="brand-tagline">
              새 동네 생활 인프라 정착표와 이사 부대비용 계산기
            </span>
          </div>

          <div className="topbar-meta">
            {headerAction}
            {latestWeek ? (
              <span className="tag-badge tabular">{latestWeek} 주간 측정</span>
            ) : null}
            <a
              href={genrankHref}
              target="_blank"
              rel="noopener noreferrer"
              className="source-pill"
            >
              <span>
                출처: GenRank.com{regionName ? ` (${regionName})` : ""}
              </span>
              <IconExternal size={12} />
            </a>
          </div>
        </div>
      </header>

      <main className="shell-wrap">{children}</main>

      <footer className="shell-wrap site-footer">
        <div>
          <p>
            <strong>출처: GenRank.com</strong>
            {latestWeek ? ` (${latestWeek} 주간 측정 기준)` : ""} — 모든 업종·업체 언급 빈도와 인용 출처 데이터는{" "}
            <a
              href="https://www.genrank.com/ko-kr"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-link"
            >
              GenRank.com 한국어 지수
            </a>
            (API v2)에서 제공받습니다.
          </p>
          <p style={{ marginTop: "0.28rem" }}>
            유의사항: AI 추천 언급 횟수 및 순위는 의료·시술 품질, 소비자 만족도 또는 매출 순위를 뜻하지 않습니다. 방문·계약 전 진료 시간, 자격 및 상세 견적을 직접 확인하세요.
          </p>
        </div>
        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
          <a
            href="https://www.genrank.com/methodology?hl=ko"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-link"
          >
            GenRank 측정 방법론
          </a>
          <a
            href="https://www.genrank.com/ko-kr/r"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-link"
          >
            전국 75개 지역 원본 지수
          </a>
          <a
            href="https://www.genrank.com/ko-kr/sources"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-link"
          >
            AI 인용 출처 통계
          </a>
        </div>
      </footer>
    </div>
  );
}
