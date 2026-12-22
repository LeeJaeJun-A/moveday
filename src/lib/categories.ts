import type { EssentialCategorySpec, HouseholdProfile, SettlementStage } from "./types";

export const STAGE_LABELS: Record<
  SettlementStage,
  { title: string; tab: string; description: string }
> = {
  move_prep: {
    title: "이사 준비",
    tab: "이사 준비",
    description: "늦게 알아볼수록 고를 곳이 줄고 비싸져요.",
  },
  health_anchor: {
    title: "미리 알아둘 동네 병원",
    tab: "병원",
    description: "아플 때 급하게 찾지 않게 한 곳씩 정해두세요.",
  },
  daily_anchor: {
    title: "자주 가게 될 곳",
    tab: "생활",
    description: "짐 정리가 끝나면 하나씩 가보세요.",
  },
};

// 실제 시공·방문은 다른 업체가 하는 중개 플랫폼
const BROKER_PLATFORM_NAMES = new Set(["미소", "미소.kr", "숨고", "짐싸", "대리주부"]);

export function isBrokerPlatform(name: string): boolean {
  return BROKER_PLATFORM_NAMES.has(name.trim());
}

// AI 답변에서 업체로 잘못 뽑힌 예약·지도 서비스 이름
const NON_BUSINESS_NAMES = new Set([
  "네이버",
  "네이버예약",
  "네이버지도",
  "네이버플레이스",
  "카카오",
  "카카오맵",
  "카카오톡",
  "카카오톡예약",
  "카카오헤어샵",
  "구글",
  "구글맵",
  "구글지도",
  "당근",
  "당근마켓",
  "똑닥",
  "굿닥",
  "모두닥",
  "강남언니",
  "인스타그램",
  "유튜브",
]);

export function isNonBusinessName(name: string): boolean {
  return NON_BUSINESS_NAMES.has(name.replace(/\s+/g, ""));
}

export const PRODUCT_PARENT_COMPANY: Record<string, string> = {
  "KT 지니 TV": "KT",
  "U+tv": "LG유플러스",
  "B tv": "SK브로드밴드",
};

export const ESSENTIAL_CATEGORIES: EssentialCategorySpec[] = [
  // 1. 이사 계약 & 입주 준비
  {
    key: "services-logistics-moving",
    labelKo: "이삿짐센터",
    shortRoleKo: "두세 곳 견적을 받아 비교하세요",
    checkTimingKo: "이사 3~4주 전",
    stage: "move_prep",
    condition: "always",
    defaultIncluded: true,
  },
  {
    key: "services-home-cleaning",
    labelKo: "입주청소",
    shortRoleKo: "짐이 들어오기 전날까지 끝내는 게 좋아요",
    checkTimingKo: "이사 3주 전",
    stage: "move_prep",
    condition: "always",
    defaultIncluded: true,
  },
  {
    key: "services-telecom-internet",
    labelKo: "인터넷·IPTV",
    shortRoleKo: "쓰던 인터넷이 있으면 이전 설치부터 알아보세요",
    checkTimingKo: "이사 1주 전",
    stage: "move_prep",
    condition: "always",
    defaultIncluded: true,
    preferNational: true,
  },
  {
    key: "services-realestate-agents",
    labelKo: "부동산 중개업소",
    shortRoleKo: "집 상태와 동네 시세를 물어보세요",
    checkTimingKo: "계약 ~ 잔금일",
    stage: "move_prep",
    condition: "always",
    defaultIncluded: false,
  },
  {
    key: "services-legal-scriveners",
    labelKo: "법무사",
    shortRoleKo: "집을 사거나 전세권을 설정할 때 필요해요",
    checkTimingKo: "잔금 1주 전",
    stage: "move_prep",
    condition: "always",
    defaultIncluded: false,
  },
  {
    key: "services-home-remodeling",
    labelKo: "인테리어·부분 시공",
    shortRoleKo: "도배·장판·조명은 짐 들어오기 전에 하세요",
    checkTimingKo: "이사 3~4주 전",
    stage: "move_prep",
    condition: "always",
    defaultIncluded: false,
  },

  // 2. 새 동네 1차 병원
  {
    key: "services-health-dental",
    labelKo: "치과",
    shortRoleKo: "검진이나 스케일링 받으면서 정해두면 편해요",
    checkTimingKo: "이사 첫 달",
    stage: "health_anchor",
    condition: "always",
    defaultIncluded: true,
  },
  {
    key: "services-health-orthopedics",
    labelKo: "정형외과",
    shortRoleKo: "이사하고 허리나 손목이 아플 때 찾게 돼요",
    checkTimingKo: "이사 직후",
    stage: "health_anchor",
    condition: "always",
    defaultIncluded: true,
  },
  {
    key: "services-health-ent",
    labelKo: "이비인후과",
    shortRoleKo: "감기나 비염으로 가장 자주 가는 곳이에요",
    checkTimingKo: "이사 직후",
    stage: "health_anchor",
    condition: "always",
    defaultIncluded: true,
  },
  {
    key: "services-health-pediatrics",
    labelKo: "소아청소년과",
    shortRoleKo: "밤이나 주말에 여는지 꼭 확인하세요",
    checkTimingKo: "이사 전",
    stage: "health_anchor",
    condition: "hasKids",
    defaultIncluded: true,
  },
  {
    key: "services-health-dermatology",
    labelKo: "피부과",
    shortRoleKo: "피부 트러블이나 알레르기가 있을 때",
    checkTimingKo: "필요할 때",
    stage: "health_anchor",
    condition: "always",
    defaultIncluded: false,
  },
  {
    key: "services-health-oriental",
    labelKo: "한의원",
    shortRoleKo: "침이나 추나 치료를 받을 때",
    checkTimingKo: "필요할 때",
    stage: "health_anchor",
    condition: "always",
    defaultIncluded: false,
  },
  {
    key: "services-health-ophthalmology",
    labelKo: "안과",
    shortRoleKo: "안구건조나 결막염, 시력 검사",
    checkTimingKo: "필요할 때",
    stage: "health_anchor",
    condition: "always",
    defaultIncluded: false,
  },
  {
    key: "services-health-checkup",
    labelKo: "건강검진센터",
    shortRoleKo: "연말에는 예약이 몰려요",
    checkTimingKo: "올해 안에",
    stage: "health_anchor",
    condition: "always",
    defaultIncluded: false,
  },

  // 3. 가구 맞춤 일상 인프라
  {
    key: "services-pets-vets",
    labelKo: "동물병원",
    shortRoleKo: "밤에도 진료하는지 미리 물어보세요",
    checkTimingKo: "이사 직후",
    stage: "daily_anchor",
    condition: "hasPets",
    defaultIncluded: true,
  },
  {
    key: "services-pets-grooming",
    labelKo: "반려동물 미용",
    shortRoleKo: "미용과 목욕을 맡길 곳",
    checkTimingKo: "이사 첫 달",
    stage: "daily_anchor",
    condition: "hasPets",
    defaultIncluded: false,
  },
  {
    key: "services-auto-repair",
    labelKo: "자동차 정비소",
    shortRoleKo: "엔진오일 갈 때 들러볼 곳",
    checkTimingKo: "이사 첫 달",
    stage: "daily_anchor",
    condition: "hasCar",
    defaultIncluded: true,
  },
  {
    key: "services-auto-tires",
    labelKo: "타이어 전문점",
    shortRoleKo: "타이어를 갈거나 공기압을 볼 때",
    checkTimingKo: "계절 바뀔 때",
    stage: "daily_anchor",
    condition: "hasCar",
    defaultIncluded: false,
  },
  {
    key: "services-care-childcare",
    labelKo: "어린이집·아이돌봄",
    shortRoleKo: "대기가 길 수 있으니 이사 전에 신청하세요",
    checkTimingKo: "이사 전",
    stage: "daily_anchor",
    condition: "hasKids",
    defaultIncluded: false,
  },
  {
    key: "services-education-english",
    labelKo: "영어학원",
    shortRoleKo: "레벨테스트와 상담부터 받아보세요",
    checkTimingKo: "이사 전후",
    stage: "daily_anchor",
    condition: "hasKids",
    defaultIncluded: false,
  },
  {
    key: "services-beauty-hair",
    labelKo: "미용실",
    shortRoleKo: "처음엔 커트만 맡겨보는 것도 방법이에요",
    checkTimingKo: "이사 첫 달",
    stage: "daily_anchor",
    condition: "always",
    defaultIncluded: true,
  },
  {
    key: "services-fitness-gyms",
    labelKo: "헬스장",
    shortRoleKo: "하루 이용권으로 먼저 가보세요",
    checkTimingKo: "이사 첫 달",
    stage: "daily_anchor",
    condition: "always",
    defaultIncluded: true,
  },
  {
    key: "places-cafes",
    labelKo: "동네 카페·베이커리",
    shortRoleKo: "주말에 걸어서 가볼 만한 곳",
    checkTimingKo: "이사 첫 주말",
    stage: "daily_anchor",
    condition: "always",
    defaultIncluded: false,
  },
];

export function selectCategoriesForProfile(profile: HouseholdProfile): EssentialCategorySpec[] {
  const selected: EssentialCategorySpec[] = [];

  for (const cat of ESSENTIAL_CATEGORIES) {
    if (!cat.defaultIncluded) continue;
    if (cat.key === "services-home-cleaning" && !profile.moveInCleaning) continue;
    if (cat.condition === "hasKids" && !profile.hasKids) continue;
    if (cat.condition === "hasPets" && !profile.hasPets) continue;
    if (cat.condition === "hasCar" && !profile.hasCar) continue;
    selected.push(cat);
  }

  return selected;
}

export function getCategorySpecByKey(key: string): EssentialCategorySpec | undefined {
  return ESSENTIAL_CATEGORIES.find((c) => c.key === key);
}

export const MODEL_SHORT_INFO: Record<
  string,
  { shortLabel: string; koName: string; group: "search" | "chat"; order: number }
> = {
  "serpapi/naver-ai-overview": {
    shortLabel: "네이버 브리핑",
    koName: "네이버 AI 브리핑",
    group: "search",
    order: 1,
  },
  "serpapi/naver-ai-mode": {
    shortLabel: "네이버 AI탭",
    koName: "네이버 AI탭",
    group: "search",
    order: 2,
  },
  "serpapi/google-ai-overview": {
    shortLabel: "구글 AI개요",
    koName: "구글 AI 개요",
    group: "search",
    order: 3,
  },
  "serpapi/google-ai-mode": {
    shortLabel: "구글 AI모드",
    koName: "구글 AI 모드",
    group: "search",
    order: 4,
  },
  "serpapi/bing-copilot": {
    shortLabel: "Copilot",
    koName: "Microsoft Copilot",
    group: "search",
    order: 5,
  },
  "openai/gpt-6-luna": {
    shortLabel: "ChatGPT",
    koName: "ChatGPT (GPT-6)",
    group: "chat",
    order: 6,
  },
  "openai/gpt-5.6-luna": {
    shortLabel: "ChatGPT",
    koName: "ChatGPT (GPT-5.6)",
    group: "chat",
    order: 7,
  },
  "anthropic/claude-haiku-5.5": {
    shortLabel: "Claude",
    koName: "Claude 5.5",
    group: "chat",
    order: 8,
  },
  "anthropic/claude-sonnet-5": {
    shortLabel: "Claude",
    koName: "Claude Sonnet 5",
    group: "chat",
    order: 9,
  },
  "google/gemini-3.5-flash-lite": {
    shortLabel: "Gemini",
    koName: "Gemini 3.5",
    group: "chat",
    order: 10,
  },
  "google/gemini-3.7-flash": {
    shortLabel: "Gemini",
    koName: "Gemini 3.7",
    group: "chat",
    order: 11,
  },
};

export function formatModelShortLabel(modelId: string): string {
  const exact = MODEL_SHORT_INFO[modelId]?.shortLabel;
  if (exact) return exact;
  const lower = modelId.toLowerCase();
  if (lower.includes("naver-ai-mode")) return "네이버 AI탭";
  if (lower.includes("naver")) return "네이버 브리핑";
  if (lower.includes("google-ai-mode")) return "구글 AI모드";
  if (lower.includes("google-ai")) return "구글 AI개요";
  if (lower.includes("copilot") || lower.includes("bing")) return "Copilot";
  if (lower.includes("gpt") || lower.includes("openai")) return "ChatGPT";
  if (lower.includes("claude")) return "Claude";
  if (lower.includes("gemini")) return "Gemini";
  return modelId.split("/").pop() ?? modelId;
}

export const SOURCE_TYPE_KO: Record<string, string> = {
  public: "공공기관·협회",
  directory: "지도·후기 앱",
  media: "언론",
  reference: "백과",
  community: "커뮤니티",
  portal: "포털",
  social: "블로그·SNS",
  shopping: "쇼핑몰",
  other: "홈페이지·기타",
};

// 원본은 네이버 블로그·티스토리·브런치를 'portal'로 분류한다. 광고성 글 비중이 가려지지 않게 블로그로 센다.
export function classifySourceType(
  type: string | null | undefined,
  domain: string | null | undefined
): string {
  const host = (domain ?? "").toLowerCase();
  if (/(^|\.)(blog|post)\.naver\.com$|(^|\.)tistory\.com$|(^|\.)brunch\.co\.kr$/.test(host)) {
    return "social";
  }
  return type || "other";
}
