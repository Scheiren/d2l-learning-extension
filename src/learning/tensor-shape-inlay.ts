export interface InferredLineShape {
  lineIndex: number;
  varName: string;
  shape: string[];
  annotation: string;
}

function parseDimTuple(raw: string): string[] {
  const cleaned = raw.replace(/^size\s*=\s*/, '').replace(/[()[\]\s]/g, '');
  if (!cleaned) return [];
  return cleaned
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.includes('=') && !/^dtype|^device|^requires_grad/.test(s));
}

function resolveNegOne(prev: string[] | undefined, next: string[]): string[] {
  if (!prev || !next.includes('-1')) return next;
  const prevNums = prev.map(Number);
  if (!prevNums.every((n) => Number.isFinite(n) && n > 0)) return next;
  const total = prevNums.reduce((a, b) => a * b, 1);
  const known = next.filter((d) => d !== '-1').map(Number);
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
  if (a.length === 2 && b.length === 2) return [a[0], b[1]];
  if (a.length === 2 && b.length === 1) return [a[0]];
  if (a.length === 3 && b.length === 3) return [a[0], a[1], b[2]];
  if (a.length >= 2 && b.length >= 2) return [...a.slice(0, -1), b[b.length - 1]];
  return null;
}

function formatShape(dims: string[]): string {
  return dims.length === 1 ? `(${dims[0]},)` : `(${dims.join(', ')})`;
}

function computeConvOutDim(dimStr: string, k: number, p: number, s: number): string {
  const H = Number(dimStr);
  if (!Number.isFinite(H) || H <= 0) return `O_${dimStr}`;
  return String(Math.max(1, Math.floor((H - k + 2 * p) / s) + 1));
}

/**
 * Propagates a 4D/2D tensor shape through a single PyTorch `nn.*` layer specification
 * inside `nn.Sequential(...)` (supports Conv2d, LazyConv2d, MaxPool2d, AvgPool2d,
 * AdaptiveAvgPool2d, Flatten, Linear, LazyLinear, BatchNorm, LayerNorm, Dropout, ReLU/Sigmoid).
 */
function stepSequentialLayerShape(line: string, curShape: string[]): { next: string[]; note?: string } | null {
  // 1. LazyConv2d(out_c, kernel_size=..., padding=..., stride=...) or Conv2d(in_c, out_c, ...)
  const lazyConv = line.match(/nn\.LazyConv2d\(\s*(\d+)([^)]*)\)/);
  const stdConv = line.match(/nn\.Conv2d\(\s*(\d+)\s*,\s*(\d+)([^)]*)\)/);
  if (lazyConv || stdConv) {
    const outC = lazyConv ? lazyConv[1] : stdConv![2];
    const rest = lazyConv ? lazyConv[2] : stdConv![3];
    const kM = rest.match(/kernel_size\s*=\s*(\d+)/) ?? rest.match(/^\s*,\s*(\d+)/);
    const pM = rest.match(/padding\s*=\s*(\d+)/);
    const sM = rest.match(/stride\s*=\s*(\d+)/);
    const k = Number(kM?.[1] ?? 3);
    const p = Number(pM?.[1] ?? 0);
    const s = Number(sM?.[1] ?? 1);
    const base = curShape.length === 4 ? curShape : ['B', stdConv?.[1] ?? '1', '28', '28'];
    return {
      next: [
        base[0],
        outC,
        computeConvOutDim(base[2], k, p, s),
        computeConvOutDim(base[3], k, p, s),
      ],
    };
  }

  // 2. MaxPool2d / AvgPool2d(kernel_size=k, padding=p, stride=s)
  const poolM = line.match(/nn\.(?:MaxPool2d|AvgPool2d)\(([^)]*)\)/);
  if (poolM && curShape.length === 4) {
    const args = poolM[1];
    const kM = args.match(/kernel_size\s*=\s*(\d+)/) ?? args.match(/^\s*(\d+)/);
    const pM = args.match(/padding\s*=\s*(\d+)/);
    const sM = args.match(/stride\s*=\s*(\d+)/);
    const k = Number(kM?.[1] ?? 2);
    const p = Number(pM?.[1] ?? 0);
    const s = Number(sM?.[1] ?? k);
    return {
      next: [
        curShape[0],
        curShape[1],
        computeConvOutDim(curShape[2], k, p, s),
        computeConvOutDim(curShape[3], k, p, s),
      ],
    };
  }

  // 3. AdaptiveAvgPool2d((h, w)) or AdaptiveAvgPool2d(1)
  const adapM = line.match(/nn\.AdaptiveAvgPool2d\(\s*\(?(\d+)(?:\s*,\s*(\d+))?\)?\s*\)/);
  if (adapM && curShape.length === 4) {
    const h = adapM[1];
    const w = adapM[2] ?? h;
    return { next: [curShape[0], curShape[1], h, w] };
  }

  // 4. nn.Flatten()
  if (/nn\.Flatten\(/.test(line)) {
    if (curShape.length >= 2) {
      const tailNums = curShape.slice(1).map(Number);
      const flatDim = tailNums.every((n) => Number.isFinite(n) && n > 0)
        ? String(tailNums.reduce((a, b) => a * b, 1))
        : curShape.slice(1).join('·');
      return { next: [curShape[0], flatDim], note: ' [flatten]' };
    }
  }

  // 5. LazyLinear(out_f) or Linear(in_f, out_f)
  const lazyLin = line.match(/nn\.LazyLinear\(\s*(\d+)/);
  const stdLin = line.match(/nn\.Linear\(\s*(\d+)\s*,\s*(\d+)/);
  if (lazyLin || stdLin) {
    const outF = lazyLin ? lazyLin[1] : stdLin![2];
    const batchDim = curShape[0] ?? 'B';
    return { next: [batchDim, outF] };
  }

  // 6. Shape-preserving layers inside Sequential (Activation, BatchNorm, LayerNorm, Dropout)
  if (/nn\.(?:ReLU|Sigmoid|Tanh|GELU|BatchNorm\dd|LazyBatchNorm\dd|LayerNorm|Dropout)\(/.test(line)) {
    return { next: [...curShape] };
  }

  return null;
}

/**
 * Static Python/PyTorch/NumPy tensor shape tracker v2 for D2L code cells.
 * Supports 1D-4D creation, reshape(-1), broadcasting (with mismatch warnings!),
 * matmul/bmm, transpose/permute/unsqueeze/squeeze/flatten, reductions, and
 * multi-line `nn.Sequential(...)` CNN/MLP layer pipelines.
 */
export function inferPythonLineShapes(
  code: string,
  sharedEnv?: Map<string, string[]>,
): InferredLineShape[] {
  const env = sharedEnv ?? new Map<string, string[]>();
  const results: InferredLineShape[] = [];
  const lines = code.split(/\r?\n/);

  let inSequential = false;
  let seqDepth = 0;
  let seqShape: string[] = env.get('X') ?? ['B', '1', '28', '28'];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const stripped = raw.replace(/#.*$/, '').trim();
    if (!stripped || stripped.startsWith('import ') || stripped.startsWith('from ')) {
      continue;
    }

    // Track multi-line nn.Sequential(...) layer pipeline
    if (!inSequential && /nn\.Sequential\s*\(/.test(stripped)) {
      inSequential = true;
      seqDepth = 0;
      seqShape = env.get('X') ?? ['B', '1', '28', '28'];
    }

    if (inSequential) {
      for (const ch of stripped) {
        if (ch === '(') seqDepth++;
        else if (ch === ')') seqDepth--;
      }
      const step = stepSequentialLayerShape(stripped, seqShape);
      if (step) {
        seqShape = step.next;
        const layerLabel = stripped.match(/nn\.([A-Za-z0-9_]+)/)?.[1] ?? 'Layer';
        results.push({
          lineIndex: i,
          varName: layerLabel,
          shape: seqShape,
          annotation: `# → ${formatShape(seqShape)}${step.note ?? ''}`,
        });
      }
      if (seqDepth <= 0) {
        inSequential = false;
      }
      if (step) continue;
    }

    if (stripped.startsWith('def ') || stripped.startsWith('class ')) {
      continue;
    }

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

    // 3. zeros / ones / randn / rand / empty / normal(..., size=(...)) + multi-factory broadcast check
    if (!inferred) {
      const multiFactories = Array.from(
        rhs.matchAll(
          /(?:torch|np|jnp|tf)\.(?:zeros|ones|randn|rand|empty)\(\s*(?:size\s*=\s*)?\(?([^)]+)\)?\s*\)/g,
        ),
      );
      const sizeKw = rhs.match(/(?:normal|uniform|rand|randn|zeros|ones)\([^)]*size\s*=\s*\(([^)]+)\)/);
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

    // 5. unsqueeze / squeeze / flatten / permute / transpose(d0, d1) / .T
    if (!inferred) {
      const unsqM = rhs.match(/^([A-Za-z_][A-Za-z0-9_]*)\.unsqueeze\(\s*(-?\d+)\s*\)/);
      if (unsqM && env.has(unsqM[1])) {
        const prev = [...env.get(unsqM[1])!];
        let ax = Number(unsqM[2]);
        if (ax < 0) ax = prev.length + 1 + ax;
        ax = Math.max(0, Math.min(prev.length, ax));
        prev.splice(ax, 0, '1');
        inferred = prev;
      }

      const sqM = rhs.match(/^([A-Za-z_][A-Za-z0-9_]*)\.squeeze\(\s*(-?\d+)?\s*\)/);
      if (!inferred && sqM && env.has(sqM[1])) {
        const prev = env.get(sqM[1])!;
        if (sqM[2] !== undefined) {
          let ax = Number(sqM[2]);
          if (ax < 0) ax = prev.length + ax;
          inferred = prev.filter((d, idx) => !(idx === ax && d === '1'));
        } else {
          inferred = prev.filter((d) => d !== '1');
        }
        if (inferred.length === 0) inferred = ['1'];
      }

      const permM = rhs.match(/^([A-Za-z_][A-Za-z0-9_]*)\.permute\(\s*\(?([^)]+)\)?\s*\)/);
      if (!inferred && permM && env.has(permM[1])) {
        const prev = env.get(permM[1])!;
        const axes = parseDimTuple(permM[2]).map(Number);
        if (axes.length === prev.length && axes.every((a) => a >= 0 && a < prev.length)) {
          inferred = axes.map((a) => prev[a]);
        }
      }

      const trMethod = rhs.match(
        /^([A-Za-z_][A-Za-z0-9_]*)\.transpose\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/,
      );
      if (!inferred && trMethod && env.has(trMethod[1])) {
        const prev = [...env.get(trMethod[1])!];
        let d0 = Number(trMethod[2]);
        let d1 = Number(trMethod[3]);
        if (d0 < 0) d0 += prev.length;
        if (d1 < 0) d1 += prev.length;
        if (d0 >= 0 && d0 < prev.length && d1 >= 0 && d1 < prev.length) {
          const tmp = prev[d0];
          prev[d0] = prev[d1];
          prev[d1] = tmp;
          inferred = prev;
        }
      }

      const tProp = rhs.match(/^([A-Za-z_][A-Za-z0-9_]*)\.T\b/);
      if (!inferred && tProp && env.has(tProp[1])) {
        const prev = env.get(tProp[1])!;
        if (prev.length >= 2) {
          inferred = [...prev.slice(0, -2), prev[prev.length - 1], prev[prev.length - 2]];
        }
      }
    }

    // 6. MatMul / Batched MatMul (torch.matmul, torch.mm, torch.bmm, @)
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
      const redM = rhs.match(/^([A-Za-z_][A-Za-z0-9_]*)\.(sum|mean)\(([^)]*)\)/);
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
          if (sa.join(',') !== sb.join(',')) extraNote = ' [broadcast]';
        }
      }
    }

    // 10. Shape-preserving unary ops
    if (!inferred) {
      const unaryM = rhs.match(
        /(?:torch|np|F)\.(?:exp|log|relu|sigmoid|tanh|softmax|abs)\(\s*([A-Za-z_][A-Za-z0-9_]*)/,
      );
      if (unaryM && env.has(unaryM[1])) {
        inferred = [...env.get(unaryM[1])!];
      }
    }

    if (inferred && inferred.length > 0) {
      if (varName) env.set(varName, inferred);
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
