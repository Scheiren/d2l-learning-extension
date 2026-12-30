import React, { useEffect, useMemo, useState } from 'react';
import type { LanguageCode } from '../../types/settings';
import type { TensorDiagramSpec } from '../../types/visual-spec';
import { simulateTensorOperation, type TensorCell } from '../../engine/tensor-sim';
import { t } from '../../i18n/messages';

interface TensorGridD3Props {
  spec: TensorDiagramSpec;
  paramValues: Record<string, number>;
  lang: LanguageCode;
}

function parseShapeInput(txt: string, fallback: number[]): number[] {
  const nums = txt
    .split(',')
    .map((s) => Number.parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n) && n >= 1 && n <= 16);
  return nums.length > 0 ? nums.slice(0, 3) : fallback;
}

export const TensorGridD3: React.FC<TensorGridD3Props> = ({
  spec,
  paramValues,
  lang,
}) => {
  const [op, setOp] = useState<TensorDiagramSpec['operation']>(spec.operation);
  const [shapeAText, setShapeAText] = useState(spec.shapeA.join(', '));
  const [shapeBText, setShapeBText] = useState(
    (spec.shapeB ?? spec.targetShape ?? [3, 4]).join(', '),
  );
  const [sliceText, setSliceText] = useState(spec.sliceSpec ?? '1:3, 0:2');
  const [hoverOut, setHoverOut] = useState<TensorCell | null>(null);

  useEffect(() => {
    setOp(spec.operation);
    setShapeAText(spec.shapeA.join(', '));
    setShapeBText((spec.shapeB ?? spec.targetShape ?? [3, 4]).join(', '));
    setSliceText(spec.sliceSpec ?? '1:3, 0:2');
    setHoverOut(null);
  }, [spec]);

  const liveSpec = useMemo<TensorDiagramSpec>(() => {
    const sA = parseShapeInput(shapeAText, spec.shapeA);
    const sB = parseShapeInput(shapeBText, spec.shapeB ?? spec.targetShape ?? [3, 4]);
    return {
      ...spec,
      operation: op,
      shapeA: sA,
      shapeB: op === 'broadcast' || op === 'matmul' ? sB : undefined,
      targetShape: op === 'reshape' ? sB : undefined,
      sliceSpec: sliceText,
    };
  }, [spec, op, shapeAText, shapeBText, sliceText]);

  const sim = useMemo(
    () => simulateTensorOperation(liveSpec, paramValues),
    [liveSpec, paramValues],
  );

  const cellSize = 34;
  const gap = 4;

  const renderMatrixBlock = (
    title: string,
    shape: [number, number],
    cells: TensorCell[],
    offsetX: number,
    offsetY: number,
    accent: string,
    isOutput = false,
  ) => (
    <g transform={`translate(${offsetX}, ${offsetY})`}>
      <text
        x={0}
        y={-8}
        fill={accent}
        fontSize="11"
        fontWeight="bold"
        fontFamily="monospace"
      >
        {title} ({shape[0]}×{shape[1]})
      </text>
      {cells.map((cell) => {
        const x = cell.col * (cellSize + gap);
        const y = cell.row * (cellSize + gap);

        const isHighlightedFromHover =
          !isOutput &&
          hoverOut &&
          ((title.startsWith('A') &&
            hoverOut.srcA?.row === cell.row &&
            hoverOut.srcA?.col === cell.col) ||
            (title.startsWith('B') &&
              hoverOut.srcB?.row === cell.row &&
              hoverOut.srcB?.col === cell.col));

        const isHoveredSelf =
          isOutput &&
          hoverOut?.row === cell.row &&
          hoverOut?.col === cell.col;

        const dimmed =
          liveSpec.operation === 'slice' && !isOutput && cell.selected === false;

        return (
          <g
            key={`${title}-${cell.row}-${cell.col}`}
            transform={`translate(${x}, ${y})`}
            style={{ cursor: isOutput ? 'pointer' : 'default' }}
            onMouseEnter={() => {
              if (isOutput) setHoverOut(cell);
            }}
            onMouseLeave={() => {
              if (isOutput) setHoverOut(null);
            }}
          >
            <rect
              width={cellSize}
              height={cellSize}
              rx={5}
              fill={
                isHoveredSelf || isHighlightedFromHover
                  ? 'rgba(166, 226, 46, 0.28)'
                  : dimmed
                    ? 'rgba(30, 31, 28, 0.45)'
                    : '#272822'
              }
              stroke={
                isHoveredSelf || isHighlightedFromHover
                  ? '#e6db74'
                  : dimmed
                    ? 'rgba(248,248,242,0.12)'
                    : accent
              }
              strokeWidth={isHoveredSelf || isHighlightedFromHover ? 2.2 : 1.3}
              strokeDasharray={cell.isBroadcasted ? '4 2.5' : undefined}
            />
            <text
              x={cellSize / 2}
              y={cellSize / 2 + 1}
              fill={dimmed ? '#75715e' : '#f8f8f2'}
              fontSize="11"
              fontWeight="600"
              fontFamily="monospace"
              textAnchor="middle"
            >
              {cell.value}
            </text>
            <text
              x={cellSize - 3}
              y={cellSize - 3}
              fill="#75715e"
              fontSize="7.5"
              fontFamily="monospace"
              textAnchor="end"
            >
              #{cell.flatIndex}
            </text>
          </g>
        );
      })}
    </g>
  );

  const widthA = sim.shapeA[1] * (cellSize + gap);
  const widthB = sim.shapeB ? sim.shapeB[1] * (cellSize + gap) : 0;
  const widthOut = sim.outShape[1] * (cellSize + gap);

  const xA = 16;
  const xB = sim.shapeB ? xA + widthA + 34 : 0;
  const xOut = (sim.shapeB ? xB + widthB : xA + widthA) + 42;
  const totalWidth = Math.max(430, xOut + widthOut + 18);

  const maxRows = Math.max(
    sim.shapeA[0],
    sim.shapeB?.[0] ?? 1,
    sim.outShape[0],
  );
  const totalHeight = Math.max(150, maxRows * (cellSize + gap) + 54);

  return (
    <div>
      {/* Interactive Tensor Operation Controls */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 6,
          marginBottom: 8,
          alignItems: 'center',
        }}
      >
        <select
          className="mk-select"
          value={op}
          onChange={(e) =>
            setOp(e.target.value as TensorDiagramSpec['operation'])
          }
        >
          <option value="broadcast">Broadcast (A ⊕ B)</option>
          <option value="reshape">Reshape (A → Out)</option>
          <option value="slice">Slice (A[r, c])</option>
          <option value="matmul">MatMul (A @ B)</option>
        </select>

        <label style={{ fontSize: 11, color: '#b8b4a0' }}>
          A:
          <input
            className="mk-text-input"
            style={{ width: 58, marginLeft: 4 }}
            value={shapeAText}
            onChange={(e) => setShapeAText(e.target.value)}
          />
        </label>

        {op !== 'slice' && (
          <label style={{ fontSize: 11, color: '#b8b4a0' }}>
            {op === 'reshape' ? 'Target:' : 'B:'}
            <input
              className="mk-text-input"
              style={{ width: 58, marginLeft: 4 }}
              value={shapeBText}
              onChange={(e) => setShapeBText(e.target.value)}
            />
          </label>
        )}

        {op === 'slice' && (
          <label style={{ fontSize: 11, color: '#b8b4a0' }}>
            Slice:
            <input
              className="mk-text-input"
              style={{ width: 84, marginLeft: 4 }}
              value={sliceText}
              onChange={(e) => setSliceText(e.target.value)}
            />
          </label>
        )}
      </div>

      <div style={{ overflowX: 'auto' }}>
        <svg
          viewBox={`0 0 ${totalWidth} ${totalHeight}`}
          style={{
            width: '100%',
            minWidth: Math.min(totalWidth, 400),
            background: '#1e1f1c',
            borderRadius: 8,
            border: '1px solid rgba(248,248,242,0.1)',
          }}
        >
          {renderMatrixBlock('A', sim.shapeA, sim.gridA, xA, 30, '#66d9ef')}

          {sim.shapeB && sim.gridB && (
            <>
              <text
                x={xA + widthA + 15}
                y={50}
                fill="#f92672"
                fontSize="16"
                fontWeight="bold"
                textAnchor="middle"
              >
                {sim.operator}
              </text>
              {renderMatrixBlock('B', sim.shapeB, sim.gridB, xB, 30, '#fd971f')}
            </>
          )}

          <text
            x={xOut - 22}
            y={50}
            fill="#a6e22e"
            fontSize="15"
            fontWeight="bold"
            textAnchor="middle"
          >
            →
          </text>

          {renderMatrixBlock(
            'Out',
            sim.outShape,
            sim.gridOut,
            xOut,
            30,
            '#a6e22e',
            true,
          )}
        </svg>
      </div>

      {/* Provenance legend & hover readout */}
      <div
        className="mk-mono"
        style={{
          marginTop: 7,
          fontSize: 11,
          padding: '5px 8px',
          background: '#1b1c18',
          borderRadius: 6,
          color: hoverOut ? '#e6db74' : '#b8b4a0',
        }}
      >
        {hoverOut
          ? `Out[${hoverOut.row}, ${hoverOut.col}] = ${hoverOut.value} (flat #${hoverOut.flatIndex})` +
            (hoverOut.srcA
              ? ` ← A[${hoverOut.srcA.row}, ${hoverOut.srcA.col}]${hoverOut.srcA.broadcasted ? ' (broadcast)' : ''}`
              : '') +
            (hoverOut.srcB
              ? ` ${sim.operator} B[${hoverOut.srcB.row}, ${hoverOut.srcB.col}]${hoverOut.srcB.broadcasted ? ' (broadcast)' : ''}`
              : '')
          : `${lang === 'vi' ? spec.captionVi : spec.captionEn} | ── ${t(lang, 'originalCell')}  ┄┄ ${t(lang, 'broadcastCell')}`}
      </div>
    </div>
  );
};
