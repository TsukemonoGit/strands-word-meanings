import type { WordEntry } from './types';

export const HISTORY_KEY = 'strands-meaning:history:v1';
export const KNOWN_KEY = 'strands-meaning:known-words:v1';
export const KNOWN_WORDS_LIMIT = 500;
export const HISTORY_LIMIT = 200;

export function isWordKnown(known: WordEntry[], term: string): boolean {
  return known.some((entry) => entry.term === term);
}

export interface MarkWordKnownResult {
  history: WordEntry[];
  known: WordEntry[];
  moved: WordEntry | null;
}

/**
 * 単語帳の単語を「覚えた単語」へ移す。
 *
 * 履歴に無い単語（別タブで既に移動済みなど）の場合は何も変更せず moved を null で返す。
 */
export function markWordKnown(
  history: WordEntry[],
  known: WordEntry[],
  term: string,
  limit = KNOWN_WORDS_LIMIT,
): MarkWordKnownResult {
  const moved = history.find((entry) => entry.term === term) ?? null;
  if (!moved) {
    return { history, known, moved: null };
  }
  const nextHistory = history.filter((entry) => entry.term !== term);
  const nextKnown = [moved, ...known.filter((entry) => entry.term !== term)].slice(0, limit);
  return { history: nextHistory, known: nextKnown, moved };
}

/** 覚えた単語から指定した単語を削除する（次回見つけたときはまたカードを表示する）。 */
export function removeKnownWord(known: WordEntry[], term: string): WordEntry[] {
  return known.filter((entry) => entry.term !== term);
}

export interface RestoreKnownWordResult {
  history: WordEntry[];
  known: WordEntry[];
  restored: WordEntry | null;
}

/**
 * 「覚えてない」単語を覚えた単語から外し、履歴の先頭へ戻す。
 *
 * 履歴に戻すことで単語帳からすぐ見返せ、次回見つけたときもまたカードを表示する。
 * 既に覚えた単語に無い場合は何も変更せず restored を null で返す。
 */
export function restoreKnownWord(
  known: WordEntry[],
  history: WordEntry[],
  term: string,
  limit = HISTORY_LIMIT,
): RestoreKnownWordResult {
  const restored = known.find((entry) => entry.term === term) ?? null;
  if (!restored) {
    return { history, known, restored: null };
  }
  const nextKnown = known.filter((entry) => entry.term !== term);
  const nextHistory = [restored, ...history.filter((entry) => entry.term !== term)].slice(0, limit);
  return { history: nextHistory, known: nextKnown, restored };
}
