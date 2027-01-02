import React, { useEffect, useState } from 'react';
import type { LanguageCode } from '../../types/settings';
import type { SelectionBundle } from '../../types/selection';
import type { VisualSpec } from '../../types/visual-spec';
import { t } from '../../i18n/messages';
import {
  getFailureModeScenarios,
  getPredictChallenge,
} from '../../learning/predict-challenges';
import {
  getPrerequisitesForSpec,
  getScratchVsConciseDiff,
  type PrerequisiteLink,
} from '../../learning/prerequisite-graph';
import { normalizeUrlPath } from '../../storage/learning-store';

interface LearningBoostBarProps {
  spec: VisualSpec;
  selection: SelectionBundle;
  lang: LanguageCode;
  currentChapter?: number;
  masteredUrlPaths?: Set<string>;
  onApplyParams: (patch: Record<string, number>) => void;
  onSelectPrereq?: (prereq: PrerequisiteLink) => void;
  onPredictionCorrect?: () => void;
}

export const LearningBoostBar: React.FC<LearningBoostBarProps> = ({
  spec,
  selection,
  lang,
  currentChapter = 1,
  masteredUrlPaths,
  onApplyParams,
  onSelectPrereq,
  onPredictionCorrect,
}) => {
  const challenge = getPredictChallenge(spec, selection);
  const failures = getFailureModeScenarios(spec);
  const prereqs = getPrerequisitesForSpec(spec, selection);
  const diff = getScratchVsConciseDiff(selection.pageUrl, selection.sectionTitle);

  const [pickedId, setPickedId] = useState<string | null>(null);
  const [predictCollapsed, setPredictCollapsed] = useState(false);
  const [prereqsExpanded, setPrereqsExpanded] = useState(false);
  const [activeFailureId, setActiveFailureId] = useState<string | null>(null);
  const [showDiff, setShowDiff] = useState(false);

  useEffect(() => {
    setPickedId(null);
    setPredictCollapsed(false);
    setPrereqsExpanded(false);
    setActiveFailureId(null);
    setShowDiff(false);
  }, [spec.titleEn, selection.id]);

  if (!challenge && failures.length === 0 && prereqs.length === 0 && !diff) {
    return null;
  }

  const pickedOption = challenge?.options.find((o) => o.id === pickedId) ?? null;
  const activeFailure = failures.find((f) => f.id === activeFailureId) ?? null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
      {/* Prerequisite Concept Radar — Compact 1-Line Recall for Advanced Chapters / Mastered Concepts */}
      {prereqs.length > 0 && onSelectPrereq && (
        <div
          className="mk-card"
          style={{
            marginBottom: 0,
            padding: '6px 10px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 5 }}>
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: 'var(--mk-comment)',
              }}
            >
              {t(lang, 'prereqLabel')} ({prereqs.length}):
            </span>
            {(currentChapter <= 3 || prereqsExpanded) ? (
              prereqs.map((pr) => {
                const isMastered = masteredUrlPaths?.has(
                  normalizeUrlPath(pr.bundle.pageUrl),
                );
                return (
                  <button
                    key={pr.id}
                    type="button"
                    className="mk-btn"
                    style={{
                      padding: '1px 7px',
                      fontSize: 11,
                      color: isMastered ? 'var(--mk-comment)' : 'var(--mk-cyan)',
                      background: 'var(--mk-bg-input)',
                    }}
                    onClick={() => onSelectPrereq(pr)}
                  >
                    {lang === 'vi' ? pr.labelVi : pr.labelEn}
                  </button>
                );
              })
            ) : (
              <span style={{ fontSize: 11, color: 'var(--mk-fg-muted)' }}>
                {prereqs.map((p) => (lang === 'vi' ? p.labelVi : p.labelEn)).join(' · ')}
              </span>
            )}
          </div>
          {currentChapter > 3 && (
            <button
              type="button"
              className="mk-btn"
              style={{ padding: '1px 6px', fontSize: 10.5, color: 'var(--mk-cyan)' }}
              onClick={() => setPrereqsExpanded((v) => !v)}
            >
              {prereqsExpanded
                ? lang === 'vi'
                  ? 'Gập'
                  : 'Fold'
                : lang === 'vi'
                  ? 'Ôn nhanh'
                  : 'Review'}
            </button>
          )}
        </div>
      )}

      {/* Predict-Before-Reveal 10s Micro-Challenge (Collapsible once answered) */}
      {challenge && (
        <div
          className="mk-card mk-predict-card"
          style={{
            marginBottom: 0,
            background: 'var(--mk-bg-deep)',
            borderLeft: `3px solid ${pickedOption?.isCorrect ? 'var(--mk-green)' : 'var(--mk-yellow)'}`,
            padding: '8px 10px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: predictCollapsed ? 0 : 5,
            }}
          >
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: pickedOption?.isCorrect ? 'var(--mk-green)' : 'var(--mk-yellow)',
              }}
            >
              {predictCollapsed && pickedOption?.isCorrect
                ? `${t(lang, 'predictTitle')} — ${t(lang, 'predictCorrect')}`
                : t(lang, 'predictTitle')}
            </span>
            {pickedOption && (
              <button
                type="button"
                className="mk-btn"
                style={{ padding: '1px 6px', fontSize: 10.5 }}
                onClick={() => setPredictCollapsed((v) => !v)}
              >
                {predictCollapsed
                  ? lang === 'vi'
                    ? 'Mở'
                    : 'Show'
                  : lang === 'vi'
                    ? 'Thu gọn'
                    : 'Fold'}
              </button>
            )}
          </div>

          {!predictCollapsed && (
            <>
              <div style={{ fontSize: 12, color: 'var(--mk-fg)', marginBottom: 7 }}>
                {lang === 'vi' ? challenge.questionVi : challenge.questionEn}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {challenge.options.map((opt) => {
                  const isPicked = pickedId === opt.id;
                  const revealed = pickedId !== null;
                  let borderColor: string | undefined;
                  let color: string | undefined;
                  if (revealed && opt.isCorrect) {
                    borderColor = 'var(--mk-green)';
                    color = 'var(--mk-green)';
                  } else if (isPicked && !opt.isCorrect) {
                    borderColor = 'var(--mk-pink)';
                    color = 'var(--mk-pink)';
                  }
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className="mk-btn"
                      style={{
                        padding: '4px 8px',
                        fontSize: 11.5,
                        borderColor,
                        color,
                        background: isPicked ? 'var(--mk-bg-hover)' : 'var(--mk-bg-card)',
                      }}
                      onClick={() => {
                        setPickedId(opt.id);
                        onApplyParams(challenge.revealParams);
                        if (opt.isCorrect && pickedId === null) {
                          onPredictionCorrect?.();
                        }
                      }}
                    >
                      {lang === 'vi' ? opt.labelVi : opt.labelEn}
                    </button>
                  );
                })}
              </div>

              {pickedOption && (
                <div
                  style={{
                    marginTop: 7,
                    paddingTop: 6,
                    borderTop: '1px solid var(--mk-border)',
                    fontSize: 11.5,
                    color: pickedOption.isCorrect ? 'var(--mk-green)' : 'var(--mk-orange)',
                  }}
                >
                  <strong>
                    {pickedOption.isCorrect
                      ? t(lang, 'predictCorrect')
                      : t(lang, 'predictWrong')}
                    :{' '}
                  </strong>
                  <span style={{ color: 'var(--mk-fg)' }}>
                    {lang === 'vi' ? challenge.explanationVi : challenge.explanationEn}
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* 1-Click Failure-Mode Lab Chips */}
      {failures.length > 0 && (
        <div
          className="mk-card"
          style={{ marginBottom: 0, padding: '8px 10px' }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: 'var(--mk-orange)',
                marginRight: 2,
              }}
            >
              {t(lang, 'failureLabTitle')}:
            </span>
            {failures.map((sc) => (
              <button
                key={sc.id}
                type="button"
                className="mk-btn"
                style={{
                  padding: '2px 8px',
                  fontSize: 11,
                  borderColor:
                    activeFailureId === sc.id
                      ? sc.isFailure
                        ? 'var(--mk-pink)'
                        : 'var(--mk-green)'
                      : undefined,
                  color: sc.isFailure ? 'var(--mk-pink)' : 'var(--mk-green)',
                }}
                onClick={() => {
                  setActiveFailureId(sc.id);
                  onApplyParams(sc.params);
                }}
              >
                {lang === 'vi' ? sc.labelVi : sc.labelEn}
              </button>
            ))}
          </div>
          {activeFailure && (
            <div
              style={{
                marginTop: 6,
                fontSize: 11.5,
                color: activeFailure.isFailure ? 'var(--mk-pink)' : 'var(--mk-green)',
              }}
            >
              {lang === 'vi' ? activeFailure.noteVi : activeFailure.noteEn}
            </div>
          )}
        </div>
      )}

      {/* Scratch vs Concise Comparison Card (for Dual D2L Chapters) */}
      {diff && (
        <div className="mk-card" style={{ marginBottom: 0, padding: '8px 10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--mk-purple)' }}>
              {lang === 'vi' ? diff.topicVi : diff.topicEn}
            </span>
            <button
              type="button"
              className="mk-btn"
              style={{ padding: '2px 7px', fontSize: 11 }}
              onClick={() => setShowDiff((v) => !v)}
            >
              {showDiff ? (lang === 'vi' ? 'Ẩn' : 'Hide') : t(lang, 'scratchVsConcise')}
            </button>
          </div>
          {showDiff && (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 11, color: 'var(--mk-fg-muted)' }}>From-Scratch:</div>
              <pre
                className="mk-mono"
                style={{
                  margin: 0,
                  padding: '6px 8px',
                  background: 'var(--mk-bg-input)',
                  border: '1px solid var(--mk-border)',
                  borderRadius: 4,
                  fontSize: 11,
                  overflowX: 'auto',
                  color: 'var(--mk-fg)',
                }}
              >
                {diff.scratchCode}
              </pre>
              <div style={{ fontSize: 11, color: 'var(--mk-green)' }}>Concise API:</div>
              <pre
                className="mk-mono"
                style={{
                  margin: 0,
                  padding: '6px 8px',
                  background: 'var(--mk-bg-input)',
                  border: '1px solid var(--mk-green)',
                  borderRadius: 4,
                  fontSize: 11,
                  overflowX: 'auto',
                  color: 'var(--mk-green)',
                }}
              >
                {diff.conciseCode}
              </pre>
              <div style={{ fontSize: 11.5, color: 'var(--mk-fg-muted)' }}>
                {lang === 'vi' ? diff.whyBetterVi : diff.whyBetterEn}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
