import { ImageResponse } from "next/og";
import { getCategorySpecByKey } from "@/lib/categories";
import { getActiveRegions, getLatestCompletedWeeks } from "@/lib/genrank";
import { loadKoreanOgFont } from "@/lib/og-font";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function CategoryOgImage({
  params,
}: {
  params: Promise<{ regionSlug: string; categoryKey: string }>;
}) {
  const { regionSlug, categoryKey } = await params;
  const [{ regions }, weeks, fonts] = await Promise.all([
    getActiveRegions(),
    getLatestCompletedWeeks(),
    loadKoreanOgFont(),
  ]);
  const region = regions.find((r) => r.slug === regionSlug);
  const spec = getCategorySpecByKey(categoryKey);
  const regionLabel = region?.fullNameKo ?? "지역";
  const catLabel = spec?.labelKo ?? categoryKey;
  const weekLabel = weeks.regionalWeek ?? "최신 주간";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#f5f6f8",
          color: "#14181f",
          padding: "64px 72px",
          border: "16px solid #eef1f5",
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
                backgroundColor: "#066a4e",
                color: "#f7f9fb",
                padding: "6px 16px",
                fontSize: 22,
                fontWeight: 700,
                borderRadius: 6,
              }}
            >
              6개 AI 답변 원문 대조
            </span>
          </div>
          <span style={{ fontSize: 22, color: "#666259", fontWeight: 700 }}>
            {`${weekLabel} 측정 / 출처: GenRank.com`}
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ display: "flex", fontSize: 54, fontWeight: 700, lineHeight: 1.2 }}>
            {`${regionLabel} ${catLabel}`}
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "#3d3b36", lineHeight: 1.4 }}>
            네이버 AI 브리핑·AI탭·구글 AI 개요·ChatGPT·Claude·Gemini 추천 후보, 주간 추이 및 인용 출처 원문 비교
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: "2px solid #d7d1c4",
            paddingTop: "24px",
            fontSize: 22,
            color: "#3d3b36",
            fontWeight: 700,
          }}
        >
          <span>{spec?.shortRoleKo ?? "동네 생활 필수 업종"}</span>
          <span>데이터 출처: GenRank.com 한국어 지역 지수</span>
        </div>
      </div>
    ),
    { ...size, ...(fonts.length > 0 ? { fonts } : {}) }
  );
}
