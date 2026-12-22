"use client";

import React from "react";
import Link from "next/link";
import { isBrokerPlatform } from "@/lib/categories";
import { describeMentions, describeQuestion } from "@/lib/mentions";
import { Dialog } from "./Dialog";
import { IconExternal } from "./Icons";
import type { PickedPlace } from "./PickSheet";

interface PlaceDrawerProps {
  target: PickedPlace;
  isPicked: boolean;
  onPick: () => void;
  onClose: () => void;
}

export function PlaceDrawer({ target, isPicked, onPick, onClose }: PlaceDrawerProps) {
  const { pack, place } = target;
  const hasWeekly = place.modelsThisWeekCount !== null;

  return (
    <Dialog title={place.name} variant="drawer" onClose={onClose}>
      <p>
        {describeMentions(place)}. {describeQuestion(pack)}.
      </p>
      {isBrokerPlatform(place.name) ? (
        <p className="fine-print">업체를 이어주는 플랫폼이에요. 실제로 오는 업체 이름을 확인하세요.</p>
      ) : null}

      {place.excerpts.map((ex) => (
        <blockquote key={ex.modelShortLabel}>
          “{ex.snippet}” <cite>{ex.modelShortLabel}</cite>
        </blockquote>
      ))}

      <table className="data-table tabular">
        <thead>
          <tr>
            <th>AI</th>
            {hasWeekly ? <th>이번 주</th> : null}
            <th>최근 4주</th>
          </tr>
        </thead>
        <tbody>
          {place.modelCells.map((cell) => (
            <tr key={cell.modelId}>
              <td>{cell.modelName}</td>
              {hasWeekly ? (
                <td>{cell.rankThisWeek !== null ? `${cell.rankThisWeek}번째 추천` : "안 나옴"}</td>
              ) : null}
              <td>
                {cell.trials4w}번 중 {cell.mentions4w}번
              </td>
            </tr>
          ))}
        </tbody>
      </table>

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

      <p className="fine-print">AI가 자주 추천했다는 뜻이지, 실력이나 만족도 순위는 아니에요.</p>

      <div className="drawer-foot">
        <div className="drawer-actions">
          <button type="button" className="btn-primary" onClick={onPick}>
            {isPicked ? "담은 곳에서 빼기" : "담기"}
          </button>
          {place.scope === "regional" ? (
            <>
              <a href={place.naverMapUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                네이버 지도
              </a>
              <a href={place.kakaoMapUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                카카오맵
              </a>
            </>
          ) : null}
          <Link href={`/b/${encodeURIComponent(place.slug)}`} prefetch={false} className="btn-secondary">
            더 알아보기
          </Link>
        </div>
        <a
          href={place.genrankEntityUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="source-link tabular"
        >
          출처: GenRank.com{pack.weekStart ? ` (${pack.weekStart} 기준)` : ""}
          <IconExternal size={12} />
        </a>
      </div>
    </Dialog>
  );
}
