import React, { useMemo } from 'react';
import type { LanguageCode } from '../../types/settings';
import type { CompGraphSpec } from '../../types/visual-spec';
import { buildLiveComputationGraph } from '../../engine/tensor-sim';
import { t } from '../../i18n/messages';

interface ComputationGraphD3Props {
  spec: CompGraphSpec;
  paramValues: Record<string, number>;
  lang: LanguageCode;
}

export const ComputationGraphD3: React.FC<ComputationGraphD3Props> = ({
  spec,
  paramValues,
  lang,
}) => {
  const probeKey = `${spec.primaryVar}_0`;
  const activeVarValue =
    paramValues[probeKey] ?? paramValues[spec.primaryVar] ?? 1;

  const dag = useMemo(
    () =>
      buildLiveComputationGraph(spec.expression, spec.primaryVar, {
        ...paramValues,
        [spec.primaryVar]: activeVarValue,
      }),
    [spec.expression, spec.primaryVar, paramValues, activeVarValue],
  );

  const layout = useMemo(() => {
    const maxDepth = Math.max(1, ...dag.nodes.map((n) => n.depth));
    const byDepth = new Map<number, typeof dag.nodes>();
    for (const n of dag.nodes) {
      const list = byDepth.get(n.depth) ?? [];
      list.push(n);
      byDepth.set(n.depth, list);
    }

    const colWidth = 122;
    const rowHeight = 64;
    const maxRows = Math.max(
      2,
      ...Array.from(byDepth.values()).map((arr) => arr.length),
    );
    const width = Math.max(430, (maxDepth + 1) * colWidth + 36);
    const height = Math.max(185, maxRows * rowHeight + 36);

    const coords = new Map<string, { x: number; y: number }>();
    byDepth.forEach((colNodes, depth) => {
      const x = 22 + depth * colWidth;
      const totalColH = colNodes.length * rowHeight;
      const startY = 0.5 * (height - totalColH) + 12;
      colNodes.forEach((node, idx) => {
        coords.set(node.id, { x, y: startY + idx * rowHeight });
      });
    });

    return { width, height, coords };
  }, [dag]);

  const nodeW = 92;
  const nodeH = 46;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 6,
          marginBottom: 8,
        }}
      >
        <span className="mk-badge">
          {t(lang, 'forwardPass')}: {spec.primaryVar} ={' '}
          {Number(activeVarValue.toFixed(3))}
        </span>
        <span
          className="mk-badge"
          style={{
            color: '#f92672',
            borderColor: 'rgba(249,38,114,0.35)',
            background: 'rgba(249,38,114,0.12)',
          }}
        >
          {t(lang, 'backwardPass')}: ∂Out/∂{spec.primaryVar} ={' '}
          {Number(dag.totalInputGradient.toFixed(4))}
        </span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          style={{
            width: '100%',
            background: '#1e1f1c',
            borderRadius: 8,
            border: '1px solid rgba(248,248,242,0.1)',
          }}
        >
          {/* Directed edges with local partial derivatives */}
          {dag.edges.map((edge, idx) => {
            const p1 = layout.coords.get(edge.from);
            const p2 = layout.coords.get(edge.to);
            if (!p1 || !p2) return null;
            const x1 = p1.x + nodeW;
            const y1 = p1.y + nodeH / 2;
            const x2 = p2.x;
            const y2 = p2.y + nodeH / 2;
            const mx = 0.5 * (x1 + x2);
            const my = 0.5 * (y1 + y2);

            return (
              <g key={`e-${idx}`}>
                <path
                  d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke="rgba(102, 217, 239, 0.5)"
                  strokeWidth={1.6}
                />
                <text
                  x={mx}
                  y={my - 4}
                  fill="#f92672"
                  fontSize="8.5"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  ×{Number.isFinite(edge.localGrad) ? Number(edge.localGrad.toFixed(2)) : '0'}
                </text>
              </g>
            );
          })}

          {/* Nodes with Forward value & Backward Chain Rule gradient */}
          {dag.nodes.map((node) => {
            const pos = layout.coords.get(node.id);
            if (!pos) return null;
            const isOut = node.id === dag.outputNodeId;
            const isPrimaryIn =
              node.kind === 'input' && node.label === spec.primaryVar;
            const stroke = isOut
              ? '#a6e22e'
              : isPrimaryIn
                ? '#e6db74'
                : node.kind === 'op'
                  ? '#ae81ff'
                  : 'rgba(248,248,242,0.22)';

            return (
              <g key={node.id} transform={`translate(${pos.x}, ${pos.y})`}>
                <rect
                  width={nodeW}
                  height={nodeH}
                  rx={7}
                  fill="#272822"
                  stroke={stroke}
                  strokeWidth={isOut || isPrimaryIn ? 2 : 1.2}
                />
                <text
                  x={nodeW / 2}
                  y={14}
                  fill="#f8f8f2"
                  fontSize="10.5"
                  fontWeight="bold"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  {node.label}
                </text>
                <text
                  x={6}
                  y={28}
                  fill="#66d9ef"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  v={Number.isFinite(node.value) ? Number(node.value.toFixed(3)) : 'NaN'}
                </text>
                <text
                  x={6}
                  y={40}
                  fill="#f92672"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  ∂={Number.isFinite(node.grad) ? Number(node.grad.toFixed(3)) : '0'}
                </text>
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
