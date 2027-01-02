export interface InferredLineShape {
  lineIndex: number;
  varName: string;
  shape: string[];
  annotation: string;
}

function parseDimTuple(raw: string): string[] {
  const cleaned = raw.replace(/[()[\]\s]/g, '');
  if (!cleaned) return [];
  return cleaned
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.includes('='));
}

function resolveNegOne(prev: string[] | undefined, next: string[]): string[] {
  if (!prev || !next.includes('-1')) return next;
  const prevNums = prev.map(Number);
  if (!prevNums.every((n) => Number.isFinite(n) && n > 0)) return next;
  const total = prevNums.reduce((a, b) => a * b, 1);
  const known = next
    .filter((d) => d !== '-1')
    .map(Number);
  if (!known.every((n) => Number.isFinite(n) && n > 0)) return next;
  const prod = known.reduce((a, b) => a * b, 1);
  if (prod > 0 && total % prod === 0) {
    return next.map((d) => (d === '-1' ? String(total / prod) : d));
  }
  return next;
}

export function broadcastSymbolicShapes(a: string[], b: string[]): string[] | null {
  const rank = Math.max(a.length, b.length);
  const out: string[] = [];
  for (let i = 0; i < rank; i++) {
    const da = a[a.length - 1 - i] ?? '1';
    const db = b[b.length - 1 - i] ?? '1';
    if (da === db) out.unshift(da);
    else if (da === '1') out.unshift(db);
    else if (db === '1') out.unshift(da);
    else return null;
  }
  return out;
}

export function matmulSymbolicShapes(a: string[], b: string[]): string[] | null {
  if (a.length === 2 && b.length === 2) {
    return [a[0], b[1]];
  }
  if (a.length === 2 && b.length === 1) {
    return [a[0]];
  }
  if (a.length === 3 && b.length === 3) {
    return [a[0], a[1], b[2]];
  }
  if (a.length >= 2 && b.length >= 2) {
    return [...a.slice(0, -1), b[b.length - 1]];
  }
  return null;
}

function formatShape(dims: string[]): string {
  return dims.length === 1 ? `(${dims[0]},)` : `(${dims.join(', ')})`;
}

/**
 * Lightweight static Python/PyTorch/NumPy tensor shape tracker for D2L code cells.
 * Tracks variable shapes across sequential statements and returns clean inline inlay comments.
 */
export function inferPythonLineShapes(
  code: string,
  sharedEnv?: Map<string, string[]>,
): InferredLineShape[] {
  const env = sharedEnv ?? new Map<string, string[]>();
  const results: InferredLineShape[] = [];
  const lines = code.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const stripped = raw.replace(/#.*$/, '').trim();
    if (!stripped || stripped.startsWith('def ') || stripped.startsWith('class ') || stripped.startsWith('import ') || stripped.startsWith('from ')) {
      continue;
    }

    // Match optional assignment LHS = RHS
    const assignMatch = stripped.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
    const varName = assignMatch ? assignMatch[1] : '';
    const rhs = assignMatch ? assignMatch[2].trim() : stripped;

    let inferred: string[] | null = null;
    let extraNote = '';

    // 1. Creation + chained reshape: torch.arange(12).reshape((3, 4))
    const arangeReshape = rhs.match(
      /arange\(\s*(\d+)[^)]*\)\.reshape\(\s*\(?([^)]+)\)?\s*\)/,
    );
    if (arangeReshape) {
      inferred = resolveNegOne([arangeReshape[1]], parseDimTuple(arangeReshape[2]));
    }

    // 2. Standalone arange(N)
    if (!inferred) {
      const arangeM = rhs.match(/(?:torch|np|jnp|tf)\.arange\(\s*(\d+)/);
      if (arangeM) inferred = [arangeM[1]];
    }

    // 3. zeros / ones / randn / rand / empty / normal(..., size=(...))
    if (!inferred) {
      const multiFactories = Array.from(
        rhs.matchAll(
          /(?:torch|np|jnp|tf)\.(?:zeros|ones|randn|rand|empty)\(\s*\(?([^)]+)\)?\s*\)/g,
        ),
      );
      const sizeKw = rhs.match(/(?:normal|uniform)\([^)]*size\s*=\s*\(([^)]+)\)/);
      if (multiFactories.length === 2 && /[+\-*/]/.test(rhs)) {
        const sa = parseDimTuple(multiFactories[0][1]);
        const sb = parseDimTuple(multiFactories[1][1]);
        const bc = broadcastSymbolicShapes(sa, sb);
        if (bc) {
          inferred = bc;
          if (sa.join(',') !== sb.join(',')) extraNote = ' [broadcast]';
        } else if (sa.length > 0 && sb.length > 0) {
          results.push({
            lineIndex: i,
            varName: varName || rhs.slice(0, 16),
            shape: [],
            annotation: `# ✕ broadcast mismatch ${formatShape(sa)} vs ${formatShape(sb)}`,
          });
          continue;
        }
      } else if (sizeKw) {
        inferred = parseDimTuple(sizeKw[1]);
      } else if (multiFactories.length === 1) {
        const dims = parseDimTuple(multiFactories[0][1]);
        if (dims.length > 0 && dims.every((d) => /^[A-Za-z0-9_]+$/.test(d))) {
          inferred = dims;
        }
      }
    }

    // 4. var.reshape(...) / var.view(...)
    if (!inferred) {
      const reshapeM = rhs.match(
        /^([A-Za-z_][A-Za-z0-9_]*)\.(?:reshape|view)\(\s*\(?([^)]+)\)?\s*\)/,
      );
      if (reshapeM) {
        const srcShape = env.get(reshapeM[1]);
        const targetDims = parseDimTuple(reshapeM[2]);
        if (targetDims.length > 0) {
          inferred = resolveNegOne(srcShape, targetDims);
        }
      }
    }

    // 5. Transpose: X.T or torch.transpose(X, ...)
    if (!inferred) {
      const tProp = rhs.match(/^([A-Za-z_][A-Za-z0-9_]*)\.T\b/);
      if (tProp && env.has(tProp[1])) {
        const prev = env.get(tProp[1])!;
        if (prev.length >= 2) {
          inferred = [...prev.slice(0, -2), prev[prev.length - 1], prev[prev.length - 2]];
        }
      }
    }

    // 6. MatMul: torch.matmul(A, B), torch.mm(A, B), A @ B (+ optional + b)
    if (!inferred) {
      const mmFunc = rhs.match(
        /(?:torch|np|jnp|tf)\.(?:matmul|mm|bmm)\(\s*([A-Za-z_][A-Za-z0-9_]*)\s*,\s*([A-Za-z_][A-Za-z0-9_]*)/,
      );
      const mmAt = rhs.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*@\s*([A-Za-z_][A-Za-z0-9_]*)/);
      const aName = mmFunc?.[1] ?? mmAt?.[1];
      const bName = mmFunc?.[2] ?? mmAt?.[2];
      if (aName && bName && env.has(aName) && env.has(bName)) {
        inferred = matmulSymbolicShapes(env.get(aName)!, env.get(bName)!);
      }
    }

    // 7. Reduction: X.sum(axis=1, keepdims=True) / X.mean(dim=0)
    if (!inferred) {
      const redM = rhs.match(
        /^([A-Za-z_][A-Za-z0-9_]*)\.(sum|mean)\(([^)]*)\)/,
      );
      if (redM && env.has(redM[1])) {
        const prev = env.get(redM[1])!;
        const args = redM[3];
        const axisM = args.match(/(?:axis|dim)\s*=\s*(-?\d+)|^\s*(-?\d+)/);
        const keep = /keepdims?\s*=\s*True/.test(args);
        if (axisM) {
          let ax = Number(axisM[1] ?? axisM[2]);
          if (ax < 0) ax = prev.length + ax;
          if (ax >= 0 && ax < prev.length) {
            inferred = keep
              ? prev.map((d, idx) => (idx === ax ? '1' : d))
              : prev.filter((_, idx) => idx !== ax);
            if (inferred.length === 0) inferred = ['1'];
            if (keep) extraNote = ' [keepdim]';
          }
        } else {
          inferred = ['1'];
          extraNote = ' [scalar]';
        }
      }
    }

    // 8. Concatenation: torch.cat((X, Y), dim=0)
    if (!inferred) {
      const catM = rhs.match(
        /(?:torch\.cat|np\.concatenate)\(\s*[\[(]\s*([A-Za-z_][A-Za-z0-9_]*)\s*,\s*([A-Za-z_][A-Za-z0-9_]*)\s*[\])](?:[^)]*(?:dim|axis)\s*=\s*(\d+))?/,
      );
      if (catM && env.has(catM[1]) && env.has(catM[2])) {
        const sa = env.get(catM[1])!;
        const sb = env.get(catM[2])!;
        const ax = Number(catM[3] ?? 0);
        if (sa.length === sb.length && ax < sa.length) {
          inferred = sa.map((d, idx) => {
            if (idx !== ax) return d;
            const na = Number(d);
            const nb = Number(sb[idx]);
            return Number.isFinite(na) && Number.isFinite(nb)
              ? String(na + nb)
              : `${d}+${sb[idx]}`;
          });
        }
      }
    }

    // 9. Elementwise / Broadcasting binary op: A + B, A * B, A / B
    if (!inferred) {
      const binM = rhs.match(
        /^([A-Za-z_][A-Za-z0-9_]*)\s*([+\-*/])\s*([A-Za-z_][A-Za-z0-9_]*)$/,
      );
      if (binM && env.has(binM[1]) && env.has(binM[3])) {
        const sa = env.get(binM[1])!;
        const sb = env.get(binM[3])!;
        const bc = broadcastSymbolicShapes(sa, sb);
        if (bc) {
          inferred = bc;
          if (sa.join(',') !== sb.join(',')) {
            extraNote = ' [broadcast]';
          }
        }
      }
    }

    // 10. Shape-preserving unary ops: torch.exp(X), torch.relu(X), torch.softmax(X, ...)
    if (!inferred) {
      const unaryM = rhs.match(
        /(?:torch|np|F)\.(?:exp|log|relu|sigmoid|tanh|softmax|abs)\(\s*([A-Za-z_][A-Za-z0-9_]*)/,
      );
      if (unaryM && env.has(unaryM[1])) {
        inferred = [...env.get(unaryM[1])!];
      }
    }

    if (inferred && inferred.length > 0) {
      if (varName) {
        env.set(varName, inferred);
      }
      results.push({
        lineIndex: i,
        varName: varName || rhs.slice(0, 16),
        shape: inferred,
        annotation: `# → ${formatShape(inferred)}${extraNote}`,
      });
    }
  }

  return results;
}
