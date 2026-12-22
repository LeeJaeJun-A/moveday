import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { AnswerList } from "@/components/AnswerList";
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
    return { title: "없는 질문이에요" };
  }

  const title = `“${bundle.question.text}” AI 6곳의 답변`;
  const description = `“${bundle.question.text}”라고 네이버 AI, 구글 AI, ChatGPT, Claude, Gemini에 똑같이 물어본 답변과 참고한 글이에요. (출처: GenRank.com, ${bundle.weekStart} 기준)`;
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

  const { question, weekStart, region, genrankQuestionUrl, responses } = bundle;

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
    <AppShell latestWeek={weekStart} regionSlug={region?.slug ?? null}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav aria-label="현재 위치" className="crumbs">
        <Link href="/">홈</Link>
        {region ? (
          <>
            <span aria-hidden="true">/</span>
            <Link href={`/r/${region.slug}`} prefetch={false}>
              {region.fullNameKo}
            </Link>
          </>
        ) : null}
      </nav>

      <header className="page-head">
        <h1>“{question.text}”</h1>
        <p>AI {responses.length}곳에 똑같이 물어본 이번 주 답변이에요. 실력이나 만족도 순위는 아니에요.</p>
      </header>

      <AnswerList answers={responses} sourceUrl={genrankQuestionUrl} weekStart={weekStart} />

      <div className="btn-row">
        <Link href={region ? `/r/${region.slug}` : "/"} prefetch={false} className="btn-primary">
          {region ? `${region.nameKo} 이사 비용 보러 가기` : "이사 비용 보러 가기"}
        </Link>
      </div>
    </AppShell>
  );
}
