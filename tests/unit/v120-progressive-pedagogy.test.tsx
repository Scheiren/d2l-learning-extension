import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  buildProgressiveExplanation,
  detectChapterStage,
  partitionSymbolsByChapterStage,
} from '../../src/learning/progressive-explanations';
import { inferPythonLineShapes } from '../../src/learning/tensor-shape-inlay';
import {
  evaluateQuickCheckExpression,
  generateOfflineExerciseHints,
} from '../../src/learning/exercise-workbench';
import { buildVisualSpecFromSelection } from '../../src/engine/math-ast';
import { VisualWorkspaceCard } from '../../src/components/studio/VisualWorkspaceCard';
import type { SelectionBundle } from '../../src/types/selection';
import type { SymbolRow } from '../../src/types/visual-spec';

function makeChapterBundle(
  sectionTitle: string,
  pageUrl: string,
  proseContext = '',
): SelectionBundle {
  return {
    id: `b-${sectionTitle}`,
    mode: 'topic',
    pageUrl,
    pageTitle: sectionTitle,
    sectionTitle,
    formulas: [],
    proseContext,
    codeSnippets: [],
    createdAt: Date.now(),
  };
}

describe('v1.2.0 Progressive Chapter-Scoped Pedagogy, Plot-First UI & 4D CNN Shapes', () => {
  it('1. Detects chapter stages, folds prior-chapter primitives in later chapters, and produces subsection-specific deep guides', () => {
    const ch1 = makeChapterBundle(
      '1.1.3.2 Broadcasting',
      'https://d2l.ai/chapter_preliminaries/ndarray.html',
    );
    const ch11Dot = makeChapterBundle(
      '10.2.1 Dot-Product Attention',
      'https://d2l.ai/chapter_attention-mechanisms-and-transformers/attention-scoring-functions.html',
    );
    const ch11Mask = makeChapterBundle(
      '10.2.2.1 The Masked Softmax Operation',
      'https://d2l.ai/chapter_attention-mechanisms-and-transformers/attention-scoring-functions.html',
    );

    expect(detectChapterStage(ch1)).toBe(1);
    expect(detectChapterStage(ch11Dot)).toBe(11);

    // Subsection specificity: Masked Softmax vs Dot-Product Attention in same chapter get distinct deep explanations
    const specDot = buildVisualSpecFromSelection(ch11Dot);
    const guideDot = buildProgressiveExplanation(specDot, ch11Dot);
    const guideMask = buildProgressiveExplanation(specDot, ch11Mask);

    expect(guideDot.deepStepsVi.join(' ')).toContain('√d_k');
    expect(guideMask.deepStepsVi.join(' ')).toContain('−1e6');
    expect(guideDot.priorRecallVi).toBeTruthy();
    // Chapter 1 must NOT show redundant "recall from earlier chapters"
    const guideCh1 = buildProgressiveExplanation(buildVisualSpecFromSelection(ch1), ch1);
    expect(guideCh1.priorRecallVi).toBeUndefined();

    // Symbol folding: Ch 11 folds Ch 1/3 baseline symbols while keeping focal symbols prominent
    const mixedSymbols: SymbolRow[] = [
      {
        symbolLatex: 'Q, K, V',
        meaningVi: 'Query, Key, Value',
        meaningEn: 'Query, Key, Value',
        shapeOrDomain: '(n, d_k)',
        codeEquiv: 'F.scaled_dot_product_attention',
      },
      {
        symbolLatex: '(\\cdot)^\\top',
        meaningVi: 'Chuyển vị',
        meaningEn: 'Transpose',
        shapeOrDomain: '(m,n)->(n,m)',
        codeEquiv: 'X.T',
      },
      {
        symbolLatex: 'o_j',
        meaningVi: 'Logit lớp j',
        meaningEn: 'Class logit',
        shapeOrDomain: 'R',
        codeEquiv: 'torch.softmax(o, dim=-1)',
      },
    ];
    const part11 = partitionSymbolsByChapterStage(mixedSymbols, 11);
    expect(part11.focused.map((s) => s.symbolLatex)).toEqual(['Q, K, V']);
    expect(part11.prior.length).toBe(2);
  });

  it('2. Tracks 4D tensor shapes layer-by-layer through multi-line LeNet nn.Sequential + unsqueeze/permute/bmm & broadcast mismatch', () => {
    const lenetCode = [
      'X = torch.randn(1, 1, 28, 28)',
      'net = nn.Sequential(',
      '    nn.LazyConv2d(6, kernel_size=5, padding=2), nn.Sigmoid(),',
      '    nn.AvgPool2d(kernel_size=2, stride=2),',
      '    nn.LazyConv2d(16, kernel_size=5), nn.Sigmoid(),',
      '    nn.AvgPool2d(kernel_size=2, stride=2),',
      '    nn.Flatten(),',
      '    nn.LazyLinear(120), nn.Sigmoid(),',
      '    nn.LazyLinear(84), nn.Sigmoid(),',
      '    nn.LazyLinear(10))',
      'bad = torch.ones((3, 2)) + torch.ones((2, 3))',
    ].join('\n');

    const shapes = inferPythonLineShapes(lenetCode);
    const anns = shapes.map((s) => s.annotation);

    expect(anns).toContain('# → (1, 6, 28, 28)');
    expect(anns).toContain('# → (1, 6, 14, 14)');
    expect(anns).toContain('# → (1, 16, 10, 10)');
    expect(anns).toContain('# → (1, 16, 5, 5)');
    expect(anns).toContain('# → (1, 400) [flatten]');
    expect(anns).toContain('# → (1, 120)');
    expect(anns).toContain('# → (1, 84)');
    expect(anns).toContain('# → (1, 10)');
    expect(anns.some((a) => a.includes('broadcast mismatch (3, 2) vs (2, 3)'))).toBe(true);

    // 3D Transformer tensor manipulations (unsqueeze, permute, bmm)
    const attnCode = [
      'Q = torch.randn(2, 10, 64)',
      'K = torch.randn(2, 12, 64)',
      'Kt = K.transpose(1, 2)',
      'scores = torch.bmm(Q, Kt)',
      'mask_dim = scores.unsqueeze(1)',
    ].join('\n');
    const attnShapes = inferPythonLineShapes(attnCode);
    const byVar = new Map(attnShapes.map((x) => [x.varName, x.shape]));
    expect(byVar.get('Kt')).toEqual(['2', '64', '12']);
    expect(byVar.get('scores')).toEqual(['2', '10', '12']);
    expect(byVar.get('mask_dim')).toEqual(['2', '1', '10', '12']);
  });

  it('3. Generates topic-specific exercise hints, Beam Search preset/guide, and evaluates zero-eval Quick-Check expressions (including Python **)', () => {
    expect(evaluateQuickCheckExpression('floor((28 - 5 + 2*2) / 1) + 1')).toBe('28');
    expect(evaluateQuickCheckExpression('0.5 * (1 - 0.5)')).toBe('0.25');
    expect(evaluateQuickCheckExpression('2 ** 10')).toBe('1024');

    const beamBundle = makeChapterBundle(
      '8.6.3 Beam Search',
      'https://d2l.ai/chapter_recurrent-modern/beam-search.html',
      'beam width w scores all w * |V| candidate extensions',
    );
    const beamSpec = buildVisualSpecFromSelection(beamBundle);
    expect(beamSpec.titleEn).toContain('Beam Search');
    const beamGuide = buildProgressiveExplanation(beamSpec, beamBundle);
    expect(beamGuide.deepStepsVi.join(' ')).toContain('L^α');

    const hessHint = generateOfflineExerciseHints(
      'Compute the second derivative of the softmax cross-entropy loss.',
      [],
      '3.1 Softmax',
      'vi',
      [],
      ['Equation 3.1.4'],
    );
    expect(hessHint.stage1Vi).toContain('Equation 3.1.4');
    expect(hessHint.stage2Vi).toContain('Hessian');
  });

  it('4. Renders Plot-First VisualWorkspaceCard with Deep Explain tab and compact folded Ch 11 prerequisites', () => {
    const ch11 = makeChapterBundle(
      '10.2.1 Dot-Product Attention',
      'https://d2l.ai/chapter_attention-mechanisms-and-transformers/attention-scoring-functions.html',
    );
    const spec = buildVisualSpecFromSelection(ch11);

    render(
      <VisualWorkspaceCard
        selection={ch11}
        spec={spec}
        lang="vi"
        onSelectPrereq={() => {}}
      />,
    );

    // Chapter badge displays CH.11
    expect(screen.getByText(/CH\.11/i)).toBeDefined();

    // Prerequisites in Ch.11 (> Ch.3) render in compact 1-line mode with [Ôn nhanh] button
    expect(screen.getByRole('button', { name: /Ôn nhanh/i })).toBeDefined();

    // Clicking "Giải thích" tab opens progressive section-focused deep explanation
    fireEvent.click(screen.getByRole('button', { name: /^Giải thích$/i }));
    expect(screen.getByText(/Trọng tâm riêng của mục này/i)).toBeDefined();
    expect(screen.getByText(/Giải thích chi tiết từng bước/i)).toBeDefined();
    expect(screen.getByText(/Chi tiết dễ nhầm & bẫy thực chiến/i)).toBeDefined();
    expect(screen.getByText(/Nhắc cực gọn từ chương trước/i)).toBeDefined();
  });
});
