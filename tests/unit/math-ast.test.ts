import { describe, expect, it } from 'vitest';
import {
  buildVisualSpecFromSelection,
  compileSafeMathEvaluator,
  computeSymbolicDerivative,
  latexToMathJs,
} from '../../src/engine/math-ast';
import { VisualSpecSchema } from '../../src/types/visual-spec';
import type { SelectionBundle } from '../../src/types/selection';

describe('Zero-Eval Math AST Engine & D2L VisualSpec Synthesizer', () => {
  it('transpiles common D2L LaTeX expressions into valid MathJS syntax', () => {
    expect(latexToMathJs('3w^2 - 4w + 2')).toBe('3*w^2 - 4*w + 2');
    expect(latexToMathJs('\\frac{1}{1 + \\exp(-x)}')).toBe('(1)/(1 + exp(-x))');
    expect(latexToMathJs('\\frac{1}{\\sqrt{2\\pi\\sigma^2}}')).toContain('sqrt');
  });

  it('evaluates AST expressions safely without eval() and computes exact symbolic derivatives', () => {
    const fn = compileSafeMathEvaluator('3*w^2 - 4*w + 2');
    expect(fn({ w: 1 })).toBeCloseTo(1, 6);
    expect(fn({ w: 2 / 3 })).toBeCloseTo(2 / 3, 5);

    const derivExpr = computeSymbolicDerivative('3*w^2 - 4*w + 2', 'w');
    const dfn = compileSafeMathEvaluator(derivExpr);
    expect(dfn({ w: 1 })).toBeCloseTo(2, 6);
    expect(dfn({ w: 2 / 3 })).toBeCloseTo(0, 6);
  });

  it('synthesizes a complete Zod-valid VisualSpec for D2L Calculus single formula', () => {
    const bundle: SelectionBundle = {
      id: 'sel-1',
      mode: 'single',
      pageUrl: 'https://d2l.ai/chapter_preliminaries/calculus.html',
      pageTitle: '1.4 Calculus',
      sectionTitle: '1.4.1 Derivatives',
      formulas: [
        {
          id: 'eq-1',
          rawLatex: '\\[L(w) = 3w^2 - 4w + 2\\]',
          cleanLatex: 'L(w) = 3w^2 - 4w + 2',
          lhs: 'L(w)',
          computableRhs: '3w^2 - 4w + 2',
          tag: '1.4.1',
          isDisplay: true,
        },
      ],
      proseContext: 'Summing squared errors gives L(w).',
      codeSnippets: ['def loss(w): return 3 * w ** 2 - 4 * w + 2'],
      createdAt: Date.now(),
    };

    const spec = buildVisualSpecFromSelection(bundle);
    expect(VisualSpecSchema.safeParse(spec).success).toBe(true);
    expect(spec.plot?.kind).toBe('2d');
    expect(spec.plot?.xVar).toBe('w');
    expect(spec.plot?.series.length).toBeGreaterThanOrEqual(2); // L(w) + derivative L'(w)
    expect(spec.diagram.compGraph).toBeDefined();
  });

  it('synthesizes a 3D surface VisualSpec for 2-variable loss functions', () => {
    const bundle: SelectionBundle = {
      id: 'sel-3d',
      mode: 'single',
      pageUrl: 'https://d2l.ai/chapter_preliminaries/calculus.html',
      pageTitle: '1.4.2 Gradients',
      sectionTitle: '1.4.2 Partial Derivatives and Gradients',
      formulas: [
        {
          id: 'eq-grad',
          rawLatex: '\\[f(x_1, x_2) = x_1^2 + 2x_2^2\\]',
          cleanLatex: 'f(x_1, x_2) = x_1^2 + 2x_2^2',
          lhs: 'f(x_1, x_2)',
          computableRhs: 'x_1^2 + 2x_2^2',
          isDisplay: true,
        },
      ],
      proseContext: 'Multivariate quadratic bowl.',
      codeSnippets: [],
      createdAt: Date.now(),
    };

    const spec = buildVisualSpecFromSelection(bundle);
    expect(VisualSpecSchema.safeParse(spec).success).toBe(true);
    expect(spec.plot?.kind).toBe('surface-3d');
    expect(spec.plot?.xVar).toBe('x_1');
    expect(spec.plot?.yVar).toBe('x_2');
  });

  it('synthesizes an interactive Tensor Broadcasting VisualSpec for ndarray.html topic', () => {
    const bundle: SelectionBundle = {
      id: 'sel-topic-bc',
      mode: 'topic',
      pageUrl: 'https://d2l.ai/chapter_preliminaries/ndarray.html',
      pageTitle: '1.1 Data Manipulation',
      sectionTitle: '1.1.3.2 Broadcasting',
      formulas: [],
      proseContext: 'Matrix a of shape (3, 1) and b of shape (1, 2) broadcast to (3, 2).',
      codeSnippets: [
        'a = torch.arange(3).reshape((3, 1))\nb = torch.arange(2).reshape((1, 2))\na + b',
      ],
      detectedTensorOp: {
        kind: 'broadcast',
        shapeA: [3, 1],
        shapeB: [1, 2],
        operator: '+',
        rawCode: 'a + b',
      },
      createdAt: Date.now(),
    };

    const spec = buildVisualSpecFromSelection(bundle);
    expect(VisualSpecSchema.safeParse(spec).success).toBe(true);
    expect(spec.diagram.primaryDiagram).toBe('tensor');
    expect(spec.diagram.tensor?.operation).toBe('broadcast');
    expect(spec.diagram.tensor?.shapeA).toEqual([3, 1]);
    expect(spec.diagram.tensor?.shapeB).toEqual([1, 2]);
  });
});
