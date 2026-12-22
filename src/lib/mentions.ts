import type { EvaluatedPlace, SettlementCategoryPack } from "./types";

// 카드에서는 한눈에 읽히도록 짧게, 전국 데이터는 4주 누적 횟수로 표시한다.
export function describeMentions(place: EvaluatedPlace): string {
  const aiCount = place.modelCells.length;
  if (place.modelsThisWeekCount === null) {
    return `최근 4주 ${place.totalMentions4w}번 추천`;
  }
  if (place.modelsThisWeekCount > 0) {
    return `AI ${aiCount}곳 중 ${place.modelsThisWeekCount}곳 추천`;
  }
  return `최근 4주 AI ${place.activeModels4wCount}곳 추천`;
}

export function describeQuestion(pack: SettlementCategoryPack): string {
  return pack.questionText
    ? `AI에게 “${pack.questionText}”라고 물었어요`
    : "전국에서 많이 추천받은 업체예요";
}

// 추천한 AI 이름을 쉼표로 짧게 이어 보여준다.
export function listMentioningAis(place: EvaluatedPlace): string | null {
  const cells =
    place.modelsThisWeekCount !== null && place.modelsThisWeekCount > 0
      ? place.modelCells.filter((c) => c.rankThisWeek !== null)
      : place.modelCells.filter((c) => c.mentions4w > 0);
  const labels = Array.from(new Set(cells.map((c) => c.shortLabel)));
  return labels.length > 0 ? labels.join(", ") : null;
}
