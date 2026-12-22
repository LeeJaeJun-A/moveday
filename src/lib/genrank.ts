import "server-only";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { domainToUnicode } from "node:url";
import { unstable_cache } from "next/cache";
import regionsSeed from "./regions-seed.json";
import {
  ESSENTIAL_CATEGORIES,
  MODEL_SHORT_INFO,
  PRODUCT_PARENT_COMPANY,
  SOURCE_TYPE_KO,
  classifySourceType,
  formatModelShortLabel,
  getCategorySpecByKey,
  isNonBusinessName,
  selectCategoriesForProfile,
} from "./categories";
import type {
  AreaGroup,
  CitationItem,
  EssentialCategorySpec,
  EvaluatedPlace,
  GenRankCategoryCitationsResponse,
  GenRankCategoryMatrixResponse,
  GenRankCategoryRankingsResponse,
  GenRankEntityOverviewResponse,
  GenRankQuestionHistoryResponse,
  GenRankQuestionResultsResponse,
  GenRankRegion,
  GenRankRegionsResponse,
  GenRankRunsResponse,
  HouseholdProfile,
  ModelSurfaceCell,
  RegionOption,
  SettlementCategoryPack,
  SourceTypeBreakdown,
} from "./types";

const GENRANK_BASE_URL = "https://www.genrank.com/api/v2";

interface CachedRecord<T = unknown> {
  etag: string | null;
  cachedAt: number;
  weekStart: string | null;
  staleHeader: string | null;
  data: T;
}

export class GenRankError extends Error {
  status: number;
  code: string;
  retryAfterSeconds: number | null;

  constructor(message: string, status: number, code: string, retryAfterSeconds: number | null = null) {
    super(message);
    this.name = "GenRankError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const memoryCache = new Map<string, CachedRecord>();
const inflightMap = new Map<string, Promise<{ data: unknown; staleHeader: string | null }>>();

function isSundayKst(): boolean {
  const kstMs = Date.now() + 9 * 60 * 60 * 1000;
  return new Date(kstMs).getUTCDay() === 0;
}

function getCacheDirectory(): string | null {
  const candidates = [
    path.join(process.cwd(), ".cache", "genrank"),
    path.join("/tmp", "moveday-genrank-cache"),
  ];
  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      return dir;
    } catch {
      // Read-only filesystem fallback
    }
  }
  return null;
}

function cacheKeyToFile(cacheDir: string, key: string): string {
  const hash = crypto.createHash("sha1").update(key).digest("hex");
  const safePrefix = key.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48);
  return path.join(cacheDir, `${safePrefix}_${hash}.json`);
}

function readDiskCache<T>(key: string): CachedRecord<T> | null {
  const dir = getCacheDirectory();
  if (!dir) return null;
  const file = cacheKeyToFile(dir, key);
  try {
    if (!fs.existsSync(file)) return null;
    const raw = fs.readFileSync(file, "utf8");
    return JSON.parse(raw) as CachedRecord<T>;
  } catch {
    return null;
  }
}

function writeDiskCache<T>(key: string, record: CachedRecord<T>): void {
  const dir = getCacheDirectory();
  if (!dir) return;
  const file = cacheKeyToFile(dir, key);
  try {
    fs.writeFileSync(file, JSON.stringify(record), "utf8");
  } catch {
    // Ignore disk write failure on ephemeral environments
  }
}

// Simple concurrency semaphore to respect 30 req/min (and 10 req/min on Sundays KST)
let activeFetches = 0;
const waitQueue: Array<() => void> = [];

async function withConcurrencySlot<T>(fn: () => Promise<T>): Promise<T> {
  const maxConcurrent = isSundayKst() ? 2 : 4;
  if (activeFetches >= maxConcurrent) {
    await new Promise<void>((resolve) => waitQueue.push(resolve));
  }
  activeFetches += 1;
  try {
    return await fn();
  } finally {
    activeFetches -= 1;
    const next = waitQueue.shift();
    if (next) next();
  }
}

let cachedWeekState: {
  checkedAt: number;
  regionalWeek: string | null;
  nationalWeek: string | null;
} = {
  checkedAt: 0,
  regionalWeek: null,
  nationalWeek: null,
};

async function performDirectGenRankFetch<T>(
  apiPath: string,
  etag: string | null = null,
  fallbackData?: T,
  fallbackStaleHeader: string | null = null,
  allowShortRetry = true
): Promise<{ data: T; staleHeader: string | null; etag: string | null; weekStart: string | null }> {
  const apiKey = process.env.GENRANK_API_KEY?.trim();
  if (!apiKey) {
    throw new GenRankError(
      "서버 환경변수(GENRANK_API_KEY)가 설정되지 않았습니다.",
      401,
      "MISSING_API_KEY"
    );
  }

  return await withConcurrencySlot(async () => {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
    };
    if (etag && fallbackData !== undefined) {
      headers["If-None-Match"] = etag;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);

    try {
      const res = await fetch(`${GENRANK_BASE_URL}${apiPath}`, {
        method: "GET",
        headers,
        signal: controller.signal,
        cache: "no-store",
      });

      if (res.status === 304 && fallbackData !== undefined) {
        return {
          data: fallbackData,
          staleHeader: fallbackStaleHeader,
          etag,
          weekStart: null,
        };
      }

      if (!res.ok) {
        const retryHeader = res.headers.get("retry-after");
        const retrySec = retryHeader ? Number.parseInt(retryHeader, 10) : null;
        let errBody: { error?: string; code?: string } = {};
        try {
          errBody = (await res.json()) as { error?: string; code?: string };
        } catch {
          // Non-JSON error body
        }

        if (
          allowShortRetry &&
          res.status === 429 &&
          errBody.code !== "QUOTA_EXCEEDED" &&
          retrySec !== null &&
          retrySec >= 1 &&
          retrySec <= 8
        ) {
          clearTimeout(timer);
          await new Promise((r) => setTimeout(r, (retrySec + 0.5) * 1000));
          return await performDirectGenRankFetch<T>(
            apiPath,
            etag,
            fallbackData,
            fallbackStaleHeader,
            false
          );
        }

        throw new GenRankError(
          errBody.error || `GenRank API 응답 오류 (${res.status})`,
          res.status,
          errBody.code || `HTTP_${res.status}`,
          Number.isFinite(retrySec) ? retrySec : null
        );
      }

      const data = (await res.json()) as T;
      const nextEtag = res.headers.get("etag");
      const staleHeader = res.headers.get("x-genrank-stale");

      const anyData = data as Record<string, unknown>;
      const meta = anyData?.meta as { week_start?: string | null } | undefined;
      const weekStart =
        (typeof anyData?.week_start === "string" ? anyData.week_start : null) ??
        meta?.week_start ??
        null;

      return { data, staleHeader, etag: nextEtag, weekStart };
    } catch (err) {
      if (err instanceof GenRankError) throw err;
      throw new GenRankError(
        "GenRank.com API 서버 연결이 지연되고 있습니다. 잠시 후 다시 시도해 주세요.",
        503,
        "NETWORK_TIMEOUT"
      );
    } finally {
      clearTimeout(timer);
    }
  });
}

// Globally shared across all Vercel Serverless instances, keyed by (apiPath, weekKey) for 24h
const fetchGenRankVercelDataCache = unstable_cache(
  async (apiPath: string, _weekKey: string) => {
    return await performDirectGenRankFetch<unknown>(apiPath);
  },
  ["moveday-genrank-v2-weekly"],
  { revalidate: 86_400 }
);

const fetchGenRankRunsCache = unstable_cache(
  async (apiPath: string) => {
    return await performDirectGenRankFetch<unknown>(apiPath);
  },
  ["moveday-genrank-v2-runs"],
  { revalidate: 1_800 }
);

async function fetchGenRankRaw<T>(
  apiPath: string,
  options: { ttlMs?: number; expectedWeek?: string | null } = {}
): Promise<{ data: T; staleHeader: string | null }> {
  const apiKey = process.env.GENRANK_API_KEY?.trim();
  const defaultTtlMs = isSundayKst() ? 12 * 60 * 60 * 1000 : 6 * 60 * 60 * 1000;
  const ttlMs = options.ttlMs ?? defaultTtlMs;

  let existing = memoryCache.get(apiPath) as CachedRecord<T> | undefined;
  if (!existing) {
    const fromDisk = readDiskCache<T>(apiPath);
    if (fromDisk) {
      existing = fromDisk;
      memoryCache.set(apiPath, fromDisk);
    }
  }

  const now = Date.now();
  if (existing) {
    const age = now - existing.cachedAt;
    const matchesLatestWeek =
      options.expectedWeek &&
      existing.weekStart &&
      options.expectedWeek === existing.weekStart &&
      age < 7 * 24 * 60 * 60 * 1000;

    if (age < ttlMs || matchesLatestWeek) {
      return { data: existing.data, staleHeader: existing.staleHeader };
    }
    if (!apiKey) {
      return {
        data: existing.data,
        staleHeader: existing.staleHeader ?? new Date(existing.cachedAt).toISOString(),
      };
    }
  }

  if (!apiKey) {
    throw new GenRankError(
      "서버 환경변수(GENRANK_API_KEY)가 설정되지 않았습니다.",
      401,
      "MISSING_API_KEY"
    );
  }

  const inflight = inflightMap.get(apiPath);
  if (inflight) {
    return (await inflight) as { data: T; staleHeader: string | null };
  }

  const task = (async () => {
    try {
      const isRunsRoute = apiPath.startsWith("/runs?");
      const shared = (
        isRunsRoute
          ? await fetchGenRankRunsCache(apiPath)
          : await fetchGenRankVercelDataCache(apiPath, options.expectedWeek ?? "latest")
      ) as {
        data: T;
        staleHeader: string | null;
        etag: string | null;
        weekStart: string | null;
      };

      const record: CachedRecord<T> = {
        etag: shared.etag,
        cachedAt: Date.now(),
        weekStart: shared.weekStart,
        staleHeader: shared.staleHeader,
        data: shared.data,
      };
      memoryCache.set(apiPath, record);
      writeDiskCache(apiPath, record);
      return { data: shared.data, staleHeader: shared.staleHeader };
    } catch (err) {
      if (existing) {
        return {
          data: existing.data,
          staleHeader: existing.staleHeader ?? new Date(existing.cachedAt).toISOString(),
        };
      }
      throw err;
    }
  })();

  inflightMap.set(apiPath, task);
  try {
    return (await task) as { data: T; staleHeader: string | null };
  } finally {
    inflightMap.delete(apiPath);
  }
}

export async function getLatestCompletedWeeks(): Promise<{
  regionalWeek: string | null;
  nationalWeek: string | null;
}> {
  const checkInterval = isSundayKst() ? 45 * 60 * 1000 : 15 * 60 * 1000;
  if (
    Date.now() - cachedWeekState.checkedAt < checkInterval &&
    cachedWeekState.regionalWeek
  ) {
    return {
      regionalWeek: cachedWeekState.regionalWeek,
      nationalWeek: cachedWeekState.nationalWeek,
    };
  }

  try {
    const [regRuns, natRuns] = await Promise.all([
      fetchGenRankRaw<GenRankRunsResponse>("/runs?language=ko&scope=regional&weeks=3", {
        ttlMs: checkInterval,
      }),
      fetchGenRankRaw<GenRankRunsResponse>("/runs?language=ko&scope=national&weeks=3", {
        ttlMs: checkInterval,
      }),
    ]);

    const regCompleted = regRuns.data.runs.find((r) => r.status === "completed")?.week_start ?? null;
    const natCompleted = natRuns.data.runs.find((r) => r.status === "completed")?.week_start ?? null;

    cachedWeekState = {
      checkedAt: Date.now(),
      regionalWeek: regCompleted,
      nationalWeek: natCompleted,
    };
  } catch {
    // Keep prior week state on transient error
  }

  return {
    regionalWeek: cachedWeekState.regionalWeek,
    nationalWeek: cachedWeekState.nationalWeek,
  };
}

function classifyAreaGroup(region: GenRankRegion, parentSlug: string | null): AreaGroup {
  const slug = region.slug;
  const root = parentSlug ?? slug;

  if (root === "seoul" || slug.startsWith("seoul-")) return "서울";
  if (
    root === "gyeonggi" ||
    root === "incheon" ||
    slug.startsWith("gg-") ||
    slug.startsWith("incheon")
  ) {
    return "경기·인천";
  }
  if (
    root === "busan" ||
    root === "ulsan" ||
    root === "gyeongnam" ||
    slug.startsWith("busan") ||
    ["changwon", "gimhae", "jinju", "yangsan"].includes(slug)
  ) {
    return "부산·울산·경남";
  }
  if (
    root === "daegu" ||
    root === "gyeongbuk" ||
    slug.startsWith("daegu") ||
    ["gumi", "pohang"].includes(slug)
  ) {
    return "대구·경북";
  }
  if (
    root === "daejeon" ||
    root === "sejong" ||
    root === "chungnam" ||
    root === "chungbuk" ||
    slug.startsWith("daejeon") ||
    ["asan", "cheonan", "cheongju"].includes(slug)
  ) {
    return "대전·세종·충청";
  }
  if (
    root === "gwangju" ||
    root === "jeonbuk" ||
    root === "jeonnam" ||
    slug.startsWith("gwangju") ||
    ["iksan", "jeonju", "mokpo", "suncheon", "yeosu"].includes(slug)
  ) {
    return "광주·전라";
  }
  return "강원·제주";
}

const AREA_GROUP_ORDER: Record<AreaGroup, number> = {
  서울: 1,
  "경기·인천": 2,
  "부산·울산·경남": 3,
  "대구·경북": 4,
  "대전·세종·충청": 5,
  "광주·전라": 6,
  "강원·제주": 7,
};

function shortSidoPrefix(sidoName: string): string {
  return sidoName
    .replace("특별시", "")
    .replace("광역시", "")
    .replace("특별자치시", "")
    .replace("특별자치도", "")
    .replace("경기도", "경기")
    .replace("강원", "강원")
    .replace("충청북도", "충북")
    .replace("충청남도", "충남")
    .replace("전북", "전북")
    .replace("전라남도", "전남")
    .replace("경상북도", "경북")
    .replace("경상남도", "경남");
}

export async function getActiveRegions(): Promise<{
  regions: RegionOption[];
  allById: Map<string, GenRankRegion>;
}> {
  let rawRegions: GenRankRegion[];
  try {
    const weeks = await getLatestCompletedWeeks();
    const { data } = await fetchGenRankRaw<GenRankRegionsResponse>("/regions?language=ko", {
      ttlMs: 12 * 60 * 60 * 1000,
      expectedWeek: weeks.regionalWeek,
    });
    rawRegions = data.regions;
  } catch {
    rawRegions = regionsSeed.regions as GenRankRegion[];
  }

  const allById = new Map<string, GenRankRegion>();
  for (const r of rawRegions) {
    allById.set(r.id, r);
  }

  const active: RegionOption[] = [];
  for (const r of rawRegions) {
    const publishedKeys = (r.leaves ?? []).filter((l) => l.published).map((l) => l.key);
    const measuredKeys = (r.leaves ?? []).map((l) => l.key);
    if (publishedKeys.length === 0) continue;

    const parent = r.parent_id ? allById.get(r.parent_id) ?? null : null;
    const prefix = parent ? `${shortSidoPrefix(parent.name_ko)} ` : "";
    const fullNameKo = `${prefix}${r.name_ko}`.trim();
    const areaGroup = classifyAreaGroup(r, parent?.slug ?? null);

    active.push({
      id: r.id,
      slug: r.slug,
      nameKo: r.name_ko,
      fullNameKo,
      areaGroup,
      level: r.level,
      parentId: r.parent_id,
      publishedLeafCount: publishedKeys.length,
      publishedKeys,
      measuredKeys,
    });
  }

  active.sort((a, b) => {
    const gDiff = AREA_GROUP_ORDER[a.areaGroup] - AREA_GROUP_ORDER[b.areaGroup];
    if (gDiff !== 0) return gDiff;
    return a.fullNameKo.localeCompare(b.fullNameKo, "ko");
  });

  return { regions: active, allById };
}

export function cleanAiProse(raw: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/^[|:\-\s]+$/gm, "")
    .replace(/\|/g, " ")
    .replace(/\\([~*_#>.\-[\]()])/g, "$1")
    .replace(/ *\[\d+(?:, *\d+)*\]/g, "")
    .replace(/~~/g, "")
    .replace(/[#*_`>]/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function listedBusinesses(
  entities: Array<{ slug: string; name: string; rank: number }> | null | undefined
): Array<{ slug: string; name: string; rank: number }> {
  return (entities ?? [])
    .filter((e) => !isNonBusinessName(e.name))
    .map((e) => ({ slug: e.slug, name: e.name, rank: e.rank }));
}

// 측정 질문의 첫 단어가 실제로 물어본 동네다. (예: 성동구 → "성수 치과 추천해 줘")
function askedLocality(questionText: string, fallback: string): string {
  const [first, ...rest] = questionText.trim().split(/\s+/);
  return first && rest.length > 0 ? first : fallback;
}

export function formatReadableDomain(domain: string): string {
  if (!domain) return "";
  try {
    return domainToUnicode(domain) || domain;
  } catch {
    return domain;
  }
}

function tidySnippet(line: string): string {
  return line
    .replace(/[\u2190-\u21ff\u27a1\ufe0f]/g, " ")
    .replace(/^\s*(?:[-•]|\d+\.)\s*/, "")
    .replace(/^특징\s*[:.]\s*/, "")
    .replace(/\s*\((?:[\w-]+\.)+[a-z]{2,}\)/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

// 한 업체를 설명하는 문장만 고른다. 여러 업체를 나열한 문장은 근거로 쓰기 어려워 건너뛴다.
function extractAnswerSnippet(
  responseText: string | null,
  placeName: string,
  otherNames: string[]
): string | null {
  if (!responseText) return null;
  const compact = (v: string) => v.replace(/\s+/g, "");
  const cleanName = compact(placeName);
  const lines = cleanAiProse(responseText)
    .split(/\n+/)
    .map(tidySnippet)
    .filter((l) => l.length > 0);

  for (let i = 0; i < lines.length; i++) {
    const lineCompact = compact(lines[i]);
    if (!lineCompact.includes(cleanName)) continue;
    if (otherNames.some((n) => lineCompact.includes(compact(n)))) continue;

    const isHeading = lines[i].length < 45;
    const text = isHeading && lines[i + 1] ? lines[i + 1] : lines[i];
    if (text.length < 14 || /genrank/i.test(text)) continue;
    if (compact(text) === cleanName) continue;
    return text.length > 135 ? `${text.slice(0, 133)}…` : text;
  }
  return null;
}

function buildSourceBreakdown(citations: CitationItem[]): {
  sourceBreakdown: SourceTypeBreakdown[];
  promotionalSharePercent: number;
} {
  if (citations.length === 0) {
    return {
      sourceBreakdown: [],
      promotionalSharePercent: 0,
    };
  }

  const counts = new Map<string, number>();
  for (const c of citations) {
    const t = c.type || "other";
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }

  const total = citations.length;
  const sourceBreakdown: SourceTypeBreakdown[] = [...counts.entries()]
    .map(([type, count]) => ({
      type,
      labelKo: SOURCE_TYPE_KO[type] ?? SOURCE_TYPE_KO.other,
      count,
      sharePercent: Math.round((count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count);

  const promoCount = (counts.get("social") ?? 0) + (counts.get("shopping") ?? 0);
  return {
    sourceBreakdown,
    promotionalSharePercent: Math.round((promoCount / total) * 100),
  };
}

function buildMapLinks(regionLabel: string, placeName: string, scope: "regional" | "national") {
  const query = scope === "regional" ? `${regionLabel} ${placeName}` : placeName;
  return {
    naverMapUrl: `https://map.naver.com/p/search/${encodeURIComponent(query)}`,
    kakaoMapUrl: `https://map.kakao.com/?q=${encodeURIComponent(query)}`,
  };
}

async function fetchRegionalQuestionPack(
  spec: EssentialCategorySpec,
  targetRegion: { id: string; slug: string; nameKo: string; fullNameKo: string },
  scopeType: "regional" | "parent_regional",
  expectedWeek: string | null
): Promise<SettlementCategoryPack> {
  const questionSlug = `${spec.key}--${targetRegion.slug}`;
  const apiPath = `/questions/${encodeURIComponent(questionSlug)}/results?language=ko&region_id=${encodeURIComponent(targetRegion.id)}`;

  const { data, staleHeader } = await fetchGenRankRaw<GenRankQuestionResultsResponse>(apiPath, {
    expectedWeek,
  });

  const sortedModels = [...data.models].sort((a, b) => {
    const oa = MODEL_SHORT_INFO[a.model_id]?.order ?? 99;
    const ob = MODEL_SHORT_INFO[b.model_id]?.order ?? 99;
    return oa - ob;
  });

  // Map this week's rank & snippets per (entity_id, model_id)
  const thisWeekRank = new Map<string, number>();
  const entitySnippets = new Map<string, Array<{ modelShortLabel: string; rank: number; snippet: string }>>();
  const entityNameMap = new Map<string, { id: string; slug: string; name: string }>();

  for (const e of data.entities ?? []) {
    entityNameMap.set(e.id, e);
  }

  const dedupCitations = new Map<string, CitationItem>();

  for (const resp of data.responses ?? []) {
    const mInfo = MODEL_SHORT_INFO[resp.model_id] ?? {
      shortLabel: resp.model_id.split("/").pop() ?? resp.model_id,
      koName: resp.model_id,
      group: "chat" as const,
      order: 99,
    };

    for (const ent of resp.entities ?? []) {
      if (!entityNameMap.has(ent.id)) {
        entityNameMap.set(ent.id, { id: ent.id, slug: ent.slug, name: ent.name });
      }
      const key = `${ent.id}::${resp.model_id}`;
      const prevRank = thisWeekRank.get(key);
      if (prevRank === undefined || ent.rank < prevRank) {
        thisWeekRank.set(key, ent.rank);
      }

      const snippet = extractAnswerSnippet(
        resp.response_text,
        ent.name,
        (resp.entities ?? [])
          .filter((o) => o.id !== ent.id && !ent.name.includes(o.name))
          .map((o) => o.name)
      );
      if (snippet) {
        const list = entitySnippets.get(ent.id) ?? [];
        if (list.length < 3 && !list.some((s) => s.modelShortLabel === mInfo.shortLabel)) {
          list.push({ modelShortLabel: mInfo.shortLabel, rank: ent.rank, snippet });
          entitySnippets.set(ent.id, list);
        }
      }
    }

    for (const cit of resp.citations ?? []) {
      if (!cit.url || !cit.domain) continue;
      if (!dedupCitations.has(cit.url)) {
        const rawType = classifySourceType(cit.type, cit.domain);
        const readableDom = formatReadableDomain(cit.domain);
        dedupCitations.set(cit.url, {
          url: cit.url,
          domain: readableDom,
          title: cit.title?.trim() || readableDom,
          type: rawType,
          typeKo: SOURCE_TYPE_KO[rawType] ?? SOURCE_TYPE_KO.other,
          modelShortLabel: mInfo.shortLabel,
        });
      }
    }
  }

  const cellMap = new Map<string, { trials: number; mentions: number; mean_rank: number | null }>();
  for (const c of data.cells_4w?.cells ?? []) {
    cellMap.set(`${c.entity_id}::${c.model_id}`, {
      trials: c.trials,
      mentions: c.mentions,
      mean_rank: c.mean_rank,
    });
  }

  const places: EvaluatedPlace[] = [];

  for (const ent of entityNameMap.values()) {
    if (isNonBusinessName(ent.name)) continue;
    const modelCells: ModelSurfaceCell[] = [];
    let modelsThisWeekCount = 0;
    let activeModels4wCount = 0;
    let searchModelsCount = 0;
    let chatModelsCount = 0;
    let totalMentions4w = 0;
    let totalTrials4w = 0;
    let weightedMeanSum = 0;
    let weightedMeanCount = 0;

    for (const m of sortedModels) {
      const mInfo = MODEL_SHORT_INFO[m.model_id] ?? {
        shortLabel: m.name,
        koName: m.name,
        group: m.collection === "serp" ? ("search" as const) : ("chat" as const),
        order: 99,
      };
      const rankNow = thisWeekRank.get(`${ent.id}::${m.model_id}`) ?? null;
      const cell4w = cellMap.get(`${ent.id}::${m.model_id}`);
      const mentions4w = cell4w?.mentions ?? (rankNow !== null ? 1 : 0);
      const trials4w = cell4w?.trials ?? 4;
      const meanRank4w = cell4w?.mean_rank ?? rankNow;

      if (rankNow !== null) {
        modelsThisWeekCount += 1;
      }
      if (mentions4w > 0 || rankNow !== null) {
        activeModels4wCount += 1;
        if (mInfo.group === "search") searchModelsCount += 1;
        else chatModelsCount += 1;
      }

      totalMentions4w += mentions4w;
      totalTrials4w += trials4w;
      if (meanRank4w !== null && mentions4w > 0) {
        weightedMeanSum += meanRank4w * mentions4w;
        weightedMeanCount += mentions4w;
      }

      modelCells.push({
        modelId: m.model_id,
        modelName: mInfo.koName,
        shortLabel: mInfo.shortLabel,
        group: mInfo.group,
        weight: m.weight,
        rankThisWeek: rankNow,
        mentions4w,
        trials4w,
        meanRank4w,
      });
    }

    if (modelsThisWeekCount === 0 && totalMentions4w === 0) continue;

    const maps = buildMapLinks(targetRegion.fullNameKo, ent.name, "regional");
    places.push({
      id: ent.id,
      slug: ent.slug,
      name: ent.name,
      scope: "regional",
      genrankEntityUrl: `https://www.genrank.com/ko-kr/e/${encodeURIComponent(ent.slug)}`,
      naverMapUrl: maps.naverMapUrl,
      kakaoMapUrl: maps.kakaoMapUrl,
      modelsThisWeekCount,
      activeModels4wCount,
      searchModelsCount,
      chatModelsCount,
      crossGroupVerified: searchModelsCount > 0 && chatModelsCount > 0,
      totalMentions4w,
      totalTrials4w,
      bestMeanRank4w:
        weightedMeanCount > 0 ? Number((weightedMeanSum / weightedMeanCount).toFixed(2)) : null,
      nationalRank: null,
      previousNationalRank: null,
      nationalScore: null,
      modelCells,
      excerpts: (entitySnippets.get(ent.id) ?? []).sort((a, b) => a.rank - b.rank),
    });
  }

  places.sort((a, b) => {
    const weekDiff = (b.modelsThisWeekCount ?? 0) - (a.modelsThisWeekCount ?? 0);
    if (weekDiff !== 0) return weekDiff;
    if (Number(b.crossGroupVerified) !== Number(a.crossGroupVerified)) {
      return Number(b.crossGroupVerified) - Number(a.crossGroupVerified);
    }
    if (b.totalMentions4w !== a.totalMentions4w) {
      return b.totalMentions4w - a.totalMentions4w;
    }
    const ma = a.bestMeanRank4w ?? 99;
    const mb = b.bestMeanRank4w ?? 99;
    return ma - mb;
  });

  const citations = [...dedupCitations.values()];
  const breakdown = buildSourceBreakdown(citations);
  const locality = askedLocality(data.question.text, targetRegion.nameKo);

  return {
    spec,
    status: places.length > 0 ? "ok" : "empty",
    scope: scopeType,
    scopeLabel: targetRegion.fullNameKo.includes(locality) ? locality : `${locality} 근처`,
    askedLocality: locality,
    regionNameUsed: targetRegion.fullNameKo,
    questionText: data.question.text,
    questionSlug: data.question.slug,
    weekStart: data.week_start,
    fromWeek4w: data.cells_4w?.from_week ?? null,
    toWeek4w: data.cells_4w?.to_week ?? null,
    methodologyVersion: data.methodology_version,
    isStaleFallback: Boolean(staleHeader),
    staleAt: staleHeader,
    genrankCategoryUrl: `https://www.genrank.com/ko-kr/c/${encodeURIComponent(spec.key)}/r/${encodeURIComponent(targetRegion.slug)}`,
    genrankQuestionUrl: `https://www.genrank.com/ko-kr/q/${encodeURIComponent(data.question.slug)}`,
    places: places.slice(0, 8),
    citations: citations.slice(0, 12),
    sourceBreakdown: breakdown.sourceBreakdown,
    promotionalSharePercent: breakdown.promotionalSharePercent,
  };
}

async function fetchNationalCategoryPack(
  spec: EssentialCategorySpec,
  regionContextName: string,
  expectedWeek: string | null
): Promise<SettlementCategoryPack> {
  const [rankingsRes, matrixRes, citationsRes] = await Promise.all([
    fetchGenRankRaw<GenRankCategoryRankingsResponse>(
      `/categories/${encodeURIComponent(spec.key)}/rankings?language=ko&limit=10`,
      { expectedWeek }
    ),
    fetchGenRankRaw<GenRankCategoryMatrixResponse>(
      `/categories/${encodeURIComponent(spec.key)}/matrix?language=ko&limit=10`,
      { expectedWeek }
    ),
    fetchGenRankRaw<GenRankCategoryCitationsResponse>(
      `/categories/${encodeURIComponent(spec.key)}/citations?language=ko&limit=10&urls=2`,
      { expectedWeek }
    ),
  ]);

  const rankings = rankingsRes.data;
  const matrix = matrixRes.data;
  const citData = citationsRes.data;

  const matrixById = new Map(matrix.rows.map((r) => [r.id, r]));
  const sortedSurfaces = [...matrix.surfaces].sort((a, b) => {
    const oa = MODEL_SHORT_INFO[a.model_id]?.order ?? 99;
    const ob = MODEL_SHORT_INFO[b.model_id]?.order ?? 99;
    return oa - ob;
  });

  const listedNames = new Set(rankings.rankings.map((row) => row.name));
  const businessRows = rankings.rankings.filter((row) => {
    if (isNonBusinessName(row.name)) return false;
    // KT와 'KT 지니 TV'처럼 같은 회사의 상품이 따로 잡히면 회사만 남긴다.
    const parent = PRODUCT_PARENT_COMPANY[row.name];
    return !(parent && listedNames.has(parent));
  });

  const places: EvaluatedPlace[] = businessRows.slice(0, 8).map((row) => {
    const mRow = matrixById.get(row.id);
    const cellLookup = new Map((mRow?.cells ?? []).map((c) => [c.model_id, c]));

    let activeModels4wCount = 0;
    let searchModelsCount = 0;
    let chatModelsCount = 0;

    const modelCells: ModelSurfaceCell[] = sortedSurfaces.map((s) => {
      const mInfo = MODEL_SHORT_INFO[s.model_id] ?? {
        shortLabel: s.name,
        koName: s.name,
        group: s.model_id.startsWith("serpapi/") ? ("search" as const) : ("chat" as const),
        order: 99,
      };
      const cell = cellLookup.get(s.model_id);
      const mentions = cell?.mentions ?? 0;
      const trials = cell?.trials ?? 0;
      if (mentions > 0) {
        activeModels4wCount += 1;
        if (mInfo.group === "search") searchModelsCount += 1;
        else chatModelsCount += 1;
      }
      return {
        modelId: s.model_id,
        modelName: mInfo.koName,
        shortLabel: mInfo.shortLabel,
        group: mInfo.group,
        weight: s.weight,
        rankThisWeek: null,
        mentions4w: mentions,
        trials4w: trials,
        meanRank4w: null,
      };
    });

    const maps = buildMapLinks(regionContextName, row.name, "national");

    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      scope: "national",
      genrankEntityUrl: `https://www.genrank.com/ko-kr/e/${encodeURIComponent(row.slug)}`,
      naverMapUrl: maps.naverMapUrl,
      kakaoMapUrl: maps.kakaoMapUrl,
      modelsThisWeekCount: null, // 전국 순위 API는 4주 누적만 제공한다
      activeModels4wCount,
      searchModelsCount,
      chatModelsCount,
      crossGroupVerified: searchModelsCount > 0 && chatModelsCount > 0,
      totalMentions4w: mRow?.total.mentions ?? 0,
      totalTrials4w: mRow?.total.trials ?? 0,
      bestMeanRank4w: null,
      nationalRank: row.rank,
      previousNationalRank: row.previous_rank,
      nationalScore: Number(row.score.toFixed(1)),
      modelCells,
      excerpts: [],
    };
  });
  // 화면에 적는 추천 횟수와 순서가 어긋나 보이지 않게 같은 값으로 정렬한다
  places.sort((x, y) => y.totalMentions4w - x.totalMentions4w);

  const citations: CitationItem[] = [];
  for (const dom of citData.domains ?? []) {
    const rawType = classifySourceType(dom.type, dom.domain);
    const firstUrl = dom.urls?.[0];
    const readableDom = formatReadableDomain(dom.domain);
    citations.push({
      url: firstUrl?.url || `https://${dom.domain}`,
      domain: readableDom,
      title: firstUrl?.title?.trim() || `${readableDom} (${dom.responses}회 인용)`,
      type: rawType,
      typeKo: SOURCE_TYPE_KO[rawType] ?? SOURCE_TYPE_KO.other,
      modelShortLabel: `${dom.models}개 AI`,
    });
  }

  const breakdown = buildSourceBreakdown(citations);
  const staleHeader =
    rankingsRes.staleHeader ?? matrixRes.staleHeader ?? citationsRes.staleHeader ?? null;

  return {
    spec,
    status: places.length > 0 ? "ok" : "empty",
    scope: "national",
    scopeLabel: "전국 업체",
    askedLocality: null,
    regionNameUsed: "전국 공통 브랜드",
    questionText: null,
    questionSlug: null,
    weekStart: rankings.week_start,
    fromWeek4w: matrix.window?.from_week ?? null,
    toWeek4w: matrix.window?.to_week ?? null,
    methodologyVersion: rankings.methodology_version,
    isStaleFallback: Boolean(staleHeader),
    staleAt: staleHeader,
    genrankCategoryUrl: `https://www.genrank.com/ko-kr/c/${encodeURIComponent(spec.key)}`,
    genrankQuestionUrl: null,
    places,
    citations: citations.slice(0, 10),
    sourceBreakdown: breakdown.sourceBreakdown,
    promotionalSharePercent: breakdown.promotionalSharePercent,
  };
}

export async function resolveCategoryForRegion(
  spec: EssentialCategorySpec,
  region: RegionOption,
  allById: Map<string, GenRankRegion>,
  weeks: { regionalWeek: string | null; nationalWeek: string | null }
): Promise<SettlementCategoryPack> {
  try {
    if (!spec.preferNational && region.measuredKeys.includes(spec.key)) {
      return await fetchRegionalQuestionPack(
        spec,
        {
          id: region.id,
          slug: region.slug,
          nameKo: region.nameKo,
          fullNameKo: region.fullNameKo,
        },
        "regional",
        weeks.regionalWeek
      );
    }

    // Check parent sido if sigungu did not measure this leaf
    if (!spec.preferNational && region.parentId) {
      const parentRaw = allById.get(region.parentId);
      if (parentRaw && (parentRaw.leaves ?? []).some((l) => l.key === spec.key)) {
        return await fetchRegionalQuestionPack(
          spec,
          {
            id: parentRaw.id,
            slug: parentRaw.slug,
            nameKo: parentRaw.name_ko,
            fullNameKo: parentRaw.name_ko,
          },
          "parent_regional",
          weeks.regionalWeek
        );
      }
    }

    return await fetchNationalCategoryPack(spec, region.fullNameKo, weeks.nationalWeek);
  } catch (err) {
    const message =
      err instanceof GenRankError
        ? err.retryAfterSeconds
          ? `${err.message} (${err.retryAfterSeconds}초 후 재시도 가능)`
          : err.message
        : "데이터를 불러오는 중 일시적인 문제가 발생했습니다.";

    return {
      spec,
      status: "error",
      scope: "regional",
      scopeLabel: region.nameKo,
      askedLocality: null,
      regionNameUsed: region.fullNameKo,
      questionText: null,
      questionSlug: null,
      weekStart: weeks.regionalWeek,
      fromWeek4w: null,
      toWeek4w: null,
      methodologyVersion: null,
      isStaleFallback: false,
      staleAt: null,
      genrankCategoryUrl: `https://www.genrank.com/ko-kr/r/${encodeURIComponent(region.slug)}`,
      genrankQuestionUrl: null,
      places: [],
      citations: [],
      sourceBreakdown: [],
      promotionalSharePercent: 0,
      errorMessage: message,
    };
  }
}

export async function getNeighborhoodSettlementBundle(
  regionSlug: string,
  profile: HouseholdProfile
): Promise<{
  regions: RegionOption[];
  selectedRegion: RegionOption;
  packs: SettlementCategoryPack[];
  availableExtraSpecs: EssentialCategorySpec[];
  latestWeek: string | null;
}> {
  const [{ regions, allById }, weeks] = await Promise.all([
    getActiveRegions(),
    getLatestCompletedWeeks(),
  ]);

  const selectedRegion =
    regions.find((r) => r.slug === regionSlug) ??
    regions.find((r) => r.slug === "seoul-seongdong") ??
    regions[0];

  const chosenSpecs = selectCategoriesForProfile(profile);
  const chosenKeys = new Set(chosenSpecs.map((s) => s.key));

  const packs = await Promise.all(
    chosenSpecs.map((spec) => resolveCategoryForRegion(spec, selectedRegion, allById, weeks))
  );

  const availableExtraSpecs = ESSENTIAL_CATEGORIES.filter((c) => !chosenKeys.has(c.key));
  const latestWeek =
    packs.find((p) => p.weekStart)?.weekStart ?? weeks.regionalWeek ?? weeks.nationalWeek;

  return {
    regions,
    selectedRegion,
    packs,
    availableExtraSpecs,
    latestWeek,
  };
}

export async function getCategoryDeepDiveBundle(
  regionSlug: string,
  categoryKey: string
): Promise<{
  region: RegionOption;
  pack: SettlementCategoryPack;
  historyWeeks: string[];
  historySeries: Array<{
    entityId: string;
    name: string;
    slug: string;
    weeklyMentions: Array<{ weekStart: string; modelsMentioning: number; bestRank: number | null }>;
  }>;
  rawResponses: Array<{
    modelId: string;
    modelKoName: string;
    shortLabel: string;
    group: "search" | "chat";
    responseText: string | null;
    entities: Array<{ slug: string; name: string; rank: number }>;
    citations: Array<{ url: string; domain: string; title: string; typeKo: string }>;
  }>;
} | null> {
  const [{ regions, allById }, weeks] = await Promise.all([
    getActiveRegions(),
    getLatestCompletedWeeks(),
  ]);

  const region = regions.find((r) => r.slug === regionSlug);
  if (!region) return null;

  const spec: EssentialCategorySpec =
    getCategorySpecByKey(categoryKey) ?? {
      key: categoryKey,
      labelKo: categoryKey,
      shortRoleKo: "동네 생활 업종 상세",
      checkTimingKo: "이사 전후",
      stage: "daily_anchor",
      condition: "always",
      defaultIncluded: false,
    };

  const pack = await resolveCategoryForRegion(spec, region, allById, weeks);

  let historyWeeks: string[] = [];
  const historySeries: Array<{
    entityId: string;
    name: string;
    slug: string;
    weeklyMentions: Array<{ weekStart: string; modelsMentioning: number; bestRank: number | null }>;
  }> = [];
  const rawResponses: Array<{
    modelId: string;
    modelKoName: string;
    shortLabel: string;
    group: "search" | "chat";
    responseText: string | null;
    entities: Array<{ slug: string; name: string; rank: number }>;
    citations: Array<{ url: string; domain: string; title: string; typeKo: string }>;
  }> = [];

  if (pack.questionSlug && (pack.scope === "regional" || pack.scope === "parent_regional")) {
    const targetRegionId =
      pack.scope === "regional"
        ? region.id
        : region.parentId ?? region.id;

    try {
      const [qRes, histRes] = await Promise.all([
        fetchGenRankRaw<GenRankQuestionResultsResponse>(
          `/questions/${encodeURIComponent(pack.questionSlug)}/results?language=ko&region_id=${encodeURIComponent(targetRegionId)}`,
          { expectedWeek: weeks.regionalWeek }
        ),
        fetchGenRankRaw<GenRankQuestionHistoryResponse>(
          `/questions/${encodeURIComponent(pack.questionSlug)}/history?language=ko&region_id=${encodeURIComponent(targetRegionId)}&weeks=8`,
          { expectedWeek: weeks.regionalWeek }
        ),
      ]);

      for (const r of qRes.data.responses ?? []) {
        const mInfo = MODEL_SHORT_INFO[r.model_id] ?? {
          shortLabel: r.model_id,
          koName: r.model_id,
          group: "chat" as const,
          order: 99,
        };
        rawResponses.push({
          modelId: r.model_id,
          modelKoName: mInfo.koName,
          shortLabel: mInfo.shortLabel,
          group: mInfo.group,
          responseText: cleanAiProse(r.response_text) || null,
          entities: listedBusinesses(r.entities),
          citations: (r.citations ?? []).map((c) => {
            const readableDom = formatReadableDomain(c.domain);
            return {
              url: c.url,
              domain: readableDom,
              title: c.title?.trim() || readableDom,
              typeKo: SOURCE_TYPE_KO[classifySourceType(c.type, c.domain)] ?? SOURCE_TYPE_KO.other,
            };
          }),
        });
      }
      rawResponses.sort(
        (a, b) =>
          (MODEL_SHORT_INFO[a.modelId]?.order ?? 99) -
          (MODEL_SHORT_INFO[b.modelId]?.order ?? 99)
      );

      // 예전 모델 버전까지 세면 "7개 AI"처럼 넘치므로 지금 측정하는 AI 기준으로만 센다.
      const currentAiLabels = new Set(
        (qRes.data.models ?? []).map((m) => formatModelShortLabel(m.model_id))
      );
      const weekSet = new Set<string>();
      for (const pt of histRes.data.points ?? []) {
        weekSet.add(pt.week_start);
      }
      historyWeeks = [...weekSet].sort();

      for (const ent of pack.places.slice(0, 6)) {
        const weeklyMentions = historyWeeks.map((wk) => {
          const pts = (histRes.data.points ?? []).filter(
            (p) =>
              p.entity_id === ent.id &&
              p.week_start === wk &&
              p.mentioned &&
              p.model_id !== null &&
              currentAiLabels.has(formatModelShortLabel(p.model_id))
          );
          const mentioningAis = new Set(
            pts.map((p) => formatModelShortLabel(p.model_id as string))
          );
          const ranks = pts.map((p) => p.rank).filter((rk): rk is number => rk !== null);
          return {
            weekStart: wk,
            modelsMentioning: mentioningAis.size,
            bestRank: ranks.length > 0 ? Math.min(...ranks) : null,
          };
        });
        historySeries.push({
          entityId: ent.id,
          name: ent.name,
          slug: ent.slug,
          weeklyMentions,
        });
      }
    } catch {
      // Optional deep-dive enrichment; base pack still renders
    }
  }

  return {
    region,
    pack,
    historyWeeks,
    historySeries,
    rawResponses,
  };
}

export async function getEntityDetailBundle(
  entitySlug: string
): Promise<GenRankEntityOverviewResponse | null> {
  try {
    const weeks = await getLatestCompletedWeeks();
    const { data } = await fetchGenRankRaw<GenRankEntityOverviewResponse>(
      `/entities/${encodeURIComponent(entitySlug)}/overview?language=ko`,
      { expectedWeek: weeks.regionalWeek ?? weeks.nationalWeek }
    );
    return {
      ...data,
      sources: (data.sources ?? []).map((s) => ({
        ...s,
        type: classifySourceType(s.type, s.domain),
        domain: formatReadableDomain(s.domain),
      })),
      co_mentions: (data.co_mentions ?? []).filter((c) => !isNonBusinessName(c.name)),
    };
  } catch {
    return null;
  }
}

export async function getQuestionDetailBundle(questionSlug: string): Promise<{
  question: GenRankQuestionResultsResponse["question"];
  weekStart: string;
  methodologyVersion: string;
  region: RegionOption | null;
  genrankQuestionUrl: string;
  fromWeek4w: string | null;
  toWeek4w: string | null;
  responses: Array<{
    modelId: string;
    modelKoName: string;
    shortLabel: string;
    group: "search" | "chat";
    responseText: string | null;
    entities: Array<{ slug: string; name: string; rank: number }>;
    citations: Array<{ url: string; domain: string; title: string; typeKo: string }>;
  }>;
} | null> {
  try {
    const [{ regions, allById }, weeks] = await Promise.all([
      getActiveRegions(),
      getLatestCompletedWeeks(),
    ]);

    let regionOption: RegionOption | null = null;
    let regionIdParam = "";

    const doubleDashIdx = questionSlug.indexOf("--");
    if (doubleDashIdx > 0) {
      const regSlug = questionSlug.slice(doubleDashIdx + 2);
      regionOption = regions.find((r) => r.slug === regSlug) ?? null;
      if (regionOption) {
        regionIdParam = `&region_id=${encodeURIComponent(regionOption.id)}`;
      } else {
        for (const rawReg of allById.values()) {
          if (rawReg.slug === regSlug) {
            regionIdParam = `&region_id=${encodeURIComponent(rawReg.id)}`;
            break;
          }
        }
      }
    }

    const expectedWeek = regionIdParam ? weeks.regionalWeek : weeks.nationalWeek;
    const { data } = await fetchGenRankRaw<GenRankQuestionResultsResponse>(
      `/questions/${encodeURIComponent(questionSlug)}/results?language=ko${regionIdParam}`,
      { expectedWeek }
    );

    const responses = (data.responses ?? []).map((r) => {
      const mInfo = MODEL_SHORT_INFO[r.model_id] ?? {
        shortLabel: r.model_id.split("/").pop() ?? r.model_id,
        koName: r.model_id,
        group: r.model_id.startsWith("serpapi/") ? ("search" as const) : ("chat" as const),
        order: 99,
      };
      return {
        modelId: r.model_id,
        modelKoName: mInfo.koName,
        shortLabel: mInfo.shortLabel,
        group: mInfo.group,
        responseText: cleanAiProse(r.response_text) || null,
        entities: listedBusinesses(r.entities),
        citations: (r.citations ?? []).map((c) => {
          const readableDom = formatReadableDomain(c.domain);
          return {
            url: c.url,
            domain: readableDom,
            title: c.title?.trim() || readableDom,
            typeKo: SOURCE_TYPE_KO[classifySourceType(c.type, c.domain)] ?? SOURCE_TYPE_KO.other,
          };
        }),
      };
    });

    responses.sort(
      (a, b) =>
        (MODEL_SHORT_INFO[a.modelId]?.order ?? 99) -
        (MODEL_SHORT_INFO[b.modelId]?.order ?? 99)
    );

    return {
      question: data.question,
      weekStart: data.week_start,
      methodologyVersion: data.methodology_version,
      region: regionOption,
      genrankQuestionUrl: `https://www.genrank.com/ko-kr/q/${encodeURIComponent(data.question.slug)}`,
      fromWeek4w: data.cells_4w?.from_week ?? null,
      toWeek4w: data.cells_4w?.to_week ?? null,
      responses,
    };
  } catch {
    return null;
  }
}
