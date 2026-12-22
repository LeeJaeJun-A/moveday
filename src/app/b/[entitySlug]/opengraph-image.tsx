import { getEntityDetailBundle } from "@/lib/genrank";
import { OG_SIZE, renderOgImage } from "@/lib/og-layout";

export const size = OG_SIZE;
export const contentType = "image/png";

export default async function EntityOgImage({
  params,
}: {
  params: Promise<{ entitySlug: string }>;
}) {
  const { entitySlug } = await params;
  const decodedSlug = decodeURIComponent(entitySlug);
  const overview = await getEntityDetailBundle(decodedSlug);
  const regionName = overview?.entity.region?.name_ko;
  const name = overview?.entity.name ?? decodedSlug;
  const score = overview?.entity.score_summary;

  return renderOgImage({
    title: regionName ? `${regionName} ${name}` : name,
    description: score
      ? `최근 4주 동안 AI에게 ${score.trials_4w}번 물었더니 ${score.mentions_4w}번 추천했어요.`
      : "AI가 어떤 질문에 추천했는지 모았어요.",
    weekStart: overview?.meta.week_start,
  });
}
