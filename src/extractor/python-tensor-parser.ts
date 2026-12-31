import type { DetectedTensorOp } from '../types/selection';

function parseDims(rawDims: string): number[] {
  return rawDims
    .replace(/[()[\]]/g, '')
    .split(',')
    .map((s) => Number.parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n) && n > 0);
}

export function parsePythonTensorSnippet(code: string): DetectedTensorOp | undefined {
  const text = code.trim();
  if (!text) return undefined;

  // Quick Pandas / DataFrame detection
  if (/\b(pd\.read_csv|pd\.get_dummies|fillna|isna\(\)|DataFrame)\b/.test(text)) {
    return {
      kind: 'dataframe',
      shapeA: [4, 3],
      rawCode: text,
    };
  }

  // Track variable -> tensor shape assignments across lines
  const shapes = new Map<string, number[]>();
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/#.*$/, '').trim())
    .filter(Boolean);

  let lastReshape: DetectedTensorOp | undefined;

  for (const line of lines) {
    // Pattern: In-place memory update: Z[:] = ... or Y += X or before = id(Y)
    if (/^[A-Za-z_]\w*\[:\]\s*=|before\s*=\s*id\(/.test(line)) {
      const firstShape = Array.from(shapes.values())[0] ?? [3, 4];
      return {
        kind: 'inplace',
        shapeA: firstShape,
        shapeB: firstShape,
        operator: '+',
        rawCode: text,
      };
    }

    // Pattern: Concatenation torch.cat((X, Y), dim=0) / jnp.concatenate / tf.concat
    const catMatch = line.match(
      /(?:cat|concat|concatenate)\(\s*[\[(]\s*([A-Za-z_]\w*)\s*,\s*([A-Za-z_]\w*)\s*[\])](?:[^)]*?(?:dim|axis)\s*=\s*(\d+))?/,
    );
    if (catMatch) {
      const sA = shapes.get(catMatch[1]) ?? [2, 3];
      const sB = shapes.get(catMatch[2]) ?? [2, 3];
      const axis = catMatch[3] ? Number.parseInt(catMatch[3], 10) : 0;
      return {
        kind: 'concat',
        shapeA: sA,
        shapeB: sB,
        axis,
        rawCode: text,
      };
    }

    // Pattern: Reduction along axis (.sum(axis=0, keepdims=True) / .mean(dim=1))
    const redMatch = line.match(
      /\b([A-Za-z_]\w*)\.(sum|mean)\(([^)]*)\)/,
    );
    if (redMatch) {
      const sA = shapes.get(redMatch[1]) ?? [3, 4];
      const args = redMatch[3];
      const axisM = args.match(/(?:axis|dim)\s*=\s*(\d+)/);
      const keepdims = /keepdims?\s*=\s*True/i.test(args);
      return {
        kind: 'reduce',
        shapeA: sA,
        axis: axisM ? Number.parseInt(axisM[1], 10) : 0,
        keepdims,
        reduceFn: redMatch[2] as 'sum' | 'mean',
        rawCode: text,
      };
    }

    // Pattern: Matrix transpose A.T
    const transMatch = line.match(/^([A-Za-z_]\w*)\.T$/);
    if (transMatch) {
      const sA = shapes.get(transMatch[1]) ?? [3, 2];
      return {
        kind: 'transpose',
        shapeA: sA,
        targetShape: sA.length === 2 ? [sA[1], sA[0]] : sA,
        rawCode: text,
      };
    }

    // Pattern 1: var = torch.arange(N).reshape((r, c)) or reshape(r, c)
    const chainedMatch = line.match(
      /^([A-Za-z_]\w*)\s*=\s*[\w.]*arange\(\s*(\d+)\s*\)\.reshape\(\s*\(?([\d,\s]+)\)?\s*\)/,
    );
    if (chainedMatch) {
      const [, varName, totalStr, dimsStr] = chainedMatch;
      const dims = parseDims(dimsStr);
      if (dims.length > 0) {
        shapes.set(varName, dims);
        lastReshape = {
          kind: 'reshape',
          shapeA: [Number.parseInt(totalStr, 10)],
          targetShape: dims,
          rawCode: text,
        };
      }
      continue;
    }

    // Pattern 2: var = torch.zeros((2, 3, 4)) / ones / randn / arange(12)
    const arangeMatch = line.match(/^([A-Za-z_]\w*)\s*=\s*[\w.]*arange\(\s*(\d+)\s*\)/);
    if (arangeMatch) {
      shapes.set(arangeMatch[1], [Number.parseInt(arangeMatch[2], 10)]);
      continue;
    }

    const factoryMatch = line.match(
      /^([A-Za-z_]\w*)\s*=\s*[\w.]*(?:zeros|ones|randn|rand|full)\(\s*\(?([\d,\s]+)\)?/,
    );
    if (factoryMatch) {
      const dims = parseDims(factoryMatch[2]);
      if (dims.length > 0) shapes.set(factoryMatch[1], dims);
      continue;
    }

    // Pattern 3: Y = x.reshape(3, 4)
    const reshapeVarMatch = line.match(
      /^(?:([A-Za-z_]\w*)\s*=\s*)?([A-Za-z_]\w*)\.reshape\(\s*\(?([\d,\s]+)\)?\s*\)/,
    );
    if (reshapeVarMatch) {
      const [, lhsVar, srcVar, dimsStr] = reshapeVarMatch;
      const targetDims = parseDims(dimsStr);
      const srcDims = shapes.get(srcVar) ?? [
        targetDims.reduce((acc, v) => acc * v, 1),
      ];
      if (lhsVar && targetDims.length > 0) {
        shapes.set(lhsVar, targetDims);
      }
      if (targetDims.length > 0) {
        lastReshape = {
          kind: 'reshape',
          shapeA: srcDims,
          targetShape: targetDims,
          rawCode: text,
        };
      }
      continue;
    }

    // Pattern 4: Slicing X[1:3, :] or X[-1]
    const sliceMatch = line.match(/\b([A-Za-z_]\w*)\[\s*([^\]]*?:[^\]]*?|-?\d+(?:\s*,\s*[:\-\d]+)*)\s*\]/);
    if (sliceMatch && shapes.has(sliceMatch[1])) {
      return {
        kind: 'slice',
        shapeA: shapes.get(sliceMatch[1])!,
        sliceSpec: sliceMatch[2].trim(),
        rawCode: text,
      };
    }

    // Pattern 5: torch.mm(A, B) / torch.matmul(A, B) / A @ B
    const mmMatch = line.match(/(?:torch\.mm|matmul|dot)\(\s*([A-Za-z_]\w*)\s*,\s*([A-Za-z_]\w*)\s*\)/);
    if (mmMatch) {
      return {
        kind: 'matmul',
        shapeA: shapes.get(mmMatch[1]) ?? [2, 3],
        shapeB: shapes.get(mmMatch[2]) ?? [3, 2],
        operator: '@',
        rawCode: text,
      };
    }

    // Pattern 6: Binary operation a + b (check broadcasting or elementwise)
    const binMatch = line.match(
      /^(?:[A-Za-z_]\w*\s*=\s*)?([A-Za-z_]\w*)\s*(\+|-|\*|\/|@)\s*([A-Za-z_]\w*)$/,
    );
    if (binMatch) {
      const [, leftVar, op, rightVar] = binMatch;
      const sA = shapes.get(leftVar);
      const sB = shapes.get(rightVar);
      if (sA && sB) {
        if (op === '@') {
          return {
            kind: 'matmul',
            shapeA: sA,
            shapeB: sB,
            operator: '@',
            rawCode: text,
          };
        }
        const same = sA.length === sB.length && sA.every((v, idx) => v === sB[idx]);
        return {
          kind: same ? 'create' : 'broadcast',
          shapeA: sA,
          shapeB: sB,
          operator: op as '+' | '-' | '*' | '/',
          rawCode: text,
        };
      }
    }
  }

  if (lastReshape) return lastReshape;

  if (shapes.size === 1) {
    const [, onlyShape] = Array.from(shapes.entries())[0];
    return {
      kind: 'create',
      shapeA: onlyShape,
      rawCode: text,
    };
  }

  return undefined;
}
