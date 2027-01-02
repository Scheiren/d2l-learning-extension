import { normalizeD2LLatex } from '../extractor/latex-normalizer';

export interface ReferencePeekData {
  kind: 'equation' | 'figure' | 'section';
  label: string;
  title: string;
  latex?: string;
  summary?: string;
  imgSrc?: string;
  fullUrl: string;
  isCrossPage: boolean;
}

const fetchedDocCache = new Map<string, Document>();

function extractMathLatexFromElement(el: Element): string | undefined {
  const stamped = el.querySelector<HTMLElement>('[data-d2l-tex]');
  if (stamped?.dataset.d2lTex) {
    return normalizeD2LLatex(stamped.dataset.d2lTex, 'peek', true).cleanLatex;
  }
  const mathSpan = el.querySelector('.math.display, .math.inline');
  if (mathSpan?.textContent?.trim()) {
    return normalizeD2LLatex(mathSpan.textContent, 'peek', true).cleanLatex;
  }
  const raw = el.textContent?.trim() ?? '';
  if (raw.includes('\\[') || raw.includes('\\(')) {
    return normalizeD2LLatex(raw, 'peek', true).cleanLatex;
  }
  return undefined;
}

export function extractPeekFromDocument(
  doc: Document,
  targetId: string,
  label: string,
  fullUrl: string,
  isCrossPage: boolean,
): ReferencePeekData | null {
  const cleanId = targetId.replace(/^#/, '');
  if (!cleanId) return null;
  const target = doc.getElementById(cleanId);
  if (!target) return null;

  // 1. Equation target (#eq-...)
  if (cleanId.startsWith('eq-')) {
    const latex = extractMathLatexFromElement(target);
    const parentSec = target.closest('section');
    const secHeading =
      parentSec?.querySelector(':scope > h2, :scope > h3')?.textContent?.trim() ??
      label;
    const prevP = target.previousElementSibling?.tagName === 'P'
      ? target.previousElementSibling.textContent?.trim().slice(0, 180)
      : undefined;
    return {
      kind: 'equation',
      label,
      title: secHeading,
      latex,
      summary: prevP,
      fullUrl,
      isCrossPage,
    };
  }

  // 2. Figure target (#fig-...)
  if (cleanId.startsWith('fig-')) {
    const img = target.querySelector('img');
    const rawSrc = img?.getAttribute('src') ?? undefined;
    let imgSrc: string | undefined;
    if (rawSrc) {
      try {
        imgSrc = new URL(rawSrc, fullUrl).href;
      } catch {
        imgSrc = rawSrc;
      }
    }
    const caption =
      target.querySelector('figcaption')?.textContent?.trim().slice(0, 220) ?? '';
    return {
      kind: 'figure',
      label,
      title: label,
      imgSrc,
      summary: caption,
      fullUrl,
      isCrossPage,
    };
  }

  // 3. Section target (#sec-...)
  const heading =
    target.querySelector(':scope > h2, :scope > h3, :scope > h1')?.textContent?.trim() ??
    label;
  const firstPara = target.querySelector('p')?.textContent?.trim().slice(0, 240);
  const firstEq = extractMathLatexFromElement(target);
  return {
    kind: 'section',
    label,
    title: heading,
    summary: firstPara,
    latex: firstEq,
    fullUrl,
    isCrossPage,
  };
}

/**
 * Resolves a d2l.ai cross-reference link (#eq-, #fig-, #sec-) either locally
 * from the active DOM or by same-origin fetching & caching the target chapter HTML.
 */
export async function resolveReferencePeek(
  href: string,
  label: string,
  currentDoc: Document,
  currentUrl: string,
): Promise<ReferencePeekData | null> {
  if (!href || !href.includes('#')) return null;

  let resolvedUrl: URL;
  let curUrlObj: URL;
  try {
    resolvedUrl = new URL(href, currentUrl);
    curUrlObj = new URL(currentUrl);
  } catch {
    return null;
  }

  const targetId = resolvedUrl.hash.replace(/^#/, '');
  if (!/^(eq-|fig-|sec-)/.test(targetId)) return null;

  const isSamePage =
    resolvedUrl.origin === curUrlObj.origin &&
    resolvedUrl.pathname === curUrlObj.pathname;

  if (isSamePage) {
    return extractPeekFromDocument(
      currentDoc,
      targetId,
      label,
      resolvedUrl.href,
      false,
    );
  }

  // Same-origin cross-chapter fetch (d2l.ai -> d2l.ai, zero extra permissions)
  if (resolvedUrl.origin !== curUrlObj.origin) return null;

  const cacheKey = `${resolvedUrl.origin}${resolvedUrl.pathname}`;
  let targetDoc = fetchedDocCache.get(cacheKey);
  if (!targetDoc) {
    try {
      const resp = await fetch(cacheKey, { credentials: 'omit' });
      if (!resp.ok) return null;
      const html = await resp.text();
      targetDoc = new DOMParser().parseFromString(html, 'text/html');
      fetchedDocCache.set(cacheKey, targetDoc);
    } catch {
      return null;
    }
  }

  return extractPeekFromDocument(
    targetDoc,
    targetId,
    label,
    resolvedUrl.href,
    true,
  );
}
