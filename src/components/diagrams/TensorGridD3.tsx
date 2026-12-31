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
    .filter((n) => Number.isFinite(n) && n >= 1 && n <= 12);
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
  const [axis, setAxis] = useState<number>(spec.axis ?? 0);
  const [keepdims, setKeepdims] = useState<boolean>(spec.keepdims ?? true);
  const [reduceFn, setReduceFn] = useState<'sum' | 'mean'>(spec.reduceFn ?? 'sum');
  const [hoverOut, setHoverOut] = useState<TensorCell | null>(null);

  useEffect(() => {
    setOp(spec.operation);
    setShapeAText(spec.shapeA.join(', '));
    setShapeBText((spec.shapeB ?? spec.targetShape ?? [3, 4]).join(', '));
    setSliceText(spec.sliceSpec ?? '1:3, 0:2');
    setAxis(spec.axis ?? 0);
    setKeepdims(spec.keepdims ?? true);
    setReduceFn(spec.reduceFn ?? 'sum');
    setHoverOut(null);
  }, [spec]);

  const liveSpec = useMemo<TensorDiagramSpec>(() => {
    const sA = parseShapeInput(shapeAText, spec.shapeA);
    const sB = parseShapeInput(shapeBText, spec.shapeB ?? spec.targetShape ?? [3, 4]);
    return {
      ...spec,
      operation: op,
      shapeA: sA,
      shapeB: op === 'broadcast' || op === 'matmul' || op === 'concat' || op === 'inplace' ? sB : undefined,
      targetShape: op === 'reshape' ? sB : undefined,
      sliceSpec: sliceText,
      axis,
      keepdims,
      reduceFn,
    };
  }, [spec, op, shapeAText, shapeBText, sliceText, axis, keepdims, reduceFn]);

  const sim = useMemo(
    () => simulateTensorOperation(liveSpec, paramValues),
    [liveSpec, paramValues],
  );

  const cellSize = 40;
  const gap = 5;

  const widthA = sim.shapeA[1] * (cellSize + gap);
  const widthB = sim.shapeB ? sim.shapeB[1] * (cellSize + gap) : 0;
  const widthOut = sim.outShape[1] * (cellSize + gap);

  const xA = 16;
  const xB = sim.shapeB ? xA + widthA + 42 : 0;
  const xOut = (sim.shapeB ? xB + widthB : xA + widthA) + 52;
  const totalWidth = Math.max(440, xOut + widthOut + 20);

  const maxRows = Math.max(sim.shapeA[0], sim.shapeB?.[0] ?? 1, sim.outShape[0]);
  const totalHeight = Math.max(170, maxRows * (cellSize + gap) + 60);

  const cellCenter = (offsetX: number, row: number, col: number): [number, number] => [
    offsetX + col * (cellSize + gap) + cellSize / 2,
    34 + row * (cellSize + gap) + cellSize / 2,
  ];

  const renderMatrixBlock = (
    title: string,
    shapeLabel: string,
    cells: TensorCell[],
    offsetX: number,
    accent: string,
    isOutput = false,
  ) => (
    <g transform={`translate(${offsetX}, 34)`}>
      <text x={0} y={-10} fill={accent} fontSize="11.5" fontWeight="bold" fontFamily="monospace">
        {title} ({shapeLabel})
      </text>
      {cells.map((cell) => {
        const x = cell.col * (cellSize + gap);
        const y = cell.row * (cellSize + gap);

        const isMatmulRowHighlight =
          !isOutput &&
          sim.operation === 'matmul' &&
          hoverOut &&
          title.startsWith('A') &&
          cell.row === hoverOut.row;
        const isMatmulColHighlight =
          !isOutput &&
          sim.operation === 'matmul' &&
          hoverOut &&
          title.startsWith('B') &&
          cell.col === hoverOut.col;
        const isReduceSliceHighlight =
          !isOutput &&
          sim.operation === 'reduce' &&
          hoverOut &&
          title.startsWith('A') &&
          (axis === 0 ? cell.col === hoverOut.col : cell.row === hoverOut.row);

        const isDirectSrcHighlight =
          !isOutput &&
          hoverOut &&
          sim.operation !== 'matmul' &&
          sim.operation !== 'reduce' &&
          ((title.startsWith('A') &&
            hoverOut.srcA?.row === cell.row &&
            hoverOut.srcA?.col === cell.col) ||
            (title.startsWith('B') &&
              hoverOut.srcB?.row === cell.row &&
              hoverOut.srcB?.col === cell.col));

        const isHoveredSelf =
          isOutput && hoverOut?.row === cell.row && hoverOut?.col === cell.col;

        const highlight =
          isHoveredSelf ||
          isDirectSrcHighlight ||
          isMatmulRowHighlight ||
          isMatmulColHighlight ||
          isReduceSliceHighlight;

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
              rx={6}
              fill={
                highlight
                  ? 'rgba(166, 226, 46, 0.28)'
                  : cell.displayText === 'NaN'
                    ? 'rgba(249, 38, 114, 0.18)'
                    : dimmed
                      ? 'rgba(24, 25, 21, 0.45)'
                      : '#272822'
              }
              stroke={
                highlight
                  ? '#e6db74'
                  : cell.displayText === 'NaN'
                    ? '#f92672'
                    : dimmed
                      ? 'rgba(248,248,242,0.12)'
                      : cell.sourceTag === 'B'
                        ? '#fd971f'
                        : accent
              }
              strokeWidth={highlight ? 2.4 : 1.3}
              strokeDasharray={cell.isBroadcasted ? '4 2.5' : undefined}
            />
            <text
              x={cellSize / 2}
              y={cellSize / 2 + 2}
              fill={
                dimmed
                  ? '#75715e'
                  : cell.displayText === 'NaN'
                    ? '#f92672'
                    : '#f8f8f2'
              }
              fontSize="11.5"
              fontWeight="700"
              fontFamily="monospace"
              textAnchor="middle"
            >
              {cell.displayText ?? cell.value}
            </text>
            <text
              x={cellSize - 3}
              y={cellSize - 3}
              fill="#75715e"
              fontSize="8"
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

  const steps = lang === 'vi' ? sim.ruleStepsVi : sim.ruleStepsEn;

  return (
    <div>
      {/* 3-Step Visual Rule Strip */}
      <div
        style={{
          marginBottom: 9,
          padding: '7px 10px',
          background: 'var(--mk-bg-input)',
          borderRadius: 8,
          border: '1px solid var(--mk-border)',
          fontSize: 11.5,
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
        }}
      >
        {steps.map((st, idx) => (
          <div key={idx} style={{ color: idx === 0 ? 'var(--mk-cyan)' : 'var(--mk-fg-muted)' }}>
            {st}
          </div>
        ))}
      </div>

      {/* Interactive Operation & Shape Controls */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 6,
          marginBottom: 9,
          alignItems: 'center',
        }}
      >
        <select
          className="mk-select"
          value={op}
          onChange={(e) => setOp(e.target.value as TensorDiagramSpec['operation'])}
        >
          <option value="broadcast">Broadcast (A ⊕ B)</option>
          <option value="reshape">Reshape (A → Out)</option>
          <option value="slice">Slice (A[r, c])</option>
          <option value="concat">Concat (cat dim)</option>
          <option value="reduce">Reduce (sum / mean)</option>
          <option value="transpose">Transpose (Aᵀ)</option>
          <option value="matmul">MatMul (A @ B)</option>
          <option value="inplace">In-Place Memory (Y[:] = ...)</option>
          <option value="dataframe">Pandas (NaN + One-Hot)</option>
        </select>

        {op !== 'dataframe' && (
          <label style={{ fontSize: 11, color: 'var(--mk-fg-muted)' }}>
            A:
            <input
              className="mk-text-input"
              style={{ width: 54, marginLeft: 4 }}
              value={shapeAText}
              onChange={(e) => setShapeAText(e.target.value)}
            />
          </label>
        )}

        {(op === 'broadcast' || op === 'matmul' || op === 'reshape' || op === 'concat') && (
          <label style={{ fontSize: 11, color: 'var(--mk-fg-muted)' }}>
            {op === 'reshape' ? 'Target:' : 'B:'}
            <input
              className="mk-text-input"
              style={{ width: 54, marginLeft: 4 }}
              value={shapeBText}
              onChange={(e) => setShapeBText(e.target.value)}
            />
          </label>
        )}

        {op === 'slice' && (
          <label style={{ fontSize: 11, color: 'var(--mk-fg-muted)' }}>
            Slice:
            <input
              className="mk-text-input"
              style={{ width: 80, marginLeft: 4 }}
              value={sliceText}
              onChange={(e) => setSliceText(e.target.value)}
            />
          </label>
        )}

        {(op === 'concat' || op === 'reduce') && (
          <button
            type="button"
            className="mk-btn"
            style={{ padding: '3px 8px', fontSize: 11 }}
            onClick={() => setAxis((a) => (a === 0 ? 1 : 0))}
          >
            axis={axis}
          </button>
        )}

        {op === 'reduce' && (
          <>
            <button
              type="button"
              className="mk-btn"
              style={{ padding: '3px 8px', fontSize: 11 }}
              onClick={() => setReduceFn((f) => (f === 'sum' ? 'mean' : 'sum'))}
            >
              {reduceFn}()
            </button>
            <button
              type="button"
              className="mk-btn"
              style={{
                padding: '3px 8px',
                fontSize: 11,
                borderColor: keepdims ? 'var(--mk-green)' : undefined,
                color: keepdims ? 'var(--mk-green)' : undefined,
              }}
              onClick={() => setKeepdims((k) => !k)}
            >
              keepdims={String(keepdims)}
            </button>
          </>
        )}
      </div>

      <div style={{ overflowX: 'auto' }}>
        <svg
          viewBox={`0 0 ${totalWidth} ${totalHeight}`}
          style={{
            width: '100%',
            minWidth: Math.min(totalWidth, 410),
            background: '#181915',
            borderRadius: 9,
            border: '1px solid rgba(248,248,242,0.1)',
          }}
        >
          {renderMatrixBlock(
            op === 'dataframe' ? 'Raw DF' : op === 'inplace' ? 'Y @0x7F10' : 'A',
            `${sim.shapeA[0]}×${sim.shapeA[1]}`,
            sim.gridA,
            xA,
            '#66d9ef',
          )}

          {sim.shapeB && sim.gridB && (
            <>
              <text
                x={xA + widthA + 20}
                y={60}
                fill="#f92672"
                fontSize="13"
                fontWeight="bold"
                fontFamily="monospace"
                textAnchor="middle"
              >
                {sim.operator}
              </text>
              {renderMatrixBlock(
                op === 'inplace' ? 'X' : 'B',
                `${sim.shapeB[0]}×${sim.shapeB[1]}`,
                sim.gridB,
                xB,
                '#fd971f',
              )}
            </>
          )}

          <text
            x={xOut - 26}
            y={60}
            fill="#a6e22e"
            fontSize="16"
            fontWeight="bold"
            textAnchor="middle"
          >
            →
          </text>

          {renderMatrixBlock(
            op === 'dataframe' ? 'Clean Tensor' : 'Out',
            sim.outShapeLabel,
            sim.gridOut,
            xOut,
            '#a6e22e',
            true,
          )}

          {/* Curved Provenance Arrows when hovering an output cell */}
          {hoverOut && (
            <g pointerEvents="none">
              {hoverOut.srcA && sim.operation !== 'matmul' && (
                (() => {
                  const [sx, sy] = cellCenter(xA, hoverOut.srcA.row, hoverOut.srcA.col);
                  const [tx, ty] = cellCenter(xOut, hoverOut.row, hoverOut.col);
                  const mx = 0.5 * (sx + tx);
                  return (
                    <path
                      d={`M ${sx} ${sy} Q ${mx} ${Math.min(sy, ty) - 24}, ${tx} ${ty}`}
                      fill="none"
                      stroke="#66d9ef"
                      strokeWidth={2}
                      strokeDasharray={hoverOut.srcA.broadcasted ? '4 3' : undefined}
                    />
                  );
                })()
              )}
              {hoverOut.srcB && sim.shapeB && sim.operation !== 'matmul' && (
                (() => {
                  const [sx, sy] = cellCenter(xB, hoverOut.srcB.row, hoverOut.srcB.col);
                  const [tx, ty] = cellCenter(xOut, hoverOut.row, hoverOut.col);
                  const mx = 0.5 * (sx + tx);
                  return (
                    <path
                      d={`M ${sx} ${sy} Q ${mx} ${Math.max(sy, ty) + 24}, ${tx} ${ty}`}
                      fill="none"
                      stroke="#fd971f"
                      strokeWidth={2}
                      strokeDasharray={hoverOut.srcB.broadcasted ? '4 3' : undefined}
                    />
                  );
                })()
              )}
            </g>
          )}
        </svg>
      </div>

      {/* Live Hover Provenance Equation */}
      <div
        className="mk-mono"
        style={{
          marginTop: 7,
          fontSize: 11.2,
          padding: '6px 9px',
          background: 'var(--mk-bg-input)',
          borderRadius: 7,
          color: hoverOut ? '#e6db74' : 'var(--mk-fg-muted)',
        }}
      >
        {hoverOut
          ? sim.operation === 'matmul'
            ? `Out[${hoverOut.row}, ${hoverOut.col}] = Row ${hoverOut.row} of A · Col ${hoverOut.col} of B = ${hoverOut.value}`
            : `Out[${hoverOut.row}, ${hoverOut.col}] = ${hoverOut.displayText ?? hoverOut.value} (#${hoverOut.flatIndex})` +
              (hoverOut.srcA
                ? ` ← A[${hoverOut.srcA.row}, ${hoverOut.srcA.col}]${hoverOut.srcA.broadcasted ? ' (broadcast)' : ''}`
                : '') +
              (hoverOut.srcB
                ? ` ${sim.operator} B[${hoverOut.srcB.row}, ${hoverOut.srcB.col}]${hoverOut.srcB.broadcasted ? ' (broadcast)' : ''}`
                : '')
          : `── ${t(lang, 'originalCell')}   ┄┄ ${t(lang, 'broadcastCell')}`}
      </div>
    </div>
  );
};
