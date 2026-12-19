/** 意味カードから開く外部辞書・翻訳サイトの URL */
export interface WordLinks {
  weblio: string;
  googleTranslate: string;
}

/** 英文を Google 翻訳で開く URL を組み立てる（翻訳の取得に失敗しても自分で確認できるように）。 */
export function buildTranslateLink(text: string): string {
  const encoded = encodeURIComponent(text.trim());
  return `https://translate.google.com/?sl=en&tl=ja&text=${encoded}&op=translate`;
}

/**
 * 単語から Weblio 英和辞典と Google 翻訳の URL を組み立てる。
 *
 * 取得失敗時や辞書未収録の単語でも、ユーザーが自分の目で確認できるようにするためのリンク。
 * 単語は小文字にそろえ、URL に安全な形へエンコードして埋め込む。
 */
export function buildWordLinks(word: string): WordLinks {
  const normalized = word.trim().toLowerCase();
  const encoded = encodeURIComponent(normalized);
  return {
    weblio: `https://ejje.weblio.jp/content/${encoded}`,
    googleTranslate: buildTranslateLink(normalized),
  };
}
