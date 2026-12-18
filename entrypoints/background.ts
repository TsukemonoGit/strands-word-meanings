import { browser } from 'wxt/browser';
import { lookupWord, normalizeWord, translateToJapanese } from '../lib/dictionary';
import type {
  ClearHistoryResponse,
  HistoryResponse,
  LookupData,
  LookupResponse,
  RuntimeMessage,
  ThemeTranslationResponse,
  WordEntry,
  WordKind,
} from '../lib/types';

const CACHE_KEY = 'strands-meaning:cache:v1';
const HISTORY_KEY = 'strands-meaning:history:v1';
const CLUE_CACHE_KEY = 'strands-meaning:clue-cache:v1';
const HISTORY_LIMIT = 200;

type CacheMap = Record<string, LookupData>;
type ClueCacheMap = Record<string, string>;

/** 同じ単語を同時に複数タブから引いたとき、API 呼び出しを 1 回にまとめる */
const inFlight = new Map<string, Promise<LookupData>>();

/** 同じテーマ文を同時に翻訳しないよう、進行中の翻訳を共有する */
const clueInFlight = new Map<string, Promise<string | null>>();

/** storage の read-modify-write が競合しないよう、書き込みを直列化する */
let writeChain: Promise<void> = Promise.resolve();

function enqueueWrite(task: () => Promise<void>): Promise<void> {
  const next = writeChain.then(task, task);
  writeChain = next.catch(() => {});
  return next;
}

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isLookupData(value: unknown): value is LookupData {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.displayWord === 'string' &&
    typeof record.term === 'string' &&
    Array.isArray(record.senses) &&
    (record.source === 'dictionary' ||
      record.source === 'translation-only' ||
      record.source === 'none')
  );
}

function isWordEntry(value: unknown): value is WordEntry {
  if (!isLookupData(value)) return false;
  const record = value as unknown as Record<string, unknown>;
  return (
    typeof record.kind === 'string' &&
    typeof record.lookedUpAt === 'number' &&
    (record.kind === 'theme' ||
      record.kind === 'spangram' ||
      record.kind === 'non-theme' ||
      record.kind === 'already-found')
  );
}

async function readStorage<T>(key: string, fallback: T): Promise<T> {
  const result = (await browser.storage.local.get(key)) as Record<string, unknown>;
  return result[key] === undefined ? fallback : (result[key] as T);
}

async function readHistory(): Promise<WordEntry[]> {
  const items = await readStorage<unknown>(HISTORY_KEY, []);
  return Array.isArray(items) ? items.filter(isWordEntry) : [];
}

async function saveCacheEntry(term: string, data: LookupData): Promise<void> {
  await enqueueWrite(async () => {
    const cache = await readStorage<CacheMap>(CACHE_KEY, {});
    cache[term] = data;
    await browser.storage.local.set({ [CACHE_KEY]: cache });
  });
}

async function upsertHistory(entry: WordEntry): Promise<void> {
  await enqueueWrite(async () => {
    const history = await readHistory();
    const next = [entry, ...history.filter((item) => item.term !== entry.term)].slice(
      0,
      HISTORY_LIMIT,
    );
    await browser.storage.local.set({ [HISTORY_KEY]: next });
  });
}

async function getLookupData(displayWord: string, term: string): Promise<LookupData> {
  const cache = await readStorage<CacheMap>(CACHE_KEY, {});
  const cached = cache[term];
  if (cached && isLookupData(cached)) return cached;

  let pending = inFlight.get(term);
  if (!pending) {
    pending = lookupWord(displayWord).finally(() => {
      inFlight.delete(term);
    });
    inFlight.set(term, pending);
  }

  const data = await pending;
  if (data.source !== 'none') {
    await saveCacheEntry(term, data);
  }
  return data;
}

async function handleTranslateClue(rawText: string): Promise<ThemeTranslationResponse> {
  const clue = rawText.replace(/\s+/g, ' ').trim().slice(0, 500);
  if (!clue) return { ok: false, error: 'テーマの英文を取得できませんでした。' };

  const cache = await readStorage<ClueCacheMap>(CLUE_CACHE_KEY, {});
  const cached = cache[clue];
  if (typeof cached === 'string' && cached) {
    return { ok: true, translation: cached };
  }

  let pending = clueInFlight.get(clue);
  if (!pending) {
    pending = translateToJapanese(clue).finally(() => {
      clueInFlight.delete(clue);
    });
    clueInFlight.set(clue, pending);
  }

  const translation = await pending;
  if (!translation) {
    return { ok: false, error: 'テーマの翻訳を取得できませんでした。' };
  }

  await enqueueWrite(async () => {
    const latest = await readStorage<ClueCacheMap>(CLUE_CACHE_KEY, {});
    latest[clue] = translation;
    await browser.storage.local.set({ [CLUE_CACHE_KEY]: latest });
  });

  return { ok: true, translation };
}

async function handleLookup(word: string, kind: WordKind): Promise<LookupResponse> {
  const displayWord = word.trim().toUpperCase();
  const term = normalizeWord(word);
  if (!term) return { ok: false, error: '単語として認識できませんでした。' };

  const data = await getLookupData(displayWord, term);
  const entry: WordEntry = {
    ...data,
    displayWord,
    term,
    kind,
    lookedUpAt: Date.now(),
  };

  // 取得に失敗した単語は単語帳・キャッシュに残さない（再試行できるようにするため）
  if (data.source !== 'none') {
    await upsertHistory(entry);
  }
  return { ok: true, entry };
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
    if (!message || typeof message !== 'object') return undefined;

    switch (message.type) {
      case 'lookup':
        handleLookup(message.word, message.kind)
          .then((response) => sendResponse(response))
          .catch((error: unknown) =>
            sendResponse({ ok: false, error: toErrorMessage(error) } satisfies LookupResponse),
          );
        return true;

      case 'history':
        readHistory()
          .then((items) => sendResponse({ ok: true, items } satisfies HistoryResponse))
          .catch((error: unknown) =>
            sendResponse({ ok: false, error: toErrorMessage(error) } satisfies HistoryResponse),
          );
        return true;

      case 'clear-history':
        enqueueWrite(async () => {
          await browser.storage.local.set({ [HISTORY_KEY]: [] });
        })
          .then(() => sendResponse({ ok: true } satisfies ClearHistoryResponse))
          .catch((error: unknown) =>
            sendResponse({
              ok: false,
              error: toErrorMessage(error),
            } satisfies ClearHistoryResponse),
          );
        return true;

      case 'translate-clue':
        handleTranslateClue(message.text)
          .then((response) => sendResponse(response))
          .catch((error: unknown) =>
            sendResponse({
              ok: false,
              error: toErrorMessage(error),
            } satisfies ThemeTranslationResponse),
          );
        return true;

      default:
        return undefined;
    }
  });
});
