import { browser } from 'wxt/browser';
import { buildWordLinks } from '../lib/links';
import type {
  ClearHistoryResponse,
  HistoryResponse,
  LookupResponse,
  RuntimeMessage,
  ThemeTranslationResponse,
  WordEntry,
  WordKind,
} from '../lib/types';
import { styles } from './styles';

type CardState =
  | { status: 'loading'; word: string; kind: WordKind }
  | { status: 'ready'; entry: WordEntry }
  | { status: 'error'; word: string; kind: WordKind; message: string };

type ClueState =
  | { status: 'loading'; clue: string }
  | { status: 'ready'; clue: string; translation: string }
  | { status: 'error'; clue: string };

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

export function createStrandsUi() {
  let host: HTMLDivElement | null = null;
  let root: HTMLDivElement | null = null;
  let history: WordEntry[] = [];
  let card: CardState | null = null;
  let clueState: ClueState | null = null;
  let currentClue: string | null = null;
  let panelOpen = false;
  let themeOpen = false;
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
      render();
    }
  }

  async function handleWord(word: string, kind: WordKind): Promise<void> {
    const seq = ++requestSeq;
    panelOpen = false;
    themeOpen = false;
    card = { status: 'loading', word, kind };
    render();

    const response = await send<LookupResponse>({ type: 'lookup', word, kind });
    if (seq !== requestSeq) return;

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
    const response = await send<ClearHistoryResponse>({ type: 'clear-history' });
    if (response?.ok) {
      history = [];
      render();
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
    cardEl.appendChild(h('div', 'sm-foot', '単語帳に保存しました'));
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

    if (history.length === 0) {
      panel.appendChild(
        h(
          'p',
          'sm-empty',
          'まだ単語を調べていません。Strands で単語を見つけると、ここに意味と一緒に追加されます。',
        ),
      );
      return panel;
    }

    const list = h('ul', 'sm-history');
    for (const entry of history) {
      const item = h('li');
      const button = h('button', 'sm-history-item');
      button.type = 'button';
      button.dataset.action = 'show-word';
      button.dataset.term = entry.term;
      button.appendChild(h('span', 'sm-history-word', entry.displayWord));
      button.appendChild(h('span', 'sm-history-gloss', historyGloss(entry)));
      item.appendChild(button);
      list.appendChild(item);
    }
    panel.appendChild(list);

    const foot = h('div', 'sm-panel-foot');
    foot.appendChild(makeButton('sm-btn', '履歴をクリア', 'clear-history'));
    panel.appendChild(foot);
    return panel;
  }

  function renderButtons(): HTMLElement {
    const buttons = h('div', 'sm-buttons');
    buttons.appendChild(renderThemeButton());
    buttons.appendChild(renderLauncher());
    return buttons;
  }

  function render(): void {
    if (!root) return;
    root.replaceChildren();

    if (themeOpen) {
      root.appendChild(renderThemePanel());
    } else if (panelOpen) {
      root.appendChild(renderPanel());
    } else if (card) {
      root.appendChild(renderCard(card));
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
        if (next) panelOpen = false;
        render();
        if (next) void ensureClueTranslation();
        break;
      }

      case 'toggle-wordbook': {
        const next = !panelOpen;
        panelOpen = next;
        if (next) themeOpen = false;
        render();
        if (next) void refreshHistory();
        break;
      }

      case 'show-word': {
        const term = actionElement.dataset.term;
        const entry = term ? history.find((item) => item.term === term) : undefined;
        if (entry) {
          card = { status: 'ready', entry };
          panelOpen = false;
          themeOpen = false;
          render();
        }
        break;
      }

      case 'retry': {
        const word = actionElement.dataset.word;
        const kind = actionElement.dataset.kind as WordKind | undefined;
        if (word && kind) void handleWord(word, kind);
        break;
      }

      case 'retry-clue':
        void ensureClueTranslation(true);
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
  }

  function destroy(): void {
    requestSeq++;
    clueRequestSeq++;
    host?.remove();
    host = null;
    root = null;
  }

  return { mount, destroy, handleWord, setThemeClue };
}
