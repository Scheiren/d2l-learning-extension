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
  leaky_relu: (z: number, a = 0.1) => (z >= 0 ? z : a * z),
  elu: (z: number, a = 1) => (z >= 0 ? z : a * (Math.exp(z) - 1)),
  swish: (z: number) => z / (1 + Math.exp(-z)),
  silu: (z: number) => z / (1 + Math.exp(-z)),
  softplus: (z: number) => Math.log1p(Math.exp(z)),
  gelu: (z: number) =>
    0.5 * z * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (z + 0.044715 * z ** 3))),
  step: (z: number) => (z >= 0 ? 1 : 0),
  clamp: (z: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, z)),
  huber: (r: number, d = 1) =>
    Math.abs(r) <= d ? 0.5 * r * r : d * (Math.abs(r) - 0.5 * d),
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

  // Reject inherently non-scalar symbolic constructs up front so they route honestly to Symbolic Anatomy instead of broken math
  if (/\\begin\{(bmatrix|pmatrix|vmatrix|matrix|cases)\}|\\sum|\\prod|\\int|\\lim|\\nabla|\\partial|\\cup|\\cap|\\in\b|\\mid\b|\\to\b|\\rightarrow|\\Longrightarrow/.test(s)) {
    return '';
  }

  s = s
    .replace(/^\\\[|\\\]$/g, '')
    .replace(/^\\\(|\\\)$/g, '')
    .replace(/\\tag\{[^}]*\}/g, '')
    .replace(/\\(left|right|big|Big|bigg|Bigg|bigl|bigr|Bigl|Bigr|displaystyle|textstyle|scriptstyle)\b/g, ' ')
    .replace(/\\operatorname\*?\{([^{}]+)\}/g, ' $1 ')
    .replace(/\\(mathbf|boldsymbol|bm|mathrm|textrm|mathit|mathcal|vec|overline|underline)\{([^{}]+)\}/g, ' $2 ')
    .replace(/\\hat\{([^{}]+)\}/g, '$1_hat')
    .replace(/\\tilde\{([^{}]+)\}/g, '$1_tilde')
    .replace(/\\bar\{([^{}]+)\}/g, '$1_bar')
    .replace(/([A-Za-z])(?:\^\{\(([A-Za-z0-9]+)\)\}|\^\(([A-Za-z0-9]+)\))/g, '$1_$2$3')
    .replace(/\\text\{(ReLU|relu)\}/g, 'relu')
    .replace(/\\text\{(LeakyReLU|leaky_relu)\}/g, 'leaky_relu')
    .replace(/\\text\{(sigmoid|Sigmoid)\}/g, 'sigmoid')
    .replace(/\\text\{(GELU|gelu)\}/g, 'gelu')
    .replace(/\\text\{(ELU|elu)\}/g, 'elu')
    .replace(/\\text\{(Swish|swish|SiLU|silu)\}/g, 'swish')
    .replace(/\\text\{(tanh|exp|log|sin|cos|max|min)\}/g, '$1')
    .replace(/\\text\{([^{}]+)\}/g, '$1')
    .replace(/\\log_2\b/g, 'log2')
    .replace(/\\log_\{10\}\b/g, 'log10')
    .replace(/\\ell\b/g, 'l')
    .replace(/\\(odot|otimes|circ)\b/g, ' * ')
    .replace(/\\oplus\b/g, ' + ')
    .replace(/\\[,;:!\s]/g, ' ');

  // Replace |x| with abs(x)
  s = s.replace(/\|([^|]+)\|/g, 'abs($1)');

  s = replaceLatexFractionsAndRoots(s);

  // Standard LaTeX math functions
  s = s.replace(
    /\\(sin|cos|tan|sinh|cosh|tanh|exp|log|ln|max|min)\b/g,
    (_, fn: string) => (fn === 'ln' ? 'log' : fn),
  );

  s = s.replace(/\\(cdot|times)\b/g, ' * ');
  s = s.replace(/([A-Za-z])_\{([A-Za-z0-9]+)\}/g, '$1_$2');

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

  s = s.replace(/\\sigma\s*\(/g, 'sigmoid(');
  for (const [texName, asciiName] of Object.entries(GREEK_MAP)) {
    s = s.replace(new RegExp(`\\\\${texName}\\b`, 'g'), ` ${asciiName} `);
  }

  // If unknown LaTeX commands remain, refuse to fabricate a bogus math expression
  if (/\\[A-Za-z]+/.test(s)) {
    return '';
  }

  s = s.replace(/\\[,;!]|\\quad|\\qquad/g, ' ');
  s = s.replace(/[{}]/g, (ch) => (ch === '{' ? '(' : ')'));

  s = s.replace(
    /\b(sin|cos|tan|sinh|cosh|tanh|exp|log|sqrt)\s+([A-Za-z0-9_]+)\b/g,
    '$1($2)',
  );

  s = s.replace(/\s+/g, ' ').trim();
  s = s.replace(/(\d)\s*([A-Za-z_(])/g, '$1*$2');
  s = s.replace(/\)\s*([A-Za-z0-9_(])/g, ')*$1');
  s = s.replace(/\b([A-Za-z][A-Za-z0-9_]*)\s*\(/g, (full, ident: string) => {
    if (BUILTIN_FUNCS[ident]) return `${ident}(`;
    return `${ident}*(`;
  });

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

export interface ConcreteProjectionResult {
  expr: string;
  noteVi: string;
  noteEn: string;
}

/**
 * Safely projects common Deep Learning symbolic equations (transpose dot products,
 * L2/L1 norms, empirical sums, expectations, piecewise cases) into a transparent
 * 1D concrete slice when direct scalar evaluation fails. Always skips pure set
 * declarations (\in \mathbb{R}) or raw matrix blocks to preserve Zero-Fake-Plot.
 */
export function projectSymbolicLatexToConcreteMathJs(
  rawTex: string,
): ConcreteProjectionResult | null {
  const src = rawTex.trim();
  if (!src) return null;

  // Never project pure set/type declarations or raw matrix literals
  if (/\\in\b|\\begin\{(bmatrix|pmatrix|vmatrix|matrix)\}|\\cup|\\cap|\\mid\b|\\rightarrow|\\Longrightarrow/.test(src)) {
    return null;
  }

  // Case 1: 2-branch piecewise \begin{cases} e1 & x > c \\ e2 & otherwise \end{cases}
  const casesMatch = src.match(/\\begin\{cases\}([\s\S]*?)\\end\{cases\}/);
  if (casesMatch) {
    const rows = casesMatch[1]
      .split(/\\\\/)
      .map((r) => r.trim())
      .filter(Boolean);
    if (rows.length === 2) {
      const [r1Expr, r1Cond = ''] = rows[0].split('&').map((s) => s.trim());
      const [r2Expr] = rows[1].split('&').map((s) => s.trim());
      const e1 = latexToMathJs(r1Expr);
      const e2 = latexToMathJs(r2Expr);
      if (e1 && e2 && tryParseMathAst(e1) && tryParseMathAst(e2)) {
        const cmpMatch = r1Cond.match(/([a-zA-Z]|\\\|[^|]+\\\|)\s*(>|\\ge|\\geq|<|\\le|\\leq)\s*([+-]?\d*\.?\d+|[a-zA-Z\\]+)/);
        const vName = cmpMatch && /^[a-zA-Z]$/.test(cmpMatch[1]) ? cmpMatch[1] : 'x';
        const op = cmpMatch?.[2] ?? '>';
        const thr = cmpMatch ? latexToMathJs(cmpMatch[3]) || '0' : '0';
        const isGreater = op === '>' || op === '\\ge' || op === '\\geq';
        const condArg = isGreater ? `(${vName}) - (${thr})` : `(${thr}) - (${vName})`;
        const combined = `step(${condArg}) * (${e1}) + (1 - step(${condArg})) * (${e2})`;
        if (tryParseMathAst(combined)) {
          return {
            expr: combined,
            noteVi: 'Tự động biên dịch công thức phân nhánh (piecewise cases) thành hàm từng khúc sống.',
            noteEn: 'Automatically compiled piecewise cases into an interactive step-branched curve.',
          };
        }
      }
    }
    return null;
  }

  let s = src;
  const notesVi: string[] = [];
  const notesEn: string[] = [];

  // Strip expectation wrapper \mathbb{E}[...] -> inner
  if (/\\mathbb\{E\}/.test(s)) {
    s = s.replace(/\\mathbb\{E\}(?:_\{[^}]*\})?\s*(?:\\left)?[\[(]([\s\S]*?)(?:\\right)?[\])]/g, '($1)');
    notesVi.push('lấy giá trị kỳ vọng đại diện E[·]');
    notesEn.push('evaluating representative expected term E[·]');
  }

  // Convert transpose dot-product w^\top x -> w * x
  if (/\^(\\top|T|\{\\top\}|\{T\})/.test(s)) {
    s = s.replace(/\^(\\top|T|\{\\top\}|\{T\})/g, ' * ');
    notesVi.push('chiếu tích vô hướng về lát cắt 1D (wᵀx → w·x)');
    notesEn.push('1D scalar slice of inner product (wᵀx → w·x)');
  }

  // Convert norms \|w\|_2^2 -> (w)^2, \|w\|_1 -> abs(w), \|w\|_2 -> abs(w)
  if (/\\\|/.test(s)) {
    s = s
      .replace(/\\\|([^|]+)\\\|_\{?2\}?\^\{?2\}?/g, '(($1)^2)')
      .replace(/\\\|([^|]+)\\\|\^\{?2\}?_\{?2\}?/g, '(($1)^2)')
      .replace(/\\\|([^|]+)\\\|\^\{?2\}?/g, '(($1)^2)')
      .replace(/\\\|([^|]+)\\\|_\{?[12F]\}?/g, 'abs($1)')
      .replace(/\\\|([^|]+)\\\|/g, 'abs($1)');
    notesVi.push('chiếu chuẩn vector ‖·‖ về đại lượng vô hướng 1D');
    notesEn.push('projecting vector norm ‖·‖ to 1D scalar magnitude');
  }

  // Convert finite average/sum \frac{1}{n}\sum_{i=1}^n inner -> representative sample term
  if (/\\sum/.test(s)) {
    s = s
      .replace(/\\frac\{1\}\{[nNmM]\}\s*\\sum(?:_\{[^}]*\}|_[a-zA-Z0-9])?(?:\^\{[^}]*\}|\^[a-zA-Z0-9])?/g, '')
      .replace(/\\sum(?:_\{[^}]*\}|_[a-zA-Z0-9])?(?:\^\{[^}]*\}|\^[a-zA-Z0-9])?/g, '')
      .replace(/([A-Za-z])_\{?[ijk]\}?/g, '$1')
      .replace(/([A-Za-z])\^\{\([ijk]\)\}/g, '$1');
    notesVi.push('minh hoạ trực tiếp 1 hạng tử đại diện trong tổng Σ');
    notesEn.push('plotting one representative sample term of summation Σ');
  }

  if (notesVi.length === 0) return null;

  const expr = latexToMathJs(s);
  if (!expr || !tryParseMathAst(expr) || extractFreeVariables(expr).length === 0) {
    return null;
  }

  return {
    expr,
    noteVi: `Chiếu toán học tự động (${notesVi.join('; ')}) — không cần gọi AI.`,
    noteEn: `Automatic 1D mathematical projection (${notesEn.join('; ')}) — instant offline.`,
  };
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
      if (fnName in scope && vals.length === 1) return scope[fnName] * vals[0];
      return vals[0] ?? NaN;
    }
    default:
      return NaN;
  }
}

export function tryParseMathAst(expr: string): MathNode | null {
  if (!expr || !expr.trim()) return null;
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

const PREFERRED_AXIS_ORDER = ['x', 'w', 'z', 'p', 't', 'x_1', 'w_1', 'n', 'k', 'r', 'i'];

function chooseVariables(
  allVars: string[],
  lhsHint?: string,
): { xVar: string; yVar?: string; paramVars: string[] } {
  if (allVars.length === 0) {
    return { xVar: 'x', paramVars: [] };
  }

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
  if (name === 'n') {
    return { name, labelLatex: 'n', defaultValue: 50, min: 5, max: 500, step: 5 };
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
      meaningVi: 'Biến độc lập thứ hai tạo bề mặt hàm 2 chiều',
      meaningEn: 'Second independent axis forming 3D surface',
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

function extractSymbolicAnatomyRows(bundle: SelectionBundle): SymbolRow[] {
  const raw = bundle.formulas.map((f) => f.cleanLatex).join(' ; ');
  const rows: SymbolRow[] = [];

  if (bundle.formulas.length > 0) {
    bundle.formulas.slice(0, 4).forEach((f, idx) => {
      rows.push({
        symbolLatex: f.cleanLatex.slice(0, 64),
        meaningVi: `Biểu thức #${idx + 1} trích trực tiếp từ mục "${bundle.sectionTitle}"`,
        meaningEn: `Expression #${idx + 1} extracted directly from "${bundle.sectionTitle}"`,
        shapeOrDomain: f.lhs ? `Vế trái: ${f.lhs}` : 'Biểu thức đại số / ma trận',
        codeEquiv: bundle.codeSnippets[idx]?.split('\n')[0] ?? 'torch.Tensor',
      });
    });
  }

  // Detect common D2L mathematical operators in raw LaTeX to give immediate educational clarity
  const tokenChecks: Array<[RegExp, string, string, string, string, string]> = [
    [/\\sum/, '\\sum_{i=1}^n', 'Phép cộng dồn qua toàn bộ n phần tử / mẫu dữ liệu', 'Summation across all n elements / samples', 'Scalar / Reduced axis', 'x.sum()'],
    [/\\mathbb\{E\}/, '\\mathbb{E}[\\cdot]', 'Kỳ vọng toán học (giá trị trung bình theo phân phối xác suất)', 'Expected value (probability-weighted average)', 'ℝ', 'x.mean()'],
    [/\\nabla/, '\\nabla_{\\mathbf{x}}', 'Vector Gradient gom toàn bộ đạo hàm riêng theo từng tọa độ', 'Gradient vector collecting all partial derivatives', 'Cùng shape với x', 'x.grad'],
    [/\\top|\^T/, '(\\cdot)^\\top', 'Phép chuyển vị ma trận / vector (đổi hàng ↔ cột)', 'Matrix / vector transpose (swaps rows and cols)', '(m, n) → (n, m)', 'X.T'],
    [/\\operatorname\*?\{arg/, '\\operatorname{argmin/max}', 'Tìm tham số đầu vào làm hàm đạt cực tiểu/cực đại', 'Returns input argument achieving extremum', 'Chỉ số hoặc Vector w*', 'torch.argmax(x)'],
  ];

  for (const [re, sym, vi, en, dom, code] of tokenChecks) {
    if (re.test(raw)) {
      rows.push({ symbolLatex: sym, meaningVi: vi, meaningEn: en, shapeOrDomain: dom, codeEquiv: code });
    }
  }

  if (rows.length === 0) {
    rows.push({
      symbolLatex: bundle.sectionTitle.slice(0, 32),
      meaningVi: `Khái niệm cấu trúc từ mục "${bundle.sectionTitle}"`,
      meaningEn: `Structural concept from "${bundle.sectionTitle}"`,
      shapeOrDomain: 'Conceptual / Code Block',
      codeEquiv: bundle.codeSnippets[0]?.split('\n')[0] ?? 'd2l.ai',
    });
  }

  return rows;
}

export function buildVisualSpecFromSelection(bundle: SelectionBundle): VisualSpec {
  // 1. Check domain-specific D2L presets FIRST for Topic mode or specialized symbolic formulas (Bayes, Norms, Limits, Softmax, Tensor ops)
  const preset = matchD2LTopicPreset(bundle);
  if (
    preset &&
    (bundle.mode === 'topic' ||
      bundle.formulas.length === 0 ||
      preset.archetype === 'limit-secant' ||
      preset.archetype === 'vector-geometry-norm' ||
      preset.archetype === 'probability-bayes')
  ) {
    // Allow explicit plottable 1D/2D scalar equations (e.g. L(w) = 3w^2 - 4w + 2 or Var(p_hat) = p(1-p)/n) in single/group mode to plot directly
    if (bundle.mode === 'topic' || bundle.formulas.length === 0) {
      return preset;
    }
    const firstExpr = latexToMathJs(bundle.formulas[0].computableRhs);
    if (!firstExpr || !tryParseMathAst(firstExpr)) {
      return preset;
    }
  }

  // 2. Parse plottable scalar / multivariable algebraic equations directly with Zero-Eval AST
  //    or via transparent 1D symbolic projection (dot-product, norms, finite sums, piecewise cases)
  let projectionNoteVi: string | undefined;
  let projectionNoteEn: string | undefined;

  const usable = bundle.formulas
    .map((f) => {
      let expr = latexToMathJs(f.computableRhs);
      let ast = expr ? tryParseMathAst(expr) : null;
      if (!ast || extractFreeVariables(expr).length === 0) {
        const proj = projectSymbolicLatexToConcreteMathJs(f.computableRhs);
        if (proj) {
          expr = proj.expr;
          ast = tryParseMathAst(expr);
          projectionNoteVi = projectionNoteVi ?? proj.noteVi;
          projectionNoteEn = projectionNoteEn ?? proj.noteEn;
        }
      }
      return { formula: f, expr, ast };
    })
    .filter((item) => item.ast !== null && extractFreeVariables(item.expr).length > 0);

  if (usable.length === 0) {
    if (preset) return preset;

    // 3. ZERO-FAKE-PLOT POLICY: Honest Symbolic Anatomy Mode (NO bogus w * x^2 plot!)
    const safeTitle = bundle.sectionTitle.replace(/"/g, "'");
    const hasTensor = Boolean(bundle.detectedTensorOp);
    return {
      archetype: 'symbolic-identity',
      availableTabs: ['table', 'diagram'], // Plot tab deliberately omitted — no fake chart!
      primaryTab: hasTensor ? 'diagram' : 'table',
      titleVi: `Giải phẫu Biểu thức: ${bundle.sectionTitle}`,
      titleEn: `Symbolic Breakdown: ${bundle.sectionTitle}`,
      summaryVi:
        'Biểu thức hoặc đề mục này mang tính định nghĩa tổng quát / ký hiệu ma trận nên không có đồ thị hàm số 1 biến cố định. Xem bảng giải phẫu từng ký hiệu bên dưới hoặc bấm "Phân tích sâu AI" để sinh mô phỏng riêng.',
      summaryEn:
        'This formula/topic is a general symbolic or matrix identity without a single fixed scalar curve. Inspect the term-by-term anatomy below or click "Deep AI Synthesis" for a tailored simulation.',
      clarity: {
        intuitionVi:
          'Thay vì ép vẽ một đồ thị không liên quan, Studio bóc tách rõ vai trò từng ký hiệu toán học và liên kết với code PyTorch tương ứng.',
        intuitionEn:
          'Instead of fabricating an unrelated curve, the Studio breaks down each mathematical operator and its PyTorch counterpart.',
        interactiveTipVi:
          'Xem bảng "Từ điển & Giải phẫu" hoặc bấm nút thủ công "Phân tích sâu AI" (Gemini Free / Local Ollama) khi bạn muốn sinh ví dụ số cụ thể.',
        interactiveTipEn:
          'Inspect "Symbols & Anatomy" below or click the manual "Deep AI Synthesis" button for a custom numeric example.',
      },
      sourceBadge: 'local-engine',
      parameters: [],
      table: {
        evalPoints: [],
        symbols: extractSymbolicAnatomyRows(bundle),
      },
      diagram: {
        primaryDiagram: hasTensor ? 'tensor' : 'mermaid',
        tensor: bundle.detectedTensorOp
          ? {
              operation: bundle.detectedTensorOp.kind,
              shapeA: bundle.detectedTensorOp.shapeA,
              shapeB: bundle.detectedTensorOp.shapeB,
              targetShape: bundle.detectedTensorOp.targetShape,
              operator: bundle.detectedTensorOp.operator,
              sliceSpec: bundle.detectedTensorOp.sliceSpec,
              axis: bundle.detectedTensorOp.axis,
              keepdims: bundle.detectedTensorOp.keepdims,
              reduceFn: bundle.detectedTensorOp.reduceFn,
              captionVi: 'Lưới Tensor trích trực tiếp từ đoạn code Python trong mục',
              captionEn: 'Tensor grid extracted directly from section Python code',
            }
          : undefined,
        mermaid: {
          code: `flowchart LR
  In["Đầu vào / Biến ký hiệu"] --> Op["${safeTitle.slice(0, 40)}"]
  Op --> Out["Kết quả / Tensor đầu ra"]`,
          captionVi: 'Sơ đồ luồng biến đổi khái niệm của biểu thức',
          captionEn: 'Conceptual transformation flow of the expression',
        },
      },
    };
  }

  // 4. Genuine 1D / Multi-Curve / 3D Surface Function Synthesis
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
      defaultValue: xVar === 'p' ? 0.5 : 1,
      min: xVar === 'p' ? 0.05 : -4,
      max: xVar === 'p' ? 0.95 : 4,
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

  if (!is3D && usable.length === 1) {
    const derivExpr = computeSymbolicDerivative(usable[0].expr, xVar);
    if (derivExpr && tryParseMathAst(derivExpr)) {
      series.push({
        id: 'eq-derivative',
        label: `d/d${xVar} [${usable[0].formula.lhs ?? 'f'}] = ${derivExpr}`,
        latex: `\\frac{d}{d${xVar}} = ${derivExpr}`,
        mathExpr: derivExpr,
        color: '#f92672',
        isDerivative: true,
        dashed: true,
      });
    }
  }

  const xDomain: [number, number] = xVar === 'p' ? [0.01, 0.99] : [-3, 3];
  const criticalPoints = !is3D
    ? findApproximateCriticalPoints(usable[0].expr, xVar, xDomain, defaultScope)
    : undefined;

  const evalPoints =
    xVar === 'p'
      ? [0.1, 0.25, 0.5, 0.75, 0.9]
      : [-2, -1, -0.5, 0, 0.5, 1, 1.5, 2];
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
            dlUsageVi: `Thành phần #${i + 1} trong nhóm "${bundle.sectionTitle}"`,
            dlUsageEn: `Formula #${i + 1} in "${bundle.sectionTitle}" group`,
          };
        })
      : undefined;

  const primaryLabel = usable[0].formula.lhs ?? `f(${xVar})`;

  return {
    archetype: 'scalar-function',
    availableTabs: ['plot', 'table', 'diagram'],
    primaryTab: 'plot',
    titleVi:
      bundle.mode === 'group'
        ? `So sánh Nhóm ${usable.length} Công thức — ${bundle.sectionTitle}`
        : `Minh hoạ Công thức — ${primaryLabel}`,
    titleEn:
      bundle.mode === 'group'
        ? `Overlay Comparison (${usable.length} Equations) — ${bundle.sectionTitle}`
        : `Interactive Formula — ${primaryLabel}`,
    summaryVi:
      bundle.mode === 'group'
        ? `Vẽ chồng ${usable.length} công thức trên cùng hệ toạ độ với thanh trượt đồng bộ để đối chiếu độ cong, giao điểm và tốc độ tăng giảm.`
        : is3D
          ? `Bề mặt 3D theo hai biến (${xVar}, ${yVar}) giúp hình dung độ cong thung lũng hàm mất mát và hướng giảm nhanh nhất.`
          : `Vẽ trực tiếp công thức gốc (xanh Monokai), đường đạo hàm giải tích (hồng nét đứt) và tiếp tuyến động tại ${probeVar}.`,
    summaryEn:
      bundle.mode === 'group'
        ? `Overlays ${usable.length} equations on shared axes with synchronized sliders to compare curvature, intersections, and slopes.`
        : is3D
          ? `Interactive 3D surface over (${xVar}, ${yVar}) revealing multivariable curvature and steepest descent valleys.`
          : `Plots the exact formula (Monokai Green), symbolic derivative (dashed Pink), and live tangent line at ${probeVar}.`,
    clarity: {
      intuitionVi: is3D
        ? `Kéo chuột xoay bề mặt 3D để quan sát độ dốc theo cả hai trục ${xVar} và ${yVar}.`
        : criticalPoints && criticalPoints.length > 0
          ? `Điểm vàng ${criticalPoints[0].label} là điểm dừng (đạo hàm bằng 0); bên trái/phải đổi dấu độ dốc cho biết hướng cập nhật tham số.`
          : `Đường hồng nét đứt cho biết tốc độ thay đổi tức thời theo ${xVar}; khi đường hồng nằm trên 0 thì hàm đang tăng.`,
      intuitionEn: is3D
        ? `Drag the 3D surface to inspect curvature and slope along both ${xVar} and ${yVar}.`
        : criticalPoints && criticalPoints.length > 0
          ? `Gold marker ${criticalPoints[0].label} is a stationary point where derivative crosses 0.`
          : `Dashed pink curve shows instantaneous rate of change w.r.t. ${xVar}; positive means increasing.`,
      substitutionExpr: !is3D ? usable[0].expr : undefined,
      substitutionLabel: primaryLabel,
      concreteSampleNoteVi: projectionNoteVi,
      concreteSampleNoteEn: projectionNoteEn,
      interactiveTipVi: is3D
        ? 'Giữ chuột kéo trực tiếp trên hình 3D để xoay góc nhìn.'
        : `Kéo thanh trượt ${probeVar} để xem tiếp tuyến trượt dọc đường cong và giá trị thế số nhảy trực tiếp.`,
      interactiveTipEn: is3D
        ? 'Click and drag the 3D plot to rotate viewing angle.'
        : `Drag ${probeVar} to slide the tangent along the curve and watch live numeric substitution update.`,
    },
    sourceBadge: 'local-engine',
    parameters,
    plot: {
      kind: is3D ? 'surface-3d' : '2d',
      xVar,
      xDomain,
      xLabelVi: `Biến đầu vào ${xVar}`,
      xLabelEn: `Input variable ${xVar}`,
      yVar: is3D ? yVar : undefined,
      yDomain: is3D ? [-3, 3] : undefined,
      yLabelVi: is3D ? `Biến ${yVar}` : `Giá trị ${primaryLabel}`,
      yLabelEn: is3D ? `Variable ${yVar}` : `Value ${primaryLabel}`,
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
            operation: bundle.detectedTensorOp.kind,
            shapeA: bundle.detectedTensorOp.shapeA,
            shapeB: bundle.detectedTensorOp.shapeB,
            targetShape: bundle.detectedTensorOp.targetShape,
            operator: bundle.detectedTensorOp.operator,
            sliceSpec: bundle.detectedTensorOp.sliceSpec,
            axis: bundle.detectedTensorOp.axis,
            keepdims: bundle.detectedTensorOp.keepdims,
            reduceFn: bundle.detectedTensorOp.reduceFn,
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
