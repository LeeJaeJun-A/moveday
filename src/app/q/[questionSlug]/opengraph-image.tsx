import { ImageResponse } from "next/og";
import { getQuestionDetailBundle } from "@/lib/genrank";
import { loadKoreanOgFont } from "@/lib/og-font";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function QuestionOgImage({
  params,
}: {
  params: Promise<{ questionSlug: string }>;
}) {
  const { questionSlug } = await params;
  const decoded = decodeURIComponent(questionSlug);
  const [bundle, fonts] = await Promise.all([
    getQuestionDetailBundle(decoded),
    loadKoreanOgFont(),
  ]);

  const qText = bundle?.question.text ?? decoded;
  const weekLabel = bundle?.weekStart ?? "최신 주간";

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
            borderBottom: "2px solid #dfe4ec",
            paddingBottom: "22px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <span
              style={{
                backgroundColor: "#14181f",
                color: "#f7f9fb",
                padding: "6px 14px",
                fontSize: 24,
                fontWeight: 700,
                borderRadius: 8,
              }}
            >
              M
            </span>
            <span style={{ fontSize: 38, fontWeight: 700 }}>이사날</span>
            <span
              style={{
                backgroundColor: "#eaf8f3",
                color: "#066a4e",
                padding: "6px 14px",
                fontSize: 20,
                fontWeight: 700,
                borderRadius: 6,
              }}
            >
              6개 AI 질문 원문 대조
            </span>
          </div>
          <span style={{ fontSize: 22, color: "#525c6b", fontWeight: 700 }}>
            {`${weekLabel} 측정 / 출처: GenRank.com`}
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ display: "flex", fontSize: 52, fontWeight: 700, lineHeight: 1.24 }}>
            {`“${qText}”`}
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "#2f3744", lineHeight: 1.4 }}>
            네이버 AI 브리핑·네이버 AI탭·구글 AI 개요·ChatGPT·Claude·Gemini 실제 답변 원문 및 인용 출처 비교
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: "2px solid #dfe4ec",
            paddingTop: "24px",
            fontSize: 22,
            color: "#525c6b",
            fontWeight: 700,
          }}
        >
          <span>검색 AI 3종 + 대화형 AI 3종 교차 비교</span>
          <span>데이터 출처: GenRank.com API v2</span>
        </div>
      </div>
    ),
    { ...size, ...(fonts.length > 0 ? { fonts } : {}) }
  );
}
