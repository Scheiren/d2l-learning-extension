import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  scrapeFormulaGroupBundle,
  scrapeSingleFormulaBundle,
  scrapeTopicSectionBundle,
  stampPreMathJaxFormulas,
} from '../../src/extractor/context-scraper';

describe('D2L Quarto DOM Context Scraper', () => {
  it('stamps pre-MathJax equations and builds single & group formula bundles', () => {
    const html = fs.readFileSync(
      path.resolve('tests/e2e/fixtures/d2l-calculus-sample.html'),
      'utf8',
    );
    document.documentElement.innerHTML = html;

    const count = stampPreMathJaxFormulas(document);
    expect(count).toBeGreaterThanOrEqual(4);

    const eq1 = document.querySelector<HTMLElement>('#eq-calculus-auto-1 [data-d2l-tex]')!;
    const eq2 = document.querySelector<HTMLElement>('#eq-calculus-deriv [data-d2l-tex]')!;
    expect(eq1).not.toBeNull();

    const single = scrapeSingleFormulaBundle(eq1, document);
    expect(single.mode).toBe('single');
    expect(single.formulas[0].computableRhs).toBe('3w^2 - 4w + 2');
    expect(single.sectionTitle).toContain('Derivatives');
    expect(single.codeSnippets[0]).toContain('def loss(w)');

    const group = scrapeFormulaGroupBundle([eq1, eq2], document);
    expect(group.mode).toBe('group');
    expect(group.formulas.map((f) => f.computableRhs)).toEqual([
      '3w^2 - 4w + 2',
      '6w - 4',
    ]);
  });

  it('scrapes a Topic Section bundle including detected Python Tensor Broadcasting', () => {
    const html = fs.readFileSync(
      path.resolve('tests/e2e/fixtures/d2l-ndarray-sample.html'),
      'utf8',
    );
    document.documentElement.innerHTML = html;
    stampPreMathJaxFormulas(document);

    const section = document.querySelector<HTMLElement>('#sec-broadcasting')!;
    const bundle = scrapeTopicSectionBundle(section, document);
    expect(bundle.mode).toBe('topic');
    expect(bundle.sectionTitle).toContain('Broadcasting');
    expect(bundle.detectedTensorOp?.kind).toBe('broadcast');
    expect(bundle.detectedTensorOp?.shapeA).toEqual([3, 1]);
    expect(bundle.detectedTensorOp?.shapeB).toEqual([1, 2]);
  });
});
