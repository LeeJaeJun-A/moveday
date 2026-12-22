import { getCategorySpecByKey } from "@/lib/categories";
import { getActiveRegions, getLatestCompletedWeeks } from "@/lib/genrank";
import { OG_SIZE, renderOgImage } from "@/lib/og-layout";

export const size = OG_SIZE;
export const contentType = "image/png";

export default async function CategoryOgImage({
  params,
}: {
  params: Promise<{ regionSlug: string; categoryKey: string }>;
}) {
  const { regionSlug, categoryKey } = await params;
  const [{ regions }, weeks] = await Promise.all([getActiveRegions(), getLatestCompletedWeeks()]);
  const regionLabel = regions.find((r) => r.slug === regionSlug)?.fullNameKo ?? "우리 동네";
  const catLabel = getCategorySpecByKey(categoryKey)?.labelKo ?? categoryKey;

  return renderOgImage({
    title: `${regionLabel} ${catLabel}, AI는 어디를 추천했을까요?`,
    description: "네이버, 구글, ChatGPT, Claude, Gemini의 답변을 모았어요.",
    weekStart: weeks.regionalWeek,
  });
}
