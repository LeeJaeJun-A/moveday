import { getQuestionDetailBundle } from "@/lib/genrank";
import { OG_SIZE, renderOgImage } from "@/lib/og-layout";

export const size = OG_SIZE;
export const contentType = "image/png";

export default async function QuestionOgImage({
  params,
}: {
  params: Promise<{ questionSlug: string }>;
}) {
  const { questionSlug } = await params;
  const decoded = decodeURIComponent(questionSlug);
  const bundle = await getQuestionDetailBundle(decoded);

  return renderOgImage({
    title: `“${bundle?.question.text ?? decoded}”`,
    description: "네이버, 구글, ChatGPT, Claude, Gemini에 똑같이 물어봤어요.",
    weekStart: bundle?.weekStart,
  });
}
