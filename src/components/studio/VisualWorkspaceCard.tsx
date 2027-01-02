import React, { useEffect, useState } from 'react';
import type { SelectionBundle } from '../../types/selection';
import type { LanguageCode } from '../../types/settings';
import type { StudioTab, VisualSpec } from '../../types/visual-spec';
import { t } from '../../i18n/messages';
import { KaTeXMath } from '../common/KaTeXMath';
import { ClarityHeader } from './ClarityHeader';
import { LearningBoostBar } from './PredictChallengeBar';
import { ParameterSliders } from './ParameterSliders';
import { PlotView } from './PlotView';
import { TableView } from './TableView';
import {
  DiagramView,
  type MermaidRendererComponent,
} from './DiagramView';
import type { PrerequisiteLink } from '../../learning/prerequisite-graph';

interface VisualWorkspaceCardProps {
  selection: SelectionBundle;
  spec: VisualSpec;
  lang: LanguageCode;
  initialParams?: Record<string, number>;
  compactInline?: boolean;
  aiLoading?: boolean;
  canGoBack?: boolean;
  MermaidRenderer?: MermaidRendererComponent;
  onRequestAiEnhance?: () => void;
  onPinToPage?: (paramValues: Record<string, number>) => void;
  onSaveNote?: (paramValues: Record<string, number>) => void;
  onSelectPrereq?: (prereq: PrerequisiteLink) => void;
  onGoBack?: () => void;
  onPredictionCorrect?: () => void;
  onHighlightCode?: (codeFragment: string) => void;
  onCloseInline?: () => void;
}

export const VisualWorkspaceCard: React.FC<VisualWorkspaceCardProps> = ({
  selection,
  spec,
  lang,
  initialParams,
  compactInline = false,
  aiLoading = false,
  canGoBack = false,
  MermaidRenderer,
  onRequestAiEnhance,
  onPinToPage,
  onSaveNote,
  onSelectPrereq,
  onGoBack,
  onPredictionCorrect,
  onHighlightCode,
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
      ? 'Gemini AI'
      : spec.sourceBadge === 'ollama-ai'
        ? 'Local Ollama'
        : spec.sourceBadge === 'd2l-preset'
          ? 'D2L Model'
          : 'Local AST';

  return (
    <div className={compactInline ? 'mk-inline-card' : undefined}>
      {/* Title, Metadata, Formulas & Actions */}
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
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 6 }}>
              {canGoBack && onGoBack && (
                <button
                  type="button"
                  className="mk-btn"
                  style={{ padding: '1px 7px', fontSize: 10.5, color: 'var(--mk-yellow)' }}
                  onClick={onGoBack}
                >
                  {t(lang, 'prereqBack')}
                </button>
              )}
              <span
                className={`mk-badge ${spec.sourceBadge.endsWith('-ai') ? 'mk-badge-ai' : ''}`}
              >
                {badgeLabel}
              </span>
              <span
                className="mk-badge"
                style={{ color: 'var(--mk-green)' }}
              >
                {selection.mode.toUpperCase()}
              </span>
            </div>
            <div
              style={{
                fontWeight: 700,
                fontSize: 14,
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
              style={{ padding: '2px 7px', fontFamily: 'var(--mk-font-mono)' }}
              onClick={onCloseInline}
              title="Close"
            >
              ×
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
              marginTop: 10,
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
                {aiLoading ? t(lang, 'aiEnhancing') : t(lang, 'aiEnhance')}
              </button>
            )}
            {onPinToPage && (
              <button
                type="button"
                className="mk-btn"
                onClick={() => onPinToPage(paramValues)}
              >
                {t(lang, 'pinToPage')}
              </button>
            )}
            {onSaveNote && (
              <button
                type="button"
                className="mk-btn"
                onClick={() => onSaveNote(paramValues)}
              >
                {t(lang, 'saveNotebook')}
              </button>
            )}
          </div>
        )}
      </div>

      {/* 3-Layer Pedagogical Clarity Banner */}
      <ClarityHeader spec={spec} paramValues={paramValues} lang={lang} />

      {/* Active Learning Layer: Prerequisites, 10s Predict-Before-Reveal, Failure Lab & Scratch-Concise */}
      {!compactInline && (
        <LearningBoostBar
          spec={spec}
          selection={selection}
          lang={lang}
          onApplyParams={(patch) =>
            setParamValues((prev) => ({ ...prev, ...patch }))
          }
          onSelectPrereq={onSelectPrereq}
          onPredictionCorrect={onPredictionCorrect}
        />
      )}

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

      {/* Adaptive Modality Switcher */}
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
            {t(lang, 'tabPlot')}
          </button>
        )}
        {tabs.includes('table') && (
          <button
            type="button"
            className={`mk-tab ${activeTab === 'table' ? 'active' : ''}`}
            onClick={() => setActiveTab('table')}
          >
            {t(lang, 'tabTable')}
          </button>
        )}
        {tabs.includes('diagram') && (
          <button
            type="button"
            className={`mk-tab ${activeTab === 'diagram' ? 'active' : ''}`}
            onClick={() => setActiveTab('diagram')}
          >
            {t(lang, 'tabDiagram')}
          </button>
        )}
      </div>

      {activeTab === 'plot' && spec.plot && (
        <PlotView plot={spec.plot} paramValues={paramValues} lang={lang} />
      )}
      {activeTab === 'table' && (
        <TableView
          spec={spec}
          paramValues={paramValues}
          lang={lang}
          onHighlightCode={onHighlightCode}
        />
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
