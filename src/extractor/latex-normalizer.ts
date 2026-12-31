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

export function isMeaningfulTopicFormula(rawTex: string, isDisplay: boolean): boolean {
  if (isDisplay) return true;
  const clean = stripMathDelimiters(rawTex).replace(/\\tag\{[^}]*\}/g, '').trim();
  if (clean.length < 7) return false;
  // Exclude bare numbers, bare shape tuples like (3, 4) or 3 \times 4, or trivial inequalities like k > 1
  if (/^[+-]?\d+(\.\d+)?$/.test(clean)) return false;
  if (/^\(?[\d,\s\\times]+\)?$/.test(clean)) return false;
  if (/^[a-zA-Z0-9_]+\s*[<>≤≥]\s*\d+$/.test(clean)) return false;
  // Require a real formula operator / construct
  return /(=|\\approx|\\frac|\\sum|\\prod|\\sqrt|\\exp|\\log|\\lim|\\nabla|\\partial|\\hat|\\sigma|\\tanh|\^)/.test(
    clean,
  );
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
    .replace(/\\operatorname\*?\{([^{}]+)\}/g, ' $1 ')
    .replace(/\\(mathbf|boldsymbol|bm|mathrm|textrm|mathit|mathsf|mathcal|text)\{([^{}]+)\}/g, ' $2 ')
    .replace(/\\hat\{([^{}]+)\}/g, '$1_hat')
    .replace(/\\tilde\{([^{}]+)\}/g, '$1_tilde')
    .replace(/\\bar\{([^{}]+)\}/g, '$1_bar')
    .replace(/([A-Za-z])(?:\^\{\(([A-Za-z0-9]+)\)\}|\^\(([A-Za-z0-9]+)\))/g, '$1_$2$3')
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

  body = body.replace(/[.,;]\s*$/, '').trim();
  const cleanLatex = body;

  const unwrapped = cleanMacroStyles(body);

  const parts = splitTopLevelEquals(unwrapped);
  let lhs: string | undefined;
  let computableRhs = unwrapped;

  if (parts.length >= 2) {
    lhs = parts[0].trim();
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
