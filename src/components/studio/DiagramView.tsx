import React, { useEffect, useMemo, useState } from 'react';
import type { LanguageCode } from '../../types/settings';
import type {
  DiagramSpec,
  MermaidDiagramSpec,
} from '../../types/visual-spec';
import { t } from '../../i18n/messages';
import { TensorGridD3 } from '../diagrams/TensorGridD3';
import { ComputationGraphD3 } from '../diagrams/ComputationGraphD3';

export type MermaidRendererComponent = React.ComponentType<{
  spec: MermaidDiagramSpec;
  lang: LanguageCode;
}>;

interface DiagramViewProps {
  diagram: DiagramSpec;
  paramValues: Record<string, number>;
  lang: LanguageCode;
  MermaidRenderer?: MermaidRendererComponent;
}

export const DiagramView: React.FC<DiagramViewProps> = ({
  diagram,
  paramValues,
  lang,
  MermaidRenderer,
}) => {
  const [mode, setMode] = useState<'tensor' | 'comp-graph' | 'mermaid'>(
    diagram.primaryDiagram,
  );

  useEffect(() => {
    setMode(diagram.primaryDiagram);
  }, [diagram]);

  const defaultTensor = diagram.tensor ?? {
    operation: 'broadcast' as const,
    shapeA: [3, 1],
    shapeB: [1, 2],
    operator: '+' as const,
    captionVi: 'Mô phỏng tương tác Lưới Tensor & Broadcasting',
    captionEn: 'Interactive Tensor & Broadcasting Playground',
  };

  return (
    <div className="mk-card">
      <div className="mk-subtabs">
        <button
          type="button"
          className={`mk-subtab ${mode === 'tensor' ? 'active' : ''}`}
          onClick={() => setMode('tensor')}
        >
          ▦ {t(lang, 'subTabTensor')}
        </button>
        {diagram.compGraph && (
          <button
            type="button"
            className={`mk-subtab ${mode === 'comp-graph' ? 'active' : ''}`}
            onClick={() => setMode('comp-graph')}
          >
            ∂ {t(lang, 'subTabCompGraph')}
          </button>
        )}
        {diagram.mermaid && (
          <button
            type="button"
            className={`mk-subtab ${mode === 'mermaid' ? 'active' : ''}`}
            onClick={() => setMode('mermaid')}
          >
            ⬡ {t(lang, 'subTabFlow')}
          </button>
        )}
      </div>

      {mode === 'tensor' && (
        <TensorGridD3
          spec={defaultTensor}
          paramValues={paramValues}
          lang={lang}
        />
      )}

      {mode === 'comp-graph' && diagram.compGraph && (
        <ComputationGraphD3
          spec={diagram.compGraph}
          paramValues={paramValues}
          lang={lang}
        />
      )}

      {mode === 'mermaid' &&
        diagram.mermaid &&
        (MermaidRenderer ? (
          <MermaidRenderer spec={diagram.mermaid} lang={lang} />
        ) : (
          <CompactInlineFlowSvg spec={diagram.mermaid} lang={lang} />
        ))}
    </div>
  );
};

// Lightweight zero-dependency SVG flowchart renderer for inline content-script cards (keeps 5MB Mermaid out of d2l.ai page scripts)
const CompactInlineFlowSvg: React.FC<{
  spec: MermaidDiagramSpec;
  lang: LanguageCode;
}> = ({ spec, lang }) => {
  const steps = useMemo(() => {
    const labels = new Map<string, string>();
    const order: string[] = [];
    const regex = /([A-Za-z0-9_]+)(?:\["([^"]+)"\]|\[([^\]]+)\])?/g;
    const lines = spec.code.split(/\r?\n/).slice(1);
    for (const line of lines) {
      let m: RegExpExecArray | null;
      while ((m = regex.exec(line)) !== null) {
        const id = m[1];
        if (id === 'flowchart' || id === 'graph' || id === 'LR' || id === 'TB') {
          continue;
        }
        const lbl = m[2] ?? m[3];
        if (lbl) labels.set(id, lbl);
        else if (!labels.has(id)) labels.set(id, id);
        if (!order.includes(id)) order.push(id);
      }
    }
    return order.map((id) => ({ id, label: labels.get(id) ?? id }));
  }, [spec.code]);

  const boxW = 138;
  const gap = 28;
  const width = Math.max(360, steps.length * (boxW + gap) + 16);

  return (
    <div>
      <div style={{ overflowX: 'auto' }}>
        <svg
          viewBox={`0 0 ${width} 84`}
          style={{
            width: '100%',
            background: '#1e1f1c',
            borderRadius: 8,
            border: '1px solid rgba(248,248,242,0.1)',
          }}
        >
          {steps.map((st, idx) => {
            const x = 14 + idx * (boxW + gap);
            return (
              <g key={st.id}>
                <rect
                  x={x}
                  y={18}
                  width={boxW}
                  height={46}
                  rx={7}
                  fill="#2e2f28"
                  stroke="#a6e22e"
                  strokeWidth={1.4}
                />
                <text
                  x={x + boxW / 2}
                  y={45}
                  fill="#f8f8f2"
                  fontSize="10.5"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  {st.label.slice(0, 20)}
                </text>
                {idx < steps.length - 1 && (
                  <text
                    x={x + boxW + gap / 2}
                    y={45}
                    fill="#66d9ef"
                    fontSize="14"
                    textAnchor="middle"
                  >
                    →
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <div style={{ marginTop: 6, fontSize: 11.5, color: '#b8b4a0' }}>
        {lang === 'vi' ? spec.captionVi : spec.captionEn}
      </div>
    </div>
  );
};
