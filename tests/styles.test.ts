import { describe, expect, it } from 'vitest';
import { styles } from '../components/styles';

describe('拡張 UI のボタン配色', () => {
  it('汎用の button ルールが個別ボタンの文字色を上書きしない', () => {
    // `.sm-root button` に color を書くと詳細度がクラス指定より高くなり、
    // 各ボタンの文字色が効かなくなるため、color を持たないことを保証する
    const rootButtonRule = /\.sm-root button\s*\{([^}]*)\}/.exec(styles);
    expect(rootButtonRule).not.toBeNull();
    expect(rootButtonRule?.[1]).not.toMatch(/(^|[;\s])color\s*:/);
  });

  it('THEME・単語帳・設定は外枠・角丸を共有する結合ピルにする', () => {
    const groupRule = /\.sm-buttons\s*\{([^}]*)\}/.exec(styles);
    expect(groupRule).not.toBeNull();
    expect(groupRule?.[1]).toMatch(/border:\s*1px solid #111111\s*;/);
    expect(groupRule?.[1]).toMatch(/border-radius:\s*999px\s*;/);
    expect(groupRule?.[1]).toMatch(/overflow:\s*hidden\s*;/);
  });

  it('3 つのボタンは白背景に濃色文字で揃え、個別の枠や影を持たない', () => {
    const sharedRule = /\.sm-theme-btn,\s*\.sm-launcher,\s*\.sm-settings-btn\s*\{([^}]*)\}/.exec(
      styles,
    );
    expect(sharedRule).not.toBeNull();
    expect(sharedRule?.[1]).toMatch(/background-color:\s*#ffffff\s*;/);
    expect(sharedRule?.[1]).toMatch(/color:\s*#111111\s*;/);
    expect(sharedRule?.[1]).not.toMatch(/box-shadow/);
    expect(sharedRule?.[1]).toMatch(/border:\s*none\s*;/);
  });

  it('THEME を開いているときは薄青背景に切り替える', () => {
    expect(styles).toMatch(/\.sm-theme-btn\[aria-expanded="true"\]/);
    expect(styles).toMatch(/background-color:\s*#d4ebfb\s*;/);
  });

  it('手動モードの通知バーは「意味を表示」ボタンと濃色の文字色を持つ', () => {
    expect(styles).toMatch(/\.sm-pending-btn\s*\{[^}]*background-color:\s*#0f4f7a\s*;/);
    expect(styles).toMatch(/\.sm-pending-btn\s*\{[^}]*color:\s*#ffffff\s*;/);
    expect(styles).toMatch(/\.sm-pending-word\s*\{[^}]*color:\s*#111111\s*;/);
  });
});

describe('単語帳の行レイアウト', () => {
  it('行は横並びにして、押すと意味を表示することを「意味 ›」で示す', () => {
    // 行全体を縦積みのボタンにすると、右の操作ボタンと押し間違えやすい
    const rowRule = /\.sm-history-item\s*\{([^}]*)\}/.exec(styles);
    expect(rowRule).not.toBeNull();
    expect(rowRule?.[1]).toMatch(/flex-direction:\s*row\s*;/);
    expect(styles).toMatch(/\.sm-row-open::after\s*\{\s*content:\s*" ›";\s*\}/);
  });

  it('フッターは説明と操作を左右に分け、操作結果は同じ場所に出す', () => {
    const footRule = /\.sm-panel-foot\s*\{([^}]*)\}/.exec(styles);
    expect(footRule).not.toBeNull();
    expect(footRule?.[1]).toMatch(/justify-content:\s*space-between\s*;/);
    // 操作結果を別の行として挿し込むと一覧が上下に動くため、説明文を差し替える
    expect(styles).toMatch(/\.sm-panel-foot-note\.is-notice\s*\{[^}]*color:\s*#0f4f7a\s*;/);
  });
});
