import { describe, expect, it } from 'vitest';
import { buildTranslateLink, buildWordLinks } from '../lib/links';

describe('buildWordLinks', () => {
  it('単語を小文字にして Weblio と Google 翻訳の URL を作る', () => {
    expect(buildWordLinks('GEESE')).toEqual({
      weblio: 'https://ejje.weblio.jp/content/geese',
      googleTranslate: 'https://translate.google.com/?sl=en&tl=ja&text=geese&op=translate',
    });
  });

  it('前後の空白を除き、記号を URL エンコードする', () => {
    const links = buildWordLinks('  Foo Bar&  ');
    expect(links.weblio).toBe('https://ejje.weblio.jp/content/foo%20bar%26');
    expect(links.googleTranslate).toBe(
      'https://translate.google.com/?sl=en&tl=ja&text=foo%20bar%26&op=translate',
    );
  });
});

describe('buildTranslateLink', () => {
  it('テーマの英文をそのまま Google 翻訳の URL に埋め込む', () => {
    expect(buildTranslateLink('  These are a few of my favorite things.  ')).toBe(
      'https://translate.google.com/?sl=en&tl=ja&text=These%20are%20a%20few%20of%20my%20favorite%20things.&op=translate',
    );
  });

  it('記号を URL エンコードする', () => {
    expect(buildTranslateLink('A & B?')).toBe(
      'https://translate.google.com/?sl=en&tl=ja&text=A%20%26%20B%3F&op=translate',
    );
  });
});
