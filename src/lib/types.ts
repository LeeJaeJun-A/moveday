export interface GenRankMeta {
  api_version: string;
  language: "ko" | "en";
  scope: "national" | "regional";
  region_id: string | null;
  methodology_version: string | null;
  week_start: string | null;
  measured_at: string | null;
  generated_at: string;
}

export interface GenRankRegionLeaf {
  key: string;
  published: boolean;
  weeks_measured: number;
}

export interface GenRankRegion {
  id: string;
  slug: string;
  level: "sido" | "sigungu" | "district";
  parent_id: string | null;
  name_ko: string;
  name_en: string;
  aliases: string[];
  leaves: GenRankRegionLeaf[];
}

export interface GenRankRegionsResponse {
  meta: GenRankMeta;
  regions: GenRankRegion[];
}

export interface GenRankModel {
  model_id: string;
  name: string;
  provider: string;
  weight: number;
  effective_from?: string;
  web_search: boolean;
  collection: "api" | "serp";
}

export interface GenRankModelsResponse {
  meta: GenRankMeta;
  models: GenRankModel[];
  retired: Array<{
    model_id: string;
    name: string;
    provider: string;
    retired_at: string;
  }>;
}

export interface GenRankRun {
  id: string;
  week_start: string;
  scope: "national" | "regional";
  language: "ko" | "en" | null;
  trigger_type: string;
  status: "running" | "completed" | "failed";
  questions_total: number;
  questions_completed: number;
  started_at: string;
  completed_at: string | null;
}

export interface GenRankRunsResponse {
  meta: GenRankMeta;
  runs: GenRankRun[];
}

export interface GenRankCitation {
  url: string;
  domain: string;
  title: string | null;
  type: string | null;
}

export interface GenRankResponseEntity {
  id: string;
  slug: string;
  name: string;
  rank: number;
  role: string;
}

export interface GenRankModelResponse {
  model_id: string;
  measured_at: string;
  week_start: string;
  route: string;
  response_text: string | null;
  entities: GenRankResponseEntity[];
  citations: GenRankCitation[];
  status: "ok" | "empty" | "failed";
}

export interface GenRankCell4w {
  entity_id: string;
  model_id: string;
  trials: number;
  mentions: number;
  mean_rank: number | null;
  cited: number | null;
}

export interface GenRankQuestionResultsResponse {
  meta: GenRankMeta;
  question: {
    id: string;
    slug: string;
    text: string;
    status: "active" | "retired";
    replaced_by: string | null;
    region_id: string | null;
    intent: string | null;
    topic: string | null;
    categories: string[];
  };
  week_start: string;
  methodology_version: string;
  models: GenRankModel[];
  responses: GenRankModelResponse[];
  cells_4w: {
    from_week: string;
    to_week: string;
    cells: GenRankCell4w[];
  };
  entities: Array<{
    id: string;
    slug: string;
    name: string;
  }>;
}

export interface GenRankQuestionHistoryResponse {
  meta: GenRankMeta;
  question: {
    slug: string;
    status: "active" | "retired";
  };
  entities: Array<{
    id: string;
    slug: string;
    name: string;
  }>;
  points: Array<{
    week_start: string;
    entity_id: string;
    model_id: string | null;
    mentioned: boolean;
    rank: number | null;
  }>;
}

export interface GenRankCategoryRankingsResponse {
  meta: GenRankMeta;
  category: {
    key: string;
    name_ko: string;
    name_en: string;
    level: number;
    geo_mode: string | null;
  };
  week_start: string;
  previous_week: string | null;
  methodology_version: string;
  total: number;
  offset: number;
  rankings: Array<{
    id: string;
    slug: string;
    name: string;
    rank: number;
    score: number;
    previous_rank: number | null;
  }>;
}

export interface GenRankCategoryMatrixResponse {
  meta: GenRankMeta;
  category: {
    key: string;
    name_ko: string;
    name_en: string;
  };
  window: {
    from_week: string;
    to_week: string;
  };
  surfaces: Array<{
    model_id: string;
    name: string;
    role: "scored" | "observed";
    weight: number;
  }>;
  rows: Array<{
    id: string;
    slug: string;
    name: string;
    rank: number | null;
    pinned: boolean;
    cells: Array<{
      model_id: string;
      trials: number;
      mentions: number;
    }>;
    total: {
      trials: number;
      mentions: number;
    };
  }>;
}

export interface GenRankCategoryCitationsResponse {
  meta: GenRankMeta;
  category: {
    key: string;
    name_ko: string;
    name_en: string;
  };
  week_start: string | null;
  weeks: string[];
  domains: Array<{
    domain: string;
    type: string;
    responses: number;
    questions: number;
    models: number;
    urls?: Array<{
      url: string;
      title: string | null;
      responses: number;
    }>;
  }>;
}

export interface GenRankEntitySite {
  host: string;
  cited_answers: number | null;
  reading: {
    read_at?: string;
    status?: number;
    https?: boolean;
    robots?: "found" | "none" | "unreadable";
    crawlers?: Record<string, "open" | "closed" | "partial"> | null;
    sitemap?: boolean | null;
    llms_txt?: boolean | null;
  } | null;
  links: {
    release?: string;
    domain?: string;
    linking_domains?: number;
    rank?: { harmonic?: number; pagerank?: number; of?: number };
  } | null;
  cited_pages: {
    week?: string;
    pages?: number;
    list?: Array<{ url: string; answers: number; links?: number }>;
  } | null;
}

export interface GenRankEntityOverviewResponse {
  meta: GenRankMeta;
  entity: {
    id: string;
    slug: string;
    name: string;
    type: string | null;
    aliases: string[];
    website: string | null;
    region_id: string | null;
    parent_entity_id: string | null;
    description: string | null;
    region: {
      id: string;
      slug: string;
      level: string;
      parent_id: string | null;
      name_ko: string;
      name_en: string;
    } | null;
    parent: {
      id: string;
      slug: string;
      name: string;
    } | null;
    score_summary: {
      inclusion_rate_4w: number;
      trials_4w: number;
      mentions_4w: number;
      questions: number;
    } | null;
    site: GenRankEntitySite | null;
  };
  categories: Array<{
    key: string;
    name_ko: string;
    name_en: string;
    rank: number;
    total: number;
    score: number;
    mentions_4w: number;
    questions: number;
  }>;
  questions: Array<{
    slug: string;
    text: string;
    status: string;
    from_week: string;
    to_week: string;
    inclusion_rate_4w: number;
    mean_rank: number | null;
    models: Array<{
      model_id: string;
      trials: number;
      mentions: number;
      mean_rank: number | null;
    }>;
  }>;
  co_mentions: Array<{
    id: string;
    slug: string;
    name: string;
    answers: number;
    questions: number;
    surfaces: number;
  }>;
  sources: Array<{
    domain: string;
    type: string;
    answers: number;
    questions: number;
    surfaces: number;
  }>;
  regions: Array<{
    region_id: string;
    region_slug: string;
    category_key: string;
    question_id: string;
    rank: number;
    score: number;
    week_start: string;
  }>;
  trend: Array<{
    category: {
      key: string;
      name_ko: string;
      name_en: string;
    };
    points: Array<{
      week_start: string;
      methodology_version: string;
      rank: number;
      total: number;
    }>;
  }>;
  partial: string[];
}

export type AreaGroup =
  | "서울"
  | "경기·인천"
  | "부산·울산·경남"
  | "대구·경북"
  | "대전·세종·충청"
  | "광주·전라"
  | "강원·제주";

export interface RegionOption {
  id: string;
  slug: string;
  nameKo: string;
  fullNameKo: string;
  areaGroup: AreaGroup;
  level: "sido" | "sigungu" | "district";
  parentId: string | null;
  publishedLeafCount: number;
  publishedKeys: string[];
  measuredKeys: string[];
}

export type MoveType = "full" | "semi" | "studio";
export type MoveDistance = "same_district" | "same_city" | "intercity";

// 사다리차를 대는 층의 상한. 0 = 안 씀, 20 = 20층 이상
export type LadderTier = 0 | 5 | 9 | 14 | 19 | 20;

export interface HouseholdProfile {
  fromRegionSlug?: string | null;
  moveDate: string; // YYYY-MM-DD
  areaPyeong: number; // 10, 18, 24, 34, 42
  moveType: MoveType;
  distance: MoveDistance;
  ladderFrom: LadderTier; // 나가는 집
  ladderTo: LadderTier; // 들어가는 집
  moveInCleaning: boolean;
  acInstallCount: number; // 0, 1, 2
  hasKids: boolean;
  hasPets: boolean;
  hasCar: boolean;
}

export type SettlementStage = "move_prep" | "health_anchor" | "daily_anchor";
export type ProfileCondition = "always" | "hasKids" | "hasPets" | "hasCar";

export interface EssentialCategorySpec {
  key: string;
  labelKo: string;
  shortRoleKo: string;
  checkTimingKo: string;
  stage: SettlementStage;
  condition: ProfileCondition;
  defaultIncluded: boolean;
  preferNational?: boolean;
}

export interface ModelSurfaceCell {
  modelId: string;
  modelName: string;
  shortLabel: string;
  group: "search" | "chat";
  weight: number;
  rankThisWeek: number | null;
  mentions4w: number;
  trials4w: number;
  meanRank4w: number | null;
}

export interface CitationItem {
  url: string;
  domain: string;
  title: string;
  type: string;
  typeKo: string;
  modelShortLabel: string;
}

export interface SourceTypeBreakdown {
  type: string;
  labelKo: string;
  count: number;
  sharePercent: number;
}

export interface EvaluatedPlace {
  id: string;
  slug: string;
  name: string;
  scope: "regional" | "national";
  genrankEntityUrl: string;
  naverMapUrl: string;
  kakaoMapUrl: string;
  modelsThisWeekCount: number | null; // null = 4주 누적만 있는 전국 데이터
  activeModels4wCount: number;
  searchModelsCount: number;
  chatModelsCount: number;
  crossGroupVerified: boolean;
  totalMentions4w: number;
  totalTrials4w: number;
  bestMeanRank4w: number | null;
  nationalRank: number | null;
  previousNationalRank: number | null;
  nationalScore: number | null;
  modelCells: ModelSurfaceCell[];
  excerpts: Array<{
    modelShortLabel: string;
    rank: number;
    snippet: string;
  }>;
}

export interface SettlementCategoryPack {
  spec: EssentialCategorySpec;
  status: "ok" | "empty" | "error";
  scope: "regional" | "parent_regional" | "national";
  scopeLabel: string;
  askedLocality: string | null;
  regionNameUsed: string;
  questionText: string | null;
  questionSlug: string | null;
  weekStart: string | null;
  fromWeek4w: string | null;
  toWeek4w: string | null;
  methodologyVersion: string | null;
  isStaleFallback: boolean;
  staleAt: string | null;
  genrankCategoryUrl: string;
  genrankQuestionUrl: string | null;
  places: EvaluatedPlace[];
  citations: CitationItem[];
  sourceBreakdown: SourceTypeBreakdown[];
  promotionalSharePercent: number;
  errorMessage?: string;
}
