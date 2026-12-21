import type { EssentialCategorySpec, HouseholdProfile, SettlementStage } from "./types";

export const STAGE_LABELS: Record<
  SettlementStage,
  { title: string; timing: string; description: string }
> = {
  move_prep: {
    title: "이사 계약과 입주 준비",
    timing: "이사 2주 전 ~ 당일",
    description: "견적 비교와 이전 설치 예약이 늦어지면 비용이 뛰는 업종입니다.",
  },
  health_anchor: {
    title: "새 동네 1차 병원",
    timing: "입주 직후 ~ 2주 내",
    description: "아플 때 급히 포털 광고를 검색하지 않도록 미리 위치를 익혀둘 병원입니다.",
  },
  daily_anchor: {
    title: "가구 맞춤 생활·차량·반려 인프라",
    timing: "입주 첫 달",
    description: "가구원 구성(아이·반려동물·자차)에 맞춰 자주 찾게 되는 동네 단골 후보입니다.",
  },
};

export const ESSENTIAL_CATEGORIES: EssentialCategorySpec[] = [
  // 1. 이사 계약 & 입주 준비
  {
    key: "services-logistics-moving",
    labelKo: "이삿짐센터",
    shortRoleKo: "방문·비대면 이사 견적 비교",
    checkTimingKo: "D-14 견적 확정",
    stage: "move_prep",
    condition: "always",
    defaultIncluded: true,
  },
  {
    key: "services-home-cleaning",
    labelKo: "입주·거주 청소업체",
    shortRoleKo: "짐 들어오기 전 공실·거주 청소",
    checkTimingKo: "D-10 예약",
    stage: "move_prep",
    condition: "always",
    defaultIncluded: true,
  },
  {
    key: "services-telecom-internet",
    labelKo: "인터넷·IPTV",
    shortRoleKo: "이전 설치 시간대 선점 또는 신규 약정",
    checkTimingKo: "D-7 설치 시간 예약",
    stage: "move_prep",
    condition: "always",
    defaultIncluded: true,
    preferNational: true,
  },
  {
    key: "services-realestate-agents",
    labelKo: "부동산 중개업소",
    shortRoleKo: "잔금·시설물 상태 확인 및 동네 시세 파악",
    checkTimingKo: "계약 ~ 잔금일",
    stage: "move_prep",
    condition: "always",
    defaultIncluded: false,
  },
  {
    key: "services-legal-scriveners",
    labelKo: "법무사",
    shortRoleKo: "소유권 이전 등기·전세권 설정 상담",
    checkTimingKo: "잔금 1주 전",
    stage: "move_prep",
    condition: "always",
    defaultIncluded: false,
  },
  {
    key: "services-home-remodeling",
    labelKo: "인테리어·부분 시공",
    shortRoleKo: "도배·장판·조명 등 입주 전 부분 수리",
    checkTimingKo: "D-14 실측",
    stage: "move_prep",
    condition: "always",
    defaultIncluded: false,
  },

  // 2. 새 동네 1차 병원
  {
    key: "services-health-dental",
    labelKo: "치과",
    shortRoleKo: "정기 검진·스케일링 및 보존 치료",
    checkTimingKo: "입주 첫 달 확인",
    stage: "health_anchor",
    condition: "always",
    defaultIncluded: true,
  },
  {
    key: "services-health-orthopedics",
    labelKo: "정형외과",
    shortRoleKo: "이사 직후 허리·손목·관절 통증 및 물리치료",
    checkTimingKo: "입주 직후 위치 파악",
    stage: "health_anchor",
    condition: "always",
    defaultIncluded: true,
  },
  {
    key: "services-health-ent",
    labelKo: "이비인후과",
    shortRoleKo: "감기·비염·환절기 동네 1차 진료",
    checkTimingKo: "입주 직후 위치 파악",
    stage: "health_anchor",
    condition: "always",
    defaultIncluded: true,
  },
  {
    key: "services-health-pediatrics",
    labelKo: "소아청소년과",
    shortRoleKo: "주말·야간 발열 대비 아이 단골 병원",
    checkTimingKo: "이사 전 필수 확인",
    stage: "health_anchor",
    condition: "hasKids",
    defaultIncluded: true,
  },
  {
    key: "services-health-dermatology",
    labelKo: "피부과",
    shortRoleKo: "피부 트러블·알레르기 진료",
    checkTimingKo: "필요 시 방문",
    stage: "health_anchor",
    condition: "always",
    defaultIncluded: false,
  },
  {
    key: "services-health-oriental",
    labelKo: "한의원",
    shortRoleKo: "침·추나·근육통 치료",
    checkTimingKo: "필요 시 방문",
    stage: "health_anchor",
    condition: "always",
    defaultIncluded: false,
  },
  {
    key: "services-health-ophthalmology",
    labelKo: "안과",
    shortRoleKo: "안구건조·결막염·시력 검진",
    checkTimingKo: "필요 시 방문",
    stage: "health_anchor",
    condition: "always",
    defaultIncluded: false,
  },
  {
    key: "services-health-checkup",
    labelKo: "건강검진센터",
    shortRoleKo: "국가·종합 건강검진 지정 기관",
    checkTimingKo: "연내 예약",
    stage: "health_anchor",
    condition: "always",
    defaultIncluded: false,
  },

  // 3. 가구 맞춤 일상 인프라
  {
    key: "services-pets-vets",
    labelKo: "동물병원",
    shortRoleKo: "반려동물 응급 진료 및 정기 예방접종",
    checkTimingKo: "이사 직후 필수 확인",
    stage: "daily_anchor",
    condition: "hasPets",
    defaultIncluded: true,
  },
  {
    key: "services-pets-grooming",
    labelKo: "반려동물 미용",
    shortRoleKo: "위생 미용·목욕 예약",
    checkTimingKo: "입주 첫 달",
    stage: "daily_anchor",
    condition: "hasPets",
    defaultIncluded: false,
  },
  {
    key: "services-auto-repair",
    labelKo: "자동차 정비소",
    shortRoleKo: "엔진오일·브레이크·경정비 점검",
    checkTimingKo: "입주 첫 달",
    stage: "daily_anchor",
    condition: "hasCar",
    defaultIncluded: true,
  },
  {
    key: "services-auto-tires",
    labelKo: "타이어 전문점",
    shortRoleKo: "공기압·위치 교환 및 타이어 교체",
    checkTimingKo: "계절 전환기",
    stage: "daily_anchor",
    condition: "hasCar",
    defaultIncluded: false,
  },
  {
    key: "services-care-childcare",
    labelKo: "어린이집·아이돌봄",
    shortRoleKo: "전입 후 보육·돌봄 기관 탐색",
    checkTimingKo: "이사 전 대기 확인",
    stage: "daily_anchor",
    condition: "hasKids",
    defaultIncluded: false,
  },
  {
    key: "services-education-english",
    labelKo: "영어학원",
    shortRoleKo: "새 동네 학원가 레벨테스트·상담",
    checkTimingKo: "전학·입주 전후",
    stage: "daily_anchor",
    condition: "hasKids",
    defaultIncluded: false,
  },
  {
    key: "services-beauty-hair",
    labelKo: "미용실",
    shortRoleKo: "실패 확률 줄이는 동네 헤어샵",
    checkTimingKo: "입주 첫 달",
    stage: "daily_anchor",
    condition: "always",
    defaultIncluded: true,
  },
  {
    key: "services-fitness-gyms",
    labelKo: "헬스장",
    shortRoleKo: "출퇴근 동선 내 운동 시설",
    checkTimingKo: "정착 후 등록",
    stage: "daily_anchor",
    condition: "always",
    defaultIncluded: true,
  },
  {
    key: "places-cafes",
    labelKo: "동네 카페·베이커리",
    shortRoleKo: "주말 산책·작업용 단골 카페",
    checkTimingKo: "입주 첫 주말",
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
  public: "공공·심평원·협회",
  directory: "지도·당근·전문앱",
  media: "언론·전문매체",
  reference: "백과·레퍼런스",
  community: "지역·생활 커뮤니티",
  portal: "포털 문서",
  social: "블로그·SNS",
  shopping: "쇼핑몰",
  other: "개별 홈페이지·기타",
};
