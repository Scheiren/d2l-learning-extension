import { describe, expect, it } from 'vitest';
import {
  normalizeD2LLatex,
  splitAlignedFormulas,
} from '../../src/extractor/latex-normalizer';

describe('D2L LaTeX Normalizer', () => {
  it('strips MathJax delimiters, extracts \\tag, and selects cleanest computable RHS', () => {
    const raw =
      '\\[L(w) = (w-1)^2 + (w-1)^2 + (w-0)^2 = 3w^2 - 4w + 2. \\tag{1.4.1}\\]';
    const parsed = normalizeD2LLatex(raw, 'eq-1', true);
    expect(parsed.tag).toBe('1.4.1');
    expect(parsed.lhs).toBe('L(w)');
    expect(parsed.computableRhs).toBe('3w^2 - 4w + 2');
    expect(parsed.isDisplay).toBe(true);
  });

  it('cleans bold tensor macros \\mathbf and \\boldsymbol while preserving symbols', () => {
    const parsed = normalizeD2LLatex('\\(\\mathbf{y} = \\mathbf{X}\\boldsymbol{w} + b\\)', 'eq-2', false);
    expect(parsed.lhs).toBe('y');
    expect(parsed.computableRhs).toBe('X w + b');
  });

  it('splits aligned multi-equation blocks into individual equations', () => {
    const raw = `\\[
      \\begin{aligned}
      f(x) &= x^2 - 2x, \\\\
      g(x) &= 2x - 2
      \\end{aligned}
    \\]`;
    const list = splitAlignedFormulas(raw);
    expect(list.length).toBe(2);
    expect(list[0]).toContain('f(x) = x^2 - 2x');
    expect(list[1]).toContain('g(x) = 2x - 2');
  });
});
