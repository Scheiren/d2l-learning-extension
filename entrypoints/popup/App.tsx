import React, { useEffect, useState } from 'react';
import { t } from '../../src/i18n/messages';
import {
  getSettings,
  saveSettings,
  subscribeSettings,
} from '../../src/storage/store';
import type { RuntimeMessage } from '../../src/types/messages';
import {
  DEFAULT_SETTINGS,
  type AIProvider,
  type ExtensionSettings,
  type FrameworkTab,
  type ThemePreset,
} from '../../src/types/settings';

export const PopupApp: React.FC = () => {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    void getSettings().then(setSettings);
    return subscribeSettings(setSettings);
  }, []);

  const update = (patch: Partial<ExtensionSettings>) => {
    void saveSettings(patch).then(setSettings);
  };

  const openStudio = async () => {
    const msg: RuntimeMessage = { type: 'OPEN_SIDE_PANEL' };
    await chrome.runtime.sendMessage(msg);
    window.close();
  };

  const lang = settings.lang;

  return (
    <div className="mk-studio-root" style={{ minHeight: 'auto' }}>
      <header className="mk-topbar">
        <div className="mk-brand">
          <span className="mk-brand-dot" />
          <div>
            <div className="mk-brand-title">{t(lang, 'appTitle')}</div>
            <div style={{ fontSize: 10.5, color: '#b8b4a0' }}>
              {t(lang, 'appSubtitle')}
            </div>
          </div>
        </div>

        {/* Bilingual VI / EN Switcher */}
        <div className="mk-lang-switch">
          <button
            type="button"
            className={`mk-lang-btn ${lang === 'vi' ? 'active' : ''}`}
            onClick={() => update({ lang: 'vi' })}
          >
            VI
          </button>
          <button
            type="button"
            className={`mk-lang-btn ${lang === 'en' ? 'active' : ''}`}
            onClick={() => update({ lang: 'en' })}
          >
            EN
          </button>
        </div>
      </header>

      <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button
          type="button"
          className="mk-btn mk-btn-primary"
          style={{ width: '100%', justifyContent: 'center', padding: '8px 12px' }}
          onClick={() => void openStudio()}
        >
          ✨ {t(lang, 'openStudio')} (Alt+V)
        </button>

        {/* Monokai Theme & Reading Controls */}
        <div className="mk-card" style={{ marginBottom: 0 }}>
          <label style={{ display: 'block', marginBottom: 8 }}>
            <div style={{ fontSize: 11.5, color: '#66d9ef', fontWeight: 600, marginBottom: 4 }}>
              🎨 {t(lang, 'themeLabel')}
            </div>
            <select
              className="mk-select"
              style={{ width: '100%' }}
              value={settings.theme}
              onChange={(e) => update({ theme: e.target.value as ThemePreset })}
            >
              <option value="monokai-classic">{t(lang, 'themeClassic')}</option>
              <option value="monokai-pro">{t(lang, 'themePro')}</option>
              <option value="light">{t(lang, 'themeLight')}</option>
            </select>
          </label>

          <label style={{ display: 'block', marginBottom: 8 }}>
            <div style={{ fontSize: 11.5, color: '#fd971f', fontWeight: 600, marginBottom: 4 }}>
              ⚡ {t(lang, 'frameworkLock')}
            </div>
            <select
              className="mk-select"
              style={{ width: '100%' }}
              value={settings.preferredFramework}
              onChange={(e) =>
                update({ preferredFramework: e.target.value as FrameworkTab })
              }
            >
              <option value="pytorch">PyTorch</option>
              <option value="jax">JAX</option>
              <option value="tensorflow">TensorFlow</option>
              <option value="mxnet">MXNet</option>
              <option value="auto">Auto (Keep page default)</option>
            </select>
          </label>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginBottom: 6,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={settings.svgSmartDark}
              onChange={(e) => update({ svgSmartDark: e.target.checked })}
              style={{ accentColor: '#a6e22e' }}
            />
            <span style={{ fontSize: 12 }}>{t(lang, 'svgSmartDark')}</span>
          </label>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginBottom: 6,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={settings.focusMode}
              onChange={(e) => update({ focusMode: e.target.checked })}
              style={{ accentColor: '#a6e22e' }}
            />
            <span style={{ fontSize: 12 }}>{t(lang, 'focusMode')}</span>
          </label>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={settings.selectionBadgesEnabled}
              onChange={(e) =>
                update({ selectionBadgesEnabled: e.target.checked })
              }
              style={{ accentColor: '#a6e22e' }}
            />
            <span style={{ fontSize: 12 }}>{t(lang, 'selectionBadges')}</span>
          </label>
        </div>

        {/* Quick AI Provider Switcher */}
        <div className="mk-card" style={{ marginBottom: 0 }}>
          <div
            style={{
              fontSize: 11.5,
              color: '#ae81ff',
              fontWeight: 600,
              marginBottom: 4,
            }}
          >
            🤖 {t(lang, 'aiSettings')}
          </div>
          <select
            className="mk-select"
            style={{ width: '100%' }}
            value={settings.aiProvider}
            onChange={(e) => update({ aiProvider: e.target.value as AIProvider })}
          >
            <option value="none">{t(lang, 'aiNone')}</option>
            <option value="gemini">{t(lang, 'aiGemini')}</option>
            <option value="ollama">{t(lang, 'aiOllama')}</option>
          </select>
        </div>
      </div>
    </div>
  );
};
