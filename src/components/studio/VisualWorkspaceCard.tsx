import React, { useEffect, useState } from 'react';
import type { SelectionBundle } from '../../types/selection';
import type { LanguageCode } from '../../types/settings';
import type { VisualSpec } from '../../types/visual-spec';
import { t } from '../../i18n/messages';
import { KaTeXMath } from '../common/KaTeXMath';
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
  const defaultTab =
    selection.mode === 'topic' && spec.diagram.primaryDiagram === 'tensor'
      ? 'diagram'
      : 'plot';

  const [activeTab, setActiveTab] = useState<'plot' | 'table' | 'diagram'>(
    defaultTab,
  );
  const [paramValues, setParamValues] = useState<Record<string, number>>({});

  useEffect(() => {
    const defaults: Record<string, number> = {};
    for (const p of spec.parameters) {
      defaults[p.name] = initialParams?.[p.name] ?? p.defaultValue;
    }
    setParamValues(defaults);
    setActiveTab(
      selection.mode === 'topic' && spec.diagram.primaryDiagram === 'tensor'
        ? 'diagram'
        : 'plot',
    );
  }, [spec, selection.id]);

  const badgeLabel =
    spec.sourceBadge === 'gemini-ai'
      ? '✦ Gemini Free AI'
      : spec.sourceBadge === 'ollama-ai'
        ? '⚡ Local Ollama AI'
        : spec.sourceBadge === 'd2l-preset'
          ? '★ D2L Interactive Preset'
          : '⚡ Local Math AST (<50ms)';

  return (
    <div className={compactInline ? 'mk-inline-card' : undefined}>
      {/* Summary Header Card */}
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
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 5 }}>
              <span
                className={`mk-badge ${spec.sourceBadge.endsWith('-ai') ? 'mk-badge-ai' : ''}`}
              >
                {badgeLabel}
              </span>
              <span
                className="mk-badge"
                style={{
                  color: '#a6e22e',
                  borderColor: 'rgba(166,226,46,0.3)',
                  background: 'rgba(166,226,46,0.1)',
                }}
              >
                {selection.mode.toUpperCase()}
              </span>
            </div>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#f8f8f2' }}>
              {lang === 'vi' ? spec.titleVi : spec.titleEn}
            </div>
          </div>

          {compactInline && onCloseInline && (
            <button
              type="button"
              className="mk-btn"
              style={{ padding: '2px 7px' }}
              onClick={onCloseInline}
              title="Remove pinned card"
            >
              ✕
            </button>
          )}
        </div>

        <p style={{ margin: '6px 0 0', color: '#b8b4a0', fontSize: 12.2 }}>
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

        {/* Action Toolbar (SidePanel mode) */}
        {!compactInline && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 6,
              marginTop: 10,
              paddingTop: 8,
              borderTop: '1px solid rgba(248,248,242,0.08)',
            }}
          >
            {onRequestAiEnhance && (
              <button
                type="button"
                className="mk-btn mk-btn-ai"
                disabled={aiLoading}
                onClick={onRequestAiEnhance}
              >
                {aiLoading ? `⏳ ${t(lang, 'aiEnhancing')}` : t(lang, 'aiEnhance')}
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

      {/* Interactive Parameter Sliders synchronized across Plot, Table & Diagrams */}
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

      {/* 3 Modality Switcher: Plot | Table | Diagram */}
      <div className="mk-tabs">
        <button
          type="button"
          className={`mk-tab ${activeTab === 'plot' ? 'active' : ''}`}
          onClick={() => setActiveTab('plot')}
        >
          📈 {t(lang, 'tabPlot')}
        </button>
        <button
          type="button"
          className={`mk-tab ${activeTab === 'table' ? 'active' : ''}`}
          onClick={() => setActiveTab('table')}
        >
          ▤ {t(lang, 'tabTable')}
        </button>
        <button
          type="button"
          className={`mk-tab ${activeTab === 'diagram' ? 'active' : ''}`}
          onClick={() => setActiveTab('diagram')}
        >
          ⬡ {t(lang, 'tabDiagram')}
        </button>
      </div>

      {activeTab === 'plot' && (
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
