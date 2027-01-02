import React, { useEffect, useMemo, useState } from 'react';
import type { LanguageCode } from '../../types/settings';
import type { VisualSpec } from '../../types/visual-spec';
import {
  evaluateLiveTable,
  exportTableToMarkdown,
} from '../../engine/table-evaluator';
import { t } from '../../i18n/messages';
import { partitionSymbolsByChapterStage } from '../../learning/progressive-explanations';
import { KaTeXMath } from '../common/KaTeXMath';

interface TableViewProps {
  spec: VisualSpec;
  paramValues: Record<string, number>;
  lang: LanguageCode;
  currentChapter?: number;
  onHighlightCode?: (codeFragment: string) => void;
}

export const TableView: React.FC<TableViewProps> = ({
  spec,
  paramValues,
  lang,
  currentChapter = 1,
  onHighlightCode,
}) => {
  const hasEvalTable = Boolean(spec.plot && spec.table.evalPoints.length > 0);
  const [subTab, setSubTab] = useState<'eval' | 'symbols' | 'compare'>(
    hasEvalTable ? 'eval' : 'symbols',
  );
  const [customPoints, setCustomPoints] = useState<number[]>([]);
  const [probeInput, setProbeInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [showPriorSymbols, setShowPriorSymbols] = useState(false);

  const { focused: focusedSymbols, prior: priorSymbols } = useMemo(
    () => partitionSymbolsByChapterStage(spec.table.symbols, currentChapter),
    [spec.table.symbols, currentChapter],
  );

  useEffect(() => {
    setSubTab(hasEvalTable ? 'eval' : 'symbols');
    setCustomPoints([]);
    setShowPriorSymbols(false);
  }, [spec, hasEvalTable]);

  const evaluated = useMemo(
    () => (hasEvalTable ? evaluateLiveTable(spec, paramValues, customPoints) : null),
    [spec, paramValues, customPoints, hasEvalTable],
  );

  const addCustomProbe = () => {
    const val = Number(probeInput);
    if (!Number.isFinite(val)) return;
    setCustomPoints((prev) => [...prev, val]);
    setProbeInput('');
  };

  const copyMd = async () => {
    let md = '';
    if (evaluated && subTab === 'eval') {
      md = exportTableToMarkdown(spec, evaluated, lang);
    } else {
      md = [
        `### ${lang === 'vi' ? spec.titleVi : spec.titleEn}`,
        '',
        `| Symbol | Meaning | Domain / Shape | Code |`,
        `| --- | --- | --- | --- |`,
        ...spec.table.symbols.map(
          (s) =>
            `| \`${s.symbolLatex}\` | ${lang === 'vi' ? s.meaningVi : s.meaningEn} | ${s.shapeOrDomain} | \`${s.codeEquiv}\` |`,
        ),
      ].join('\n');
    }
    await navigator.clipboard?.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="mk-card">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 6,
          marginBottom: 8,
        }}
      >
        <div className="mk-subtabs" style={{ marginBottom: 0 }}>
          {hasEvalTable && (
            <button
              type="button"
              className={`mk-subtab ${subTab === 'eval' ? 'active' : ''}`}
              onClick={() => setSubTab('eval')}
            >
              {t(lang, 'subTabEval')}
            </button>
          )}
          <button
            type="button"
            className={`mk-subtab ${subTab === 'symbols' ? 'active' : ''}`}
            onClick={() => setSubTab('symbols')}
          >
            {t(lang, 'subTabSymbols')} ({spec.table.symbols.length})
          </button>
          {spec.table.comparisons && spec.table.comparisons.length > 0 && (
            <button
              type="button"
              className={`mk-subtab ${subTab === 'compare' ? 'active' : ''}`}
              onClick={() => setSubTab('compare')}
            >
              {t(lang, 'subTabCompare')} ({spec.table.comparisons.length})
            </button>
          )}
        </div>

        <button
          type="button"
          className="mk-btn"
          style={{ padding: '4px 9px', fontSize: 11 }}
          onClick={() => void copyMd()}
        >
          {copied ? (lang === 'vi' ? 'Đã copy' : 'Copied') : t(lang, 'exportMarkdown')}
        </button>
      </div>

      {subTab === 'eval' && evaluated && (
        <>
          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            <input
              type="number"
              step="0.1"
              placeholder={`${t(lang, 'customInputRow')} (${evaluated.xVar} = ...)`}
              value={probeInput}
              onChange={(e) => setProbeInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') addCustomProbe();
              }}
              className="mk-num-input"
              style={{ flex: 1 }}
            />
            <button type="button" className="mk-btn mk-btn-primary" onClick={addCustomProbe}>
              + {evaluated.xVar}
            </button>
          </div>

          <div className="mk-table-wrap">
            <table className="mk-table">
              <thead>
                <tr>
                  <th>{evaluated.xVar}</th>
                  {evaluated.seriesLabels.map((lbl, idx) => (
                    <th key={`th-${idx}`}>{lbl.slice(0, 26)}</th>
                  ))}
                  <th>{t(lang, 'colDerivative')}</th>
                </tr>
              </thead>
              <tbody>
                {evaluated.rows.map((row) => (
                  <tr
                    key={`r-${row.x}`}
                    style={
                      row.isCustom
                        ? { background: 'rgba(166, 226, 46, 0.11)' }
                        : undefined
                    }
                  >
                    <td className="mk-mono" style={{ color: '#e6db74', fontWeight: 600 }}>
                      {Number(row.x.toFixed(4))}
                    </td>
                    {row.values.map((v, idx) => (
                      <td key={`v-${idx}`} className="mk-mono">
                        <span>{Number.isFinite(v) ? Number(v.toFixed(4)) : 'NaN'}</span>
                        {idx === 0 && (
                          <span className="mk-spark-track">
                            <span
                              className="mk-spark-fill"
                              style={{
                                width: `${Math.round(row.sparkRatio * 100)}%`,
                                background: v < 0 ? '#fd971f' : '#a6e22e',
                              }}
                            />
                          </span>
                        )}
                      </td>
                    ))}
                    <td className="mk-mono">
                      {Number.isFinite(row.derivative) ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '1px 7px',
                            borderRadius: 999,
                            fontSize: 11.5,
                            fontWeight: 600,
                            background:
                              Math.abs(row.derivative) < 1e-2
                                ? 'rgba(230, 219, 116, 0.14)'
                                : row.derivative > 0
                                  ? 'rgba(166, 226, 46, 0.13)'
                                  : 'rgba(249, 38, 114, 0.13)',
                            color:
                              Math.abs(row.derivative) < 1e-2
                                ? 'var(--mk-yellow)'
                                : row.derivative > 0
                                  ? 'var(--mk-green)'
                                  : 'var(--mk-pink)',
                          }}
                        >
                          {Math.abs(row.derivative) < 1e-2
                            ? '●'
                            : row.derivative > 0
                              ? '↗'
                              : '↘'}{' '}
                          {row.derivative >= 0 ? '+' : ''}
                          {Number(row.derivative.toFixed(4))}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {subTab === 'symbols' && (
        <>
          <div className="mk-table-wrap">
            <table className="mk-table">
              <thead>
                <tr>
                  <th>{t(lang, 'colSymbol')}</th>
                  <th>{t(lang, 'colMeaning')}</th>
                  <th>{t(lang, 'colShapeDomain')}</th>
                  <th>{t(lang, 'colCodeEquiv')}</th>
                </tr>
              </thead>
              <tbody>
                {(showPriorSymbols
                  ? [...focusedSymbols, ...priorSymbols]
                  : focusedSymbols
                ).map((sym, i) => (
                  <tr key={`sym-${i}`}>
                    <td style={{ color: '#66d9ef', fontWeight: 600 }}>
                      <KaTeXMath tex={sym.symbolLatex} />
                    </td>
                    <td>{lang === 'vi' ? sym.meaningVi : sym.meaningEn}</td>
                    <td className="mk-mono" style={{ color: '#e6db74' }}>
                      {sym.shapeOrDomain}
                    </td>
                    <td className="mk-mono" style={{ color: '#a6e22e', fontSize: 11.5 }}>
                      {onHighlightCode ? (
                        <button
                          type="button"
                          onClick={() => onHighlightCode(sym.codeEquiv)}
                          title={
                            lang === 'vi'
                              ? 'Bấm để chiếu sáng dòng code tương ứng trên d2l.ai'
                              : 'Click to highlight matching Python code on d2l.ai'
                          }
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            color: '#a6e22e',
                            fontFamily: 'inherit',
                            fontSize: 'inherit',
                            textAlign: 'left',
                            cursor: 'pointer',
                            textDecoration: 'underline dotted',
                          }}
                        >
                          {sym.codeEquiv}
                        </button>
                      ) : (
                        sym.codeEquiv
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {priorSymbols.length > 0 && (
            <button
              type="button"
              className="mk-btn"
              style={{
                marginTop: 7,
                width: '100%',
                fontSize: 11,
                color: 'var(--mk-fg-muted)',
                background: 'var(--mk-bg-input)',
              }}
              onClick={() => setShowPriorSymbols((v) => !v)}
            >
              {showPriorSymbols
                ? lang === 'vi'
                  ? `Ẩn bớt ký hiệu chương trước (${priorSymbols.length})`
                  : `Fold earlier-chapter symbols (${priorSymbols.length})`
                : `${t(lang, 'priorSymbolsFolded')} (${priorSymbols.length}) — ${lang === 'vi' ? 'Bấm để xem' : 'Expand'}`}
            </button>
          )}
        </>
      )}

      {subTab === 'compare' && spec.table.comparisons && (
        <div className="mk-table-wrap">
          <table className="mk-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Formula</th>
                <th>{t(lang, 'colShapeDomain')}</th>
                <th>{t(lang, 'colMeaning')}</th>
                <th>Deep Learning</th>
              </tr>
            </thead>
            <tbody>
              {spec.table.comparisons.map((c, idx) => (
                <tr key={`cmp-${idx}`}>
                  <td style={{ fontWeight: 700, color: '#fd971f' }}>{c.item}</td>
                  <td>
                    <KaTeXMath tex={c.formulaLatex} />
                  </td>
                  <td className="mk-mono" style={{ color: '#66d9ef' }}>
                    {c.rangeOrShape}
                  </td>
                  <td>{lang === 'vi' ? c.keyPropertyVi : c.keyPropertyEn}</td>
                  <td style={{ color: 'var(--mk-fg-muted)' }}>
                    {lang === 'vi' ? c.dlUsageVi : c.dlUsageEn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
