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
          backgroundColor: "#fdfeff",
          borderTop: "12px solid #1b56db",
          color: "#101828",
          padding: "64px 80px 68px",
          fontFamily: fonts.length > 0 ? "NotoSansKR" : "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 40, fontWeight: 700, color: "#1647b8" }}>이사날</div>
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
          <div style={{ display: "flex", fontSize: 32, color: "#263449", lineHeight: 1.4, wordBreak: "keep-all" }}>
            {description}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#4a5a73" }}>
          {`출처: GenRank.com${weekStart ? ` (${weekStart} 기준)` : ""}`}
        </div>
      </div>
    ),
    { ...OG_SIZE, ...(fonts.length > 0 ? { fonts } : {}) }
  );
}
