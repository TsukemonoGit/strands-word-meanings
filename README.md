# Strands Word Meanings

NYT Strands（ https://www.nytimes.com/games/strands ）で有効な英単語が確定した瞬間に、その単語の意味を画面右下のカードに表示するブラウザ拡張機能です。日本語訳と英語の定義をセットで表示し、出会った単語は「単語帳」に残ります。

## できること

- テーマ語・スパングラム・ヒント用の非テーマ語（有効な単語すべて）が確定した瞬間に意味カードを表示
- 設定パネルで「自動モード」「手動モード」を切り替え（手動モードでは見つけた単語の通知バーから「意味を表示」を押したときだけ検索）
- 右下の `THEME` ボタンを押すと、TODAY'S THEME の英文と日本語訳をパネルで表示（押したときだけ翻訳）
- 発音記号、短い日本語訳（見出し）、品詞、語義ごとの日本語訳と英語定義、例文を表示
- 意味カードの単語の横に Weblio 英和辞典と Google 翻訳へのリンクを常設（取得失敗時も自分で確認できる）
- 意味カードの単語を「コピー」ボタンでクリップボードへコピー
- THEME パネルにテーマ英文の Google 翻訳リンクとコピーボタンを常設（翻訳の取得に失敗しても確認できる）
- 一度調べた単語はブラウザ内にキャッシュ
- 単語帳パネルで、これまでに出会った単語を振り返ったり、意味カードを開き直したりできる
- 単語帳の「覚えた単語」タブに移した単語は、今後見つけてもカードを表示しない（「覚えてない」で履歴へ戻す、「削除」でリストから消す）
- 手動モードで見送った単語や、翻訳に失敗した単語は「未翻訳」タブに残り、あとから意味を表示できる
- Chrome / Edge（Manifest V3）と Firefox（Manifest V2、Firefox for Android を含む）に対応

## セットアップ

```bash
npm install
```

### Chrome / Edge 向け

```bash
npm run build
```

1. `chrome://extensions`（Edge は `edge://extensions`）を開く
2. 「デベロッパーモード」を有効にする
3. 「パッケージ化されていない拡張機能を読み込む」から `.output/chrome-mv3` フォルダを選ぶ
4. https://www.nytimes.com/games/strands を開く（既に開いている場合は再読み込み）

### Firefox 向け

```bash
npm run build:firefox
```

1. `about:debugging#/runtime/this-firefox` を開く
2. 「一時的なアドオンを読み込む」から `.output/firefox-mv2/manifest.json` を選ぶ
3. https://www.nytimes.com/games/strands を開く（既に開いている場合は再読み込み）

※ Firefox の一時的なアドオンは Firefox を再起動すると解除されます。常駐させる場合は署名が必要です。

### Firefox for Android 向け（AMO 配布）

`npm run build:firefox` の成果物（`.output/firefox-mv2`）は Firefox for Android 向けの設定を含んでいます。

- `browser_specific_settings.gecko.id`: `strands-word-meanings@strands-extension.local`（AMO 初回公開前に必要なら `wxt.config.ts` で変更）
- `browser_specific_settings.gecko_android.strict_min_version`: `142.0`
- `browser_specific_settings.gecko.strict_min_version`: `140.0`
- `browser_specific_settings.gecko.data_collection_permissions.required`: `["websiteContent"]`（調べた単語・テーマ文を外部 API に送信するため）

AMO（https://addons.mozilla.org/developers/）で Firefox 拡張として提出すると、`gecko_android` の指定により Android 互換として扱われます。zip は `npm run zip:firefox` で作成できます。Android 標準版の Firefox ではファイルからの直接インストールができないため、AMO 経由（公開または審査付き配布）でインストールする形になります。Android Chrome は拡張機能に非対応です。

## 使い方

- Strands で単語を入力して確定すると、右下に意味カードが表示されます。
- カードの単語の横にある `Weblio ↗` / `Google 翻訳 ↗` から、外部サイトで意味を確認できます。
- カードの「コピー」で、その単語をクリップボードへコピーできます。
- カードの `×` で閉じられます。次の単語を確定すると新しいカードに切り替わります。
- 右下の「THEME」ボタンで、TODAY'S THEME の英文と日本語訳のパネルを開閉します。翻訳はボタンを初めて押したときに取得し、結果はキャッシュされます。翻訳を取得できなかったときも、パネル内の `Google 翻訳 ↗` で自分で確認できます。「コピー」でテーマの英文をコピーできます。
- 右下の「単語帳」ボタンで履歴パネルを開閉します。各行は「単語・意味・`意味 ›`」の並びで、押すと意味カードが開きます。カード左上の `←` で開いていたタブへ戻れます。THEME・単語帳・設定・意味カードは同時に 1 つだけ表示されます（手動モードの通知バーはパネルと並んで表示されます）。
- 履歴の各行にある「覚えた」で、その単語を履歴から外して「覚えた単語」へ移せます。覚えた単語は自動・手動どちらのモードでも、見つけてもカードを表示せず履歴にも追加しません。
- 「覚えた単語」タブの各行には「覚えてない」と「削除」があります。「覚えてない」はその単語を履歴へ戻し、次回見つけたときはまたカードを表示します。「削除」は覚えた単語リストからその単語を消します（削除した単語も、次回見つけるとカードを表示して履歴に追加されます）。
- 「履歴をクリア」で履歴を全件削除します（意味のキャッシュと「覚えた単語」は残ります）。「覚えた単語」は最大 500 件です。
- 「未翻訳」タブには、手動モードで「×」を押した単語や、翻訳に失敗した単語が残ります。行の `意味 ›` を押すと検索し、成功すると履歴へ移ります。「削除」で未翻訳リストから消せます。
- 右下の「設定」ボタンで検索モードを切り替えます。
  - **自動モード**（既定）：単語を見つけたらすぐに検索してカードを表示します。
  - **手動モード**：単語を見つけても検索せず、右下に「見つけた単語　意味を表示　×」の通知バーだけを表示します。「意味を表示」を押したときだけ検索してカードを表示し、「×」で見送ります。見送った単語は「未翻訳」タブに残るので、あとから意味を表示できます。
- 設定・単語帳・覚えた単語・未翻訳の単語は `browser.storage.local` に保存され、同じブラウザの別タブや再起動後も共有されます（Chrome と Firefox の間、別端末とは共有されません）。

## 仕組み

- **単語の検出**: NYT が読み上げ用に公開している `data-testid="strands-status-announcer"`（例: `Theme word found. 1 of 6 theme words found.` / `Non-theme word found`）と `data-testid="strands-word-progress"` を `MutationObserver` で監視しています。クラス名はビルドごとに変わるため使いません。
- **テーマ文の取得**: `#riddle` 内の clue 要素（`[class*="clue"]`）から TODAY'S THEME の英文を取り出し、同じ監視で変化を拾います。翻訳は `THEME` ボタンを押したときに取得します。
- **英語の定義**: [Free Dictionary API](https://dictionaryapi.dev/)（`api.dictionaryapi.dev`、API キー不要）
- **日本語訳**: Google 翻訳の非公式エンドポイント（`translate.googleapis.com`、API キー不要）
- **外部リンク**: 意味カードから Weblio 英和辞典（`ejje.weblio.jp/content/{word}`）と Google 翻訳（`translate.google.com`）を新しいタブで開けます。
- **キャッシュと単語帳**: `browser.storage.local` に保存（単語帳は最大 200 件、覚えた単語は最大 500 件、未翻訳の単語は最大 200 件、テーマ文の訳もキャッシュ）
- **設定**: 検索モード（`auto` / `manual`）を `browser.storage.local` に保存し、別タブの変更も `storage.onChanged` で反映

辞書で見つかった単語は「見出しの訳語＋語義（日本語訳・英語定義・例文）」を表示します。辞書に載っていない単語（スパングラムの複合語など）は、単語そのものの訳語だけを表示します。翻訳や辞書の取得に失敗した場合は、取得できた範囲で表示し、カードに再試行ボタンを出します。

## 外部通信とプライバシー

- 確定した単語とその語義テキスト、および `THEME` ボタンを押したときのテーマ文のみを、上記 2 つの API に送信します。
- ページ全体の内容やアカウント情報の収集・送信は行いません。
- 上記の送信内容を Firefox のデータ収集申告では `websiteContent` として宣言しています。
- API キーやパスワードの入力は不要です。
- 履歴とキャッシュはブラウザ内（`browser.storage.local`）にのみ保存されます。

## 注意点

- NYT 側のページ構造や文言が変わると、検出や表示が動かなくなる可能性があります。その場合は `lib/detect.ts` の判定を修正してください。
- Google 翻訳の非公式エンドポイントは予告なく仕様変更・利用制限される可能性があります。使えなくなった場合も英語の辞書定義は表示されます。
- 非公式の個人利用向け拡張機能であり、NYT とは関係ありません。

## 開発

```bash
npm run dev            # Chrome 向け開発モード
npm run dev:firefox    # Firefox 向け開発モード
npm run compile        # 型チェック (tsc --noEmit)
npm test               # ユニットテスト (Vitest)
npm run build          # Chrome / Edge 向けビルド
npm run build:firefox  # Firefox 向けビルド
npm run zip            # Chrome 向け zip 作成
npm run zip:firefox    # Firefox 向け zip 作成
```

### ディレクトリ構成

```text
.
├─ wxt.config.ts           # manifest 定義（permissions / host_permissions）
├─ entrypoints/
│  ├─ background.ts        # 辞書・翻訳の取得、キャッシュ、単語帳の保存
│  └─ content.ts           # Strands ページでの監視と UI の起動
├─ lib/
│  ├─ detect.ts            # NYT の DOM から確定単語・テーマ文を検出
│  ├─ dictionary.ts        # 辞書・翻訳 API の呼び出しとレスポンス整形
│  ├─ links.ts             # Weblio・Google 翻訳へのリンク URL 生成
│  ├─ settings.ts          # 検索モード設定の既定値・検証
│  ├─ untranslated.ts      # 未翻訳の単語リストの追加・削除
│  ├─ wordbook.ts          # 履歴と「覚えた単語」の移動ロジック
│  └─ types.ts             # 共有型
├─ components/
│  ├─ strands-ui.ts        # Shadow DOM の意味カード・単語帳・設定・テーマ訳 UI
│  └─ styles.ts            # UI の CSS
└─ tests/                  # 検出・整形・設定・単語帳・未翻訳リストのユニットテスト
```
