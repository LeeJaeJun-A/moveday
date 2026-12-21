import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getCategorySpecByKey } from "@/lib/categories";
import { getActiveRegions, getCategoryDeepDiveBundle } from "@/lib/genrank";

interface CategoryDeepDiveProps {
  params: Promise<{ regionSlug: string; categoryKey: string }>;
}

export async function generateMetadata({
  params,
}: CategoryDeepDiveProps): Promise<Metadata> {
  const { regionSlug, categoryKey } = await params;
  const { regions } = await getActiveRegions();
  const region = regions.find((r) => r.slug === regionSlug);
  const spec = getCategorySpecByKey(categoryKey);

  if (!region) return { title: "지역을 찾을 수 없음" };
  const catLabel = spec?.labelKo ?? categoryKey;
  const title = `${region.fullNameKo} ${catLabel} — 6개 AI 답변 원문·주간 추이·출처 대조`;
  const description = `${region.fullNameKo} ${catLabel} 질문에 대한 네이버 AI 브리핑, 네이버 AI탭, 구글 AI 개요, ChatGPT, Claude, Gemini의 실제 추천 후보, 최근 주간 언급 추이 및 인용 출처를 비교합니다. (출처: GenRank.com)`;
  const ogImg = `/r/${region.slug}/${categoryKey}/opengraph-image`;

  return {
    title,
    description,
    alternates: {
      canonical: `/r/${region.slug}/${categoryKey}`,
    },
    openGraph: {
      title,
      description,
      url: `/r/${region.slug}/${categoryKey}`,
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

export default async function CategoryDeepDivePage({
  params,
}: CategoryDeepDiveProps) {
  const { regionSlug, categoryKey } = await params;
  const bundle = await getCategoryDeepDiveBundle(regionSlug, categoryKey);

  if (!bundle) {
    notFound();
  }

  const { region, pack, historyWeeks, historySeries, rawResponses } = bundle;

  return (
    <AppShell
      latestWeek={pack.weekStart}
      regionSlug={region.slug}
      regionName={region.fullNameKo}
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
        <span>/</span>
        <Link href={`/r/${region.slug}`} className="inline-link">
          {region.fullNameKo} 정착표
        </Link>
        <span>/</span>
        <span>{pack.spec.labelKo} 심층 대조</span>
      </nav>

      <section className="lead-header">
        <div>
          <h1 className="lead-title">
            {region.fullNameKo} {pack.spec.labelKo} — 6개 AI 답변 원문과 출처 대조
          </h1>
          <p className="lead-desc">
            {pack.questionText
              ? `측정 질문 “${pack.questionText}”에 대해 각 AI 서비스가 실제로 누구를 몇 순위로 언급했는지, 최근 주간 추이와 인용 근거 웹페이지를 원문 그대로 대조합니다.`
              : `${pack.spec.labelKo} 부문의 주간 측정 순위와 6개 AI 서비스별 언급 분포를 확인합니다.`}
          </p>
        </div>

        <div className="lead-facts tabular">
          <div className="fact-box">
            적용 지수 <strong>{pack.scopeLabel}</strong>
          </div>
          {pack.weekStart ? (
            <div className="fact-box">
              측정 주차 <strong>{pack.weekStart}</strong>
            </div>
          ) : null}
          <a
            href={pack.genrankCategoryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="fact-box inline-link"
          >
            출처: GenRank.com 원본 열기
          </a>
        </div>
      </section>

      {/* 1. Candidate Cross-Mention Table */}
      <section style={{ marginTop: "1.5rem" }}>
        <article className="category-sheet">
          <div className="sheet-header">
            <div className="sheet-title-row">
              <h2 className="sheet-title">교차 언급 후보 비교표</h2>
              <span className="tag-badge">{pack.places.length}개 후보</span>
              {pack.fromWeek4w && pack.toWeek4w ? (
                <span className="tag-badge tabular">
                  4주 누적 구간: {pack.fromWeek4w} ~ {pack.toWeek4w}
                </span>
              ) : null}
            </div>
            <div className="sheet-meta-links">
              {pack.questionSlug ? (
                <Link
                  href={`/q/${encodeURIComponent(pack.questionSlug)}`}
                  prefetch={false}
                  className="mini-pill-link"
                >
                  질문 전용 페이지 (/q/{pack.questionSlug})
                </Link>
              ) : null}
              {pack.genrankQuestionUrl ? (
                <a
                  href={pack.genrankQuestionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-link"
                >
                  GenRank 질문 원본
                </a>
              ) : null}
              <a
                href={pack.genrankCategoryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-link"
              >
                출처: GenRank.com 카테고리 페이지
              </a>
            </div>
          </div>

          {pack.places.length === 0 ? (
            <div className="state-notice">
              현재 주차에 측정된 후보 데이터가 없습니다.
            </div>
          ) : (
            <div className="table-scroll">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>업체·브랜드</th>
                    <th>이번 주 언급 AI</th>
                    <th>4주 누적 언급</th>
                    <th>6개 AI 서비스별 세부 순위</th>
                  </tr>
                </thead>
                <tbody>
                  {pack.places.map((place) => (
                    <tr key={place.id}>
                      <td className="place-name-cell">
                        <Link
                          href={`/b/${encodeURIComponent(place.slug)}`}
                          prefetch={false}
                          className="place-name-link"
                        >
                          {place.name}
                        </Link>
                        <div className="place-sub-actions">
                          <a
                            href={place.naverMapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-link"
                          >
                            네이버 지도
                          </a>
                          <a
                            href={place.kakaoMapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-link"
                          >
                            카카오맵
                          </a>
                          <a
                            href={place.genrankEntityUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-link"
                          >
                            출처: GenRank.com 업체 기록
                          </a>
                        </div>
                      </td>
                      <td className="tabular">
                        <strong>6곳 중 {place.modelsThisWeekCount}곳</strong>
                        <div style={{ marginTop: "0.2rem" }}>
                          {place.crossGroupVerified ? (
                            <span className="tag-badge tag-verified">검색·대화형 교차</span>
                          ) : (
                            <span className="tag-badge">단일 유형 언급</span>
                          )}
                        </div>
                      </td>
                      <td className="tabular">
                        {place.totalTrials4w}회 측정 중 <strong>{place.totalMentions4w}회</strong>
                        {place.bestMeanRank4w !== null ? (
                          <div
                            style={{
                              fontSize: "var(--text-xs)",
                              color: "var(--color-ink-muted)",
                            }}
                          >
                            평균 언급 순위 {place.bestMeanRank4w}위
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <div className="surface-strip">
                          {place.modelCells.map((cell) => {
                            const hitNow = cell.rankThisWeek !== null;
                            const hit4w = cell.mentions4w > 0;
                            return (
                              <div
                                key={cell.modelId}
                                className={
                                  hitNow
                                    ? "surface-cell is-hit"
                                    : hit4w
                                      ? "surface-cell is-4w-only"
                                      : "surface-cell"
                                }
                              >
                                <span className="surface-label">{cell.shortLabel}</span>
                                <span className="surface-val">
                                  {hitNow
                                    ? `#${cell.rankThisWeek}`
                                    : hit4w
                                      ? `4주 ${cell.mentions4w}회`
                                      : "-"}
                                </span>
                              </div>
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
      </section>

      {/* 2. Weekly Consecutive Mention History */}
      {historyWeeks.length > 0 && historySeries.length > 0 ? (
        <section style={{ marginTop: "1.5rem" }}>
          <article className="category-sheet">
            <div className="sheet-header">
              <div className="sheet-title-row">
                <h2 className="sheet-title">
                  최근 {historyWeeks.length}주 연속 언급 추이 (일시적 바이럴 여부 확인)
                </h2>
              </div>
              <span style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-muted)" }}>
                각 주차별 언급한 AI 서비스 수 (출처: GenRank.com 주간 기록)
              </span>
            </div>
            <div className="table-scroll">
              <table className="ledger-table tabular">
                <thead>
                  <tr>
                    <th>업체명</th>
                    {historyWeeks.map((wk) => (
                      <th key={wk}>{wk.slice(5)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {historySeries.map((row) => (
                    <tr key={row.entityId}>
                      <td style={{ fontWeight: 700 }}>
                        <Link
                          href={`/b/${encodeURIComponent(row.slug)}`}
                          prefetch={false}
                          className="place-name-link"
                        >
                          {row.name}
                        </Link>
                      </td>
                      {row.weeklyMentions.map((wm) => (
                        <td key={wm.weekStart}>
                          {wm.modelsMentioning > 0 ? (
                            <span className="tag-badge tag-verified">
                              {wm.modelsMentioning}개 AI
                              {wm.bestRank ? ` (최고 ${wm.bestRank}위)` : ""}
                            </span>
                          ) : (
                            <span style={{ color: "var(--color-ink-muted)" }}>-</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </section>
      ) : null}

      {/* 3. Raw AI Model Responses & Cited Web Pages */}
      {rawResponses.length > 0 ? (
        <section style={{ marginTop: "1.5rem" }}>
          <div className="stage-head">
            <h2 className="stage-title">6개 AI 서비스별 실제 답변 원문과 인용 출처</h2>
            <span className="stage-timing">
              출처: GenRank.com ({pack.weekStart} 주간 측정 원문)
            </span>
          </div>

          {rawResponses.map((resp) => (
            <article key={resp.modelId} className="category-sheet">
              <div className="sheet-header">
                <div className="sheet-title-row">
                  <h3 className="sheet-title">{resp.modelKoName}</h3>
                  <span className="tag-badge">
                    {resp.group === "search" ? "포털 검색형 AI" : "대화형 AI"}
                  </span>
                  <span className="tag-badge tabular">
                    언급 업체 {resp.entities.length}곳 / 인용 링크 {resp.citations.length}건
                  </span>
                </div>
                {pack.genrankQuestionUrl ? (
                  <a
                    href={pack.genrankQuestionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-link"
                    style={{ fontSize: "var(--text-xs)" }}
                  >
                    출처: GenRank.com 원문 보기
                  </a>
                ) : null}
              </div>

              <div style={{ padding: "1rem 1.1rem" }}>
                {resp.entities.length > 0 ? (
                  <div
                    className="chip-group"
                    style={{ marginBottom: "0.75rem", fontSize: "var(--text-xs)" }}
                  >
                    <strong>추출 순위:</strong>
                    {resp.entities.map((e) => (
                      <Link
                        key={`${e.slug}-${e.rank}`}
                        href={`/b/${encodeURIComponent(e.slug)}`}
                        prefetch={false}
                        className="tag-badge inline-link"
                      >
                        {e.rank}위 {e.name}
                      </Link>
                    ))}
                  </div>
                ) : null}

                <p
                  style={{
                    fontSize: "var(--text-sm)",
                    color: "var(--color-ink-2)",
                    whiteSpace: "pre-line",
                    lineHeight: 1.65,
                  }}
                >
                  {resp.responseText
                    ? resp.responseText.length > 650
                      ? `${resp.responseText.slice(0, 650)}…`
                      : resp.responseText
                    : "이번 주 텍스트 응답이 비어 있습니다."}
                </p>

                {resp.citations.length > 0 ? (
                  <div
                    style={{
                      marginTop: "0.85rem",
                      paddingTop: "0.7rem",
                      borderTop: "1px solid var(--color-line)",
                      fontSize: "var(--text-xs)",
                    }}
                  >
                    <strong>이 답변이 인용한 웹 출처:</strong>
                    <ul className="citation-list">
                      {resp.citations.slice(0, 6).map((c, idx) => (
                        <li key={`${c.url}-${idx}`}>
                          [{c.typeKo}]{" "}
                          <a
                            href={c.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-link"
                          >
                            {c.title}
                          </a>{" "}
                          <span style={{ color: "var(--color-ink-muted)" }}>
                            ({c.domain})
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </article>
          ))}
        </section>
      ) : null}

      <div style={{ marginTop: "1.5rem" }}>
        <Link href={`/r/${region.slug}`} className="btn-primary">
          {region.fullNameKo} 전체 이사 정착표로 돌아가기
        </Link>
      </div>
    </AppShell>
  );
}
