import type { WordEntry } from './types';

export const HISTORY_KEY = 'strands-meaning:history:v1';
export const KNOWN_KEY = 'strands-meaning:known-words:v1';
export const KNOWN_WORDS_LIMIT = 500;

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

/** 「覚えた単語」から外して、次に見つけたときはまたカードを表示できるようにする。 */
export function unmarkWordKnown(known: WordEntry[], term: string): WordEntry[] {
  return known.filter((entry) => entry.term !== term);
}
