import { OG_SIZE, renderOgImage } from "@/lib/og-layout";

export const alt = "이사날, 이사 비용부터 동네 병원까지 (출처: GenRank.com)";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function RootOgImage() {
  return renderOgImage({
    title: "이사 비용부터 동네 병원까지",
    description: "날짜마다 달라지는 이사 비용을 비교하고, 새 동네 병원과 업체도 미리 골라두세요.",
  });
}
