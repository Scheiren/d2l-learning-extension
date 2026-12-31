import { describe, expect, it } from 'vitest';
import {
  buildVisualSpecFromSelection,
  compileSafeMathEvaluator,
  projectSymbolicLatexToConcreteMathJs,
} from '../../src/engine/math-ast';
import { normalizeD2LLatex } from '../../src/extractor/latex-normalizer';
import { VisualSpecSchema } from '../../src/types/visual-spec';
import type { SelectionBundle } from '../../src/types/selection';

function makeTopic(sectionTitle: string, pageTitle = 'Dive into Deep Learning'): SelectionBundle {
  return {
    id: `dl-${sectionTitle}`,
    mode: 'topic',
    pageUrl: 'https://d2l.ai/',
    pageTitle,
    sectionTitle,
    formulas: [],
    proseContext: sectionTitle,
    codeSnippets: [],
    createdAt: Date.now(),
  };
}

function makeFormula(rawLatex: string, sectionTitle = 'Formula'): SelectionBundle {
  const f = normalizeD2LLatex(rawLatex, 'eq-1', true);
  return {
    id: `eq-${sectionTitle}`,
    mode: 'single',
    pageUrl: 'https://d2l.ai/',
    pageTitle: 'Dive into Deep Learning',
    sectionTitle,
    formulas: [f],
    proseContext: sectionTitle,
    codeSnippets: [],
    createdAt: Date.now(),
  };
}

describe('v1.0.3 Universal Offline Deep Learning Coverage (No AI Button Needed)', () => {
  it('renders rich offline interactive visuals across Chapters 5-12 (MLP, CNN, ResNet, RNN, LSTM, Attention, Optim)', () => {
    const cases: Array<[string, string]> = [
      ['5.6 Dropout', 'bar-interactive'],
      ['3.7 Weight Decay', '2d'],
      ['5.4 Numerical Stability and Initialization', '2d'],
      ['7.2 Convolutions for Images', 'bar-interactive'],
      ['7.3 Padding and Stride', 'bar-interactive'],
      ['8.5 Batch Normalization', '2d'],
      ['8.6 Residual Networks (ResNet)', '2d'],
      ['9.5 Recurrent Neural Networks & Gradient Clipping', '2d'],
      ['10.1 Long Short-Term Memory (LSTM)', '2d'],
      ['11.3 Attention Scoring Functions', 'bar-interactive'],
      ['11.6 Self-Attention and Positional Encoding', '2d'],
      ['12.11 Learning Rate Scheduling', '2d'],
      ['12.10 Adam', '2d'],
      ['Entropy and KL Divergence', '2d'],
      ['Huber Loss', '2d'],
    ];

    for (const [title, expectedPlotKind] of cases) {
      const spec = buildVisualSpecFromSelection(makeTopic(title));
      expect(VisualSpecSchema.safeParse(spec).success, `Invalid spec for ${title}`).toBe(true);
      expect(spec.sourceBadge).toBe('d2l-preset');
      expect(spec.plot?.kind, `Plot kind mismatch for ${title}`).toBe(expectedPlotKind);
      expect(spec.clarity?.intuitionVi).toBeTruthy();
      expect(spec.clarity?.interactiveTipVi).toBeTruthy();
    }

    // Pooling is structurally tensor-based (Zero-Fake-Plot)
    const poolSpec = buildVisualSpecFromSelection(makeTopic('7.5 Pooling'));
    expect(VisualSpecSchema.safeParse(poolSpec).success).toBe(true);
    expect(poolSpec.diagram.primaryDiagram).toBe('tensor');
  });

  it('automatically projects advanced D2L symbolic formulas (dot-product, L2 norm, sums, piecewise cases) offline', () => {
    // 1. Linear model with transpose dot product
    const dotSpec = buildVisualSpecFromSelection(
      makeFormula('\\hat{y} = \\mathbf{w}^\\top \\mathbf{x} + b', 'Linear Prediction'),
    );
    expect(dotSpec.plot?.kind).toBe('2d');
    expect(dotSpec.clarity?.concreteSampleNoteVi).toContain('Chiếu toán học tự động');

    // 2. Regularized empirical MSE with summation & L2 squared norm
    const regSpec = buildVisualSpecFromSelection(
      makeFormula(
        'L(\\mathbf{w}) = \\frac{1}{n}\\sum_{i=1}^n (y_i - \\mathbf{w}^\\top \\mathbf{x}_i)^2 + \\frac{\\lambda}{2}\\|\\mathbf{w}\\|_2^2',
        'Regularized Loss',
      ),
    );
    expect(regSpec.plot?.kind).toBe('2d');
    expect(regSpec.clarity?.concreteSampleNoteEn).toContain('Automatic 1D mathematical projection');

    // 3. Piecewise LeakyReLU \begin{cases}
    const proj = projectSymbolicLatexToConcreteMathJs(
      '\\begin{cases} x & x > 0 \\\\ 0.1 x & \\text{otherwise} \\end{cases}',
    );
    expect(proj).not.toBeNull();
    const fn = compileSafeMathEvaluator(proj!.expr);
    expect(fn({ x: 3 })).toBeCloseTo(3, 5);
    expect(fn({ x: -4 })).toBeCloseTo(-0.4, 5);
  });
});
