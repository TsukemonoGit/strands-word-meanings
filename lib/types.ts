/** Strands 上で単語が確定したときの種類 */
export type WordKind = 'theme' | 'spangram' | 'non-theme' | 'already-found';

/** 単語を見つけたときの検索モード */
export type LookupMode = 'auto' | 'manual';

/** ブラウザ内に保存する拡張機能の設定 */
export interface ExtensionSettings {
  lookupMode: LookupMode;
}

/** 1 つの語義 */
export interface WordSense {
  partOfSpeech: string;
  definition: string;
  translation?: string;
  example?: string;
}

/** 辞書・翻訳から得た単語の意味データ */
export interface LookupData {
  /** 表示用の大文字単語 */
  displayWord: string;
  /** 検索に使った小文字の語 */
  term: string;
  phonetic?: string;
  /** 単語そのものの短い訳語（例: GEESE → ガチョウ） */
  gloss?: string;
  senses: WordSense[];
  fallbackTranslation?: string;
  fallbackReason?: 'not-in-dictionary' | 'dictionary-unavailable';
  source: 'dictionary' | 'translation-only' | 'none';
  error?: string;
}

/** 単語帳に保存する 1 件 */
export interface WordEntry extends LookupData {
  kind: WordKind;
  lookedUpAt: number;
}

/** 見つけたが訳を表示していない単語（あとで調べる用） */
export interface UntranslatedWord {
  displayWord: string;
  term: string;
  kind: WordKind;
  foundAt: number;
}

export type RuntimeMessage =
  | { type: 'lookup'; word: string; kind: WordKind }
  | { type: 'history' }
  | { type: 'clear-history' }
  | { type: 'delete-known'; term: string }
  | { type: 'unmark-known'; term: string }
  | { type: 'mark-known'; term: string }
  | { type: 'add-untranslated'; word: string; kind: WordKind }
  | { type: 'delete-untranslated'; term: string }
  | { type: 'set-mode'; mode: LookupMode }
  | { type: 'translate-clue'; text: string };

export type LookupResponse =
  | { ok: true; entry: WordEntry }
  // 「覚えた単語」に登録済みのためカードを表示しない
  | { ok: true; skipped: true }
  | { ok: false; error: string };

export type HistoryResponse =
  | {
      ok: true;
      items: WordEntry[];
      known: WordEntry[];
      untranslated: UntranslatedWord[];
      mode: LookupMode;
    }
  | { ok: false; error: string };

export type ActionResponse = { ok: true } | { ok: false; error: string };

export type SetModeResponse =
  | { ok: true; mode: LookupMode }
  | { ok: false; error: string };

export type ThemeTranslationResponse =
  | { ok: true; translation: string }
  | { ok: false; error: string };
