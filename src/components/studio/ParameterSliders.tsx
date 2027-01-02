import React, { useEffect, useState } from 'react';
import type { LanguageCode } from '../../types/settings';
import type { ParameterSpec } from '../../types/visual-spec';
import { t } from '../../i18n/messages';
import { KaTeXMath } from '../common/KaTeXMath';

interface ParameterSlidersProps {
  parameters: ParameterSpec[];
  values: Record<string, number>;
  lang: LanguageCode;
  onChange: (name: string, value: number) => void;
  onReset: () => void;
}

export const ParameterSliders: React.FC<ParameterSlidersProps> = ({
  parameters,
  values,
  lang,
  onChange,
  onReset,
}) => {
  const [sweepingParam, setSweepingParam] = useState<string | null>(null);

  useEffect(() => {
    if (!sweepingParam) return;
    const target = parameters.find((p) => p.name === sweepingParam);
    if (!target) return;

    let rafId = 0;
    let dir = 1;
    let cur = values[target.name] ?? target.defaultValue;
    const span = target.max - target.min;

    const tick = () => {
      cur += dir * (span / 180);
      if (cur >= target.max) {
        cur = target.max;
        dir = -1;
      } else if (cur <= target.min) {
        cur = target.min;
        dir = 1;
      }
      onChange(target.name, Number(cur.toFixed(3)));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [sweepingParam, parameters]);

  if (parameters.length === 0) return null;

  return (
    <div className="mk-card">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 10,
        }}
      >
        <span
          style={{
            fontWeight: 700,
            fontSize: 11.5,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            color: 'var(--mk-yellow)',
          }}
        >
          {t(lang, 'slidersTitle')}
        </span>
        <div style={{ display: 'flex', gap: 5 }}>
          <button
            type="button"
            className="mk-btn"
            style={{ padding: '2px 8px', fontSize: 11 }}
            onClick={() =>
              setSweepingParam((prev) => (prev ? null : parameters[0].name))
            }
          >
            {sweepingParam ? t(lang, 'stopSweep') : t(lang, 'playSweep')}
          </button>
          <button
            type="button"
            className="mk-btn"
            style={{ padding: '2px 8px', fontSize: 11 }}
            onClick={() => {
              setSweepingParam(null);
              onReset();
            }}
          >
            {t(lang, 'resetParams')}
          </button>
        </div>
      </div>

      {parameters.map((p) => {
        const val = values[p.name] ?? p.defaultValue;
        return (
          <div key={p.name} className="mk-slider-row">
            <span
              style={{
                color: 'var(--mk-cyan)',
                fontWeight: 600,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
              title={p.name}
            >
              <KaTeXMath tex={p.labelLatex} />
            </span>
            <input
              type="range"
              min={p.min}
              max={p.max}
              step={p.step}
              value={val}
              onChange={(e) => onChange(p.name, Number(e.target.value))}
            />
            <input
              type="number"
              className="mk-num-input"
              step={p.step}
              value={val}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (Number.isFinite(parsed)) onChange(p.name, parsed);
              }}
            />
          </div>
        );
      })}
    </div>
  );
};
