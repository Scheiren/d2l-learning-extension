import { describe, expect, it } from 'vitest';
import { parsePythonTensorSnippet } from '../../src/extractor/python-tensor-parser';

describe('D2L Python Tensor Snippet Parser', () => {
  it('detects 1D -> 2D reshape operations from ndarray.html code cells', () => {
    const code = `x = torch.arange(12)\nX = x.reshape(3, 4)`;
    const op = parsePythonTensorSnippet(code);
    expect(op).toBeDefined();
    expect(op?.kind).toBe('reshape');
    expect(op?.shapeA).toEqual([12]);
    expect(op?.targetShape).toEqual([3, 4]);
  });

  it('detects broadcasting binary operations like (3, 1) + (1, 2)', () => {
    const code = `a = torch.arange(3).reshape((3, 1))\nb = torch.arange(2).reshape((1, 2))\na + b`;
    const op = parsePythonTensorSnippet(code);
    expect(op).toBeDefined();
    expect(op?.kind).toBe('broadcast');
    expect(op?.shapeA).toEqual([3, 1]);
    expect(op?.shapeB).toEqual([1, 2]);
    expect(op?.operator).toBe('+');
  });

  it('detects tensor slicing expressions like X[1:3, :]', () => {
    const code = `X = torch.arange(12).reshape(3, 4)\nX[1:3, 0:2]`;
    const op = parsePythonTensorSnippet(code);
    expect(op).toBeDefined();
    expect(op?.kind).toBe('slice');
    expect(op?.shapeA).toEqual([3, 4]);
    expect(op?.sliceSpec).toBe('1:3, 0:2');
  });
});
