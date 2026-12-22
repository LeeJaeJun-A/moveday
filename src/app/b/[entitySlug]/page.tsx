import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { IconExternal } from "@/components/Icons";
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
    return { title: "없는 업체예요" };
  }

  const regionPrefix = overview.entity.region?.name_ko
    ? `${overview.entity.region.name_ko} `
    : "";
  const title = `${regionPrefix}${overview.entity.name}, AI가 얼마나 추천했을까요?`;
  const description = `${regionPrefix}${overview.entity.name}을(를) AI가 어떤 질문에 추천했는지, 함께 추천한 곳은 어디인지 모았어요. (출처: GenRank.com)`;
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

  const { entity, questions, co_mentions, sources } = overview;
  const genrankEntityUrl = `https://www.genrank.com/ko-kr/e/${encodeURIComponent(entity.slug)}`;
  const regionLabel = entity.region?.name_ko ?? "";
  const mapQuery = regionLabel ? `${regionLabel} ${entity.name}` : entity.name;
  const naverMapUrl = `https://map.naver.com/p/search/${encodeURIComponent(mapQuery)}`;
  const kakaoMapUrl = `https://map.kakao.com/?q=${encodeURIComponent(mapQuery)}`;

  const website = entity.website
    ? entity.website.startsWith("http")
      ? entity.website
      : `https://${entity.website}`
    : null;
  const score = entity.score_summary;
  const week = overview.meta.week_start;

  const sourceLink = (
    <a href={genrankEntityUrl} target="_blank" rel="noopener noreferrer" className="source-link tabular">
      출처: GenRank.com{week ? ` (${week} 기준)` : ""}
      <IconExternal size={12} />
    </a>
  );

  return (
    <AppShell latestWeek={week} regionSlug={entity.region?.slug ?? null}>
      <nav aria-label="현재 위치" className="crumbs">
        <Link href="/">홈</Link>
        {entity.region ? (
          <>
            <span aria-hidden="true">/</span>
            <Link href={`/r/${entity.region.slug}`} prefetch={false}>
              {entity.region.name_ko}
            </Link>
          </>
        ) : null}
      </nav>

      <header className="page-head">
        <h1>{entity.name}</h1>
        {entity.description ? <p>{entity.description}</p> : null}
        <p>
          {score
            ? `최근 4주 동안 AI에게 ${score.trials_4w}번 물었더니 ${score.mentions_4w}번 추천했어요. `
            : ""}
          실력이나 만족도 순위는 아니에요.
        </p>
        <div className="btn-row">
          {entity.region ? (
            <>
              <a href={naverMapUrl} target="_blank" rel="noopener noreferrer" className="btn-primary">
                네이버 지도에서 보기
              </a>
              <a href={kakaoMapUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                카카오맵에서 보기
              </a>
            </>
          ) : null}
          {website ? (
            <a
              href={website}
              target="_blank"
              rel="noopener noreferrer"
              className={entity.region ? "btn-secondary" : "btn-primary"}
            >
              홈페이지 가기
            </a>
          ) : null}
        </div>
      </header>

      <section className="block">
        <h2>이렇게 물었을 때 추천했어요</h2>
        {questions.length === 0 ? (
          <p className="state-notice">최근 4주 동안 추천한 질문이 없어요.</p>
        ) : (
          <ul className="place-list">
            {questions.map((q) => (
              <li key={q.slug}>
                <div className="place-main">
                  <Link href={`/q/${encodeURIComponent(q.slug)}`} prefetch={false} className="place-name">
                    “{q.text}”
                  </Link>
                  <p className="excerpt">
                    {q.models
                      .filter((m) => m.mentions > 0)
                      .map((m) => `${formatModelShortLabel(m.model_id)} ${m.trials}번 중 ${m.mentions}번`)
                      .join(", ")}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {sourceLink}
      </section>

      {co_mentions.length > 0 ? (
        <section className="block">
          <h2>같이 추천받은 곳</h2>
          <ul className="place-list">
            {co_mentions.slice(0, 8).map((peer) => (
              <li key={peer.id}>
                <Link href={`/b/${encodeURIComponent(peer.slug)}`} prefetch={false} className="place-name">
                  {peer.name}
                </Link>
                <span className="when">답변 {peer.answers}개에 함께 나왔어요</span>
              </li>
            ))}
          </ul>
          {sourceLink}
        </section>
      ) : null}

      {sources.length > 0 ? (
        <section className="block">
          <h2>AI가 참고한 사이트</h2>
          <ul className="place-list">
            {sources.slice(0, 10).map((src) => (
              <li key={src.domain}>
                <div className="place-main">
                  <strong>{src.domain}</strong>
                  <p className="excerpt">{SOURCE_TYPE_KO[src.type] ?? SOURCE_TYPE_KO.other}</p>
                </div>
                <span className="when">답변 {src.answers}개</span>
              </li>
            ))}
          </ul>
          {sourceLink}
        </section>
      ) : null}
    </AppShell>
  );
}
