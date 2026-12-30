import type { MathNode } from 'mathjs';
import type { TensorDiagramSpec } from '../types/visual-spec';
import { tryParseMathAst } from './math-ast';

export interface TensorCell {
  row: number;
  col: number;
  depth: number;
  flatIndex: number;
  value: number;
  selected?: boolean;
  isBroadcasted?: boolean;
  srcA?: { row: number; col: number; broadcasted: boolean };
  srcB?: { row: number; col: number; broadcasted: boolean };
}

export interface TensorSimulationResult {
  operation: TensorDiagramSpec['operation'];
  shapeA: [number, number];
  shapeB?: [number, number];
  outShape: [number, number];
  gridA: TensorCell[];
  gridB?: TensorCell[];
  gridOut: TensorCell[];
  operator: string;
}

function to2DShape(shape: number[]): [number, number] {
  if (shape.length === 1) return [1, Math.min(16, Math.max(1, shape[0]))];
  if (shape.length === 2) {
    return [Math.min(8, Math.max(1, shape[0])), Math.min(8, Math.max(1, shape[1]))];
  }
  // 3D collapsed preview: (d0 * d1, d2) capped cleanly
  return [
    Math.min(8, Math.max(1, shape[0] * shape[1])),
    Math.min(8, Math.max(1, shape[2])),
  ];
}

function parseSliceRange(spec: string | undefined, maxLen: number): [number, number] {
  if (!spec || spec.trim() === ':') return [0, maxLen];
  const trimmed = spec.trim();
  if (!trimmed.includes(':')) {
    const idx = Number.parseInt(trimmed, 10);
    const resolved = idx < 0 ? Math.max(0, maxLen + idx) : idx;
    return [resolved, Math.min(maxLen, resolved + 1)];
  }
  const [startStr, endStr] = trimmed.split(':');
  const start = startStr.trim() ? Number.parseInt(startStr.trim(), 10) : 0;
  const end = endStr.trim() ? Number.parseInt(endStr.trim(), 10) : maxLen;
  const s = start < 0 ? Math.max(0, maxLen + start) : Math.max(0, start);
  const e = end < 0 ? Math.max(s, maxLen + end) : Math.min(maxLen, end);
  return [s, Math.max(s, e)];
}

export function simulateTensorOperation(
  spec: TensorDiagramSpec,
  params: Record<string, number> = {},
): TensorSimulationResult {
  const scale = params.scale ?? 1;
  const shift = params.shift ?? 0;
  const opSymbol = spec.operator ?? '+';

  const shapeA = to2DShape(spec.shapeA);
  const gridA: TensorCell[] = [];
  for (let r = 0; r < shapeA[0]; r++) {
    for (let c = 0; c < shapeA[1]; c++) {
      const flat = r * shapeA[1] + c;
      gridA.push({
        row: r,
        col: c,
        depth: 0,
        flatIndex: flat,
        value: Number((scale * flat + shift).toFixed(2)),
      });
    }
  }

  if (spec.operation === 'broadcast' && spec.shapeB) {
    const shapeB = to2DShape(spec.shapeB);
    const gridB: TensorCell[] = [];
    for (let r = 0; r < shapeB[0]; r++) {
      for (let c = 0; c < shapeB[1]; c++) {
        const flat = r * shapeB[1] + c;
        gridB.push({
          row: r,
          col: c,
          depth: 0,
          flatIndex: flat,
          value: Number(flat.toFixed(2)),
        });
      }
    }

    const outRows = Math.max(shapeA[0], shapeB[0]);
    const outCols = Math.max(shapeA[1], shapeB[1]);
    const gridOut: TensorCell[] = [];

    for (let r = 0; r < outRows; r++) {
      for (let c = 0; c < outCols; c++) {
        const srcARow = shapeA[0] === 1 ? 0 : Math.min(r, shapeA[0] - 1);
        const srcACol = shapeA[1] === 1 ? 0 : Math.min(c, shapeA[1] - 1);
        const srcBRow = shapeB[0] === 1 ? 0 : Math.min(r, shapeB[0] - 1);
        const srcBCol = shapeB[1] === 1 ? 0 : Math.min(c, shapeB[1] - 1);

        const valA = gridA[srcARow * shapeA[1] + srcACol]?.value ?? 0;
        const valB = gridB[srcBRow * shapeB[1] + srcBCol]?.value ?? 0;
        const bcA = srcARow !== r || srcACol !== c;
        const bcB = srcBRow !== r || srcBCol !== c;

        let outVal = valA + valB;
        if (opSymbol === '-') outVal = valA - valB;
        else if (opSymbol === '*') outVal = valA * valB;
        else if (opSymbol === '/') outVal = valB === 0 ? NaN : valA / valB;

        gridOut.push({
          row: r,
          col: c,
          depth: 0,
          flatIndex: r * outCols + c,
          value: Number(outVal.toFixed(2)),
          isBroadcasted: bcA || bcB,
          srcA: { row: srcARow, col: srcACol, broadcasted: bcA },
          srcB: { row: srcBRow, col: srcBCol, broadcasted: bcB },
        });
      }
    }

    return {
      operation: 'broadcast',
      shapeA,
      shapeB,
      outShape: [outRows, outCols],
      gridA,
      gridB,
      gridOut,
      operator: opSymbol,
    };
  }

  if (spec.operation === 'matmul' && spec.shapeB) {
    const shapeB = to2DShape(spec.shapeB);
    const gridB: TensorCell[] = [];
    for (let r = 0; r < shapeB[0]; r++) {
      for (let c = 0; c < shapeB[1]; c++) {
        const flat = r * shapeB[1] + c;
        gridB.push({ row: r, col: c, depth: 0, flatIndex: flat, value: flat + 1 });
      }
    }
    const commonK = Math.min(shapeA[1], shapeB[0]);
    const gridOut: TensorCell[] = [];
    for (let r = 0; r < shapeA[0]; r++) {
      for (let c = 0; c < shapeB[1]; c++) {
        let sum = 0;
        for (let k = 0; k < commonK; k++) {
          sum +=
            (gridA[r * shapeA[1] + k]?.value ?? 0) *
            (gridB[k * shapeB[1] + c]?.value ?? 0);
        }
        gridOut.push({
          row: r,
          col: c,
          depth: 0,
          flatIndex: r * shapeB[1] + c,
          value: Number(sum.toFixed(2)),
        });
      }
    }
    return {
      operation: 'matmul',
      shapeA,
      shapeB,
      outShape: [shapeA[0], shapeB[1]],
      gridA,
      gridB,
      gridOut,
      operator: '@',
    };
  }

  if (spec.operation === 'slice') {
    const parts = (spec.sliceSpec ?? '0:2, 0:2').split(',');
    const [r0, r1] = parseSliceRange(parts[0], shapeA[0]);
    const [c0, c1] = parseSliceRange(parts[1], shapeA[1]);

    const markedA = gridA.map((cell) => ({
      ...cell,
      selected: cell.row >= r0 && cell.row < r1 && cell.col >= c0 && cell.col < c1,
    }));

    const outRows = Math.max(1, r1 - r0);
    const outCols = Math.max(1, c1 - c0);
    const gridOut: TensorCell[] = [];
    for (let r = r0; r < r1; r++) {
      for (let c = c0; c < c1; c++) {
        const orig = gridA[r * shapeA[1] + c];
        if (!orig) continue;
        gridOut.push({
          row: r - r0,
          col: c - c0,
          depth: 0,
          flatIndex: orig.flatIndex,
          value: orig.value,
          selected: true,
          srcA: { row: r, col: c, broadcasted: false },
        });
      }
    }
    return {
      operation: 'slice',
      shapeA,
      outShape: [outRows, outCols],
      gridA: markedA,
      gridOut,
      operator: `[${spec.sliceSpec ?? ':'}]`,
    };
  }

  // Default: Reshape / Create
  const outShape = spec.targetShape ? to2DShape(spec.targetShape) : shapeA;
  const totalA = gridA.length;
  const gridOut: TensorCell[] = [];
  for (let r = 0; r < outShape[0]; r++) {
    for (let c = 0; c < outShape[1]; c++) {
      const flat = r * outShape[1] + c;
      const srcCell = gridA[flat % totalA];
      gridOut.push({
        row: r,
        col: c,
        depth: 0,
        flatIndex: flat,
        value: srcCell?.value ?? flat,
        srcA: srcCell
          ? { row: srcCell.row, col: srcCell.col, broadcasted: false }
          : undefined,
      });
    }
  }

  return {
    operation: spec.operation,
    shapeA,
    outShape,
    gridA,
    gridOut,
    operator: 'reshape',
  };
}

// ============================================================================
// Live Reverse-Mode Autograd Computation Graph Simulator
// ============================================================================

export interface CompGraphNode {
  id: string;
  label: string;
  kind: 'input' | 'const' | 'op';
  depth: number;
  value: number;
  grad: number;
}

export interface CompGraphEdge {
  from: string;
  to: string;
  localGrad: number;
}

export interface LiveCompGraph {
  nodes: CompGraphNode[];
  edges: CompGraphEdge[];
  outputNodeId: string;
  primaryVar: string;
  totalInputGradient: number;
}

const BUILTIN_NUMERIC: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

export function buildLiveComputationGraph(
  expression: string,
  primaryVar: string,
  scope: Record<string, number>,
): LiveCompGraph {
  const ast = tryParseMathAst(expression);
  if (!ast) {
    return {
      nodes: [
        {
          id: 'n1',
          label: primaryVar,
          kind: 'input',
          depth: 0,
          value: scope[primaryVar] ?? 1,
          grad: 0,
        },
      ],
      edges: [],
      outputNodeId: 'n1',
      primaryVar,
      totalInputGradient: 0,
    };
  }

  const nodes: CompGraphNode[] = [];
  const edges: CompGraphEdge[] = [];
  let seq = 0;

  interface BuiltSubtree {
    id: string;
    value: number;
    depth: number;
    backprop: (upstreamGrad: number) => void;
  }

  const gradMap = new Map<string, number>();
  const addGrad = (id: string, delta: number) => {
    gradMap.set(id, (gradMap.get(id) ?? 0) + (Number.isFinite(delta) ? delta : 0));
  };

  function build(rawNode: MathNode): BuiltSubtree {
    let node = rawNode;
    while (node.type === 'ParenthesisNode') {
      node = (node as unknown as { content: MathNode }).content;
    }

    seq += 1;
    const id = `cg-${seq}`;

    if (node.type === 'ConstantNode') {
      const val = Number((node as unknown as { value: unknown }).value);
      nodes.push({ id, label: Number(val.toFixed(3)).toString(), kind: 'const', depth: 0, value: val, grad: 0 });
      return {
        id,
        value: val,
        depth: 0,
        backprop: (g) => addGrad(id, g),
      };
    }

    if (node.type === 'SymbolNode') {
      const name = (node as unknown as { name: string }).name;
      const isConst = name in BUILTIN_NUMERIC && !(name in scope);
      const val = name in scope ? scope[name] : BUILTIN_NUMERIC[name] ?? 1;
      nodes.push({
        id,
        label: name,
        kind: isConst ? 'const' : 'input',
        depth: 0,
        value: val,
        grad: 0,
      });
      return {
        id,
        value: val,
        depth: 0,
        backprop: (g) => addGrad(id, g),
      };
    }

    if (node.type === 'OperatorNode') {
      const opNode = node as unknown as { op: string; args: MathNode[] };
      const children = opNode.args.map(build);
      const depth = Math.max(...children.map((c) => c.depth)) + 1;

      if (children.length === 1) {
        const a = children[0];
        const sign = opNode.op === '-' ? -1 : 1;
        const val = sign * a.value;
        nodes.push({ id, label: `unary ${opNode.op}`, kind: 'op', depth, value: val, grad: 0 });
        edges.push({ from: a.id, to: id, localGrad: sign });
        return {
          id,
          value: val,
          depth,
          backprop: (g) => {
            addGrad(id, g);
            a.backprop(g * sign);
          },
        };
      }

      const [left, right] = children;
      let val = 0;
      let dLeft = 0;
      let dRight = 0;

      switch (opNode.op) {
        case '+':
          val = left.value + right.value;
          dLeft = 1;
          dRight = 1;
          break;
        case '-':
          val = left.value - right.value;
          dLeft = 1;
          dRight = -1;
          break;
        case '*':
          val = left.value * right.value;
          dLeft = right.value;
          dRight = left.value;
          break;
        case '/':
          val = right.value === 0 ? NaN : left.value / right.value;
          dLeft = right.value === 0 ? 0 : 1 / right.value;
          dRight = right.value === 0 ? 0 : -left.value / (right.value * right.value);
          break;
        case '^':
          val = Math.pow(left.value, right.value);
          dLeft = right.value * Math.pow(left.value, right.value - 1);
          dRight = left.value > 0 ? val * Math.log(left.value) : 0;
          break;
      }

      nodes.push({ id, label: opNode.op, kind: 'op', depth, value: val, grad: 0 });
      edges.push({ from: left.id, to: id, localGrad: dLeft });
      edges.push({ from: right.id, to: id, localGrad: dRight });

      return {
        id,
        value: val,
        depth,
        backprop: (g) => {
          addGrad(id, g);
          left.backprop(g * dLeft);
          right.backprop(g * dRight);
        },
      };
    }

    if (node.type === 'FunctionNode') {
      const fnNode = node as unknown as {
        fn: { name?: string };
        name?: string;
        args: MathNode[];
      };
      const fnName = fnNode.fn?.name ?? fnNode.name ?? 'fn';
      const arg = build(fnNode.args[0]);
      const depth = arg.depth + 1;
      const u = arg.value;
      let val = u;
      let du = 1;

      switch (fnName) {
        case 'sin':
          val = Math.sin(u);
          du = Math.cos(u);
          break;
        case 'cos':
          val = Math.cos(u);
          du = -Math.sin(u);
          break;
        case 'tan':
          val = Math.tan(u);
          du = 1 / (Math.cos(u) ** 2);
          break;
        case 'tanh':
          val = Math.tanh(u);
          du = 1 - val * val;
          break;
        case 'exp':
          val = Math.exp(u);
          du = val;
          break;
        case 'log':
        case 'ln':
          val = Math.log(u);
          du = u === 0 ? 0 : 1 / u;
          break;
        case 'sqrt':
          val = Math.sqrt(u);
          du = val === 0 ? 0 : 1 / (2 * val);
          break;
        case 'abs':
          val = Math.abs(u);
          du = Math.sign(u);
          break;
        case 'sigmoid':
          val = 1 / (1 + Math.exp(-u));
          du = val * (1 - val);
          break;
        case 'relu':
          val = Math.max(0, u);
          du = u > 0 ? 1 : 0;
          break;
        case 'softplus':
          val = Math.log1p(Math.exp(u));
          du = 1 / (1 + Math.exp(-u));
          break;
      }

      nodes.push({ id, label: fnName, kind: 'op', depth, value: val, grad: 0 });
      edges.push({ from: arg.id, to: id, localGrad: du });

      return {
        id,
        value: val,
        depth,
        backprop: (g) => {
          addGrad(id, g);
          arg.backprop(g * du);
        },
      };
    }

    nodes.push({ id, label: '?', kind: 'const', depth: 0, value: 0, grad: 0 });
    return { id, value: 0, depth: 0, backprop: () => {} };
  }

  const root = build(ast);
  root.backprop(1);

  let totalInputGradient = 0;
  for (const n of nodes) {
    n.grad = gradMap.get(n.id) ?? 0;
    if (n.kind === 'input' && n.label === primaryVar) {
      totalInputGradient += n.grad;
    }
  }

  return {
    nodes,
    edges,
    outputNodeId: root.id,
    primaryVar,
    totalInputGradient,
  };
}
