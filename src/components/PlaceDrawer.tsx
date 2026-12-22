"use client";

import React from "react";
import Link from "next/link";
import { describeMentions } from "@/lib/mentions";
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
      <p>{describeMentions(place)}.</p>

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
                <td>{cell.rankThisWeek !== null ? `${cell.rankThisWeek}번째로 추천` : "안 나옴"}</td>
              ) : null}
              <td>
                {cell.trials4w}번 중 {cell.mentions4w}번
              </td>
            </tr>
          ))}
        </tbody>
      </table>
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
