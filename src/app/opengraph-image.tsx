import { ImageResponse } from "next/og";
import { loadKoreanOgFont } from "@/lib/og-font";

export const alt = "이사날 — 새 동네 이사 정착표와 부대비용 계산기 (출처: GenRank.com)";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function RootOgImage() {
  const fonts = await loadKoreanOgFont();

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
            <span style={{ fontSize: 42, fontWeight: 700 }}>이사날</span>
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
              전입 정착 대장
            </span>
          </div>
          <span style={{ fontSize: 22, color: "#666259", fontWeight: 700 }}>
            출처: GenRank.com API v2
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ display: "flex", fontSize: 56, fontWeight: 700, lineHeight: 1.2 }}>
            새 동네 이사 전후 2주,
          </div>
          <div style={{ display: "flex", fontSize: 56, fontWeight: 700, lineHeight: 1.2 }}>
            우리 집 생활 인프라 정착표
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 26,
              color: "#3d3b36",
              lineHeight: 1.4,
              marginTop: "10px",
            }}
          >
            음력 손없는날 이사 비용 계산부터 전국 75개 지역 병원·청소·정비소 6개 AI 교차 언급 대조까지
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "18px",
            borderTop: "2px solid #d7d1c4",
            paddingTop: "24px",
            fontSize: 22,
            color: "#3d3b36",
            fontWeight: 700,
          }}
        >
          <span>전국 75개 시·군·구</span>
          <span>/</span>
          <span>6개 AI 검색·대화형 교차 검증</span>
          <span>/</span>
          <span>캘린더(.ics) & 냉장고 부착 시트</span>
        </div>
      </div>
    ),
    { ...size, ...(fonts.length > 0 ? { fonts } : {}) }
  );
}
