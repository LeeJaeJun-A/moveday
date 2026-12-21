import { ImageResponse } from "next/og";
import { getActiveRegions, getLatestCompletedWeeks } from "@/lib/genrank";
import { loadKoreanOgFont } from "@/lib/og-font";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function RegionOgImage({
  params,
}: {
  params: Promise<{ regionSlug: string }>;
}) {
  const { regionSlug } = await params;
  const [{ regions }, weeks, fonts] = await Promise.all([
    getActiveRegions(),
    getLatestCompletedWeeks(),
    loadKoreanOgFont(),
  ]);
  const region = regions.find((r) => r.slug === regionSlug);
  const name = region?.fullNameKo ?? "새 동네";
  const leafCount = region?.publishedLeafCount ?? 24;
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
                backgroundColor: "#14181f",
                color: "#f7f9fb",
                padding: "6px 16px",
                fontSize: 22,
                fontWeight: 700,
                borderRadius: 6,
              }}
            >
              {`${name} 전입 대장`}
            </span>
          </div>
          <span style={{ fontSize: 22, color: "#666259", fontWeight: 700 }}>
            {`${weekLabel} 측정 / 출처: GenRank.com`}
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ display: "flex", fontSize: 54, fontWeight: 700, lineHeight: 1.2 }}>
            {`${name} 이사 정착표와`}
          </div>
          <div style={{ display: "flex", fontSize: 54, fontWeight: 700, lineHeight: 1.2 }}>
            부대비용 계산서
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 26,
              color: "#3d3b36",
              lineHeight: 1.4,
              marginTop: "8px",
            }}
          >
            포장이사·입주청소 손없는날 예산 계산 및 병원·정비소·동물병원 6개 AI 교차 언급 대조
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
          <span>{`로컬 실측 ${leafCount}개 업종 수록`}</span>
          <span style={{ color: "#3d3b36" }}>
            네이버 AI / 구글 AI / ChatGPT / Claude / Gemini
          </span>
        </div>
      </div>
    ),
    { ...size, ...(fonts.length > 0 ? { fonts } : {}) }
  );
}
