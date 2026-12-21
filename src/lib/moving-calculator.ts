import type { HouseholdProfile, MoveDistance, MoveType } from "./types";

export interface LunarDayAssessment {
  date: string;
  weekdayKo: string;
  lunarLabel: string;
  lunarDay: number | null;
  isSonEomNeunNal: boolean; // 음력 끝자리 9 또는 0 (9, 10, 19, 20, 29, 30)
  isWeekendPeak: boolean; // 금요일 또는 토요일 (이사 수요 최고점)
  surchargeRate: number; // 0 ~ 0.38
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
  items: BudgetLineItem[];
  totalMinKrw: number;
  totalMaxKrw: number;
  totalMidKrw: number;
}

const WEEKDAY_KO = ["일", "월", "화", "수", "목", "금", "토"];

export function getDefaultMoveDate(now = new Date()): string {
  const target = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, "0");
  const d = String(target.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function assessMoveDate(dateStr: string): LunarDayAssessment {
  const safeStr = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : getDefaultMoveDate();
  const dt = new Date(`${safeStr}T12:00:00+09:00`);
  const validDt = Number.isNaN(dt.getTime()) ? new Date() : dt;
  const weekdayIdx = validDt.getDay();
  const weekdayKo = WEEKDAY_KO[weekdayIdx] ?? "평";

  let lunarLabel = "음력 정보 확인 불가";
  let lunarDay: number | null = null;
  try {
    const fmt = new Intl.DateTimeFormat("ko-KR-u-ca-chinese", {
      month: "short",
      day: "numeric",
    });
    lunarLabel = `음력 ${fmt.format(validDt)}`;
    const dayMatch = lunarLabel.match(/(\d+)\s*일/);
    if (dayMatch) {
      lunarDay = Number.parseInt(dayMatch[1], 10);
    }
  } catch {
    lunarDay = null;
  }

  const isSonEomNeunNal =
    lunarDay !== null && (lunarDay % 10 === 9 || lunarDay % 10 === 0);
  const isWeekendPeak = weekdayIdx === 5 || weekdayIdx === 6; // 금, 토
  const isSunday = weekdayIdx === 0;

  let surchargeRate = 0;
  const reasons: string[] = [];

  if (isSonEomNeunNal) {
    surchargeRate += 0.25;
    reasons.push("손없는 날(음력 9·0일) 성수기 할증 +25%");
  }
  if (isWeekendPeak) {
    surchargeRate += 0.12;
    reasons.push(`${weekdayKo}요일 주말 집중 할증 +12%`);
  } else if (isSunday) {
    surchargeRate += 0.08;
    reasons.push("일요일 작업 할증 +8%");
  }

  if (reasons.length === 0) {
    reasons.push("평일 비할증 구간 (표준 단가)");
  }

  return {
    date: safeStr,
    weekdayKo,
    lunarLabel,
    lunarDay,
    isSonEomNeunNal,
    isWeekendPeak,
    surchargeRate,
    surchargeReasonKo: reasons.join(" / "),
  };
}

function getBaseMovingCost(areaPyeong: number, moveType: MoveType, distance: MoveDistance): number {
  // 2026-2027 국내 이사 표준 인력·트럭 톤수 기준 중윗값 (원)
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

  const distanceMultiplier =
    distance === "same_district" ? 1.0 : distance === "same_city" ? 1.12 : 1.38;

  return Math.round((base * distanceMultiplier) / 10_000) * 10_000;
}

export function calculateMovingBudget(profile: HouseholdProfile): MovingBudgetResult {
  const dateAssessment = assessMoveDate(profile.moveDate);
  const baseMoving = getBaseMovingCost(profile.areaPyeong, profile.moveType, profile.distance);
  const surchargedMoving =
    Math.round((baseMoving * (1 + dateAssessment.surchargeRate)) / 10_000) * 10_000;

  const moveTypeKo =
    profile.moveType === "full"
      ? "포장이사"
      : profile.moveType === "semi"
        ? "반포장이사"
        : "원룸·용달이사";
  const distKo =
    profile.distance === "same_district"
      ? "동일 시·군·구 내 이동"
      : profile.distance === "same_city"
        ? "시·도 내 타 구 이동"
        : "타 시·도 장거리 이동";

  const items: BudgetLineItem[] = [
    {
      id: "moving_truck",
      label: `${moveTypeKo} 기본 운임 (${profile.areaPyeong}평형 기준)`,
      detail: `${distKo}, ${dateAssessment.surchargeReasonKo}`,
      minKrw: Math.round((surchargedMoving * 0.88) / 10_000) * 10_000,
      maxKrw: Math.round((surchargedMoving * 1.15) / 10_000) * 10_000,
      midKrw: surchargedMoving,
    },
  ];

  if (profile.floorLadder) {
    const ladderMid = profile.areaPyeong >= 30 ? 320_000 : 240_000;
    items.push({
      id: "ladder",
      label: "사다리차 상·하차 장비비",
      detail: "출발지·도착지 양방향 사다리차 배차 기준 (엘리베이터 작업 시 절감 가능)",
      minKrw: ladderMid - 40_000,
      maxKrw: ladderMid + 80_000,
      midKrw: ladderMid,
    });
  }

  if (profile.moveInCleaning) {
    const perPyeong = 13_500;
    const cleanMid = Math.max(200_000, Math.round((profile.areaPyeong * perPyeong) / 10_000) * 10_000);
    items.push({
      id: "cleaning",
      label: `입주·거주 청소 (${profile.areaPyeong}평 × 약 1.35만 원)`,
      detail: "주방 후드·욕실·창틀 기본 공실 청소 기준 (줄눈·새집증후군 별도)",
      minKrw: Math.round((cleanMid * 0.9) / 10_000) * 10_000,
      maxKrw: Math.round((cleanMid * 1.2) / 10_000) * 10_000,
      midKrw: cleanMid,
    });
  }

  if (profile.acInstallCount > 0) {
    const acMid = profile.acInstallCount * 220_000;
    items.push({
      id: "ac_install",
      label: `에어컨 이전 설치 및 배관·가스 충전 (${profile.acInstallCount}대)`,
      detail: "벽걸이·스탠드 기본 탈부착 및 배관 연장 평균치 (매립배관·앵글 추가 시 상승)",
      minKrw: Math.round((acMid * 0.82) / 10_000) * 10_000,
      maxKrw: Math.round((acMid * 1.35) / 10_000) * 10_000,
      midKrw: acMid,
    });
  }

  const settleMiscMid = profile.areaPyeong <= 15 ? 90_000 : 160_000;
  items.push({
    id: "admin_misc",
    label: "전입·폐기물 스티커·도어락·소모품 예비비",
    detail: "대형폐기물 배출 신고, 종량제봉투, 확정일자 수수료, 건전지·멀티탭 등",
    minKrw: settleMiscMid - 30_000,
    maxKrw: settleMiscMid + 70_000,
    midKrw: settleMiscMid,
  });

  const totalMinKrw = items.reduce((sum, i) => sum + i.minKrw, 0);
  const totalMaxKrw = items.reduce((sum, i) => sum + i.maxKrw, 0);
  const totalMidKrw = items.reduce((sum, i) => sum + i.midKrw, 0);

  // 손없는날 또는 주말 할증이 걸린 경우 ±7일 내 가장 저렴한 평일 비할증 대안 날짜 최대 3개 제안
  const alternativeDates: AlternativeDateOption[] = [];
  if (dateAssessment.surchargeRate > 0) {
    const baseDt = new Date(`${dateAssessment.date}T12:00:00+09:00`);
    const offsets = [-3, -2, -1, 1, 2, 3, -4, 4, -5, 5];
    for (const off of offsets) {
      if (alternativeDates.length >= 3) break;
      const cand = new Date(baseDt.getTime() + off * 24 * 60 * 60 * 1000);
      const y = cand.getFullYear();
      const m = String(cand.getMonth() + 1).padStart(2, "0");
      const d = String(cand.getDate()).padStart(2, "0");
      const candStr = `${y}-${m}-${d}`;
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
    items,
    totalMinKrw,
    totalMaxKrw,
    totalMidKrw,
  };
}

export function formatManwon(krw: number): string {
  const man = Math.round(krw / 10_000);
  if (man >= 100) {
    return `${man.toLocaleString("ko-KR")}만 원`;
  }
  return `${man}만 원`;
}

export interface MovingTimelineTask {
  offsetDays: number;
  dLabel: string;
  dateStr: string;
  title: string;
  description: string;
}

export function buildMovingTimeline(
  profile: HouseholdProfile,
  regionName: string,
  pickedPlacesByKey: Record<string, string>
): MovingTimelineTask[] {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(profile.moveDate)
    ? profile.moveDate
    : getDefaultMoveDate();
  const base = new Date(`${safeDate}T09:00:00+09:00`);

  const dateAt = (offset: number) => {
    const dt = new Date(base.getTime() + offset * 24 * 60 * 60 * 1000);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  const moverPick = pickedPlacesByKey["services-logistics-moving"];
  const cleanPick = pickedPlacesByKey["services-home-cleaning"];
  const ispPick = pickedPlacesByKey["services-telecom-internet"];
  const dentalPick = pickedPlacesByKey["services-health-dental"];
  const orthoPick = pickedPlacesByKey["services-health-orthopedics"];
  const pedPick = pickedPlacesByKey["services-health-pediatrics"];
  const vetPick = pickedPlacesByKey["services-pets-vets"];
  const autoPick = pickedPlacesByKey["services-auto-repair"];

  const tasks: MovingTimelineTask[] = [
    {
      offsetDays: -14,
      dLabel: "D-14",
      dateStr: dateAt(-14),
      title: `${regionName} 이삿짐·입주청소 견적 비교 및 계약`,
      description: [
        moverPick ? `검토 이삿짐 후보: ${moverPick}` : "이삿짐센터 최소 2~3곳 방문/비대면 견적 비교",
        profile.moveInCleaning
          ? cleanPick
            ? `검토 청소업체 후보: ${cleanPick}`
            : "입주청소 작업 시간대(오전/오후) 확정"
          : null,
        "사다리차 진입 가능 여부 및 엘리베이터 사용 예약(관리사무소)",
      ]
        .filter(Boolean)
        .join(" / "),
    },
    {
      offsetDays: -7,
      dLabel: "D-7",
      dateStr: dateAt(-7),
      title: "인터넷 이전 예약·대형폐기물 신고·우편물 주소 이전",
      description: [
        ispPick ? `인터넷·IPTV 후보(${ispPick}) 설치 기사 방문 시간 확정` : "인터넷·IPTV 이전 설치 예약",
        "버릴 가구·가전 지자체 대형폐기물 스티커 발부 또는 당근 나눔 정리",
        profile.hasKids ? "어린이집·학교 전학 서류 및 예방접종 기록 확인" : null,
      ]
        .filter(Boolean)
        .join(" / "),
    },
    {
      offsetDays: -1,
      dLabel: "D-1",
      dateStr: dateAt(-1),
      title: "냉장고 정리·귀중품 별도 보관·잔금 이체 한도 점검",
      description:
        "은행 모바일 OTP 및 1일·1회 이체 한도 상향 확인, 기존 집 도시가스·전기·수도 계량기 촬영 준비",
    },
    {
      offsetDays: 0,
      dLabel: "D-Day",
      dateStr: dateAt(0),
      title: `${regionName} 이사 당일 — 잔금·전입신고·확정일자`,
      description:
        "공과금·관리비 정산, 잔금 지급 후 열쇠·도어락 비밀번호 변경, 정부24 또는 관할 주민센터 전입신고 및 확정일자 완료",
    },
    {
      offsetDays: 7,
      dLabel: "D+7",
      dateStr: dateAt(7),
      title: `${regionName} 우리 집 1차 병원·생활 비상연락망 위치 확인`,
      description: [
        dentalPick ? `치과: ${dentalPick}` : null,
        orthoPick ? `정형외과: ${orthoPick}` : null,
        profile.hasKids && pedPick ? `소아청소년과: ${pedPick}` : null,
        profile.hasPets && vetPick ? `동물병원: ${vetPick}` : null,
        profile.hasCar && autoPick ? `자동차 정비소: ${autoPick}` : null,
      ]
        .filter(Boolean)
        .join(" / ") || "선택한 동네 병원·정비소 진료 시간 및 주차 여부 미리 확인",
    },
  ];

  return tasks;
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
    const nextDt = new Date(`${task.dateStr}T12:00:00+09:00`);
    nextDt.setDate(nextDt.getDate() + 1);
    const nextYmd = `${nextDt.getFullYear()}${String(nextDt.getMonth() + 1).padStart(2, "0")}${String(nextDt.getDate()).padStart(2, "0")}`;

    lines.push(
      "BEGIN:VEVENT",
      `UID:moveday-${ymd}-${task.offsetDays}@moveday.local`,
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
