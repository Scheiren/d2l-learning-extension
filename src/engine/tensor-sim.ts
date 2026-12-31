import type { MathNode } from 'mathjs';
import type { TensorDiagramSpec } from '../types/visual-spec';
import { tryParseMathAst } from './math-ast';

export interface TensorCell {
  row: number;
  col: number;
  depth: number;
  flatIndex: number;
  value: number;
  displayText?: string;
  selected?: boolean;
  isBroadcasted?: boolean;
  sourceTag?: 'A' | 'B';
  srcA?: { row: number; col: number; broadcasted: boolean };
  srcB?: { row: number; col: number; broadcasted: boolean };
}

export interface TensorSimulationResult {
  operation: TensorDiagramSpec['operation'];
  shapeA: [number, number];
  shapeB?: [number, number];
  outShape: [number, number];
  outShapeLabel: string;
  gridA: TensorCell[];
  gridB?: TensorCell[];
  gridOut: TensorCell[];
  operator: string;
  ruleStepsVi: string[];
  ruleStepsEn: string[];
}

function to2DShape(shape: number[]): [number, number] {
  if (shape.length === 1) return [1, Math.min(12, Math.max(1, shape[0]))];
  if (shape.length === 2) {
    return [Math.min(6, Math.max(1, shape[0])), Math.min(6, Math.max(1, shape[1]))];
  }
  return [
    Math.min(6, Math.max(1, shape[0] * shape[1])),
    Math.min(6, Math.max(1, shape[2])),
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

  // Special Case: Pandas DataFrame NaN Imputation & One-Hot Encoding
  if (spec.operation === 'dataframe') {
    const rawCells: TensorCell[] = [
      { row: 0, col: 0, depth: 0, flatIndex: 0, value: 3, displayText: '3' },
      { row: 0, col: 1, depth: 0, flatIndex: 1, value: 0, displayText: 'Pave', selected: true },
      { row: 0, col: 2, depth: 0, flatIndex: 2, value: 127, displayText: '127' },
      { row: 1, col: 0, depth: 0, flatIndex: 3, value: NaN, displayText: 'NaN', isBroadcasted: true },
      { row: 1, col: 1, depth: 0, flatIndex: 4, value: 0, displayText: 'NaN', isBroadcasted: true },
      { row: 1, col: 2, depth: 0, flatIndex: 5, value: 106, displayText: '106' },
      { row: 2, col: 0, depth: 0, flatIndex: 6, value: 2, displayText: '2' },
      { row: 2, col: 1, depth: 0, flatIndex: 7, value: 0, displayText: 'Pave', selected: true },
      { row: 2, col: 2, depth: 0, flatIndex: 8, value: 178, displayText: '178' },
    ];
    // Mean of NumRooms = (3 + 2)/2 = 2.5; Alley -> [Alley_Pave, Alley_NaN]
    const outCells: TensorCell[] = [
      { row: 0, col: 0, depth: 0, flatIndex: 0, value: 3, displayText: '3.0', srcA: { row: 0, col: 0, broadcasted: false } },
      { row: 0, col: 1, depth: 0, flatIndex: 1, value: 1, displayText: '1', selected: true, srcA: { row: 0, col: 1, broadcasted: false } },
      { row: 0, col: 2, depth: 0, flatIndex: 2, value: 0, displayText: '0', srcA: { row: 0, col: 1, broadcasted: false } },
      { row: 1, col: 0, depth: 0, flatIndex: 3, value: 2.5, displayText: '2.5*', isBroadcasted: true, srcA: { row: 1, col: 0, broadcasted: true } },
      { row: 1, col: 1, depth: 0, flatIndex: 4, value: 0, displayText: '0', srcA: { row: 1, col: 1, broadcasted: false } },
      { row: 1, col: 2, depth: 0, flatIndex: 5, value: 1, displayText: '1', isBroadcasted: true, srcA: { row: 1, col: 1, broadcasted: true } },
      { row: 2, col: 0, depth: 0, flatIndex: 6, value: 2, displayText: '2.0', srcA: { row: 2, col: 0, broadcasted: false } },
      { row: 2, col: 1, depth: 0, flatIndex: 7, value: 1, displayText: '1', selected: true, srcA: { row: 2, col: 1, broadcasted: false } },
      { row: 2, col: 2, depth: 0, flatIndex: 8, value: 0, displayText: '0', srcA: { row: 2, col: 1, broadcasted: false } },
    ];
    return {
      operation: 'dataframe',
      shapeA: [3, 3],
      outShape: [3, 3],
      outShapeLabel: '3×3 float32',
      gridA: rawCells,
      gridOut: outCells,
      operator: 'clean',
      ruleStepsVi: [
        '1. Tính trung bình cột số NumRooms: (3 + 2)/2 = 2.5 → điền vào ô NaN.',
        '2. Mã hoá One-Hot cột chữ Alley → 2 cột nhị phân [Pave, NaN] gồm 0 và 1.',
        '3. Xuất thành Tensor số thực float32 sạch không còn NaN hay chuỗi chữ.',
      ],
      ruleStepsEn: [
        '1. Compute numeric column mean (3 + 2)/2 = 2.5 → impute NaN cell.',
        '2. One-Hot encode categorical Alley → binary [Pave, NaN] indicator columns.',
        '3. Convert cleanly to dense float32 Tensor.',
      ],
    };
  }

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

  // 1. Broadcast
  if (spec.operation === 'broadcast' && spec.shapeB) {
    const shapeB = to2DShape(spec.shapeB);
    const gridB: TensorCell[] = [];
    for (let r = 0; r < shapeB[0]; r++) {
      for (let c = 0; c < shapeB[1]; c++) {
        const flat = r * shapeB[1] + c;
        gridB.push({ row: r, col: c, depth: 0, flatIndex: flat, value: Number(flat.toFixed(2)) });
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
      outShapeLabel: `${outRows}×${outCols}`,
      gridA,
      gridB,
      gridOut,
      operator: opSymbol,
      ruleStepsVi: [
        `1. Căn phải kích thước: A(${shapeA[0]}×${shapeA[1]}) và B(${shapeB[0]}×${shapeB[1]}).`,
        `2. Kéo giãn ảo các trục có chiều bằng 1 (ô nét đứt) → cùng shape (${outRows}×${outCols}).`,
        `3. Thực hiện phép ${opSymbol} từng phần tử tương ứng mà không tốn RAM sao chép.`,
      ],
      ruleStepsEn: [
        `1. Right-align shapes: A(${shapeA[0]}×${shapeA[1]}) and B(${shapeB[0]}×${shapeB[1]}).`,
        `2. Virtually stretch singleton axes (dashed cells) → common shape (${outRows}×${outCols}).`,
        `3. Apply elementwise ${opSymbol} with zero memory copy.`,
      ],
    };
  }

  // 2. Concatenation (axis=0 vertical stack vs axis=1 horizontal join)
  if (spec.operation === 'concat') {
    const axis = spec.axis === 1 ? 1 : 0;
    const shapeB: [number, number] = spec.shapeB ? to2DShape(spec.shapeB) : [shapeA[0], shapeA[1]];
    const alignedB: [number, number] =
      axis === 0 ? [shapeB[0], shapeA[1]] : [shapeA[0], shapeB[1]];

    const gridB: TensorCell[] = [];
    for (let r = 0; r < alignedB[0]; r++) {
      for (let c = 0; c < alignedB[1]; c++) {
        const flat = r * alignedB[1] + c;
        gridB.push({ row: r, col: c, depth: 0, flatIndex: flat, value: 10 + flat });
      }
    }

    const outRows = axis === 0 ? shapeA[0] + alignedB[0] : shapeA[0];
    const outCols = axis === 1 ? shapeA[1] + alignedB[1] : shapeA[1];
    const gridOut: TensorCell[] = [];

    for (let r = 0; r < outRows; r++) {
      for (let c = 0; c < outCols; c++) {
        const fromA = axis === 0 ? r < shapeA[0] : c < shapeA[1];
        if (fromA) {
          const orig = gridA[r * shapeA[1] + c];
          gridOut.push({
            row: r,
            col: c,
            depth: 0,
            flatIndex: r * outCols + c,
            value: orig?.value ?? 0,
            sourceTag: 'A',
            srcA: { row: r, col: c, broadcasted: false },
          });
        } else {
          const br = axis === 0 ? r - shapeA[0] : r;
          const bc = axis === 1 ? c - shapeA[1] : c;
          const orig = gridB[br * alignedB[1] + bc];
          gridOut.push({
            row: r,
            col: c,
            depth: 0,
            flatIndex: r * outCols + c,
            value: orig?.value ?? 0,
            sourceTag: 'B',
            isBroadcasted: true,
            srcB: { row: br, col: bc, broadcasted: false },
          });
        }
      }
    }

    return {
      operation: 'concat',
      shapeA,
      shapeB: alignedB,
      outShape: [outRows, outCols],
      outShapeLabel: `${outRows}×${outCols}`,
      gridA,
      gridB,
      gridOut,
      operator: `cat(dim=${axis})`,
      ruleStepsVi: [
        `1. Giữ nguyên kích thước các trục khác, nối trực tiếp dọc trục axis=${axis}.`,
        axis === 0
          ? `2. axis=0 (theo hàng): xếp B dưới A → số hàng tăng từ ${shapeA[0]} thành ${outRows}.`
          : `2. axis=1 (theo cột): ghép B bên phải A → số cột tăng từ ${shapeA[1]} thành ${outCols}.`,
      ],
      ruleStepsEn: [
        `1. Keep non-concat axes equal and join along axis=${axis}.`,
        axis === 0
          ? `2. axis=0 (rows): stacks B below A → rows grow from ${shapeA[0]} to ${outRows}.`
          : `2. axis=1 (cols): appends B right of A → cols grow from ${shapeA[1]} to ${outCols}.`,
      ],
    };
  }

  // 3. Axis Reduction (sum / mean along axis=0 or axis=1 + keepdims toggle)
  if (spec.operation === 'reduce') {
    const axis = spec.axis === 1 ? 1 : 0;
    const keepdims = spec.keepdims ?? true;
    const fnName = spec.reduceFn ?? 'sum';
    const outShape: [number, number] = axis === 0 ? [1, shapeA[1]] : [shapeA[0], 1];
    const gridOut: TensorCell[] = [];

    if (axis === 0) {
      for (let c = 0; c < shapeA[1]; c++) {
        let acc = 0;
        for (let r = 0; r < shapeA[0]; r++) acc += gridA[r * shapeA[1] + c].value;
        const val = fnName === 'mean' ? acc / shapeA[0] : acc;
        gridOut.push({
          row: 0,
          col: c,
          depth: 0,
          flatIndex: c,
          value: Number(val.toFixed(2)),
          srcA: { row: 0, col: c, broadcasted: false },
        });
      }
    } else {
      for (let r = 0; r < shapeA[0]; r++) {
        let acc = 0;
        for (let c = 0; c < shapeA[1]; c++) acc += gridA[r * shapeA[1] + c].value;
        const val = fnName === 'mean' ? acc / shapeA[1] : acc;
        gridOut.push({
          row: r,
          col: 0,
          depth: 0,
          flatIndex: r,
          value: Number(val.toFixed(2)),
          srcA: { row: r, col: 0, broadcasted: false },
        });
      }
    }

    const shapeLabel = keepdims
      ? `(${outShape[0]}, ${outShape[1]}) [keepdims=True]`
      : `(${axis === 0 ? shapeA[1] : shapeA[0]},) [1D Vector]`;

    return {
      operation: 'reduce',
      shapeA,
      outShape,
      outShapeLabel: shapeLabel,
      gridA,
      gridOut,
      operator: `${fnName}(axis=${axis})`,
      ruleStepsVi: [
        axis === 0
          ? `1. Gộp dọc từng CỘT (axis=0, nén ${shapeA[0]} hàng thành 1 bằng phép ${fnName}).`
          : `1. Gộp ngang từng HÀNG (axis=1, nén ${shapeA[1]} cột thành 1 bằng phép ${fnName}).`,
        keepdims
          ? `2. keepdims=True giữ nguyên bậc 2D ${shapeLabel} → sẵn sàng chia ngược lại cho A qua Broadcasting!`
          : `2. keepdims=False xoá trục bị nén thành vector 1D ${shapeLabel}.`,
      ],
      ruleStepsEn: [
        axis === 0
          ? `1. Collapse rows down each COLUMN (axis=0 via ${fnName}).`
          : `1. Collapse columns across each ROW (axis=1 via ${fnName}).`,
        keepdims
          ? `2. keepdims=True preserves 2D rank ${shapeLabel} → directly broadcastable back against A!`
          : `2. keepdims=False drops the reduced axis into 1D vector ${shapeLabel}.`,
      ],
    };
  }

  // 4. Transpose A.T
  if (spec.operation === 'transpose') {
    const outShape: [number, number] = [shapeA[1], shapeA[0]];
    const gridOut: TensorCell[] = [];
    for (let r = 0; r < outShape[0]; r++) {
      for (let c = 0; c < outShape[1]; c++) {
        const orig = gridA[c * shapeA[1] + r];
        gridOut.push({
          row: r,
          col: c,
          depth: 0,
          flatIndex: orig.flatIndex,
          value: orig.value,
          srcA: { row: c, col: r, broadcasted: false },
        });
      }
    }
    return {
      operation: 'transpose',
      shapeA,
      outShape,
      outShapeLabel: `${outShape[0]}×${outShape[1]}`,
      gridA,
      gridOut,
      operator: 'Aᵀ',
      ruleStepsVi: [
        `1. Đổi chỗ chỉ số hàng và cột: Aᵀ[j, i] = A[i, j].`,
        `2. Kích thước (${shapeA[0]}×${shapeA[1]}) chuyển thành (${outShape[0]}×${outShape[1]}).`,
      ],
      ruleStepsEn: [
        `1. Swap row and column coordinates: Aᵀ[j, i] = A[i, j].`,
        `2. Shape (${shapeA[0]}×${shapeA[1]}) becomes (${outShape[0]}×${outShape[1]}).`,
      ],
    };
  }

  // 5. Matrix Multiplication A @ B
  if (spec.operation === 'matmul') {
    const rawB = spec.shapeB ? to2DShape(spec.shapeB) : [shapeA[1], 2];
    const shapeB: [number, number] = [shapeA[1], rawB[1]];
    const gridB: TensorCell[] = [];
    for (let r = 0; r < shapeB[0]; r++) {
      for (let c = 0; c < shapeB[1]; c++) {
        const flat = r * shapeB[1] + c;
        gridB.push({ row: r, col: c, depth: 0, flatIndex: flat, value: flat + 1 });
      }
    }
    const commonK = shapeA[1];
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
          srcA: { row: r, col: 0, broadcasted: false },
          srcB: { row: 0, col: c, broadcasted: false },
        });
      }
    }
    return {
      operation: 'matmul',
      shapeA,
      shapeB,
      outShape: [shapeA[0], shapeB[1]],
      outShapeLabel: `${shapeA[0]}×${shapeB[1]}`,
      gridA,
      gridB,
      gridOut,
      operator: '@',
      ruleStepsVi: [
        `1. Kiểm tra chiều trong khớp nhau: A(${shapeA[0]}×${shapeA[1]}) @ B(${shapeB[0]}×${shapeB[1]}) → Out(${shapeA[0]}×${shapeB[1]}).`,
        `2. Ô Out[i, j] = tích vô hướng nguyên HÀNG i của A nhân với CỘT j của B.`,
      ],
      ruleStepsEn: [
        `1. Inner dimensions match: A(${shapeA[0]}×${shapeA[1]}) @ B(${shapeB[0]}×${shapeB[1]}) → Out(${shapeA[0]}×${shapeB[1]}).`,
        `2. Cell Out[i, j] = dot product of ROW i of A with COLUMN j of B.`,
      ],
    };
  }

  // 6. In-Place Memory Update (Y[:] = Y + X)
  if (spec.operation === 'inplace') {
    const gridB: TensorCell[] = gridA.map((c) => ({ ...c, value: 1 }));
    const gridOut: TensorCell[] = gridA.map((c) => ({
      ...c,
      value: Number((c.value + 1).toFixed(2)),
      srcA: { row: c.row, col: c.col, broadcasted: false },
      srcB: { row: c.row, col: c.col, broadcasted: false },
    }));
    return {
      operation: 'inplace',
      shapeA,
      shapeB: shapeA,
      outShape: shapeA,
      outShapeLabel: `${shapeA[0]}×${shapeA[1]} @0x7F10 (Same ID!)`,
      gridA,
      gridB,
      gridOut,
      operator: '+=',
      ruleStepsVi: [
        '1. Phép gán thông thường Y = Y + X tạo vùng RAM mới @0x9B40 (tốn gấp đôi bộ nhớ đỉnh).',
        '2. Phép tại chỗ Y[:] = Y + X hoặc Y += X ghi đè trực tiếp ngay trên địa chỉ cũ @0x7F10 (id(Y) không đổi!).',
      ],
      ruleStepsEn: [
        '1. Standard Y = Y + X allocates a brand-new buffer @0x9B40 (doubling peak memory).',
        '2. In-place Y[:] = Y + X or Y += X overwrites @0x7F10 directly (id(Y) unchanged!).',
      ],
    };
  }

  // 7. Slicing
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
      outShapeLabel: `${outRows}×${outCols} (View)`,
      gridA: markedA,
      gridOut,
      operator: `[${spec.sliceSpec ?? ':'}]`,
      ruleStepsVi: [
        `1. Cắt hàng [${r0}:${r1}) và cột [${c0}:${c1}) từ Tensor gốc (${shapeA[0]}×${shapeA[1]}).`,
        '2. Các ô sáng viền xanh nằm trong lát cắt view (dùng chung địa chỉ #offset với bản gốc).',
      ],
      ruleStepsEn: [
        `1. Slice rows [${r0}:${r1}) and cols [${c0}:${c1}) from source (${shapeA[0]}×${shapeA[1]}).`,
        '2. Highlighted cells form a zero-copy view sharing original #offset addresses.',
      ],
    };
  }

  // 8. Default: Reshape / Create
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
        srcA: srcCell ? { row: srcCell.row, col: srcCell.col, broadcasted: false } : undefined,
      });
    }
  }

  return {
    operation: spec.operation,
    shapeA,
    outShape,
    outShapeLabel: `${outShape[0]}×${outShape[1]}`,
    gridA,
    gridOut,
    operator: 'reshape',
    ruleStepsVi: [
      `1. Tổng số phần tử giữ nguyên (${totalA} phần tử liên tục #0..#${totalA - 1}).`,
      `2. Sắp xếp lại thành ${outShape[0]} hàng × ${outShape[1]} cột (stride hàng = ${outShape[1]}, stride cột = 1).`,
    ],
    ruleStepsEn: [
      `1. Element count unchanged (${totalA} contiguous items #0..#${totalA - 1}).`,
      `2. Reindexed as ${outShape[0]} rows × ${outShape[1]} cols (row stride = ${outShape[1]}, col stride = 1).`,
    ],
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
  detachedNodeId?: string | null,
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
    const isDetached = detachedNodeId === id;

    if (node.type === 'ConstantNode') {
      const val = Number((node as unknown as { value: unknown }).value);
      nodes.push({ id, label: Number(val.toFixed(3)).toString(), kind: 'const', depth: 0, value: val, grad: 0 });
      return {
        id,
        value: val,
        depth: 0,
        backprop: (g) => {
          if (!isDetached) addGrad(id, g);
        },
      };
    }

    if (node.type === 'SymbolNode') {
      const name = (node as unknown as { name: string }).name;
      const isConst = name in BUILTIN_NUMERIC && !(name in scope);
      const val = name in scope ? scope[name] : BUILTIN_NUMERIC[name] ?? 1;
      nodes.push({ id, label: name, kind: isConst ? 'const' : 'input', depth: 0, value: val, grad: 0 });
      return {
        id,
        value: val,
        depth: 0,
        backprop: (g) => {
          if (!isDetached) addGrad(id, g);
        },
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
            if (!isDetached) a.backprop(g * sign);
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
          if (!isDetached) {
            left.backprop(g * dLeft);
            right.backprop(g * dRight);
          }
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
          du = 1 / Math.cos(u) ** 2;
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
          if (!isDetached) arg.backprop(g * du);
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
