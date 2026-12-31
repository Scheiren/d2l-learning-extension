import { describe, expect, it } from 'vitest';
import { buildVisualSpecFromSelection } from '../../src/engine/math-ast';
import { isNonVisualSectionTitle } from '../../src/extractor/context-scraper';
import { isMeaningfulTopicFormula } from '../../src/extractor/latex-normalizer';
import { VisualSpecSchema } from '../../src/types/visual-spec';
import type { SelectionBundle } from '../../src/types/selection';

function makeTopic(sectionTitle: string, rawLatex = '', code = ''): SelectionBundle {
  return {
    id: `cov-${sectionTitle}`,
    mode: rawLatex ? 'single' : 'topic',
    pageUrl: 'https://d2l.ai/',
    pageTitle: 'Dive into Deep Learning',
    sectionTitle,
    formulas: rawLatex
      ? [
          {
            id: 'f1',
            rawLatex,
            cleanLatex: rawLatex,
            computableRhs: rawLatex,
            isDisplay: true,
          },
        ]
      : [],
    proseContext: sectionTitle,
    codeSnippets: code ? [code] : [],
    createdAt: Date.now(),
  };
}

describe('v1.0.2 Zero-Fake-Plot Policy & 8-Chapter D2L Coverage', () => {
  it('excludes Summary / Exercises sections and filters trivial inline fragments', () => {
    expect(isNonVisualSectionTitle('1.1.5 Summary')).toBe(true);
    expect(isNonVisualSectionTitle('1.1.6 Exercises')).toBe(true);
    expect(isNonVisualSectionTitle('1.1.3.2 Broadcasting')).toBe(false);

    expect(isMeaningfulTopicFormula('\\(1\\)', false)).toBe(false);
    expect(isMeaningfulTopicFormula('\\(3 \\times 4\\)', false)).toBe(false);
    expect(isMeaningfulTopicFormula('\\(k > 1\\)', false)).toBe(false);
    expect(isMeaningfulTopicFormula('\\(\\frac{x - \\mu}{\\sigma}\\)', false)).toBe(true);
  });

  it('never generates fake plots (w*x^2 or scale*i+shift) for structural or symbolic sections', () => {
    const structuralTopics = [
      makeTopic('1.1.3.2 Broadcasting'),
      makeTopic('1.1.3.3 Concatenation'),
      makeTopic('1.1.4.1 Allocation and In-Place Updates'),
      makeTopic('1.2.2.1 Missing Values'),
      makeTopic('1.3.2.2 Reductions Along Axes'),
      makeTopic('1.3.3.3 Matrix-Matrix Products'),
      makeTopic('1.5.2.1 Detaching Values'),
      makeTopic('Custom Abstract Matrix Identity', '\\mathbf{O} = \\mathbf{X}\\mathbf{W} + \\mathbf{b} \\in \\mathbb{R}^{n\\times q}'),
    ];

    for (const bundle of structuralTopics) {
      const spec = buildVisualSpecFromSelection(bundle);
      expect(VisualSpecSchema.safeParse(spec).success).toBe(true);
      expect(spec.availableTabs).not.toContain('plot');
      expect(spec.plot).toBeUndefined();
    }
  });

  it('routes specialized D2L topics to their exact mathematical visual archetypes', () => {
    const cases: Array<[string, string, string]> = [
      ['1.1.1.2 Data Types', 'bar-interactive', 'probability-bayes'],
      ['1.2.3.1 Standardization', '2d', 'scalar-function'],
      ['1.3.4.2 The l1, lp, and Frobenius Norms', 'vector-2d', 'vector-geometry-norm'],
      ['1.3.5 Eigenvectors and Eigenvalues', 'vector-2d', 'vector-geometry-norm'],
      ['1.4.1.1 The Derivative as a Limit', 'secant-limit', 'limit-secant'],
      ['2.1.2.3 Minibatch Stochastic Gradient Descent', 'sgd-trajectory', 'optimization-sgd'],
      ['1.6.5.2 Example: Diagnostic Testing', 'bar-interactive', 'probability-bayes'],
      ['3.1.1.3 The Softmax', 'bar-interactive', 'probability-bayes'],
    ];

    for (const [title, expectedPlotKind, expectedArchetype] of cases) {
      const spec = buildVisualSpecFromSelection(makeTopic(title));
      expect(VisualSpecSchema.safeParse(spec).success).toBe(true);
      expect(spec.archetype).toBe(expectedArchetype);
      expect(spec.plot?.kind).toBe(expectedPlotKind);
      expect(spec.clarity?.intuitionVi).toBeTruthy();
      expect(spec.clarity?.interactiveTipEn).toBeTruthy();
    }
  });
});
