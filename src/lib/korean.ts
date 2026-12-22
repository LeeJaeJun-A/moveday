// 받침에 따라 조사를 고른다. 한글이 아닌 글자로 끝나면 받침이 없는 것으로 본다.
function finalConsonant(word: string): number {
  const code = word.trim().charCodeAt(word.trim().length - 1) - 0xac00;
  return code >= 0 && code <= 11171 ? code % 28 : 0;
}

const RIEUL = 8;

export function withRo(word: string): string {
  const jong = finalConsonant(word);
  return `${word}${jong === 0 || jong === RIEUL ? "로" : "으로"}`;
}

export function withEun(word: string): string {
  return `${word}${finalConsonant(word) === 0 ? "는" : "은"}`;
}

export function withIeyo(word: string): string {
  return `${word}${finalConsonant(word) === 0 ? "예요" : "이에요"}`;
}
