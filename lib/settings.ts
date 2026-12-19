import type { ExtensionSettings, LookupMode } from './types';

export const SETTINGS_KEY = 'strands-meaning:settings:v1';
export const DEFAULT_SETTINGS: ExtensionSettings = { lookupMode: 'auto' };

export function isLookupMode(value: unknown): value is LookupMode {
  return value === 'auto' || value === 'manual';
}

/** storage から読んだ設定を検証し、壊れていれば既定値（自動モード）に戻す。 */
export function parseSettings(value: unknown): ExtensionSettings {
  if (typeof value === 'object' && value !== null) {
    const mode = (value as Record<string, unknown>).lookupMode;
    if (isLookupMode(mode)) return { lookupMode: mode };
  }
  return { ...DEFAULT_SETTINGS };
}
