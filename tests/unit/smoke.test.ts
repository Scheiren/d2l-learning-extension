import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/types/settings';
import { MESSAGES, t } from '../../src/i18n/messages';

describe('Settings & Bilingual VI/EN Dictionary', () => {
  it('provides complete parity between VI and EN message keys', () => {
    const viKeys = Object.keys(MESSAGES.vi).sort();
    const enKeys = Object.keys(MESSAGES.en).sort();
    expect(viKeys).toEqual(enKeys);
  });

  it('switches strings accurately between VI and EN', () => {
    expect(DEFAULT_SETTINGS.lang).toBe('vi');
    expect(t('vi', 'tabPlot')).toBe('Đồ thị');
    expect(t('en', 'tabPlot')).toBe('Plots');
    expect(t('vi', 'aiOllama')).toContain('Ollama');
    expect(t('en', 'aiGemini')).toContain('Gemini');
  });
});
