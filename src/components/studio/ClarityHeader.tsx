import React, { useMemo } from 'react';
import { Calculator, Hand, Info, Lightbulb } from 'lucide-react';
import type { LanguageCode } from '../../types/settings';
import type { VisualSpec } from '../../types/visual-spec';
import {
  compileSafeMathEvaluator,
  computeSymbolicDerivative,
} from '../../engine/math-ast';
import { t } from '../../i18n/messages';

interface ClarityHeaderProps {
  spec: VisualSpec;
  paramValues: Record<string, number>;
  lang: LanguageCode;
}

export const ClarityHeader: React.FC<ClarityHeaderProps> = ({
  spec,
  paramValues,
  lang,
}) => {
  const clarity = spec.clarity;

  const liveSub = useMemo(() => {
    if (!clarity?.substitutionExpr || !spec.plot) return null;
    const xVar = spec.plot.xVar;
    const probeKey = spec.plot.probeVar ?? `${xVar}_0`;
    const xVal =
      paramValues[probeKey] ??
      paramValues[xVar] ??
      paramValues.w_start ??
      1;
    const scope = { ...paramValues, [xVar]: xVal };
    const fn = compileSafeMathEvaluator(clarity.substitutionExpr);
    const val = fn(scope);
    const dExpr = computeSymbolicDerivative(clarity.substitutionExpr, xVar);
    const slope = dExpr
      ? compileSafeMathEvaluator(dExpr)(scope)
      : (fn({ ...scope, [xVar]: xVal + 1e-4 }) -
          fn({ ...scope, [xVar]: xVal - 1e-4 })) /
        2e-4;
    if (!Number.isFinite(val)) return null;
    return {
      xVar,
      xVal,
      val,
      slope: Number.isFinite(slope) ? slope : null,
      label: clarity.substitutionLabel ?? `f(${xVar})`,
    };
  }, [clarity, spec.plot, paramValues]);

  if (!clarity) return null;

  const sampleNote =
    lang === 'vi' ? clarity.concreteSampleNoteVi : clarity.concreteSampleNoteEn;

  return (
    <div
      className="mk-card mk-clarity-banner"
      data-clarity-archetype={spec.archetype}
      style={{
        background: 'rgba(102, 217, 239, 0.05)',
        borderColor: 'rgba(102, 217, 239, 0.25)',
        padding: '10px 12px',
      }}
    >
      {/* Layer 1: Core Intuition */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
        <Lightbulb
          size={15}
          style={{ color: 'var(--mk-yellow)', flexShrink: 0, marginTop: 2 }}
        />
        <div style={{ fontSize: 12.2, lineHeight: 1.55 }}>
          <strong style={{ color: 'var(--mk-yellow)' }}>
            {t(lang, 'clarityIntuition')}:{' '}
          </strong>
          <span style={{ color: 'var(--mk-fg)' }}>
            {lang === 'vi' ? clarity.intuitionVi : clarity.intuitionEn}
          </span>
        </div>
      </div>

      {/* Layer 2: Live Numeric Substitution Strip */}
      {liveSub && (
        <div
          className="mk-mono"
          style={{
            marginTop: 8,
            padding: '6px 9px',
            borderRadius: 7,
            background: 'var(--mk-bg-input)',
            border: '1px solid var(--mk-border)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            fontSize: 11.5,
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              color: 'var(--mk-cyan)',
              fontWeight: 600,
            }}
          >
            <Calculator size={12} />
            {t(lang, 'clarityLiveEval')}:
          </span>
          <span style={{ color: 'var(--mk-fg)' }}>
            {liveSub.label.replace(/\(.*\)/, '')}({liveSub.xVar} ={' '}
            <strong style={{ color: 'var(--mk-yellow)' }}>
              {Number(liveSub.xVal.toFixed(2))}
            </strong>
            ) ={' '}
            <strong style={{ color: 'var(--mk-green)' }}>
              {Number(liveSub.val.toFixed(4))}
            </strong>
          </span>
          {liveSub.slope !== null && (
            <span
              style={{
                color:
                  Math.abs(liveSub.slope) < 0.02
                    ? 'var(--mk-yellow)'
                    : liveSub.slope > 0
                      ? 'var(--mk-green)'
                      : 'var(--mk-pink)',
              }}
            >
              | ∂/∂{liveSub.xVar} = {liveSub.slope >= 0 ? '+' : ''}
              {Number(liveSub.slope.toFixed(3))}{' '}
              {Math.abs(liveSub.slope) < 0.02
                ? '(● Cực trị)'
                : liveSub.slope > 0
                  ? '(↗)'
                  : '(↘)'}
            </span>
          )}
        </div>
      )}

      {/* Concrete Toy Sample Transparency Note */}
      {sampleNote && (
        <div
          style={{
            marginTop: 7,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 11.2,
            color: 'var(--mk-purple)',
          }}
        >
          <Info size={12} style={{ flexShrink: 0 }} />
          <span>{sampleNote}</span>
        </div>
      )}

      {/* Layer 3: Actionable Interactive Prompt */}
      <div
        style={{
          marginTop: 7,
          paddingTop: 6,
          borderTop: '1px solid rgba(248, 248, 242, 0.07)',
          display: 'flex',
          alignItems: 'flex-start',
          gap: 6,
          fontSize: 11.5,
          color: 'var(--mk-cyan)',
        }}
      >
        <Hand size={13} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          <strong>{t(lang, 'clarityTryNow')}: </strong>
          {lang === 'vi' ? clarity.interactiveTipVi : clarity.interactiveTipEn}
        </span>
      </div>
    </div>
  );
};
