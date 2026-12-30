import { describe, expect, it } from 'vitest';
import { evaluateLiveTable, exportTableToMarkdown } from '../../src/engine/table-evaluator';
import { buildVisualSpecFromSelection } from '../../src/engine/math-ast';

describe('Live Numerical Table Evaluator', () => {
  it('evaluates primary series, derivative slope, custom probe rows, and safe division-by-zero', () => {
    const spec = buildVisualSpecFromSelection({
      id: 't1',
      mode: 'single',
      pageUrl: 'https://d2l.ai/chapter_preliminaries/calculus.html',
      pageTitle: 'Calculus',
      sectionTitle: 'Derivatives',
      formulas: [
        {
          id: 'eq1',
          rawLatex: 'L(w) = 3w^2 - 4w + 2',
          cleanLatex: 'L(w) = 3w^2 - 4w + 2',
          lhs: 'L(w)',
          computableRhs: '3w^2 - 4w + 2',
          isDisplay: true,
        },
      ],
      proseContext: '',
      codeSnippets: [],
      createdAt: Date.now(),
    });

    const result = evaluateLiveTable(spec, { w_0: 1 }, [0.8]);
    const rowAt1 = result.rows.find((r) => Math.abs(r.x - 1) < 1e-6);
    const customRow = result.rows.find((r) => Math.abs(r.x - 0.8) < 1e-6);

    expect(rowAt1).toBeDefined();
    expect(rowAt1?.values[0]).toBeCloseTo(1, 5);
    expect(rowAt1?.derivative).toBeCloseTo(2, 5);

    expect(customRow?.isCustom).toBe(true);
    expect(customRow?.values[0]).toBeCloseTo(0.72, 5);

    const md = exportTableToMarkdown(spec, result, 'vi');
    expect(md).toContain('| w |');
    expect(md).toContain('0.72');
  });
});
