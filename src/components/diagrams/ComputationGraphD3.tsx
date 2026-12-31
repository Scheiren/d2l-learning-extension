import React, { useMemo, useState } from 'react';
import { Scissors } from 'lucide-react';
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
  const [passMode, setPassMode] = useState<'all' | 'forward' | 'backward'>('all');
  const [detachActive, setDetachActive] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const probeKey = `${spec.primaryVar}_0`;
  const activeVarValue =
    paramValues[probeKey] ?? paramValues[spec.primaryVar] ?? 1;

  // First build to locate a mid-depth op node for optional detach() demo
  const baseDag = useMemo(
    () =>
      buildLiveComputationGraph(spec.expression, spec.primaryVar, {
        ...paramValues,
        [spec.primaryVar]: activeVarValue,
      }),
    [spec.expression, spec.primaryVar, paramValues, activeVarValue],
  );

  const detachTargetId = useMemo(() => {
    const midOps = baseDag.nodes.filter(
      (n) => n.kind === 'op' && n.id !== baseDag.outputNodeId,
    );
    return midOps[0]?.id ?? null;
  }, [baseDag]);

  const dag = useMemo(
    () =>
      detachActive && detachTargetId
        ? buildLiveComputationGraph(
            spec.expression,
            spec.primaryVar,
            { ...paramValues, [spec.primaryVar]: activeVarValue },
            detachTargetId,
          )
        : baseDag,
    [detachActive, detachTargetId, baseDag, spec.expression, spec.primaryVar, paramValues, activeVarValue],
  );

  const layout = useMemo(() => {
    const maxDepth = Math.max(1, ...dag.nodes.map((n) => n.depth));
    const byDepth = new Map<number, typeof dag.nodes>();
    for (const n of dag.nodes) {
      const list = byDepth.get(n.depth) ?? [];
      list.push(n);
      byDepth.set(n.depth, list);
    }

    const colWidth = 136;
    const rowHeight = 72;
    const maxRows = Math.max(
      2,
      ...Array.from(byDepth.values()).map((arr) => arr.length),
    );
    const width = Math.max(450, (maxDepth + 1) * colWidth + 32);
    const height = Math.max(200, maxRows * rowHeight + 36);

    const coords = new Map<string, { x: number; y: number }>();
    byDepth.forEach((colNodes, depth) => {
      const x = 18 + depth * colWidth;
      const totalColH = colNodes.length * rowHeight;
      const startY = 0.5 * (height - totalColH) + 10;
      colNodes.forEach((node, idx) => {
        coords.set(node.id, { x, y: startY + idx * rowHeight });
      });
    });

    return { width, height, coords };
  }, [dag]);

  const nodeW = 104;
  const nodeH = 54;
  const activeNode =
    dag.nodes.find((n) => n.id === selectedNodeId) ??
    dag.nodes.find((n) => n.id === dag.outputNodeId);
  const outgoingEdges = activeNode
    ? dag.edges.filter((e) => e.from === activeNode.id)
    : [];

  return (
    <div>
      {/* Pass Filter + detach() Toggle */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 6,
          marginBottom: 8,
        }}
      >
        <div className="mk-subtabs" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`mk-subtab ${passMode === 'all' ? 'active' : ''}`}
            onClick={() => setPassMode('all')}
          >
            {t(lang, 'passAll')}
          </button>
          <button
            type="button"
            className={`mk-subtab ${passMode === 'forward' ? 'active' : ''}`}
            onClick={() => setPassMode('forward')}
          >
            {t(lang, 'passForward')}
          </button>
          <button
            type="button"
            className={`mk-subtab ${passMode === 'backward' ? 'active' : ''}`}
            onClick={() => setPassMode('backward')}
          >
            {t(lang, 'passBackward')}
          </button>
        </div>

        {detachTargetId && (
          <button
            type="button"
            className="mk-btn"
            style={{
              padding: '3px 8px',
              fontSize: 11,
              borderColor: detachActive ? '#f92672' : undefined,
              color: detachActive ? '#f92672' : undefined,
            }}
            onClick={() => setDetachActive((v) => !v)}
          >
            <Scissors size={12} />
            <span>{t(lang, 'detachToggle')}</span>
          </button>
        )}
      </div>

      {/* Summary Badges */}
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
          {t(lang, 'forwardPass')}: {spec.primaryVar} = {Number(activeVarValue.toFixed(3))}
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
            background: '#181915',
            borderRadius: 9,
            border: '1px solid rgba(248,248,242,0.1)',
          }}
        >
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
            const cutByDetach = detachActive && edge.to === detachTargetId;

            return (
              <g key={`e-${idx}`}>
                <path
                  d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke={
                    cutByDetach
                      ? '#f92672'
                      : passMode === 'backward'
                        ? 'rgba(249, 38, 114, 0.7)'
                        : 'rgba(102, 217, 239, 0.55)'
                  }
                  strokeDasharray={cutByDetach ? '4 4' : undefined}
                  strokeWidth={1.8}
                />
                {passMode !== 'forward' && (
                  <text
                    x={mx}
                    y={my - 5}
                    fill={cutByDetach ? '#75715e' : '#f92672'}
                    fontSize="9.5"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    {cutByDetach
                      ? '✂ 0'
                      : `×${Number.isFinite(edge.localGrad) ? Number(edge.localGrad.toFixed(2)) : '0'}`}
                  </text>
                )}
              </g>
            );
          })}

          {dag.nodes.map((node) => {
            const pos = layout.coords.get(node.id);
            if (!pos) return null;
            const isOut = node.id === dag.outputNodeId;
            const isPrimaryIn = node.kind === 'input' && node.label === spec.primaryVar;
            const isDetached = detachActive && node.id === detachTargetId;
            const isSelected = activeNode?.id === node.id;

            const stroke = isSelected
              ? '#e6db74'
              : isDetached
                ? '#f92672'
                : isOut
                  ? '#a6e22e'
                  : isPrimaryIn
                    ? '#e6db74'
                    : node.kind === 'op'
                      ? '#ae81ff'
                      : 'rgba(248,248,242,0.22)';

            return (
              <g
                key={node.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedNodeId(node.id)}
              >
                <rect
                  width={nodeW}
                  height={nodeH}
                  rx={8}
                  fill="#272822"
                  stroke={stroke}
                  strokeDasharray={isDetached ? '4 3' : undefined}
                  strokeWidth={isSelected || isOut || isPrimaryIn ? 2.2 : 1.3}
                />
                <text
                  x={nodeW / 2}
                  y={16}
                  fill="#f8f8f2"
                  fontSize="11.5"
                  fontWeight="bold"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  {isDetached ? `${node.label} [detach]` : node.label}
                </text>
                {passMode !== 'backward' && (
                  <text x={8} y={33} fill="#66d9ef" fontSize="10" fontFamily="monospace">
                    val = {Number.isFinite(node.value) ? Number(node.value.toFixed(3)) : 'NaN'}
                  </text>
                )}
                {passMode !== 'forward' && (
                  <text x={8} y={47} fill="#f92672" fontSize="10" fontFamily="monospace">
                    ∂ = {Number.isFinite(node.grad) ? Number(node.grad.toFixed(3)) : '0'}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Clickable Chain Rule Breakdown Bar */}
      {activeNode && (
        <div
          className="mk-mono"
          style={{
            marginTop: 7,
            padding: '6px 9px',
            background: 'var(--mk-bg-input)',
            borderRadius: 7,
            border: '1px solid var(--mk-border)',
            fontSize: 11.2,
            color: '#e6db74',
          }}
        >
          Node [{activeNode.label}]: Forward val = {Number(activeNode.value.toFixed(4))} |{' '}
          Backward ∂Out/∂node = {Number(activeNode.grad.toFixed(4))}
          {outgoingEdges.length > 0
            ? ` (Chain Rule: ${outgoingEdges
                .map((e) => {
                  const target = dag.nodes.find((n) => n.id === e.to);
                  return `∂[${target?.label ?? 'out'}](${Number((target?.grad ?? 0).toFixed(2))}) × local(${Number(e.localGrad.toFixed(2))})`;
                })
                .join(' + ')})`
            : ''}
        </div>
      )}

      <div style={{ marginTop: 5, fontSize: 11.5, color: 'var(--mk-fg-muted)' }}>
        {lang === 'vi' ? spec.captionVi : spec.captionEn}
      </div>
    </div>
  );
};
