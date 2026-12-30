import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  applyThemeAttributes,
  attachFigureLightToggles,
  lockFrameworkTabs,
} from '../../src/theme/theme-controller';

describe('Monokai Theme Boot & D2L Quarto Ergonomics', () => {
  it('applies zero-FOUC theme attributes to documentElement', () => {
    document.body.innerHTML = '<div></div>';
    applyThemeAttributes(document, {
      theme: 'monokai-classic',
      svgSmartDark: true,
      focusMode: false,
    });
    expect(document.documentElement.dataset.d2lTheme).toBe('monokai-classic');
    expect(document.documentElement.dataset.d2lSvgDark).toBe('true');
    expect(document.documentElement.dataset.d2lFocus).toBe('false');
  });

  it('locks Quarto framework tabsets to the preferred framework (e.g. JAX)', () => {
    const html = fs.readFileSync(
      path.resolve('tests/e2e/fixtures/d2l-ndarray-sample.html'),
      'utf8',
    );
    document.documentElement.innerHTML = html;

    const count = lockFrameworkTabs(document, 'jax');
    expect(count).toBe(1);
    const jaxTab = document.querySelector('#tabset-1-2-tab');
    const jaxPane = document.querySelector('#tabset-1-2');
    const ptPane = document.querySelector('#tabset-1-1');
    expect(jaxTab?.classList.contains('active')).toBe(true);
    expect(jaxPane?.classList.contains('active')).toBe(true);
    expect(ptPane?.classList.contains('active')).toBe(false);
  });

  it('attaches per-figure SVG light/dark toggle button on Matplotlib SVG figures', () => {
    const html = fs.readFileSync(
      path.resolve('tests/e2e/fixtures/d2l-calculus-sample.html'),
      'utf8',
    );
    document.documentElement.innerHTML = html;

    const attached = attachFigureLightToggles(document);
    expect(attached).toBe(1);

    const btn = document.querySelector<HTMLButtonElement>('.d2l-mk-svg-toggle');
    const img = document.querySelector<HTMLImageElement>('.quarto-figure img');
    expect(btn).not.toBeNull();
    btn?.click();
    expect(img?.dataset.d2lSvgRaw).toBe('true');
    btn?.click();
    expect(img?.dataset.d2lSvgRaw).toBe('false');
  });
});
