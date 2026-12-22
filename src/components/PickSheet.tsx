"use client";

import React from "react";
import { formatDateKo, formatManwon } from "@/lib/moving-calculator";
import type { MovingBudgetResult, MovingTimelineTask } from "@/lib/moving-calculator";
import type { EvaluatedPlace, SettlementCategoryPack } from "@/lib/types";
import { CostItems } from "./CostPlanner";
import { IconCalendar, IconPrinter, IconShare } from "./Icons";

export interface PickedPlace {
  pack: SettlementCategoryPack;
  place: EvaluatedPlace;
}

interface PickSheetProps {
  picks: PickedPlace[];
  phones: Record<string, string>;
  memos: Record<string, string>;
  onPhoneChange: (slug: string, value: string) => void;
  onMemoChange: (slug: string, value: string) => void;
  onRemove: (pick: PickedPlace) => void;
  onCopySummary: () => void;
  onCopyLink: () => void;
  onDownloadIcs: () => void;
  onFillTopPicks?: () => void;
}

export function PickSheet({
  picks,
  phones,
  memos,
  onPhoneChange,
  onMemoChange,
  onRemove,
  onCopySummary,
  onCopyLink,
  onDownloadIcs,
  onFillTopPicks,
}: PickSheetProps) {
  return (
    <aside id="picks" className="picks block no-print" aria-label="담은 곳">
      <div className="block-head">
        <h2>담은 곳</h2>
        <span className="tabular">{picks.length}곳</span>
      </div>

      {picks.length === 0 ? (
        <>
          <p className="picks-empty">
            마음에 드는 곳에서 ‘담기’를 누르세요. 전화번호와 견적을 적어두고 가족에게 한 번에 보낼 수 있어요.
          </p>
          {onFillTopPicks ? (
            <button
              type="button"
              className="btn-secondary"
              style={{ width: "100%", marginTop: "0.65rem" }}
              onClick={onFillTopPicks}
            >
              추천 많은 곳 먼저 담아보기
            </button>
          ) : null}
        </>
      ) : (
        <ul className="pick-list">
          {picks.map((pick) => {
            const { slug, name, naverMapUrl } = pick.place;
            const phone = phones[slug] ?? "";
            return (
              <li key={pick.pack.spec.key}>
                <div className="pick-title">
                  <span>{pick.pack.spec.labelKo}</span>
                  <a href={naverMapUrl} target="_blank" rel="noopener noreferrer">
                    {name}
                  </a>
                  <button type="button" className="text-btn" onClick={() => onRemove(pick)} aria-label={`${name} 빼기`}>
                    빼기
                  </button>
                </div>
                <div className="pick-inputs">
                  <input
                    type="tel"
                    className="control"
                    aria-label={`${name} 전화번호`}
                    placeholder="전화번호"
                    value={phone}
                    onChange={(e) => onPhoneChange(slug, e.target.value)}
                  />
                  <input
                    type="text"
                    className="control"
                    aria-label={`${name} 메모`}
                    placeholder="견적, 진료시간 등"
                    value={memos[slug] ?? ""}
                    onChange={(e) => onMemoChange(slug, e.target.value)}
                  />
                </div>
                {/\d{7,}/.test(phone.replace(/\D/g, "")) ? (
                  <a className="pick-call" href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
                    전화 걸기
                  </a>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <div className="pick-actions">
        <button type="button" className="btn-primary" onClick={onCopySummary}>
          <IconShare size={16} />
          <span>카톡에 붙여넣을 내용 복사</span>
        </button>
        <button type="button" className="btn-secondary" onClick={onCopyLink}>
          링크 복사
        </button>
        <button type="button" className="btn-secondary" onClick={onDownloadIcs}>
          <IconCalendar size={16} />
          <span>캘린더에 넣기</span>
        </button>
        <button type="button" className="btn-secondary" onClick={() => window.print()}>
          <IconPrinter size={16} />
          <span>냉장고에 붙일 한 장 인쇄</span>
        </button>
      </div>
      <p className="fine-print">전화번호와 메모, 할 일 체크는 이 브라우저에만 저장돼요.</p>
    </aside>
  );
}

interface PrintSheetProps {
  regionName: string;
  budget: MovingBudgetResult;
  tasks: MovingTimelineTask[];
  picks: PickedPlace[];
  phones: Record<string, string>;
  memos: Record<string, string>;
  latestWeek: string | null;
}

export function PrintSheet({
  regionName,
  budget,
  tasks,
  picks,
  phones,
  memos,
  latestWeek,
}: PrintSheetProps) {
  return (
    <div className="print-sheet" aria-hidden="true">
      <div className="print-title">
        <strong>{regionName} 이사</strong>
        <span>{formatDateKo(budget.dateAssessment.date)}</span>
      </div>
      <div className="print-cols">
        <div>
          <h2>할 일</h2>
          <ul className="print-todo">
            {tasks.map((t) => (
              <li key={t.id}>
                <span>{t.dateStr ? formatDateKo(t.dateStr) : t.whenLabel}</span>
                {t.title}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2>이사 비용 약 {formatManwon(budget.totalMidKrw)}</h2>
          <CostItems budget={budget} />
        </div>
      </div>
      <h2>연락할 곳</h2>
      <table>
        <thead>
          <tr>
            <th>구분</th>
            <th>이름</th>
            <th>전화번호</th>
            <th>메모</th>
          </tr>
        </thead>
        <tbody>
          {picks.map(({ pack, place }) => (
            <tr key={pack.spec.key}>
              <th>{pack.spec.labelKo}</th>
              <td>{place.name}</td>
              <td>{phones[place.slug] ?? ""}</td>
              <td>{memos[place.slug] ?? ""}</td>
            </tr>
          ))}
          {["관리사무소", "도시가스"].map((label) => (
            <tr key={label}>
              <th>{label}</th>
              <td />
              <td />
              <td />
            </tr>
          ))}
        </tbody>
      </table>
      <p>업체 정보 출처: GenRank.com ({latestWeek ?? "최신"} 기준). 비용은 어림잡은 금액이에요.</p>
    </div>
  );
}
