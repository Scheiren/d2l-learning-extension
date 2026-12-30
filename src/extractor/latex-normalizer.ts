import type { ExtractedFormula } from '../types/selection';

export function stripMathDelimiters(raw: string): string {
  let s = raw.trim();
  if (s.startsWith('\\[') && s.endsWith('\\]')) {
    s = s.slice(2, -2);
  } else if (s.startsWith('\\(') && s.endsWith('\\)')) {
    s = s.slice(2, -2);
  } else if (s.startsWith('$$') && s.endsWith('$$')) {
    s = s.slice(2, -2);
  } else if (s.startsWith('$') && s.endsWith('$')) {
    s = s.slice(1, -1);
  }
  return s.trim();
}

export function splitAlignedFormulas(raw: string): string[] {
  let body = stripMathDelimiters(raw);
  body = body.replace(/\\tag\{[^}]*\}/g, '').trim();

  const alignedMatch = body.match(/\\begin\{(aligned|align\*?|eqnarray\*?)\}([\s\S]*?)\\end\{\1\}/);
  const inner = alignedMatch ? alignedMatch[2] : body;

  if (!alignedMatch && !inner.includes('\\\\')) {
    return [inner.trim()];
  }

  return inner
    .split(/\\\\/)
    .map((row) =>
      row
        .replace(/&=/g, '=')
        .replace(/&/g, ' ')
        .replace(/[.,;]\s*$/, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter((row) => row.length > 0);
}

function cleanMacroStyles(tex: string): string {
  return tex
    .replace(/\\(mathbf|boldsymbol|bm|mathrm|mathit|mathsf|mathcal)\{([^{}]+)\}/g, ' $2 ')
    .replace(/\\left\s*/g, '')
    .replace(/\\right\s*/g, '')
    .replace(/\\(quad|qquad|,|;|!)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[.,;]\s*$/, '')
    .trim();
}

export function normalizeD2LLatex(
  rawLatex: string,
  id: string,
  isDisplay: boolean,
): ExtractedFormula {
  let body = stripMathDelimiters(rawLatex);

  let tag: string | undefined;
  const tagMatch = body.match(/\\tag\{([^}]+)\}/);
  if (tagMatch) {
    tag = tagMatch[1].trim();
    body = body.replace(/\\tag\{[^}]+\}/g, '').trim();
  }

  // Remove trailing punctuation right after formula before tag
  body = body.replace(/[.,;]\s*$/, '').trim();
  const cleanLatex = body;

  const unwrapped = cleanMacroStyles(body);

  // Split top-level '=' chains (e.g. L(w) = (w-1)^2 + ... = 3w^2 - 4w + 2)
  const parts = splitTopLevelEquals(unwrapped);
  let lhs: string | undefined;
  let computableRhs = unwrapped;

  if (parts.length >= 2) {
    lhs = parts[0].trim();
    // Pick the final equality segment (usually simplified closed-form in D2L) unless it's a single constant and an earlier RHS has variables
    const last = parts[parts.length - 1].trim();
    const prev = parts[parts.length - 2].trim();
    const lastIsBareNumber = /^[+-]?\d+(\.\d+)?$/.test(last);
    const prevHasVar = /[a-zA-Z]/.test(prev);
    computableRhs = lastIsBareNumber && prevHasVar && parts.length > 2 ? prev : last;
  }

  return {
    id,
    rawLatex,
    cleanLatex,
    lhs,
    computableRhs: computableRhs.replace(/[.,;]\s*$/, '').trim(),
    tag,
    isDisplay,
  };
}

function splitTopLevelEquals(expr: string): string[] {
  const result: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '{' || ch === '(' || ch === '[') depth++;
    else if (ch === '}' || ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    else if (
      ch === '=' &&
      depth === 0 &&
      expr[i - 1] !== '<' &&
      expr[i - 1] !== '>' &&
      expr[i - 1] !== '!' &&
      expr[i + 1] !== '='
    ) {
      result.push(expr.slice(start, i));
      start = i + 1;
    }
  }
  result.push(expr.slice(start));
  return result;
}
