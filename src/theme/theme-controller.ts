import type { ExtensionSettings, FrameworkTab } from '../types/settings';

const FRAMEWORK_LABELS: Record<Exclude<FrameworkTab, 'auto'>, string> = {
  pytorch: 'pytorch',
  tensorflow: 'tensorflow',
  jax: 'jax',
  mxnet: 'mxnet',
};

export function applyThemeAttributes(
  doc: Document,
  settings: Pick<ExtensionSettings, 'theme' | 'svgSmartDark' | 'focusMode'>,
): void {
  const root = doc.documentElement;
  root.dataset.d2lTheme = settings.theme;
  root.dataset.d2lSvgDark = String(settings.svgSmartDark);
  root.dataset.d2lFocus = String(settings.focusMode);
}

export function lockFrameworkTabs(doc: Document, framework: FrameworkTab): number {
  if (framework === 'auto') return 0;
  const targetName = FRAMEWORK_LABELS[framework];
  let switched = 0;

  const tabsets = doc.querySelectorAll<HTMLElement>('.panel-tabset');
  tabsets.forEach((tabset) => {
    const links = Array.from(tabset.querySelectorAll<HTMLAnchorElement>('.nav-tabs .nav-link'));
    const match = links.find(
      (a) => (a.textContent ?? '').trim().toLowerCase() === targetName,
    );
    if (!match) return;

    const targetSelector = match.getAttribute('data-bs-target');
    links.forEach((a) => {
      const active = a === match;
      a.classList.toggle('active', active);
      a.setAttribute('aria-selected', String(active));
    });

    if (targetSelector) {
      const panes = tabset.querySelectorAll<HTMLElement>('.tab-content > .tab-pane');
      panes.forEach((pane) => {
        const isTarget = `#${pane.id}` === targetSelector;
        pane.classList.toggle('active', isTarget);
        pane.classList.toggle('show', isTarget);
      });
    }
    switched += 1;
  });

  return switched;
}

export function attachFigureLightToggles(doc: Document): number {
  let attached = 0;
  const targets = doc.querySelectorAll<HTMLElement>(
    '.quarto-figure figure, .cell-output-display p',
  );
  targets.forEach((container) => {
    if (container.querySelector('.d2l-mk-svg-toggle')) return;
    const img = container.querySelector<HTMLImageElement>(
      'img[src*=".svg"], img[src^="data:image/svg+xml"], .cell-output-display img',
    );
    if (!img) return;

    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'd2l-mk-svg-toggle';
    btn.textContent = '☀/☾ Plot';
    btn.title = 'Toggle original light figure / Monokai dark filter';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const nextRaw = img.dataset.d2lSvgRaw !== 'true';
      img.dataset.d2lSvgRaw = String(nextRaw);
    });
    container.appendChild(btn);
    attached += 1;
  });
  return attached;
}
