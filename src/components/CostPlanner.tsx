"use client";

import React, { useMemo, useState } from "react";
import {
  LADDER_TIER_OPTIONS,
  buildCostCalendar,
  formatDateKo,
  formatManwon,
} from "@/lib/moving-calculator";
import type { MovingBudgetResult } from "@/lib/moving-calculator";
import type {
  AreaGroup,
  HouseholdProfile,
  LadderTier,
  MoveDistance,
  MoveType,
  RegionOption,
} from "@/lib/types";
import { IconSliders } from "./Icons";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

interface CostPlannerProps {
  areaGroups: AreaGroup[];
  regions: RegionOption[];
  selectedRegion: RegionOption;
  profile: HouseholdProfile;
  budget: MovingBudgetResult;
  todayYmd: string | null;
  isPending: boolean;
  onRegionChange: (slug: string) => void;
  onOriginChange: (slug: string) => void;
  onProfileChange: (patch: Partial<HouseholdProfile>, refetch?: boolean) => void;
}

function RegionOptions({ groups, regions }: { groups: AreaGroup[]; regions: RegionOption[] }) {
  return groups.map((grp) => {
    const items = regions.filter((r) => r.areaGroup === grp);
    return items.length === 0 ? null : (
      <optgroup key={grp} label={grp}>
        {items.map((r) => (
          <option key={r.slug} value={r.slug}>
            {r.fullNameKo}
          </option>
        ))}
      </optgroup>
    );
  });
}

export function CostPlanner({
  areaGroups,
  regions,
  selectedRegion,
  profile,
  budget,
  todayYmd,
  isPending,
  onRegionChange,
  onOriginChange,
  onProfileChange,
}: CostPlannerProps) {
  const [showMore, setShowMore] = useState(false);
  const [showItems, setShowItems] = useState(false);
  const [anchor, setAnchor] = useState(profile.moveDate);

  // 달력 안에서 날짜를 고를 때는 달력이 움직이지 않고, 밖의 날짜를 넣으면 따라간다.
  const calendar = useMemo(() => {
    const days = buildCostCalendar(profile, selectedRegion.slug, anchor);
    return days.some((d) => d.date === profile.moveDate)
      ? days
      : buildCostCalendar(profile, selectedRegion.slug, profile.moveDate);
  }, [profile, selectedRegion.slug, anchor]);

  const date = budget.dateAssessment;
  const cheaper = budget.alternativeDates.find((a) => !todayYmd || a.date >= todayYmd);

  return (
    <section id="cost" className="planner no-print" aria-label="이사 비용 계산">
      <div className="planner-fields">
        <div className="field field-region">
          <label htmlFor="region-select">이사 갈 동네</label>
          <select
            id="region-select"
            className="control"
            value={selectedRegion.slug}
            onChange={(e) => onRegionChange(e.target.value)}
          >
            <RegionOptions groups={areaGroups} regions={regions} />
          </select>
        </div>
        <div className="field">
          <label htmlFor="move-date">이사 날짜</label>
          <input
            id="move-date"
            type="date"
            className="control tabular"
            value={profile.moveDate}
            min={todayYmd ?? undefined}
            onChange={(e) => {
              if (!e.target.value) return;
              setAnchor(e.target.value);
              onProfileChange({ moveDate: e.target.value });
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="area-pyeong">집 크기</label>
          <select
            id="area-pyeong"
            className="control"
            value={profile.areaPyeong}
            onChange={(e) => onProfileChange({ areaPyeong: Number(e.target.value) })}
          >
            <option value={10}>10평 원룸</option>
            <option value={18}>18평 투룸</option>
            <option value={24}>24평</option>
            <option value={34}>34평</option>
            <option value={42}>42평 이상</option>
          </select>
        </div>
        <button
          type="button"
          className="btn-secondary planner-more"
          aria-expanded={showMore}
          aria-controls="more-fields"
          onClick={() => setShowMore((v) => !v)}
        >
          <IconSliders size={16} />
          <span>{showMore ? "조건 접기" : "조건 더 넣기"}</span>
        </button>
      </div>

      <div id="more-fields" className="planner-extra" hidden={!showMore}>
        <div className="field">
          <label htmlFor="from-region">지금 사는 동네</label>
          <select
            id="from-region"
            className="control"
            value={profile.fromRegionSlug ?? ""}
            onChange={(e) => onOriginChange(e.target.value)}
          >
            <option value="">고르면 거리로 계산해요</option>
            <RegionOptions groups={areaGroups} regions={regions} />
          </select>
        </div>
        {budget.estimatedKm === null ? (
          <div className="field">
            <label htmlFor="move-distance">얼마나 멀리 가나요</label>
            <select
              id="move-distance"
              className="control"
              value={profile.distance}
              onChange={(e) => onProfileChange({ distance: e.target.value as MoveDistance })}
            >
              <option value="same_district">같은 구</option>
              <option value="same_city">같은 시·도</option>
              <option value="intercity">다른 지역</option>
            </select>
          </div>
        ) : null}
        <div className="field">
          <label htmlFor="move-type">이사 방식</label>
          <select
            id="move-type"
            className="control"
            value={profile.moveType}
            onChange={(e) => onProfileChange({ moveType: e.target.value as MoveType })}
          >
            <option value="full">포장이사</option>
            <option value="semi">반포장이사</option>
            <option value="studio">용달·원룸이사</option>
          </select>
        </div>
        {(
          [
            ["ladderFrom", "나가는 집 사다리차"],
            ["ladderTo", "들어가는 집 사다리차"],
          ] as const
        ).map(([key, label]) => (
          <div className="field" key={key}>
            <label htmlFor={key}>{label}</label>
            <select
              id={key}
              className="control"
              value={profile[key]}
              onChange={(e) => onProfileChange({ [key]: Number(e.target.value) as LadderTier })}
            >
              {LADDER_TIER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        ))}
        <div className="field">
          <label htmlFor="ac-count">옮길 에어컨</label>
          <select
            id="ac-count"
            className="control"
            value={profile.acInstallCount}
            onChange={(e) => onProfileChange({ acInstallCount: Number(e.target.value) })}
          >
            <option value={0}>없어요</option>
            <option value={1}>1대</option>
            <option value={2}>2대 이상</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="cleaning">입주청소</label>
          <select
            id="cleaning"
            className="control"
            value={profile.moveInCleaning ? "1" : "0"}
            onChange={(e) => onProfileChange({ moveInCleaning: e.target.value === "1" }, true)}
          >
            <option value="1">맡길래요</option>
            <option value="0">안 맡겨요</option>
          </select>
        </div>
      </div>

      <div className="planner-result" aria-live="polite">
        <p className="cost-when">
          {isPending ? "동네 정보를 불러오고 있어요" : `${formatDateKo(date.date)}, ${date.lunarLabel}`}
        </p>
        <p className="cost-figure tabular">약 {formatManwon(budget.totalMidKrw)}</p>
        <p className="cost-range tabular">
          적으면 {formatManwon(budget.totalMinKrw)}, 많으면 {formatManwon(budget.totalMaxKrw)}
        </p>

        {date.surchargeRate > 0 ? (
          <div className="cost-tip is-costly">
            <p>
              {date.surchargeReasonKo} 더 비싸요.
              {cheaper
                ? ` ${formatDateKo(cheaper.date)}로 옮기면 약 ${formatManwon(cheaper.estimatedSavingKrw)} 아껴요.`
                : ""}
            </p>
            {cheaper ? (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onProfileChange({ moveDate: cheaper.date })}
              >
                {formatDateKo(cheaper.date)}로 바꾸기
              </button>
            ) : null}
          </div>
        ) : (
          <p className="cost-tip">손없는날도 주말도 아니라 추가 요금이 없어요.</p>
        )}
      </div>

      <div className="planner-calendar">
        <h2>언제 옮기면 싼가요?</h2>
        <div className="cal-grid cal-weekdays" aria-hidden="true">
          {WEEKDAYS.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div className="cal-grid tabular" role="group" aria-label="날짜별 이사 비용">
          {calendar.map((d, i) => {
            const selected = d.date === profile.moveDate;
            const month = Number(d.date.slice(5, 7));
            const cost = Math.round(d.totalMidKrw / 10_000);
            return (
              <button
                key={d.date}
                type="button"
                className={`cal-day${d.isSonEomNeunNal ? " is-son" : ""}${d.weekdayIdx === 0 ? " is-sunday" : ""}`}
                aria-pressed={selected}
                disabled={todayYmd !== null && d.date < todayYmd}
                aria-label={`${formatDateKo(d.date)}${d.isSonEomNeunNal ? " 손없는날" : ""} 약 ${cost}만 원`}
                onClick={() => {
                  setAnchor(calendar[7].date);
                  onProfileChange({ moveDate: d.date });
                }}
              >
                <span className="cal-num">{i === 0 || d.day === 1 ? `${month}/${d.day}` : d.day}</span>
                <span className="cal-cost">{cost}만</span>
              </button>
            );
          })}
        </div>
        <p className="cal-legend">
          <span className="cal-swatch" aria-hidden="true" />
          손없는날은 25%, 금·토요일은 12%, 일요일은 8% 비싸게 계산했어요.
        </p>
      </div>

      <div className={`planner-items${showItems ? " is-open" : ""}`}>
        <button
          type="button"
          className="text-btn items-toggle"
          aria-expanded={showItems}
          onClick={() => setShowItems((v) => !v)}
        >
          {showItems ? "계산 내역 접기" : "어떻게 계산했나요?"}
        </button>
        <div className="items-body">
          <CostItems budget={budget} showPlaceLinks />
          <p className="fine-print">
            어림잡은 금액이에요. 중개수수료는 빠져 있고, 짐 양에 따라 달라지니 꼭 방문 견적으로
            확인하세요.
          </p>
        </div>
      </div>
    </section>
  );
}

const LINKED_COST_ITEM_IDS = new Set(["moving_truck", "cleaning"]);

export function CostItems({
  budget,
  showPlaceLinks = false,
}: {
  budget: MovingBudgetResult;
  showPlaceLinks?: boolean;
}) {
  return (
    <dl className="cost-items tabular">
      {budget.items.map((item) => (
        <div key={item.id}>
          <dt>
            {item.label}
            <small>
              {item.detail}
              {showPlaceLinks && LINKED_COST_ITEM_IDS.has(item.id) ? (
                <a href="#places" className="cost-jump">
                  추천 업체 보기 ↓
                </a>
              ) : null}
            </small>
          </dt>
          <dd>{formatManwon(item.midKrw)}</dd>
        </div>
      ))}
    </dl>
  );
}
