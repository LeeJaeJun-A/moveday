import { ImageResponse } from "next/og";
import { getEntityDetailBundle } from "@/lib/genrank";
import { loadKoreanOgFont } from "@/lib/og-font";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function EntityOgImage({
  params,
}: {
  params: Promise<{ entitySlug: string }>;
}) {
  const { entitySlug } = await params;
  const decodedSlug = decodeURIComponent(entitySlug);
  const [overview, fonts] = await Promise.all([
    getEntityDetailBundle(decodedSlug),
    loadKoreanOgFont(),
  ]);

  const regionName = overview?.entity.region?.name_ko ?? "";
  const placeName = overview?.entity.name ?? decodedSlug;
  const headline = regionName ? `${regionName} ${placeName}` : placeName;
  const inclusion = overview?.entity.score_summary
    ? `4주 포함률 ${Math.round(overview.entity.score_summary.inclusion_rate_4w * 100)}% (${overview.entity.score_summary.mentions_4w}/${overview.entity.score_summary.trials_4w}회)`
    : "6개 AI 검색 언급 기록";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#f6f4ee",
          color: "#171614",
          padding: "64px 72px",
          border: "16px solid #ede9df",
          fontFamily: fonts.length > 0 ? "NotoSansKR" : "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "3px solid #171614",
            paddingBottom: "22px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <span style={{ fontSize: 40, fontWeight: 700 }}>이사날</span>
            <span
              style={{
                backgroundColor: "#bd4322",
                color: "#fdf9f6",
                padding: "6px 16px",
                fontSize: 22,
                fontWeight: 700,
                borderRadius: 6,
              }}
            >
              동네 후보 기록
            </span>
          </div>
          <span style={{ fontSize: 22, color: "#666259", fontWeight: 700 }}>
            출처: GenRank.com
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ display: "flex", fontSize: 54, fontWeight: 700, lineHeight: 1.2 }}>
            {headline}
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "#3d3b36", lineHeight: 1.4 }}>
            AI 측정 질문별 언급 내역, 함께 비교된 동네 경쟁 후보 및 인용 출처 도메인 분석
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: "2px solid #d7d1c4",
            paddingTop: "24px",
            fontSize: 22,
            color: "#1c5c47",
            fontWeight: 700,
          }}
        >
          <span>{inclusion}</span>
          <span style={{ color: "#3d3b36" }}>이사날 × GenRank.com API v2</span>
        </div>
      </div>
    ),
    { ...size, ...(fonts.length > 0 ? { fonts } : {}) }
  );
}
