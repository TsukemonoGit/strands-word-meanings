import { browser } from 'wxt/browser';
import { lookupWord, normalizeWord, translateToJapanese } from '../lib/dictionary';
import { isLookupMode, parseSettings, SETTINGS_KEY } from '../lib/settings';
import type {
  ActionResponse,
  ExtensionSettings,
  HistoryResponse,
  LookupData,
  LookupMode,
  LookupResponse,
  RuntimeMessage,
  SetModeResponse,
  ThemeTranslationResponse,
  UntranslatedWord,
  WordEntry,
  WordKind,
} from '../lib/types';
import {
  UNTRANSLATED_KEY,
  addUntranslatedWord,
  removeUntranslatedWord,
} from '../lib/untranslated';
import {
  HISTORY_KEY,
  HISTORY_LIMIT,
  KNOWN_KEY,
  isWordKnown,
  markWordKnown,
  removeKnownWord,
  restoreKnownWord,
} from '../lib/wordbook';

const CACHE_KEY = 'strands-meaning:cache:v1';
const CLUE_CACHE_KEY = 'strands-meaning:clue-cache:v1';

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

function isWordKind(value: unknown): value is WordKind {
  return (
    value === 'theme' ||
    value === 'spangram' ||
    value === 'non-theme' ||
    value === 'already-found'
  );
}

function isUntranslatedWord(value: unknown): value is UntranslatedWord {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.displayWord === 'string' &&
    typeof record.term === 'string' &&
    isWordKind(record.kind) &&
    typeof record.foundAt === 'number'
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

async function readKnownWords(): Promise<WordEntry[]> {
  const items = await readStorage<unknown>(KNOWN_KEY, []);
  return Array.isArray(items) ? items.filter(isWordEntry) : [];
}

async function readSettings(): Promise<ExtensionSettings> {
  return parseSettings(await readStorage<unknown>(SETTINGS_KEY, null));
}

async function readUntranslated(): Promise<UntranslatedWord[]> {
  const items = await readStorage<unknown>(UNTRANSLATED_KEY, []);
  return Array.isArray(items) ? items.filter(isUntranslatedWord) : [];
}

async function saveUntranslatedWord(entry: UntranslatedWord): Promise<void> {
  await enqueueWrite(async () => {
    const list = await readUntranslated();
    await browser.storage.local.set({
      [UNTRANSLATED_KEY]: addUntranslatedWord(list, entry),
    });
  });
}

async function deleteUntranslatedWord(term: string): Promise<void> {
  await enqueueWrite(async () => {
    const list = await readUntranslated();
    const next = removeUntranslatedWord(list, term);
    if (next.length === list.length) return;
    await browser.storage.local.set({ [UNTRANSLATED_KEY]: next });
  });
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

async function handleMarkKnown(rawTerm: string): Promise<ActionResponse> {
  const term = normalizeWord(rawTerm);
  if (!term) return { ok: false, error: '単語として認識できませんでした。' };

  await enqueueWrite(async () => {
    const [history, known] = await Promise.all([readHistory(), readKnownWords()]);
    const result = markWordKnown(history, known, term);
    if (!result.moved) return;
    // 履歴から消して「覚えた単語」へ移すところまでを 1 回の storage 書き込みで済ませる
    await browser.storage.local.set({
      [HISTORY_KEY]: result.history,
      [KNOWN_KEY]: result.known,
    });
  });
  return { ok: true };
}

async function handleDeleteKnown(rawTerm: string): Promise<ActionResponse> {
  const term = normalizeWord(rawTerm);
  if (!term) return { ok: false, error: '単語として認識できませんでした。' };

  await enqueueWrite(async () => {
    const known = await readKnownWords();
    const nextKnown = removeKnownWord(known, term);
    if (nextKnown.length === known.length) return;
    await browser.storage.local.set({ [KNOWN_KEY]: nextKnown });
  });
  return { ok: true };
}

async function handleAddUntranslated(rawWord: string, kind: WordKind): Promise<ActionResponse> {
  const displayWord = rawWord.trim().toUpperCase();
  const term = normalizeWord(rawWord);
  if (!term || !isWordKind(kind)) {
    return { ok: false, error: '単語として認識できませんでした。' };
  }

  // 覚えた単語は未翻訳リストにも残さない
  const known = await readKnownWords();
  if (isWordKnown(known, term)) return { ok: true };

  await saveUntranslatedWord({ displayWord, term, kind, foundAt: Date.now() });
  return { ok: true };
}

async function handleDeleteUntranslated(rawTerm: string): Promise<ActionResponse> {
  const term = normalizeWord(rawTerm);
  if (!term) return { ok: false, error: '単語として認識できませんでした。' };

  await deleteUntranslatedWord(term);
  return { ok: true };
}

async function handleUnmarkKnown(rawTerm: string): Promise<ActionResponse> {
  const term = normalizeWord(rawTerm);
  if (!term) return { ok: false, error: '単語として認識できませんでした。' };

  await enqueueWrite(async () => {
    const [known, history] = await Promise.all([readKnownWords(), readHistory()]);
    const result = restoreKnownWord(known, history, term);
    if (!result.restored) return;
    // 覚えた単語から外して履歴へ戻すところまでを 1 回の storage 書き込みで済ませる
    await browser.storage.local.set({
      [HISTORY_KEY]: result.history,
      [KNOWN_KEY]: result.known,
    });
  });
  return { ok: true };
}

async function handleSetMode(mode: LookupMode): Promise<SetModeResponse> {
  if (!isLookupMode(mode)) {
    return { ok: false, error: '検索モードの指定が不正です。' };
  }
  const settings: ExtensionSettings = { lookupMode: mode };
  await browser.storage.local.set({ [SETTINGS_KEY]: settings });
  return { ok: true, mode };
}

async function handleLookup(word: string, kind: WordKind): Promise<LookupResponse> {
  const displayWord = word.trim().toUpperCase();
  const term = normalizeWord(word);
  if (!term) return { ok: false, error: '単語として認識できませんでした。' };

  // 「覚えた単語」は検索もカード表示も行わない。別タブで登録した直後でも確実に効くようここでも確認する
  const known = await readKnownWords();
  if (isWordKnown(known, term)) {
    return { ok: true, skipped: true };
  }

  const data = await getLookupData(displayWord, term);
  const entry: WordEntry = {
    ...data,
    displayWord,
    term,
    kind,
    lookedUpAt: Date.now(),
  };

  if (data.source !== 'none') {
    await upsertHistory(entry);
    // 訳を表示できた単語は未翻訳リストから外す
    await deleteUntranslatedWord(term);
  } else {
    // 翻訳に失敗した単語は、あとで調べられるよう未翻訳リストへ残す
    await saveUntranslatedWord({
      displayWord,
      term,
      kind,
      foundAt: entry.lookedUpAt,
    });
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
        Promise.all([readHistory(), readKnownWords(), readSettings(), readUntranslated()])
          .then(([items, known, settings, untranslated]) =>
            sendResponse({
              ok: true,
              items,
              known,
              untranslated,
              mode: settings.lookupMode,
            } satisfies HistoryResponse),
          )
          .catch((error: unknown) =>
            sendResponse({ ok: false, error: toErrorMessage(error) } satisfies HistoryResponse),
          );
        return true;

      case 'clear-history':
        enqueueWrite(async () => {
          await browser.storage.local.set({ [HISTORY_KEY]: [] });
        })
          .then(() => sendResponse({ ok: true } satisfies ActionResponse))
          .catch((error: unknown) =>
            sendResponse({
              ok: false,
              error: toErrorMessage(error),
            } satisfies ActionResponse),
          );
        return true;

      case 'delete-known':
        handleDeleteKnown(message.term)
          .then((response) => sendResponse(response))
          .catch((error: unknown) =>
            sendResponse({ ok: false, error: toErrorMessage(error) } satisfies ActionResponse),
          );
        return true;

      case 'unmark-known':
        handleUnmarkKnown(message.term)
          .then((response) => sendResponse(response))
          .catch((error: unknown) =>
            sendResponse({ ok: false, error: toErrorMessage(error) } satisfies ActionResponse),
          );
        return true;

      case 'add-untranslated':
        handleAddUntranslated(message.word, message.kind)
          .then((response) => sendResponse(response))
          .catch((error: unknown) =>
            sendResponse({ ok: false, error: toErrorMessage(error) } satisfies ActionResponse),
          );
        return true;

      case 'delete-untranslated':
        handleDeleteUntranslated(message.term)
          .then((response) => sendResponse(response))
          .catch((error: unknown) =>
            sendResponse({ ok: false, error: toErrorMessage(error) } satisfies ActionResponse),
          );
        return true;

      case 'mark-known':
        handleMarkKnown(message.term)
          .then((response) => sendResponse(response))
          .catch((error: unknown) =>
            sendResponse({ ok: false, error: toErrorMessage(error) } satisfies ActionResponse),
          );
        return true;

      case 'set-mode':
        handleSetMode(message.mode)
          .then((response) => sendResponse(response))
          .catch((error: unknown) =>
            sendResponse({ ok: false, error: toErrorMessage(error) } satisfies SetModeResponse),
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
