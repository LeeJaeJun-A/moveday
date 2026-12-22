import React from "react";
import { ImageResponse } from "next/og";
import { loadKoreanOgFont } from "./og-font";

export const OG_SIZE = { width: 1200, height: 630 };

export async function renderOgImage(params: {
  title: string;
  description: string;
  weekStart?: string | null;
}): Promise<ImageResponse> {
  const fonts = await loadKoreanOgFont();
  const { title, description, weekStart } = params;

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
          padding: "72px 80px",
          fontFamily: fonts.length > 0 ? "NotoSansKR" : "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 40, fontWeight: 700 }}>이사날</div>
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div
            style={{
              display: "flex",
              fontSize: title.length > 22 ? 58 : 70,
              fontWeight: 700,
              lineHeight: 1.25,
              wordBreak: "keep-all",
            }}
          >
            {title}
          </div>
          <div style={{ display: "flex", fontSize: 32, color: "#2f3744", lineHeight: 1.4, wordBreak: "keep-all" }}>
            {description}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#525c6b" }}>
          {`출처: GenRank.com${weekStart ? ` (${weekStart} 기준)` : ""}`}
        </div>
      </div>
    ),
    { ...OG_SIZE, ...(fonts.length > 0 ? { fonts } : {}) }
  );
}
