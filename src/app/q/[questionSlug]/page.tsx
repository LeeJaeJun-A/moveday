import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { IconExternal } from "@/components/Icons";
import { getQuestionDetailBundle } from "@/lib/genrank";

interface QuestionPageProps {
  params: Promise<{ questionSlug: string }>;
}

export async function generateMetadata({
  params,
}: QuestionPageProps): Promise<Metadata> {
  const { questionSlug } = await params;
  const decoded = decodeURIComponent(questionSlug);
  const bundle = await getQuestionDetailBundle(decoded);

  if (!bundle) {
    return { title: "질문 기록을 찾을 수 없음" };
  }

  const title = `“${bundle.question.text}” — 6개 AI 추천 답변 원문 및 인용 출처 비교`;
  const description = `GenRank.com 주간 측정 질문 “${bundle.question.text}”(${bundle.weekStart})에 대한 네이버 AI 브리핑, 네이버 AI탭, 구글 AI 개요, ChatGPT, Claude, Gemini의 추천 순위와 인용 출처를 대조합니다.`;
  const ogImg = `/q/${encodeURIComponent(bundle.question.slug)}/opengraph-image`;

  return {
    title,
    description,
    alternates: {
      canonical: `/q/${encodeURIComponent(bundle.question.slug)}`,
    },
    openGraph: {
      title,
      description,
      url: `/q/${encodeURIComponent(bundle.question.slug)}`,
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

export default async function QuestionDetailPage({ params }: QuestionPageProps) {
  const { questionSlug } = await params;
  const decoded = decodeURIComponent(questionSlug);
  const bundle = await getQuestionDetailBundle(decoded);

  if (!bundle) {
    notFound();
  }

  const { question, weekStart, methodologyVersion, region, genrankQuestionUrl, responses } =
    bundle;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "QAPage",
    mainEntity: {
      "@type": "Question",
      name: question.text,
      answerCount: responses.length,
      suggestedAnswer: responses.slice(0, 3).map((r) => ({
        "@type": "Answer",
        author: { "@type": "Organization", name: r.modelKoName },
        text:
          r.entities.map((e) => `${e.rank}위 ${e.name}`).join(", ") ||
          r.responseText?.slice(0, 200) ||
          "응답 기록",
      })),
    },
  };

  return (
    <AppShell
      latestWeek={weekStart}
      regionSlug={region?.slug ?? null}
      regionName={region?.fullNameKo ?? null}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav
        aria-label="경로 탐색"
        style={{
          paddingTop: "1.1rem",
          fontSize: "var(--text-xs)",
          color: "var(--color-ink-muted)",
          display: "flex",
          gap: "0.45rem",
          flexWrap: "wrap",
        }}
      >
        <Link href="/" className="inline-link">
          이사날 홈
        </Link>
        {region ? (
          <>
            <span>/</span>
            <Link href={`/r/${region.slug}`} prefetch={false} className="inline-link">
              {region.fullNameKo} 정착표
            </Link>
          </>
        ) : null}
        <span>/</span>
        <span>측정 질문 원문</span>
      </nav>

      <section className="lead-header">
        <div>
          <h1 className="lead-title">“{question.text}”</h1>
          <p className="lead-desc">
            동일한 한국어 질문에 대해 6개 AI 검색·대화형 서비스가 이번 주({weekStart}) 실제로 추천한 후보 순위와 참고한 웹 출처 목록입니다.
          </p>
        </div>

        <div className="lead-facts tabular">
          <div className="fact-box">
            측정 주차 <strong>{weekStart}</strong>
          </div>
          <div className="fact-box">
            방법론 <strong>v{methodologyVersion}</strong>
          </div>
          <a
            href={genrankQuestionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="source-pill"
          >
            <span>출처: GenRank.com 질문 원본</span>
            <IconExternal size={12} />
          </a>
        </div>
      </section>

      <section style={{ marginTop: "0.75rem" }}>
        {responses.map((resp) => (
          <article key={resp.modelId} className="category-sheet">
            <div className="sheet-header">
              <div className="sheet-title-row">
                <h2 className="sheet-title">{resp.modelKoName}</h2>
                <span className="tag-badge">
                  {resp.group === "search" ? "포털 검색 AI" : "대화형 AI"}
                </span>
                <span className="tag-badge tabular">
                  후보 {resp.entities.length}곳 · 인용 출처 {resp.citations.length}건
                </span>
              </div>
              <a
                href={genrankQuestionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mini-pill-link"
              >
                <span>출처: GenRank.com</span>
                <IconExternal size={11} />
              </a>
            </div>

            <div style={{ padding: "1rem 1.05rem" }}>
              {resp.entities.length > 0 ? (
                <div
                  className="chip-group"
                  style={{ marginBottom: "0.75rem", fontSize: "var(--text-xs)" }}
                >
                  <strong>추천 순서:</strong>
                  {resp.entities.map((e) => (
                    <Link
                      key={`${e.slug}-${e.rank}`}
                      href={`/b/${encodeURIComponent(e.slug)}`}
                      prefetch={false}
                      className="mini-pill-link"
                    >
                      #{e.rank} {e.name}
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
                  ? resp.responseText.length > 700
                    ? `${resp.responseText.slice(0, 700)}…`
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
                  <strong>인용 웹 출처:</strong>
                  <ul className="citation-list">
                    {resp.citations.slice(0, 8).map((c, idx) => (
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

      <div style={{ marginTop: "1.25rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
        {region ? (
          <Link href={`/r/${region.slug}`} className="btn-primary">
            {region.fullNameKo} 이사 정착표로 돌아가기
          </Link>
        ) : (
          <Link href="/" className="btn-primary">
            이사날 홈으로 돌아가기
          </Link>
        )}
        <a
          href={genrankQuestionUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary"
        >
          <span>출처: GenRank.com 원본 페이지</span>
          <IconExternal size={12} />
        </a>
      </div>
    </AppShell>
  );
}
