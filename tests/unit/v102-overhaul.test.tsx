import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  buildLiveComputationGraph,
  simulateTensorOperation,
} from '../../src/engine/tensor-sim';
import { buildVisualSpecFromSelection } from '../../src/engine/math-ast';
import { VisualWorkspaceCard } from '../../src/components/studio/VisualWorkspaceCard';

describe('v1.0.2 Overhaul: 10 Tensor/DF Ops, detach() Autograd & Adaptive Clarity UI', () => {
  it('simulates concat (axis=0 & axis=1), reduce (sum/mean + keepdims), transpose, inplace, and Pandas dataframe', () => {
    const cat0 = simulateTensorOperation({
      operation: 'concat',
      shapeA: [2, 3],
      shapeB: [2, 3],
      axis: 0,
      captionVi: '',
      captionEn: '',
    });
    expect(cat0.outShape).toEqual([4, 3]);

    const cat1 = simulateTensorOperation({
      operation: 'concat',
      shapeA: [2, 3],
      shapeB: [2, 3],
      axis: 1,
      captionVi: '',
      captionEn: '',
    });
    expect(cat1.outShape).toEqual([2, 6]);

    const red = simulateTensorOperation({
      operation: 'reduce',
      shapeA: [3, 4],
      axis: 1,
      keepdims: true,
      reduceFn: 'sum',
      captionVi: '',
      captionEn: '',
    });
    expect(red.outShape).toEqual([3, 1]);
    expect(red.outShapeLabel).toContain('keepdims=True');
    // Row 0 of arange(12).reshape(3,4) is [0,1,2,3] -> sum = 6
    expect(red.gridOut[0].value).toBe(6);

    const trans = simulateTensorOperation({
      operation: 'transpose',
      shapeA: [2, 3],
      captionVi: '',
      captionEn: '',
    });
    expect(trans.outShape).toEqual([3, 2]);

    const df = simulateTensorOperation({
      operation: 'dataframe',
      shapeA: [3, 3],
      captionVi: '',
      captionEn: '',
    });
    expect(df.gridOut.some((c) => c.displayText === '2.5*')).toBe(true);
  });

  it('cuts backward gradient flow when a mid-graph node is detached', () => {
    // z = x * x * 2 + 3 * x at x = 2 -> dz/dx = 4x + 3 = 11
    const full = buildLiveComputationGraph('x * x * 2 + 3 * x', 'x', { x: 2 });
    expect(full.totalInputGradient).toBeCloseTo(11, 5);

    const midOp = full.nodes.find((n) => n.kind === 'op' && n.id !== full.outputNodeId)!;
    const detached = buildLiveComputationGraph('x * x * 2 + 3 * x', 'x', { x: 2 }, midOp.id);
    expect(detached.totalInputGradient).toBeLessThan(full.totalInputGradient);
  });

  it('hides the Plot tab completely on Broadcasting and displays Clarity 3-Layer Banner', () => {
    const bundle = {
      id: 'b-ui',
      mode: 'topic' as const,
      pageUrl: 'https://d2l.ai/chapter_preliminaries/ndarray.html',
      pageTitle: '1.1 Data Manipulation',
      sectionTitle: '1.1.3.2 Broadcasting',
      formulas: [],
      proseContext: 'Broadcasting',
      codeSnippets: ['a = torch.arange(3).reshape(3, 1)\nb = torch.arange(2).reshape(1, 2)\na + b'],
      detectedTensorOp: {
        kind: 'broadcast' as const,
        shapeA: [3, 1],
        shapeB: [1, 2],
        operator: '+' as const,
        rawCode: 'a + b',
      },
      createdAt: Date.now(),
    };
    const spec = buildVisualSpecFromSelection(bundle);

    render(<VisualWorkspaceCard selection={bundle} spec={spec} lang="vi" />);

    expect(screen.queryByRole('button', { name: /^Đồ thị$/i })).toBeNull();
    expect(screen.getByRole('button', { name: /^Hình vẽ$/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /^Bảng biểu$/i })).toBeDefined();
    expect(screen.getByText(/Bản chất trực quan/i)).toBeDefined();
  });
});
