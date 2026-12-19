import type { UntranslatedWord } from './types';

export const UNTRANSLATED_KEY = 'strands-meaning:untranslated:v1';
export const UNTRANSLATED_LIMIT = 200;

/**
 * 訳を表示していない単語を先頭へ追加する。
 *
 * 同じ単語を何度も見つけても重複させず、最後に見つけた日時へ更新する。
 */
export function addUntranslatedWord(
  list: UntranslatedWord[],
  entry: UntranslatedWord,
  limit = UNTRANSLATED_LIMIT,
): UntranslatedWord[] {
  return [entry, ...list.filter((item) => item.term !== entry.term)].slice(0, limit);
}

/** 未翻訳リストから指定した単語を削除する。 */
export function removeUntranslatedWord(
  list: UntranslatedWord[],
  term: string,
): UntranslatedWord[] {
  return list.filter((item) => item.term !== term);
}
