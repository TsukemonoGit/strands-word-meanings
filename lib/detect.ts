import type { WordKind } from './types';

export const STATUS_TEST_ID = 'strands-status-announcer';
export const PROGRESS_TEST_ID = 'strands-word-progress';

/**
 * NYT の読み上げステータス文字列を単語の種類へ変換する。
 *
 * NYT 側の実装（games-assets の JS）で使われている文言をもとに判定している。
 * 対象外の文言（Too short など）や入力中の状態では null を返す。
 */
export function classifyStatus(text: string): WordKind | null {
  const normalized = text.replace(/\s+/g, ' ').trim();

  if (/^Theme word found\./.test(normalized)) return 'theme';
  if (/^Spangram found\./.test(normalized)) return 'spangram';
  if (normalized === 'Non-theme word found') return 'non-theme';
  if (normalized === 'Already found') return 'already-found';
  return null;
}

/** 入力中・確定後の表示テキストから英単語だけを取り出す。 */
export function extractWord(text: string): string | null {
  const match = text.trim().match(/^[A-Za-z]{4,32}$/);
  return match ? match[0].toUpperCase() : null;
}

/**
 * NYT の TODAY'S THEME 文を取得する。
 *
 * 通常は #riddle 内の clue クラスを持つ要素から取り、取れなければ
 * 「today’s theme : "..."」の引用部分をフォールバックとして使う。
 * 前後の引用符は取り除いて、翻訳しやすいプレーンな英文を返す。
 */
export function extractThemeClue(root: ParentNode): string | null {
  const riddle = root.querySelector('#riddle');
  if (!riddle) return null;

  const clueElement = riddle.querySelector('[class*="clue"]');
  let clue = (clueElement?.textContent ?? '').replace(/\s+/g, ' ').trim();

  if (!clue) {
    const fullText = (riddle.textContent ?? '').replace(/\s+/g, ' ').trim();
    const quoted = fullText.match(/["“](.+)["”]/);
    clue = quoted?.[1]?.trim() ?? '';
  }

  clue = clue.replace(/^["“'「『]+|["”'」』]+$/g, '').trim();
  return clue || null;
}

export type AcceptedWordHandler = (word: string, kind: WordKind) => void;
export type ThemeClueHandler = (clue: string) => void;

/**
 * Strands の DOM を監視して、有効な単語が確定した瞬間にコールバックを呼ぶ。
 *
 * 監視対象は NYT が読み上げ用に公開している
 *   - [data-testid="strands-status-announcer"]: "Theme word found. ..." などの結果文言
 *   - [data-testid="strands-word-progress"]: 入力中の単語（確定時は対象単語）
 * の 2 つ。クラス名はビルドごとに変わるため使わない。
 */
export class StrandsDomDetector {
  /** 同じ単語を同じページ表示中に何度も通知しないための集合 */
  private readonly seen = new Set<string>();
  private lastProgressWord: string | null = null;
  private lastClue: string | null = null;
  private observer: MutationObserver | null = null;

  constructor(
    private readonly doc: Document,
    private readonly onWord: AcceptedWordHandler,
    private readonly onThemeClue?: ThemeClueHandler,
  ) {}

  start(): void {
    if (this.observer) return;
    this.scan();

    const target = this.doc.body ?? this.doc.documentElement;
    if (!target) return;

    this.observer = new MutationObserver(() => this.scan());
    // NYT 側の再描画を拾う。拡張 UI は body 外（documentElement 直下の Shadow DOM）に置くため、
    // ここで自分の UI の変更を拾ってしまうことはない。
    this.observer.observe(target, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  stop(): void {
    this.observer?.disconnect();
    this.observer = null;
  }

  private scan(): void {
    // テーマ文はページ読み込み直後はまだ無いことがあるので、単語と同じ監視で拾う
    const clue = extractThemeClue(this.doc);
    if (clue && clue !== this.lastClue) {
      this.lastClue = clue;
      this.onThemeClue?.(clue);
    }

    const progressText =
      this.doc.querySelector(`[data-testid="${PROGRESS_TEST_ID}"]`)?.textContent ?? '';
    const progressWord = extractWord(progressText);
    if (progressWord) this.lastProgressWord = progressWord;

    const statusText =
      this.doc.querySelector(`[data-testid="${STATUS_TEST_ID}"]`)?.textContent ?? '';
    const kind = classifyStatus(statusText);
    if (!kind) return;

    // 確定直後は word-progress に対象単語が表示される。
    // 描画タイミングのズレに備えて、直前までに入力欄で見えていた単語へフォールバックする。
    const word = progressWord ?? this.lastProgressWord;
    if (!word) return;

    const key = word.toLowerCase();
    if (this.seen.has(key)) return;
    this.seen.add(key);

    this.onWord(word, kind);
  }
}
