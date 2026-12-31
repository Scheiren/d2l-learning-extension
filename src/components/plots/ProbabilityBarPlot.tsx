import React, { useMemo } from 'react';
import type { LanguageCode } from '../../types/settings';
import type { PlotSpec } from '../../types/visual-spec';

interface ProbabilityBarPlotProps {
  plot: PlotSpec;
  paramValues: Record<string, number>;
  lang: LanguageCode;
}

export const ProbabilityBarPlot: React.FC<ProbabilityBarPlotProps> = ({
  plot,
  paramValues,
  lang,
}) => {
  const mode = plot.barConfig?.mode ?? 'softmax-simplex';

  // 1. Softmax 3-class simplex + Temperature T
  if (mode === 'softmax-simplex') {
    const o1 = paramValues.o1 ?? 2.0;
    const o2 = paramValues.o2 ?? 0.5;
    const o3 = paramValues.o3 ?? -1.0;
    const T = Math.max(0.1, paramValues.T ?? 1.0);
    const logits = [o1, o2, o3];
    const maxL = Math.max(...logits);
    const exps = logits.map((v) => Math.exp((v - maxL) / T));
    const sumE = exps.reduce((a, b) => a + b, 0);
    const probs = exps.map((e) => e / sumE);
    const ceLoss = -Math.log(Math.max(1e-9, probs[0]));

    const rows = [
      { label: lang === 'vi' ? 'Lớp 1 (Đúng)' : 'Class 1 (True)', logit: o1, prob: probs[0], color: '#a6e22e' },
      { label: lang === 'vi' ? 'Lớp 2' : 'Class 2', logit: o2, prob: probs[1], color: '#66d9ef' },
      { label: lang === 'vi' ? 'Lớp 3' : 'Class 3', logit: o3, prob: probs[2], color: '#fd971f' },
    ];

    return (
      <div className="mk-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
          <span className="mk-badge">Softmax(o / T) — T = {T.toFixed(1)}</span>
          <span
            className="mk-badge"
            style={{
              color: '#f92672',
              borderColor: 'rgba(249,38,114,0.35)',
              background: 'rgba(249,38,114,0.12)',
            }}
          >
            Cross-Entropy = {ceLoss.toFixed(3)}
          </span>
        </div>

        <svg role="img" aria-label="Probability and Distribution Bar Plot" viewBox="0 0 440 165" style={{ width: '100%', background: '#181915', borderRadius: 9 }}>
          {rows.map((r, i) => {
            const y = 24 + i * 48;
            const barW = Math.max(4, r.prob * 255);
            return (
              <g key={r.label}>
                <text x={14} y={y + 15} fill="#f8f8f2" fontSize="11.5" fontFamily="monospace">
                  {r.label}
                </text>
                <text x={14} y={y + 30} fill="#75715e" fontSize="10" fontFamily="monospace">
                  logit = {r.logit.toFixed(1)}
                </text>
                <rect x={122} y={y + 4} width={255} height={22} rx={5} fill="#272822" />
                <rect x={122} y={y + 4} width={barW} height={22} rx={5} fill={r.color} fillOpacity={0.85} />
                <text
                  x={384}
                  y={y + 19}
                  fill={r.color}
                  fontSize="12"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  {(r.prob * 100).toFixed(1)}%
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  // 2. Bayes Diagnostic Testing
  if (mode === 'bayes-diagnostic') {
    const prior = paramValues.prior ?? 0.0015;
    const sens = paramValues.sens ?? 0.99;
    const fpr = paramValues.fpr ?? 0.01;
    const tp = prior * sens;
    const fp = (1 - prior) * fpr;
    const posterior = tp / (tp + fp);
    const per10kTp = Math.round(tp * 10000);
    const per10kFp = Math.round(fp * 10000);

    const bars = [
      { label: 'P(D) Prior', val: prior, color: '#66d9ef' },
      { label: 'TP (Bệnh & +)', val: tp, color: '#a6e22e' },
      { label: 'FP (Khoẻ & +)', val: fp, color: '#f92672' },
      { label: 'P(D | +) Posterior', val: posterior, color: '#e6db74' },
    ];

    return (
      <div className="mk-card">
        <div
          className="mk-mono"
          style={{
            marginBottom: 8,
            padding: '7px 10px',
            background: 'rgba(230,219,116,0.1)',
            border: '1px solid rgba(230,219,116,0.35)',
            borderRadius: 8,
            fontSize: 12,
            color: '#e6db74',
          }}
        >
          {lang === 'vi'
            ? `Trên 10.000 người test: ${per10kTp} dương tính thật (TP) vs ${per10kFp} dương tính giả (FP) → Thực sự mắc bệnh = ${(posterior * 100).toFixed(1)}%`
            : `Per 10,000 tested: ${per10kTp} True Positives vs ${per10kFp} False Positives → Actual Disease P(D|+) = ${(posterior * 100).toFixed(1)}%`}
        </div>

        <svg role="img" aria-label="Probability and Distribution Bar Plot" viewBox="0 0 440 190" style={{ width: '100%', background: '#181915', borderRadius: 9 }}>
          {bars.map((b, i) => {
            const y = 18 + i * 42;
            const barW = Math.max(4, Math.min(1, b.val) * 225);
            return (
              <g key={b.label}>
                <text x={12} y={y + 18} fill="#f8f8f2" fontSize="11" fontFamily="monospace">
                  {b.label}
                </text>
                <rect x={148} y={y + 4} width={225} height={20} rx={5} fill="#272822" />
                <rect x={148} y={y + 4} width={barW} height={20} rx={5} fill={b.color} />
                <text x={380} y={y + 18} fill={b.color} fontSize="11.5" fontWeight="bold" fontFamily="monospace">
                  {(b.val * 100).toFixed(2)}%
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  // 3. Tensor Data Types Bit Layout & VRAM
  if (mode === 'dtype-bits') {
    const millions = paramValues.millions ?? 100;
    const dtypes = [
      { name: 'float64', sign: 1, exp: 11, mant: 52, bytes: 8 },
      { name: 'float32', sign: 1, exp: 8, mant: 23, bytes: 4 },
      { name: 'bfloat16', sign: 1, exp: 8, mant: 7, bytes: 2 },
      { name: 'float16', sign: 1, exp: 5, mant: 10, bytes: 2 },
      { name: 'int8', sign: 1, exp: 0, mant: 7, bytes: 1 },
    ];
    const pxPerBit = 3.5;

    return (
      <div className="mk-card">
        <div style={{ display: 'flex', gap: 10, marginBottom: 8, fontSize: 11 }} className="mk-mono">
          <span style={{ color: '#f92672' }}>■ Sign</span>
          <span style={{ color: '#66d9ef' }}>■ Exponent (Dải số)</span>
          <span style={{ color: '#a6e22e' }}>■ Mantissa (Độ chính xác)</span>
        </div>
        <svg role="img" aria-label="Probability and Distribution Bar Plot" viewBox="0 0 440 215" style={{ width: '100%', background: '#181915', borderRadius: 9 }}>
          {dtypes.map((d, i) => {
            const y = 18 + i * 38;
            const wSign = Math.max(5, d.sign * pxPerBit);
            const wExp = d.exp * pxPerBit;
            const wMant = d.mant * pxPerBit;
            const vramMB = Math.round(millions * d.bytes);
            return (
              <g key={d.name}>
                <text x={12} y={y + 16} fill="#f8f8f2" fontSize="11.5" fontWeight="bold" fontFamily="monospace">
                  {d.name}
                </text>
                <rect x={86} y={y + 3} width={wSign} height={18} rx={2} fill="#f92672" />
                {wExp > 0 && <rect x={86 + wSign + 2} y={y + 3} width={wExp} height={18} rx={2} fill="#66d9ef" />}
                <rect x={86 + wSign + wExp + 4} y={y + 3} width={wMant} height={18} rx={2} fill="#a6e22e" />
                <text x={352} y={y + 16} fill="#e6db74" fontSize="11" fontFamily="monospace">
                  {vramMB} MB
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  // 4. Law of Large Numbers (Coin Toss Convergence + ±SE Band)
  const p = paramValues.p ?? 0.5;
  const nMax = Math.max(20, paramValues.n_max ?? 200);
  const points = useMemo(() => {
    // Deterministic PRNG (Mulberry32) so slider movement stays crisp without random jitter
    let seed = 42;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let tVal = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      tVal = (tVal + Math.imul(tVal ^ (tVal >>> 7), 61 | tVal)) ^ tVal;
      return ((tVal ^ (tVal >>> 14)) >>> 0) / 4294967296;
    };
    let heads = 0;
    const out: Array<{ n: number; freq: number; se: number }> = [];
    for (let n = 1; n <= nMax; n++) {
      if (rand() < p) heads++;
      if (n <= 20 || n % Math.max(1, Math.floor(nMax / 80)) === 0 || n === nMax) {
        out.push({ n, freq: heads / n, se: Math.sqrt((p * (1 - p)) / n) });
      }
    }
    return out;
  }, [p, nMax]);

  const toX = (n: number) => 44 + (n / nMax) * 376;
  const toY = (v: number) => 205 - Math.max(0, Math.min(1, v)) * 175;
  const freqPath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(pt.n).toFixed(1)} ${toY(pt.freq).toFixed(1)}`)
    .join(' ');
  const upperBand = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(pt.n).toFixed(1)} ${toY(p + pt.se).toFixed(1)}`)
    .join(' ');
  const lowerBand = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(pt.n).toFixed(1)} ${toY(p - pt.se).toFixed(1)}`)
    .join(' ');

  const lastPt = points[points.length - 1];

  return (
    <div className="mk-card">
      <svg role="img" aria-label="Probability and Distribution Bar Plot" viewBox="0 0 440 235" style={{ width: '100%', background: '#181915', borderRadius: 9 }}>
        <line x1={44} x2={420} y1={toY(p)} y2={toY(p)} stroke="#e6db74" strokeDasharray="5 4" />
        <path d={upperBand} fill="none" stroke="rgba(102,217,239,0.55)" strokeDasharray="3 3" />
        <path d={lowerBand} fill="none" stroke="rgba(102,217,239,0.55)" strokeDasharray="3 3" />
        <path d={freqPath} fill="none" stroke="#a6e22e" strokeWidth={2.2} />
        <text x={48} y={20} fill="#e6db74" fontSize="11" fontFamily="monospace">
          p = {p.toFixed(2)} | p̂({nMax}) = {lastPt.freq.toFixed(3)} | SE = ±{lastPt.se.toFixed(3)}
        </text>
        <text x={420} y={224} fill="#b8b4a0" fontSize="10.5" fontFamily="monospace" textAnchor="end">
          n = 1 .. {nMax}
        </text>
      </svg>
    </div>
  );
};
