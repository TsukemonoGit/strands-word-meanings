import { describe, expect, it } from 'vitest';
import type { WordEntry } from '../lib/types';
import {
  isWordKnown,
  markWordKnown,
  removeKnownWord,
  restoreKnownWord,
} from '../lib/wordbook';

function makeEntry(word: string, lookedUpAt = 1): WordEntry {
  return {
    displayWord: word.toUpperCase(),
    term: word.toLowerCase(),
    senses: [],
    source: 'none',
    kind: 'theme',
    lookedUpAt,
  };
}

describe('単語帳の「覚えた単語」', () => {
  it('履歴から単語を外して覚えた単語の先頭へ移す', () => {
    const history = [makeEntry('lest', 3), makeEntry('geese', 2)];
    const known = [makeEntry('geese', 1)];

    const result = markWordKnown(history, known, 'lest');

    expect(result.moved?.term).toBe('lest');
    expect(result.history.map((item) => item.term)).toEqual(['geese']);
    expect(result.known.map((item) => item.term)).toEqual(['lest', 'geese']);
    expect(isWordKnown(result.known, 'lest')).toBe(true);
  });

  it('履歴に無い単語は何も変更しない', () => {
    const history = [makeEntry('geese')];
    const known = [makeEntry('lest')];

    const result = markWordKnown(history, known, 'absent');

    expect(result.moved).toBeNull();
    expect(result.history).toBe(history);
    expect(result.known).toBe(known);
  });

  it('覚えた単語の上限を超えた分は古いものから落とす', () => {
    const history = [makeEntry('new')];
    const known = [makeEntry('old1'), makeEntry('old2')];

    const result = markWordKnown(history, known, 'new', 2);

    expect(result.known.map((item) => item.term)).toEqual(['new', 'old1']);
  });

  it('覚えた単語から指定した単語だけを削除し、他の単語は残す', () => {
    const known = [makeEntry('lest'), makeEntry('geese')];

    const next = removeKnownWord(known, 'lest');

    expect(next.map((item) => item.term)).toEqual(['geese']);
    expect(known.map((item) => item.term)).toEqual(['lest', 'geese']);
  });

  it('「覚えてない」で覚えた単語から外して履歴の先頭へ戻す', () => {
    const known = [makeEntry('lest', 3), makeEntry('geese', 2)];
    const history = [makeEntry('crane', 1)];

    const result = restoreKnownWord(known, history, 'lest');

    expect(result.restored?.term).toBe('lest');
    expect(result.known.map((item) => item.term)).toEqual(['geese']);
    expect(result.history.map((item) => item.term)).toEqual(['lest', 'crane']);
    expect(isWordKnown(result.known, 'lest')).toBe(false);
  });

  it('覚えた単語に無い単語は何も変更しない', () => {
    const known = [makeEntry('geese')];
    const history = [makeEntry('crane')];

    const result = restoreKnownWord(known, history, 'absent');

    expect(result.restored).toBeNull();
    expect(result.known).toBe(known);
    expect(result.history).toBe(history);
  });
});
