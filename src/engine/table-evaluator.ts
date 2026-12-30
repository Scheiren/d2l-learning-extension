import type { LanguageCode } from '../types/settings';
import type { VisualSpec } from '../types/visual-spec';
import { compileSafeMathEvaluator, computeSymbolicDerivative } from './math-ast';

export interface EvaluatedTableRow {
  x: number;
  isCustom: boolean;
  values: number[];
  derivative: number;
  sparkRatio: number;
}

export interface EvaluatedTableResult {
  xVar: string;
  seriesLabels: string[];
  rows: EvaluatedTableRow[];
  maxAbsPrimary: number;
}

export function evaluateLiveTable(
  spec: VisualSpec,
  paramValues: Record<string, number>,
  customPoints: number[] = [],
): EvaluatedTableResult {
  const xVar = spec.plot?.xVar ?? 'x';
  const nonDerivSeries =
    spec.plot?.series.filter((s) => !s.isDerivative) ??
    spec.plot?.series ??
    [];

  const evaluators = nonDerivSeries.map((s) => compileSafeMathEvaluator(s.mathExpr));
  const primaryExpr = nonDerivSeries[0]?.mathExpr ?? '0';
  const symbolicDeriv = computeSymbolicDerivative(primaryExpr, xVar);
  const derivEval = symbolicDeriv ? compileSafeMathEvaluator(symbolicDeriv) : null;

  const baseScope: Record<string, number> = {};
  for (const p of spec.parameters) {
    baseScope[p.name] = paramValues[p.name] ?? p.defaultValue;
  }

  const combined: Array<{ x: number; isCustom: boolean }> = [
    ...spec.table.evalPoints.map((x) => ({ x, isCustom: false })),
    ...customPoints
      .filter((x) => Number.isFinite(x))
      .map((x) => ({ x, isCustom: true })),
  ];

  // Deduplicate close values (preferring isCustom flag if user entered an existing point)
  const uniqueMap = new Map<string, { x: number; isCustom: boolean }>();
  for (const item of combined) {
    const key = item.x.toFixed(5);
    const prev = uniqueMap.get(key);
    if (!prev || item.isCustom) {
      uniqueMap.set(key, item);
    }
  }

  const sortedPoints = Array.from(uniqueMap.values()).sort((a, b) => a.x - b.x);
  let maxAbsPrimary = 1e-6;

  const rawRows = sortedPoints.map(({ x, isCustom }) => {
    const scope = { ...baseScope, [xVar]: x };
    const values = evaluators.map((fn) => fn(scope));
    const primaryVal = values[0] ?? NaN;
    if (Number.isFinite(primaryVal)) {
      maxAbsPrimary = Math.max(maxAbsPrimary, Math.abs(primaryVal));
    }

    let deriv = NaN;
    if (derivEval) {
      deriv = derivEval(scope);
    } else if (evaluators[0]) {
      const h = 1e-4;
      const fPlus = evaluators[0]({ ...baseScope, [xVar]: x + h });
      const fMinus = evaluators[0]({ ...baseScope, [xVar]: x - h });
      deriv = (fPlus - fMinus) / (2 * h);
    }

    return { x, isCustom, values, derivative: deriv, sparkRatio: 0 };
  });

  const rows: EvaluatedTableRow[] = rawRows.map((r) => ({
    ...r,
    sparkRatio: Number.isFinite(r.values[0])
      ? Math.min(1, Math.abs(r.values[0]) / maxAbsPrimary)
      : 0,
  }));

  return {
    xVar,
    seriesLabels: nonDerivSeries.map((s) => s.label),
    rows,
    maxAbsPrimary,
  };
}

function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return 'NaN';
  return Number(n.toFixed(4)).toString();
}

export function exportTableToMarkdown(
  spec: VisualSpec,
  table: EvaluatedTableResult,
  lang: LanguageCode,
): string {
  const title = lang === 'vi' ? spec.titleVi : spec.titleEn;
  const derivHeader = lang === 'vi' ? `Đạo hàm ∂/∂${table.xVar}` : `Derivative ∂/∂${table.xVar}`;
  const headers = [table.xVar, ...table.seriesLabels, derivHeader];
  const sep = headers.map(() => '---');

  const lines = [
    `### ${title}`,
    '',
    `| ${headers.join(' | ')} |`,
    `| ${sep.join(' | ')} |`,
    ...table.rows.map((r) => {
      const cols = [
        fmtNum(r.x),
        ...r.values.map(fmtNum),
        fmtNum(r.derivative),
      ];
      return `| ${cols.join(' | ')} |`;
    }),
  ];
  return lines.join('\n');
}
