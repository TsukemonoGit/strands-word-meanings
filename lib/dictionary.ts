import type { LookupData, WordSense } from './types';

const DICTIONARY_ENDPOINT = 'https://api.dictionaryapi.dev/api/v2/entries/en/';
const TRANSLATE_ENDPOINT = 'https://translate.googleapis.com/translate_a/single';
const REQUEST_TIMEOUT_MS = 8000;

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface DictionarySense {
  partOfSpeech: string;
  definition: string;
  example?: string;
}

export interface ParsedDictionary {
  phonetic?: string;
  senses: DictionarySense[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** 単語を検索しやすい形（小文字の英字のみ）に正規化する。 */
export function normalizeWord(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z]/g, '');
}

/**
 * Free Dictionary API のレスポンスを、カード表示用の形に整える。
 *
 * 語義は最大 maxSenses 件。まず品詞ごとに先頭の語義を 1 件ずつ採用し、
 * 件数が足りなければ同じ品詞の 2 つ目以降で補う。
 */
export function parseDictionaryResponse(
  json: unknown,
  maxSenses = 2,
): ParsedDictionary | null {
  if (!Array.isArray(json) || json.length === 0) return null;

  let phonetic: string | undefined;
  const meanings: Array<{
    partOfSpeech: string;
    definitions: Array<{ definition: string; example?: string }>;
  }> = [];

  for (const entry of json) {
    if (!isRecord(entry)) continue;

    if (!phonetic && typeof entry.phonetic === 'string' && entry.phonetic.trim()) {
      phonetic = entry.phonetic.trim();
    }
    if (!phonetic && Array.isArray(entry.phonetics)) {
      for (const item of entry.phonetics) {
        if (isRecord(item) && typeof item.text === 'string' && item.text.trim()) {
          phonetic = item.text.trim();
          break;
        }
      }
    }

    if (!Array.isArray(entry.meanings)) continue;
    for (const meaning of entry.meanings) {
      if (!isRecord(meaning)) continue;
      const partOfSpeech =
        typeof meaning.partOfSpeech === 'string' ? meaning.partOfSpeech.trim() : '';
      if (!partOfSpeech || !Array.isArray(meaning.definitions)) continue;

      const definitions: Array<{ definition: string; example?: string }> = [];
      for (const definitionItem of meaning.definitions) {
        if (!isRecord(definitionItem) || typeof definitionItem.definition !== 'string') {
          continue;
        }
        const definition = definitionItem.definition.trim();
        if (!definition) continue;
        const example =
          typeof definitionItem.example === 'string' && definitionItem.example.trim()
            ? definitionItem.example.trim()
            : undefined;
        definitions.push({ definition, ...(example ? { example } : {}) });
      }

      if (definitions.length > 0) {
        meanings.push({ partOfSpeech, definitions });
      }
    }
  }

  if (meanings.length === 0) return null;

  const senses: DictionarySense[] = [];
  const picked = new Set<string>();

  const pushSense = (partOfSpeech: string, item: { definition: string; example?: string }) => {
    if (senses.length >= maxSenses || picked.has(item.definition)) return;
    picked.add(item.definition);
    senses.push({
      partOfSpeech,
      definition: item.definition,
      ...(item.example ? { example: item.example } : {}),
    });
  };

  // まず品詞ごとに先頭の語義を 1 つずつ採用して、意味の偏りを防ぐ
  for (const meaning of meanings) {
    if (senses.length >= maxSenses) break;
    const first = meaning.definitions[0];
    if (first) pushSense(meaning.partOfSpeech, first);
  }

  // 件数が足りなければ同じ品詞の 2 つ目以降の語義で補う
  if (senses.length < maxSenses) {
    for (const meaning of meanings) {
      for (let i = 1; i < meaning.definitions.length && senses.length < maxSenses; i++) {
        const item = meaning.definitions[i];
        if (item) pushSense(meaning.partOfSpeech, item);
      }
      if (senses.length >= maxSenses) break;
    }
  }

  return {
    ...(phonetic ? { phonetic } : {}),
    senses,
  };
}

/**
 * Google 翻訳の非公式エンドポイントのレスポンスから訳文を取り出す。
 * 形式: [[["訳文1","原文1",...],["訳文2","原文2",...]], ...]
 */
export function parseTranslateResponse(json: unknown): string | null {
  if (!Array.isArray(json) || !Array.isArray(json[0])) return null;
  const parts: string[] = [];
  for (const segment of json[0]) {
    if (Array.isArray(segment) && typeof segment[0] === 'string') {
      parts.push(segment[0]);
    }
  }
  const text = parts.join('').trim();
  return text || null;
}

async function request(fetchImpl: FetchLike, url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetchImpl(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.name === 'AbortError' ? 'timeout' : error.message;
  return String(error);
}

export type DictionaryFetchResult =
  | ({ status: 'found' } & ParsedDictionary)
  | { status: 'not-found' }
  | { status: 'error'; error: string };

export async function fetchDictionary(
  word: string,
  fetchImpl: FetchLike = fetch,
): Promise<DictionaryFetchResult> {
  try {
    const response = await request(
      fetchImpl,
      `${DICTIONARY_ENDPOINT}${encodeURIComponent(word)}`,
    );
    if (response.status === 404) return { status: 'not-found' };
    if (!response.ok) return { status: 'error', error: `dictionary-http-${response.status}` };

    const json: unknown = await response.json();
    const parsed = parseDictionaryResponse(json);
    if (!parsed) return { status: 'not-found' };
    return { status: 'found', ...parsed };
  } catch (error) {
    return { status: 'error', error: errorMessage(error) };
  }
}

export async function translateToJapanese(
  text: string,
  fetchImpl: FetchLike = fetch,
): Promise<string | null> {
  try {
    const params = new URLSearchParams({
      client: 'gtx',
      sl: 'en',
      tl: 'ja',
      dt: 't',
      q: text,
    });
    const response = await request(fetchImpl, `${TRANSLATE_ENDPOINT}?${params.toString()}`);
    if (!response.ok) return null;
    const json: unknown = await response.json();
    return parseTranslateResponse(json);
  } catch {
    return null;
  }
}

/**
 * 単語の意味を取得する。
 *
 * 1. 英英辞書で語義を探し、見つかれば各語義を日本語訳する
 * 2. 辞書になければ、単語そのものを日本語訳する（訳語のみ）
 * 3. どちらも失敗したら source: 'none' とエラーメッセージを返す
 */
export async function lookupWord(
  rawWord: string,
  fetchImpl: FetchLike = fetch,
): Promise<LookupData> {
  const displayWord = rawWord.trim().toUpperCase();
  const term = normalizeWord(rawWord);

  if (!term) {
    return {
      displayWord,
      term,
      senses: [],
      source: 'none',
      error: '単語として認識できませんでした。',
    };
  }

  const dictionary = await fetchDictionary(term, fetchImpl);

  if (dictionary.status === 'found') {
    // 訳語（短い見出し）と語義の翻訳を並行して取得する
    const glossPromise = translateToJapanese(term, fetchImpl);
    const senses: WordSense[] = await Promise.all(
      dictionary.senses.map(async (sense) => {
        const translation = await translateToJapanese(sense.definition, fetchImpl);
        return {
          partOfSpeech: sense.partOfSpeech,
          definition: sense.definition,
          ...(sense.example ? { example: sense.example } : {}),
          ...(translation ? { translation } : {}),
        };
      }),
    );
    const gloss = await glossPromise;

    return {
      displayWord,
      term,
      ...(dictionary.phonetic ? { phonetic: dictionary.phonetic } : {}),
      ...(gloss ? { gloss } : {}),
      senses,
      source: 'dictionary',
    };
  }

  const fallbackTranslation = await translateToJapanese(term, fetchImpl);
  if (fallbackTranslation) {
    return {
      displayWord,
      term,
      senses: [],
      fallbackTranslation,
      fallbackReason:
        dictionary.status === 'not-found' ? 'not-in-dictionary' : 'dictionary-unavailable',
      source: 'translation-only',
    };
  }

  return {
    displayWord,
    term,
    senses: [],
    source: 'none',
    error:
      dictionary.status === 'error'
        ? `意味を取得できませんでした。ネットワーク接続を確認してください。（${dictionary.error}）`
        : '辞書に掲載がなく、翻訳も取得できませんでした。',
  };
}
