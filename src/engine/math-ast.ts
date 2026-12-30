import { derivative, parse, type MathNode } from 'mathjs';
import type { SelectionBundle } from '../types/selection';
import type {
  ComparisonRow,
  ParameterSpec,
  PlotSeriesSpec,
  SymbolRow,
  VisualSpec,
} from '../types/visual-spec';
import { matchD2LTopicPreset } from './preset-catalog';

const SERIES_PALETTE = [
  '#a6e22e', // Monokai Green
  '#66d9ef', // Monokai Cyan
  '#fd971f', // Monokai Orange
  '#ae81ff', // Monokai Purple
  '#e6db74', // Monokai Yellow
];

const BUILTIN_CONSTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

const BUILTIN_FUNCS: Record<string, (...args: number[]) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  exp: Math.exp,
  log: Math.log,
  ln: Math.log,
  log10: Math.log10,
  log2: Math.log2,
  sqrt: Math.sqrt,
  abs: Math.abs,
  sign: Math.sign,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  max: Math.max,
  min: Math.min,
  pow: Math.pow,
  sigmoid: (z: number) => 1 / (1 + Math.exp(-z)),
  relu: (z: number) => Math.max(0, z),
  softplus: (z: number) => Math.log1p(Math.exp(z)),
  gelu: (z: number) =>
    0.5 * z * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (z + 0.044715 * z ** 3))),
};

const RESERVED_IDENTIFIERS = new Set([
  ...Object.keys(BUILTIN_CONSTS),
  ...Object.keys(BUILTIN_FUNCS),
]);

const GREEK_MAP: Record<string, string> = {
  alpha: 'alpha',
  beta: 'beta',
  gamma: 'gamma',
  delta: 'delta',
  epsilon: 'eps',
  varepsilon: 'eps',
  eta: 'eta',
  theta: 'theta',
  lambda: 'lambda',
  mu: 'mu',
  nu: 'nu',
  pi: 'pi',
  rho: 'rho',
  sigma: 'sigma',
  tau: 'tau',
  phi: 'phi',
  omega: 'omega',
};

function extractBraced(src: string, startBraceIdx: number): { content: string; endIdx: number } | null {
  if (src[startBraceIdx] !== '{') return null;
  let depth = 0;
  for (let i = startBraceIdx; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) {
        return { content: src.slice(startBraceIdx + 1, i), endIdx: i };
      }
    }
  }
  return null;
}

function replaceLatexFractionsAndRoots(input: string): string {
  let s = input;
  let guard = 0;
  while (s.includes('\\frac') && guard < 25) {
    guard++;
    const idx = s.indexOf('\\frac');
    let cursor = idx + 5;
    while (s[cursor] === ' ') cursor++;
    const num = extractBraced(s, cursor);
    if (!num) break;
    cursor = num.endIdx + 1;
    while (s[cursor] === ' ') cursor++;
    const den = extractBraced(s, cursor);
    if (!den) break;
    s = `${s.slice(0, idx)}(${num.content})/(${den.content})${s.slice(den.endIdx + 1)}`;
  }

  guard = 0;
  while (s.includes('\\sqrt') && guard < 20) {
    guard++;
    const idx = s.indexOf('\\sqrt');
    let cursor = idx + 5;
    while (s[cursor] === ' ') cursor++;
    if (s[cursor] === '[') {
      const closeBracket = s.indexOf(']', cursor);
      if (closeBracket === -1) break;
      const rootN = s.slice(cursor + 1, closeBracket);
      const rad = extractBraced(s, closeBracket + 1);
      if (!rad) break;
      s = `${s.slice(0, idx)}((${rad.content})^(1/(${rootN})))${s.slice(rad.endIdx + 1)}`;
    } else {
      const rad = extractBraced(s, cursor);
      if (!rad) break;
      s = `${s.slice(0, idx)}sqrt(${rad.content})${s.slice(rad.endIdx + 1)}`;
    }
  }
  return s;
}

export function latexToMathJs(texInput: string): string {
  let s = texInput.trim();
  if (!s) return '0';

  // Strip outer delimiters & tags if still present
  s = s
    .replace(/^\\\[|\\\]$/g, '')
    .replace(/^\\\(|\\\)$/g, '')
    .replace(/\\tag\{[^}]*\}/g, '')
    .replace(/\\left\s*/g, '')
    .replace(/\\right\s*/g, '')
    .replace(/\\(mathbf|boldsymbol|bm|mathrm|mathit|mathcal)\{([^{}]+)\}/g, ' $2 ')
    .replace(/\\text\{(ReLU|relu)\}/g, 'relu')
    .replace(/\\text\{(sigmoid|Sigmoid)\}/g, 'sigmoid')
    .replace(/\\text\{(GELU|gelu)\}/g, 'gelu')
    .replace(/\\text\{([^{}]+)\}/g, '$1');

  // Replace |x| with abs(x)
  s = s.replace(/\|([^|]+)\|/g, 'abs($1)');

  s = replaceLatexFractionsAndRoots(s);

  // Standard LaTeX math functions
  s = s.replace(
    /\\(sin|cos|tan|sinh|cosh|tanh|exp|log|ln|max|min)\b/g,
    (_, fn: string) => (fn === 'ln' ? 'log' : fn),
  );

  // Replace \cdot, \times
  s = s.replace(/\\(cdot|times)\b/g, ' * ');

  // Subscripts: x_{1} -> x_1, w_0 -> w_0
  s = s.replace(/([A-Za-z])_\{([A-Za-z0-9]+)\}/g, '$1_$2');

  // Powers with braces: x^{2n} -> x^(2n)
  let guard = 0;
  while (s.includes('^{') && guard < 25) {
    guard++;
    const idx = s.indexOf('^{');
    const exp = extractBraced(s, idx + 1);
    if (!exp) break;
    const inner = /^[A-Za-z0-9_]+$/.test(exp.content.trim())
      ? exp.content.trim()
      : `(${exp.content})`;
    s = `${s.slice(0, idx)}^${inner}${s.slice(exp.endIdx + 1)}`;
  }

  // Greek letters: \sigma(x) when used as function vs \sigma variable
  s = s.replace(/\\sigma\s*\(/g, 'sigmoid(');
  for (const [texName, asciiName] of Object.entries(GREEK_MAP)) {
    s = s.replace(new RegExp(`\\\\${texName}\\b`, 'g'), ` ${asciiName} `);
  }

  // Strip remaining stray backslashes or braces
  s = s.replace(/\\[,;!]|\\quad|\\qquad/g, ' ');
  s = s.replace(/[{}]/g, (ch) => (ch === '{' ? '(' : ')'));

  // Handle unparenthesized function calls like exp -x or sin x -> sin(x)
  s = s.replace(
    /\b(sin|cos|tan|sinh|cosh|tanh|exp|log|sqrt)\s+([A-Za-z0-9_]+)\b/g,
    '$1($2)',
  );

  // Normalize whitespace
  s = s.replace(/\s+/g, ' ').trim();

  // Implicit multiplication rules:
  // 1) Number followed by identifier or '(' : 3w -> 3*w, 2(w-1) -> 2*(w-1), 2 pi -> 2*pi
  s = s.replace(/(\d)\s*([A-Za-z_(])/g, '$1*$2');
  // 2) ')' followed by identifier, number, or '(' : (w-1)(w+1) -> (w-1)*(w+1), (a)x -> (a)*x
  s = s.replace(/\)\s*([A-Za-z0-9_(])/g, ')*$1');
  // 3) Identifier followed by '(' when identifier is NOT a known function: w(w-1) -> w*(w-1)
  s = s.replace(/\b([A-Za-z][A-Za-z0-9_]*)\s*\(/g, (full, ident: string) => {
    if (BUILTIN_FUNCS[ident]) return `${ident}(`;
    return `${ident}*(`;
  });
  // 4) Two space-separated identifiers where neither is an operator: "pi r" -> "pi*r", "X w" -> "X*w"
  let prev = '';
  while (prev !== s) {
    prev = s;
    s = s.replace(
      /\b([A-Za-z][A-Za-z0-9_]*)\s+([A-Za-z][A-Za-z0-9_]*)\b/g,
      (_, left: string, right: string) => `${left}*${right}`,
    );
  }

  return s.replace(/\s*\*\s*/g, '*').replace(/\s+/g, ' ').trim();
}

export function evalAstNode(node: MathNode, scope: Record<string, number>): number {
  switch (node.type) {
    case 'ConstantNode': {
      const val = Number((node as unknown as { value: unknown }).value);
      return Number.isFinite(val) ? val : NaN;
    }
    case 'SymbolNode': {
      const name = (node as unknown as { name: string }).name;
      if (name in scope) return scope[name];
      if (name in BUILTIN_CONSTS) return BUILTIN_CONSTS[name];
      return 1;
    }
    case 'ParenthesisNode': {
      const content = (node as unknown as { content: MathNode }).content;
      return evalAstNode(content, scope);
    }
    case 'OperatorNode': {
      const opNode = node as unknown as {
        op: string;
        fn: string;
        args: MathNode[];
      };
      const args = opNode.args.map((a) => evalAstNode(a, scope));
      if (args.length === 1) {
        if (opNode.op === '-') return -args[0];
        if (opNode.op === '+') return +args[0];
      }
      const [a, b] = args;
      switch (opNode.op) {
        case '+':
          return a + b;
        case '-':
          return a - b;
        case '*':
          return a * b;
        case '/':
          return b === 0 ? NaN : a / b;
        case '^':
          return Math.pow(a, b);
        default:
          return NaN;
      }
    }
    case 'FunctionNode': {
      const fnNode = node as unknown as {
        fn: { name?: string };
        name?: string;
        args: MathNode[];
      };
      const fnName = fnNode.fn?.name ?? fnNode.name ?? '';
      const vals = fnNode.args.map((a) => evalAstNode(a, scope));
      const impl = BUILTIN_FUNCS[fnName];
      if (impl) return impl(...vals);
      // Unknown function name treated as multiplication f * (arg) if 1 arg and in scope
      if (fnName in scope && vals.length === 1) return scope[fnName] * vals[0];
      return vals[0] ?? NaN;
    }
    default:
      return NaN;
  }
}

export function tryParseMathAst(expr: string): MathNode | null {
  try {
    return parse(expr);
  } catch {
    return null;
  }
}

export function compileSafeMathEvaluator(
  expr: string,
): (scope: Record<string, number>) => number {
  const ast = tryParseMathAst(expr);
  if (!ast) {
    return () => NaN;
  }
  return (scope: Record<string, number>) => evalAstNode(ast, scope);
}

export function computeSymbolicDerivative(expr: string, variable: string): string {
  try {
    return derivative(expr, variable).toString();
  } catch {
    return '';
  }
}

export function extractFreeVariables(expr: string): string[] {
  const ast = tryParseMathAst(expr);
  if (!ast) return [];
  const vars = new Set<string>();
  ast.traverse((node, _path, parent) => {
    if (node.type === 'SymbolNode') {
      const name = (node as unknown as { name: string }).name;
      if (RESERVED_IDENTIFIERS.has(name)) return;
      if (
        parent &&
        parent.type === 'FunctionNode' &&
        (parent as unknown as { fn: MathNode }).fn === node
      ) {
        return;
      }
      vars.add(name);
    }
  });
  return Array.from(vars);
}

const PREFERRED_AXIS_ORDER = ['x', 'w', 'z', 't', 'x_1', 'w_1', 'p', 'n', 'k', 'r', 'i'];

function chooseVariables(
  allVars: string[],
  lhsHint?: string,
): { xVar: string; yVar?: string; paramVars: string[] } {
  if (allVars.length === 0) {
    return { xVar: 'x', paramVars: [] };
  }

  // Check if LHS explicitly lists arguments, e.g. f(x_1, x_2) or L(w)
  const lhsArgsMatch = lhsHint?.match(/\(([^)]+)\)/);
  if (lhsArgsMatch) {
    const lhsVars = lhsArgsMatch[1]
      .split(',')
      .map((v) => latexToMathJs(v).trim())
      .filter((v) => allVars.includes(v));
    if (lhsVars.length >= 2) {
      const rest = allVars.filter((v) => v !== lhsVars[0] && v !== lhsVars[1]);
      return { xVar: lhsVars[0], yVar: lhsVars[1], paramVars: rest };
    }
    if (lhsVars.length === 1) {
      const rest = allVars.filter((v) => v !== lhsVars[0]);
      return { xVar: lhsVars[0], paramVars: rest };
    }
  }

  // Check indexed pair (x_1, x_2) or (w_1, w_2)
  if (allVars.includes('x_1') && allVars.includes('x_2')) {
    return {
      xVar: 'x_1',
      yVar: 'x_2',
      paramVars: allVars.filter((v) => v !== 'x_1' && v !== 'x_2'),
    };
  }
  if (allVars.includes('w_1') && allVars.includes('w_2')) {
    return {
      xVar: 'w_1',
      yVar: 'w_2',
      paramVars: allVars.filter((v) => v !== 'w_1' && v !== 'w_2'),
    };
  }

  const sorted = [...allVars].sort((a, b) => {
    const ia = PREFERRED_AXIS_ORDER.indexOf(a);
    const ib = PREFERRED_AXIS_ORDER.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });

  return {
    xVar: sorted[0],
    paramVars: sorted.slice(1),
  };
}

function findApproximateCriticalPoints(
  expr: string,
  xVar: string,
  domain: [number, number],
  defaultScope: Record<string, number>,
): Array<{ x: number; y: number; label: string }> {
  const dExpr = computeSymbolicDerivative(expr, xVar);
  if (!dExpr) return [];
  const f = compileSafeMathEvaluator(expr);
  const df = compileSafeMathEvaluator(dExpr);
  const pts: Array<{ x: number; y: number; label: string }> = [];

  const steps = 160;
  const [minX, maxX] = domain;
  const dx = (maxX - minX) / steps;
  let prevX = minX;
  let prevD = df({ ...defaultScope, [xVar]: prevX });

  for (let i = 1; i <= steps; i++) {
    const curX = minX + i * dx;
    const curD = df({ ...defaultScope, [xVar]: curX });
    if (Number.isFinite(prevD) && Number.isFinite(curD)) {
      if (Math.abs(curD) < 1e-7 || prevD * curD < 0) {
        // Bisection refinement
        let lo = prevX;
        let hi = curX;
        for (let k = 0; k < 20; k++) {
          const mid = 0.5 * (lo + hi);
          const dMid = df({ ...defaultScope, [xVar]: mid });
          if (!Number.isFinite(dMid)) break;
          if (prevD * dMid <= 0) hi = mid;
          else {
            lo = mid;
            prevD = dMid;
          }
        }
        const rootX = Number((0.5 * (lo + hi)).toFixed(4));
        const rootY = f({ ...defaultScope, [xVar]: rootX });
        if (
          Number.isFinite(rootY) &&
          !pts.some((p) => Math.abs(p.x - rootX) < 0.05)
        ) {
          pts.push({
            x: rootX,
            y: Number(rootY.toFixed(4)),
            label: `${xVar}* ≈ ${rootX}`,
          });
        }
      }
    }
    prevX = curX;
    prevD = curD;
  }

  return pts.slice(0, 4);
}

function defaultParamMeta(name: string): ParameterSpec {
  if (name === 'sigma') {
    return { name, labelLatex: '\\sigma', defaultValue: 1, min: 0.2, max: 4, step: 0.1 };
  }
  if (name === 'eta' || name === 'lr') {
    return { name, labelLatex: '\\eta', defaultValue: 0.1, min: 0.01, max: 1, step: 0.01 };
  }
  if (name === 'lambda') {
    return { name, labelLatex: '\\lambda', defaultValue: 0.5, min: 0, max: 5, step: 0.1 };
  }
  return {
    name,
    labelLatex: GREEK_MAP[name] ? `\\${name}` : name,
    defaultValue: 1,
    min: -5,
    max: 5,
    step: 0.1,
  };
}

function buildSymbolDictionary(
  xVar: string,
  yVar: string | undefined,
  params: ParameterSpec[],
): SymbolRow[] {
  const rows: SymbolRow[] = [
    {
      symbolLatex: xVar,
      meaningVi: 'Biến độc lập chính trên trục hoành (đầu vào / trọng số mô hình)',
      meaningEn: 'Primary independent variable along horizontal axis',
      shapeOrDomain: 'ℝ (Scalar / Tensor element)',
      codeEquiv: `${xVar} = torch.linspace(-4, 4, 200, requires_grad=True)`,
    },
  ];
  if (yVar) {
    rows.push({
      symbolLatex: yVar,
      meaningVi: 'Biến độc lập thứ hai tạo bề mặt hàm 2 chiều / contour',
      meaningEn: 'Second independent axis forming 3D surface / 2D contour',
      shapeOrDomain: 'ℝ',
      codeEquiv: `${yVar} = torch.linspace(-4, 4, 200)`,
    });
  }
  for (const p of params) {
    if (p.name.endsWith('_0')) continue;
    rows.push({
      symbolLatex: p.labelLatex,
      meaningVi: `Tham số điều khiển động (mặc định = ${p.defaultValue})`,
      meaningEn: `Interactive hyperparameter / coefficient (default = ${p.defaultValue})`,
      shapeOrDomain: `[${p.min}, ${p.max}]`,
      codeEquiv: `${p.name} = ${p.defaultValue}`,
    });
  }
  return rows;
}

export function buildVisualSpecFromSelection(bundle: SelectionBundle): VisualSpec {
  // Check rich D2L topic/tensor preset first if topic mode or tensor op detected without explicit plottable equations
  const preset = matchD2LTopicPreset(bundle);
  if (preset && (bundle.mode === 'topic' || bundle.formulas.length === 0)) {
    return preset;
  }

  const usable = bundle.formulas
    .map((f) => {
      const expr = latexToMathJs(f.computableRhs);
      const ast = tryParseMathAst(expr);
      return { formula: f, expr, ast };
    })
    .filter((item) => item.ast !== null);

  if (usable.length === 0) {
    if (preset) return preset;
    // Fallback structured conceptual spec when expression uses abstract set/summation notation
    const rawTex = bundle.formulas[0]?.cleanLatex ?? bundle.sectionTitle;
    return {
      titleVi: `Phân tích Công thức & Chủ đề: ${bundle.sectionTitle}`,
      titleEn: `Formula & Concept Breakdown: ${bundle.sectionTitle}`,
      summaryVi:
        'Biểu thức chứa ký hiệu tổng quát/ma trận. Dưới đây là mô hình tham chiếu, bảng giải nghĩa ký hiệu và sơ đồ luồng tính toán (bạn có thể bấm "Phân tích sâu AI" để sinh mô phỏng chuyên biệt từ Gemini/Ollama).',
      summaryEn:
        'This expression uses general matrix/summation notation. Explore its structural breakdown below or click "Deep AI Synthesis" for a tailored Gemini/Ollama simulation.',
      sourceBadge: 'local-engine',
      parameters: [
        { name: 'w', labelLatex: 'w', defaultValue: 1, min: -3, max: 3, step: 0.1 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [-3, 3],
        series: [
          {
            id: 'ref-curve',
            label: 'Reference Linear/Quadratic Response',
            latex: 'w \\cdot x^2',
            mathExpr: 'w * x^2',
            color: '#a6e22e',
          },
        ],
      },
      table: {
        evalPoints: [-2, -1, -0.5, 0, 0.5, 1, 2],
        symbols: [
          {
            symbolLatex: rawTex.slice(0, 48),
            meaningVi: `Biểu thức trích xuất từ mục "${bundle.sectionTitle}"`,
            meaningEn: `Extracted expression from "${bundle.sectionTitle}"`,
            shapeOrDomain: 'Tensor / Matrix Expression',
            codeEquiv: bundle.codeSnippets[0]?.split('\n')[0] ?? 'torch.Tensor',
          },
        ],
      },
      diagram: {
        primaryDiagram: bundle.detectedTensorOp ? 'tensor' : 'mermaid',
        tensor: bundle.detectedTensorOp
          ? {
              operation:
                bundle.detectedTensorOp.kind === 'concat'
                  ? 'create'
                  : bundle.detectedTensorOp.kind,
              shapeA: bundle.detectedTensorOp.shapeA,
              shapeB: bundle.detectedTensorOp.shapeB,
              targetShape: bundle.detectedTensorOp.targetShape,
              operator: bundle.detectedTensorOp.operator,
              sliceSpec: bundle.detectedTensorOp.sliceSpec,
              captionVi: 'Mô phỏng trực quan Tensor trích từ code cell trong mục',
              captionEn: 'Interactive Tensor grid extracted from section code cell',
            }
          : undefined,
        mermaid: {
          code: `flowchart LR
  In["Inputs & Parameters"] --> Expr["${bundle.sectionTitle.replace(/"/g, "'")}"]
  Expr --> Out["Output Tensor / Loss"]`,
          captionVi: 'Sơ đồ luồng xử lý khái niệm',
          captionEn: 'Conceptual dataflow diagram',
        },
      },
    };
  }

  // Merge all free variables across selected equations
  const allVars = Array.from(
    new Set(usable.flatMap((u) => extractFreeVariables(u.expr))),
  );
  const { xVar, yVar, paramVars } = chooseVariables(allVars, usable[0].formula.lhs);

  const parameters: ParameterSpec[] = paramVars.slice(0, 5).map(defaultParamMeta);
  const is3D = Boolean(yVar && usable.length === 1);
  const probeVar = `${xVar}_0`;

  if (!is3D) {
    parameters.push({
      name: probeVar,
      labelLatex: `${xVar}_0`,
      defaultValue: 1,
      min: -4,
      max: 4,
      step: 0.05,
    });
  }

  const defaultScope: Record<string, number> = {};
  for (const p of parameters) defaultScope[p.name] = p.defaultValue;

  const series: PlotSeriesSpec[] = usable.map((u, idx) => ({
    id: `eq-series-${idx + 1}`,
    label: u.formula.lhs
      ? `${u.formula.lhs} = ${u.formula.computableRhs}`
      : u.formula.cleanLatex,
    latex: u.formula.cleanLatex,
    mathExpr: u.expr,
    color: SERIES_PALETTE[idx % SERIES_PALETTE.length],
  }));

  // When a single 1D formula is selected, automatically add its exact symbolic derivative f'(x)!
  if (!is3D && usable.length === 1) {
    const derivExpr = computeSymbolicDerivative(usable[0].expr, xVar);
    if (derivExpr && tryParseMathAst(derivExpr)) {
      series.push({
        id: 'eq-derivative',
        label: `d/d${xVar} [${usable[0].formula.lhs ?? 'f'}] = ${derivExpr}`,
        latex: `\\frac{d}{d${xVar}} = ${derivExpr}`,
        mathExpr: derivExpr,
        color: '#f92672', // Monokai Pink for gradient/derivative
        isDerivative: true,
        dashed: true,
      });
    }
  }

  const xDomain: [number, number] = [-3, 3];
  const criticalPoints = !is3D
    ? findApproximateCriticalPoints(usable[0].expr, xVar, xDomain, defaultScope)
    : undefined;

  const evalPoints = [-2, -1, -0.5, 0, 0.5, 1, 1.5, 2];
  if (criticalPoints && criticalPoints.length > 0) {
    for (const cp of criticalPoints) {
      if (!evalPoints.some((p) => Math.abs(p - cp.x) < 0.05)) {
        evalPoints.push(cp.x);
      }
    }
    evalPoints.sort((a, b) => a - b);
  }

  const comparisons: ComparisonRow[] | undefined =
    usable.length > 1
      ? usable.map((u, i) => {
          const dExpr = computeSymbolicDerivative(u.expr, xVar) || 'Numerical ∂';
          return {
            item: u.formula.lhs ?? `Eq (${u.formula.tag ?? i + 1})`,
            formulaLatex: u.formula.cleanLatex,
            rangeOrShape: `f(${xVar}) ∈ ℝ`,
            keyPropertyVi: `Đạo hàm theo ${xVar}: ${dExpr}`,
            keyPropertyEn: `Derivative w.r.t. ${xVar}: ${dExpr}`,
            dlUsageVi: `Thành phần #${i + 1} trong nhóm so sánh "${bundle.sectionTitle}"`,
            dlUsageEn: `Formula #${i + 1} in "${bundle.sectionTitle}" comparison group`,
          };
        })
      : undefined;

  return {
    titleVi:
      bundle.mode === 'group'
        ? `So sánh Nhóm ${usable.length} Công thức — ${bundle.sectionTitle}`
        : `Minh hoạ Công thức — ${usable[0].formula.lhs ?? bundle.sectionTitle}`,
    titleEn:
      bundle.mode === 'group'
        ? `Overlay Comparison (${usable.length} Equations) — ${bundle.sectionTitle}`
        : `Interactive Formula — ${usable[0].formula.lhs ?? bundle.sectionTitle}`,
    summaryVi:
      bundle.mode === 'group'
        ? `Đặt ${usable.length} công thức trên cùng hệ trục với bộ thanh trượt đồng bộ để quan sát trực tiếp tốc độ biến thiên, giao điểm và độ dốc.`
        : is3D
          ? `Bề mặt hàm 2 biến theo (${xVar}, ${yVar}) kèm bản đồ đường đồng mức (contour) giúp hình dung thung lũng hàm mất mát và hướng Gradient.`
          : `Đồ thị hàm gốc (xanh Monokai), đường đạo hàm giải tích (hồng) và tiếp tuyến động tại ${probeVar}. Kéo thanh trượt để kiểm chứng trực tiếp!`,
    summaryEn:
      bundle.mode === 'group'
        ? `Overlays ${usable.length} equations on shared coordinates with synchronized parameter sliders to compare curvature, intersections, and gradients.`
        : is3D
          ? `3D loss landscape and 2D contour map over (${xVar}, ${yVar}) illustrating multivariable curvature and steepest descent.`
          : `Plots the primal curve (Monokai Green), exact symbolic derivative (Pink), and live tangent line at ${probeVar}. Drag sliders to probe in real time!`,
    sourceBadge: 'local-engine',
    parameters,
    plot: {
      kind: is3D ? 'surface-3d' : '2d',
      xVar,
      xDomain,
      yVar: is3D ? yVar : undefined,
      yDomain: is3D ? [-3, 3] : undefined,
      series,
      probeVar: !is3D ? probeVar : undefined,
      criticalPoints,
    },
    table: {
      evalPoints,
      symbols: buildSymbolDictionary(xVar, is3D ? yVar : undefined, parameters),
      comparisons,
    },
    diagram: {
      primaryDiagram: bundle.detectedTensorOp ? 'tensor' : 'comp-graph',
      tensor: bundle.detectedTensorOp
        ? {
            operation:
              bundle.detectedTensorOp.kind === 'concat'
                ? 'create'
                : bundle.detectedTensorOp.kind,
            shapeA: bundle.detectedTensorOp.shapeA,
            shapeB: bundle.detectedTensorOp.shapeB,
            targetShape: bundle.detectedTensorOp.targetShape,
            operator: bundle.detectedTensorOp.operator,
            sliceSpec: bundle.detectedTensorOp.sliceSpec,
            captionVi: 'Lưới Tensor trích xuất từ đoạn code Python đi kèm trong mục',
            captionEn: 'Interactive Tensor grid extracted from accompanying Python cell',
          }
        : undefined,
      compGraph: {
        expression: usable[0].expr,
        primaryVar: xVar,
        captionVi: `Đồ thị tính toán (Computation Graph): Giá trị Forward (Cyan) & Đạo hàm ngược ∂/∂${xVar} (Pink) cập nhật theo thanh trượt`,
        captionEn: `Computation Graph: Forward values (Cyan) & Backward Chain Rule ∂/∂${xVar} gradients (Pink) live-updated by sliders`,
      },
      mermaid: {
        code: `flowchart LR
  Input["${xVar}${yVar ? `, ${yVar}` : ''}"] --> Eval["${usable[0].expr.replace(/"/g, "'")}"]
  Eval --> Grad["∂/∂${xVar} = ${(computeSymbolicDerivative(usable[0].expr, xVar) || 'grad').replace(/"/g, "'")}"]
  Grad --> Update["${xVar} ← ${xVar} - η · grad"]`,
        captionVi: 'Chu trình Lan truyền xuôi (Forward) → Đạo hàm (Backward) → Cập nhật tham số',
        captionEn: 'Forward Evaluation → Symbolic Gradient → Parameter Update Loop',
      },
    },
  };
}
