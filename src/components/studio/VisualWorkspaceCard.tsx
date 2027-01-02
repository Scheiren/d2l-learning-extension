import React, { useEffect, useMemo, useState } from 'react';
import type { SelectionBundle } from '../../types/selection';
import type { LanguageCode } from '../../types/settings';
import type { StudioTab, VisualSpec } from '../../types/visual-spec';
import { t } from '../../i18n/messages';
import { detectChapterStage } from '../../learning/progressive-explanations';
import type { PrerequisiteLink } from '../../learning/prerequisite-graph';
import { KaTeXMath } from '../common/KaTeXMath';
import { ClarityHeader } from './ClarityHeader';
import { DeepExplainTab } from './DeepExplainTab';
import { LearningBoostBar } from './PredictChallengeBar';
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
  canGoBack?: boolean;
  masteredUrlPaths?: Set<string>;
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

function buildOrderedTabs(spec: VisualSpec): StudioTab[] {
  const base: StudioTab[] =
    spec.availableTabs && spec.availableTabs.length > 0
      ? [...spec.availableTabs]
      : spec.plot
        ? ['plot', 'table', 'diagram']
        : ['diagram', 'table'];

  if (!base.includes('explain')) {
    // Insert Deep Explain right after the primary visual tab (plot or diagram)
    const insertAt = Math.min(1, base.length);
    base.splice(insertAt, 0, 'explain');
  }
  return base;
}

export const VisualWorkspaceCard: React.FC<VisualWorkspaceCardProps> = ({
  selection,
  spec,
  lang,
  initialParams,
  compactInline = false,
  aiLoading = false,
  canGoBack = false,
  masteredUrlPaths,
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
  const tabs = useMemo(() => buildOrderedTabs(spec), [spec]);
  const currentChapter = useMemo(() => detectChapterStage(selection), [selection]);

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
    const nextTabs = buildOrderedTabs(spec);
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
      {/* Compact Header, Formulas & Actions */}
      <div className="mk-card" style={{ padding: '9px 11px', marginBottom: 8 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 8,
          }}
        >
          <div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 4 }}>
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
              <span className="mk-badge" style={{ color: 'var(--mk-green)' }}>
                CH.{currentChapter} · {selection.mode.toUpperCase()}
              </span>
            </div>
            <div
              style={{
                fontWeight: 700,
                fontSize: 13.8,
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

        {selection.formulas.length > 0 && (
          <div className="mk-formula-chips" style={{ marginTop: 7 }}>
            {selection.formulas.slice(0, 4).map((f) => (
              <div key={f.id} className="mk-formula-chip" style={{ padding: '4px 8px' }}>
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
              gap: 5,
              marginTop: 8,
              paddingTop: 7,
              borderTop: '1px solid var(--mk-border)',
            }}
          >
            {onRequestAiEnhance && (
              <button
                type="button"
                className="mk-btn mk-btn-ai"
                style={{ padding: '4px 9px', fontSize: 11.5 }}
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
                style={{ padding: '4px 9px', fontSize: 11.5 }}
                onClick={() => onPinToPage(paramValues)}
              >
                {t(lang, 'pinToPage')}
              </button>
            )}
            {onSaveNote && (
              <button
                type="button"
                className="mk-btn"
                style={{ padding: '4px 9px', fontSize: 11.5 }}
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

      {/* PLOT-FIRST ERGONOMICS: Modality Tabs + Active Canvas + Sliders immediately above the fold */}
      <div
        className="mk-tabs"
        style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)`, marginBottom: 8 }}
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
        {tabs.includes('diagram') && tabs[0] === 'diagram' && (
          <button
            type="button"
            className={`mk-tab ${activeTab === 'diagram' ? 'active' : ''}`}
            onClick={() => setActiveTab('diagram')}
          >
            {t(lang, 'tabDiagram')}
          </button>
        )}
        {tabs.includes('explain') && (
          <button
            type="button"
            className={`mk-tab ${activeTab === 'explain' ? 'active' : ''}`}
            onClick={() => setActiveTab('explain')}
          >
            {t(lang, 'tabExplain')}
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
        {tabs.includes('diagram') && tabs[0] !== 'diagram' && (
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
      {activeTab === 'explain' && (
        <DeepExplainTab spec={spec} selection={selection} lang={lang} />
      )}
      {activeTab === 'table' && (
        <TableView
          spec={spec}
          paramValues={paramValues}
          lang={lang}
          currentChapter={currentChapter}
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

      {/* Synchronized Interactive Parameter Sliders right next to the Plot */}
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

      {/* Active Learning Layer: Predict 10s, Failure Lab, Faded Prerequisites & Scratch-Concise */}
      {!compactInline && (
        <LearningBoostBar
          spec={spec}
          selection={selection}
          lang={lang}
          currentChapter={currentChapter}
          masteredUrlPaths={masteredUrlPaths}
          onApplyParams={(patch) =>
            setParamValues((prev) => ({ ...prev, ...patch }))
          }
          onSelectPrereq={onSelectPrereq}
          onPredictionCorrect={onPredictionCorrect}
        />
      )}
    </div>
  );
};
