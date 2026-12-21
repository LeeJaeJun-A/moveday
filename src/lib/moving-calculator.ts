import { estimateRoadDistanceKm } from "./region-coords";
import type { HouseholdProfile, MoveDistance, MoveType } from "./types";

export interface LunarDayAssessment {
  date: string;
  weekdayKo: string;
  lunarLabel: string;
  lunarDay: number | null;
  isSonEomNeunNal: boolean; // 음력 끝자리 9 또는 0 (9, 10, 19, 20, 29, 30)
  isWeekendPeak: boolean; // 금요일 또는 토요일
  surchargeRate: number;
  surchargeReasonKo: string;
}

export interface AlternativeDateOption {
  date: string;
  weekdayKo: string;
  lunarLabel: string;
  estimatedSavingKrw: number;
}

export interface BudgetLineItem {
  id: string;
  label: string;
  detail: string;
  minKrw: number;
  maxKrw: number;
  midKrw: number;
}

export interface MovingBudgetResult {
  dateAssessment: LunarDayAssessment;
  alternativeDates: AlternativeDateOption[];
  estimatedKm: number | null;
  items: BudgetLineItem[];
  totalMinKrw: number;
  totalMaxKrw: number;
  totalMidKrw: number;
}

const WEEKDAY_KO = ["일", "월", "화", "수", "목", "금", "토"];

// KST(UTC+9) 고정 날짜 산출 — 서버(UTC)·해외 브라우저·한국 브라우저 24시간 동일 결과 보장
export function getDefaultMoveDate(nowMs = Date.now()): string {
  const kstTarget = new Date(nowMs + (14 * 24 + 9) * 60 * 60 * 1000);
  const y = kstTarget.getUTCFullYear();
  const m = String(kstTarget.getUTCMonth() + 1).padStart(2, "0");
  const d = String(kstTarget.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysYmd(ymd: string, offsetDays: number): string {
  const [y, m, d] = ymd.split("-").map((n) => Number.parseInt(n, 10));
  const utc = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + offsetDays));
  const ny = utc.getUTCFullYear();
  const nm = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const nd = String(utc.getUTCDate()).padStart(2, "0");
  return `${ny}-${nm}-${nd}`;
}

export function assessMoveDate(dateStr: string): LunarDayAssessment {
  const safeStr = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : getDefaultMoveDate();
  const [y, m, d] = safeStr.split("-").map((n) => Number.parseInt(n, 10));
  const utcNoonKst = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 3, 0, 0)); // 12:00 KST === 03:00 UTC
  const weekdayIdx = new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay();
  const weekdayKo = WEEKDAY_KO[weekdayIdx] ?? "평";

  let lunarLabel = "음력 정보 확인 불가";
  let lunarDay: number | null = null;
  try {
    const parts = new Intl.DateTimeFormat("ko-KR-u-ca-chinese", {
      timeZone: "Asia/Seoul",
      month: "numeric",
      day: "numeric",
    }).formatToParts(utcNoonKst);

    const monthVal = parts.find((p) => p.type === "month")?.value?.replace(/[^0-9윤]/g, "");
    const dayVal = parts.find((p) => p.type === "day")?.value?.replace(/[^0-9]/g, "");
    if (monthVal && dayVal) {
      lunarDay = Number.parseInt(dayVal, 10);
      lunarLabel = `음력 ${monthVal}월 ${lunarDay}일`;
    }
  } catch {
    lunarDay = null;
  }

  const isSonEomNeunNal =
    lunarDay !== null && (lunarDay % 10 === 9 || lunarDay % 10 === 0);
  const isWeekendPeak = weekdayIdx === 5 || weekdayIdx === 6;
  const isSunday = weekdayIdx === 0;

  let surchargeRate = 0;
  const reasons: string[] = [];

  if (isSonEomNeunNal) {
    surchargeRate += 0.25;
    reasons.push("손없는 날(음력 9·0일) +25%");
  }
  if (isWeekendPeak) {
    surchargeRate += 0.12;
    reasons.push(`${weekdayKo}요일 집중 +12%`);
  } else if (isSunday) {
    surchargeRate += 0.08;
    reasons.push("일요일 작업 +8%");
  }

  if (reasons.length === 0) {
    reasons.push("평일 표준 단가");
  }

  return {
    date: safeStr,
    weekdayKo,
    lunarLabel,
    lunarDay,
    isSonEomNeunNal,
    isWeekendPeak,
    surchargeRate,
    surchargeReasonKo: reasons.join(" · "),
  };
}

function getBaseMovingCost(
  areaPyeong: number,
  moveType: MoveType,
  distance: MoveDistance,
  estimatedKm: number | null
): number {
  let base = 950_000;
  if (areaPyeong <= 12) {
    base = moveType === "studio" ? 320_000 : moveType === "semi" ? 480_000 : 680_000;
  } else if (areaPyeong <= 20) {
    base = moveType === "studio" ? 480_000 : moveType === "semi" ? 690_000 : 950_000;
  } else if (areaPyeong <= 27) {
    base = moveType === "studio" ? 650_000 : moveType === "semi" ? 920_000 : 1_280_000;
  } else if (areaPyeong <= 36) {
    base = moveType === "studio" ? 850_000 : moveType === "semi" ? 1_180_000 : 1_620_000;
  } else {
    base = moveType === "studio" ? 1_050_000 : moveType === "semi" ? 1_480_000 : 2_050_000;
  }

  if (estimatedKm !== null) {
    // 20km 초과분부터 10km당 장거리 운임 가산 (국내 5톤 포장이사 트럭 거리 가산 기준)
    const extraKm = Math.max(0, estimatedKm - 15);
    const kmAddon = Math.min(850_000, Math.round((extraKm * 18_000) / 10_000) * 10_000);
    return base + kmAddon;
  }

  const distanceMultiplier =
    distance === "same_district" ? 1.0 : distance === "same_city" ? 1.12 : 1.38;

  return Math.round((base * distanceMultiplier) / 10_000) * 10_000;
}

export function calculateMovingBudget(
  profile: HouseholdProfile,
  toRegionSlug?: string
): MovingBudgetResult {
  const dateAssessment = assessMoveDate(profile.moveDate);
  const estimatedKm = toRegionSlug
    ? estimateRoadDistanceKm(profile.fromRegionSlug, toRegionSlug)
    : null;
  const baseMoving = getBaseMovingCost(
    profile.areaPyeong,
    profile.moveType,
    profile.distance,
    estimatedKm
  );
  const surchargedMoving =
    Math.round((baseMoving * (1 + dateAssessment.surchargeRate)) / 10_000) * 10_000;

  const moveTypeKo =
    profile.moveType === "full"
      ? "포장이사"
      : profile.moveType === "semi"
        ? "반포장이사"
        : "원룸·용달이사";
  const distKo =
    estimatedKm !== null
      ? `예상 도로 거리 약 ${estimatedKm}km`
      : profile.distance === "same_district"
        ? "동일 시·군·구 내 이동"
        : profile.distance === "same_city"
          ? "시·도 내 타 구 이동"
          : "타 시·도 장거리 이동";

  const items: BudgetLineItem[] = [
    {
      id: "moving_truck",
      label: `${moveTypeKo} 운임 (${profile.areaPyeong}평형)`,
      detail: `${distKo} / ${dateAssessment.surchargeReasonKo}`,
      minKrw: Math.round((surchargedMoving * 0.88) / 10_000) * 10_000,
      maxKrw: Math.round((surchargedMoving * 1.15) / 10_000) * 10_000,
      midKrw: surchargedMoving,
    },
  ];

  if (profile.floorLadder) {
    const ladderMid = profile.areaPyeong >= 30 ? 320_000 : 240_000;
    items.push({
      id: "ladder",
      label: "사다리차 상·하차 장비",
      detail: "출발·도착 양방향 배차 기준 (엘리베이터 이용 시 절감)",
      minKrw: ladderMid - 40_000,
      maxKrw: ladderMid + 80_000,
      midKrw: ladderMid,
    });
  }

  if (profile.moveInCleaning) {
    const perPyeong = 13_500;
    const cleanMid = Math.max(
      200_000,
      Math.round((profile.areaPyeong * perPyeong) / 10_000) * 10_000
    );
    items.push({
      id: "cleaning",
      label: `입주·거주 청소 (${profile.areaPyeong}평)`,
      detail: "평당 약 1.35만 원 공실 기본 청소 기준",
      minKrw: Math.round((cleanMid * 0.9) / 10_000) * 10_000,
      maxKrw: Math.round((cleanMid * 1.2) / 10_000) * 10_000,
      midKrw: cleanMid,
    });
  }

  if (profile.acInstallCount > 0) {
    const acMid = profile.acInstallCount * 220_000;
    items.push({
      id: "ac_install",
      label: `에어컨 이전·배관 (${profile.acInstallCount}대)`,
      detail: "탈부착·기본 배관·냉매 충전 평균",
      minKrw: Math.round((acMid * 0.82) / 10_000) * 10_000,
      maxKrw: Math.round((acMid * 1.35) / 10_000) * 10_000,
      midKrw: acMid,
    });
  }

  const settleMiscMid = profile.areaPyeong <= 15 ? 90_000 : 160_000;
  items.push({
    id: "admin_misc",
    label: "폐기물 스티커·확정일자·소모품",
    detail: "대형폐기물 배출, 종량제봉투, 도어락 건전지 등",
    minKrw: settleMiscMid - 30_000,
    maxKrw: settleMiscMid + 70_000,
    midKrw: settleMiscMid,
  });

  const totalMinKrw = items.reduce((sum, i) => sum + i.minKrw, 0);
  const totalMaxKrw = items.reduce((sum, i) => sum + i.maxKrw, 0);
  const totalMidKrw = items.reduce((sum, i) => sum + i.midKrw, 0);

  const alternativeDates: AlternativeDateOption[] = [];
  if (dateAssessment.surchargeRate > 0) {
    const offsets = [-3, -2, -1, 1, 2, 3, -4, 4, -5, 5];
    for (const off of offsets) {
      if (alternativeDates.length >= 3) break;
      const candStr = addDaysYmd(dateAssessment.date, off);
      const candAssess = assessMoveDate(candStr);
      if (candAssess.surchargeRate === 0) {
        const saving = surchargedMoving - baseMoving;
        if (saving > 0) {
          alternativeDates.push({
            date: candStr,
            weekdayKo: candAssess.weekdayKo,
            lunarLabel: candAssess.lunarLabel,
            estimatedSavingKrw: saving,
          });
        }
      }
    }
  }

  return {
    dateAssessment,
    alternativeDates,
    estimatedKm,
    items,
    totalMinKrw,
    totalMaxKrw,
    totalMidKrw,
  };
}

export function formatManwon(krw: number): string {
  const man = Math.round(krw / 10_000);
  return `${man.toLocaleString("ko-KR")}만 원`;
}

export interface MovingTimelineTask {
  id: string;
  offsetDays: number;
  dLabel: string;
  dateStr: string;
  title: string;
  description: string;
  actionLinks?: Array<{ label: string; url: string }>;
}

export function buildMovingTimeline(
  profile: HouseholdProfile,
  regionName: string,
  pickedPlacesByKey: Record<string, string>
): MovingTimelineTask[] {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(profile.moveDate)
    ? profile.moveDate
    : getDefaultMoveDate();

  const moverPick = pickedPlacesByKey["services-logistics-moving"];
  const cleanPick = pickedPlacesByKey["services-home-cleaning"];
  const ispPick = pickedPlacesByKey["services-telecom-internet"];
  const dentalPick = pickedPlacesByKey["services-health-dental"];
  const orthoPick = pickedPlacesByKey["services-health-orthopedics"];
  const pedPick = pickedPlacesByKey["services-health-pediatrics"];
  const vetPick = pickedPlacesByKey["services-pets-vets"];
  const autoPick = pickedPlacesByKey["services-auto-repair"];

  return [
    {
      id: "d-14-quote",
      offsetDays: -14,
      dLabel: "D-14",
      dateStr: addDaysYmd(safeDate, -14),
      title: `${regionName} 이삿짐·입주청소 견적 비교 및 계약`,
      description: [
        moverPick ? `이삿짐 후보: ${moverPick}` : "이삿짐 2~3곳 비교 견적",
        profile.moveInCleaning
          ? cleanPick
            ? `청소 후보: ${cleanPick}`
            : "입주청소 시간 확정"
          : null,
        "관리사무소 엘리베이터·사다리차 예약",
      ]
        .filter(Boolean)
        .join(" / "),
    },
    {
      id: "d-7-telecom",
      offsetDays: -7,
      dLabel: "D-7",
      dateStr: addDaysYmd(safeDate, -7),
      title: "인터넷 이전 예약·대형폐기물 배출·우편물 주소 이전",
      description: [
        ispPick ? `인터넷·IPTV(${ispPick}) 기사 방문 시간 선점` : "인터넷·IPTV 이전 신청",
        "불용 가구 대형폐기물 신고 및 주거이전 우편물 전송 신청",
      ]
        .filter(Boolean)
        .join(" / "),
      actionLinks: [
        { label: "우체국 주거이전 서비스", url: "https://service.epost.go.kr/front.RetrieveAddressMoveInfo.postal" },
      ],
    },
    {
      id: "d-3-finance",
      offsetDays: -3,
      dLabel: "D-3",
      dateStr: addDaysYmd(safeDate, -3),
      title: "잔금 이체 한도 상향·도시가스 철거/연결 예약",
      description:
        "모바일 OTP 및 1일·1회 이체 한도 확인, 관할 도시가스 고객센터 전출입 방문 예약",
    },
    {
      id: "d-1-pack",
      offsetDays: -1,
      dLabel: "D-1",
      dateStr: addDaysYmd(safeDate, -1),
      title: "냉장고 정리·귀중품 별도 보관·계량기 촬영 준비",
      description:
        "노트북·인감·계약서 직접 휴대 가방 분리, 전기·수도·가스 계량기 검침 준비",
      actionLinks: [
        { label: "한전ON 이사 전기요금 정산", url: "https://online.kepco.co.kr" },
      ],
    },
    {
      id: "d-0-move",
      offsetDays: 0,
      dLabel: "D-Day",
      dateStr: addDaysYmd(safeDate, 0),
      title: `${regionName} 잔금 정산·전입신고·확정일자 완료`,
      description:
        "관리비 정산 및 잔금 이체, 도어락 비밀번호 변경 후 당일 전입신고·확정일자 접수(대항력 확보)",
      actionLinks: [
        { label: "정부24 온라인 전입신고", url: "https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=13100000016" },
        { label: "인터넷등기소 확정일자", url: "https://www.iros.go.kr" },
      ],
    },
    {
      id: "d-7-anchor",
      offsetDays: 7,
      dLabel: "D+7",
      dateStr: addDaysYmd(safeDate, 7),
      title: `${regionName} 우리 집 1차 병원·정비소 위치 파악`,
      description:
        [
          dentalPick ? `치과: ${dentalPick}` : null,
          orthoPick ? `정형외과: ${orthoPick}` : null,
          profile.hasKids && pedPick ? `소아과: ${pedPick}` : null,
          profile.hasPets && vetPick ? `동물병원: ${vetPick}` : null,
          profile.hasCar && autoPick ? `정비소: ${autoPick}` : null,
        ]
          .filter(Boolean)
          .join(" / ") || "확정한 동네 단골 후보의 평일 야간·토요일 진료 시간 확인",
    },
  ];
}

export function buildKakaoShareSummary(params: {
  fromRegionName?: string | null;
  toRegionName: string;
  profile: HouseholdProfile;
  budget: MovingBudgetResult;
  picksList: Array<{ categoryLabel: string; placeName: string }>;
  shareUrl: string;
  latestWeek: string | null;
}): string {
  const { fromRegionName, toRegionName, profile, budget, picksList, shareUrl, latestWeek } =
    params;
  const routeLine = fromRegionName
    ? `${fromRegionName} → ${toRegionName}${
        budget.estimatedKm ? ` (약 ${budget.estimatedKm}km)` : ""
      }`
    : `${toRegionName} 전입`;

  const lines: string[] = [
    `[${toRegionName} 이사 정착표 요약]`,
    `• 이동: ${routeLine} / ${profile.areaPyeong}평형`,
    `• 예정일: ${budget.dateAssessment.date}(${budget.dateAssessment.weekdayKo}) ${budget.dateAssessment.lunarLabel}`,
    `• 예상 부대비용: 약 ${formatManwon(budget.totalMidKrw)} (${budget.dateAssessment.surchargeReasonKo})`,
  ];

  if (budget.alternativeDates[0]) {
    lines.push(
      `  └ 비할증 평일(${budget.alternativeDates[0].date} ${budget.alternativeDates[0].weekdayKo}) 조정 시 약 ${formatManwon(budget.alternativeDates[0].estimatedSavingKrw)} 절감`
    );
  }

  if (picksList.length > 0) {
    lines.push("", "[6개 AI 교차 언급 동네 비상연락망]");
    for (const p of picksList) {
      lines.push(`• ${p.categoryLabel}: ${p.placeName}`);
    }
  }

  lines.push(
    "",
    `상세 시트·지도 보기: ${shareUrl}`,
    `데이터 출처: GenRank.com (${latestWeek ?? "최신"} 주간 측정)`
  );

  return lines.join("\n");
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

export function buildMovingScheduleIcs(
  profile: HouseholdProfile,
  regionName: string,
  pickedPlacesByKey: Record<string, string>,
  shareUrl: string
): string {
  const tasks = buildMovingTimeline(profile, regionName, pickedPlacesByKey);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MoveDay//GenRank Neighborhood Settlement//KO",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(`${regionName} 이사 정착 일정 (이사날)`)}`,
  ];

  for (const task of tasks) {
    const ymd = task.dateStr.replace(/-/g, "");
    const nextYmd = addDaysYmd(task.dateStr, 1).replace(/-/g, "");

    lines.push(
      "BEGIN:VEVENT",
      `UID:moveday-${ymd}-${task.id}@moveday.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd}`,
      `DTEND;VALUE=DATE:${nextYmd}`,
      `SUMMARY:${escapeIcsText(`[${task.dLabel}] ${task.title}`)}`,
      `DESCRIPTION:${escapeIcsText(`${task.description}\n\n내 정착표 확인: ${shareUrl}\n데이터 출처: GenRank.com`)}`,
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
