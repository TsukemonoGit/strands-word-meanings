import { describe, expect, it } from 'vitest';
import { classifyStatus, extractThemeClue, extractWord } from '../lib/detect';

describe('classifyStatus', () => {
  it('テーマ語の確定メッセージを theme として扱う', () => {
    expect(classifyStatus('Theme word found. 1 of 6 theme words found.')).toBe('theme');
    expect(classifyStatus('Theme word found. 6 of 6 theme words found.')).toBe('theme');
  });

  it('スパングラムの確定メッセージを spangram として扱う', () => {
    expect(classifyStatus('Spangram found. 5 of 6 theme words found.')).toBe('spangram');
  });

  it('非テーマ語・既出語のメッセージを判定する', () => {
    expect(classifyStatus('Non-theme word found')).toBe('non-theme');
    expect(classifyStatus('Already found')).toBe('already-found');
  });

  it('無効な単語や入力中の文言は null を返す', () => {
    const ignored = [
      '',
      'Too short',
      'Too long',
      'Not in word list',
      'Word limit reached',
      'GEESE',
    ];
    for (const text of ignored) {
      expect(classifyStatus(text)).toBeNull();
    }
  });
});

describe('extractWord', () => {
  it('英字だけの単語を大文字にして返す', () => {
    expect(extractWord(' GEESE ')).toBe('GEESE');
    expect(extractWord('lest')).toBe('LEST');
    expect(extractWord('FAVORITETHINGS')).toBe('FAVORITETHINGS');
  });

  it('メッセージ文や短すぎる文字列は単語として扱わない', () => {
    expect(extractWord('Too short')).toBeNull();
    expect(extractWord('Non-theme word found')).toBeNull();
    expect(extractWord('SET')).toBeNull();
    expect(extractWord('')).toBeNull();
  });
});

/** jsdom を追加せずに #riddle の DOM を模擬するための簡易スタブ */
function fakeRiddle(options: {
  clueText?: string;
  fullText?: string;
}): ParentNode {
  const riddle = {
    textContent: options.fullText ?? '',
    querySelector: (selector: string) =>
      selector === '[class*="clue"]' && options.clueText !== undefined
        ? { textContent: options.clueText }
        : null,
  };
  return {
    querySelector: (selector: string) => (selector === '#riddle' ? riddle : null),
  } as unknown as ParentNode;
}

describe('extractThemeClue', () => {
  it('clue 要素から前後の引用符を除いてテーマ文を取り出す', () => {
    const root = fakeRiddle({
      clueText: ' "These are a few of my ..." ',
      fullText: "TODAY'S THEME : \"These are a few of my ...\"",
    });
    expect(extractThemeClue(root)).toBe('These are a few of my ...');
  });

  it('clue 要素が無い場合は #riddle 内の引用部分を使う', () => {
    const root = fakeRiddle({
      fullText: "TODAY'S THEME : “These are a few of my ...”",
    });
    expect(extractThemeClue(root)).toBe('These are a few of my ...');
  });

  it('#riddle が無い場合は null を返す', () => {
    const root = { querySelector: () => null } as unknown as ParentNode;
    expect(extractThemeClue(root)).toBeNull();
  });
});
