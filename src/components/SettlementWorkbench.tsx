"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { STAGE_LABELS } from "@/lib/categories";
import {
  buildMovingScheduleIcs,
  buildMovingTimeline,
  calculateMovingBudget,
  formatManwon,
} from "@/lib/moving-calculator";
import { buildProfileQueryString } from "@/lib/url-state";
import type {
  AreaGroup,
  EssentialCategorySpec,
  HouseholdProfile,
  MoveDistance,
  MoveType,
  RegionOption,
  SettlementCategoryPack,
  SettlementStage,
} from "@/lib/types";

interface SettlementWorkbenchProps {
  regions: RegionOption[];
  selectedRegion: RegionOption;
  initialProfile: HouseholdProfile;
  initialPicks: Record<string, string>;
  packs: SettlementCategoryPack[];
  availableExtraSpecs: EssentialCategorySpec[];
  latestWeek: string | null;
}

const AREA_GROUPS: AreaGroup[] = [
  "서울",
  "경기·인천",
  "부산·울산·경남",
  "대구·경북",
  "대전·세종·충청",
  "광주·전라",
  "강원·제주",
];

const STAGES_ORDER: SettlementStage[] = ["move_prep", "health_anchor", "daily_anchor"];

export function SettlementWorkbench({
  regions,
  selectedRegion,
  initialProfile,
  initialPicks,
  packs,
  availableExtraSpecs,
  latestWeek,
}: SettlementWorkbenchProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [profile, setProfile] = useState<HouseholdProfile>(initialProfile);
  const [regionFilter, setRegionFilter] = useState<string>("");
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  // Sync when server props change on navigation
  useEffect(() => {
    setProfile(initialProfile);
  }, [initialProfile]);

  // Default picks: user's explicit pick slug or #1 cross-mentioned place per pack
  const [customPicks, setCustomPicks] = useState<Record<string, string>>(initialPicks);

  const effectivePicksBySlug = useMemo(() => {
    const out: Record<string, { slug: string; name: string; naverMapUrl: string }> = {};
    for (const pack of packs) {
      if (pack.places.length === 0) continue;
      const wantedSlug = customPicks[pack.spec.key];
      const matched =
        (wantedSlug ? pack.places.find((p) => p.slug === wantedSlug) : undefined) ??
        pack.places[0];
      if (matched) {
        out[pack.spec.key] = {
          slug: matched.slug,
          name: matched.name,
          naverMapUrl: matched.naverMapUrl,
        };
      }
    }
    return out;
  }, [packs, customPicks]);

  const pickedNamesByKey = useMemo(() => {
    const map: Record<string, string> = {};
    for (const [k, v] of Object.entries(effectivePicksBySlug)) {
      map[k] = v.name;
    }
    return map;
  }, [effectivePicksBySlug]);

  const budget = useMemo(() => calculateMovingBudget(profile), [profile]);

  const timeline = useMemo(
    () => buildMovingTimeline(profile, selectedRegion.fullNameKo, pickedNamesByKey),
    [profile, selectedRegion.fullNameKo, pickedNamesByKey]
  );

  const sharePath = useMemo(() => {
    const slugMap: Record<string, string> = {};
    for (const [k, v] of Object.entries(customPicks)) {
      if (v) slugMap[k] = v;
    }
    const qs = buildProfileQueryString(profile, slugMap);
    return `/r/${selectedRegion.slug}${qs ? `?${qs}` : ""}`;
  }, [profile, customPicks, selectedRegion.slug]);

  // Keep browser address bar synced for budget-only field changes without triggering extra API calls
  function updateLocalProfile(patch: Partial<HouseholdProfile>, requiresServerRefetch = false) {
    const next = { ...profile, ...patch };
    setProfile(next);

    const slugMap: Record<string, string> = {};
    for (const [k, v] of Object.entries(customPicks)) {
      if (v) slugMap[k] = v;
    }
    const qs = buildProfileQueryString(next, slugMap);
    const targetUrl = `/r/${selectedRegion.slug}?${qs}`;

    if (requiresServerRefetch) {
      startTransition(() => {
        router.push(targetUrl, { scroll: false });
      });
    } else if (typeof window !== "undefined") {
      window.history.replaceState(null, "", targetUrl);
    }
  }

  function handleRegionChange(nextSlug: string) {
    if (!nextSlug || nextSlug === selectedRegion.slug) return;
    const qs = buildProfileQueryString(profile, {});
    setCustomPicks({});
    startTransition(() => {
      router.push(`/r/${nextSlug}?${qs}`);
    });
  }

  function handlePickPlace(categoryKey: string, placeSlug: string) {
    const nextPicks = { ...customPicks, [categoryKey]: placeSlug };
    setCustomPicks(nextPicks);
    const qs = buildProfileQueryString(profile, nextPicks);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/r/${selectedRegion.slug}?${qs}`);
    }
  }

  async function handleCopyShareLink() {
    if (typeof window === "undefined") return;
    const fullUrl = `${window.location.origin}${sharePath}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedNotice("현재 조건과 선택 업체가 담긴 주소가 복사되었습니다.");
      setTimeout(() => setCopiedNotice(null), 3200);
    } catch {
      setCopiedNotice(fullUrl);
    }
  }

  function handleDownloadIcs() {
    if (typeof window === "undefined") return;
    const fullUrl = `${window.location.origin}${sharePath}`;
    const icsContent = buildMovingScheduleIcs(
      profile,
      selectedRegion.fullNameKo,
      pickedNamesByKey,
      fullUrl
    );
    const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `moveday-${selectedRegion.slug}-${profile.moveDate}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function handlePrintSheet() {
    if (typeof window !== "undefined") {
      window.print();
    }
  }

  const filteredRegions = useMemo(() => {
    const q = regionFilter.trim().toLowerCase();
    if (!q) return regions;
    return regions.filter(
      (r) =>
        r.fullNameKo.toLowerCase().includes(q) ||
        r.nameKo.toLowerCase().includes(q) ||
        r.slug.toLowerCase().includes(q)
    );
  }, [regions, regionFilter]);

  const crossVerifiedTotal = useMemo(
    () =>
      packs.reduce(
        (acc, p) => acc + p.places.filter((pl) => pl.crossGroupVerified).length,
        0
      ),
    [packs]
  );

  return (
    <div>
      {/* Lead Header */}
      <section className="lead-header">
        <div>
          <h1 className="lead-title">
            {selectedRegion.fullNameKo} 이사 정착표와 부대비용 계산서
          </h1>
          <p className="lead-desc">
            이사 예정일과 가구 구성을 선택하면 음력 손없는날 할증 예산을 계산하고, 6개 AI 검색 서비스(네이버 AI 브리핑, 네이버 AI탭, 구글 AI 개요, ChatGPT, Claude, Gemini)가{" "}
            {selectedRegion.nameKo}에서 교차 언급한 병원·청소·정비소 후보와 인용 출처를 대조합니다.
          </p>
        </div>

        <div className="lead-facts tabular">
          <div className="fact-box">
            동네 측정 업종 <strong>{selectedRegion.publishedLeafCount}개</strong>
          </div>
          <div className="fact-box">
            검토 항목 <strong>{packs.length}개 업종</strong>
          </div>
          <div className="fact-box">
            검색·대화형 교차 후보 <strong>{crossVerifiedTotal}곳</strong>
          </div>
        </div>
      </section>

      {/* Interactive Workbench Filter Strip */}
      <section className="workbench-panel no-print" aria-label="이사 조건 및 가구 설정">
        <div className="control-grid">
          <div className="field-block">
            <label htmlFor="region-select" className="field-label">
              이사 갈 동네 (전국 75개 측정 지역)
            </label>
            <select
              id="region-select"
              className="control-select"
              value={selectedRegion.slug}
              onChange={(e) => handleRegionChange(e.target.value)}
            >
              {AREA_GROUPS.map((grp) => {
                const items = regions.filter((r) => r.areaGroup === grp);
                if (items.length === 0) return null;
                return (
                  <optgroup key={grp} label={grp}>
                    {items.map((r) => (
                      <option key={r.slug} value={r.slug}>
                        {r.fullNameKo} (로컬 {r.publishedLeafCount}종)
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </div>

          <div className="field-block">
            <label htmlFor="move-date" className="field-label">
              이사 예정일 (손없는날·주말 자동 판독)
            </label>
            <input
              id="move-date"
              type="date"
              className="control-input tabular"
              value={profile.moveDate}
              onChange={(e) => updateLocalProfile({ moveDate: e.target.value }, false)}
            />
          </div>

          <div className="field-block">
            <label htmlFor="area-pyeong" className="field-label">
              주거 평수 및 이사 형태
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1.15fr", gap: "0.4rem" }}>
              <select
                id="area-pyeong"
                className="control-select tabular"
                value={profile.areaPyeong}
                onChange={(e) =>
                  updateLocalProfile({ areaPyeong: Number(e.target.value) }, false)
                }
              >
                <option value={10}>10평 (원룸)</option>
                <option value={18}>18평 (투룸)</option>
                <option value={24}>24평형</option>
                <option value={34}>34평형</option>
                <option value={42}>42평 이상</option>
              </select>
              <select
                aria-label="이사 방식"
                className="control-select"
                value={profile.moveType}
                onChange={(e) =>
                  updateLocalProfile({ moveType: e.target.value as MoveType }, false)
                }
              >
                <option value="full">포장이사</option>
                <option value="semi">반포장이사</option>
                <option value="studio">원룸·용달</option>
              </select>
            </div>
          </div>

          <div className="field-block">
            <label htmlFor="move-distance" className="field-label">
              이동 거리 및 에어컨 이전
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.9fr", gap: "0.4rem" }}>
              <select
                id="move-distance"
                className="control-select"
                value={profile.distance}
                onChange={(e) =>
                  updateLocalProfile({ distance: e.target.value as MoveDistance }, false)
                }
              >
                <option value="same_district">같은 구·시 내</option>
                <option value="same_city">시·도 내 타 구</option>
                <option value="intercity">타 시·도 장거리</option>
              </select>
              <select
                aria-label="에어컨 이전 대수"
                className="control-select tabular"
                value={profile.acInstallCount}
                onChange={(e) =>
                  updateLocalProfile({ acInstallCount: Number(e.target.value) }, false)
                }
              >
                <option value={0}>에어컨 없음</option>
                <option value={1}>에어컨 1대</option>
                <option value={2}>에어컨 2대+</option>
              </select>
            </div>
          </div>
        </div>

        <div className="toggle-row">
          <div className="chip-group" role="group" aria-label="가구원 및 옵션 조건">
            <span className="chip-group-label">가구 맞춤 업종·옵션:</span>

            <button
              type="button"
              className="toggle-chip"
              aria-pressed={profile.moveInCleaning}
              onClick={() =>
                updateLocalProfile({ moveInCleaning: !profile.moveInCleaning }, true)
              }
            >
              입주청소 포함
            </button>

            <button
              type="button"
              className="toggle-chip"
              aria-pressed={profile.floorLadder}
              onClick={() =>
                updateLocalProfile({ floorLadder: !profile.floorLadder }, false)
              }
            >
              사다리차 사용
            </button>

            <button
              type="button"
              className="toggle-chip"
              aria-pressed={profile.hasKids}
              onClick={() => updateLocalProfile({ hasKids: !profile.hasKids }, true)}
            >
              아이 있는 집 (+소아과)
            </button>

            <button
              type="button"
              className="toggle-chip"
              aria-pressed={profile.hasPets}
              onClick={() => updateLocalProfile({ hasPets: !profile.hasPets }, true)}
            >
              반려동물 동거 (+동물병원)
            </button>

            <button
              type="button"
              className="toggle-chip"
              aria-pressed={profile.hasCar}
              onClick={() => updateLocalProfile({ hasCar: !profile.hasCar }, true)}
            >
              자차 보유 (+정비소)
            </button>
          </div>

          {isPending ? (
            <span className="tag-badge tag-accent" aria-live="polite">
              {selectedRegion.nameKo} GenRank 데이터를 불러오는 중…
            </span>
          ) : (
            <span style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-muted)" }}>
              조건을 바꾸면 예산과 추천 업종 구성이 즉시 갱신됩니다.
            </span>
          )}
        </div>
      </section>

      {/* Main Workspace Two Columns */}
      <div className="workspace-columns">
        {/* Left: Stage-by-Stage GenRank Cross-Mention Tables */}
        <div>
          {STAGES_ORDER.map((stageKey) => {
            const stagePacks = packs.filter((p) => p.spec.stage === stageKey);
            if (stagePacks.length === 0) return null;
            const stageMeta = STAGE_LABELS[stageKey];

            return (
              <section key={stageKey} className="stage-block">
                <div className="stage-head">
                  <h2 className="stage-title">{stageMeta.title}</h2>
                  <span className="stage-timing">{stageMeta.timing}</span>
                  <p className="stage-desc">{stageMeta.description}</p>
                </div>

                {stagePacks.map((pack) => {
                  const pickedForCat = effectivePicksBySlug[pack.spec.key]?.slug;

                  return (
                    <article key={pack.spec.key} className="category-sheet">
                      <div className="sheet-header">
                        <div>
                          <div className="sheet-title-row">
                            <h3 className="sheet-title">{pack.spec.labelKo}</h3>
                            <span
                              className={`tag-badge ${
                                pack.scope === "regional" ? "tag-verified" : ""
                              }`}
                            >
                              {pack.scopeLabel}
                            </span>
                            <span className="tag-badge">{pack.spec.checkTimingKo}</span>
                            {pack.promotionalSharePercent >= 45 ? (
                              <span className="tag-badge tag-caution">
                                블로그·SNS 출처 {pack.promotionalSharePercent}% (후기 교차 확인 권장)
                              </span>
                            ) : pack.publicAndDirectorySharePercent >= 50 ? (
                              <span className="tag-badge tag-verified">
                                공공·지도·당근 출처 {pack.publicAndDirectorySharePercent}%
                              </span>
                            ) : null}
                          </div>
                          {pack.questionText ? (
                            <p
                              style={{
                                fontSize: "var(--text-xs)",
                                color: "var(--color-ink-muted)",
                                marginTop: "0.25rem",
                              }}
                            >
                              측정 질문: “{pack.questionText}”
                              {pack.weekStart ? ` (${pack.weekStart} 측정)` : ""}
                              {pack.isStaleFallback ? " — 주간 캐시 보존본" : ""}
                            </p>
                          ) : null}
                        </div>

                        <div className="sheet-meta-links no-print">
                          <Link
                            href={`/r/${selectedRegion.slug}/${pack.spec.key}`}
                            prefetch={false}
                            className="inline-link"
                          >
                            6개 AI 답변 원문·추이 보기
                          </Link>
                          <a
                            href={pack.genrankCategoryUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-link"
                          >
                            출처: GenRank.com
                          </a>
                        </div>
                      </div>

                      {pack.status === "error" ? (
                        <div className="state-notice state-error">
                          <strong>데이터 조회 지연:</strong> {pack.errorMessage} —{" "}
                          <a
                            href={pack.genrankCategoryUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-link"
                          >
                            GenRank.com 원본 페이지에서 바로 확인하기
                          </a>
                        </div>
                      ) : pack.places.length === 0 ? (
                        <div className="state-notice">
                          이 업종은 현재 주차에 집계된 후보가 없습니다.{" "}
                          <a
                            href={pack.genrankCategoryUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-link"
                          >
                            GenRank.com 카테고리 페이지 확인
                          </a>
                        </div>
                      ) : (
                        <div className="table-scroll">
                          <table className="ledger-table">
                            <thead>
                              <tr>
                                <th>업체·브랜드명</th>
                                <th>교차 언급 요약</th>
                                <th>6개 AI 서비스별 언급 현황 (이번 주 순위 / 4주 누적)</th>
                                <th className="no-print">정착표 선택</th>
                              </tr>
                            </thead>
                            <tbody>
                              {pack.places.slice(0, 5).map((place) => {
                                const isPicked = pickedForCat === place.slug;
                                return (
                                  <tr
                                    key={place.id}
                                    className={isPicked ? "is-picked" : undefined}
                                  >
                                    <td className="place-name-cell">
                                      <div>
                                        <Link
                                          href={`/b/${encodeURIComponent(place.slug)}`}
                                          prefetch={false}
                                          className="place-name-link"
                                        >
                                          {place.name}
                                        </Link>
                                        {place.nationalRank !== null ? (
                                          <span
                                            className="tabular"
                                            style={{
                                              marginLeft: "0.4rem",
                                              fontSize: "var(--text-xs)",
                                              color: "var(--color-ink-muted)",
                                            }}
                                          >
                                            전국 {place.nationalRank}위
                                            {place.previousNationalRank !== null &&
                                            place.previousNationalRank !== place.nationalRank
                                              ? place.previousNationalRank > place.nationalRank
                                                ? ` (+${
                                                    place.previousNationalRank -
                                                    place.nationalRank
                                                  })`
                                                : ` (${
                                                    place.previousNationalRank -
                                                    place.nationalRank
                                                  })`
                                              : ""}
                                          </span>
                                        ) : null}
                                      </div>

                                      <div className="place-sub-actions no-print">
                                        <a
                                          href={place.naverMapUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-link"
                                        >
                                          네이버 지도
                                        </a>
                                        <a
                                          href={place.kakaoMapUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-link"
                                        >
                                          카카오맵
                                        </a>
                                        <a
                                          href={place.genrankEntityUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-link"
                                        >
                                          GenRank 기록
                                        </a>
                                      </div>

                                      {place.excerpts[0] ? (
                                        <p className="excerpt-note">
                                          [{place.excerpts[0].modelShortLabel}]{" "}
                                          {place.excerpts[0].snippet}
                                        </p>
                                      ) : null}
                                    </td>

                                    <td className="tabular" style={{ whiteSpace: "nowrap" }}>
                                      <div style={{ fontWeight: 700 }}>
                                        6곳 중 {place.modelsThisWeekCount}곳 언급
                                      </div>
                                      <div
                                        style={{
                                          fontSize: "var(--text-xs)",
                                          color: "var(--color-ink-muted)",
                                          marginTop: "0.18rem",
                                        }}
                                      >
                                        4주 {place.totalTrials4w}회 중 {place.totalMentions4w}회
                                      </div>
                                      {place.crossGroupVerified ? (
                                        <div style={{ marginTop: "0.25rem" }}>
                                          <span className="tag-badge tag-verified">
                                            검색·대화형 교차
                                          </span>
                                        </div>
                                      ) : (
                                        <div style={{ marginTop: "0.25rem" }}>
                                          <span className="tag-badge">
                                            {place.searchModelsCount > 0
                                              ? "포털 검색 AI 중심"
                                              : "대화형 AI 중심"}
                                          </span>
                                        </div>
                                      )}
                                    </td>

                                    <td>
                                      <div className="surface-strip">
                                        {place.modelCells.map((cell) => {
                                          const hitNow = cell.rankThisWeek !== null;
                                          const hit4w = cell.mentions4w > 0;
                                          const cls = hitNow
                                            ? "surface-cell is-hit"
                                            : hit4w
                                              ? "surface-cell is-4w-only"
                                              : "surface-cell";
                                          return (
                                            <div
                                              key={cell.modelId}
                                              className={cls}
                                              title={`${cell.modelName}: 이번 주 ${
                                                cell.rankThisWeek
                                                  ? `${cell.rankThisWeek}위`
                                                  : "미언급"
                                              }, 최근 4주 ${cell.trials4w}회 중 ${
                                                cell.mentions4w
                                              }회 언급`}
                                            >
                                              <span className="surface-label">
                                                {cell.shortLabel}
                                              </span>
                                              <span className="surface-val">
                                                {hitNow
                                                  ? `#${cell.rankThisWeek}`
                                                  : hit4w
                                                    ? `4주 ${cell.mentions4w}회`
                                                    : "-"}
                                              </span>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </td>

                                    <td className="no-print" style={{ whiteSpace: "nowrap" }}>
                                      <button
                                        type="button"
                                        className={isPicked ? "btn-primary" : "btn-quiet"}
                                        aria-pressed={isPicked}
                                        onClick={() =>
                                          handlePickPlace(pack.spec.key, place.slug)
                                        }
                                      >
                                        {isPicked ? "정착표 선택됨" : "이 후보 담기"}
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}

                      <div className="sheet-footer">
                        <div className="source-summary-row">
                          <span>
                            인용 근거 구성:{" "}
                            {pack.sourceBreakdown.length > 0
                              ? pack.sourceBreakdown
                                  .slice(0, 4)
                                  .map((b) => `${b.labelKo} ${b.count}건(${b.sharePercent}%)`)
                                  .join(", ")
                              : "직접 모델 지식 응답"}
                          </span>
                          <span className="tabular">
                            출처: GenRank.com
                            {pack.weekStart ? ` (${pack.weekStart} 주간)` : ""}
                            {pack.genrankQuestionUrl ? (
                              <>
                                {" "}
                                /{" "}
                                <a
                                  href={pack.genrankQuestionUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-link"
                                >
                                  질문 원본 링크
                                </a>
                              </>
                            ) : null}
                          </span>
                        </div>

                        {pack.citations.length > 0 ? (
                          <details className="citation-drawer no-print">
                            <summary>
                              AI가 참고한 실제 웹 출처 {pack.citations.length}건 펼쳐보기
                            </summary>
                            <ul className="citation-list">
                              {pack.citations.slice(0, 6).map((cit) => (
                                <li key={cit.url}>
                                  <span>[{cit.typeKo}] </span>
                                  <a
                                    href={cit.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-link"
                                  >
                                    {cit.title}
                                  </a>{" "}
                                  <span style={{ color: "var(--color-ink-muted)" }}>
                                    ({cit.domain}, {cit.modelShortLabel})
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </details>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </section>
            );
          })}

          {/* Additional Region Categories Directory Links */}
          {availableExtraSpecs.length > 0 ? (
            <section className="ledger-box no-print" style={{ marginTop: "1.5rem" }}>
              <div className="ledger-box-head">
                <h2 className="ledger-box-title">
                  {selectedRegion.nameKo} 추가 생활 업종 상세 보기
                </h2>
                <span style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-muted)" }}>
                  업종별 전용 페이지에서 6개 AI 답변 원문과 8주 언급 추이를 확인합니다
                </span>
              </div>
              <div className="chip-group">
                {availableExtraSpecs.map((spec) => (
                  <Link
                    key={spec.key}
                    href={`/r/${selectedRegion.slug}/${spec.key}`}
                    prefetch={false}
                    className="btn-quiet"
                  >
                    {spec.labelKo} ({spec.shortRoleKo})
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        {/* Right Column: Moving Cost Ledger + Emergency Sheet + Timeline .ics */}
        <aside className="side-stack" aria-label="우리 집 이사 예산 및 정착 시트">
          {/* 1. Moving Cost & Lunar Son-eom-neun-nal Calculator */}
          <section className="ledger-box tabular">
            <div className="ledger-box-head">
              <h2 className="ledger-box-title">이사·입주 예상 부대비용</h2>
              <span style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-muted)" }}>
                {budget.dateAssessment.date} ({budget.dateAssessment.weekdayKo})
              </span>
            </div>

            <div className="budget-total-band">
              <div style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-2)" }}>
                {budget.dateAssessment.lunarLabel} / {profile.areaPyeong}평형 예상 총액(중윗값)
              </div>
              <div className="budget-total-figure">
                약 {formatManwon(budget.totalMidKrw)}
              </div>
              <div className="budget-range-note">
                예상 범위: {formatManwon(budget.totalMinKrw)} ~{" "}
                {formatManwon(budget.totalMaxKrw)}
              </div>
            </div>

            {budget.dateAssessment.surchargeRate > 0 ? (
              <div className="surcharge-alert">
                <strong>할증 구간 알림:</strong> {budget.dateAssessment.surchargeReasonKo}
                {budget.alternativeDates.length > 0 ? (
                  <>
                    <div style={{ marginTop: "0.3rem" }}>
                      인접 평일 비할증일로 조정 시 약{" "}
                      <strong>
                        {formatManwon(budget.alternativeDates[0].estimatedSavingKrw)}
                      </strong>{" "}
                      절감 예상:
                    </div>
                    <div className="alt-date-list no-print">
                      {budget.alternativeDates.map((alt) => (
                        <button
                          key={alt.date}
                          type="button"
                          className="btn-quiet"
                          onClick={() => updateLocalProfile({ moveDate: alt.date }, false)}
                        >
                          {alt.date} ({alt.weekdayKo}, {alt.lunarLabel}) 적용
                        </button>
                      ))}
                    </div>
                  </>
                ) : null}
              </div>
            ) : (
              <div
                style={{
                  marginBottom: "0.75rem",
                  fontSize: "var(--text-xs)",
                  color: "var(--color-verified)",
                  fontWeight: 600,
                }}
              >
                선택하신 날짜({budget.dateAssessment.lunarLabel})는 손없는날·주말 할증이 없는 평일 표준 단가일입니다.
              </div>
            )}

            <table className="budget-lines">
              <tbody>
                {budget.items.map((item) => (
                  <tr key={item.id}>
                    <td style={{ paddingRight: "0.6rem" }}>
                      <div style={{ fontWeight: 700, color: "var(--color-ink)" }}>
                        {item.label}
                      </div>
                      <div style={{ color: "var(--color-ink-muted)", marginTop: "0.1rem" }}>
                        {item.detail}
                      </div>
                    </td>
                    <td
                      style={{
                        textAlign: "right",
                        whiteSpace: "nowrap",
                        fontWeight: 700,
                      }}
                    >
                      {formatManwon(item.midKrw)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* 2. Neighborhood Emergency Contact & Action Sheet */}
          <section className="ledger-box">
            <div className="ledger-box-head">
              <h2 className="ledger-box-title">
                우리 집 {selectedRegion.nameKo} 비상연락망 시트
              </h2>
              <span className="tabular" style={{ fontSize: "var(--text-xs)" }}>
                {Object.keys(effectivePicksBySlug).length}곳 확정
              </span>
            </div>

            <p
              style={{
                fontSize: "var(--text-xs)",
                color: "var(--color-ink-muted)",
                marginBottom: "0.65rem",
              }}
            >
              왼쪽 표에서 다른 후보로 교체할 수 있으며, 인쇄 시 냉장고 부착용 A4 1장 정착표로 출력됩니다.
            </p>

            <ul className="emergency-list">
              {packs.map((pack) => {
                const pick = effectivePicksBySlug[pack.spec.key];
                return (
                  <li key={pack.spec.key} className="emergency-row">
                    <span className="emergency-cat">{pack.spec.labelKo}</span>
                    {pick ? (
                      <span className="emergency-pick">
                        <a
                          href={pick.naverMapUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="place-name-link"
                          title="네이버 지도에서 위치·전화번호 열기"
                        >
                          {pick.name}
                        </a>
                      </span>
                    ) : (
                      <span
                        style={{
                          fontSize: "var(--text-xs)",
                          color: "var(--color-ink-muted)",
                        }}
                      >
                        후보 없음
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>

            <div className="action-stack no-print">
              <button
                type="button"
                className="btn-primary span-2"
                onClick={handleDownloadIcs}
              >
                이사 D-14 ~ D+7 캘린더 일정(.ics) 내려받기
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={handlePrintSheet}
              >
                냉장고 부착용 인쇄 / PDF
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleCopyShareLink}
              >
                가족 공유 링크 복사
              </button>
            </div>

            {copiedNotice ? (
              <p
                role="status"
                style={{
                  marginTop: "0.55rem",
                  fontSize: "var(--text-xs)",
                  color: "var(--color-verified)",
                  fontWeight: 600,
                }}
              >
                {copiedNotice}
              </p>
            ) : null}

            <p
              style={{
                marginTop: "0.7rem",
                fontSize: "var(--text-xs)",
                color: "var(--color-ink-muted)",
              }}
            >
              출처: GenRank.com ({latestWeek ?? "최신"} 측정 기준)
            </p>
          </section>

          {/* 3. D-14 ~ D+7 Moving Timeline Preview */}
          <section className="ledger-box">
            <div className="ledger-box-head">
              <h2 className="ledger-box-title">이사 일정 체크리스트</h2>
              <span className="tabular" style={{ fontSize: "var(--text-xs)" }}>
                D-14 ~ D+7
              </span>
            </div>
            <ul className="timeline-list">
              {timeline.map((t) => (
                <li key={t.dLabel} className="timeline-item">
                  <div>
                    <span className="timeline-d tabular">{t.dLabel}</span>
                    <strong className="tabular">({t.dateStr})</strong> {t.title}
                  </div>
                  <div style={{ color: "var(--color-ink-muted)", marginTop: "0.18rem" }}>
                    {t.description}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      {/* SEO & Quick Region Switcher Directory across all 75 Korean Regions */}
      <section className="directory-section no-print" aria-label="전국 75개 지역별 이사 정착표 바로가기">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.75rem",
            marginBottom: "0.75rem",
          }}
        >
          <div>
            <h2 style={{ fontSize: "var(--text-lg)" }}>
              전국 {regions.length}개 시·군·구 이사 정착표 바로가기
            </h2>
            <p style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-muted)" }}>
              각 지역 고유 주소에서 동네별 병원·이사·청소·정비소 6개 AI 교차 언급 결과를 열람할 수 있습니다. (출처: GenRank.com)
            </p>
          </div>
          <input
            type="search"
            aria-label="지역명 빠른 필터"
            placeholder="동네 검색 (예: 성동, 분당, 해운대)"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="control-input"
            style={{ maxWidth: "16rem" }}
          />
        </div>

        {AREA_GROUPS.map((grp) => {
          const items = filteredRegions.filter((r) => r.areaGroup === grp);
          if (items.length === 0) return null;
          return (
            <div key={grp} className="region-group-row">
              <strong style={{ fontSize: "var(--text-sm)" }}>{grp}</strong>
              <div className="region-links-wrap">
                {items.map((r) => (
                  <Link
                    key={r.slug}
                    href={`/r/${r.slug}`}
                    prefetch={false}
                    className={`region-link-item ${
                      r.slug === selectedRegion.slug ? "is-current" : ""
                    }`}
                  >
                    {r.nameKo}
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
