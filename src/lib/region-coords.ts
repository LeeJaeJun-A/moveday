import type { MoveDistance, RegionOption } from "./types";

// 전국 75개 활성 측정 시·군·구 중심 좌표 (시·구청/중심 상권 기준 위·경도)
export const REGION_COORDS: Record<string, [number, number]> = {
  // 서울 (25)
  "seoul-dobong": [37.6688, 127.0471],
  "seoul-dongdaemun": [37.5744, 127.0396],
  "seoul-dongjak": [37.5124, 126.9393],
  "seoul-eunpyeong": [37.6027, 126.9291],
  "seoul-gangbuk": [37.6396, 127.0257],
  "seoul-gangdong": [37.5301, 127.1238],
  "seoul-gangnam": [37.5172, 127.0473],
  "seoul-gangseo": [37.551, 126.8495],
  "seoul-geumcheon": [37.4569, 126.8955],
  "seoul-guro": [37.4954, 126.8874],
  "seoul-gwanak": [37.4784, 126.9516],
  "seoul-gwangjin": [37.5385, 127.0823],
  "seoul-jongno": [37.5735, 126.979],
  "seoul-jung": [37.5641, 126.9979],
  "seoul-jungnang": [37.6066, 127.0927],
  "seoul-mapo": [37.5663, 126.9019],
  "seoul-nowon": [37.6542, 127.0568],
  "seoul-seocho": [37.4837, 127.0324],
  "seoul-seodaemun": [37.5791, 126.9368],
  "seoul-seongbuk": [37.5894, 127.0167],
  "seoul-seongdong": [37.5633, 127.0371],
  "seoul-songpa": [37.5145, 127.1059],
  "seoul-yangcheon": [37.517, 126.8664],
  "seoul-yeongdeungpo": [37.5264, 126.8962],
  "seoul-yongsan": [37.5326, 126.9906],

  // 경기·인천 (21)
  incheon: [37.4563, 126.7052],
  "incheon-bupyeong": [37.507, 126.7219],
  "incheon-songdo": [37.3947, 126.651],
  "gg-ansan": [37.3219, 126.8309],
  "gg-anyang": [37.3943, 126.9568],
  "gg-bucheon": [37.5034, 126.766],
  "gg-bundang": [37.3827, 127.1189],
  "gg-dongtan": [37.2006, 127.0977],
  "gg-gimpo": [37.6152, 126.7156],
  "gg-gunpo": [37.3617, 126.9352],
  "gg-guri": [37.5943, 127.1296],
  "gg-gwangmyeong": [37.4786, 126.8646],
  "gg-hanam": [37.5393, 127.2149],
  "gg-ilsan": [37.6584, 126.772],
  "gg-namyangju": [37.636, 127.2165],
  "gg-paju": [37.7599, 126.7802],
  "gg-pyeongtaek": [36.9921, 127.1129],
  "gg-siheung": [37.3801, 126.803],
  "gg-suwon": [37.2636, 127.0286],
  "gg-uijeongbu": [37.7381, 127.0337],
  "gg-yongin": [37.2411, 127.1776],

  // 부산·울산·경남 (8)
  busan: [35.1796, 129.0756],
  "busan-haeundae": [35.1631, 129.1636],
  "busan-seomyeon": [35.1578, 129.0592],
  ulsan: [35.5384, 129.3114],
  changwon: [35.228, 128.6811],
  gimhae: [35.2285, 128.8894],
  jinju: [35.18, 128.1076],
  yangsan: [35.335, 129.0372],

  // 대구·경북 (4)
  daegu: [35.8714, 128.6014],
  "daegu-suseong": [35.8582, 128.6306],
  gumi: [36.1195, 128.3446],
  pohang: [36.019, 129.3435],

  // 대전·세종·충청 (6)
  daejeon: [36.3504, 127.3845],
  "daejeon-dunsan": [36.3518, 127.378],
  sejong: [36.48, 127.289],
  asan: [36.7898, 127.0018],
  cheonan: [36.8151, 127.1139],
  cheongju: [36.6424, 127.489],

  // 광주·전라 (7)
  gwangju: [35.1595, 126.8526],
  "gwangju-sangmu": [35.1525, 126.8514],
  iksan: [35.9483, 126.9576],
  jeonju: [35.8242, 127.148],
  mokpo: [34.8118, 126.3922],
  suncheon: [34.9506, 127.4872],
  yeosu: [34.7604, 127.6622],

  // 강원·제주 (4)
  chuncheon: [37.8813, 127.7298],
  gangneung: [37.7519, 128.8761],
  wonju: [37.3422, 127.9202],
  jeju: [33.4996, 126.5312],
};

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// 도심 도로 우회 계수(1.28) 반영 예상 이동 거리(km)
export function estimateRoadDistanceKm(
  fromSlug: string | null | undefined,
  toSlug: string
): number | null {
  if (!fromSlug) return null;
  if (fromSlug === toSlug) return 4; // 동일 시·군·구 내부 평균 이사 거리 약 4km
  const c1 = REGION_COORDS[fromSlug];
  const c2 = REGION_COORDS[toSlug];
  if (!c1 || !c2) return null;
  const straight = haversineKm(c1[0], c1[1], c2[0], c2[1]);
  return Math.max(5, Math.round(straight * 1.28));
}

export function distanceKmToTier(km: number): MoveDistance {
  if (km <= 10) return "same_district";
  if (km <= 35) return "same_city";
  return "intercity";
}

export function findNearestRegion(
  lat: number,
  lng: number,
  regions: RegionOption[]
): { region: RegionOption; distanceKm: number } | null {
  let best: { region: RegionOption; distanceKm: number } | null = null;
  for (const r of regions) {
    const coords = REGION_COORDS[r.slug];
    if (!coords) continue;
    const dist = haversineKm(lat, lng, coords[0], coords[1]);
    if (!best || dist < best.distanceKm) {
      best = { region: r, distanceKm: Number(dist.toFixed(1)) };
    }
  }
  return best;
}
