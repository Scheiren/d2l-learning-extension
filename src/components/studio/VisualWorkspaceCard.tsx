import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Bot,
  Network,
  Pin,
  Sparkles,
  Table2,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import type { SelectionBundle } from '../../types/selection';
import type { LanguageCode } from '../../types/settings';
import type { StudioTab, VisualSpec } from '../../types/visual-spec';
import { t } from '../../i18n/messages';
import { KaTeXMath } from '../common/KaTeXMath';
import { ClarityHeader } from './ClarityHeader';
import { ParameterSliders } from './ParameterSliders';
import { PlotView } from './PlotView';
import { TableView } from './TableView';
import {
  DiagramView,
  type MermaidRendererComponent,
} from './DiagramView';

interface VisualWorkspaceCardProps {
  selection: SelectionBundle;
  spec: VisualSpec;
  lang: LanguageCode;
  initialParams?: Record<string, number>;
  compactInline?: boolean;
  aiLoading?: boolean;
  MermaidRenderer?: MermaidRendererComponent;
  onRequestAiEnhance?: () => void;
  onPinToPage?: (paramValues: Record<string, number>) => void;
  onSaveNote?: (paramValues: Record<string, number>) => void;
  onCloseInline?: () => void;
}

export const VisualWorkspaceCard: React.FC<VisualWorkspaceCardProps> = ({
  selection,
  spec,
  lang,
  initialParams,
  compactInline = false,
  aiLoading = false,
  MermaidRenderer,
  onRequestAiEnhance,
  onPinToPage,
  onSaveNote,
  onCloseInline,
}) => {
  const tabs: StudioTab[] =
    spec.availableTabs && spec.availableTabs.length > 0
      ? spec.availableTabs
      : spec.plot
        ? ['plot', 'table', 'diagram']
        : ['diagram', 'table'];

  const initialTab: StudioTab = tabs.includes(spec.primaryTab)
    ? spec.primaryTab
    : tabs[0];

  const [activeTab, setActiveTab] = useState<StudioTab>(initialTab);
  const [paramValues, setParamValues] = useState<Record<string, number>>({});

  useEffect(() => {
    const defaults: Record<string, number> = {};
    for (const p of spec.parameters) {
      defaults[p.name] = initialParams?.[p.name] ?? p.defaultValue;
    }
    setParamValues(defaults);
    const nextTabs =
      spec.availableTabs && spec.availableTabs.length > 0
        ? spec.availableTabs
        : spec.plot
          ? (['plot', 'table', 'diagram'] as StudioTab[])
          : (['diagram', 'table'] as StudioTab[]);
    setActiveTab(
      nextTabs.includes(spec.primaryTab) ? spec.primaryTab : nextTabs[0],
    );
  }, [spec, selection.id]);

  const badgeLabel =
    spec.sourceBadge === 'gemini-ai'
      ? 'Gemini Free AI'
      : spec.sourceBadge === 'ollama-ai'
        ? 'Local Ollama AI'
        : spec.sourceBadge === 'd2l-preset'
          ? 'D2L Interactive Model'
          : 'Local Math AST (<50ms)';

  return (
    <div className={compactInline ? 'mk-inline-card' : undefined}>
      {/* Title, Badges, Meaningful Formulas & Actions */}
      <div className="mk-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 8,
          }}
        >
          <div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
              <span
                className={`mk-badge ${spec.sourceBadge.endsWith('-ai') ? 'mk-badge-ai' : ''}`}
              >
                {spec.sourceBadge.endsWith('-ai') ? (
                  <Sparkles size={11} />
                ) : (
                  <Zap size={11} />
                )}
                <span>{badgeLabel}</span>
              </span>
              <span
                className="mk-badge"
                style={{
                  color: 'var(--mk-green)',
                  borderColor: 'rgba(166,226,46,0.32)',
                  background: 'rgba(166,226,46,0.1)',
                }}
              >
                {selection.mode.toUpperCase()}
              </span>
            </div>
            <div
              style={{
                fontWeight: 700,
                fontSize: 14.5,
                letterSpacing: '-0.01em',
                color: 'var(--mk-fg)',
              }}
            >
              {lang === 'vi' ? spec.titleVi : spec.titleEn}
            </div>
          </div>

          {compactInline && onCloseInline && (
            <button
              type="button"
              className="mk-btn"
              style={{ padding: '4px 6px' }}
              onClick={onCloseInline}
              title="Remove pinned card"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <p style={{ margin: '6px 0 0', color: 'var(--mk-fg-muted)', fontSize: 12.2 }}>
          {lang === 'vi' ? spec.summaryVi : spec.summaryEn}
        </p>

        {selection.formulas.length > 0 && (
          <div className="mk-formula-chips">
            {selection.formulas.slice(0, 5).map((f) => (
              <div key={f.id} className="mk-formula-chip">
                <KaTeXMath tex={f.cleanLatex} />
              </div>
            ))}
          </div>
        )}

        {!compactInline && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 6,
              marginTop: 11,
              paddingTop: 9,
              borderTop: '1px solid var(--mk-border)',
            }}
          >
            {onRequestAiEnhance && (
              <button
                type="button"
                className="mk-btn mk-btn-ai"
                disabled={aiLoading}
                onClick={onRequestAiEnhance}
              >
                <Bot size={13} />
                <span>
                  {aiLoading
                    ? t(lang, 'aiEnhancing')
                    : t(lang, 'aiEnhance').replace(/^🤖\s*/, '')}
                </span>
              </button>
            )}
            {onPinToPage && (
              <button
                type="button"
                className="mk-btn"
                onClick={() => onPinToPage(paramValues)}
              >
                <Pin size={13} />
                <span>{t(lang, 'pinToPage').replace(/^📌\s*/, '')}</span>
              </button>
            )}
            {onSaveNote && (
              <button
                type="button"
                className="mk-btn"
                onClick={() => onSaveNote(paramValues)}
              >
                <Bookmark size={13} />
                <span>{t(lang, 'saveNotebook').replace(/^💾\s*/, '')}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* 3-Layer Pedagogical Clarity Banner */}
      <ClarityHeader spec={spec} paramValues={paramValues} lang={lang} />

      {/* Synchronized Interactive Parameter Sliders */}
      <ParameterSliders
        parameters={spec.parameters}
        values={paramValues}
        lang={lang}
        onChange={(name, value) =>
          setParamValues((prev) => ({ ...prev, [name]: value }))
        }
        onReset={() => {
          const defaults: Record<string, number> = {};
          for (const p of spec.parameters) defaults[p.name] = p.defaultValue;
          setParamValues(defaults);
        }}
      />

      {/* Adaptive Modality Switcher (Only renders tabs relevant to this concept!) */}
      <div
        className="mk-tabs"
        style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}
      >
        {tabs.includes('plot') && (
          <button
            type="button"
            className={`mk-tab ${activeTab === 'plot' ? 'active' : ''}`}
            onClick={() => setActiveTab('plot')}
          >
            <TrendingUp size={13} />
            <span>{t(lang, 'tabPlot')}</span>
          </button>
        )}
        {tabs.includes('table') && (
          <button
            type="button"
            className={`mk-tab ${activeTab === 'table' ? 'active' : ''}`}
            onClick={() => setActiveTab('table')}
          >
            <Table2 size={13} />
            <span>{t(lang, 'tabTable')}</span>
          </button>
        )}
        {tabs.includes('diagram') && (
          <button
            type="button"
            className={`mk-tab ${activeTab === 'diagram' ? 'active' : ''}`}
            onClick={() => setActiveTab('diagram')}
          >
            <Network size={13} />
            <span>{t(lang, 'tabDiagram')}</span>
          </button>
        )}
      </div>

      {activeTab === 'plot' && spec.plot && (
        <PlotView plot={spec.plot} paramValues={paramValues} lang={lang} />
      )}
      {activeTab === 'table' && (
        <TableView spec={spec} paramValues={paramValues} lang={lang} />
      )}
      {activeTab === 'diagram' && (
        <DiagramView
          diagram={spec.diagram}
          paramValues={paramValues}
          lang={lang}
          MermaidRenderer={MermaidRenderer}
        />
      )}
    </div>
  );
};
