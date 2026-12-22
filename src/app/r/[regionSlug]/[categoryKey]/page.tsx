import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { AnswerList } from "@/components/AnswerList";
import { IconExternal } from "@/components/Icons";
import { getCategorySpecByKey } from "@/lib/categories";
import { getActiveRegions, getCategoryDeepDiveBundle } from "@/lib/genrank";
import { describeMentions, describeQuestion } from "@/lib/mentions";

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

  if (!region) return { title: "없는 지역이에요" };
  const catLabel = spec?.labelKo ?? categoryKey;
  const title = `${region.fullNameKo} ${catLabel} 추천, AI 6곳의 답변`;
  const description = `${region.fullNameKo} ${catLabel}, 어디가 좋은지 네이버 AI, 구글 AI, ChatGPT, Claude, Gemini에 물어본 답변과 참고한 글을 모았어요. (출처: GenRank.com)`;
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

  const sourceUrl = pack.genrankQuestionUrl ?? pack.genrankCategoryUrl;
  const sourceLabel = `출처: GenRank.com${pack.weekStart ? ` (${pack.weekStart} 기준)` : ""}`;

  return (
    <AppShell latestWeek={pack.weekStart} regionSlug={region.slug}>
      <nav aria-label="현재 위치" className="crumbs">
        <Link href="/">홈</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/r/${region.slug}`} prefetch={false}>
          {region.fullNameKo}
        </Link>
        <span aria-hidden="true">/</span>
        <span>{pack.spec.labelKo}</span>
      </nav>

      <header className="page-head">
        <h1>
          {region.fullNameKo} {pack.spec.labelKo}, AI는 어디를 추천했을까요?
        </h1>
        <p>
          {describeQuestion(pack)}. 자주 추천받았다는 뜻이지 실력 순위는 아니에요.
        </p>
      </header>

      <section className="block">
        <div className="block-head">
          <h2>추천받은 곳</h2>
          <span>{pack.scopeLabel}</span>
        </div>
        {pack.places.length === 0 ? (
          <p className="state-notice">이번 주에는 AI가 추천한 곳이 없어요.</p>
        ) : (
          <ul className="place-list">
            {pack.places.map((place) => {
              const thisWeek = place.modelCells.filter((c) => c.rankThisWeek !== null);
              return (
                <li key={place.id}>
                  <div className="place-main">
                    <Link
                      href={`/b/${encodeURIComponent(place.slug)}`}
                      prefetch={false}
                      className="place-name"
                    >
                      {place.name}
                    </Link>
                    <p className="mention">{describeMentions(place)}</p>
                    {thisWeek.length > 0 ? (
                      <p className="excerpt">
                        {thisWeek.map((c) => `${c.shortLabel} ${c.rankThisWeek}번째`).join(", ")}
                      </p>
                    ) : null}
                  </div>
                  {place.scope === "regional" ? (
                    <div className="place-actions">
                      <a
                        href={place.naverMapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary"
                        aria-label={`${place.name} 네이버 지도에서 보기`}
                      >
                        지도
                      </a>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        <div className="link-row">
          <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="tabular">
            {sourceLabel}
            <IconExternal size={12} />
          </a>
          {pack.questionSlug ? (
            <Link href={`/q/${encodeURIComponent(pack.questionSlug)}`} prefetch={false}>
              이 질문만 따로 보기
            </Link>
          ) : null}
        </div>
      </section>

      {historyWeeks.length > 0 && historySeries.length > 0 ? (
        <section className="block">
          <div className="block-head">
            <h2>꾸준히 추천받았나요?</h2>
            <span>한 주에 AI 몇 곳이 추천했는지</span>
          </div>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="주별 추천 기록">
            <table className="data-table week-table tabular">
              <thead>
                <tr>
                  <th>이름</th>
                  {historyWeeks.map((wk) => (
                    <th key={wk}>
                      {Number(wk.slice(5, 7))}/{Number(wk.slice(8, 10))}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {historySeries.map((row) => (
                  <tr key={row.entityId}>
                    <td>
                      <Link href={`/b/${encodeURIComponent(row.slug)}`} prefetch={false}>
                        {row.name}
                      </Link>
                    </td>
                    {row.weeklyMentions.map((wm) => (
                      <td key={wm.weekStart} className={wm.modelsMentioning > 0 ? undefined : "is-empty"}>
                        {wm.modelsMentioning > 0 ? `${wm.modelsMentioning}곳` : "없음"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="source-link tabular">
            {sourceLabel}
            <IconExternal size={12} />
          </a>
        </section>
      ) : null}

      <AnswerList answers={rawResponses} sourceUrl={sourceUrl} weekStart={pack.weekStart} />

      <div className="btn-row">
        <Link href={`/r/${region.slug}`} prefetch={false} className="btn-primary">
          {region.nameKo} 이사 비용 보러 가기
        </Link>
      </div>
    </AppShell>
  );
}
