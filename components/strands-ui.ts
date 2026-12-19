import { browser } from 'wxt/browser';
import { normalizeWord } from '../lib/dictionary';
import { buildTranslateLink, buildWordLinks } from '../lib/links';
import { SETTINGS_KEY } from '../lib/settings';
import type {
  ActionResponse,
  HistoryResponse,
  LookupMode,
  LookupResponse,
  RuntimeMessage,
  SetModeResponse,
  ThemeTranslationResponse,
  WordEntry,
  WordKind,
} from '../lib/types';
import { HISTORY_KEY, KNOWN_KEY } from '../lib/wordbook';
import { styles } from './styles';

type CardState =
  | { status: 'loading'; word: string; kind: WordKind }
  | { status: 'ready'; entry: WordEntry }
  | { status: 'error'; word: string; kind: WordKind; message: string };

type ClueState =
  | { status: 'loading'; clue: string }
  | { status: 'ready'; clue: string; translation: string }
  | { status: 'error'; clue: string };

type PanelTab = 'history' | 'known';

interface PendingWord {
  word: string;
  kind: WordKind;
}

const KIND_LABELS: Record<WordKind, string> = {
  theme: 'テーマ語',
  spangram: 'スパングラム',
  'non-theme': 'ヒント用の単語',
  'already-found': '入力済み',
};

const POS_LABELS: Record<string, string> = {
  noun: '名詞',
  verb: '動詞',
  adjective: '形容詞',
  adverb: '副詞',
  pronoun: '代名詞',
  preposition: '前置詞',
  conjunction: '接続詞',
  interjection: '間投詞',
  exclamation: '間投詞',
  determiner: '限定詞',
  article: '冠詞',
  numeral: '数詞',
  number: '数詞',
  'auxiliary verb': '助動詞',
  'modal verb': '助動詞',
  phrase: '句',
  idiom: '慣用句',
  abbreviation: '略語',
  prefix: '接頭辞',
  suffix: '接尾辞',
  contraction: '短縮形',
};

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function formatPartOfSpeech(pos: string): string {
  const ja = POS_LABELS[pos.trim().toLowerCase()];
  return ja ? `${ja}（${pos}）` : pos;
}

function historyGloss(entry: WordEntry): string {
  if (entry.gloss) return entry.gloss;
  const firstSense = entry.senses[0];
  if (firstSense) return firstSense.translation || firstSense.definition;
  if (entry.fallbackTranslation) return entry.fallbackTranslation;
  return entry.error ?? '意味を取得できませんでした';
}

function makeButton(
  className: string,
  label: string,
  action: string,
): HTMLButtonElement {
  const button = h('button', className);
  button.type = 'button';
  button.textContent = label;
  button.dataset.action = action;
  return button;
}

function makeExternalLink(className: string, label: string, href: string): HTMLAnchorElement {
  const link = h('a', className, label);
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

/**
 * テキストをクリップボードへコピーする。
 *
 * Clipboard API が権限や非セキュアコンテキストで使えない場合に備え、
 * 一時的な textarea と execCommand でフォールバックする。
 */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // フォールバックへ進む
  }

  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.setAttribute('aria-hidden', 'true');
  area.style.position = 'fixed';
  area.style.top = '0';
  area.style.left = '0';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  area.remove();
  return copied;
}

export function createStrandsUi() {
  let host: HTMLDivElement | null = null;
  let root: HTMLDivElement | null = null;
  let history: WordEntry[] = [];
  let knownWords: WordEntry[] = [];
  let knownTerms = new Set<string>();
  let lookupMode: LookupMode = 'auto';
  let card: CardState | null = null;
  let clueState: ClueState | null = null;
  let currentClue: string | null = null;
  let panelOpen = false;
  let panelTab: PanelTab = 'history';
  let panelNotice: string | null = null;
  let themeOpen = false;
  let settingsOpen = false;
  let settingsError: string | null = null;
  /** 手動モードで見つけた単語。「訳を表示」を押すまで検索しない */
  let pendingWord: PendingWord | null = null;
  /** 連続で単語が確定したとき、古い応答でカードを上書きしないための番号 */
  let requestSeq = 0;
  /** テーマ文が切り替わったとき、古い翻訳で上書きしないための番号 */
  let clueRequestSeq = 0;

  async function send<T>(message: RuntimeMessage): Promise<T | null> {
    try {
      return (await browser.runtime.sendMessage(message)) as T;
    } catch (error) {
      console.warn('[Strands Meanings] バックグラウンドとの通信に失敗しました', error);
      return null;
    }
  }

  async function refreshHistory(): Promise<void> {
    const response = await send<HistoryResponse>({ type: 'history' });
    if (response?.ok) {
      history = response.items;
      knownWords = response.known;
      knownTerms = new Set(knownWords.map((item) => item.term));
      // 自動モードへ切り替わったときや、別タブで「覚えた単語」に移されたときは手動用の通知を消す
      if (
        response.mode === 'auto' ||
        (pendingWord && knownTerms.has(normalizeWord(pendingWord.word)))
      ) {
        pendingWord = null;
      }
      lookupMode = response.mode;
      render();
    }
  }

  async function handleWord(
    word: string,
    kind: WordKind,
    options: { manualRequest?: boolean } = {},
  ): Promise<void> {
    const term = normalizeWord(word);
    // 「覚えた単語」は見つけても通知もカードも出さない
    if (term && knownTerms.has(term)) return;

    if (lookupMode === 'manual' && !options.manualRequest) {
      // 手動モードでは検索せず、訳を表示するか選べる通知バーだけ出す
      pendingWord = { word, kind };
      render();
      return;
    }

    const seq = ++requestSeq;
    // 「覚えた単語」に登録済みとバックグラウンドで分かった場合に元の表示へ戻すため控えておく
    const previous = { card, panelOpen, themeOpen, settingsOpen };
    pendingWord = null;
    panelOpen = false;
    themeOpen = false;
    settingsOpen = false;
    card = { status: 'loading', word, kind };
    render();

    const response = await send<LookupResponse>({ type: 'lookup', word, kind });
    if (seq !== requestSeq) return;

    if (response && response.ok && 'skipped' in response) {
      card = previous.card;
      panelOpen = previous.panelOpen;
      themeOpen = previous.themeOpen;
      settingsOpen = previous.settingsOpen;
      render();
      void refreshHistory();
      return;
    }

    if (!response) {
      card = {
        status: 'error',
        word,
        kind,
        message:
          '拡張機能のバックグラウンドと通信できませんでした。ページを再読み込みしてからもう一度お試しください。',
      };
      render();
      return;
    }

    if (!response.ok) {
      card = {
        status: 'error',
        word,
        kind,
        message: response.error || '意味を取得できませんでした。',
      };
      render();
      return;
    }

    card = { status: 'ready', entry: response.entry };
    render();
    void refreshHistory();
  }

  /**
   * テーマ文の翻訳を取得する。
   *
   * 常時取得はせず、THEME ボタンを押したときだけ呼ぶ。同じテーマ文の取得結果が
   * あれば再利用して、開閉のたびに API を叩かないようにする。
   */
  async function ensureClueTranslation(force = false): Promise<void> {
    const clue = currentClue;
    if (!clue) return;
    if (
      !force &&
      clueState &&
      clueState.clue === clue &&
      clueState.status !== 'error'
    ) {
      return;
    }

    const seq = ++clueRequestSeq;
    clueState = { status: 'loading', clue };
    render();

    const response = await send<ThemeTranslationResponse>({
      type: 'translate-clue',
      text: clue,
    });
    if (seq !== clueRequestSeq || clue !== currentClue) return;

    if (response?.ok) {
      clueState = { status: 'ready', clue, translation: response.translation };
    } else {
      clueState = { status: 'error', clue };
    }
    render();
  }

  function setThemeClue(clue: string): void {
    if (clue === currentClue) return;
    currentClue = clue;
    // テーマ文が変わったら古い訳は使わない。パネルを開いていれば新しい文を取得する
    clueRequestSeq++;
    clueState = null;
    if (themeOpen) {
      void ensureClueTranslation();
      return;
    }
    render();
  }

  async function clearHistory(): Promise<void> {
    const response = await send<ActionResponse>({ type: 'clear-history' });
    if (response?.ok) {
      history = [];
      panelNotice = null;
      render();
    }
  }

  async function markKnown(term: string): Promise<void> {
    const entry = history.find((item) => item.term === term);
    const displayWord = entry?.displayWord ?? term.toUpperCase();
    const response = await send<ActionResponse>({ type: 'mark-known', term });
    if (!response?.ok) {
      panelNotice = `「${displayWord}」を覚えた単語にできませんでした。`;
      render();
      return;
    }
    // 表示中のカードや手動検索の通知が同じ単語なら、パネルを閉じたあとに復活しないよう消す
    const cardTerm =
      card && (card.status === 'ready' ? card.entry.term : normalizeWord(card.word));
    if (cardTerm === term) card = null;
    if (pendingWord && normalizeWord(pendingWord.word) === term) pendingWord = null;
    panelNotice = `「${displayWord}」を覚えた単語に移しました。今後は見つけてもカードを表示しません。`;
    await refreshHistory();
  }

  async function unmarkKnown(term: string): Promise<void> {
    const entry = knownWords.find((item) => item.term === term);
    const displayWord = entry?.displayWord ?? term.toUpperCase();
    const response = await send<ActionResponse>({ type: 'unmark-known', term });
    if (!response?.ok) {
      panelNotice = `「${displayWord}」を履歴に戻せませんでした。`;
      render();
      return;
    }
    panelNotice = `「${displayWord}」を履歴に戻しました。次回見つけるとまたカードを表示します。`;
    await refreshHistory();
  }

  async function deleteKnown(term: string): Promise<void> {
    const entry = knownWords.find((item) => item.term === term);
    const displayWord = entry?.displayWord ?? term.toUpperCase();
    const response = await send<ActionResponse>({ type: 'delete-known', term });
    if (!response?.ok) {
      panelNotice = `「${displayWord}」を覚えた単語から削除できませんでした。`;
      render();
      return;
    }
    // 削除した単語のカードや手動検索の通知が残っていれば、パネルを閉じたあとに復活しないよう消す
    const cardTerm =
      card && (card.status === 'ready' ? card.entry.term : normalizeWord(card.word));
    if (cardTerm === term) card = null;
    if (pendingWord && normalizeWord(pendingWord.word) === term) pendingWord = null;
    panelNotice = `「${displayWord}」を覚えた単語から削除しました。`;
    await refreshHistory();
  }

  /** コピー結果をボタンの文言で短時間だけ知らせる */
  async function copyValue(text: string, button: HTMLElement): Promise<void> {
    const copied = await copyText(text);
    button.textContent = copied ? 'コピーしました' : 'コピーできません';
    window.setTimeout(() => {
      button.textContent = 'コピー';
    }, 1600);
  }

  async function setMode(mode: LookupMode): Promise<void> {
    if (mode === lookupMode) return;
    const response = await send<SetModeResponse>({ type: 'set-mode', mode });
    if (!response?.ok) {
      settingsError = response?.error || '設定を保存できませんでした。';
      render();
      return;
    }
    lookupMode = response.mode;
    settingsError = null;
    // モードを切り替えたら、前のモードで出ていた手動検索の通知は消す
    pendingWord = null;
    render();
  }

  function onStorageChanged(changes: Record<string, unknown>, areaName: string): void {
    if (areaName !== 'local') return;
    if (HISTORY_KEY in changes || KNOWN_KEY in changes || SETTINGS_KEY in changes) {
      // 別タブでの変更（履歴・覚えた単語・モード）をこのタブにも反映する
      void refreshHistory();
    }
  }

  function renderRetry(word: string, kind: WordKind): HTMLDivElement {
    const actions = h('div', 'sm-actions');
    const button = makeButton('sm-btn', '再試行', 'retry');
    button.dataset.word = word;
    button.dataset.kind = kind;
    actions.appendChild(button);
    return actions;
  }

  function renderCard(state: CardState): HTMLElement {
    const cardEl = h('section', 'sm-card');
    cardEl.setAttribute('role', 'region');
    cardEl.setAttribute('aria-label', '単語の意味');

    const displayWord = state.status === 'ready' ? state.entry.displayWord : state.word;
    const kind = state.status === 'ready' ? state.entry.kind : state.kind;

    const head = h('div', 'sm-card-head');
    const headMain = h('div', 'sm-card-head-main');

    const wordRow = h('div', 'sm-word-row');
    wordRow.appendChild(h('span', `sm-badge sm-badge-${kind}`, KIND_LABELS[kind]));
    wordRow.appendChild(h('h2', 'sm-word', displayWord));

    // 取得失敗時や辞書未収録のときも、ユーザーが自分で確認できるように外部リンクを常設する
    const links = buildWordLinks(displayWord);
    const wordLinks = h('div', 'sm-word-links');
    const weblioLink = makeExternalLink('sm-word-link', 'Weblio', links.weblio);
    weblioLink.setAttribute('aria-label', `${displayWord} を Weblio 英和辞典で調べる（新しいタブ）`);
    const googleLink = makeExternalLink('sm-word-link', 'Google 翻訳', links.googleTranslate);
    googleLink.setAttribute('aria-label', `${displayWord} を Google 翻訳で開く（新しいタブ）`);
    wordLinks.appendChild(weblioLink);
    wordLinks.appendChild(googleLink);
    const copyButton = makeButton('sm-copy-btn', 'コピー', 'copy-word');
    copyButton.dataset.word = displayWord;
    copyButton.setAttribute('aria-label', `${displayWord} をコピー`);
    wordLinks.appendChild(copyButton);
    wordRow.appendChild(wordLinks);

    headMain.appendChild(wordRow);

    if (state.status === 'ready' && state.entry.phonetic) {
      headMain.appendChild(h('div', 'sm-phonetic', state.entry.phonetic));
    }
    if (state.status === 'ready' && state.entry.gloss) {
      headMain.appendChild(h('div', 'sm-gloss', state.entry.gloss));
    }
    head.appendChild(headMain);

    const closeButton = makeButton('sm-icon-btn', '×', 'close-card');
    closeButton.setAttribute('aria-label', '意味カードを閉じる');
    head.appendChild(closeButton);
    cardEl.appendChild(head);

    const body = h('div', 'sm-body');

    if (state.status === 'loading') {
      const loading = h('div', 'sm-loading');
      loading.appendChild(h('span', 'sm-spinner'));
      loading.appendChild(h('span', undefined, '意味を調べています…'));
      body.appendChild(loading);
      cardEl.appendChild(body);
      return cardEl;
    }

    if (state.status === 'error') {
      body.appendChild(h('p', 'sm-error', state.message));
      body.appendChild(renderRetry(state.word, state.kind));
      cardEl.appendChild(body);
      return cardEl;
    }

    const entry = state.entry;

    if (entry.source === 'none') {
      body.appendChild(
        h(
          'p',
          'sm-error',
          entry.error ?? '意味を取得できませんでした。ネットワーク接続を確認してください。',
        ),
      );
      body.appendChild(renderRetry(entry.displayWord, entry.kind));
      cardEl.appendChild(body);
      return cardEl;
    }

    if (entry.senses.length > 0) {
      for (const sense of entry.senses) {
        const senseEl = h('div', 'sm-sense');
        senseEl.appendChild(h('div', 'sm-pos', formatPartOfSpeech(sense.partOfSpeech)));

        if (sense.translation) {
          senseEl.appendChild(h('p', 'sm-ja', sense.translation));
        } else {
          senseEl.appendChild(h('p', 'sm-ja is-missing', '日本語訳を取得できませんでした'));
        }

        senseEl.appendChild(h('p', 'sm-en', sense.definition));
        if (sense.example) {
          senseEl.appendChild(h('p', 'sm-example', `例: ${sense.example}`));
        }
        body.appendChild(senseEl);
      }
    } else if (entry.fallbackTranslation) {
      body.appendChild(h('p', 'sm-ja', entry.fallbackTranslation));
      const note =
        entry.fallbackReason === 'dictionary-unavailable'
          ? '辞書サーバーに接続できなかったため、訳語のみ表示しています。'
          : '英語の辞書定義は見つかりませんでした。訳語のみ表示しています。';
      body.appendChild(h('p', 'sm-note', note));
    } else {
      body.appendChild(h('p', 'sm-error', '意味を取得できませんでした。'));
      body.appendChild(renderRetry(entry.displayWord, entry.kind));
      cardEl.appendChild(body);
      return cardEl;
    }

    cardEl.appendChild(body);
    cardEl.appendChild(
      h(
        'div',
        'sm-foot',
        knownTerms.has(entry.term) ? '覚えた単語に保存されています' : '単語帳に保存しました',
      ),
    );
    return cardEl;
  }

  function renderThemePanel(): HTMLElement {
    const clueEl = h('section', 'sm-clue');
    clueEl.setAttribute('role', 'region');
    clueEl.setAttribute('aria-label', "TODAY'S THEME の日本語訳");

    const head = h('div', 'sm-clue-head');
    head.appendChild(h('div', 'sm-clue-label', "TODAY'S THEME"));
    const closeButton = makeButton('sm-icon-btn', '×', 'toggle-theme');
    closeButton.setAttribute('aria-label', 'テーマの日本語訳を閉じる');
    head.appendChild(closeButton);
    clueEl.appendChild(head);

    const body = h('div', 'sm-clue-body');
    const state = currentClue && clueState?.clue === currentClue ? clueState : null;

    if (!currentClue) {
      body.appendChild(
        h('p', 'sm-note', 'テーマの英文を読み込めていません。ページを再読み込みしてください。'),
      );
    } else if (!state || state.status === 'loading') {
      const loading = h('div', 'sm-loading');
      loading.appendChild(h('span', 'sm-spinner'));
      loading.appendChild(h('span', undefined, 'テーマを翻訳しています…'));
      body.appendChild(loading);
    } else if (state.status === 'error') {
      body.appendChild(h('p', 'sm-note', 'テーマの翻訳を取得できませんでした。'));
      const actions = h('div', 'sm-actions');
      actions.appendChild(makeButton('sm-btn', '再試行', 'retry-clue'));
      body.appendChild(actions);
    } else {
      body.appendChild(h('p', 'sm-clue-ja', state.translation));
      body.appendChild(h('p', 'sm-clue-en', state.clue));
    }

    if (currentClue) {
      // 翻訳の取得に失敗しても自分で確認できるよう、翻訳リンクとコピーを常設する
      const tools = h('div', 'sm-clue-tools');
      const translateLink = makeExternalLink(
        'sm-word-link',
        'Google 翻訳',
        buildTranslateLink(currentClue),
      );
      translateLink.setAttribute('aria-label', 'テーマの英文を Google 翻訳で開く（新しいタブ）');
      tools.appendChild(translateLink);
      const copyButton = makeButton('sm-btn', 'コピー', 'copy-clue');
      copyButton.setAttribute('aria-label', 'テーマの英文をコピー');
      tools.appendChild(copyButton);
      body.appendChild(tools);
    }
    clueEl.appendChild(body);
    return clueEl;
  }

  function renderThemeButton(): HTMLButtonElement {
    const button = h('button', 'sm-theme-btn');
    button.type = 'button';
    button.dataset.action = 'toggle-theme';
    button.textContent = 'THEME';
    // テーマ文をまだ DOM から拾えていない読み込み直後は押せないようにする
    button.disabled = !currentClue;
    button.setAttribute('aria-expanded', String(themeOpen));
    button.setAttribute(
      'aria-label',
      `テーマの日本語訳を${themeOpen ? '閉じる' : '表示'}${currentClue ? '' : '（読み込み中）'}`,
    );
    return button;
  }

  function renderLauncher(): HTMLButtonElement {
    const button = h('button', 'sm-launcher');
    button.type = 'button';
    button.dataset.action = 'toggle-wordbook';
    button.setAttribute('aria-expanded', String(panelOpen));
    button.setAttribute(
      'aria-label',
      `単語帳を${panelOpen ? '閉じる' : '開く'}（${history.length}語）`,
    );
    button.appendChild(h('span', undefined, '単語帳'));
    button.appendChild(h('span', 'sm-count', String(history.length)));
    return button;
  }

  function renderPanel(): HTMLElement {
    const panel = h('section', 'sm-panel');
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', '単語帳');

    const head = h('div', 'sm-panel-head');
    const title = h('h2', 'sm-panel-title', '単語帳');
    title.appendChild(h('span', 'sm-panel-sub', `${history.length}語`));
    head.appendChild(title);

    const closeButton = makeButton('sm-icon-btn', '×', 'toggle-wordbook');
    closeButton.setAttribute('aria-label', '単語帳を閉じる');
    head.appendChild(closeButton);
    panel.appendChild(head);

    // 「履歴」と「覚えた単語」の切り替えタブ
    const tabs = h('div', 'sm-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', '単語帳の表示切り替え');
    const makeTab = (tab: PanelTab, label: string, count: number): HTMLButtonElement => {
      const button = h('button', 'sm-tab');
      button.type = 'button';
      button.dataset.action = 'switch-tab';
      button.dataset.tab = tab;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-selected', String(panelTab === tab));
      button.appendChild(h('span', undefined, label));
      button.appendChild(h('span', 'sm-tab-count', String(count)));
      return button;
    };
    tabs.appendChild(makeTab('history', '履歴', history.length));
    tabs.appendChild(makeTab('known', '覚えた単語', knownWords.length));
    panel.appendChild(tabs);

    if (panelNotice) {
      const notice = h('p', 'sm-panel-notice', panelNotice);
      notice.setAttribute('role', 'status');
      panel.appendChild(notice);
    }

    const entries = panelTab === 'history' ? history : knownWords;
    if (entries.length === 0) {
      panel.appendChild(
        h(
          'p',
          'sm-empty',
          panelTab === 'history'
            ? 'まだ単語を調べていません。Strands で単語を見つけると、ここに意味と一緒に追加されます。'
            : '「覚えた単語」はまだありません。履歴の各行にある「覚えた」を押すと、ここに移して今後カードを表示しないようにできます。',
        ),
      );
    } else {
      const list = h('ul', 'sm-history');
      for (const entry of entries) {
        const item = h('li', 'sm-history-row');
        const button = h('button', 'sm-history-item');
        button.type = 'button';
        button.dataset.action = 'show-word';
        button.dataset.term = entry.term;
        button.appendChild(h('span', 'sm-history-word', entry.displayWord));
        button.appendChild(h('span', 'sm-history-gloss', historyGloss(entry)));
        item.appendChild(button);

        if (panelTab === 'history') {
          // 履歴側は「覚えた」だけ（削除は覚えた単語タブに置く）
          const markButton = makeButton('sm-row-action', '覚えた', 'mark-known');
          markButton.dataset.term = entry.term;
          markButton.setAttribute(
            'aria-label',
            `${entry.displayWord} を覚えた単語にして、今後カードを表示しない`,
          );
          item.appendChild(markButton);
        } else {
          // 覚えた単語側は「覚えてない」（履歴へ戻してまた表示する）と「削除」の2ボタン
          const unmarkButton = makeButton('sm-row-action', '覚えてない', 'unmark-known');
          unmarkButton.dataset.term = entry.term;
          unmarkButton.setAttribute(
            'aria-label',
            `${entry.displayWord} を覚えてない単語として履歴に戻す`,
          );
          item.appendChild(unmarkButton);

          const deleteButton = makeButton(
            'sm-row-action sm-row-action-danger',
            '削除',
            'delete-known',
          );
          deleteButton.dataset.term = entry.term;
          deleteButton.setAttribute(
            'aria-label',
            `${entry.displayWord} を覚えた単語から削除する`,
          );
          item.appendChild(deleteButton);
        }
        list.appendChild(item);
      }
      panel.appendChild(list);
    }

    const foot = h('div', 'sm-panel-foot');
    if (panelTab === 'history') {
      foot.appendChild(makeButton('sm-btn', '履歴をクリア', 'clear-history'));
    } else {
      foot.appendChild(h('span', 'sm-panel-foot-note', '見つけても自動でカードを表示しません'));
    }
    panel.appendChild(foot);
    return panel;
  }

  function renderSettingsButton(): HTMLButtonElement {
    const button = h('button', 'sm-settings-btn');
    button.type = 'button';
    button.dataset.action = 'toggle-settings';
    button.textContent = '設定';
    button.setAttribute('aria-expanded', String(settingsOpen));
    button.setAttribute('aria-label', `設定を${settingsOpen ? '閉じる' : '開く'}`);
    return button;
  }

  function renderSettingsPanel(): HTMLElement {
    const panel = h('section', 'sm-panel sm-settings');
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', '設定');

    const head = h('div', 'sm-panel-head');
    head.appendChild(h('h2', 'sm-panel-title', '設定'));
    const closeButton = makeButton('sm-icon-btn', '×', 'toggle-settings');
    closeButton.setAttribute('aria-label', '設定を閉じる');
    head.appendChild(closeButton);
    panel.appendChild(head);

    const body = h('div', 'sm-settings-body');
    body.appendChild(h('div', 'sm-settings-label', '単語の訳を表示するタイミング'));

    const options: Array<{ mode: LookupMode; title: string; description: string }> = [
      {
        mode: 'auto',
        title: '自動モード',
        description: '単語を見つけたら、すぐに意味を検索してカードを表示します。',
      },
      {
        mode: 'manual',
        title: '手動モード',
        description: '単語を見つけても検索せず、「訳を表示」を押したときだけ表示します。',
      },
    ];
    const group = h('div', 'sm-mode-options');
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', '検索モード');
    for (const option of options) {
      const selected = lookupMode === option.mode;
      const button = h('button', `sm-mode-option${selected ? ' is-selected' : ''}`);
      button.type = 'button';
      button.dataset.action = 'set-mode';
      button.dataset.mode = option.mode;
      button.setAttribute('role', 'radio');
      button.setAttribute('aria-checked', String(selected));
      button.appendChild(h('span', 'sm-mode-title', option.title));
      button.appendChild(h('span', 'sm-mode-desc', option.description));
      group.appendChild(button);
    }
    body.appendChild(group);

    if (settingsError) {
      body.appendChild(h('p', 'sm-error', settingsError));
    }
    body.appendChild(
      h(
        'p',
        'sm-note',
        '覚えた単語は、どちらのモードでもカードを表示しません。設定はこのブラウザ内に保存されます。',
      ),
    );
    panel.appendChild(body);
    return panel;
  }

  /** 手動モードで見つけた単語を、検索せずに「訳を表示」するか選ぶ通知バー */
  function renderPending(pending: PendingWord): HTMLElement {
    const bar = h('section', 'sm-pending');
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', '見つけた単語の訳を表示');

    const main = h('div', 'sm-pending-main');
    main.appendChild(h('div', 'sm-pending-label', '見つけた単語'));
    main.appendChild(h('div', 'sm-pending-word', pending.word));
    bar.appendChild(main);

    bar.appendChild(makeButton('sm-pending-btn', '訳を表示', 'lookup-pending'));
    const closeButton = makeButton('sm-icon-btn', '×', 'dismiss-pending');
    closeButton.setAttribute('aria-label', '訳を表示せずに通知を閉じる');
    bar.appendChild(closeButton);
    return bar;
  }

  function renderButtons(): HTMLElement {
    const buttons = h('div', 'sm-buttons');
    buttons.appendChild(renderThemeButton());
    buttons.appendChild(renderLauncher());
    buttons.appendChild(renderSettingsButton());
    return buttons;
  }

  function render(): void {
    if (!root) return;
    root.replaceChildren();

    if (themeOpen) {
      root.appendChild(renderThemePanel());
    } else if (panelOpen) {
      root.appendChild(renderPanel());
    } else if (settingsOpen) {
      root.appendChild(renderSettingsPanel());
    } else if (card) {
      root.appendChild(renderCard(card));
    }
    if (pendingWord) {
      root.appendChild(renderPending(pendingWord));
    }
    root.appendChild(renderButtons());
  }

  function onClick(event: MouseEvent): void {
    const target = event.target as Element | null;
    const actionElement = target?.closest?.('[data-action]') as HTMLElement | null;
    if (!actionElement || !root?.contains(actionElement)) return;

    switch (actionElement.dataset.action) {
      case 'close-card':
        card = null;
        render();
        break;

      case 'toggle-theme': {
        const next = !themeOpen;
        themeOpen = next;
        if (next) {
          panelOpen = false;
          settingsOpen = false;
        }
        render();
        if (next) void ensureClueTranslation();
        break;
      }

      case 'toggle-wordbook': {
        const next = !panelOpen;
        panelOpen = next;
        if (next) {
          themeOpen = false;
          settingsOpen = false;
        }
        // 開き直したときに前回の操作メッセージが残らないようにする
        panelNotice = null;
        render();
        if (next) void refreshHistory();
        break;
      }

      case 'toggle-settings': {
        const next = !settingsOpen;
        settingsOpen = next;
        if (next) {
          themeOpen = false;
          panelOpen = false;
          settingsError = null;
        }
        render();
        break;
      }

      case 'switch-tab': {
        const tab = actionElement.dataset.tab;
        if (tab === 'history' || tab === 'known') {
          panelTab = tab;
          panelNotice = null;
          render();
        }
        break;
      }

      case 'mark-known': {
        const term = actionElement.dataset.term;
        if (term) void markKnown(term);
        break;
      }

      case 'unmark-known': {
        const term = actionElement.dataset.term;
        if (term) void unmarkKnown(term);
        break;
      }

      case 'delete-known': {
        const term = actionElement.dataset.term;
        if (term) void deleteKnown(term);
        break;
      }

      case 'set-mode': {
        const mode = actionElement.dataset.mode;
        if (mode === 'auto' || mode === 'manual') void setMode(mode);
        break;
      }

      case 'lookup-pending': {
        const pending = pendingWord;
        if (pending) void handleWord(pending.word, pending.kind, { manualRequest: true });
        break;
      }

      case 'dismiss-pending':
        pendingWord = null;
        render();
        break;

      case 'show-word': {
        const term = actionElement.dataset.term;
        // 覚えた単語タブの行からも意味カードを開けるよう、履歴と覚えた単語の両方から探す
        const entry = term
          ? (history.find((item) => item.term === term) ??
            knownWords.find((item) => item.term === term))
          : undefined;
        if (entry) {
          card = { status: 'ready', entry };
          panelOpen = false;
          themeOpen = false;
          settingsOpen = false;
          render();
        }
        break;
      }

      case 'retry': {
        const word = actionElement.dataset.word;
        const kind = actionElement.dataset.kind as WordKind | undefined;
        // 再試行はユーザーの明示操作なので、手動モードでも通知バーを経由せずすぐ調べる
        if (word && kind) void handleWord(word, kind, { manualRequest: true });
        break;
      }

      case 'retry-clue':
        void ensureClueTranslation(true);
        break;

      case 'copy-word': {
        const word = actionElement.dataset.word;
        if (word) void copyValue(word, actionElement);
        break;
      }

      case 'copy-clue':
        if (currentClue) void copyValue(currentClue, actionElement);
        break;

      case 'clear-history':
        if (
          globalThis.confirm('単語帳の履歴をすべて削除しますか？（意味のキャッシュは残ります）')
        ) {
          void clearHistory();
        }
        break;

      default:
        break;
    }
  }

  function mount(): void {
    if (host) return;

    host = document.createElement('div');
    host.id = 'strands-meaning-extension-root';
    // host 自体は 0x0 にしておき、ページ側の操作を邪魔しない
    host.style.all = 'initial';
    host.style.position = 'fixed';
    host.style.top = '0';
    host.style.left = '0';
    host.style.width = '0';
    host.style.height = '0';
    host.style.zIndex = '2147483647';

    const shadow = host.attachShadow({ mode: 'open' });
    const styleElement = document.createElement('style');
    styleElement.textContent = styles;
    shadow.appendChild(styleElement);

    root = h('div', 'sm-root');
    root.addEventListener('click', onClick);
    shadow.appendChild(root);

    document.documentElement.appendChild(host);
    render();
    void refreshHistory();
    browser.storage.onChanged.addListener(onStorageChanged);
  }

  function destroy(): void {
    requestSeq++;
    clueRequestSeq++;
    browser.storage.onChanged.removeListener(onStorageChanged);
    host?.remove();
    host = null;
    root = null;
  }

  return { mount, destroy, handleWord, setThemeClue };
}
