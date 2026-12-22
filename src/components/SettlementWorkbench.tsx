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
  getTodayYmd,
} from "@/lib/moving-calculator";
import { withEun, withIeyo, withRo } from "@/lib/korean";
import { distanceKmToTier, estimateRoadDistanceKm, findNearestRegion } from "@/lib/region-coords";
import { buildProfileQueryString } from "@/lib/url-state";
import type {
  AreaGroup,
  EssentialCategorySpec,
  EvaluatedPlace,
  HouseholdProfile,
  RegionOption,
  SettlementCategoryPack,
  SettlementStage,
} from "@/lib/types";
import { CostPlanner } from "./CostPlanner";
import { Dialog } from "./Dialog";
import { IconSearch } from "./Icons";
import { PickSheet, PrintSheet } from "./PickSheet";
import type { PickedPlace } from "./PickSheet";
import { PlaceCategory } from "./PlaceCategory";
import { PlaceDrawer } from "./PlaceDrawer";
import { TodoSection } from "./TodoSection";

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

const STAGES: SettlementStage[] = ["move_prep", "health_anchor", "daily_anchor"];

const MEMO_KEY = "moveday:memos:v1";
const PHONE_KEY = "moveday:phones:v1";

function readStored<T>(key: string): Record<string, T> {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "{}");
  } catch {
    return {};
  }
}

function writeStored(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 시크릿 모드나 용량 초과면 저장하지 않고 화면에서만 유지한다
  }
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
  const [pickSlugs, setPickSlugs] = useState<Record<string, string>>(initialPicks);
  const [stage, setStage] = useState<SettlementStage>("move_prep");
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [memos, setMemos] = useState<Record<string, string>>({});
  const [phones, setPhones] = useState<Record<string, string>>({});
  const [inspected, setInspected] = useState<PickedPlace | null>(null);
  const [finderOpen, setFinderOpen] = useState(false);
  const [finderQuery, setFinderQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  // 서버와 브라우저의 날짜가 다를 수 있어 오늘 날짜는 화면이 뜬 뒤에 읽는다
  const [todayYmd, setTodayYmd] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }

  useEffect(() => setProfile(initialProfile), [initialProfile]);

  useEffect(() => {
    setTodayYmd(getTodayYmd());
    setChecked(readStored<boolean>(`moveday:checks:${selectedRegion.slug}`));
    setMemos(readStored<string>(MEMO_KEY));
    setPhones(readStored<string>(PHONE_KEY));
  }, [selectedRegion.slug]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setFinderQuery("");
        setFinderOpen(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const picks = useMemo<PickedPlace[]>(
    () =>
      packs.flatMap((pack) => {
        const place = pack.places.find((p) => p.slug === pickSlugs[pack.spec.key]);
        return place ? [{ pack, place }] : [];
      }),
    [packs, pickSlugs]
  );

  const pickedNames = useMemo(
    () => Object.fromEntries(picks.map((p) => [p.pack.spec.key, p.place.name])),
    [picks]
  );

  const budget = useMemo(
    () => calculateMovingBudget(profile, selectedRegion.slug),
    [profile, selectedRegion.slug]
  );
  const tasks = useMemo(() => buildMovingTimeline(profile, pickedNames), [profile, pickedNames]);
  const doneCount = tasks.filter((t) => checked[t.id]).length;

  function pathFor(nextProfile: HouseholdProfile, nextPicks: Record<string, string>) {
    return `/r/${selectedRegion.slug}?${buildProfileQueryString(nextProfile, nextPicks)}`;
  }

  function updateProfile(patch: Partial<HouseholdProfile>, refetch = false) {
    const next = { ...profile, ...patch };
    setProfile(next);
    const url = pathFor(next, pickSlugs);
    if (refetch) startTransition(() => router.push(url, { scroll: false }));
    else window.history.replaceState(null, "", url);
  }

  function handleOriginChange(slug: string) {
    const km = estimateRoadDistanceKm(slug || null, selectedRegion.slug);
    updateProfile({
      fromRegionSlug: slug || null,
      distance: km !== null ? distanceKmToTier(km) : profile.distance,
    });
  }

  function handleRegionChange(slug: string) {
    if (!slug || slug === selectedRegion.slug) return;
    const km = estimateRoadDistanceKm(profile.fromRegionSlug, slug);
    const next = km !== null ? { ...profile, distance: distanceKmToTier(km) } : profile;
    setPickSlugs({});
    startTransition(() => router.push(`/r/${slug}?${buildProfileQueryString(next)}`));
  }

  function handleLocate() {
    if (!navigator.geolocation) {
      showToast("이 브라우저에서는 위치를 찾을 수 없어요. 동네 이름으로 찾아보세요.");
      return;
    }
    showToast("가까운 동네를 찾고 있어요");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const match = findNearestRegion(pos.coords.latitude, pos.coords.longitude, regions);
        if (!match) return;
        showToast(`가장 가까운 동네는 ${withIeyo(match.region.fullNameKo)}`);
        handleRegionChange(match.region.slug);
      },
      () => showToast("위치를 찾지 못했어요. 동네 이름으로 찾아보세요."),
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 60_000 }
    );
  }

  function togglePick(pack: SettlementCategoryPack, place: EvaluatedPlace) {
    const next = { ...pickSlugs };
    const removing = next[pack.spec.key] === place.slug;
    if (removing) delete next[pack.spec.key];
    else next[pack.spec.key] = place.slug;
    setPickSlugs(next);
    window.history.replaceState(null, "", pathFor(profile, next));
    showToast(removing ? `${place.name}, 뺐어요` : `${place.name}, 담았어요`);
  }

  function fillTopPicks() {
    const next: Record<string, string> = {};
    for (const pack of packs) {
      if (pack.places[0]) next[pack.spec.key] = pack.places[0].slug;
    }
    if (Object.keys(next).length === 0) return;
    setPickSlugs(next);
    window.history.replaceState(null, "", pathFor(profile, next));
    showToast("업종별로 추천이 많은 곳을 먼저 담았어요");
  }

  function toggleTask(id: string) {
    const next = { ...checked, [id]: !checked[id] };
    setChecked(next);
    writeStored(`moveday:checks:${selectedRegion.slug}`, next);
  }

  function saveNote(
    key: string,
    current: Record<string, string>,
    setter: (v: Record<string, string>) => void,
    slug: string,
    value: string
  ) {
    const next = { ...current, [slug]: value };
    if (!value) delete next[slug];
    setter(next);
    writeStored(key, next);
  }

  const shareUrl = () => `${window.location.origin}${pathFor(profile, pickSlugs)}`;

  async function copy(text: string, doneMsg: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(doneMsg);
    } catch {
      showToast("복사하지 못했어요. 주소창의 링크를 직접 복사해 주세요.");
    }
  }

  function copySummary() {
    const from = regions.find((r) => r.slug === profile.fromRegionSlug);
    const summary = buildKakaoShareSummary({
      fromRegionName: from?.fullNameKo ?? null,
      toRegionName: selectedRegion.fullNameKo,
      profile,
      budget,
      picksList: picks.map(({ pack, place }) => ({
        categoryLabel: pack.spec.labelKo,
        placeName: place.name,
        phone: phones[place.slug],
        memo: memos[place.slug],
      })),
      shareUrl: shareUrl(),
      latestWeek,
    });
    void copy(summary, "복사했어요. 카톡에 붙여넣으세요.");
  }

  function downloadIcs() {
    const ics = buildMovingScheduleIcs(profile, selectedRegion.fullNameKo, pickedNames, shareUrl());
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `이사날-${profile.moveDate}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("일정 파일을 받았어요. 열면 캘린더에 들어가요.");
  }

  // AI에게 물어본 동네가 고른 구 이름과 다르면 알려준다 (성동구 → 성수)
  const narrowerLocality = packs.find(
    (p) => p.askedLocality && !p.regionNameUsed.includes(p.askedLocality)
  )?.askedLocality;

  const finderItems = useMemo(() => {
    const q = finderQuery.trim().toLowerCase();
    const cats = ESSENTIAL_CATEGORIES.filter((c) => q && c.labelKo.toLowerCase().includes(q)).map(
      (c) => ({
        id: c.key,
        label: `${selectedRegion.nameKo} ${c.labelKo}`,
        run: () => router.push(`/r/${selectedRegion.slug}/${c.key}`),
      })
    );
    const regs = regions
      .filter((r) => !q || r.fullNameKo.toLowerCase().includes(q) || r.slug.includes(q))
      .map((r) => ({ id: r.slug, label: r.fullNameKo, run: () => handleRegionChange(r.slug) }));
    return [...cats, ...regs].slice(0, 24);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finderQuery, regions, selectedRegion, profile]);

  return (
    <>
      <header className="intro no-print">
        <h1>{withRo(selectedRegion.fullNameKo)} 이사하면 얼마나 들까요?</h1>
        <p>날짜를 바꿔가며 비용을 비교하고, 새 동네 병원과 업체도 미리 골라두세요.</p>
      </header>

      <CostPlanner
        areaGroups={AREA_GROUPS}
        regions={regions}
        selectedRegion={selectedRegion}
        profile={profile}
        budget={budget}
        todayYmd={todayYmd}
        isPending={isPending}
        onRegionChange={handleRegionChange}
        onOriginChange={handleOriginChange}
        onProfileChange={updateProfile}
      />

      <div className="columns">
        <div>
          <TodoSection tasks={tasks} checked={checked} todayYmd={todayYmd} onToggle={toggleTask} />

          <section id="places" className="no-print" aria-label="업체와 병원">
            <div className="places-head">
              <h2>{selectedRegion.nameKo}에서 AI가 많이 추천한 곳</h2>
              <p>
                네이버, 구글, ChatGPT, Claude, Gemini에 매주 물어본 결과예요. 실력 순위는 아니에요.
                {narrowerLocality
                  ? ` ${withEun(selectedRegion.nameKo)} ${narrowerLocality} 쪽을 기준으로 물었으니 집에서 얼마나 먼지 확인하세요.`
                  : ""}
              </p>
              <div className="household" role="group" aria-label="우리 집에 해당하는 것">
                {(
                  [
                    ["hasKids", "아이가 있어요"],
                    ["hasPets", "반려동물이 있어요"],
                    ["hasCar", "차가 있어요"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key}>
                    <input
                      type="checkbox"
                      checked={profile[key]}
                      onChange={() => updateProfile({ [key]: !profile[key] }, true)}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            <div className="tabs" role="group" aria-label="보고 싶은 것만 보기">
              {STAGES.map((s) => (
                <button key={s} type="button" aria-pressed={stage === s} onClick={() => setStage(s)}>
                  {STAGE_LABELS[s].tab}
                </button>
              ))}
              <button
                type="button"
                className="finder-btn"
                aria-label="다른 동네나 업종 찾기"
                onClick={() => {
                  setFinderQuery("");
                  setFinderOpen(true);
                }}
              >
                <IconSearch size={17} />
              </button>
            </div>

            {STAGES.map((s) => {
              const stagePacks = packs.filter((p) => p.spec.stage === s);
              return stagePacks.length === 0 ? null : (
                <section key={s} className="stage" hidden={s !== stage}>
                  <h2>{STAGE_LABELS[s].title}</h2>
                  <p>{STAGE_LABELS[s].description}</p>
                  {stagePacks.map((pack) => (
                    <PlaceCategory
                      key={pack.spec.key}
                      pack={pack}
                      regionSlug={selectedRegion.slug}
                      pickedSlug={pickSlugs[pack.spec.key]}
                      onPick={(place) => togglePick(pack, place)}
                      onInspect={(place) => setInspected({ pack, place })}
                    />
                  ))}
                </section>
              );
            })}

            {availableExtraSpecs.length > 0 ? (
              <section className="stage">
                <h2>다른 업종도 볼까요?</h2>
                <div className="chip-links">
                  {availableExtraSpecs.map((spec) => (
                    <Link key={spec.key} href={`/r/${selectedRegion.slug}/${spec.key}`} prefetch={false}>
                      {spec.labelKo}
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}
          </section>
        </div>

        <PickSheet
          picks={picks}
          phones={phones}
          memos={memos}
          onPhoneChange={(slug, v) => saveNote(PHONE_KEY, phones, setPhones, slug, v)}
          onMemoChange={(slug, v) => saveNote(MEMO_KEY, memos, setMemos, slug, v)}
          onRemove={({ pack, place }) => togglePick(pack, place)}
          onCopySummary={copySummary}
          onCopyLink={() => void copy(shareUrl(), "링크를 복사했어요")}
          onDownloadIcs={downloadIcs}
          onFillTopPicks={packs.some((p) => p.places.length > 0) ? fillTopPicks : undefined}
        />
      </div>

      <details className="directory no-print">
        <summary>다른 동네 {regions.length}곳 보기</summary>
        {AREA_GROUPS.map((grp) => (
          <div key={grp} className="directory-row">
            <strong>{grp}</strong>
            <div className="chip-links">
              {regions
                .filter((r) => r.areaGroup === grp)
                .map((r) => (
                  <Link
                    key={r.slug}
                    href={`/r/${r.slug}`}
                    prefetch={false}
                    aria-current={r.slug === selectedRegion.slug ? "page" : undefined}
                  >
                    {r.nameKo}
                  </Link>
                ))}
            </div>
          </div>
        ))}
      </details>

      <nav className="bottom-bar no-print" aria-label="바로 가기">
        <a href="#cost" className="tabular">
          <strong>약 {formatManwon(budget.totalMidKrw)}</strong>
          <span>이사 비용</span>
        </a>
        <a href="#todo" className="tabular">
          <strong>
            {doneCount}/{tasks.length}
          </strong>
          <span>할 일</span>
        </a>
        <a href="#picks" className="tabular">
          <strong>{picks.length}곳</strong>
          <span>담은 곳</span>
        </a>
      </nav>

      <PrintSheet
        regionName={selectedRegion.fullNameKo}
        budget={budget}
        tasks={tasks}
        picks={picks}
        phones={phones}
        memos={memos}
        latestWeek={latestWeek}
      />

      {inspected ? (
        <PlaceDrawer
          target={inspected}
          isPicked={pickSlugs[inspected.pack.spec.key] === inspected.place.slug}
          onPick={() => {
            togglePick(inspected.pack, inspected.place);
            setInspected(null);
          }}
          onClose={() => setInspected(null)}
        />
      ) : null}

      {finderOpen ? (
        <Dialog title="동네나 업종 찾기" variant="finder" onClose={() => setFinderOpen(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!finderItems[0]) return;
              setFinderOpen(false);
              finderItems[0].run();
            }}
          >
            <input
              type="search"
              className="control"
              autoFocus
              aria-label="동네나 업종 이름"
              placeholder="해운대, 분당, 동물병원"
              value={finderQuery}
              onChange={(e) => setFinderQuery(e.target.value)}
            />
          </form>
          <button
            type="button"
            className="text-btn"
            onClick={() => {
              setFinderOpen(false);
              handleLocate();
            }}
          >
            지금 있는 곳에서 가까운 동네 찾기
          </button>
          {finderItems.length === 0 ? (
            <p className="state-notice">찾는 이름이 없어요. 시·군·구 이름으로 찾아보세요.</p>
          ) : (
            <ul className="finder-list">
              {finderItems.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setFinderOpen(false);
                      item.run();
                    }}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Dialog>
      ) : null}

      <div className="toast-region no-print" role="status" aria-live="polite">
        {toast ? <div className="toast">{toast}</div> : null}
      </div>
    </>
  );
}
