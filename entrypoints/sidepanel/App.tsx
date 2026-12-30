import React, { useEffect, useState } from 'react';
import { buildVisualSpecFromSelection } from '../../src/engine/math-ast';
import { t } from '../../src/i18n/messages';
import {
  deleteSavedNote,
  getActiveSelection,
  getSettings,
  listSavedNotes,
  saveSettings,
  saveVisualNote,
  subscribeActiveSelection,
  subscribeSettings,
  type SavedVisualNote,
} from '../../src/storage/store';
import type { RuntimeMessage } from '../../src/types/messages';
import type { SelectionBundle } from '../../src/types/selection';
import {
  DEFAULT_SETTINGS,
  type AIProvider,
  type ExtensionSettings,
} from '../../src/types/settings';
import type { VisualSpec } from '../../src/types/visual-spec';
import { VisualWorkspaceCard } from '../../src/components/studio/VisualWorkspaceCard';
import { MermaidDiagram } from '../../src/components/diagrams/MermaidDiagram';

const DEMO_BUNDLES: Array<{ labelVi: string; labelEn: string; bundle: SelectionBundle }> = [
  {
    labelVi: '▦ 1.1.3.2 Tensor Broadcasting (3×1) + (1×2)',
    labelEn: '▦ 1.1.3.2 Tensor Broadcasting (3×1) + (1×2)',
    bundle: {
      id: 'demo-broadcast',
      mode: 'topic',
      pageUrl: 'https://d2l.ai/chapter_preliminaries/ndarray.html#sec-broadcasting',
      pageTitle: '1.1 Data Manipulation',
      sectionId: 'sec-broadcasting',
      sectionTitle: '1.1.3.2 Broadcasting',
      formulas: [],
      proseContext:
        'Matrix a of shape (3, 1) and b of shape (1, 2) broadcast elementwise to (3, 2).',
      codeSnippets: [
        'a = torch.arange(3).reshape((3, 1))\nb = torch.arange(2).reshape((1, 2))\na + b',
      ],
      detectedTensorOp: {
        kind: 'broadcast',
        shapeA: [3, 1],
        shapeB: [1, 2],
        operator: '+',
        rawCode: 'a + b',
      },
      createdAt: Date.now(),
    },
  },
  {
    labelVi: '📈 1.4.1 Đạo hàm & Tiếp tuyến L(w) = 3w² − 4w + 2',
    labelEn: '📈 1.4.1 Derivative & Tangent L(w) = 3w² − 4w + 2',
    bundle: {
      id: 'demo-calculus',
      mode: 'single',
      pageUrl: 'https://d2l.ai/chapter_preliminaries/calculus.html#derivatives',
      pageTitle: '1.4 Calculus',
      sectionId: 'derivatives',
      sectionTitle: '1.4.1 Derivatives',
      formulas: [
        {
          id: 'eq-calculus-auto-1',
          rawLatex: '\\[L(w) = 3w^2 - 4w + 2 \\tag{1.4.1}\\]',
          cleanLatex: 'L(w) = 3w^2 - 4w + 2',
          lhs: 'L(w)',
          computableRhs: '3w^2 - 4w + 2',
          tag: '1.4.1',
          isDisplay: true,
        },
      ],
      proseContext: 'Squared error loss on three examples with labels 1, 1, 0.',
      codeSnippets: ['def loss(w): return 3 * w ** 2 - 4 * w + 2'],
      createdAt: Date.now(),
    },
  },
  {
    labelVi: '∑ Nhóm Hàm Kích hoạt (ReLU • Sigmoid • Tanh)',
    labelEn: '∑ Activation Group (ReLU • Sigmoid • Tanh)',
    bundle: {
      id: 'demo-activations',
      mode: 'topic',
      pageUrl: 'https://d2l.ai/chapter_multilayer-perceptrons/mlp.html',
      pageTitle: '5.1 Multilayer Perceptrons',
      sectionTitle: '5.1.2 Activation Functions',
      formulas: [],
      proseContext: 'Compare ReLU, Sigmoid, and Tanh activations and saturation.',
      codeSnippets: ['y = torch.relu(x)'],
      createdAt: Date.now(),
    },
  },
];

export const SidePanelApp: React.FC = () => {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [selection, setSelection] = useState<SelectionBundle | null>(null);
  const [spec, setSpec] = useState<VisualSpec | null>(null);
  const [savedParams, setSavedParams] = useState<Record<string, number> | undefined>(
    undefined,
  );
  const [showAiDrawer, setShowAiDrawer] = useState(false);
  const [showNotesDrawer, setShowNotesDrawer] = useState(false);
  const [notes, setNotes] = useState<SavedVisualNote[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [ollamaStatus, setOllamaStatus] = useState<string | null>(null);

  const flashToast = (msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => setStatusToast(null), 2600);
  };

  const updateSettings = (patch: Partial<ExtensionSettings>) => {
    void saveSettings(patch).then(setSettings);
  };

  const loadSelection = (bundle: SelectionBundle) => {
    setSelection(bundle);
    setSavedParams(undefined);
    setSpec(buildVisualSpecFromSelection(bundle));
  };

  useEffect(() => {
    void getSettings().then(setSettings);
    void listSavedNotes().then(setNotes);
    void getActiveSelection().then((active) => {
      if (active) loadSelection(active);
    });

    const unsubSettings = subscribeSettings(setSettings);
    const unsubSel = subscribeActiveSelection(loadSelection);
    return () => {
      unsubSettings();
      unsubSel();
    };
  }, []);

  const requestProviderOriginPermission = async (provider: AIProvider) => {
    if (!chrome.permissions?.request) return;
    try {
      if (provider === 'gemini') {
        await chrome.permissions.request({
          origins: ['https://generativelanguage.googleapis.com/*'],
        });
      } else if (provider === 'ollama') {
        await chrome.permissions.request({
          origins: ['http://localhost:11434/*', 'http://127.0.0.1:11434/*'],
        });
      }
    } catch {
      // Ignore if already granted or running in test harness
    }
  };

  const handleAiEnhance = async () => {
    if (!selection) return;
    if (settings.aiProvider === 'none') {
      setShowAiDrawer(true);
      flashToast(
        settings.lang === 'vi'
          ? 'Hãy chọn Gemini API (Free) hoặc Local Ollama bên dưới!'
          : 'Select Gemini API (Free) or Local Ollama below!',
      );
      return;
    }

    await requestProviderOriginPermission(settings.aiProvider);
    setAiLoading(true);
    try {
      const msg: RuntimeMessage = { type: 'SYNTHESIZE_AI_SPEC', bundle: selection };
      const resp = (await chrome.runtime.sendMessage(msg)) as {
        ok: boolean;
        spec?: VisualSpec;
        error?: string;
      };
      if (resp?.ok && resp.spec) {
        setSpec(resp.spec);
        flashToast(
          settings.lang === 'vi'
            ? 'Đã cập nhật minh hoạ từ AI!'
            : 'Updated visual spec with AI!',
        );
      } else {
        flashToast(resp?.error ?? 'AI Error');
        setShowAiDrawer(true);
      }
    } catch (err: unknown) {
      flashToast(err instanceof Error ? err.message : 'AI connection failed');
    } finally {
      setAiLoading(false);
    }
  };

  const handleDetectOllama = async () => {
    await requestProviderOriginPermission('ollama');
    setOllamaStatus('...');
    const msg: RuntimeMessage = {
      type: 'DETECT_OLLAMA_MODELS',
      baseUrl: settings.ollamaBaseUrl,
    };
    const resp = (await chrome.runtime.sendMessage(msg)) as {
      ok: boolean;
      models?: string[];
      error?: string;
    };
    if (resp?.ok && resp.models) {
      setOllamaModels(resp.models);
      if (resp.models.length > 0 && !resp.models.includes(settings.ollamaModel)) {
        const updated = await saveSettings({ ollamaModel: resp.models[0] });
        setSettings(updated);
      }
      setOllamaStatus(
        resp.models.length > 0
          ? `✓ Found ${resp.models.length} local model(s)`
          : 'Connected (0 models pulled — run `ollama pull qwen2.5:7b`)',
      );
    } else {
      setOllamaStatus(`✕ ${resp?.error ?? 'Ollama unreachable'}`);
    }
  };

  const handlePinToPage = async (paramValues: Record<string, number>) => {
    if (!selection || !spec) return;
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    const msg: RuntimeMessage = {
      type: 'PIN_VISUAL_TO_PAGE',
      selection,
      spec,
      paramValues,
    };
    try {
      await chrome.tabs.sendMessage(tab.id, msg);
      flashToast(t(settings.lang, 'pinnedSuccess'));
    } catch {
      flashToast(
        settings.lang === 'vi'
          ? 'Hãy mở một trang bài học trên d2l.ai để ghim!'
          : 'Open a d2l.ai lesson tab to pin inline!',
      );
    }
  };

  const handleSaveNote = async (paramValues: Record<string, number>) => {
    if (!selection || !spec) return;
    const next = await saveVisualNote({
      id: `note-${Date.now()}`,
      createdAt: Date.now(),
      pageUrl: selection.pageUrl,
      pageTitle: selection.pageTitle,
      sectionId: selection.sectionId,
      selection,
      spec,
      paramValues,
    });
    setNotes(next);
    flashToast(
      settings.lang === 'vi' ? 'Đã lưu vào Sổ tay!' : 'Saved to Study Notebook!',
    );
  };

  const lang = settings.lang;

  return (
    <div className="mk-studio-root">
      {/* Top Bar with Bilingual VI / EN Toggle, AI Config & Notebook */}
      <header className="mk-topbar">
        <div className="mk-brand">
          <span className="mk-brand-dot" />
          <span className="mk-brand-title">{t(lang, 'appTitle')}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {/* Bilingual VI / EN Switcher */}
          <div className="mk-lang-switch" title="Switch Vietnamese / English">
            <button
              type="button"
              className={`mk-lang-btn ${lang === 'vi' ? 'active' : ''}`}
              onClick={() => updateSettings({ lang: 'vi' })}
            >
              VI
            </button>
            <button
              type="button"
              className={`mk-lang-btn ${lang === 'en' ? 'active' : ''}`}
              onClick={() => updateSettings({ lang: 'en' })}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            className="mk-btn"
            style={{
              padding: '3px 8px',
              borderColor: showAiDrawer ? '#ae81ff' : undefined,
              color: settings.aiProvider !== 'none' ? '#ae81ff' : undefined,
            }}
            onClick={() => {
              setShowAiDrawer((v) => !v);
              setShowNotesDrawer(false);
            }}
          >
            🤖 AI
          </button>

          <button
            type="button"
            className="mk-btn"
            style={{
              padding: '3px 8px',
              borderColor: showNotesDrawer ? '#e6db74' : undefined,
            }}
            onClick={() => {
              setShowNotesDrawer((v) => !v);
              setShowAiDrawer(false);
            }}
          >
            📚 {notes.length}
          </button>
        </div>
      </header>

      {statusToast && (
        <div
          style={{
            margin: '8px 12px 0',
            padding: '6px 10px',
            borderRadius: 7,
            background: 'rgba(166, 226, 46, 0.16)',
            border: '1px solid #a6e22e',
            color: '#a6e22e',
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          {statusToast}
        </div>
      )}

      <main style={{ padding: 12 }}>
        {/* Collapsible Gemini Free Tier & Local Ollama Settings Drawer */}
        {showAiDrawer && (
          <div
            className="mk-card"
            style={{ borderColor: 'rgba(174, 129, 255, 0.45)' }}
          >
            <div
              style={{
                fontWeight: 700,
                color: '#ae81ff',
                marginBottom: 8,
                fontSize: 12.5,
              }}
            >
              🤖 {t(lang, 'aiSettings')}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <select
                className="mk-select"
                value={settings.aiProvider}
                onChange={(e) => {
                  const nextProv = e.target.value as AIProvider;
                  void requestProviderOriginPermission(nextProv);
                  void saveSettings({ aiProvider: nextProv });
                }}
              >
                <option value="none">{t(lang, 'aiNone')}</option>
                <option value="gemini">{t(lang, 'aiGemini')}</option>
                <option value="ollama">{t(lang, 'aiOllama')}</option>
              </select>

              {settings.aiProvider === 'gemini' && (
                <>
                  <input
                    type="password"
                    className="mk-text-input"
                    placeholder="Google AI Studio Free API Key (AIza...)"
                    value={settings.geminiApiKey}
                    onChange={(e) =>
                      void saveSettings({ geminiApiKey: e.target.value })
                    }
                  />
                  <select
                    className="mk-select"
                    value={settings.geminiModel}
                    onChange={(e) =>
                      void saveSettings({ geminiModel: e.target.value })
                    }
                  >
                    <option value="gemini-2.5-flash">
                      gemini-2.5-flash (Recommended Free Tier)
                    </option>
                    <option value="gemini-2.5-flash-lite">
                      gemini-2.5-flash-lite (Fastest Free Tier)
                    </option>
                    <option value="gemini-2.0-flash">gemini-2.0-flash</option>
                  </select>
                </>
              )}

              {settings.aiProvider === 'ollama' && (
                <>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="text"
                      className="mk-text-input"
                      style={{ flex: 1 }}
                      placeholder="http://localhost:11434"
                      value={settings.ollamaBaseUrl}
                      onChange={(e) =>
                        void saveSettings({ ollamaBaseUrl: e.target.value })
                      }
                    />
                    <button
                      type="button"
                      className="mk-btn"
                      onClick={() => void handleDetectOllama()}
                    >
                      🔍 {t(lang, 'detectModels')}
                    </button>
                  </div>

                  {ollamaModels.length > 0 ? (
                    <select
                      className="mk-select"
                      value={settings.ollamaModel}
                      onChange={(e) =>
                        void saveSettings({ ollamaModel: e.target.value })
                      }
                    >
                      {ollamaModels.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      className="mk-text-input"
                      placeholder="Ollama model (e.g. qwen2.5:7b, llama3.2)"
                      value={settings.ollamaModel}
                      onChange={(e) =>
                        void saveSettings({ ollamaModel: e.target.value })
                      }
                    />
                  )}

                  {ollamaStatus && (
                    <div
                      className="mk-mono"
                      style={{ fontSize: 11, color: '#66d9ef' }}
                    >
                      {ollamaStatus}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* Collapsible Saved Study Notebook Drawer */}
        {showNotesDrawer && (
          <div className="mk-card" style={{ borderColor: 'rgba(230,219,116,0.4)' }}>
            <div style={{ fontWeight: 700, color: '#e6db74', marginBottom: 8 }}>
              📚 {t(lang, 'savedNotes')} ({notes.length})
            </div>
            {notes.length === 0 ? (
              <div style={{ color: '#b8b4a0', fontSize: 12 }}>
                {lang === 'vi'
                  ? 'Chưa có ghi chú minh hoạ nào được lưu.'
                  : 'No saved visual notes yet.'}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {notes.map((n) => (
                  <div
                    key={n.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '6px 8px',
                      background: '#1b1c18',
                      borderRadius: 6,
                    }}
                  >
                    <button
                      type="button"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#f8f8f2',
                        textAlign: 'left',
                        cursor: 'pointer',
                        flex: 1,
                        fontSize: 12,
                      }}
                      onClick={() => {
                        setSelection(n.selection);
                        setSpec(n.spec);
                        setSavedParams(n.paramValues);
                        setShowNotesDrawer(false);
                      }}
                    >
                      <strong>
                        {lang === 'vi' ? n.spec.titleVi : n.spec.titleEn}
                      </strong>
                      <div style={{ fontSize: 10.5, color: '#75715e' }}>
                        {n.pageTitle}
                      </div>
                    </button>
                    <button
                      type="button"
                      className="mk-btn"
                      style={{ padding: '2px 6px', color: '#f92672' }}
                      onClick={() =>
                        void deleteSavedNote(n.id).then(setNotes)
                      }
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Active Visual Workspace or Onboarding + Quick Demos */}
        {selection && spec ? (
          <VisualWorkspaceCard
            selection={selection}
            spec={spec}
            lang={lang}
            initialParams={savedParams}
            aiLoading={aiLoading}
            MermaidRenderer={MermaidDiagram}
            onRequestAiEnhance={() => void handleAiEnhance()}
            onPinToPage={(params) => void handlePinToPage(params)}
            onSaveNote={(params) => void handleSaveNote(params)}
          />
        ) : (
          <div className="mk-card">
            <div
              style={{
                fontWeight: 700,
                fontSize: 14,
                color: '#a6e22e',
                marginBottom: 6,
              }}
            >
              ✨ {t(lang, 'emptyStateTitle')}
            </div>
            <pre
              style={{
                whiteSpace: 'pre-wrap',
                fontFamily: 'inherit',
                color: '#b8b4a0',
                fontSize: 12.2,
                margin: '0 0 12px',
              }}
            >
              {t(lang, 'emptyStateHint')}
            </pre>

            <div
              style={{
                fontSize: 11.5,
                fontWeight: 700,
                color: '#66d9ef',
                marginBottom: 6,
              }}
            >
              {lang === 'vi'
                ? 'Hoặc trải nghiệm ngay 3 mẫu bài học D2L:'
                : 'Or try 3 interactive D2L lesson demos right now:'}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {DEMO_BUNDLES.map((d) => (
                <button
                  key={d.bundle.id}
                  type="button"
                  className="mk-btn"
                  style={{ justifyContent: 'flex-start', textAlign: 'left' }}
                  onClick={() => loadSelection(d.bundle)}
                >
                  {lang === 'vi' ? d.labelVi : d.labelEn}
                </button>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
