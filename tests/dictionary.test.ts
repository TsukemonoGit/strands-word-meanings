import { describe, expect, it } from 'vitest';
import {
  lookupWord,
  normalizeWord,
  parseDictionaryResponse,
  parseTranslateResponse,
  type FetchLike,
} from '../lib/dictionary';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const nestFixture = [
  {
    word: 'nest',
    phonetic: '/nɛst/',
    meanings: [
      {
        partOfSpeech: 'noun',
        definitions: [
          {
            definition: 'A structure built by a bird as a place to incubate eggs.',
            example: 'The bird returned to its nest.',
          },
          {
            definition: 'A snug, comfortable, or cosy residence.',
          },
        ],
      },
      {
        partOfSpeech: 'verb',
        definitions: [
          {
            definition: 'To build or settle in a nest.',
          },
        ],
      },
    ],
  },
];

describe('normalizeWord', () => {
  it('小文字の英字だけにする', () => {
    expect(normalizeWord('  Serendipity! ')).toBe('serendipity');
    expect(normalizeWord('favorite things')).toBe('favoritethings');
  });
});

describe('parseDictionaryResponse', () => {
  it('発音と語義を最大 2 件取り出す', () => {
    const parsed = parseDictionaryResponse(nestFixture);
    expect(parsed).not.toBeNull();
    expect(parsed?.phonetic).toBe('/nɛst/');
    expect(parsed?.senses).toHaveLength(2);
    expect(parsed?.senses[0]).toEqual({
      partOfSpeech: 'noun',
      definition: 'A structure built by a bird as a place to incubate eggs.',
      example: 'The bird returned to its nest.',
    });
    expect(parsed?.senses[1]).toEqual({
      partOfSpeech: 'verb',
      definition: 'To build or settle in a nest.',
    });
  });

  it('品詞が 1 つしかない場合は同じ品詞の 2 つ目の語義で補う', () => {
    const fixture = [
      {
        phonetics: [{ text: '' }, { text: '/ˈnɛst/' }],
        meanings: [
          {
            partOfSpeech: 'noun',
            definitions: [
              { definition: 'First definition.' },
              { definition: 'Second definition.' },
            ],
          },
        ],
      },
    ];
    const parsed = parseDictionaryResponse(fixture);
    expect(parsed?.phonetic).toBe('/ˈnɛst/');
    expect(parsed?.senses.map((sense) => sense.definition)).toEqual([
      'First definition.',
      'Second definition.',
    ]);
  });

  it('辞書にないレスポンスでは null を返す', () => {
    expect(parseDictionaryResponse({ title: 'No Definitions Found' })).toBeNull();
    expect(parseDictionaryResponse([])).toBeNull();
    expect(parseDictionaryResponse(null)).toBeNull();
  });
});

describe('parseTranslateResponse', () => {
  it('分割された訳文をつなげて返す', () => {
    const raw = [
      [
        ['鳥が作った', 'A structure built', null, null, 1],
        ['構造', 'by a bird', null, null, 1],
      ],
      null,
      'en',
    ];
    expect(parseTranslateResponse(raw)).toBe('鳥が作った構造');
  });

  it('訳文が空なら null を返す', () => {
    expect(parseTranslateResponse([])).toBeNull();
    expect(parseTranslateResponse([[]])).toBeNull();
    expect(parseTranslateResponse('oops')).toBeNull();
  });
});

describe('lookupWord', () => {
  it('辞書で見つかった単語は語義ごとに日本語訳を付ける', async () => {
    const requested: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      requested.push(input);
      if (input.startsWith('https://api.dictionaryapi.dev/')) {
        return jsonResponse(nestFixture);
      }
      const query = new URL(input).searchParams.get('q') ?? '';
      return jsonResponse([[[`訳:${query}`, query, null, null, 1]], null, 'en']);
    };

    const result = await lookupWord('nest', fetchImpl);
    expect(result.source).toBe('dictionary');
    expect(result.displayWord).toBe('NEST');
    expect(result.term).toBe('nest');
    expect(result.phonetic).toBe('/nɛst/');
    expect(result.gloss).toBe('訳:nest');
    expect(result.senses).toHaveLength(2);
    expect(result.senses[0]?.translation).toBe(
      '訳:A structure built by a bird as a place to incubate eggs.',
    );
    expect(result.senses[1]?.translation).toBe('訳:To build or settle in a nest.');
    expect(requested.filter((url) => url.includes('translate.googleapis.com'))).toHaveLength(3);
  });

  it('辞書にない単語は単語そのものを翻訳して訳語のみ返す', async () => {
    const fetchImpl: FetchLike = async (input) => {
      if (input.startsWith('https://api.dictionaryapi.dev/')) {
        return jsonResponse({ title: 'No Definitions Found' }, 404);
      }
      const query = new URL(input).searchParams.get('q') ?? '';
      return jsonResponse([[[`訳:${query}`, query, null, null, 1]], null, 'en']);
    };

    const result = await lookupWord('favoritethings', fetchImpl);
    expect(result.source).toBe('translation-only');
    expect(result.fallbackReason).toBe('not-in-dictionary');
    expect(result.fallbackTranslation).toBe('訳:favoritethings');
    expect(result.senses).toEqual([]);
  });

  it('辞書サーバーが落ちていても翻訳が取れれば訳語のみ返す', async () => {
    const fetchImpl: FetchLike = async (input) => {
      if (input.startsWith('https://api.dictionaryapi.dev/')) {
        return jsonResponse({ error: 'down' }, 500);
      }
      return jsonResponse([[[`訳:test`, 'test', null, null, 1]], null, 'en']);
    };

    const result = await lookupWord('test', fetchImpl);
    expect(result.source).toBe('translation-only');
    expect(result.fallbackReason).toBe('dictionary-unavailable');
    expect(result.fallbackTranslation).toBe('訳:test');
  });

  it('辞書も翻訳も失敗したら source を none にしてエラーを返す', async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error('offline');
    };

    const result = await lookupWord('test', fetchImpl);
    expect(result.source).toBe('none');
    expect(result.error).toContain('offline');
  });
});
