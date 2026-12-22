"use client";

import React, { useState } from "react";
import Link from "next/link";
import { isBrokerPlatform } from "@/lib/categories";
import { describeMentions, describeQuestion, listMentioningAis } from "@/lib/mentions";
import type { EvaluatedPlace, SettlementCategoryPack } from "@/lib/types";
import { IconCheck, IconExternal } from "./Icons";

const INITIAL_COUNT = 3;
const MAX_COUNT = 5;

interface PlaceCategoryProps {
  pack: SettlementCategoryPack;
  regionSlug: string;
  pickedSlug: string | undefined;
  onPick: (place: EvaluatedPlace) => void;
  onInspect: (place: EvaluatedPlace) => void;
}

export function PlaceCategory({
  pack,
  regionSlug,
  pickedSlug,
  onPick,
  onInspect,
}: PlaceCategoryProps) {
  const [showAll, setShowAll] = useState(false);
  const places = pack.places.slice(0, MAX_COUNT);
  const hiddenCount = Math.max(0, places.length - INITIAL_COUNT);

  return (
    <article className="category">
      <div className="category-head">
        <div>
          <h3>
            {pack.spec.labelKo} <span className="scope">{pack.scopeLabel}</span>
          </h3>
          <p>{pack.spec.shortRoleKo}</p>
        </div>
        <span className="when">{pack.spec.checkTimingKo}</span>
      </div>

      {pack.status === "error" ? (
        <p className="state-notice">지금은 이 업종을 불러오지 못했어요. 잠시 뒤에 다시 열어보세요.</p>
      ) : places.length === 0 ? (
        <p className="state-notice">이번 주에는 AI가 추천한 곳이 없어요.</p>
      ) : (
        <ul className="place-list">
          {places.map((place, i) => {
            const picked = place.slug === pickedSlug;
            const excerpt = place.excerpts[0];
            const aiNames = listMentioningAis(place);
            return (
              <li
                key={place.id}
                className={picked ? "is-picked" : undefined}
                hidden={!showAll && !picked && i >= INITIAL_COUNT}
              >
                <div className="place-main">
                  <Link href={`/b/${encodeURIComponent(place.slug)}`} prefetch={false} className="place-name">
                    {place.name}
                  </Link>
                  <button type="button" className="mention" onClick={() => onInspect(place)}>
                    {describeMentions(place)}
                  </button>
                  {aiNames ? <p className="excerpt">{aiNames}</p> : null}
                  {excerpt ? (
                    <p className="excerpt">
                      “{excerpt.snippet}” <cite>{excerpt.modelShortLabel}</cite>
                    </p>
                  ) : null}
                  {isBrokerPlatform(place.name) ? (
                    <p className="excerpt">
                      업체를 이어주는 플랫폼이에요. 실제로 오는 업체 이름을 확인하세요.
                    </p>
                  ) : null}
                </div>
                <div className="place-actions">
                  {place.scope === "regional" ? (
                    <a
                      href={place.naverMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary"
                      aria-label={`${place.name} 네이버 지도에서 보기`}
                    >
                      지도
                    </a>
                  ) : null}
                  <button
                    type="button"
                    className={picked ? "btn-picked" : "btn-secondary"}
                    aria-pressed={picked}
                    aria-label={`${place.name} ${picked ? "담기 취소" : "담기"}`}
                    onClick={() => onPick(place)}
                  >
                    {picked ? <IconCheck size={15} /> : null}
                    <span>{picked ? "담음" : "담기"}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {hiddenCount > 0 ? (
        <button type="button" className="more-btn" onClick={() => setShowAll((v) => !v)}>
          {showAll ? "접기" : `${hiddenCount}곳 더 보기`}
        </button>
      ) : null}

      <div className="category-foot">
        <p>{describeQuestion(pack)}</p>
        {pack.promotionalSharePercent >= 45 ? (
          <p className="caution">
            AI가 참고한 글의 {pack.promotionalSharePercent}%가 블로그·SNS예요. 광고 글일 수 있어요.
          </p>
        ) : null}
        <div className="link-row">
          <Link href={`/r/${regionSlug}/${pack.spec.key}`} prefetch={false}>
            AI 답변 보기
          </Link>
          <a
            href={pack.genrankQuestionUrl ?? pack.genrankCategoryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="tabular"
          >
            출처: GenRank.com{pack.weekStart ? ` (${pack.weekStart} 기준)` : ""}
            <IconExternal size={12} />
          </a>
        </div>
        {pack.citations.length > 0 ? (
          <details>
            <summary>AI가 참고한 글 {pack.citations.length}개</summary>
            <ul className="citation-list">
              {pack.citations.map((c) => (
                <li key={c.url}>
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
      </div>
    </article>
  );
}
