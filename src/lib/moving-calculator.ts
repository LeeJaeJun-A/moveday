import { estimateRoadDistanceKm } from "./region-coords";
import { withRo } from "./korean";
import type { HouseholdProfile, LadderTier, MoveDistance, MoveType } from "./types";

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

// 견적 비교부터 시작할 수 있게 기본 이사일은 한 달 뒤로 잡는다.
// KST(UTC+9) 고정 날짜 산출 — 서버(UTC)·해외 브라우저·한국 브라우저 24시간 동일 결과 보장
export function getDefaultMoveDate(nowMs = Date.now()): string {
  const kstTarget = new Date(nowMs + (30 * 24 + 9) * 60 * 60 * 1000);
  const y = kstTarget.getUTCFullYear();
  const m = String(kstTarget.getUTCMonth() + 1).padStart(2, "0");
  const d = String(kstTarget.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getTodayYmd(nowMs = Date.now()): string {
  return new Date(nowMs + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function formatDateKo(ymd: string): string {
  const [y, m, d] = ymd.split("-").map((n) => Number.parseInt(n, 10));
  return `${m}월 ${d}일 (${WEEKDAY_KO[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`;
}

export function addDaysYmd(ymd: string, offsetDays: number): string {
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
    const parts = new Intl.DateTimeFormat("ko-KR-u-ca-dangi", {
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
    reasons.push("손없는날이라 25%");
  }
  if (isWeekendPeak) {
    surchargeRate += 0.12;
    reasons.push(`${weekdayKo}요일이라 12%`);
  } else if (isSunday) {
    surchargeRate += 0.08;
    reasons.push("일요일이라 8%");
  }

  return {
    date: safeStr,
    weekdayKo,
    lunarLabel,
    lunarDay,
    isSonEomNeunNal,
    isWeekendPeak,
    surchargeRate,
    surchargeReasonKo: reasons.join(", "),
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

  // 출발 동네를 안 골랐으면 구간별 대표 거리로 계산해, 골랐을 때와 같은 식을 쓴다.
  const km = estimatedKm ?? (distance === "same_district" ? 4 : distance === "same_city" ? 20 : 45);
  // 15km를 넘는 거리부터 1km마다 1만 8천 원, 최대 85만 원 (추정)
  const kmAddon = Math.min(850_000, Math.max(0, km - 15) * 18_000);
  return Math.round((base + kmAddon) / 10_000) * 10_000;
}

// 5톤 차량 기준 층별 사다리차 비용을 구간으로 묶은 추정값 (한 집, 2시간 안팎)
const LADDER_COST_KRW: Record<LadderTier, number> = {
  0: 0,
  5: 150_000,
  9: 170_000,
  14: 190_000,
  19: 240_000,
  20: 310_000,
};

export const LADDER_TIER_OPTIONS: Array<{ value: LadderTier; label: string }> = [
  { value: 0, label: "안 써요" },
  { value: 5, label: "2~5층" },
  { value: 9, label: "6~9층" },
  { value: 14, label: "10~14층" },
  { value: 19, label: "15~19층" },
  { value: 20, label: "20층 이상" },
];

function ladderLabel(tier: LadderTier): string {
  return LADDER_TIER_OPTIONS.find((o) => o.value === tier)?.label ?? "";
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
      ? `약 ${estimatedKm}km`
      : profile.distance === "same_district"
        ? "같은 구 안에서"
        : profile.distance === "same_city"
          ? "같은 시·도 안에서"
          : "다른 지역으로";

  const items: BudgetLineItem[] = [
    {
      id: "moving_truck",
      label: `${moveTypeKo} ${profile.areaPyeong}평`,
      detail:
        surchargedMoving > baseMoving
          ? `${distKo} · ${dateAssessment.surchargeReasonKo} 추가`
          : distKo,
      minKrw: Math.round((surchargedMoving * 0.88) / 10_000) * 10_000,
      maxKrw: Math.round((surchargedMoving * 1.15) / 10_000) * 10_000,
      midKrw: surchargedMoving,
    },
  ];

  const ladderUses = [
    { where: "나가는 집", tier: profile.ladderFrom },
    { where: "들어가는 집", tier: profile.ladderTo },
  ].filter((u) => u.tier !== 0);
  if (ladderUses.length > 0) {
    const sizeAddon = profile.areaPyeong >= 30 ? 30_000 : 0;
    const ladderMid = ladderUses.reduce((sum, u) => sum + LADDER_COST_KRW[u.tier] + sizeAddon, 0);
    items.push({
      id: "ladder",
      label: "사다리차",
      detail: ladderUses.map((u) => `${u.where} ${ladderLabel(u.tier)}`).join(", "),
      minKrw: ladderMid - 20_000 * ladderUses.length,
      maxKrw: ladderMid + 50_000 * ladderUses.length,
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
      label: "입주청소",
      detail: "빈집 기준, 평당 1만 3천5백 원쯤",
      minKrw: Math.round((cleanMid * 0.9) / 10_000) * 10_000,
      maxKrw: Math.round((cleanMid * 1.2) / 10_000) * 10_000,
      midKrw: cleanMid,
    });
  }

  if (profile.acInstallCount > 0) {
    const acMid = profile.acInstallCount * 220_000;
    items.push({
      id: "ac_install",
      label: `에어컨 옮기기 ${profile.acInstallCount}대`,
      detail: "떼고 다시 다는 비용. 배관이 길면 더 들어요",
      minKrw: Math.round((acMid * 0.82) / 10_000) * 10_000,
      maxKrw: Math.round((acMid * 1.35) / 10_000) * 10_000,
      midKrw: acMid,
    });
  }

  const settleMiscMid = profile.areaPyeong <= 15 ? 90_000 : 160_000;
  items.push({
    id: "admin_misc",
    label: "버리고 새로 사는 것들",
    detail: "대형폐기물 스티커, 종량제봉투, 소모품",
    minKrw: settleMiscMid - 30_000,
    maxKrw: settleMiscMid + 70_000,
    midKrw: settleMiscMid,
  });

  const totalMinKrw = items.reduce((sum, i) => sum + i.minKrw, 0);
  const totalMaxKrw = items.reduce((sum, i) => sum + i.maxKrw, 0);
  const totalMidKrw = items.reduce((sum, i) => sum + i.midKrw, 0);

  const alternativeDates: AlternativeDateOption[] = [];
  if (dateAssessment.surchargeRate > 0) {
    const offsets = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5];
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

export interface CalendarDayCost {
  date: string;
  day: number;
  weekdayIdx: number;
  totalMidKrw: number;
  isSonEomNeunNal: boolean;
  surchargeRate: number;
}

// 기준일이 있는 주의 한 주 전부터 두 주 뒤까지, 일요일부터 4주치 날짜별 총비용
export function buildCostCalendar(
  profile: HouseholdProfile,
  toRegionSlug: string,
  anchorDate: string
): CalendarDayCost[] {
  const anchor = assessMoveDate(anchorDate).date;
  const start = addDaysYmd(anchor, -new Date(`${anchor}T00:00:00Z`).getUTCDay() - 7);
  return Array.from({ length: 28 }, (_, i) => {
    const date = addDaysYmd(start, i);
    const result = calculateMovingBudget({ ...profile, moveDate: date }, toRegionSlug);
    return {
      date,
      day: Number.parseInt(date.slice(8), 10),
      weekdayIdx: i % 7,
      totalMidKrw: result.totalMidKrw,
      isSonEomNeunNal: result.dateAssessment.isSonEomNeunNal,
      surchargeRate: result.dateAssessment.surchargeRate,
    };
  });
}

export function formatManwon(krw: number): string {
  const man = Math.round(krw / 10_000);
  return `${man.toLocaleString("ko-KR")}만 원`;
}

export interface MovingTimelineTask {
  id: string;
  offsetDays: number | null; // null = 날짜가 정해지지 않은 일 (계약 직후)
  whenLabel: string;
  dateStr: string | null;
  title: string;
  description: string;
  actionLinks?: Array<{ label: string; url: string }>;
}

export function buildMovingTimeline(
  profile: HouseholdProfile,
  pickedPlacesByKey: Record<string, string>
): MovingTimelineTask[] {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(profile.moveDate)
    ? profile.moveDate
    : getDefaultMoveDate();

  const moverPick = pickedPlacesByKey["services-logistics-moving"];
  const cleanPick = pickedPlacesByKey["services-home-cleaning"];
  const ispPick = pickedPlacesByKey["services-telecom-internet"];
  const firstVisits = [
    pickedPlacesByKey["services-health-dental"],
    pickedPlacesByKey["services-health-orthopedics"],
    pickedPlacesByKey["services-health-ent"],
    profile.hasKids ? pickedPlacesByKey["services-health-pediatrics"] : undefined,
    profile.hasPets ? pickedPlacesByKey["services-pets-vets"] : undefined,
    profile.hasCar ? pickedPlacesByKey["services-auto-repair"] : undefined,
  ].filter((n): n is string => Boolean(n));

  const usesLadder = profile.ladderFrom !== 0 || profile.ladderTo !== 0;

  const tasks: Array<Omit<MovingTimelineTask, "dateStr">> = [
    {
      id: "contract-report",
      offsetDays: null,
      whenLabel: "계약 직후",
      title: "전·월세라면 임대차 신고하고 확정일자 받기",
      description:
        "보증금 6천만 원 또는 월세 30만 원이 넘으면 계약하고 30일 안에 신고해야 해요. 신고하면 확정일자도 같이 나와서 이사 날까지 기다릴 필요가 없어요.",
      actionLinks: [{ label: "임대차 신고하기", url: "https://rtms.molit.go.kr" }],
    },
    {
      id: "d-30-quote",
      offsetDays: -30,
      whenLabel: "한 달 전",
      title: moverPick ? `이삿짐센터 견적 받기 (${moverPick})` : "이삿짐센터 두세 곳 견적 받기",
      description: `${moverPick ? `${moverPick}부터 물어보세요. ` : ""}방문 견적을 받고, 사다리차와 추가 인건비가 포함인지 계약서에 적어달라고 하세요.`,
    },
    {
      id: "d-21-book",
      offsetDays: -21,
      whenLabel: "3주 전",
      title: profile.moveInCleaning
        ? `이삿짐 계약, 입주청소 예약${cleanPick ? ` (${cleanPick})` : ""}`
        : "이삿짐센터 계약",
      description: `${profile.moveInCleaning && cleanPick ? `입주청소는 ${cleanPick}에 물어보세요. ` : ""}양쪽 관리실에 엘리베이터 사용료${usesLadder ? "와 사다리차 댈 자리" : ""}도 미리 확인하세요.`,
    },
    {
      id: "d-7-telecom",
      offsetDays: -7,
      whenLabel: "1주 전",
      title: `인터넷 이전${ispPick ? `(${ispPick})` : ""}, 안 쓰는 가구 버리기, 우편물 주소 변경`,
      description: `${ispPick ? `인터넷은 ${ispPick}에 설치 날짜를 잡으세요. ` : "쓰던 인터넷은 이전 설치 날짜를 잡으세요. "}큰 가구는 구청에 대형폐기물로 신청하면 돼요.`,
      actionLinks: [
        {
          label: "우편물 주소 옮기기",
          url: "https://service.epost.go.kr/front.RetrieveAddressMoveInfo.postal",
        },
      ],
    },
    {
      id: "d-3-finance",
      offsetDays: -3,
      whenLabel: "3일 전",
      title: "이체 한도 올리기, 도시가스 예약",
      description:
        "잔금을 한 번에 보낼 수 있는지 은행 앱에서 확인하세요. 도시가스는 나가는 집과 들어가는 집 둘 다 예약해야 해요.",
    },
    {
      id: "d-1-pack",
      offsetDays: -1,
      whenLabel: "하루 전",
      title: "냉장고 비우고 귀중품 따로 챙기기",
      description: "계약서, 신분증, 노트북, 귀금속은 이삿짐에 넣지 말고 직접 들고 가세요.",
    },
    {
      id: "d-0-leave",
      offsetDays: 0,
      whenLabel: "이사 날",
      title: "나가는 집 정산하기",
      description:
        "전기·수도·가스 계량기를 사진으로 남기고 관리비를 정산하세요. 아파트에 세 들어 살았다면 그동안 낸 장기수선충당금을 집주인에게 돌려받으세요.",
      actionLinks: [{ label: "전기요금 정산", url: "https://online.kepco.co.kr" }],
    },
    {
      id: "d-0-enter",
      offsetDays: 0,
      whenLabel: "이사 날",
      title: "등기부등본 다시 보고 잔금 보내기, 전입신고",
      description:
        "잔금을 보내기 직전에 등기부등본을 한 번 더 떼어보세요. 전·월세 보증금은 이사와 전입신고를 마친 다음 날부터 보호되니 전입신고는 그날 바로 하세요.",
      actionLinks: [
        { label: "등기부등본 떼기", url: "https://www.iros.go.kr" },
        {
          label: "전입신고",
          url: "https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=13100000016",
        },
      ],
    },
    {
      id: "d-7-anchor",
      offsetDays: 7,
      whenLabel: "1주 뒤",
      title:
        firstVisits.length > 0
          ? `담아둔 곳 영업·진료시간 확인 (${firstVisits.slice(0, 2).join(", ")}${firstVisits.length > 2 ? " 외" : ""})`
          : "담아둔 병원·가게 진료시간 확인하기",
      description:
        firstVisits.length > 0
          ? `${firstVisits.join(", ")}에 전화해 야간·주말에도 여는지 물어보세요.`
          : "자주 갈 병원을 한 곳씩 정하고, 야간·주말에도 여는지 물어보세요.",
    },
  ];

  return tasks.map((t) => ({
    ...t,
    dateStr: t.offsetDays === null ? null : addDaysYmd(safeDate, t.offsetDays),
  }));
}

export interface SharePick {
  categoryLabel: string;
  placeName: string;
  phone?: string;
  memo?: string;
}

export function buildKakaoShareSummary(params: {
  fromRegionName?: string | null;
  toRegionName: string;
  profile: HouseholdProfile;
  budget: MovingBudgetResult;
  picksList: SharePick[];
  shareUrl: string;
  latestWeek: string | null;
}): string {
  const { fromRegionName, toRegionName, profile, budget, picksList, shareUrl, latestWeek } =
    params;
  const date = budget.dateAssessment;

  const lines: string[] = [
    `${fromRegionName ? `${fromRegionName}에서 ` : ""}${withRo(toRegionName)} 이사`,
    `${formatDateKo(date.date)}${date.isSonEomNeunNal ? " 손없는날" : ""}, ${profile.areaPyeong}평`,
    `이사 비용 약 ${formatManwon(budget.totalMidKrw)} (추정)`,
  ];

  const alt = budget.alternativeDates[0];
  if (alt) {
    lines.push(
      `${formatDateKo(alt.date)}로 옮기면 약 ${formatManwon(alt.estimatedSavingKrw)} 아낄 수 있어요`
    );
  }

  if (picksList.length > 0) {
    lines.push("", "담아둔 곳");
    for (const p of picksList) {
      lines.push(
        `${p.categoryLabel}: ${[p.placeName, p.phone, p.memo].filter(Boolean).join(" / ")}`
      );
    }
  }

  lines.push("", shareUrl, `업체 정보 출처: GenRank.com (${latestWeek ?? "최신"} 기준)`);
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
  const tasks = buildMovingTimeline(profile, pickedPlacesByKey);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MoveDay//GenRank Neighborhood Settlement//KO",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(`${regionName} 이사 일정`)}`,
  ];

  for (const task of tasks) {
    if (!task.dateStr) continue;
    const ymd = task.dateStr.replace(/-/g, "");
    const nextYmd = addDaysYmd(task.dateStr, 1).replace(/-/g, "");

    lines.push(
      "BEGIN:VEVENT",
      `UID:moveday-${ymd}-${task.id}@moveday.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd}`,
      `DTEND;VALUE=DATE:${nextYmd}`,
      `SUMMARY:${escapeIcsText(task.title)}`,
      `DESCRIPTION:${escapeIcsText(`${task.description}\n\n${shareUrl}\n업체 정보 출처: GenRank.com`)}`,
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
