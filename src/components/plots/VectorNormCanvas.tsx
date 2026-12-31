import React, { useMemo } from 'react';
import type { LanguageCode } from '../../types/settings';
import type { PlotSpec } from '../../types/visual-spec';

interface VectorNormCanvasProps {
  plot: PlotSpec;
  paramValues: Record<string, number>;
  lang: LanguageCode;
}

export const VectorNormCanvas: React.FC<VectorNormCanvasProps> = ({
  plot,
  paramValues,
  lang,
}) => {
  const mode = plot.vector2dConfig?.mode ?? 'lp-norm';
  const size = 290;
  const cx = 220;
  const cy = 148;
  const scale = 68; // pixels per 1.0 unit

  const toPx = (x: number, y: number): [number, number] => [
    cx + x * scale,
    cy - y * scale,
  ];

  // Mode 1: Lp Unit Ball |x1|^p + |x2|^p = 1
  const lpData = useMemo(() => {
    if (mode !== 'lp-norm') return null;
    const p = Math.max(0.35, paramValues.p ?? 2);
    const x1 = paramValues.x1 ?? 0.8;
    const x2 = paramValues.x2 ?? 0.6;

    const pts: string[] = [];
    const N = 180;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const denom = Math.pow(Math.abs(ca) ** p + Math.abs(sa) ** p, 1 / p);
      const rx = ca / denom;
      const ry = sa / denom;
      const [px, py] = toPx(rx, ry);
      pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }

    const l1 = Math.abs(x1) + Math.abs(x2);
    const l2 = Math.hypot(x1, x2);
    const lp = Math.pow(Math.abs(x1) ** p + Math.abs(x2) ** p, 1 / p);
    const linf = Math.max(Math.abs(x1), Math.abs(x2));

    return { p, x1, x2, path: `M ${pts.join(' L ')} Z`, l1, l2, lp, linf };
  }, [mode, paramValues]);

  // Mode 2: Dot Product & Cosine Angle
  const dotData = useMemo(() => {
    if (mode !== 'dot-angle') return null;
    const thetaDeg = paramValues.theta ?? 45;
    const rad = (thetaDeg * Math.PI) / 180;
    const lenX = paramValues.lenX ?? 1.2;
    const lenY = paramValues.lenY ?? 1.0;

    const yVec: [number, number] = [lenY, 0];
    const xVec: [number, number] = [lenX * Math.cos(rad), lenX * Math.sin(rad)];
    const projScalar = lenX * Math.cos(rad);
    const dot = lenX * lenY * Math.cos(rad);
    const cosVal = Math.cos(rad);

    return { thetaDeg, rad, xVec, yVec, projScalar, dot, cosVal };
  }, [mode, paramValues]);

  // Mode 3: Eigenvector A * v = lambda * v
  const eigenData = useMemo(() => {
    if (mode !== 'eigenvector') return null;
    const thetaDeg = paramValues.theta ?? 35;
    const rad = (thetaDeg * Math.PI) / 180;
    const lam1 = paramValues.lam1 ?? 2.0;
    const lam2 = paramValues.lam2 ?? 0.7;

    const v: [number, number] = [Math.cos(rad), Math.sin(rad)];
    const av: [number, number] = [lam1 * v[0], lam2 * v[1]];
    // Cross product |v x Av| == 0 when aligned with an eigenvector!
    const cross = Math.abs(v[0] * av[1] - v[1] * av[0]);
    const isEigen = cross < 0.08;
    const normAv = Math.hypot(av[0], av[1]);

    return { thetaDeg, lam1, lam2, v, av, isEigen, normAv };
  }, [mode, paramValues]);

  return (
    <div className="mk-card">
      <svg
        role="img"
        aria-label="Vector & Norm 2D Canvas"
        viewBox={`0 0 440 ${size}`}
        style={{
          width: '100%',
          background: '#181915',
          borderRadius: 9,
          border: '1px solid rgba(248,248,242,0.1)',
        }}
      >
        <defs>
          <marker id="arr-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#a6e22e" />
          </marker>
          <marker id="arr-cyan" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#66d9ef" />
          </marker>
          <marker id="arr-pink" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#f92672" />
          </marker>
        </defs>

        {/* Grid & Coordinate Axes */}
        {[-2, -1, 0, 1, 2].map((g) => (
          <g key={`vg-${g}`}>
            <line
              x1={cx + g * scale}
              x2={cx + g * scale}
              y1={14}
              y2={size - 18}
              stroke={g === 0 ? 'rgba(248,248,242,0.35)' : 'rgba(248,248,242,0.07)'}
            />
            <line
              x1={32}
              x2={408}
              y1={cy - g * scale}
              y2={cy - g * scale}
              stroke={g === 0 ? 'rgba(248,248,242,0.35)' : 'rgba(248,248,242,0.07)'}
            />
          </g>
        ))}

        <text x={402} y={cy - 6} fill="#b8b4a0" fontSize="11" fontFamily="monospace" textAnchor="end">
          x₁
        </text>
        <text x={cx + 8} y={24} fill="#b8b4a0" fontSize="11" fontFamily="monospace">
          x₂
        </text>

        {/* Mode 1: Lp Norm Unit Ball */}
        {lpData && (
          <g>
            <circle
              cx={cx}
              cy={cy}
              r={scale}
              fill="none"
              stroke="rgba(102, 217, 239, 0.28)"
              strokeDasharray="4 4"
            />
            <path
              d={lpData.path}
              fill="rgba(166, 226, 46, 0.14)"
              stroke="#a6e22e"
              strokeWidth={2.4}
            />
            <line
              x1={cx}
              y1={cy}
              x2={toPx(lpData.x1, lpData.x2)[0]}
              y2={toPx(lpData.x1, lpData.x2)[1]}
              stroke="#66d9ef"
              strokeWidth={2.4}
              markerEnd="url(#arr-cyan)"
            />
            <text
              x={toPx(lpData.x1, lpData.x2)[0] + 8}
              y={toPx(lpData.x1, lpData.x2)[1] - 6}
              fill="#66d9ef"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="bold"
            >
              x({lpData.x1.toFixed(1)}, {lpData.x2.toFixed(1)})
            </text>
            <text x={24} y={26} fill="#a6e22e" fontSize="11" fontFamily="monospace" fontWeight="bold">
              ‖x‖ₚ = 1 (p = {lpData.p.toFixed(1)})
            </text>
          </g>
        )}

        {/* Mode 2: Dot Product & Cosine Angle */}
        {dotData && (
          <g>
            {/* Projection shadow on x-axis */}
            <line
              x1={cx}
              y1={cy}
              x2={toPx(dotData.projScalar, 0)[0]}
              y2={cy}
              stroke="#fd971f"
              strokeWidth={4.5}
              strokeLinecap="round"
            />
            <line
              x1={toPx(dotData.xVec[0], dotData.xVec[1])[0]}
              y1={toPx(dotData.xVec[0], dotData.xVec[1])[1]}
              x2={toPx(dotData.projScalar, 0)[0]}
              y2={cy}
              stroke="#fd971f"
              strokeDasharray="4 3"
              strokeWidth={1.5}
            />
            {/* Vector y */}
            <line
              x1={cx}
              y1={cy}
              x2={toPx(dotData.yVec[0], dotData.yVec[1])[0]}
              y2={toPx(dotData.yVec[0], dotData.yVec[1])[1]}
              stroke="#a6e22e"
              strokeWidth={2.5}
              markerEnd="url(#arr-green)"
            />
            {/* Vector x */}
            <line
              x1={cx}
              y1={cy}
              x2={toPx(dotData.xVec[0], dotData.xVec[1])[0]}
              y2={toPx(dotData.xVec[0], dotData.xVec[1])[1]}
              stroke="#66d9ef"
              strokeWidth={2.5}
              markerEnd="url(#arr-cyan)"
            />
            <text x={toPx(dotData.yVec[0], 0)[0] + 6} y={cy + 16} fill="#a6e22e" fontSize="11" fontFamily="monospace" fontWeight="bold">
              y
            </text>
            <text
              x={toPx(dotData.xVec[0], dotData.xVec[1])[0] + 6}
              y={toPx(dotData.xVec[0], dotData.xVec[1])[1] - 6}
              fill="#66d9ef"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="bold"
            >
              x (θ={dotData.thetaDeg}°)
            </text>
          </g>
        )}

        {/* Mode 3: Eigenvectors & Eigenvalues */}
        {eigenData && (
          <g>
            {/* Eigen-axes */}
            <line x1={32} x2={408} y1={cy} y2={cy} stroke="rgba(230,219,116,0.45)" strokeDasharray="5 4" />
            <line x1={cx} x2={cx} y1={14} y2={size - 18} stroke="rgba(230,219,116,0.45)" strokeDasharray="5 4" />
            {/* Transformed Av */}
            <line
              x1={cx}
              y1={cy}
              x2={toPx(eigenData.av[0], eigenData.av[1])[0]}
              y2={toPx(eigenData.av[0], eigenData.av[1])[1]}
              stroke="#f92672"
              strokeWidth={2.6}
              markerEnd="url(#arr-pink)"
            />
            {/* Input unit vector v */}
            <line
              x1={cx}
              y1={cy}
              x2={toPx(eigenData.v[0], eigenData.v[1])[0]}
              y2={toPx(eigenData.v[0], eigenData.v[1])[1]}
              stroke="#a6e22e"
              strokeWidth={2.6}
              markerEnd="url(#arr-green)"
            />
            <text x={20} y={26} fill={eigenData.isEigen ? '#e6db74' : '#b8b4a0'} fontSize="11" fontFamily="monospace" fontWeight="bold">
              {eigenData.isEigen
                ? '★ EIGENVECTOR ALIGNED (Av ∥ v)!'
                : 'A·v (Pink) rotated away from v (Green)'}
            </text>
          </g>
        )}
      </svg>

      {/* Live Numeric Readout Strip */}
      <div
        className="mk-mono"
        style={{
          marginTop: 8,
          padding: '6px 9px',
          background: 'var(--mk-bg-input)',
          borderRadius: 7,
          fontSize: 11.5,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        {lpData && (
          <>
            <span style={{ color: '#fd971f' }}>‖x‖₁ = {lpData.l1.toFixed(3)}</span>
            <span style={{ color: '#66d9ef' }}>‖x‖₂ = {lpData.l2.toFixed(3)}</span>
            <span style={{ color: '#a6e22e', fontWeight: 700 }}>
              ‖x‖ₚ({lpData.p.toFixed(1)}) = {lpData.lp.toFixed(3)}
            </span>
            <span style={{ color: '#ae81ff' }}>‖x‖∞ = {lpData.linf.toFixed(3)}</span>
          </>
        )}
        {dotData && (
          <>
            <span style={{ color: '#a6e22e', fontWeight: 700 }}>
              xᵀy = {dotData.dot.toFixed(3)}
            </span>
            <span style={{ color: '#66d9ef' }}>
              cos({dotData.thetaDeg}°) = {dotData.cosVal.toFixed(3)}
            </span>
            <span style={{ color: '#fd971f' }}>
              {lang === 'vi' ? 'Hình chiếu' : 'Projection'} = {dotData.projScalar.toFixed(3)}
            </span>
          </>
        )}
        {eigenData && (
          <>
            <span style={{ color: '#a6e22e' }}>
              v = ({eigenData.v[0].toFixed(2)}, {eigenData.v[1].toFixed(2)})
            </span>
            <span style={{ color: '#f92672' }}>
              A·v = ({eigenData.av[0].toFixed(2)}, {eigenData.av[1].toFixed(2)})
            </span>
            <span style={{ color: '#e6db74' }}>
              ‖A·v‖ = {eigenData.normAv.toFixed(2)}
            </span>
          </>
        )}
      </div>
    </div>
  );
};
