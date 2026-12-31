import React, { useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Download, ZoomIn, ZoomOut } from 'lucide-react';
import type { LanguageCode } from '../../types/settings';
import type { PlotSpec } from '../../types/visual-spec';
import {
  compileSafeMathEvaluator,
  computeSymbolicDerivative,
} from '../../engine/math-ast';
import { t } from '../../i18n/messages';
import { KaTeXMath } from '../common/KaTeXMath';
import { VectorNormCanvas } from '../plots/VectorNormCanvas';
import { ProbabilityBarPlot } from '../plots/ProbabilityBarPlot';

interface PlotViewProps {
  plot?: PlotSpec;
  paramValues: Record<string, number>;
  lang: LanguageCode;
}

export const PlotView: React.FC<PlotViewProps> = ({ plot, paramValues, lang }) => {
  if (!plot) return null;
  if (plot.kind === 'vector-2d') {
    return <VectorNormCanvas plot={plot} paramValues={paramValues} lang={lang} />;
  }
  if (plot.kind === 'bar-interactive') {
    return <ProbabilityBarPlot plot={plot} paramValues={paramValues} lang={lang} />;
  }
  return <PlotCanvasInner plot={plot} paramValues={paramValues} lang={lang} />;
};

const PlotCanvasInner: React.FC<{
  plot: PlotSpec;
  paramValues: Record<string, number>;
  lang: LanguageCode;
}> = ({ plot, paramValues, lang }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [showDeriv, setShowDeriv] = useState(true);
  const [showTangent, setShowTangent] = useState(true);
  const [showCritical, setShowCritical] = useState(true);
  const [hoverX, setHoverX] = useState<number | null>(null);
  const [zoomFactor, setZoomFactor] = useState(1);
  const [yaw, setYaw] = useState(0.68);
  const [pitch, setPitch] = useState(0.52);

  const downloadSvg = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `d2l-plot-${Date.now()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const is3D = Boolean(plot.kind === 'surface-3d' && plot.yVar);

  const width = 440;
  const height = 290;
  const pad = { top: 22, right: 20, bottom: 42, left: 50 };

  const xCenter = 0.5 * (plot.xDomain[0] + plot.xDomain[1]);
  const xHalf = 0.5 * (plot.xDomain[1] - plot.xDomain[0]) * zoomFactor;
  const xDomain: [number, number] = [xCenter - xHalf, xCenter + xHalf];

  const computed = useMemo(() => {
    if (is3D) {
      return {
        curves: [],
        yDomain: [-2, 2] as [number, number],
        tangent: null,
        secant: null,
        sgd: null,
      };
    }
    const samples = 220;
    const xs = Array.from(
      { length: samples },
      (_, i) => xDomain[0] + (i / (samples - 1)) * (xDomain[1] - xDomain[0]),
    );

    const visibleSeries = plot.series.filter((s) => showDeriv || !s.isDerivative);
    let minY = Infinity;
    let maxY = -Infinity;

    const curves = visibleSeries.map((s) => {
      const fn = compileSafeMathEvaluator(s.mathExpr);
      const pts: Array<[number, number]> = [];
      for (const x of xs) {
        const y = fn({ ...paramValues, [plot.xVar]: x });
        if (Number.isFinite(y) && Math.abs(y) < 1e4) {
          pts.push([x, y]);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
      return { spec: s, fn, pts };
    });

    if (!Number.isFinite(minY) || !Number.isFinite(maxY)) {
      minY = -2;
      maxY = 2;
    } else if (Math.abs(maxY - minY) < 1e-3) {
      minY -= 1;
      maxY += 1;
    } else {
      const margin = 0.14 * (maxY - minY);
      minY -= margin;
      maxY += margin;
    }

    // Live Tangent Line
    let tangent: {
      x0: number;
      y0: number;
      slope: number;
      p1: [number, number];
      p2: [number, number];
    } | null = null;

    const primary = curves.find((c) => !c.spec.isDerivative);
    if (showTangent && primary && plot.probeVar) {
      const x0 = paramValues[plot.probeVar] ?? xCenter;
      const y0 = primary.fn({ ...paramValues, [plot.xVar]: x0 });
      const dExpr = computeSymbolicDerivative(primary.spec.mathExpr, plot.xVar);
      const slope = dExpr
        ? compileSafeMathEvaluator(dExpr)({ ...paramValues, [plot.xVar]: x0 })
        : (primary.fn({ ...paramValues, [plot.xVar]: x0 + 1e-4 }) -
            primary.fn({ ...paramValues, [plot.xVar]: x0 - 1e-4 })) /
          2e-4;

      if (Number.isFinite(y0) && Number.isFinite(slope)) {
        const span = 0.38 * (xDomain[1] - xDomain[0]);
        const lx1 = x0 - span;
        const lx2 = x0 + span;
        tangent = {
          x0,
          y0,
          slope,
          p1: [lx1, y0 + slope * (lx1 - x0)],
          p2: [lx2, y0 + slope * (lx2 - x0)],
        };
      }
    }

    // Secant-to-Tangent Limit Overlay (secant-limit mode)
    let secant: {
      x0: number;
      y0: number;
      x1: number;
      y1: number;
      secantSlope: number;
      tangentPred: number;
      errorGap: number;
    } | null = null;
    if (plot.kind === 'secant-limit' && plot.secantConfig && primary) {
      const x0 = paramValues[plot.secantConfig.x0Param] ?? 1.0;
      const h = paramValues[plot.secantConfig.hParam] ?? 0.8;
      const y0 = primary.fn({ ...paramValues, [plot.xVar]: x0 });
      const x1 = x0 + h;
      const y1 = primary.fn({ ...paramValues, [plot.xVar]: x1 });
      const secantSlope = (y1 - y0) / h;
      const tangentPred = tangent ? y0 + tangent.slope * h : y1;
      if (Number.isFinite(y0) && Number.isFinite(y1)) {
        secant = {
          x0,
          y0,
          x1,
          y1,
          secantSlope,
          tangentPred,
          errorGap: Math.abs(y1 - tangentPred),
        };
      }
    }

    // SGD Step-by-Step Trajectory (sgd-trajectory mode)
    let sgd: {
      points: Array<{ step: number; x: number; y: number }>;
      status: 'converging' | 'oscillating' | 'diverging';
    } | null = null;
    if (plot.kind === 'sgd-trajectory' && plot.sgdConfig && primary) {
      const dExpr = computeSymbolicDerivative(plot.sgdConfig.lossExpr, plot.sgdConfig.varName);
      const df = dExpr ? compileSafeMathEvaluator(dExpr) : null;
      const eta = paramValues[plot.sgdConfig.lrParam] ?? 0.12;
      let curW = paramValues[plot.sgdConfig.startParam] ?? 2.2;
      const pts: Array<{ step: number; x: number; y: number }> = [];
      let signFlips = 0;
      let prevDelta = 0;

      for (let s = 0; s <= plot.sgdConfig.steps; s++) {
        const y = primary.fn({ ...paramValues, [plot.xVar]: curW });
        pts.push({ step: s, x: curW, y });
        const grad = df ? df({ ...paramValues, [plot.xVar]: curW }) : 0;
        const delta = -eta * grad;
        if (s > 0 && delta * prevDelta < 0) signFlips++;
        prevDelta = delta;
        curW = curW + delta;
        if (!Number.isFinite(curW) || Math.abs(curW) > 15) break;
      }
      const firstY = pts[0]?.y ?? 0;
      const lastY = pts[pts.length - 1]?.y ?? 0;
      const status =
        lastY > firstY * 1.15 || pts.length < plot.sgdConfig.steps
          ? 'diverging'
          : signFlips >= 2
            ? 'oscillating'
            : 'converging';
      sgd = { points: pts, status };
    }

    return { curves, yDomain: [minY, maxY] as [number, number], tangent, secant, sgd };
  }, [is3D, plot, paramValues, showDeriv, showTangent, xDomain[0], xDomain[1]]);

  if (is3D) {
    return (
      <Surface3DAndContour
        plot={plot}
        paramValues={paramValues}
        yaw={yaw}
        pitch={pitch}
        onRotate={(dyaw, dpitch) => {
          setYaw((y) => y + dyaw);
          setPitch((p) => Math.max(0.18, Math.min(1.3, p + dpitch)));
        }}
        svgRef={svgRef}
        onExportSvg={downloadSvg}
        lang={lang}
      />
    );
  }

  const xScale = d3
    .scaleLinear()
    .domain(xDomain)
    .range([pad.left, width - pad.right]);
  const yScale = d3
    .scaleLinear()
    .domain(computed.yDomain)
    .range([height - pad.bottom, pad.top]);

  const lineGen = d3
    .line<[number, number]>()
    .x((d) => xScale(d[0]))
    .y((d) => yScale(d[1]))
    .curve(d3.curveMonotoneX);

  const xTicks = xScale.ticks(7);
  const yTicks = yScale.ticks(6);

  const xAxisTitle =
    (lang === 'vi' ? plot.xLabelVi : plot.xLabelEn) ?? plot.xVar;
  const yAxisTitle =
    (lang === 'vi' ? plot.yLabelVi : plot.yLabelEn) ?? 'f(x)';

  return (
    <div className="mk-card">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 6,
          marginBottom: 8,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {plot.series.some((s) => s.isDerivative) && (
            <button
              type="button"
              className={`mk-subtab ${showDeriv ? 'active' : ''}`}
              onClick={() => setShowDeriv((v) => !v)}
            >
              {t(lang, 'showDerivative')}
            </button>
          )}
          {plot.probeVar && (
            <button
              type="button"
              className={`mk-subtab ${showTangent ? 'active' : ''}`}
              onClick={() => setShowTangent((v) => !v)}
            >
              {t(lang, 'showTangent')}
            </button>
          )}
          {plot.criticalPoints && plot.criticalPoints.length > 0 && (
            <button
              type="button"
              className={`mk-subtab ${showCritical ? 'active' : ''}`}
              onClick={() => setShowCritical((v) => !v)}
            >
              {t(lang, 'showCritical')}
            </button>
          )}
          {computed.sgd && (
            <span
              className="mk-badge"
              style={{
                color:
                  computed.sgd.status === 'diverging'
                    ? '#f92672'
                    : computed.sgd.status === 'oscillating'
                      ? '#fd971f'
                      : '#a6e22e',
                borderColor: 'currentColor',
                background: 'rgba(255,255,255,0.04)',
              }}
            >
              {computed.sgd.status === 'diverging'
                ? lang === 'vi'
                  ? '⚠ Phân kỳ (η quá lớn!)'
                  : '⚠ Diverging (η too large!)'
                : computed.sgd.status === 'oscillating'
                  ? lang === 'vi'
                    ? '⚡ Dao động qua đáy'
                    : '⚡ Oscillating across minimum'
                  : lang === 'vi'
                    ? '✓ Hội tụ êm về đáy'
                    : '✓ Smoothly converging'}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className="mk-btn"
            style={{ padding: '4px 6px' }}
            onClick={() => setZoomFactor((z) => Math.max(0.25, z * 0.75))}
            title="Zoom In"
          >
            <ZoomIn size={13} />
          </button>
          <button
            type="button"
            className="mk-btn"
            style={{ padding: '4px 6px' }}
            onClick={() => setZoomFactor((z) => Math.min(4, z * 1.33))}
            title="Zoom Out"
          >
            <ZoomOut size={13} />
          </button>
          <button
            type="button"
            className="mk-btn"
            style={{ padding: '4px 8px', fontSize: 11 }}
            onClick={downloadSvg}
          >
            <Download size={12} />
            <span>{t(lang, 'exportSvg')}</span>
          </button>
        </div>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          width: '100%',
          height: 'auto',
          background: '#181915',
          borderRadius: 9,
          border: '1px solid rgba(248,248,242,0.1)',
          cursor: 'crosshair',
        }}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - rect.left) / rect.width) * width;
          if (px >= pad.left && px <= width - pad.right) {
            setHoverX(xScale.invert(px));
          }
        }}
        onMouseLeave={() => setHoverX(null)}
      >
        <defs>
          <clipPath id="d2l-plot-clip">
            <rect
              x={pad.left}
              y={pad.top}
              width={width - pad.left - pad.right}
              height={height - pad.top - pad.bottom}
            />
          </clipPath>
          <filter id="mk-curve-glow" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="2.0" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Grid lines */}
        {xTicks.map((tk) => (
          <g key={`gx-${tk}`}>
            <line
              x1={xScale(tk)}
              x2={xScale(tk)}
              y1={pad.top}
              y2={height - pad.bottom}
              stroke={tk === 0 ? 'rgba(248,248,242,0.28)' : 'rgba(248,248,242,0.07)'}
              strokeWidth={tk === 0 ? 1.2 : 1}
            />
            <text
              x={xScale(tk)}
              y={height - pad.bottom + 15}
              fill="#b8b4a0"
              fontSize="10"
              textAnchor="middle"
              fontFamily="monospace"
            >
              {Number(tk.toFixed(2))}
            </text>
          </g>
        ))}

        {yTicks.map((tk) => (
          <g key={`gy-${tk}`}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={yScale(tk)}
              y2={yScale(tk)}
              stroke={tk === 0 ? 'rgba(248,248,242,0.28)' : 'rgba(248,248,242,0.07)'}
              strokeWidth={tk === 0 ? 1.2 : 1}
            />
            <text
              x={pad.left - 6}
              y={yScale(tk) + 3}
              fill="#b8b4a0"
              fontSize="10"
              textAnchor="end"
              fontFamily="monospace"
            >
              {Number(tk.toFixed(2))}
            </text>
          </g>
        ))}

        {/* Clear Semantic Axis Titles */}
        <text
          x={0.5 * (pad.left + width - pad.right)}
          y={height - 6}
          fill="#66d9ef"
          fontSize="10.5"
          fontWeight="bold"
          textAnchor="middle"
          fontFamily="Inter, Segoe UI, sans-serif"
        >
          {xAxisTitle}
        </text>
        <text
          x={pad.left + 4}
          y={13}
          fill="#a6e22e"
          fontSize="10.5"
          fontWeight="bold"
          fontFamily="Inter, Segoe UI, sans-serif"
        >
          ↑ {yAxisTitle}
        </text>

        <g clipPath="url(#d2l-plot-clip)">
          {computed.curves.map((c) => (
            <path
              key={c.spec.id}
              d={lineGen(c.pts) ?? ''}
              fill="none"
              stroke={c.spec.color}
              strokeWidth={c.spec.isDerivative ? 1.9 : 2.6}
              strokeDasharray={c.spec.dashed ? '6 4' : undefined}
              filter={c.spec.isDerivative ? undefined : 'url(#mk-curve-glow)'}
            />
          ))}

          {/* Tangent Line */}
          {computed.tangent && (
            <g>
              <line
                x1={xScale(computed.tangent.p1[0])}
                y1={yScale(computed.tangent.p1[1])}
                x2={xScale(computed.tangent.p2[0])}
                y2={yScale(computed.tangent.p2[1])}
                stroke="#66d9ef"
                strokeWidth="1.9"
                strokeDasharray="4 3"
              />
              <circle
                cx={xScale(computed.tangent.x0)}
                cy={yScale(computed.tangent.y0)}
                r={5}
                fill="#66d9ef"
                stroke="#181915"
                strokeWidth={1.5}
              />
            </g>
          )}

          {/* Secant Line & Error Gap (secant-limit mode) */}
          {computed.secant && (
            <g>
              <line
                x1={xScale(computed.secant.x0)}
                y1={yScale(computed.secant.y0)}
                x2={xScale(computed.secant.x1)}
                y2={yScale(computed.secant.y1)}
                stroke="#fd971f"
                strokeWidth={2.4}
              />
              {/* Vertical quadratic error gap Δ at x0 + h */}
              <line
                x1={xScale(computed.secant.x1)}
                y1={yScale(computed.secant.y1)}
                x2={xScale(computed.secant.x1)}
                y2={yScale(computed.secant.tangentPred)}
                stroke="#f92672"
                strokeWidth={3}
              />
              <circle
                cx={xScale(computed.secant.x1)}
                cy={yScale(computed.secant.y1)}
                r={5}
                fill="#fd971f"
                stroke="#181915"
                strokeWidth={1.5}
              />
              <text
                x={xScale(computed.secant.x1) + 7}
                y={yScale(0.5 * (computed.secant.y1 + computed.secant.tangentPred))}
                fill="#f92672"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="bold"
              >
                Δ={computed.secant.errorGap.toFixed(2)}
              </text>
            </g>
          )}

          {/* SGD Step Trajectory */}
          {computed.sgd && (
            <g>
              {computed.sgd.points.map((pt, idx) => {
                const next = computed.sgd!.points[idx + 1];
                return (
                  <g key={`sgd-${idx}`}>
                    {next && (
                      <line
                        x1={xScale(pt.x)}
                        y1={yScale(pt.y)}
                        x2={xScale(next.x)}
                        y2={yScale(next.y)}
                        stroke="#f92672"
                        strokeWidth={2}
                        strokeDasharray="3 2"
                      />
                    )}
                    <circle
                      cx={xScale(pt.x)}
                      cy={yScale(pt.y)}
                      r={idx === 0 ? 5.5 : 4}
                      fill={idx === 0 ? '#e6db74' : '#f92672'}
                      stroke="#181915"
                      strokeWidth={1.3}
                    />
                    {idx <= 3 && (
                      <text
                        x={xScale(pt.x) + 6}
                        y={yScale(pt.y) - 6}
                        fill="#e6db74"
                        fontSize="9.5"
                        fontFamily="monospace"
                      >
                        t={idx}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {/* Critical Points */}
          {showCritical &&
            plot.criticalPoints?.map((cp, idx) => (
              <g key={`cp-${idx}`}>
                <circle
                  cx={xScale(cp.x)}
                  cy={yScale(cp.y)}
                  r={5}
                  fill="#e6db74"
                  stroke="#181915"
                  strokeWidth={1.5}
                />
                <text
                  x={xScale(cp.x) + 7}
                  y={yScale(cp.y) - 7}
                  fill="#e6db74"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  {cp.label}
                </text>
              </g>
            ))}

          {/* Interactive Hover Crosshair */}
          {hoverX !== null && (
            <g>
              <line
                x1={xScale(hoverX)}
                x2={xScale(hoverX)}
                y1={pad.top}
                y2={height - pad.bottom}
                stroke="rgba(230, 219, 116, 0.55)"
                strokeDasharray="3 3"
              />
              {computed.curves.map((c) => {
                const hy = c.fn({ ...paramValues, [plot.xVar]: hoverX });
                if (!Number.isFinite(hy)) return null;
                return (
                  <circle
                    key={`hk-${c.spec.id}`}
                    cx={xScale(hoverX)}
                    cy={yScale(hy)}
                    r={4}
                    fill={c.spec.color}
                    stroke="#181915"
                  />
                );
              })}
            </g>
          )}
        </g>
      </svg>

      {/* Live readout & Legend */}
      <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
        {computed.secant && computed.tangent && (
          <div
            className="mk-mono"
            style={{
              fontSize: 11.2,
              background: 'var(--mk-bg-input)',
              padding: '5px 8px',
              borderRadius: 6,
              border: '1px solid rgba(253,151,31,0.35)',
              color: '#fd971f',
            }}
          >
            {lang === 'vi' ? 'Độ dốc cát tuyến' : 'Secant slope'} ={' '}
            {computed.secant.secantSlope.toFixed(3)} vs{' '}
            <span style={{ color: '#66d9ef' }}>
              {lang === 'vi' ? 'Tiếp tuyến' : 'Tangent'} ={' '}
              {computed.tangent.slope.toFixed(3)}
            </span>{' '}
            |{' '}
            <span style={{ color: '#f92672' }}>
              {lang === 'vi' ? 'Sai số bậc hai' : 'Error gap'} Δ ={' '}
              {computed.secant.errorGap.toFixed(3)}
            </span>
          </div>
        )}

        {hoverX !== null && (
          <div
            className="mk-mono"
            style={{
              fontSize: 11.5,
              background: 'var(--mk-bg-input)',
              padding: '4px 8px',
              borderRadius: 6,
              border: '1px solid rgba(230,219,116,0.3)',
              color: '#e6db74',
            }}
          >
            {plot.xVar} = {hoverX.toFixed(3)}{' '}
            {computed.curves.map((c) => {
              const val = c.fn({ ...paramValues, [plot.xVar]: hoverX });
              return ` | ${c.spec.isDerivative ? "f'" : 'y'} = ${Number.isFinite(val) ? val.toFixed(3) : 'NaN'}`;
            })}
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {computed.curves.map((c) => (
            <div
              key={`leg-${c.spec.id}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 11.5,
                background: 'var(--mk-bg-input)',
                padding: '3px 8px',
                borderRadius: 6,
              }}
            >
              <span
                style={{
                  width: 12,
                  height: 3,
                  background: c.spec.color,
                  display: 'inline-block',
                  borderRadius: 2,
                }}
              />
              <KaTeXMath tex={c.spec.latex} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Interactive 3D Isometric Surface
// ============================================================================
const Surface3DAndContour: React.FC<{
  plot: PlotSpec;
  paramValues: Record<string, number>;
  yaw: number;
  pitch: number;
  onRotate: (dyaw: number, dpitch: number) => void;
  svgRef: React.RefObject<SVGSVGElement | null>;
  onExportSvg: () => void;
  lang: LanguageCode;
}> = ({ plot, paramValues, yaw, pitch, onRotate, svgRef, onExportSvg, lang }) => {
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const yVar = plot.yVar ?? 'x_2';
  const yDom = plot.yDomain ?? [-3, 3];
  const fn = useMemo(
    () => compileSafeMathEvaluator(plot.series[0].mathExpr),
    [plot.series[0].mathExpr],
  );

  const mesh = useMemo(() => {
    const N = 21;
    const grid: Array<Array<{ x: number; y: number; z: number }>> = [];
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (let i = 0; i < N; i++) {
      const row: Array<{ x: number; y: number; z: number }> = [];
      const vx = plot.xDomain[0] + (i / (N - 1)) * (plot.xDomain[1] - plot.xDomain[0]);
      for (let j = 0; j < N; j++) {
        const vy = yDom[0] + (j / (N - 1)) * (yDom[1] - yDom[0]);
        const vz = fn({ ...paramValues, [plot.xVar]: vx, [yVar]: vy });
        const safeZ = Number.isFinite(vz) ? vz : 0;
        minZ = Math.min(minZ, safeZ);
        maxZ = Math.max(maxZ, safeZ);
        row.push({ x: vx, y: vy, z: safeZ });
      }
      grid.push(row);
    }

    const zSpan = Math.max(1e-3, maxZ - minZ);
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const project = (p: { x: number; y: number; z: number }): [number, number, number] => {
      const nx = ((p.x - plot.xDomain[0]) / (plot.xDomain[1] - plot.xDomain[0]) - 0.5) * 2;
      const ny = ((p.y - yDom[0]) / (yDom[1] - yDom[0]) - 0.5) * 2;
      const nz = ((p.z - minZ) / zSpan - 0.5) * 1.5;

      const rx = nx * cosY - ny * sinY;
      const ry = nx * sinY + ny * cosY;
      const sy = ry * sinP - nz * cosP;
      return [220 + rx * 115, 148 + sy * 95, ry];
    };

    const quads: Array<{ key: string; pts: string; depth: number; ratio: number }> = [];
    for (let i = 0; i < N - 1; i++) {
      for (let j = 0; j < N - 1; j++) {
        const p00 = project(grid[i][j]);
        const p10 = project(grid[i + 1][j]);
        const p11 = project(grid[i + 1][j + 1]);
        const p01 = project(grid[i][j + 1]);
        const avgZ =
          0.25 *
          (grid[i][j].z + grid[i + 1][j].z + grid[i + 1][j + 1].z + grid[i][j + 1].z);
        quads.push({
          key: `q-${i}-${j}`,
          pts: `${p00[0]},${p00[1]} ${p10[0]},${p10[1]} ${p11[0]},${p11[1]} ${p01[0]},${p01[1]}`,
          depth: p00[2] + p10[2] + p11[2] + p01[2],
          ratio: (avgZ - minZ) / zSpan,
        });
      }
    }
    quads.sort((a, b) => a.depth - b.depth);
    return quads;
  }, [plot, paramValues, yaw, pitch, fn]);

  const colorInterp = d3.interpolateRgbBasis([
    '#1e1f1c',
    '#66d9ef',
    '#a6e22e',
    '#fd971f',
    '#f92672',
  ]);

  return (
    <div className="mk-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <span className="mk-badge">
          3D Loss Landscape ({plot.xVar}, {yVar}) — Drag to rotate
        </span>
        <button
          type="button"
          className="mk-btn"
          style={{ padding: '4px 8px', fontSize: 11 }}
          onClick={onExportSvg}
        >
          <Download size={12} />
          <span>{t(lang, 'exportSvg')}</span>
        </button>
      </div>
      <svg
        ref={svgRef}
        viewBox="0 0 440 285"
        style={{ width: '100%', background: '#181915', borderRadius: 9, cursor: 'grab' }}
        onMouseDown={(e) => {
          dragRef.current = { x: e.clientX, y: e.clientY };
        }}
        onMouseMove={(e) => {
          if (!dragRef.current) return;
          const dx = e.clientX - dragRef.current.x;
          const dy = e.clientY - dragRef.current.y;
          dragRef.current = { x: e.clientX, y: e.clientY };
          onRotate(dx * 0.012, dy * 0.012);
        }}
        onMouseUp={() => {
          dragRef.current = null;
        }}
        onMouseLeave={() => {
          dragRef.current = null;
        }}
      >
        {mesh.map((q) => (
          <polygon
            key={q.key}
            points={q.pts}
            fill={colorInterp(q.ratio)}
            fillOpacity={0.82}
            stroke="rgba(24,25,21,0.55)"
            strokeWidth={0.6}
          />
        ))}
      </svg>
    </div>
  );
};
