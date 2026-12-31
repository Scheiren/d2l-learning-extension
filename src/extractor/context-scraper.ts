import type {
  DetectedTensorOp,
  ExtractedFormula,
  SelectionBundle,
} from '../types/selection';
import {
  isMeaningfulTopicFormula,
  normalizeD2LLatex,
  splitAlignedFormulas,
} from './latex-normalizer';
import { parsePythonTensorSnippet } from './python-tensor-parser';

let autoIdCounter = 0;

export function isNonVisualSectionTitle(title: string): boolean {
  const clean = title.replace(/^[\d.]+\s*/, '').trim().toLowerCase();
  return /^(summary|exercises|references|bibliography|discussions?|tóm tắt|bài tập)\b/.test(
    clean,
  );
}

function nextFormulaId(el: Element): string {
  const parentEq = el.closest('[id^="eq-"]');
  if (parentEq?.id) return parentEq.id;
  autoIdCounter += 1;
  return `d2l-math-${autoIdCounter}`;
}

export function stampPreMathJaxFormulas(doc: Document): number {
  let stamped = 0;
  const spans = doc.querySelectorAll<HTMLElement>('span.math.inline, span.math.display');
  spans.forEach((span) => {
    if (span.dataset.d2lTex) return;
    if (span.querySelector('mjx-container')) return;
    const raw = (span.textContent ?? '').trim();
    if (!raw) return;

    const id = nextFormulaId(span);
    span.dataset.d2lTex = raw;
    span.dataset.d2lEqId = id;
    span.dataset.d2lDisplay = String(span.classList.contains('display'));
    stamped += 1;
  });
  return stamped;
}

function getSectionInfo(startEl: Element, doc: Document): {
  sectionEl: HTMLElement | null;
  sectionId?: string;
  sectionNumber?: string;
  sectionTitle: string;
} {
  const sectionEl = startEl.closest<HTMLElement>('section.level3, section.level2, section.level1');
  if (sectionEl) {
    const heading = sectionEl.querySelector<HTMLElement>('h1, h2, h3, h4');
    const numberEl = heading?.querySelector<HTMLElement>('.header-section-number');
    const sectionNumber =
      sectionEl.dataset.number ?? numberEl?.textContent?.trim() ?? undefined;
    let rawHeadingText = sectionEl.id;
    if (heading) {
      const clone = heading.cloneNode(true) as HTMLElement;
      clone.querySelectorAll('.d2l-mk-topic-chip').forEach((n) => n.remove());
      rawHeadingText = clone.textContent ?? sectionEl.id;
    }
    const sectionTitle = rawHeadingText.replace(/\s+/g, ' ').trim();
    return {
      sectionEl,
      sectionId: sectionEl.id || undefined,
      sectionNumber,
      sectionTitle,
    };
  }
  const mainTitle = doc
    .querySelector<HTMLElement>('h1.title, title')
    ?.textContent?.replace(/\s+/g, ' ')
    .trim();
  return {
    sectionEl: doc.querySelector<HTMLElement>('main#quarto-document-content'),
    sectionTitle: mainTitle || 'Dive into Deep Learning',
  };
}

function collectActiveCodeCells(container: ParentNode): string[] {
  const snippets: string[] = [];
  const cells = Array.from(container.querySelectorAll<HTMLElement>('div.cell'));
  for (const cell of cells) {
    const inactivePane = cell.closest('.tab-pane:not(.active)');
    if (inactivePane) continue;
    const codeEl = cell.querySelector('pre.sourceCode code');
    const text = codeEl?.textContent?.trim();
    if (text) snippets.push(text);
  }
  return snippets;
}

function detectFirstTensorOp(snippets: string[]): DetectedTensorOp | undefined {
  if (snippets.length === 0) return undefined;
  const combined = parsePythonTensorSnippet(snippets.join('\n'));
  if (combined) return combined;
  for (const snippet of snippets) {
    const op = parsePythonTensorSnippet(snippet);
    if (op) return op;
  }
  return undefined;
}

export function extractFormulasFromElement(el: HTMLElement): ExtractedFormula[] {
  const raw = el.dataset.d2lTex ?? el.textContent ?? '';
  const baseId = el.dataset.d2lEqId ?? nextFormulaId(el);
  const isDisplay =
    el.dataset.d2lDisplay === 'true' ||
    el.classList.contains('display') ||
    el.getAttribute('display') === 'true';

  const rows = splitAlignedFormulas(raw);
  if (rows.length <= 1) {
    return [normalizeD2LLatex(raw, baseId, isDisplay)];
  }
  return rows.map((row, idx) =>
    normalizeD2LLatex(row, `${baseId}-part-${idx + 1}`, isDisplay),
  );
}

export function scrapeSingleFormulaBundle(
  formulaEl: HTMLElement,
  doc: Document = document,
): SelectionBundle {
  const info = getSectionInfo(formulaEl, doc);
  const scope = info.sectionEl ?? doc.body;
  const formulas = extractFormulasFromElement(formulaEl);

  const para = formulaEl.closest('p, li, figcaption');
  const prevPara = para?.previousElementSibling?.tagName === 'P'
    ? para.previousElementSibling.textContent ?? ''
    : '';
  const proseContext = [prevPara, para?.textContent ?? '']
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join(' ')
    .slice(0, 900);

  const codeSnippets = collectActiveCodeCells(scope).slice(0, 3);

  return {
    id: `sel-single-${Date.now()}`,
    mode: 'single',
    pageUrl: doc.location?.href ?? 'https://d2l.ai/',
    pageTitle: doc.title || info.sectionTitle,
    sectionId: info.sectionId,
    sectionNumber: info.sectionNumber,
    sectionTitle: info.sectionTitle,
    formulas,
    proseContext,
    codeSnippets,
    detectedTensorOp: detectFirstTensorOp(codeSnippets),
    createdAt: Date.now(),
  };
}

export function scrapeFormulaGroupBundle(
  formulaEls: HTMLElement[],
  doc: Document = document,
): SelectionBundle {
  const primary = formulaEls[0];
  const info = primary
    ? getSectionInfo(primary, doc)
    : {
        sectionEl: doc.body,
        sectionId: undefined,
        sectionNumber: undefined,
        sectionTitle: doc.title || 'D2L Formula Group',
      };

  const formulas: ExtractedFormula[] = [];
  const proseSet = new Set<string>();

  formulaEls.forEach((el) => {
    formulas.push(...extractFormulasFromElement(el));
    const p = el.closest('p, li')?.textContent?.replace(/\s+/g, ' ').trim();
    if (p) proseSet.add(p);
  });

  const scope = info.sectionEl ?? doc.body;
  const codeSnippets = collectActiveCodeCells(scope).slice(0, 3);

  return {
    id: `sel-group-${Date.now()}`,
    mode: 'group',
    pageUrl: doc.location?.href ?? 'https://d2l.ai/',
    pageTitle: doc.title || info.sectionTitle,
    sectionId: info.sectionId,
    sectionNumber: info.sectionNumber,
    sectionTitle: info.sectionTitle,
    formulas,
    proseContext: Array.from(proseSet).join(' ').slice(0, 1200),
    codeSnippets,
    detectedTensorOp: detectFirstTensorOp(codeSnippets),
    createdAt: Date.now(),
  };
}

export function scrapeTopicSectionBundle(
  sectionEl: HTMLElement,
  doc: Document = document,
): SelectionBundle {
  const info = getSectionInfo(sectionEl, doc);
  const mathNodes = Array.from(
    sectionEl.querySelectorAll<HTMLElement>('[data-d2l-tex]'),
  ).filter((n) =>
    isMeaningfulTopicFormula(
      n.dataset.d2lTex ?? '',
      n.dataset.d2lDisplay === 'true',
    ),
  );

  // Prefer display equations first; include meaningful inline equations only when display equations are scarce
  const displayNodes = mathNodes.filter((n) => n.dataset.d2lDisplay === 'true');
  const chosenNodes =
    displayNodes.length >= 1
      ? displayNodes.slice(0, 5)
      : mathNodes.slice(0, 4);

  const formulas = chosenNodes.flatMap((n) => extractFormulasFromElement(n));
  const paragraphs = Array.from(sectionEl.querySelectorAll<HTMLElement>(':scope > p, p'))
    .slice(0, 4)
    .map((p) => p.textContent?.replace(/\s+/g, ' ').trim() ?? '')
    .filter(Boolean);

  const codeSnippets = collectActiveCodeCells(sectionEl).slice(0, 4);

  return {
    id: `sel-topic-${Date.now()}`,
    mode: 'topic',
    pageUrl: doc.location?.href ?? 'https://d2l.ai/',
    pageTitle: doc.title || info.sectionTitle,
    sectionId: info.sectionId,
    sectionNumber: info.sectionNumber,
    sectionTitle: info.sectionTitle,
    formulas,
    proseContext: paragraphs.join(' ').slice(0, 1400),
    codeSnippets,
    detectedTensorOp: detectFirstTensorOp(codeSnippets),
    createdAt: Date.now(),
  };
}
