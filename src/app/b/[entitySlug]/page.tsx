import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { formatModelShortLabel, SOURCE_TYPE_KO } from "@/lib/categories";
import { getEntityDetailBundle } from "@/lib/genrank";

interface BrandPageProps {
  params: Promise<{ entitySlug: string }>;
}

export async function generateMetadata({ params }: BrandPageProps): Promise<Metadata> {
  const { entitySlug } = await params;
  const decodedSlug = decodeURIComponent(entitySlug);
  const overview = await getEntityDetailBundle(decodedSlug);

  if (!overview) {
    return { title: "업체 정보를 찾을 수 없음" };
  }

  const regionPrefix = overview.entity.region?.name_ko
    ? `${overview.entity.region.name_ko} `
    : "";
  const title = `${regionPrefix}${overview.entity.name} — 6개 AI 추천 질문·동시 언급 후보·출처 기록`;
  const description = `${regionPrefix}${overview.entity.name}의 최근 4주 AI 검색 언급 빈도, 함께 비교되는 경쟁 후보 및 인용 출처 도메인 분석입니다. (출처: GenRank.com)`;
  const encoded = encodeURIComponent(overview.entity.slug);
  const ogImg = `/b/${encoded}/opengraph-image`;

  return {
    title,
    description,
    alternates: {
      canonical: `/b/${encoded}`,
    },
    openGraph: {
      title,
      description,
      url: `/b/${encoded}`,
      images: [{ url: ogImg, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImg],
    },
  };
}

export default async function BrandDetailPage({ params }: BrandPageProps) {
  const { entitySlug } = await params;
  const decodedSlug = decodeURIComponent(entitySlug);
  const overview = await getEntityDetailBundle(decodedSlug);

  if (!overview) {
    notFound();
  }

  const { entity, categories, questions, co_mentions, sources } = overview;
  const genrankEntityUrl = `https://www.genrank.com/ko-kr/e/${encodeURIComponent(entity.slug)}`;
  const regionLabel = entity.region?.name_ko ?? "";
  const mapQuery = regionLabel ? `${regionLabel} ${entity.name}` : entity.name;
  const naverMapUrl = `https://map.naver.com/p/search/${encodeURIComponent(mapQuery)}`;
  const kakaoMapUrl = `https://map.kakao.com/?q=${encodeURIComponent(mapQuery)}`;

  return (
    <AppShell
      latestWeek={overview.meta.week_start}
      regionSlug={entity.region?.slug ?? null}
      regionName={entity.region?.name_ko ?? null}
    >
      <nav
        aria-label="경로 탐색"
        style={{
          paddingTop: "1.2rem",
          fontSize: "var(--text-xs)",
          color: "var(--color-ink-muted)",
          display: "flex",
          gap: "0.5rem",
          flexWrap: "wrap",
        }}
      >
        <Link href="/" className="inline-link">
          이사날 홈
        </Link>
        {entity.region ? (
          <>
            <span>/</span>
            <Link href={`/r/${entity.region.slug}`} className="inline-link">
              {entity.region.name_ko} 정착표
            </Link>
          </>
        ) : null}
        <span>/</span>
        <span>{entity.name}</span>
      </nav>

      <section className="lead-header">
        <div>
          <h1 className="lead-title">
            {regionLabel ? `${regionLabel} ` : ""}
            {entity.name}
          </h1>
          <p className="lead-desc">
            {entity.description ||
              `GenRank.com 한국어 지수에서 집계된 ${entity.name}의 최근 4주 질문별 AI 언급 기록, 함께 비교된 동네 경쟁 후보, 인용 출처 도메인 내역입니다.`}
          </p>
          <div
            style={{
              marginTop: "0.85rem",
              display: "flex",
              flexWrap: "wrap",
              gap: "0.5rem",
            }}
          >
            <a
              href={naverMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary"
            >
              네이버 지도에서 위치·진료시간 확인
            </a>
            <a
              href={kakaoMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
            >
              카카오맵 검색
            </a>
            <a
              href={genrankEntityUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
            >
              출처: GenRank.com 원본 프로필
            </a>
            {entity.website ? (
              <a
                href={
                  entity.website.startsWith("http")
                    ? entity.website
                    : `https://${entity.website}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary"
              >
                공식 웹사이트 ({entity.site?.host ?? entity.website})
              </a>
            ) : null}
          </div>
        </div>

        <div className="lead-facts tabular">
          {entity.score_summary ? (
            <>
              <div className="fact-box">
                4주 포함률{" "}
                <strong>
                  {Math.round(entity.score_summary.inclusion_rate_4w * 100)}%
                </strong>
              </div>
              <div className="fact-box">
                4주 언급{" "}
                <strong>
                  {entity.score_summary.trials_4w}회 중{" "}
                  {entity.score_summary.mentions_4w}회
                </strong>
              </div>
            </>
          ) : null}
          {categories[0] ? (
            <div className="fact-box">
              {categories[0].name_ko} 전국 <strong>{categories[0].rank}위</strong>
            </div>
          ) : null}
        </div>
      </section>

      <div className="workspace-columns">
        <div>
          {/* Questions mentioning this entity */}
          <article className="category-sheet">
            <div className="sheet-header">
              <h2 className="sheet-title">이 후보가 언급된 실제 AI 측정 질문</h2>
              <a
                href={genrankEntityUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-link"
                style={{ fontSize: "var(--text-xs)" }}
              >
                출처: GenRank.com
              </a>
            </div>
            {questions.length === 0 ? (
              <div className="state-notice">집계된 질문 상세 내역이 없습니다.</div>
            ) : (
              <div className="table-scroll">
                <table className="ledger-table tabular">
                  <thead>
                    <tr>
                      <th>측정 질문</th>
                      <th>4주 포함률 / 평균 순위</th>
                      <th>AI 서비스별 4주 언급</th>
                    </tr>
                  </thead>
                  <tbody>
                    {questions.map((q) => (
                      <tr key={q.slug}>
                        <td>
                          <div style={{ fontWeight: 700 }}>
                            <Link
                              href={`/q/${encodeURIComponent(q.slug)}`}
                              prefetch={false}
                              className="place-name-link"
                            >
                              “{q.text}”
                            </Link>
                          </div>
                          <div style={{ fontSize: "var(--text-xs)", marginTop: "0.2rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                            <Link
                              href={`/q/${encodeURIComponent(q.slug)}`}
                              prefetch={false}
                              className="mini-pill-link"
                            >
                              6개 AI 원문 보기
                            </Link>
                            <a
                              href={`https://www.genrank.com/ko-kr/q/${encodeURIComponent(q.slug)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-link"
                            >
                              출처: GenRank.com ({q.from_week} ~ {q.to_week})
                            </a>
                          </div>
                        </td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          <strong>{Math.round(q.inclusion_rate_4w * 100)}%</strong>
                          {q.mean_rank !== null ? (
                            <div
                              style={{
                                fontSize: "var(--text-xs)",
                                color: "var(--color-ink-muted)",
                              }}
                            >
                              평균 {Number(q.mean_rank).toFixed(1)}위
                            </div>
                          ) : null}
                        </td>
                        <td>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem" }}>
                            {q.models
                              .filter((m) => m.mentions > 0)
                              .map((m) => {
                                const label = formatModelShortLabel(m.model_id);
                                return (
                                  <span
                                    key={m.model_id}
                                    className="tag-badge tag-verified"
                                  >
                                    {label} {m.mentions}/{m.trials}회
                                  </span>
                                );
                              })}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>

          {/* Co-mentioned competitors */}
          {co_mentions.length > 0 ? (
            <article className="category-sheet">
              <div className="sheet-header">
                <h2 className="sheet-title">
                  같은 AI 답변에서 나란히 비교·언급된 경쟁 후보
                </h2>
                <span style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-muted)" }}>
                  방문·견적 비교 시 함께 확인하면 좋은 대안 (최근 4주)
                </span>
              </div>
              <div className="table-scroll">
                <table className="ledger-table tabular">
                  <thead>
                    <tr>
                      <th>비교 후보명</th>
                      <th>동시 언급 답변 수</th>
                      <th>교차 AI 수</th>
                    </tr>
                  </thead>
                  <tbody>
                    {co_mentions.slice(0, 8).map((peer) => (
                      <tr key={peer.id}>
                        <td>
                          <Link
                            href={`/b/${encodeURIComponent(peer.slug)}`}
                            prefetch={false}
                            className="place-name-link"
                          >
                            {peer.name}
                          </Link>
                        </td>
                        <td>{peer.answers}회 동시 언급</td>
                        <td>{peer.surfaces}개 AI 서비스</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          ) : null}
        </div>

        {/* Right Side: Cited Sources & Website Technical Reading */}
        <aside className="side-stack">
          <section className="ledger-box">
            <div className="ledger-box-head">
              <h2 className="ledger-box-title">이 후보 언급 답변의 인용 도메인</h2>
              <span style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-muted)" }}>
                출처: GenRank.com
              </span>
            </div>
            {sources.length === 0 ? (
              <p style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-muted)" }}>
                최근 4주간 집계된 외부 인용 도메인이 없습니다.
              </p>
            ) : (
              <ul className="emergency-list tabular">
                {sources.slice(0, 10).map((src) => (
                  <li key={src.domain} className="emergency-row">
                    <div>
                      <div style={{ fontWeight: 700 }}>{src.domain}</div>
                      <div
                        style={{
                          fontSize: "var(--text-xs)",
                          color: "var(--color-ink-muted)",
                        }}
                      >
                        {SOURCE_TYPE_KO[src.type] ?? SOURCE_TYPE_KO.other}
                      </div>
                    </div>
                    <span style={{ fontSize: "var(--text-xs)", fontWeight: 700 }}>
                      {src.answers}회 ({src.surfaces}개 AI)
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {entity.site ? (
            <section className="ledger-box tabular">
              <div className="ledger-box-head">
                <h2 className="ledger-box-title">공식 웹사이트 크롤러 열람 정보</h2>
                <span style={{ fontSize: "var(--text-xs)" }}>{entity.site.host}</span>
              </div>
              <ul className="emergency-list">
                <li className="emergency-row">
                  <span className="emergency-cat">자사 사이트 직접 인용</span>
                  <strong>{entity.site.cited_answers ?? 0}회</strong>
                </li>
                {entity.site.reading ? (
                  <>
                    <li className="emergency-row">
                      <span className="emergency-cat">HTTPS / robots.txt</span>
                      <strong>
                        {entity.site.reading.https ? "HTTPS 적용" : "HTTP"} /{" "}
                        {entity.site.reading.robots ?? "미확인"}
                      </strong>
                    </li>
                    <li className="emergency-row">
                      <span className="emergency-cat">sitemap / llms.txt</span>
                      <strong>
                        sitemap {entity.site.reading.sitemap ? "있음" : "없음"} / llms.txt{" "}
                        {entity.site.reading.llms_txt ? "있음" : "없음"}
                      </strong>
                    </li>
                  </>
                ) : null}
                {entity.site.links?.linking_domains ? (
                  <li className="emergency-row">
                    <span className="emergency-cat">외부 연결 도메인</span>
                    <strong>
                      {entity.site.links.linking_domains.toLocaleString("ko-KR")}개
                    </strong>
                  </li>
                ) : null}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>
    </AppShell>
  );
}
