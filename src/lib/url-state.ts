import { getDefaultMoveDate } from "./moving-calculator";
import type { HouseholdProfile, MoveDistance, MoveType } from "./types";

export const DEFAULT_REGION_SLUG = "seoul-seongdong";

export function parseProfileFromSearchParams(
  sp: Record<string, string | string[] | undefined>
): {
  profile: HouseholdProfile;
  picks: Record<string, string>;
} {
  const getOne = (k: string): string | undefined => {
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };

  const fromRegionSlug = getOne("from")?.trim() || null;
  const rawDate = getOne("date");
  const moveDate =
    rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getDefaultMoveDate();

  const rawPy = Number.parseInt(getOne("py") ?? "24", 10);
  const allowedPy = [10, 18, 24, 34, 42];
  const areaPyeong = allowedPy.includes(rawPy) ? rawPy : 24;

  const rawType = getOne("type");
  const moveType: MoveType =
    rawType === "semi" || rawType === "studio" || rawType === "full" ? rawType : "full";

  const rawDist = getOne("dist");
  const distance: MoveDistance =
    rawDist === "same_district" || rawDist === "intercity" || rawDist === "same_city"
      ? rawDist
      : "same_city";

  const floorLadder = getOne("ladder") ? getOne("ladder") === "1" : areaPyeong >= 18;
  const moveInCleaning = getOne("clean") ? getOne("clean") === "1" : true;

  const rawAc = Number.parseInt(getOne("ac") ?? "1", 10);
  const acInstallCount = [0, 1, 2].includes(rawAc) ? rawAc : 1;

  const hasKids = getOne("kids") === "1";
  const hasPets = getOne("pets") === "1";
  const hasCar = getOne("car") ? getOne("car") === "1" : true;

  const picks: Record<string, string> = {};
  const rawPicks = getOne("picks");
  if (rawPicks) {
    for (const pair of rawPicks.split(",")) {
      const idx = pair.indexOf(":");
      if (idx > 0) {
        const k = pair.slice(0, idx).trim();
        const v = pair.slice(idx + 1).trim();
        if (k && v) picks[k] = v;
      }
    }
  }

  return {
    profile: {
      fromRegionSlug,
      moveDate,
      areaPyeong,
      moveType,
      distance,
      floorLadder,
      moveInCleaning,
      acInstallCount,
      hasKids,
      hasPets,
      hasCar,
    },
    picks,
  };
}

export function buildProfileQueryString(
  profile: HouseholdProfile,
  picks: Record<string, string> = {}
): string {
  const params = new URLSearchParams();
  if (profile.fromRegionSlug) {
    params.set("from", profile.fromRegionSlug);
  }
  params.set("date", profile.moveDate);
  params.set("py", String(profile.areaPyeong));
  params.set("type", profile.moveType);
  params.set("dist", profile.distance);
  params.set("ladder", profile.floorLadder ? "1" : "0");
  params.set("clean", profile.moveInCleaning ? "1" : "0");
  params.set("ac", String(profile.acInstallCount));
  if (profile.hasKids) params.set("kids", "1");
  if (profile.hasPets) params.set("pets", "1");
  params.set("car", profile.hasCar ? "1" : "0");

  const pickEntries = Object.entries(picks)
    .filter(([k, v]) => Boolean(k && v))
    .map(([k, v]) => `${k}:${v}`);
  if (pickEntries.length > 0) {
    params.set("picks", pickEntries.join(","));
  }

  return params.toString();
}
