import React, { useMemo } from 'react';
import type { SelectionBundle } from '../../types/selection';
import type { LanguageCode } from '../../types/settings';
import type { VisualSpec } from '../../types/visual-spec';
import { t } from '../../i18n/messages';
import { buildProgressiveExplanation } from '../../learning/progressive-explanations';

interface DeepExplainTabProps {
  spec: VisualSpec;
  selection: SelectionBundle;
  lang: LanguageCode;
}

export const DeepExplainTab: React.FC<DeepExplainTabProps> = ({
  spec,
  selection,
  lang,
}) => {
  const guide = useMemo(
    () => buildProgressiveExplanation(spec, selection),
    [spec, selection],
  );

  const steps = lang === 'vi' ? guide.deepStepsVi : guide.deepStepsEn;
  const priorRecall =
    lang === 'vi' ? guide.priorRecallVi : guide.priorRecallEn;

  return (
    <div className="mk-card" data-chapter-stage={guide.chapterNumber}>
      {/* 1-Line Ultra-Compact Prior Recall (only for Chapters > 1) */}
      {priorRecall && (
        <div
          style={{
            marginBottom: 9,
            padding: '5px 8px',
            background: 'var(--mk-bg-input)',
            border: '1px solid var(--mk-border)',
            borderRadius: 4,
            fontSize: 11,
            color: 'var(--mk-comment)',
          }}
        >
          <strong style={{ color: 'var(--mk-fg-muted)' }}>
            {t(lang, 'explainPriorRecall')}:{' '}
          </strong>
          {priorRecall}
        </div>
      )}

      {/* 1. Core Focus of THIS Section */}
      <div
        style={{
          marginBottom: 10,
          padding: '8px 10px',
          background: 'var(--mk-bg-deep)',
          borderLeft: '3px solid var(--mk-green)',
          borderRadius: 4,
        }}
      >
        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            color: 'var(--mk-green)',
            marginBottom: 4,
          }}
        >
          {t(lang, 'explainFocus')} — Ch.{guide.chapterNumber}
        </div>
        <div style={{ fontSize: 12.3, lineHeight: 1.55, color: 'var(--mk-fg)' }}>
          {lang === 'vi' ? guide.whyThisMattersVi : guide.whyThisMattersEn}
        </div>
      </div>

      {/* 2. Step-by-Step Mechanism & Math */}
      <div style={{ marginBottom: 10 }}>
        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            color: 'var(--mk-cyan)',
            marginBottom: 6,
          }}
        >
          {t(lang, 'explainSteps')}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {steps.map((step, idx) => (
            <div
              key={idx}
              style={{
                padding: '7px 9px',
                background: 'var(--mk-bg-input)',
                border: '1px solid var(--mk-border)',
                borderRadius: 4,
                fontSize: 12,
                lineHeight: 1.55,
                color: 'var(--mk-fg)',
              }}
            >
              {step}
            </div>
          ))}
        </div>
      </div>

      {/* 3. Subtle Section Pitfall / Practical Trap */}
      <div
        style={{
          padding: '8px 10px',
          background: 'var(--mk-bg-deep)',
          borderLeft: '3px solid var(--mk-orange)',
          borderRadius: 4,
        }}
      >
        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            color: 'var(--mk-orange)',
            marginBottom: 4,
          }}
        >
          {t(lang, 'explainPitfall')}
        </div>
        <div style={{ fontSize: 11.8, lineHeight: 1.55, color: 'var(--mk-fg)' }}>
          {lang === 'vi' ? guide.pitfallVi : guide.pitfallEn}
        </div>
      </div>
    </div>
  );
};
