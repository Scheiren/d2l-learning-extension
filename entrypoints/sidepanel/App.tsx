import React, { useEffect, useRef, useState } from 'react';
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
import { RecallDeckDrawer } from '../../src/components/studio/RecallDeckDrawer';
import { MermaidDiagram } from '../../src/components/diagrams/MermaidDiagram';
import {
  generateRecallCardsFromNote,
  getDueRecallCards,
  type RecallCard,
} from '../../src/learning/fsrs-engine';
import {
  deleteRecallCardsForNote,
  getAllChapterProgress,
  listRecallCards,
  updateChapterProgress,
  upsertRecallCards,
} from '../../src/storage/learning-store';
import type { PrerequisiteLink } from '../../src/learning/prerequisite-graph';

const DEMO_BUNDLES: Array<{
  kind: 'tensor' | 'plot' | 'group';
  labelVi: string;
  labelEn: string;
  subVi: string;
  subEn: string;
  bundle: SelectionBundle;
}> = [
  {
    kind: 'tensor',
    labelVi: '1.1.3.2 Tensor Broadcasting (3×1) + (1×2)',
    labelEn: '1.1.3.2 Tensor Broadcasting (3×1) + (1×2)',
    subVi: 'Lưới Tensor tương tác, ô nhân bản ảo & bước nhảy stride',
    subEn: 'Interactive Tensor grid, virtual broadcast cells & memory strides',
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
    kind: 'plot',
    labelVi: '1.4.1 Đạo hàm & Tiếp tuyến L(w) = 3w² − 4w + 2',
    labelEn: '1.4.1 Derivative & Tangent L(w) = 3w² − 4w + 2',
    subVi: 'Đồ thị 2D, cực tiểu toàn cục, bảng giá trị & đồ thị Autograd',
    subEn: '2D curve, global minimum, live table & Reverse-Mode Autograd DAG',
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
    kind: 'group',
    labelVi: 'Nhóm Hàm Kích hoạt (ReLU • Sigmoid • Tanh)',
    labelEn: 'Activation Group (ReLU • Sigmoid • Tanh)',
    subVi: 'Vẽ chồng 3 đường cong, thanh trượt độ dốc β & bảng đối chiếu',
    subEn: 'Multi-curve overlay, slope β slider & comparison matrix',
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
  const [recallCards, setRecallCards] = useState<RecallCard[]>([]);
  const [masteredUrlPaths, setMasteredUrlPaths] = useState<Set<string>>(new Set());
  const [prevSelection, setPrevSelection] = useState<SelectionBundle | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [ollamaStatus, setOllamaStatus] = useState<string | null>(null);
  const autoAiHandledIdRef = useRef<string | null>(null);

  const flashToast = (msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => setStatusToast(null), 2600);
  };

  const updateSettings = (patch: Partial<ExtensionSettings>) => {
    void saveSettings(patch).then(setSettings);
  };

  const loadSelection = (bundle: SelectionBundle, keepHistory = false) => {
    if (!keepHistory) setPrevSelection(null);
    setSelection(bundle);
    setSavedParams(undefined);
    setSpec(buildVisualSpecFromSelection(bundle));
    if (bundle.pageUrl.includes('d2l.ai')) {
      void updateChapterProgress(bundle.pageUrl, bundle.pageTitle, (cur) => ({
        ...cur,
        exploredCount: cur.exploredCount + 1,
      }));
    }
  };

  const refreshMasteredPaths = () => {
    void getAllChapterProgress().then((all) => {
      const s = new Set<string>();
      for (const [k, v] of Object.entries(all)) {
        if (v.predictionsCorrect > 0 || v.solvedExercises.length > 0) s.add(k);
      }
      setMasteredUrlPaths(s);
    });
  };

  useEffect(() => {
    void getSettings().then(setSettings);
    void listSavedNotes().then(setNotes);
    void listRecallCards().then(setRecallCards);
    refreshMasteredPaths();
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

  // Optional auto-AI synthesis ONLY when enabled by user AND local engine hits a rare symbolic-identity
  useEffect(() => {
    if (
      !settings.autoAiFallback ||
      settings.aiProvider === 'none' ||
      !selection ||
      !spec ||
      spec.archetype !== 'symbolic-identity' ||
      aiLoading ||
      autoAiHandledIdRef.current === selection.id
    ) {
      return;
    }
    autoAiHandledIdRef.current = selection.id;
    let cancelled = false;
    setAiLoading(true);
    const msg: RuntimeMessage = { type: 'SYNTHESIZE_AI_SPEC', bundle: selection };
    void chrome.runtime
      ?.sendMessage?.(msg)
      .then((resp: { ok: boolean; spec?: VisualSpec; error?: string } | undefined) => {
        if (!cancelled && resp?.ok && resp.spec) {
          setSpec(resp.spec);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setAiLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [settings.autoAiFallback, settings.aiProvider, selection, spec, aiLoading]);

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
        updateSettings({ ollamaModel: resp.models[0] });
      }
      setOllamaStatus(
        resp.models.length > 0
          ? `Found ${resp.models.length} local model(s)`
          : 'Connected (0 models pulled — run `ollama pull qwen2.5:7b`)',
      );
    } else {
      setOllamaStatus(resp?.error ?? 'Ollama unreachable');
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
    const note: SavedVisualNote = {
      id: `note-${Date.now()}`,
      createdAt: Date.now(),
      pageUrl: selection.pageUrl,
      pageTitle: selection.pageTitle,
      sectionId: selection.sectionId,
      selection,
      spec,
      paramValues,
    };
    const next = await saveVisualNote(note);
    setNotes(next);
    const generated = generateRecallCardsFromNote(note);
    const nextCards = await upsertRecallCards(generated);
    setRecallCards(nextCards);
    flashToast(
      settings.lang === 'vi'
        ? `Đã lưu sổ tay + tạo ${generated.length} thẻ ôn tập FSRS`
        : `Saved note + created ${generated.length} FSRS recall cards`,
    );
  };

  const handleHighlightCode = async (codeFragment: string) => {
    if (!chrome.tabs?.query) return;
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) return;
      const msg: RuntimeMessage = { type: 'HIGHLIGHT_CODE_PATTERN', codeFragment };
      const resp = (await chrome.tabs.sendMessage(tab.id, msg)) as { ok?: boolean } | undefined;
      if (resp?.ok) {
        flashToast(
          settings.lang === 'vi'
            ? `Đã chiếu sáng dòng code "${codeFragment.slice(0, 24)}" trên trang`
            : `Highlighted "${codeFragment.slice(0, 24)}" on page`,
        );
      }
    } catch {
      // No active d2l.ai tab
    }
  };

  const handleExportChapterCheatSheet = async () => {
    if (!chrome.tabs?.query) return;
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) return;
      const msg: RuntimeMessage = { type: 'REQUEST_CHAPTER_CHEATSHEET' };
      const resp = (await chrome.tabs.sendMessage(tab.id, msg)) as {
        ok?: boolean;
        markdown?: string;
      } | undefined;
      if (resp?.ok && resp.markdown) {
        const blob = new Blob([resp.markdown], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `d2l-chapter-cheatsheet-${Date.now()}.md`;
        a.click();
        URL.revokeObjectURL(url);
        flashToast(
          settings.lang === 'vi'
            ? 'Đã xuất file tóm tắt chương (.md)'
            : 'Exported Chapter Cheat-Sheet (.md)',
        );
      }
    } catch {
      flashToast(
        settings.lang === 'vi'
          ? 'Hãy mở một trang bài học d2l.ai để xuất tóm tắt chương'
          : 'Open a d2l.ai chapter tab to export its cheat-sheet',
      );
    }
  };

  const handleSelectPrereq = (prereq: PrerequisiteLink) => {
    if (selection) setPrevSelection(selection);
    loadSelection(prereq.bundle, true);
  };

  const handlePredictionCorrect = () => {
    if (!selection) return;
    void updateChapterProgress(selection.pageUrl, selection.pageTitle, (cur) => ({
      ...cur,
      predictionsCorrect: cur.predictionsCorrect + 1,
    })).then(() => refreshMasteredPaths());
  };

  const lang = settings.lang;
  const dueCount = getDueRecallCards(recallCards).length;

  return (
    <div className="mk-studio-root" data-studio-theme={settings.theme}>
      <header className="mk-topbar">
        <div className="mk-brand">
          <span className="mk-brand-title">{t(lang, 'appTitle')}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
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
            aria-label="AI"
            style={{
              padding: '3px 8px',
              borderColor: showAiDrawer ? 'var(--mk-purple)' : undefined,
              color: settings.aiProvider !== 'none' ? 'var(--mk-purple)' : undefined,
            }}
            onClick={() => {
              setShowAiDrawer((v) => !v);
              setShowNotesDrawer(false);
            }}
          >
            AI
          </button>

          <button
            type="button"
            className="mk-btn"
            style={{
              padding: '3px 8px',
              borderColor:
                showNotesDrawer || dueCount > 0 ? 'var(--mk-yellow)' : undefined,
              color: dueCount > 0 ? 'var(--mk-yellow)' : undefined,
            }}
            onClick={() => {
              setShowNotesDrawer((v) => !v);
              setShowAiDrawer(false);
            }}
          >
            {dueCount > 0
              ? `${t(lang, 'recallDue')}: ${dueCount}`
              : lang === 'vi'
                ? `Sổ (${notes.length})`
                : `Notes (${notes.length})`}
          </button>

          <button
            type="button"
            className="mk-btn"
            style={{ padding: '3px 7px', fontSize: 11 }}
            title={t(lang, 'chapterCheatSheet')}
            onClick={() => void handleExportChapterCheatSheet()}
          >
            .md
          </button>
        </div>
      </header>

      {statusToast && (
        <div
          style={{
            margin: '8px 12px 0',
            padding: '7px 10px',
            borderRadius: 4,
            background: 'var(--mk-bg-deep)',
            border: '1px solid var(--mk-green)',
            color: 'var(--mk-green)',
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          {statusToast}
        </div>
      )}

      <main style={{ padding: 12 }}>
        {showAiDrawer && (
          <div
            className="mk-card"
            style={{ borderColor: 'var(--mk-purple)' }}
          >
            <div
              style={{
                fontWeight: 700,
                color: 'var(--mk-purple)',
                marginBottom: 8,
                fontSize: 12,
              }}
            >
              {t(lang, 'aiSettings')}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <select
                className="mk-select"
                value={settings.aiProvider}
                onChange={(e) => {
                  const nextProv = e.target.value as AIProvider;
                  void requestProviderOriginPermission(nextProv);
                  updateSettings({ aiProvider: nextProv });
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
                      updateSettings({ geminiApiKey: e.target.value })
                    }
                  />
                  <select
                    className="mk-select"
                    value={settings.geminiModel}
                    onChange={(e) =>
                      updateSettings({ geminiModel: e.target.value })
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
                        updateSettings({ ollamaBaseUrl: e.target.value })
                      }
                    />
                    <button
                      type="button"
                      className="mk-btn"
                      onClick={() => void handleDetectOllama()}
                    >
                      {t(lang, 'detectModels')}
                    </button>
                  </div>

                  {ollamaModels.length > 0 ? (
                    <select
                      className="mk-select"
                      value={settings.ollamaModel}
                      onChange={(e) =>
                        updateSettings({ ollamaModel: e.target.value })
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
                        updateSettings({ ollamaModel: e.target.value })
                      }
                    />
                  )}

                  {ollamaStatus && (
                    <div
                      className="mk-mono"
                      style={{ fontSize: 11, color: 'var(--mk-cyan)' }}
                    >
                      {ollamaStatus}
                    </div>
                  )}
                </>
              )}
              {settings.aiProvider !== 'none' && (
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    padding: '7px 9px',
                    borderRadius: 7,
                    background: 'var(--mk-bg-input)',
                    border: '1px solid var(--mk-border)',
                    cursor: 'pointer',
                    fontSize: 11.5,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={settings.autoAiFallback}
                    onChange={(e) =>
                      updateSettings({ autoAiFallback: e.target.checked })
                    }
                    style={{ marginTop: 2, accentColor: 'var(--mk-purple)' }}
                  />
                  <div>
                    <div style={{ color: 'var(--mk-fg)', fontWeight: 600 }}>
                      {t(lang, 'autoAiFallback')}
                    </div>
                    <div style={{ color: 'var(--mk-muted)', fontSize: 10.5, marginTop: 2 }}>
                      {t(lang, 'autoAiFallbackHint')}
                    </div>
                  </div>
                </label>
              )}
            </div>
          </div>
        )}

        {showNotesDrawer && (
          <RecallDeckDrawer
            notes={notes}
            cards={recallCards}
            lang={lang}
            onRateCard={(updated) => {
              void upsertRecallCards([updated]).then(setRecallCards);
            }}
            onOpenNote={(n) => {
              setSelection(n.selection);
              setSpec(n.spec);
              setSavedParams(n.paramValues);
              setShowNotesDrawer(false);
            }}
            onDeleteNote={(id) => {
              void deleteSavedNote(id).then(setNotes);
              void deleteRecallCardsForNote(id).then(setRecallCards);
            }}
            onToast={flashToast}
          />
        )}

        {selection && spec ? (
          <VisualWorkspaceCard
            selection={selection}
            spec={spec}
            lang={lang}
            initialParams={savedParams}
            aiLoading={aiLoading}
            canGoBack={Boolean(prevSelection)}
            masteredUrlPaths={masteredUrlPaths}
            MermaidRenderer={MermaidDiagram}
            onRequestAiEnhance={() => void handleAiEnhance()}
            onPinToPage={(params) => void handlePinToPage(params)}
            onSaveNote={(params) => void handleSaveNote(params)}
            onSelectPrereq={handleSelectPrereq}
            onGoBack={() => {
              if (prevSelection) {
                const back = prevSelection;
                setPrevSelection(null);
                loadSelection(back);
              }
            }}
            onPredictionCorrect={handlePredictionCorrect}
            onHighlightCode={(frag) => void handleHighlightCode(frag)}
          />
        ) : (
          <div className="mk-card">
            <div
              style={{
                fontWeight: 700,
                fontSize: 13.5,
                color: 'var(--mk-green)',
                marginBottom: 8,
              }}
            >
              {t(lang, 'emptyStateTitle')}
            </div>
            <pre
              style={{
                whiteSpace: 'pre-wrap',
                fontFamily: 'inherit',
                color: 'var(--mk-fg-muted)',
                fontSize: 12.2,
                lineHeight: 1.65,
                margin: '0 0 14px',
              }}
            >
              {t(lang, 'emptyStateHint')}
            </pre>

            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: 'var(--mk-cyan)',
                marginBottom: 8,
              }}
            >
              {lang === 'vi'
                ? 'Trải nghiệm nhanh 3 bài học D2L mẫu'
                : 'Try 3 interactive D2L lesson presets'}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {DEMO_BUNDLES.map((d) => (
                <button
                  key={d.bundle.id}
                  type="button"
                  className="mk-demo-btn"
                  style={{
                    borderLeft: `3px solid ${
                      d.kind === 'tensor'
                        ? 'var(--mk-cyan)'
                        : d.kind === 'plot'
                          ? 'var(--mk-green)'
                          : 'var(--mk-orange)'
                    }`,
                  }}
                  onClick={() => loadSelection(d.bundle)}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 12.5 }}>
                      {lang === 'vi' ? d.labelVi : d.labelEn}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--mk-fg-muted)' }}>
                      {lang === 'vi' ? d.subVi : d.subEn}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
