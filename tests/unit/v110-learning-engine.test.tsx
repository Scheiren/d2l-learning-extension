import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  buildFormulaCloze,
  computeRetrievability,
  exportCardsToAnkiTsv,
  exportNotesToObsidianMd,
  generateRecallCardsFromNote,
  scheduleFsrsCard,
} from '../../src/learning/fsrs-engine';
import {
  broadcastSymbolicShapes,
  inferPythonLineShapes,
  matmulSymbolicShapes,
} from '../../src/learning/tensor-shape-inlay';
import {
  getFailureModeScenarios,
  getPredictChallenge,
} from '../../src/learning/predict-challenges';
import {
  getPrerequisitesForSpec,
  getScratchVsConciseDiff,
} from '../../src/learning/prerequisite-graph';
import { extractPeekFromDocument } from '../../src/learning/reference-peek';
import { generateOfflineExerciseHints } from '../../src/learning/exercise-workbench';
import { buildChapterCheatSheetMarkdown } from '../../src/learning/chapter-cheatsheet';
import { buildVisualSpecFromSelection } from '../../src/engine/math-ast';
import { LearningBoostBar } from '../../src/components/studio/PredictChallengeBar';
import { RecallDeckDrawer } from '../../src/components/studio/RecallDeckDrawer';
import type { SelectionBundle } from '../../src/types/selection';
import type { SavedVisualNote } from '../../src/storage/store';

function makeTopicBundle(title: string, url = 'https://d2l.ai/'): SelectionBundle {
  return {
    id: `t-${title}`,
    mode: 'topic',
    pageUrl: url,
    pageTitle: title,
    sectionTitle: title,
    formulas: [
      {
        id: 'f1',
        rawLatex: '\\[\\alpha(q, k) = \\frac{q^\\top k}{\\sqrt{d_k}}\\]',
        cleanLatex: '\\alpha(q, k) = \\frac{q^\\top k}{\\sqrt{d_k}}',
        computableRhs: '\\frac{q^\\top k}{\\sqrt{d_k}}',
        isDisplay: true,
      },
    ],
    proseContext: title,
    codeSnippets: [],
    createdAt: Date.now(),
  };
}

describe('v1.1.0 Learning Effectiveness Suite (7 Cognitive Modules)', () => {
  it('1. FSRS-4.5 generates 3 atomic STEM recall cards, schedules intervals accurately, and exports Anki TSV / Obsidian MD', () => {
    const bundle = makeTopicBundle('10.2.1 Dot-Product Attention');
    const spec = buildVisualSpecFromSelection(bundle);
    const note: SavedVisualNote = {
      id: 'n-attn',
      createdAt: 1000,
      pageUrl: 'https://d2l.ai/chapter_attention-mechanisms-and-transformers/attention-scoring-functions.html',
      pageTitle: '10.2 Attention Scoring Functions',
      selection: bundle,
      spec,
      paramValues: { dk: 64, q_match: 1 },
    };

    const cloze = buildFormulaCloze('\\alpha(q, k) = \\frac{q^\\top k}{\\sqrt{d_k}}');
    expect(cloze.answer).toBe('\\sqrt{d_k}');
    expect(cloze.maskedLatex).toContain('\\boxed{?}');

    const cards = generateRecallCardsFromNote(note, 10_000);
    expect(cards.map((c) => c.kind)).toEqual(['cloze', 'intuition', 'code-map']);

    const t0 = 1_700_000_000_000;
    const good1 = scheduleFsrsCard(cards[0], 3, t0);
    expect(good1.reps).toBe(1);
    expect(good1.stability).toBeGreaterThan(2);
    expect(good1.dueAt).toBeGreaterThan(t0);

    // After 2 days, retrievability should be between 0.7 and 1.0, and next "Easy" review grows stability
    const t2 = t0 + 2 * 86_400_000;
    const r2 = computeRetrievability(good1, t2);
    expect(r2).toBeGreaterThan(0.7);
    expect(r2).toBeLessThan(1.0);
    const easy2 = scheduleFsrsCard(good1, 4, t2);
    expect(easy2.stability).toBeGreaterThan(good1.stability);

    // Lapse (Again=1) shrinks stability & increments lapses
    const lapse = scheduleFsrsCard(easy2, 1, t2 + 86_400_000);
    expect(lapse.lapses).toBe(1);
    expect(lapse.stability).toBeLessThan(easy2.stability);

    const tsv = exportCardsToAnkiTsv(cards, 'vi');
    expect(tsv).toContain('#separator:tab');
    expect(tsv).toContain('\\(');
    expect(tsv).toContain('d2l_cloze');

    const md = exportNotesToObsidianMd([note], 'vi');
    expect(md).toContain('# D2L Monokai Study Notebook');
    expect(md).toContain('$$');
  });

  it('2. Static Python Tensor Shape Inlay engine tracks reshape(-1), broadcasting, matmul, transpose, and sum(keepdim=True)', () => {
    expect(broadcastSymbolicShapes(['3', '1'], ['1', '2'])).toEqual(['3', '2']);
    expect(matmulSymbolicShapes(['batch', '784'], ['784', '10'])).toEqual(['batch', '10']);

    const code = [
      'a = torch.arange(12).reshape((3, -1))',
      'b = torch.ones((1, 4))',
      'c = a + b',
      'w = torch.randn((4, 10))',
      'o = torch.matmul(c, w)',
      'z = o.sum(dim=1, keepdim=True)',
      'zt = z.T',
    ].join('\n');

    const inferred = inferPythonLineShapes(code);
    const byVar = new Map(inferred.map((x) => [x.varName, x]));

    expect(byVar.get('a')?.shape).toEqual(['3', '4']);
    expect(byVar.get('c')?.shape).toEqual(['3', '4']);
    expect(byVar.get('c')?.annotation).toContain('[broadcast]');
    expect(byVar.get('o')?.shape).toEqual(['3', '10']);
    expect(byVar.get('z')?.shape).toEqual(['3', '1']);
    expect(byVar.get('z')?.annotation).toContain('[keepdim]');
    expect(byVar.get('zt')?.shape).toEqual(['1', '3']);
  });

  it('3. Predict-Before-Reveal, Failure-Mode Lab, Prerequisite DAG & Scratch-vs-Concise work deterministically offline', () => {
    const attnBundle = makeTopicBundle(
      '10.2.1 Dot-Product Attention',
      'https://d2l.ai/chapter_attention-mechanisms-and-transformers/attention-scoring-functions.html',
    );
    const attnSpec = buildVisualSpecFromSelection(attnBundle);

    const pred = getPredictChallenge(attnSpec, attnBundle);
    expect(pred).not.toBeNull();
    expect(pred!.options.some((o) => o.isCorrect)).toBe(true);

    const failures = getFailureModeScenarios(attnSpec);
    expect(failures.some((f) => f.isFailure)).toBe(true);

    const prereqs = getPrerequisitesForSpec(attnSpec, attnBundle);
    expect(prereqs.length).toBeGreaterThanOrEqual(2);
    expect(prereqs.some((p) => p.id === 'softmax')).toBe(true);

    const diff = getScratchVsConciseDiff(
      'https://d2l.ai/chapter_linear-classification/softmax-regression-scratch.html',
      '3.3 Softmax Regression Scratch',
    );
    expect(diff?.conciseCode).toContain('cross_entropy');

    // Interactive component test: clicking correct option triggers onApplyParams & onPredictionCorrect
    let applied: Record<string, number> | null = null;
    let correctCount = 0;
    render(
      <LearningBoostBar
        spec={attnSpec}
        selection={attnBundle}
        lang="vi"
        onApplyParams={(p) => {
          applied = p;
        }}
        onPredictionCorrect={() => {
          correctCount++;
        }}
      />,
    );
    fireEvent.click(screen.getByText(/Bão hoà >99%/i));
    expect(applied).toEqual({ dk: 128, q_match: 1.0 });
    expect(correctCount).toBe(1);
    expect(screen.getByText(/Chính xác/i)).toBeDefined();
  });

  it('4. Reference Peek, 3-Stage Exercise Hints, Chapter Cheat-Sheet & RecallDeckDrawer UI work cleanly offline', () => {
    const doc = new DOMParser().parseFromString(
      `<html><body>
        <h1 class="title">10.2 Attention Scoring Functions</h1>
        <section id="sec-dot" class="level2">
          <h2>10.2.1 Dot-Product Attention</h2>
          <p>Scaled dot-product attention divides by sqrt(d).</p>
          <span id="eq-dot"><span data-d2l-tex="\\[a(q, k) = q^\\top k / \\sqrt{d}\\]" data-d2l-display="true"></span></span>
          <pre class="sourceCode python"><code>a = torch.arange(6).reshape((2, 3))</code></pre>
        </section>
      </body></html>`,
      'text/html',
    );

    const eqPeek = extractPeekFromDocument(
      doc,
      '#eq-dot',
      'Equation 10.2.3',
      'https://d2l.ai/attn.html#eq-dot',
      false,
    );
    expect(eqPeek?.kind).toBe('equation');
    expect(eqPeek?.latex).toContain('\\sqrt{d}');

    const hints = generateOfflineExerciseHints(
      'Prove that dividing by sqrt(d) keeps variance equal to 1.',
      [{ cleanLatex: 'a(q,k) = q^\\top k / \\sqrt{d}' }],
      '10.2 Attention',
      'vi',
    );
    expect(hints.stage1Vi).toContain('10.2 Attention');
    expect(hints.stage2Vi).toContain('Khung biến đổi');

    const md = buildChapterCheatSheetMarkdown(
      doc,
      'https://d2l.ai/attn.html',
      [
        {
          id: 'm1',
          urlPath: '/attn.html',
          quoteText: 'divides by sqrt(d)',
          noteText: 'Key insight for Transformer scaling',
          createdAt: Date.now(),
        },
      ],
      'vi',
    );
    expect(md).toContain('# 10.2 Attention Scoring Functions — Cheat-Sheet');
    expect(md).toContain('$$a(q, k) = q^\\top k / \\sqrt{d}$$');
    expect(md).toContain('(2, 3)');
    expect(md).toContain('Key insight for Transformer scaling');

    // RecallDeckDrawer interaction test
    const bundle = makeTopicBundle('10.2.1 Dot-Product Attention');
    const spec = buildVisualSpecFromSelection(bundle);
    const note: SavedVisualNote = {
      id: 'n-ui',
      createdAt: 1000,
      pageUrl: 'https://d2l.ai/attn.html',
      pageTitle: 'Attention',
      selection: bundle,
      spec,
      paramValues: {},
    };
    const cards = generateRecallCardsFromNote(note, Date.now() - 1000);
    let rated = false;
    render(
      <RecallDeckDrawer
        notes={[note]}
        cards={cards}
        lang="vi"
        onRateCard={() => {
          rated = true;
        }}
        onOpenNote={() => {}}
        onDeleteNote={() => {}}
        onToast={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Hiện đáp án/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Tốt$/i }));
    expect(rated).toBe(true);
  });
});
