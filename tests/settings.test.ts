import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, isLookupMode, parseSettings } from '../lib/settings';

describe('設定の読み込み', () => {
  it('未保存・壊れた値は自動モードに戻す', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('manual')).toEqual({ lookupMode: 'auto' });
    expect(parseSettings({ lookupMode: 'unknown' })).toEqual({ lookupMode: 'auto' });
    expect(parseSettings({})).toEqual({ lookupMode: 'auto' });
  });

  it('保存済みのモードを読み取る', () => {
    expect(parseSettings({ lookupMode: 'auto' })).toEqual({ lookupMode: 'auto' });
    expect(parseSettings({ lookupMode: 'manual' })).toEqual({ lookupMode: 'manual' });
  });

  it('モードとして有効な文字列だけを受け付ける', () => {
    expect(isLookupMode('auto')).toBe(true);
    expect(isLookupMode('manual')).toBe(true);
    expect(isLookupMode('other')).toBe(false);
    expect(isLookupMode(undefined)).toBe(false);
  });
});
