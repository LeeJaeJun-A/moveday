import type { EvaluatedPlace, SettlementCategoryPack } from "./types";

// 추천 근거를 한 문장으로. 전국 업체는 4주 누적만 있으므로 "이번 주"라고 쓰지 않는다.
export function describeMentions(place: EvaluatedPlace): string {
  const aiCount = place.modelCells.length;
  if (place.modelsThisWeekCount === null) {
    return `최근 4주 동안 AI에게 ${place.totalTrials4w}번 물었더니 ${place.totalMentions4w}번 추천했어요`;
  }
  if (place.modelsThisWeekCount > 0) {
    return `이번 주 AI ${aiCount}곳 중 ${place.modelsThisWeekCount}곳이 추천했어요`;
  }
  return `이번 주엔 없고, 최근 4주 동안 AI ${place.activeModels4wCount}곳이 추천했어요`;
}

export function describeQuestion(pack: SettlementCategoryPack): string {
  return pack.questionText
    ? `AI에게 “${pack.questionText}”라고 물었어요`
    : "전국에서 많이 추천받은 업체예요";
}

// 추천한 AI 이름을 짧게 이어 보여준다. 이번 주 추천이 있으면 이번 주 기준, 없으면 최근 4주 기준.
export function listMentioningAis(place: EvaluatedPlace): string | null {
  const cells =
    place.modelsThisWeekCount !== null && place.modelsThisWeekCount > 0
      ? place.modelCells.filter((c) => c.rankThisWeek !== null)
      : place.modelCells.filter((c) => c.mentions4w > 0);
  const labels = Array.from(new Set(cells.map((c) => c.shortLabel)));
  return labels.length > 0 ? labels.join(" · ") : null;
}
