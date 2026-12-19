import { describe, expect, it } from 'vitest';
import type { UntranslatedWord } from '../lib/types';
import { addUntranslatedWord, removeUntranslatedWord } from '../lib/untranslated';

function makeEntry(word: string, foundAt = 1): UntranslatedWord {
  return {
    displayWord: word.toUpperCase(),
    term: word.toLowerCase(),
    kind: 'theme',
    foundAt,
  };
}

describe('未翻訳の単語リスト', () => {
  it('新しい単語を先頭へ追加する', () => {
    const list = [makeEntry('lest', 1)];

    const next = addUntranslatedWord(list, makeEntry('geese', 2));

    expect(next.map((item) => item.term)).toEqual(['geese', 'lest']);
  });

  it('同じ単語は重複させず、見つけた日時を更新する', () => {
    const list = [makeEntry('geese', 1), makeEntry('lest', 2)];

    const next = addUntranslatedWord(list, makeEntry('geese', 3));

    expect(next.map((item) => item.term)).toEqual(['geese', 'lest']);
    expect(next[0]?.foundAt).toBe(3);
  });

  it('上限を超えた分は古いものから落とす', () => {
    const list = [makeEntry('lest', 1), makeEntry('geese', 2)];

    const next = addUntranslatedWord(list, makeEntry('crane', 3), 2);

    expect(next.map((item) => item.term)).toEqual(['crane', 'lest']);
  });

  it('指定した単語だけを削除する', () => {
    const list = [makeEntry('lest'), makeEntry('geese')];

    const next = removeUntranslatedWord(list, 'lest');

    expect(next.map((item) => item.term)).toEqual(['geese']);
    expect(list.map((item) => item.term)).toEqual(['lest', 'geese']);
  });
});
