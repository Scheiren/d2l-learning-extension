import { describe, expect, it } from 'vitest';
import {
  buildLiveComputationGraph,
  simulateTensorOperation,
} from '../../src/engine/tensor-sim';

describe('Tensor Broadcasting & Live Reverse-Mode Autograd Simulator', () => {
  it('simulates (3, 1) + (1, 2) -> (3, 2) broadcasting with exact cell provenance', () => {
    const sim = simulateTensorOperation(
      {
        operation: 'broadcast',
        shapeA: [3, 1],
        shapeB: [1, 2],
        operator: '+',
        captionVi: '',
        captionEn: '',
      },
      { scale: 1, shift: 0 },
    );

    expect(sim.outShape).toEqual([3, 2]);
    expect(sim.gridOut).toHaveLength(6);

    // Cell (2, 1): a[2,0] = 2, b[0,1] = 1 -> 3, broadcasted on both A (col 1->0) and B (row 2->0)
    const c21 = sim.gridOut.find((c) => c.row === 2 && c.col === 1)!;
    expect(c21.value).toBe(3);
    expect(c21.srcA).toEqual({ row: 2, col: 0, broadcasted: true });
    expect(c21.srcB).toEqual({ row: 0, col: 1, broadcasted: true });
  });

  it('simulates reshape (12,) -> (3, 4) preserving flat memory offset 0..11', () => {
    const sim = simulateTensorOperation(
      {
        operation: 'reshape',
        shapeA: [12],
        targetShape: [3, 4],
        captionVi: '',
        captionEn: '',
      },
      { scale: 1, shift: 0 },
    );
    expect(sim.outShape).toEqual([3, 4]);
    const cell = sim.gridOut.find((c) => c.row === 1 && c.col === 2)!;
    expect(cell.flatIndex).toBe(6); // 1 * 4 + 2 = 6
  });

  it('computes exact Forward values and Reverse-Mode Autograd gradients on Computation Graph', () => {
    // L(w) = 3 * w^2 - 4 * w + 2 at w = 1 -> L(1) = 1, dL/dw = 6(1) - 4 = 2
    const dag = buildLiveComputationGraph('3 * w^2 - 4 * w + 2', 'w', { w: 1 });
    const outNode = dag.nodes.find((n) => n.id === dag.outputNodeId)!;
    const varNodes = dag.nodes.filter((n) => n.kind === 'input' && n.label === 'w');

    expect(outNode.value).toBeCloseTo(1, 6);
    expect(dag.totalInputGradient).toBeCloseTo(2, 5);
    expect(varNodes.length).toBeGreaterThanOrEqual(1);
  });
});
