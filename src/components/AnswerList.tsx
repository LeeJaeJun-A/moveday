import React from "react";
import Link from "next/link";
import type { CitationItem } from "@/lib/types";
import { IconExternal } from "./Icons";

interface AiAnswer {
  modelId: string;
  modelKoName: string;
  responseText: string | null;
  entities: Array<{ slug: string; name: string; rank: number }>;
  citations: Array<Pick<CitationItem, "url" | "title" | "domain" | "typeKo">>;
}

const MAX_TEXT = 700;
const MAX_CITATIONS = 8;

export function AnswerList({
  answers,
  sourceUrl,
  weekStart,
}: {
  answers: AiAnswer[];
  sourceUrl: string;
  weekStart: string | null;
}) {
  return answers.map((a) => (
    <article key={a.modelId} className="block">
      <h2>{a.modelKoName}</h2>
      {a.entities.length > 0 ? (
        <ol className="rank-order">
          {a.entities.map((e) => (
            <li key={`${e.slug}-${e.rank}`}>
              <Link href={`/b/${encodeURIComponent(e.slug)}`} prefetch={false}>
                {e.rank}. {e.name}
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="state-notice">추천한 곳이 없어요.</p>
      )}
      <p className="answer">
        {a.responseText
          ? a.responseText.length > MAX_TEXT
            ? `${a.responseText.slice(0, MAX_TEXT)}…`
            : a.responseText
          : "이번 주에는 답변이 없었어요."}
      </p>
      {a.citations.length > 0 ? (
        <details>
          <summary>AI가 참고한 글 {Math.min(a.citations.length, MAX_CITATIONS)}개</summary>
          <ul className="citation-list">
            {a.citations.slice(0, MAX_CITATIONS).map((c, i) => (
              <li key={`${c.url}-${i}`}>
                <a href={c.url} target="_blank" rel="noopener noreferrer">
                  {c.title}
                </a>{" "}
                <span>
                  {c.domain}, {c.typeKo}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="source-link tabular">
        출처: GenRank.com{weekStart ? ` (${weekStart} 기준)` : ""}
        <IconExternal size={12} />
      </a>
    </article>
  ));
}
