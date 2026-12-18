import { defineConfig } from 'wxt';

const API_HOST_PERMISSIONS = [
  'https://api.dictionaryapi.dev/*',
  'https://translate.googleapis.com/*',
];

/**
 * Firefox / Firefox for Android 向けの拡張 ID。
 * AMO で初回公開すると変更しづらくなるため、公開前に必要なら差し替える。
 */
const FIREFOX_ADDON_ID = 'strands-word-meanings@strands-extension.local';

export default defineConfig({
  manifest: ({ manifestVersion, browser }) => ({
    name: 'Strands Word Meanings',
    description:
      'NYT Strands で確定した英単語の意味を、日本語訳と英語定義ですぐに表示します。',
    permissions:
      manifestVersion === 2
        ? ['storage', ...API_HOST_PERMISSIONS]
        : ['storage'],
    ...(manifestVersion === 2
      ? {}
      : { host_permissions: API_HOST_PERMISSIONS }),
    // Firefox 拡張として AMO で配布し、Firefox for Android でも使えるようにする。
    // - 2025-11-03 以降の新規拡張は data_collection_permissions の申告が必須
    //   （検索した単語・テーマ文を外部 API へ送るため websiteContent を申告）
    // - gecko_android を指定すると AMO 上で Android 対応として扱われる
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: {
              id: FIREFOX_ADDON_ID,
              strict_min_version: '140.0',
              data_collection_permissions: {
                required: ['websiteContent'],
              },
            },
            gecko_android: {
              strict_min_version: '142.0',
            },
          },
        }
      : {}),
  }),
});
