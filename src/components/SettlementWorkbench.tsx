"use client";

import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ESSENTIAL_CATEGORIES, STAGE_LABELS } from "@/lib/categories";
import {
  buildKakaoShareSummary,
  buildMovingScheduleIcs,
  buildMovingTimeline,
  calculateMovingBudget,
  formatManwon,
} from "@/lib/moving-calculator";
import { distanceKmToTier, estimateRoadDistanceKm, findNearestRegion } from "@/lib/region-coords";
import { buildProfileQueryString } from "@/lib/url-state";
import type {
  AreaGroup,
  EssentialCategorySpec,
  EvaluatedPlace,
  HouseholdProfile,
  MoveDistance,
  MoveType,
  RegionOption,
  SettlementCategoryPack,
  SettlementStage,
} from "@/lib/types";
import {
  IconCalendar,
  IconCheck,
  IconClose,
  IconExternal,
  IconLocate,
  IconPrinter,
  IconSearch,
  IconShare,
  IconSliders,
} from "./Icons";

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

type StageTab = "all" | SettlementStage;
type DockTab = "budget" | "sheet" | "checklist";

interface InspectedTarget {
  pack: SettlementCategoryPack;
  place: EvaluatedPlace;
}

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
  const [customPicks, setCustomPicks] = useState<Record<string, string>>(initialPicks);

  // Modern Workspace UI States
  const [activeStage, setActiveStage] = useState<StageTab>("all");
  const [onlyCrossVerified, setOnlyCrossVerified] = useState<boolean>(false);
  const [dockTab, setDockTab] = useState<DockTab>("budget");
  const [regionFilter, setRegionFilter] = useState<string>("");

  // Persistent Local Storage States (Checklist & Quote Memos)
  const [checkedTasks, setCheckedTasks] = useState<Record<string, boolean>>({});
  const [placeMemos, setPlaceMemos] = useState<Record<string, string>>({});

  // Overlays & Toast
  const [cmdkOpen, setCmdkOpen] = useState<boolean>(false);
  const [cmdkQuery, setCmdkQuery] = useState<string>("");
  const [cmdkIndex, setCmdkIndex] = useState<number>(0);
  const [inspected, setInspected] = useState<InspectedTarget | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [locatingGps, setLocatingGps] = useState<boolean>(false);

  const cmdkInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showToast(msg: string) {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 3000);
  }

  useEffect(() => {
    setProfile(initialProfile);
  }, [initialProfile]);

  // Load saved checklist & memos from localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const savedChecks = window.localStorage.getItem(
        `moveday:checks:${selectedRegion.slug}`
      );
      setCheckedTasks(savedChecks ? JSON.parse(savedChecks) : {});
      const savedMemos = window.localStorage.getItem("moveday:memos:v1");
      if (savedMemos) setPlaceMemos(JSON.parse(savedMemos));
    } catch {
      // Ignore storage quota/privacy mode errors
    }
  }, [selectedRegion.slug]);

  // Global Cmd+K / Ctrl+K & Escape keyboard handler
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdkOpen((prev) => !prev);
        setCmdkQuery("");
        setCmdkIndex(0);
      } else if (e.key === "Escape") {
        if (cmdkOpen) setCmdkOpen(false);
        else if (inspected) setInspected(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cmdkOpen, inspected]);

  useEffect(() => {
    if (cmdkOpen) {
      setTimeout(() => cmdkInputRef.current?.focus(), 20);
    }
  }, [cmdkOpen]);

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

  const fromRegionObj = useMemo(
    () =>
      profile.fromRegionSlug
        ? regions.find((r) => r.slug === profile.fromRegionSlug) ?? null
        : null,
    [profile.fromRegionSlug, regions]
  );

  const budget = useMemo(
    () => calculateMovingBudget(profile, selectedRegion.slug),
    [profile, selectedRegion.slug]
  );

  const timeline = useMemo(
    () => buildMovingTimeline(profile, selectedRegion.fullNameKo, pickedNamesByKey),
    [profile, selectedRegion.fullNameKo, pickedNamesByKey]
  );

  const completedTaskCount = useMemo(
    () => timeline.filter((t) => Boolean(checkedTasks[t.id])).length,
    [timeline, checkedTasks]
  );

  const sharePath = useMemo(() => {
    const slugMap: Record<string, string> = {};
    for (const [k, v] of Object.entries(customPicks)) {
      if (v) slugMap[k] = v;
    }
    const qs = buildProfileQueryString(profile, slugMap);
    return `/r/${selectedRegion.slug}${qs ? `?${qs}` : ""}`;
  }, [profile, customPicks, selectedRegion.slug]);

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

  function handleOriginChange(fromSlug: string) {
    if (!fromSlug) {
      updateLocalProfile({ fromRegionSlug: null }, false);
      return;
    }
    const km = estimateRoadDistanceKm(fromSlug, selectedRegion.slug);
    const nextDist = km !== null ? distanceKmToTier(km) : profile.distance;
    updateLocalProfile({ fromRegionSlug: fromSlug, distance: nextDist }, false);
    if (km !== null) {
      const originName = regions.find((r) => r.slug === fromSlug)?.nameKo ?? "";
      showToast(`${originName} → ${selectedRegion.nameKo} 예상 거리 약 ${km}km 반영됨`);
    }
  }

  function handleRegionChange(nextSlug: string) {
    if (!nextSlug || nextSlug === selectedRegion.slug) return;
    const km = estimateRoadDistanceKm(profile.fromRegionSlug, nextSlug);
    const nextProfile =
      km !== null ? { ...profile, distance: distanceKmToTier(km) } : profile;
    const qs = buildProfileQueryString(nextProfile, {});
    setCustomPicks({});
    startTransition(() => {
      router.push(`/r/${nextSlug}?${qs}`);
    });
  }

  function handleLocateNearestRegion() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      showToast("이 브라우저에서는 위치 확인 기능을 지원하지 않습니다.");
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        const match = findNearestRegion(
          pos.coords.latitude,
          pos.coords.longitude,
          regions
        );
        if (!match) {
          showToast("가까운 측정 지역을 찾지 못했습니다.");
          return;
        }
        showToast(
          `현위치 기준 가장 가까운 지역: ${match.region.fullNameKo} (${match.distanceKm}km)`
        );
        if (match.region.slug !== selectedRegion.slug) {
          handleRegionChange(match.region.slug);
        }
      },
      () => {
        setLocatingGps(false);
        showToast("위치 권한이 허용되지 않아 수동 선택을 유지합니다.");
      },
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 60_000 }
    );
  }

  function handlePickPlace(categoryKey: string, catLabel: string, place: EvaluatedPlace) {
    const nextPicks = { ...customPicks, [categoryKey]: place.slug };
    setCustomPicks(nextPicks);
    const qs = buildProfileQueryString(profile, nextPicks);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/r/${selectedRegion.slug}?${qs}`);
    }
    showToast(`${catLabel} 후보가 '${place.name}'(으)로 선택되었습니다.`);
  }

  function handleToggleChecklist(taskId: string) {
    const next = { ...checkedTasks, [taskId]: !checkedTasks[taskId] };
    setCheckedTasks(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          `moveday:checks:${selectedRegion.slug}`,
          JSON.stringify(next)
        );
      } catch {
        // Ignore storage error
      }
    }
  }

  function handleSavePlaceMemo(placeSlug: string, text: string) {
    const next = { ...placeMemos };
    if (text.trim()) next[placeSlug] = text.trim();
    else delete next[placeSlug];
    setPlaceMemos(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem("moveday:memos:v1", JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
    }
  }

  async function handleCopyShareLink() {
    if (typeof window === "undefined") return;
    const fullUrl = `${window.location.origin}${sharePath}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      showToast("맞춤 조건과 선택 업체가 담긴 주소가 복사되었습니다.");
    } catch {
      showToast(fullUrl);
    }
  }

  async function handleCopyKakaoSummary() {
    if (typeof window === "undefined") return;
    const fullUrl = `${window.location.origin}${sharePath}`;
    const picksList = packs
      .map((p) => {
        const pick = effectivePicksBySlug[p.spec.key];
        if (!pick) return null;
        const memo = placeMemos[pick.slug];
        return {
          categoryLabel: p.spec.labelKo,
          placeName: memo ? `${pick.name} (${memo})` : pick.name,
        };
      })
      .filter((x): x is { categoryLabel: string; placeName: string } => Boolean(x));

    const summary = buildKakaoShareSummary({
      fromRegionName: fromRegionObj?.fullNameKo ?? null,
      toRegionName: selectedRegion.fullNameKo,
      profile,
      budget,
      picksList,
      shareUrl: fullUrl,
      latestWeek,
    });

    try {
      await navigator.clipboard.writeText(summary);
      showToast("단톡방 공유용 정착 요약 텍스트가 복사되었습니다.");
    } catch {
      showToast("클립보드 복사에 실패했습니다.");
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
    showToast("캘린더 일정(.ics) 파일을 내려받았습니다.");
  }

  function handlePrintSheet() {
    if (typeof window !== "undefined") {
      window.print();
    }
  }

  // Command Palette searchable items
  const cmdkItems = useMemo(() => {
    const q = cmdkQuery.trim().toLowerCase();
    const list: Array<{
      id: string;
      label: string;
      sub: string;
      onSelect: () => void;
    }> = [];

    if (!q || "현위치 내 위치 gps 가까운 동네".includes(q)) {
      list.push({
        id: "gps-locate",
        label: "내 현재 위치(GPS)로 가장 가까운 측정 동네 찾기",
        sub: "기기 위치 기반",
        onSelect: () => {
          setCmdkOpen(false);
          handleLocateNearestRegion();
        },
      });
    }

    for (const r of regions) {
      if (
        !q ||
        r.fullNameKo.toLowerCase().includes(q) ||
        r.nameKo.toLowerCase().includes(q) ||
        r.slug.toLowerCase().includes(q)
      ) {
        list.push({
          id: `reg-${r.slug}`,
          label: `${r.fullNameKo} 이사 정착표 열기`,
          sub: `${r.areaGroup} · 로컬 ${r.publishedLeafCount}종`,
          onSelect: () => {
            setCmdkOpen(false);
            handleRegionChange(r.slug);
          },
        });
      }
    }

    for (const cat of ESSENTIAL_CATEGORIES) {
      if (
        q &&
        (cat.labelKo.toLowerCase().includes(q) ||
          cat.shortRoleKo.toLowerCase().includes(q) ||
          cat.key.toLowerCase().includes(q))
      ) {
        list.push({
          id: `cat-${cat.key}`,
          label: `${selectedRegion.nameKo} ${cat.labelKo} 6개 AI 답변 원문 대조`,
          sub: cat.shortRoleKo,
          onSelect: () => {
            setCmdkOpen(false);
            router.push(`/r/${selectedRegion.slug}/${cat.key}`);
          },
        });
      }
    }

    return list.slice(0, 24);
  }, [cmdkQuery, regions, selectedRegion.nameKo, selectedRegion.slug]);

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

  const stageCounts = useMemo(() => {
    return {
      all: packs.length,
      move_prep: packs.filter((p) => p.spec.stage === "move_prep").length,
      health_anchor: packs.filter((p) => p.spec.stage === "health_anchor").length,
      daily_anchor: packs.filter((p) => p.spec.stage === "daily_anchor").length,
    };
  }, [packs]);

  const visibleStages =
    activeStage === "all" ? STAGES_ORDER : STAGES_ORDER.filter((s) => s === activeStage);

  const progressRatio =
    timeline.length > 0 ? Math.min(1, Math.max(0.02, completedTaskCount / timeline.length)) : 0;

  return (
    <div>
      {/* Compact Modern Header */}
      <section className="lead-header">
        <div>
          <h1 className="lead-title">
            {selectedRegion.fullNameKo} 이사 정착표와 부대비용 계산서
          </h1>
          <p className="lead-desc">
            음력 손없는날·이동 거리 기반 이사 예산을 산출하고, 6개 AI 검색·대화형 서비스가{" "}
            {selectedRegion.nameKo}에서 교차 언급한 병원·청소·정비소 후보와 실제 인용 출처를 대조합니다.
          </p>
        </div>

        <div className="lead-facts tabular">
          <button
            type="button"
            className="cmdk-trigger no-print"
            onClick={() => {
              setCmdkQuery("");
              setCmdkIndex(0);
              setCmdkOpen(true);
            }}
          >
            <IconSearch size={14} />
            <span>동네·업종 검색</span>
            <span className="kbd-hint">⌘K</span>
          </button>
          <div className="fact-box">
            로컬 실측 <strong>{selectedRegion.publishedLeafCount}종</strong>
          </div>
          <div className="fact-box">
            검색·대화 교차 <strong>{crossVerifiedTotal}곳</strong>
          </div>
        </div>
      </section>

      {/* Filter & Route Toolbar */}
      <section className="workbench-panel no-print" aria-label="이사 경로 및 가구 조건">
        <div className="control-grid">
          {/* 1. Origin -> Destination + GPS */}
          <div className="field-block">
            <div className="field-label-row">
              <label htmlFor="region-select" className="field-label">
                출발 동네 → 이사 갈 동네 (75곳)
              </label>
              {budget.estimatedKm !== null ? (
                <span className="tag-badge tag-verified tabular">
                  약 {budget.estimatedKm}km
                </span>
              ) : null}
            </div>
            <div className="route-pair">
              <select
                aria-label="출발 동네 (거리 자동 계산용)"
                className="control-select"
                value={profile.fromRegionSlug ?? ""}
                onChange={(e) => handleOriginChange(e.target.value)}
              >
                <option value="">출발지 (선택)</option>
                {AREA_GROUPS.map((grp) => {
                  const items = regions.filter((r) => r.areaGroup === grp);
                  if (items.length === 0) return null;
                  return (
                    <optgroup key={`from-${grp}`} label={grp}>
                      {items.map((r) => (
                        <option key={`from-${r.slug}`} value={r.slug}>
                          {r.nameKo} 출발
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>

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
                          {r.fullNameKo} ({r.publishedLeafCount})
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>

              <button
                type="button"
                className="icon-btn"
                title="내 현재 위치(GPS)에서 가장 가까운 측정 동네 찾기"
                aria-label="내 현재 위치에서 가장 가까운 동네 찾기"
                disabled={locatingGps}
                onClick={handleLocateNearestRegion}
              >
                <IconLocate size={15} />
              </button>
            </div>
          </div>

          {/* 2. Move Date */}
          <div className="field-block">
            <div className="field-label-row">
              <label htmlFor="move-date" className="field-label">
                이사 예정일
              </label>
              <span
                className={`tag-badge tabular ${
                  budget.dateAssessment.surchargeRate > 0 ? "tag-caution" : "tag-verified"
                }`}
              >
                {budget.dateAssessment.isSonEomNeunNal
                  ? "손없는날 할증"
                  : budget.dateAssessment.surchargeRate > 0
                    ? "주말 할증"
                    : "평일 표준가"}
              </span>
            </div>
            <input
              id="move-date"
              type="date"
              className="control-input tabular"
              value={profile.moveDate}
              onChange={(e) => updateLocalProfile({ moveDate: e.target.value }, false)}
            />
          </div>

          {/* 3. Area & Move Type */}
          <div className="field-block">
            <label htmlFor="area-pyeong" className="field-label">
              평수 및 이사 방식
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1.1fr", gap: "0.35rem" }}>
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

          {/* 4. Distance Tier & AC */}
          <div className="field-block">
            <label htmlFor="move-distance" className="field-label">
              이동 구간 및 에어컨 이전
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1.15fr 0.85fr", gap: "0.35rem" }}>
              <select
                id="move-distance"
                className="control-select"
                value={profile.distance}
                onChange={(e) =>
                  updateLocalProfile(
                    {
                      fromRegionSlug: null,
                      distance: e.target.value as MoveDistance,
                    },
                    false
                  )
                }
              >
                <option value="same_district">동일 구·시 내</option>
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

        {/* Household Profile Chips */}
        <div className="toggle-row">
          <div className="chip-group" role="group" aria-label="가구 맞춤 조건">
            <span className="chip-group-label">가구 조건:</span>

            <button
              type="button"
              className="toggle-chip"
              aria-pressed={profile.moveInCleaning}
              onClick={() =>
                updateLocalProfile({ moveInCleaning: !profile.moveInCleaning }, true)
              }
            >
              {profile.moveInCleaning ? <IconCheck size={13} /> : null}
              <span>입주청소</span>
            </button>

            <button
              type="button"
              className="toggle-chip"
              aria-pressed={profile.floorLadder}
              onClick={() =>
                updateLocalProfile({ floorLadder: !profile.floorLadder }, false)
              }
            >
              {profile.floorLadder ? <IconCheck size={13} /> : null}
              <span>사다리차</span>
            </button>

            <button
              type="button"
              className="toggle-chip"
              aria-pressed={profile.hasKids}
              onClick={() => updateLocalProfile({ hasKids: !profile.hasKids }, true)}
            >
              {profile.hasKids ? <IconCheck size={13} /> : null}
              <span>아이 (+소아과)</span>
            </button>

            <button
              type="button"
              className="toggle-chip"
              aria-pressed={profile.hasPets}
              onClick={() => updateLocalProfile({ hasPets: !profile.hasPets }, true)}
            >
              {profile.hasPets ? <IconCheck size={13} /> : null}
              <span>반려동물 (+동물병원)</span>
            </button>

            <button
              type="button"
              className="toggle-chip"
              aria-pressed={profile.hasCar}
              onClick={() => updateLocalProfile({ hasCar: !profile.hasCar }, true)}
            >
              {profile.hasCar ? <IconCheck size={13} /> : null}
              <span>자차 (+정비소)</span>
            </button>
          </div>

          {isPending ? (
            <span className="tag-badge tag-accent" aria-live="polite">
              {selectedRegion.nameKo} 주간 지수 동기화 중…
            </span>
          ) : (
            <span style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-muted)" }}>
              출처: GenRank.com ({latestWeek ?? "최신"} 측정)
            </span>
          )}
        </div>
      </section>

      {/* Main Two-Column Workspace */}
      <div className="workspace-columns">
        {/* Left Column: Segmented Stage Filter + Clean Data Tables */}
        <div>
          <div className="stage-toolbar no-print">
            <div className="segmented-bar" role="tablist" aria-label="정착 단계별 필터">
              <button
                type="button"
                role="tab"
                className="seg-tab"
                aria-selected={activeStage === "all"}
                onClick={() => setActiveStage("all")}
              >
                <span>전체 업종</span>
                <span className="seg-count">{stageCounts.all}</span>
              </button>
              <button
                type="button"
                role="tab"
                className="seg-tab"
                aria-selected={activeStage === "move_prep"}
                onClick={() => setActiveStage("move_prep")}
              >
                <span>이사·입주 계약</span>
                <span className="seg-count">{stageCounts.move_prep}</span>
              </button>
              <button
                type="button"
                role="tab"
                className="seg-tab"
                aria-selected={activeStage === "health_anchor"}
                onClick={() => setActiveStage("health_anchor")}
              >
                <span>1차 병원</span>
                <span className="seg-count">{stageCounts.health_anchor}</span>
              </button>
              <button
                type="button"
                role="tab"
                className="seg-tab"
                aria-selected={activeStage === "daily_anchor"}
                onClick={() => setActiveStage("daily_anchor")}
              >
                <span>생활·차량·반려</span>
                <span className="seg-count">{stageCounts.daily_anchor}</span>
              </button>
            </div>

            <button
              type="button"
              className="toggle-chip"
              aria-pressed={onlyCrossVerified}
              onClick={() => setOnlyCrossVerified((v) => !v)}
            >
              <IconSliders size={13} />
              <span>검색+대화 AI 교차 후보만</span>
            </button>
          </div>

          {visibleStages.map((stageKey) => {
            const stagePacks = packs.filter((p) => p.spec.stage === stageKey);
            if (stagePacks.length === 0) return null;
            const stageMeta = STAGE_LABELS[stageKey];

            return (
              <section key={stageKey} className="stage-block">
                <div className="stage-head">
                  <h2 className="stage-title">{stageMeta.title}</h2>
                  <span className="stage-timing">
                    {stageMeta.timing} — {stageMeta.description}
                  </span>
                </div>

                {stagePacks.map((pack) => {
                  const pickedForCat = effectivePicksBySlug[pack.spec.key]?.slug;
                  const displayPlaces = onlyCrossVerified
                    ? pack.places.filter((pl) => pl.crossGroupVerified)
                    : pack.places;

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
                                블로그·SNS 출처 {pack.promotionalSharePercent}%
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
                                fontSize: "0.74rem",
                                color: "var(--color-ink-muted)",
                                marginTop: "0.2rem",
                              }}
                            >
                              측정 질문:{" "}
                              {pack.questionSlug ? (
                                <Link
                                  href={`/q/${encodeURIComponent(pack.questionSlug)}`}
                                  prefetch={false}
                                  className="inline-link"
                                >
                                  “{pack.questionText}”
                                </Link>
                              ) : (
                                `“${pack.questionText}”`
                              )}
                              {pack.weekStart ? ` (${pack.weekStart})` : ""}
                            </p>
                          ) : null}
                        </div>

                        <div className="sheet-meta-links no-print">
                          <Link
                            href={`/r/${selectedRegion.slug}/${pack.spec.key}`}
                            prefetch={false}
                            className="mini-pill-link"
                          >
                            <span>6개 AI 답변 원문·8주 추이</span>
                          </Link>
                          <a
                            href={pack.genrankCategoryUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mini-pill-link"
                          >
                            <span>출처: GenRank.com</span>
                            <IconExternal size={11} />
                          </a>
                        </div>
                      </div>

                      {pack.status === "error" ? (
                        <div className="state-notice state-error">
                          <strong>데이터 조회 지연:</strong> {pack.errorMessage}{" "}
                          <a
                            href={pack.genrankCategoryUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-link"
                          >
                            GenRank.com 원본 확인
                          </a>
                        </div>
                      ) : displayPlaces.length === 0 ? (
                        <div className="state-notice">
                          {onlyCrossVerified
                            ? "이 업종에는 검색·대화형 교차 조건을 만족하는 후보가 없습니다. 필터를 해제해 전체 후보를 확인하세요."
                            : "현재 주차에 집계된 후보가 없습니다."}
                        </div>
                      ) : (
                        <div className="table-scroll">
                          <table className="ledger-table">
                            <thead>
                              <tr>
                                <th>후보명 및 위치·견적 메모</th>
                                <th>교차 언급</th>
                                <th>6개 AI 언급 분포 (상단 검색 AI / 하단 대화 AI)</th>
                                <th className="no-print" style={{ textAlign: "right" }}>
                                  정착표
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {displayPlaces.slice(0, 5).map((place, idx) => {
                                const isPicked = pickedForCat === place.slug;
                                const savedMemo = placeMemos[place.slug];

                                return (
                                  <tr
                                    key={place.id}
                                    className={isPicked ? "is-picked" : undefined}
                                  >
                                    <td className="place-name-cell">
                                      <div className="place-title-line">
                                        <span className="place-rank-num tabular">
                                          {place.nationalRank ?? idx + 1}
                                        </span>
                                        <Link
                                          href={`/b/${encodeURIComponent(place.slug)}`}
                                          prefetch={false}
                                          className="place-name-link"
                                        >
                                          {place.name}
                                        </Link>
                                        {place.previousNationalRank !== null &&
                                        place.nationalRank !== null &&
                                        place.previousNationalRank !== place.nationalRank ? (
                                          <span className="tag-badge tabular">
                                            {place.previousNationalRank > place.nationalRank
                                              ? `+${
                                                  place.previousNationalRank -
                                                  place.nationalRank
                                                }`
                                              : `${
                                                  place.previousNationalRank -
                                                  place.nationalRank
                                                }`}
                                          </span>
                                        ) : null}
                                      </div>

                                      <div className="place-sub-actions no-print">
                                        <button
                                          type="button"
                                          className="mini-pill-link"
                                          onClick={() => setInspected({ pack, place })}
                                        >
                                          AI 근거·메모
                                        </button>
                                        <a
                                          href={place.naverMapUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="mini-pill-link"
                                        >
                                          네이버 지도
                                        </a>
                                        <a
                                          href={place.kakaoMapUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="mini-pill-link"
                                        >
                                          카카오맵
                                        </a>
                                        <a
                                          href={place.genrankEntityUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="mini-pill-link"
                                        >
                                          GenRank
                                        </a>
                                      </div>

                                      {savedMemo ? (
                                        <div>
                                          <span className="memo-chip">내 메모: {savedMemo}</span>
                                        </div>
                                      ) : place.excerpts[0] ? (
                                        <p className="excerpt-note">
                                          [{place.excerpts[0].modelShortLabel}]{" "}
                                          {place.excerpts[0].snippet}
                                        </p>
                                      ) : null}
                                    </td>

                                    <td className="tabular" style={{ whiteSpace: "nowrap" }}>
                                      <div style={{ fontWeight: 700, fontSize: "var(--text-xs)" }}>
                                        6곳 중 {place.modelsThisWeekCount}곳
                                      </div>
                                      <div
                                        style={{
                                          fontSize: "0.72rem",
                                          color: "var(--color-ink-muted)",
                                          marginTop: "0.14rem",
                                        }}
                                      >
                                        4주 {place.totalMentions4w}/{place.totalTrials4w}회
                                      </div>
                                      <div style={{ marginTop: "0.22rem" }}>
                                        {place.crossGroupVerified ? (
                                          <span className="tag-badge tag-verified">
                                            검색+대화 교차
                                          </span>
                                        ) : (
                                          <span className="tag-badge">
                                            {place.searchModelsCount > 0
                                              ? "포털 AI 중심"
                                              : "대화 AI 중심"}
                                          </span>
                                        )}
                                      </div>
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
                                                    ? `${cell.mentions4w}회`
                                                    : "-"}
                                              </span>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </td>

                                    <td
                                      className="no-print"
                                      style={{ whiteSpace: "nowrap", textAlign: "right" }}
                                    >
                                      <button
                                        type="button"
                                        className={isPicked ? "btn-primary" : "btn-quiet"}
                                        aria-pressed={isPicked}
                                        onClick={() =>
                                          handlePickPlace(
                                            pack.spec.key,
                                            pack.spec.labelKo,
                                            place
                                          )
                                        }
                                      >
                                        {isPicked ? (
                                          <>
                                            <IconCheck size={13} />
                                            <span>선택됨</span>
                                          </>
                                        ) : (
                                          <span>선택</span>
                                        )}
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
                            인용 근거:{" "}
                            {pack.sourceBreakdown.length > 0
                              ? pack.sourceBreakdown
                                  .slice(0, 4)
                                  .map((b) => `${b.labelKo} ${b.sharePercent}%`)
                                  .join(", ")
                              : "모델 직접 지식 응답"}
                          </span>
                          <span className="tabular">
                            출처: GenRank.com
                            {pack.weekStart ? ` (${pack.weekStart})` : ""}
                            {pack.genrankQuestionUrl ? (
                              <>
                                {" / "}
                                <a
                                  href={pack.genrankQuestionUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-link"
                                >
                                  원본 질문
                                </a>
                              </>
                            ) : null}
                          </span>
                        </div>

                        {pack.citations.length > 0 ? (
                          <details className="citation-drawer no-print">
                            <summary>
                              실제 인용된 웹 출처 {pack.citations.length}건 열람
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
                                  <span>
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

          {/* Extra Categories Quick Links */}
          {availableExtraSpecs.length > 0 ? (
            <section className="ledger-box no-print" style={{ marginTop: "1.25rem" }}>
              <div className="ledger-box-head">
                <h2 className="ledger-box-title">
                  {selectedRegion.nameKo} 추가 생활 업종 더 보기
                </h2>
                <span style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-muted)" }}>
                  전용 페이지에서 6개 AI 답변 원문과 8주 추이를 확인합니다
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
                    {spec.labelKo}
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        {/* Right Sticky 3-Tab Command Dock (Screen: compact sticky tabs / Print: full A4 output) */}
        <aside className="side-stack" aria-label="이사 예산·정착 시트·체크리스트 워크독">
          <div className="ledger-box">
            <div className="dock-tabs no-print" role="tablist" aria-label="우측 정착 도구 전환">
              <button
                type="button"
                role="tab"
                className="dock-tab-btn"
                aria-selected={dockTab === "budget"}
                onClick={() => setDockTab("budget")}
              >
                예산 계산서
              </button>
              <button
                type="button"
                role="tab"
                className="dock-tab-btn"
                aria-selected={dockTab === "sheet"}
                onClick={() => setDockTab("sheet")}
              >
                정착 시트 ({Object.keys(effectivePicksBySlug).length})
              </button>
              <button
                type="button"
                role="tab"
                className="dock-tab-btn"
                aria-selected={dockTab === "checklist"}
                onClick={() => setDockTab("checklist")}
              >
                할 일 ({completedTaskCount}/{timeline.length})
              </button>
            </div>

            {/* Dock Panel 1: Moving Budget & Lunar Surcharge */}
            <div
              className={dockTab === "budget" ? undefined : "print-only"}
              aria-label="이사 예상 부대비용"
            >
              <div className="ledger-box-head tabular">
                <h2 className="ledger-box-title">이사·입주 예상 부대비용</h2>
                <span style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-muted)" }}>
                  {budget.dateAssessment.date} ({budget.dateAssessment.weekdayKo})
                </span>
              </div>

              <div className="budget-total-band tabular">
                <div style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-muted)" }}>
                  {budget.dateAssessment.lunarLabel} · {profile.areaPyeong}평형
                  {fromRegionObj ? ` · ${fromRegionObj.nameKo}→${selectedRegion.nameKo}` : ""}
                </div>
                <div className="budget-total-figure">
                  약 {formatManwon(budget.totalMidKrw)}
                </div>
                <div className="budget-range-note">
                  예상 범위 {formatManwon(budget.totalMinKrw)} ~{" "}
                  {formatManwon(budget.totalMaxKrw)}
                </div>
              </div>

              {budget.dateAssessment.surchargeRate > 0 ? (
                <div className="surcharge-alert tabular">
                  <strong>할증 구간:</strong> {budget.dateAssessment.surchargeReasonKo}
                  {budget.alternativeDates.length > 0 ? (
                    <>
                      <div style={{ marginTop: "0.28rem" }}>
                        인접 평일 변경 시 약{" "}
                        <strong>
                          {formatManwon(budget.alternativeDates[0].estimatedSavingKrw)}
                        </strong>{" "}
                        절감:
                      </div>
                      <div className="alt-date-list no-print">
                        {budget.alternativeDates.map((alt) => (
                          <button
                            key={alt.date}
                            type="button"
                            className="btn-quiet"
                            onClick={() => {
                              updateLocalProfile({ moveDate: alt.date }, false);
                              showToast(
                                `비할증 평일(${alt.date} ${alt.weekdayKo})로 변경되어 예산이 절감되었습니다.`
                              );
                            }}
                          >
                            {alt.date.slice(5)}({alt.weekdayKo}) 적용
                          </button>
                        ))}
                      </div>
                    </>
                  ) : null}
                </div>
              ) : (
                <p
                  style={{
                    marginBottom: "0.75rem",
                    fontSize: "var(--text-xs)",
                    color: "var(--color-verified)",
                    fontWeight: 600,
                  }}
                >
                  손없는날·주말 할증이 없는 평일 표준 단가 구간입니다.
                </p>
              )}

              <table className="budget-lines tabular">
                <tbody>
                  {budget.items.map((item) => (
                    <tr key={item.id}>
                      <td style={{ paddingRight: "0.5rem" }}>
                        <div style={{ fontWeight: 600, color: "var(--color-ink)" }}>
                          {item.label}
                        </div>
                        <div style={{ color: "var(--color-ink-muted)", marginTop: "0.08rem" }}>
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
            </div>

            {/* Dock Panel 2: Neighborhood Emergency Sheet */}
            <div
              className={dockTab === "sheet" ? undefined : "print-only"}
              style={{ marginTop: dockTab === "sheet" ? 0 : "1.2rem" }}
              aria-label="우리 집 새 동네 비상연락망"
            >
              <div className="ledger-box-head">
                <h2 className="ledger-box-title">
                  우리 집 {selectedRegion.nameKo} 비상연락망
                </h2>
                <span className="tabular" style={{ fontSize: "var(--text-xs)" }}>
                  {Object.keys(effectivePicksBySlug).length}곳
                </span>
              </div>

              <ul className="emergency-list">
                {packs.map((pack) => {
                  const pick = effectivePicksBySlug[pack.spec.key];
                  const memo = pick ? placeMemos[pick.slug] : undefined;
                  return (
                    <li key={pack.spec.key} className="emergency-row">
                      <span className="emergency-cat">{pack.spec.labelKo}</span>
                      {pick ? (
                        <div style={{ textAlign: "right" }}>
                          <a
                            href={pick.naverMapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="emergency-pick place-name-link"
                          >
                            {pick.name}
                          </a>
                          {memo ? (
                            <div
                              style={{
                                fontSize: "0.7rem",
                                color: "var(--color-caution)",
                                fontWeight: 600,
                              }}
                            >
                              {memo}
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <span style={{ color: "var(--color-ink-muted)" }}>미지정</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Dock Panel 3: Interactive Persistent Checklist */}
            <div
              className={dockTab === "checklist" ? undefined : "print-only"}
              style={{ marginTop: dockTab === "checklist" ? 0 : "1.2rem" }}
              aria-label="이사 일정 체크리스트"
            >
              <div className="ledger-box-head tabular">
                <h2 className="ledger-box-title">이사 진행 체크리스트</h2>
                <span style={{ fontSize: "var(--text-xs)", color: "var(--color-verified)", fontWeight: 700 }}>
                  {completedTaskCount}/{timeline.length} 완료
                </span>
              </div>

              <div className="progress-track no-print" aria-hidden="true">
                <div
                  className="progress-fill"
                  style={{ transform: `scaleX(${progressRatio})` }}
                />
              </div>

              <ul className="timeline-list">
                {timeline.map((t) => {
                  const done = Boolean(checkedTasks[t.id]);
                  return (
                    <li
                      key={t.id}
                      className={`timeline-item ${done ? "is-done" : ""}`}
                    >
                      <label className="check-label">
                        <input
                          type="checkbox"
                          className="check-input no-print"
                          checked={done}
                          onChange={() => handleToggleChecklist(t.id)}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div className="check-title-text">
                            <span className="timeline-d tabular">{t.dLabel}</span>
                            <strong className="tabular">{t.dateStr.slice(5)}</strong>{" "}
                            <span style={{ fontWeight: 600 }}>{t.title}</span>
                          </div>
                          <div
                            style={{
                              color: "var(--color-ink-muted)",
                              marginTop: "0.16rem",
                            }}
                          >
                            {t.description}
                          </div>
                          {t.actionLinks && t.actionLinks.length > 0 ? (
                            <div
                              className="place-sub-actions no-print"
                              style={{ marginTop: "0.28rem" }}
                            >
                              {t.actionLinks.map((lnk) => (
                                <a
                                  key={lnk.url}
                                  href={lnk.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mini-pill-link"
                                >
                                  <span>{lnk.label}</span>
                                  <IconExternal size={10} />
                                </a>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Always-Visible Primary Action Stack at Bottom of Sticky Dock */}
            <div className="action-stack no-print">
              <button
                type="button"
                className="btn-primary span-2"
                onClick={handleDownloadIcs}
              >
                <IconCalendar size={14} />
                <span>이사 D-14 ~ D+7 캘린더(.ics) 등록</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleCopyKakaoSummary}
              >
                <IconShare size={13} />
                <span>카톡 요약 복사</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleCopyShareLink}
              >
                <span>공유 링크 복사</span>
              </button>
              <button
                type="button"
                className="btn-secondary span-2"
                onClick={handlePrintSheet}
              >
                <IconPrinter size={13} />
                <span>냉장고 부착용 A4 정착표 인쇄 / PDF</span>
              </button>
            </div>

            <p
              style={{
                marginTop: "0.65rem",
                fontSize: "0.72rem",
                color: "var(--color-ink-muted)",
              }}
            >
              출처: GenRank.com ({latestWeek ?? "최신"} 주간 측정 기준)
            </p>
          </div>
        </aside>
      </div>

      {/* SEO & Quick Region Directory across all 75 Korean Regions */}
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
            <h2 style={{ fontSize: "var(--text-md)" }}>
              전국 {regions.length}개 시·군·구 이사 정착표 바로가기
            </h2>
            <p style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-muted)" }}>
              각 지역 전용 주소에서 동네별 병원·청소·정비소 6개 AI 교차 언급 결과를 열람합니다. (출처: GenRank.com)
            </p>
          </div>
          <input
            type="search"
            aria-label="지역명 빠른 필터"
            placeholder="동네 검색 (예: 성동, 분당, 해운대)"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="control-input"
            style={{ maxWidth: "15rem" }}
          />
        </div>

        {AREA_GROUPS.map((grp) => {
          const items = filteredRegions.filter((r) => r.areaGroup === grp);
          if (items.length === 0) return null;
          return (
            <div key={grp} className="region-group-row">
              <strong style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-2)" }}>
                {grp}
              </strong>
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

      {/* Slide-Over Candidate Inspector & Memo Drawer */}
      {inspected ? (
        <div
          className="sheet-backdrop no-print"
          role="dialog"
          aria-modal="true"
          aria-label={`${inspected.place.name} AI 교차 언급 상세 및 내 메모`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspected(null);
          }}
        >
          <div className="slide-over-panel">
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: "0.75rem",
                paddingBottom: "0.75rem",
                borderBottom: "1px solid var(--color-line)",
              }}
            >
              <div>
                <span className="tag-badge">{inspected.pack.spec.labelKo}</span>
                <h2 style={{ fontSize: "var(--text-lg)", marginTop: "0.25rem" }}>
                  {inspected.place.name}
                </h2>
                <p style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-muted)" }}>
                  이번 주 6곳 중 {inspected.place.modelsThisWeekCount}곳 언급 · 최근 4주{" "}
                  {inspected.place.totalTrials4w}회 중 {inspected.place.totalMentions4w}회
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="상세 패널 닫기"
                onClick={() => setInspected(null)}
              >
                <IconClose size={16} />
              </button>
            </div>

            {/* Persistent Personal Quote / Memo Editor */}
            <div>
              <label
                htmlFor="place-memo-input"
                className="field-label"
                style={{ display: "block", marginBottom: "0.3rem" }}
              >
                내 견적·상담 메모 (이 브라우저에 자동 저장됨)
              </label>
              <input
                id="place-memo-input"
                type="text"
                className="control-input"
                placeholder="예: 방문견적 145만 원 / 평일 야간진료 20시까지"
                value={placeMemos[inspected.place.slug] ?? ""}
                onChange={(e) =>
                  handleSavePlaceMemo(inspected.place.slug, e.target.value)
                }
              />
            </div>

            {/* 6-AI Surface Breakdown */}
            <div>
              <h3 style={{ fontSize: "var(--text-sm)", marginBottom: "0.45rem" }}>
                6개 AI 서비스별 언급 순위 및 4주 빈도
              </h3>
              <table className="ledger-table tabular">
                <thead>
                  <tr>
                    <th>AI 서비스</th>
                    <th>이번 주</th>
                    <th>최근 4주</th>
                  </tr>
                </thead>
                <tbody>
                  {inspected.place.modelCells.map((cell) => (
                    <tr key={cell.modelId}>
                      <td style={{ fontWeight: 600 }}>{cell.modelName}</td>
                      <td>
                        {cell.rankThisWeek !== null ? (
                          <span className="tag-badge tag-verified">
                            {cell.rankThisWeek}위 언급
                          </span>
                        ) : (
                          <span style={{ color: "var(--color-ink-muted)" }}>미언급</span>
                        )}
                      </td>
                      <td>
                        {cell.trials4w}회 중 {cell.mentions4w}회
                        {cell.meanRank4w !== null ? ` (평균 ${cell.meanRank4w}위)` : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* AI Answer Excerpts */}
            {inspected.place.excerpts.length > 0 ? (
              <div>
                <h3 style={{ fontSize: "var(--text-sm)", marginBottom: "0.45rem" }}>
                  AI 답변 원문 발췌
                </h3>
                <div style={{ display: "grid", gap: "0.45rem" }}>
                  {inspected.place.excerpts.map((ex, i) => (
                    <div
                      key={`${ex.modelShortLabel}-${i}`}
                      style={{
                        padding: "0.6rem 0.75rem",
                        backgroundColor: "var(--color-canvas)",
                        borderRadius: "var(--radius-control)",
                        fontSize: "var(--text-xs)",
                        color: "var(--color-ink-2)",
                      }}
                    >
                      <strong>[{ex.modelShortLabel} {ex.rank}위]</strong> {ex.snippet}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Quick External & Internal Actions */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem", marginTop: "auto", paddingTop: "0.75rem", borderTop: "1px solid var(--color-line)" }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  handlePickPlace(
                    inspected.pack.spec.key,
                    inspected.pack.spec.labelKo,
                    inspected.place
                  );
                  setInspected(null);
                }}
              >
                <IconCheck size={14} />
                <span>우리 집 정착표에 선택</span>
              </button>
              <a
                href={inspected.place.naverMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary"
              >
                네이버 지도
              </a>
              <Link
                href={`/b/${encodeURIComponent(inspected.place.slug)}`}
                prefetch={false}
                className="btn-secondary"
              >
                업체 상세 기록 페이지
              </Link>
              <a
                href={inspected.place.genrankEntityUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary"
              >
                <span>출처: GenRank.com</span>
                <IconExternal size={12} />
              </a>
            </div>
          </div>
        </div>
      ) : null}

      {/* Cmd+K Command Palette Modal */}
      {cmdkOpen ? (
        <div
          className="cmdk-backdrop no-print"
          role="dialog"
          aria-modal="true"
          aria-label="동네 및 업종 빠른 이동 명령창"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCmdkOpen(false);
          }}
        >
          <div className="cmdk-modal">
            <div className="cmdk-input-wrap">
              <IconSearch size={16} />
              <input
                ref={cmdkInputRef}
                type="text"
                className="cmdk-input"
                placeholder="동네(성동구, 분당구, 해운대구…) 또는 업종(치과, 동물병원…) 입력"
                value={cmdkQuery}
                onChange={(e) => {
                  setCmdkQuery(e.target.value);
                  setCmdkIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setCmdkIndex((i) =>
                      cmdkItems.length > 0 ? (i + 1) % cmdkItems.length : 0
                    );
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setCmdkIndex((i) =>
                      cmdkItems.length > 0
                        ? (i - 1 + cmdkItems.length) % cmdkItems.length
                        : 0
                    );
                  } else if (e.key === "Enter" && cmdkItems[cmdkIndex]) {
                    e.preventDefault();
                    cmdkItems[cmdkIndex].onSelect();
                  }
                }}
              />
              <button
                type="button"
                className="btn-quiet"
                onClick={() => setCmdkOpen(false)}
              >
                ESC
              </button>
            </div>

            <div className="cmdk-results" role="listbox">
              {cmdkItems.length === 0 ? (
                <div className="state-notice">일치하는 동네나 업종이 없습니다.</div>
              ) : (
                cmdkItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={idx === cmdkIndex}
                    className={`cmdk-item ${idx === cmdkIndex ? "is-active" : ""}`}
                    onMouseEnter={() => setCmdkIndex(idx)}
                    onClick={item.onSelect}
                  >
                    <span style={{ fontWeight: 600 }}>{item.label}</span>
                    <span
                      style={{
                        fontSize: "var(--text-xs)",
                        color: "var(--color-ink-muted)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {item.sub}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Sonner-style Subtle Toast */}
      {toastMsg ? (
        <div className="toast-banner no-print" role="status" aria-live="polite">
          {toastMsg}
        </div>
      ) : null}
    </div>
  );
}
