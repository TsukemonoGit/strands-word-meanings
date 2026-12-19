/**
 * 拡張 UI のスタイル。Shadow DOM 内に閉じ込めるので NYT 側の CSS と干渉しない。
 */
export const styles = `
:host {
  all: initial;
  /* OS・ブラウザがダークテーマでも、拡張 UI の文字色と背景色を反転させない */
  color-scheme: light;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

.sm-root {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 2147483647;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
  max-width: calc(100vw - 24px);
  pointer-events: none;
  /* 背景が白系のため、文字は十分に濃い色を使う（ダークテーマ環境での視認性対策） */
  color: #111111;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Kaku Gothic ProN",
    "Hiragino Sans", "Yu Gothic UI", Meiryo, sans-serif;
  font-size: 14px;
  line-height: 1.5;
  text-align: left;
  letter-spacing: normal;
}

/* ここで color を指定すると .sm-root button の詳細度が各ボタンのクラスより高くなり、
   文字色が上書きされてしまうため指定しない（色は各ボタンのクラスで決める）。 */
.sm-root button {
  font-family: inherit;
  margin: 0;
}

.sm-card,
.sm-panel {
  pointer-events: auto;
  width: min(360px, calc(100vw - 24px));
  background-color: #ffffff;
  color: #111111;
  border: 1px solid #bdb4a0;
  border-radius: 16px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.26), 0 2px 6px rgba(0, 0, 0, 0.1);
  animation: sm-in 0.18s ease-out;
}

.sm-card {
  max-height: min(68vh, 560px);
  overflow-y: auto;
  padding: 14px 16px;
}

@keyframes sm-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .sm-card,
  .sm-panel,
  .sm-clue,
  .sm-pending {
    animation: none;
  }
}

.sm-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.sm-card-head-main {
  flex: 1 1 auto;
  min-width: 0;
}

.sm-word-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
}

.sm-word {
  margin: 0;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: 0.04em;
  line-height: 1.2;
  color: #111111;
  word-break: break-word;
}

/* 単語の横に常設する外部リンク（Weblio / Google 翻訳） */
.sm-word-links {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
}

.sm-word-link {
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
  color: #0f4f7a;
  text-decoration: underline;
  text-underline-offset: 2px;
  overflow-wrap: anywhere;
}

.sm-word-link::after {
  content: " ↗";
  text-decoration: none;
  display: inline-block;
}

.sm-word-link:hover {
  color: #0a3552;
}

.sm-word-link:focus-visible {
  outline: 2px solid #1c6fa8;
  outline-offset: 2px;
  border-radius: 3px;
}

/* 単語・テーマをクリップボードへコピーするボタン */
.sm-copy-btn {
  pointer-events: auto;
  appearance: none;
  padding: 1px 7px;
  border: 1px solid #a89f8a;
  border-radius: 6px;
  background-color: #ffffff;
  color: #1f1c17;
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
}

.sm-copy-btn:hover {
  background-color: #f1ecdf;
}

.sm-copy-btn:focus-visible {
  outline: 2px solid #1c6fa8;
  outline-offset: 2px;
}

.sm-phonetic {
  margin-top: 2px;
  font-size: 13px;
  color: #4a4538;
  font-family: "Segoe UI", Arial, sans-serif;
}

.sm-gloss {
  margin-top: 4px;
  font-size: 15px;
  font-weight: 700;
  color: #111111;
  overflow-wrap: anywhere;
}

.sm-badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid transparent;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.4;
  white-space: nowrap;
}

.sm-badge-theme {
  background: #d4ebfb;
  color: #0f4f7a;
  border-color: #a3d3f2;
}

.sm-badge-spangram {
  background: #fbeab0;
  color: #554000;
  border-color: #e6cc62;
}

.sm-badge-non-theme {
  background: #e9e4d5;
  color: #38342a;
  border-color: #cbc3ad;
}

.sm-badge-already-found {
  background: #e4e4e4;
  color: #333333;
  border-color: #c9c9c9;
}

.sm-icon-btn {
  pointer-events: auto;
  appearance: none;
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: #3f3a30;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}

.sm-icon-btn:hover {
  background: #ece6d6;
  color: #111111;
}

.sm-icon-btn:focus-visible,
.sm-history-item:focus-visible,
.sm-row-action:focus-visible,
.sm-tab:focus-visible,
.sm-mode-option:focus-visible,
.sm-pending-btn:focus-visible,
.sm-btn:focus-visible {
  outline: 2px solid #1c6fa8;
  outline-offset: 2px;
}

/* 結合ピル内のボタンは、外枠の overflow: hidden でフォーカスリングが切れないよう内側に描く */
.sm-theme-btn:focus-visible,
.sm-launcher:focus-visible,
.sm-settings-btn:focus-visible {
  outline: 2px solid #1c6fa8;
  outline-offset: -3px;
}

.sm-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 10px;
}

.sm-sense {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-top: 10px;
  border-top: 1px solid #d8d1bf;
}

.sm-sense:first-child {
  padding-top: 0;
  border-top: none;
}

.sm-pos {
  font-size: 12px;
  font-weight: 700;
  color: #0f4f7a;
}

.sm-ja {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: #111111;
}

.sm-ja.is-missing {
  font-size: 13px;
  font-weight: 400;
  font-style: italic;
  color: #4a4538;
}

.sm-en {
  margin: 0;
  font-size: 13px;
  color: #2f2c25;
  overflow-wrap: anywhere;
}

.sm-example {
  margin: 2px 0 0;
  font-size: 12px;
  font-style: italic;
  color: #4a4538;
  overflow-wrap: anywhere;
}

.sm-note {
  margin: 0;
  font-size: 12px;
  color: #4a4538;
  overflow-wrap: anywhere;
}

.sm-loading {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  font-size: 13px;
  color: #3f3a30;
}

.sm-spinner {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid #d8d2c2;
  border-top-color: #1c6fa8;
  animation: sm-spin 0.8s linear infinite;
  flex: 0 0 auto;
}

@keyframes sm-spin {
  to {
    transform: rotate(360deg);
  }
}

.sm-error {
  margin: 0;
  font-size: 13px;
  color: #8a1f1f;
  overflow-wrap: anywhere;
}

.sm-actions {
  display: flex;
  gap: 8px;
  margin-top: 2px;
}

.sm-btn {
  pointer-events: auto;
  appearance: none;
  padding: 5px 10px;
  border: 1px solid #a89f8a;
  border-radius: 8px;
  background-color: #ffffff;
  color: #1f1c17;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.sm-btn:hover {
  background-color: #f1ecdf;
}

.sm-foot {
  margin-top: 10px;
  font-size: 11px;
  color: #4a4538;
}

/* THEME ボタンで開閉する TODAY'S THEME の日本語訳パネル */
.sm-clue {
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  width: min(360px, calc(100vw - 24px));
  max-height: min(60vh, 460px);
  overflow: hidden;
  background-color: #ffffff;
  color: #111111;
  border: 1px solid #bdb4a0;
  border-left: 4px solid #1c6fa8;
  border-radius: 12px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.26), 0 2px 6px rgba(0, 0, 0, 0.1);
  animation: sm-in 0.18s ease-out;
}

.sm-clue-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 10px 8px 14px;
  background-color: #f7f3e6;
  border-bottom: 1px solid #d8d1bf;
}

.sm-clue-label {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #0f4f7a;
}

.sm-clue-body {
  padding: 10px 14px 12px;
  overflow-y: auto;
}

.sm-clue-ja {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: #111111;
  overflow-wrap: anywhere;
}

.sm-clue-en {
  margin: 4px 0 0;
  font-size: 11px;
  color: #4a4538;
  overflow-wrap: anywhere;
}

/* テーマの翻訳リンクとコピー。翻訳に失敗しても外部サイトで確認できるよう常設する */
.sm-clue-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid #d8d1bf;
}

.sm-clue .sm-loading {
  padding: 0;
}

/* 右下の結合ピルボタン（THEME / 単語帳 / 設定）。外枠・角丸・影を 1 つに共有する */
.sm-buttons {
  display: inline-flex;
  align-items: stretch;
  justify-content: flex-end;
  flex-wrap: nowrap;
  overflow: hidden;
  border: 1px solid #111111;
  border-radius: 999px;
  background-color: #ffffff;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.2);
}

.sm-theme-btn,
.sm-launcher,
.sm-settings-btn {
  pointer-events: auto;
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 14px;
  border: none;
  background-color: #ffffff;
  color: #111111;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.5;
  white-space: nowrap;
  cursor: pointer;
}

.sm-theme-btn {
  border-right: 1px solid #d8d1bf;
  border-radius: 999px 0 0 999px;
  letter-spacing: 0.06em;
}

.sm-launcher {
  border-right: 1px solid #d8d1bf;
}

.sm-settings-btn {
  border-radius: 0 999px 999px 0;
}

.sm-theme-btn:not(:disabled):hover,
.sm-launcher:hover,
.sm-settings-btn:hover {
  background-color: #f1ecdf;
}

.sm-theme-btn[aria-expanded="true"],
.sm-theme-btn[aria-expanded="true"]:hover {
  background-color: #d4ebfb;
  border-right-color: #a3d3f2;
  color: #0f4f7a;
}

.sm-theme-btn:disabled {
  opacity: 0.55;
  cursor: default;
}

.sm-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border: 1px solid #e0c45a;
  border-radius: 999px;
  background: #fdf0b8;
  color: #4f3d00;
  font-size: 11px;
  font-weight: 800;
}

.sm-panel {
  display: flex;
  flex-direction: column;
  max-height: min(60vh, 460px);
  overflow: hidden;
}

.sm-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px 10px 16px;
  background-color: #f7f3e6;
  border-bottom: 1px solid #d8d1bf;
}

.sm-panel-title {
  margin: 0;
  font-size: 15px;
  font-weight: 800;
  color: #111111;
}

/* 単語帳パネル内の「履歴」「覚えた単語」「未翻訳」タブ */
.sm-tabs {
  display: flex;
  gap: 4px;
  padding: 8px 10px;
  background-color: #f7f3e6;
  border-bottom: 1px solid #d8d1bf;
}

.sm-tab {
  pointer-events: auto;
  appearance: none;
  flex: 1 1 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 7px 8px;
  border: 1px solid transparent;
  border-radius: 999px;
  background-color: transparent;
  color: #4a4538;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.4;
  cursor: pointer;
}

.sm-tab:hover {
  background-color: #ece6d6;
  color: #111111;
}

.sm-tab[aria-selected="true"] {
  background-color: #ffffff;
  border-color: #bdb4a0;
  color: #111111;
}

.sm-tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background-color: #e9e4d5;
  color: #38342a;
  font-size: 10px;
  font-weight: 800;
}

.sm-tab[aria-selected="true"] .sm-tab-count {
  background-color: #fdf0b8;
  color: #4f3d00;
}

.sm-history {
  flex: 1 1 auto;
  min-height: 0;
  list-style: none;
  margin: 0;
  padding: 6px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
  background-color: #ffffff;
}

.sm-history-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sm-history-item {
  pointer-events: auto;
  appearance: none;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
  width: 100%;
  padding: 8px 10px;
  border: none;
  border-radius: 10px;
  background-color: transparent;
  color: #111111;
  text-align: left;
  cursor: pointer;
}

/* 行の左側（単語と説明） */
.sm-history-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1 1 auto;
}

/* 行を押すと意味を表示することを、押す前に示すラベル */
.sm-row-open {
  flex: 0 0 auto;
  font-size: 11px;
  font-weight: 700;
  color: #0f4f7a;
  white-space: nowrap;
}

.sm-row-open::after {
  content: " ›";
}

.sm-row-action {
  pointer-events: auto;
  appearance: none;
  flex: 0 0 auto;
  padding: 6px 9px;
  border: 1px solid #a89f8a;
  border-radius: 8px;
  background-color: #ffffff;
  color: #1f1c17;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.3;
  white-space: nowrap;
  cursor: pointer;
}

.sm-row-action:hover {
  background-color: #f1ecdf;
}

.sm-row-action-danger {
  border-color: #d8b4b4;
  color: #8a1f1f;
}

.sm-row-action-danger:hover {
  background-color: #fbecec;
}

.sm-panel-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 14px 10px;
  background-color: #f7f3e6;
  border-top: 1px solid #d8d1bf;
}

.sm-panel-foot-note {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 11px;
  color: #4a4538;
}

/* 操作の結果は、説明文と同じ場所を差し替えて出す（一覧が動かない） */
.sm-panel-foot-note.is-notice {
  color: #0f4f7a;
  font-weight: 700;
}

/* フッターの「履歴をクリア」は、注記と並ぶので小さめにする */
.sm-panel-clear {
  flex: 0 0 auto;
  padding: 4px 9px;
  font-size: 11px;
}

.sm-history-item:hover {
  background-color: #eee8d8;
}

.sm-history-word {
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.03em;
  color: #111111;
  overflow-wrap: anywhere;
}

.sm-history-gloss {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 12px;
  color: #2f2c25;
}

.sm-empty {
  margin: 0;
  padding: 18px 16px;
  font-size: 13px;
  color: #3f3a30;
}

/* 設定パネル（自動モード / 手動モードの切り替え） */
.sm-settings-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px 14px;
  overflow-y: auto;
  background-color: #ffffff;
}

.sm-settings-label {
  font-size: 12px;
  font-weight: 700;
  color: #3f3a30;
}

.sm-mode-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sm-mode-option {
  pointer-events: auto;
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #d8d1bf;
  border-radius: 12px;
  background-color: #ffffff;
  color: #111111;
  text-align: left;
  cursor: pointer;
}

.sm-mode-option:hover {
  background-color: #f7f3e6;
}

.sm-mode-option.is-selected {
  border-color: #1c6fa8;
  background-color: #eef6fc;
  box-shadow: inset 0 0 0 1px #1c6fa8;
}

.sm-mode-title {
  display: inline-flex;
  align-items: center;
  font-size: 13px;
  font-weight: 800;
  color: #111111;
}

.sm-mode-title::before {
  content: "";
  display: inline-block;
  width: 12px;
  height: 12px;
  margin-right: 6px;
  border: 2px solid #8a8270;
  border-radius: 50%;
}

.sm-mode-option.is-selected .sm-mode-title::before {
  border-color: #1c6fa8;
  background: radial-gradient(circle, #1c6fa8 0 45%, transparent 50%);
}

.sm-mode-desc {
  font-size: 12px;
  line-height: 1.5;
  color: #4a4538;
}

/* 手動モードで見つけた単語の通知バー */
.sm-pending {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  width: min(360px, calc(100vw - 24px));
  padding: 10px 10px 10px 14px;
  background-color: #ffffff;
  color: #111111;
  border: 1px solid #bdb4a0;
  border-left: 4px solid #1c6fa8;
  border-radius: 12px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.26), 0 2px 6px rgba(0, 0, 0, 0.1);
  animation: sm-in 0.18s ease-out;
}

.sm-pending-main {
  flex: 1 1 auto;
  min-width: 0;
}

.sm-pending-label {
  font-size: 11px;
  font-weight: 700;
  color: #0f4f7a;
}

.sm-pending-word {
  font-size: 18px;
  font-weight: 800;
  letter-spacing: 0.04em;
  line-height: 1.2;
  color: #111111;
  overflow-wrap: anywhere;
}

.sm-pending-btn {
  pointer-events: auto;
  appearance: none;
  flex: 0 0 auto;
  padding: 8px 12px;
  border: 1px solid #0f4f7a;
  border-radius: 999px;
  background-color: #0f4f7a;
  color: #ffffff;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
}

.sm-pending-btn:hover {
  background-color: #0a3552;
  border-color: #0a3552;
}

@media (max-width: 540px) {
  .sm-root {
    right: 10px;
    /* Android / iOS のジェスチャーバーやホームバーに重ならないよう余白を足す */
    bottom: calc(10px + env(safe-area-inset-bottom, 0px));
    left: 10px;
    max-width: none;
    align-items: stretch;
    gap: 8px;
  }

  .sm-card,
  .sm-panel,
  .sm-clue,
  .sm-pending {
    width: auto;
    align-self: stretch;
  }

  .sm-card {
    max-height: min(50vh, 420px);
    max-height: min(50dvh, 420px);
    padding: 12px 14px;
  }

  .sm-panel,
  .sm-clue {
    max-height: min(55vh, 420px);
    max-height: min(55dvh, 420px);
  }

  .sm-clue-head {
    padding: 8px 8px 8px 12px;
  }

  .sm-clue-body {
    padding: 10px 12px;
  }

  .sm-clue-ja {
    font-size: 14px;
  }

  .sm-clue-en {
    font-size: 12px;
  }

  .sm-buttons {
    align-self: flex-end;
  }

  .sm-launcher,
  .sm-theme-btn,
  .sm-settings-btn {
    min-height: 44px;
    padding: 10px 14px;
    font-size: 14px;
  }

  .sm-icon-btn {
    width: 36px;
    height: 36px;
    font-size: 22px;
  }

  .sm-word-links {
    gap: 0 12px;
  }

  /* タップしやすいようにリンクの当たり判定を広げる */
  .sm-word-link {
    display: inline-flex;
    align-items: center;
    min-height: 32px;
    padding: 2px 4px;
    margin: -2px -4px;
    font-size: 12px;
  }

  .sm-history-item {
    min-height: 48px;
    padding: 10px 12px;
  }

  .sm-row-action {
    min-height: 40px;
    padding: 8px 10px;
    font-size: 12px;
  }

  .sm-tab {
    min-height: 40px;
    padding: 8px 10px;
    font-size: 13px;
  }

  .sm-history-word {
    font-size: 14px;
  }

  .sm-history-gloss {
    font-size: 13px;
  }

  /* 「意味 ›」は行の中で縦中央に置く。文字を少し大きくして読みやすくする */
  .sm-row-open {
    font-size: 12px;
  }

  .sm-btn {
    min-height: 40px;
    padding: 8px 14px;
    font-size: 13px;
  }

  /* フッターの注記と横に並ぶため、クリアボタンだけは低めにする */
  .sm-panel-clear {
    min-height: 34px;
    padding: 6px 10px;
    font-size: 12px;
  }

  .sm-pending {
    padding: 10px 10px 10px 12px;
  }

  .sm-pending-btn {
    min-height: 40px;
    padding: 8px 14px;
    font-size: 13px;
  }
}
`;
