import { getActiveRegions, getLatestCompletedWeeks } from "@/lib/genrank";
import { withRo } from "@/lib/korean";
import { OG_SIZE, renderOgImage } from "@/lib/og-layout";

export const size = OG_SIZE;
export const contentType = "image/png";

export default async function RegionOgImage({
  params,
}: {
  params: Promise<{ regionSlug: string }>;
}) {
  const { regionSlug } = await params;
  const [{ regions }, weeks] = await Promise.all([getActiveRegions(), getLatestCompletedWeeks()]);
  const name = regions.find((r) => r.slug === regionSlug)?.fullNameKo ?? "새 동네";

  return renderOgImage({
    title: `${withRo(name)} 이사, 얼마나 들까요?`,
    description: "손없는날과 주말을 피하면 얼마나 아끼는지, 동네 병원은 어디가 많이 추천받는지 확인하세요.",
    weekStart: weeks.regionalWeek,
  });
}
