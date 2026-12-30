import { describe, expect, it, vi } from 'vitest';
import {
  detectOllamaModels,
  parseAndVerifyAiVisualSpec,
  synthesizeVisualSpecWithAI,
} from '../../src/engine/ai-synthesizer';
import { buildVisualSpecFromSelection } from '../../src/engine/math-ast';
import type { SelectionBundle } from '../../src/types/selection';

const SAMPLE_BUNDLE: SelectionBundle = {
  id: 'ai-1',
  mode: 'topic',
  pageUrl: 'https://d2l.ai/chapter_linear-classification/softmax-regression.html',
  pageTitle: '4.1 Softmax Regression',
  sectionTitle: '4.1.2 The Softmax',
  formulas: [
    {
      id: 'eq-sm',
      rawLatex: '\\hat{y}_j = \\frac{\\exp(o_j)}{\\sum_k \\exp(o_k)}',
      cleanLatex: '\\hat{y}_j = \\frac{\\exp(o_j)}{\\sum_k \\exp(o_k)}',
      lhs: '\\hat{y}_j',
      computableRhs: '\\exp(o_j)',
      isDisplay: true,
    },
  ],
  proseContext: 'Softmax transforms logits into non-negative probabilities summing to 1.',
  codeSnippets: ['def softmax(X): X_exp = torch.exp(X); return X_exp / X_exp.sum(1, keepdim=True)'],
  createdAt: Date.now(),
};

describe('Gemini Free Tier & Local Ollama Structured VisualSpec Synthesizer', () => {
  it('sanitizes markdown-fenced JSON from local Ollama and repairs LaTeX inside mathExpr', () => {
    const fallback = buildVisualSpecFromSelection(SAMPLE_BUNDLE);
    const rawLlmOutput =
      '```json\n' +
      JSON.stringify({
        ...fallback,
        titleVi: 'AI Softmax Phân tích sâu',
        titleEn: 'AI Deep Softmax Breakdown',
        plot: {
          kind: '2d',
          xVar: 'x',
          xDomain: [-3, 3],
          series: [
            {
              id: 's1',
              label: 'Softmax 2-class',
              latex: '\\frac{e^x}{e^x + e^0}',
              mathExpr: '\\frac{\\exp(x)}{\\exp(x) + 1}',
              color: '#a6e22e',
            },
          ],
        },
      }) +
      '\n```';

    const verified = parseAndVerifyAiVisualSpec(rawLlmOutput, fallback, 'ollama-ai');
    expect(verified.sourceBadge).toBe('ollama-ai');
    expect(verified.titleVi).toBe('AI Softmax Phân tích sâu');
    expect(verified.plot?.series[0].mathExpr).toBe('(exp(x))/(exp(x) + 1)');
  });

  it('calls Gemini API Free Tier endpoint and returns verified VisualSpec', async () => {
    const fallback = buildVisualSpecFromSelection(SAMPLE_BUNDLE);
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    ...fallback,
                    titleVi: 'Gemini Minh hoạ Softmax',
                    titleEn: 'Gemini Softmax Visualizer',
                  }),
                },
              ],
            },
          },
        ],
      }),
    });

    const spec = await synthesizeVisualSpecWithAI(
      SAMPLE_BUNDLE,
      {
        aiProvider: 'gemini',
        geminiApiKey: 'test-free-key',
        geminiModel: 'gemini-2.5-flash',
        ollamaBaseUrl: 'http://localhost:11434',
        ollamaModel: 'qwen2.5:7b',
      },
      mockFetch as unknown as typeof fetch,
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(String(mockFetch.mock.calls[0][0])).toContain(
      'generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    );
    expect(spec.sourceBadge).toBe('gemini-ai');
    expect(spec.titleVi).toBe('Gemini Minh hoạ Softmax');
  });

  it('detects local Ollama models from /api/tags', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        models: [{ name: 'qwen2.5:7b' }, { name: 'llama3.2:latest' }],
      }),
    });

    const models = await detectOllamaModels(
      'http://localhost:11434',
      mockFetch as unknown as typeof fetch,
    );
    expect(models).toEqual(['qwen2.5:7b', 'llama3.2:latest']);
  });
});
