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

const THEME_SWATCHES: Array<{
  id: ThemePreset;
  name: string;
  dots: [string, string, string];
}> = [
  { id: 'monokai-classic', name: 'Classic', dots: ['#272822', '#a6e22e', '#f92672'] },
  { id: 'monokai-pro', name: 'Pro', dots: ['#221f22', '#a9dc76', '#ff6188'] },
  { id: 'light', name: 'Light', dots: ['#ffffff', '#0284c7', '#e11d48'] },
];

const FRAMEWORKS: Array<{ id: FrameworkTab; label: string }> = [
  { id: 'pytorch', label: 'PyTorch' },
  { id: 'jax', label: 'JAX' },
  { id: 'tensorflow', label: 'TF' },
  { id: 'mxnet', label: 'MXNet' },
  { id: 'auto', label: 'Auto' },
];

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
    <div
      className="mk-studio-root"
      data-studio-theme={settings.theme}
      style={{ minHeight: 'auto', width: 350 }}
    >
      <header className="mk-topbar">
        <div>
          <div className="mk-brand-title">{t(lang, 'appTitle')}</div>
          <div style={{ fontSize: 11, color: 'var(--mk-fg-muted)' }}>
            {t(lang, 'appSubtitle')}
          </div>
        </div>

        <div className="mk-lang-switch" title="Vietnamese / English">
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
          style={{ width: '100%', padding: '8px 12px' }}
          onClick={() => void openStudio()}
        >
          {t(lang, 'openStudio')} (Alt+V)
        </button>

        {/* Theme & Workspace Controls */}
        <div className="mk-card" style={{ marginBottom: 0 }}>
          <div
            style={{
              fontSize: 11,
              color: 'var(--mk-cyan)',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              marginBottom: 7,
            }}
          >
            {t(lang, 'themeLabel')}
          </div>
          <div className="mk-swatch-grid">
            {THEME_SWATCHES.map((sw) => (
              <button
                key={sw.id}
                type="button"
                className={`mk-swatch-card ${settings.theme === sw.id ? 'active' : ''}`}
                onClick={() => update({ theme: sw.id })}
              >
                <div className="mk-swatch-dots">
                  {sw.dots.map((c, idx) => (
                    <span key={idx} style={{ background: c }} />
                  ))}
                </div>
                <span style={{ fontSize: 11.5, fontWeight: 600 }}>{sw.name}</span>
              </button>
            ))}
          </div>

          <div
            style={{
              fontSize: 11,
              color: 'var(--mk-orange)',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              marginTop: 12,
              marginBottom: 6,
            }}
          >
            {t(lang, 'frameworkLock')}
          </div>
          <div className="mk-segmented">
            {FRAMEWORKS.map((fw) => (
              <button
                key={fw.id}
                type="button"
                className={`mk-seg-btn ${settings.preferredFramework === fw.id ? 'active' : ''}`}
                onClick={() => update({ preferredFramework: fw.id })}
              >
                {fw.label}
              </button>
            ))}
          </div>

          <div style={{ marginTop: 10 }}>
            <ToggleRow
              label={t(lang, 'svgSmartDark')}
              checked={settings.svgSmartDark}
              onToggle={() => update({ svgSmartDark: !settings.svgSmartDark })}
            />
            <ToggleRow
              label={t(lang, 'focusMode')}
              checked={settings.focusMode}
              onToggle={() => update({ focusMode: !settings.focusMode })}
            />
            <ToggleRow
              label={t(lang, 'selectionBadges')}
              checked={settings.selectionBadgesEnabled}
              onToggle={() =>
                update({ selectionBadgesEnabled: !settings.selectionBadgesEnabled })
              }
            />
            <ToggleRow
              label={t(lang, 'inlineShapes')}
              checked={settings.inlineShapesEnabled}
              onToggle={() =>
                update({ inlineShapesEnabled: !settings.inlineShapesEnabled })
              }
            />
            <ToggleRow
              label={t(lang, 'referencePeek')}
              checked={settings.referencePeekEnabled}
              onToggle={() =>
                update({ referencePeekEnabled: !settings.referencePeekEnabled })
              }
            />
            <ToggleRow
              label={t(lang, 'exerciseWorkbench')}
              checked={settings.exerciseWorkbenchEnabled}
              onToggle={() =>
                update({ exerciseWorkbenchEnabled: !settings.exerciseWorkbenchEnabled })
              }
            />
          </div>
        </div>

        {/* AI Provider Quick Switch */}
        <div className="mk-card" style={{ marginBottom: 0 }}>
          <div
            style={{
              fontSize: 11,
              color: 'var(--mk-purple)',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              marginBottom: 6,
            }}
          >
            {t(lang, 'aiSettings')}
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

const ToggleRow: React.FC<{
  label: string;
  checked: boolean;
  onToggle: () => void;
}> = ({ label, checked, onToggle }) => (
  <div
    className="mk-toggle-row"
    role="switch"
    aria-checked={checked}
    tabIndex={0}
    onClick={onToggle}
    onKeyDown={(e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        onToggle();
      }
    }}
  >
    <span style={{ fontSize: 12 }}>{label}</span>
    <span className={`mk-switch ${checked ? 'on' : ''}`}>
      <span className="mk-switch-knob" />
    </span>
  </div>
);
