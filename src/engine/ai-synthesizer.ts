import type { SelectionBundle } from '../types/selection';
import type { ExtensionSettings } from '../types/settings';
import { VisualSpecSchema, type VisualSpec } from '../types/visual-spec';
import {
  buildVisualSpecFromSelection,
  latexToMathJs,
  tryParseMathAst,
} from './math-ast';

export type AISettingsSlice = Pick<
  ExtensionSettings,
  'aiProvider' | 'geminiApiKey' | 'geminiModel' | 'ollamaBaseUrl' | 'ollamaModel'
>;

function extractJsonObject(raw: string): string {
  const trimmed = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export function parseAndVerifyAiVisualSpec(
  rawText: string,
  fallback: VisualSpec,
  badge: 'gemini-ai' | 'ollama-ai',
): VisualSpec {
  try {
    const parsed = JSON.parse(extractJsonObject(rawText)) as Record<string, unknown>;
    parsed.sourceBadge = badge;

    // Repair / verify any AI-generated plot expressions against our safe MathJS AST
    if (parsed.plot && typeof parsed.plot === 'object') {
      const plotObj = parsed.plot as {
        series?: Array<{ mathExpr?: string; latex?: string }>;
      };
      if (Array.isArray(plotObj.series)) {
        plotObj.series = plotObj.series
          .map((s) => {
            const candidate = s.mathExpr ?? s.latex ?? '';
            if (tryParseMathAst(candidate)) return s;
            const converted = latexToMathJs(candidate);
            if (tryParseMathAst(converted)) {
              return { ...s, mathExpr: converted };
            }
            return null;
          })
          .filter((s): s is NonNullable<typeof s> => s !== null);
      }
      if (!plotObj.series || plotObj.series.length === 0) {
        parsed.plot = fallback.plot;
      }
    }

    const check = VisualSpecSchema.safeParse(parsed);
    if (check.success) {
      return check.data;
    }

    // Partial merge fallback so rich AI explanations/tables/diagrams survive minor schema gaps
    const merged: VisualSpec = {
      ...fallback,
      titleVi: typeof parsed.titleVi === 'string' && parsed.titleVi ? parsed.titleVi : fallback.titleVi,
      titleEn: typeof parsed.titleEn === 'string' && parsed.titleEn ? parsed.titleEn : fallback.titleEn,
      summaryVi:
        typeof parsed.summaryVi === 'string' && parsed.summaryVi ? parsed.summaryVi : fallback.summaryVi,
      summaryEn:
        typeof parsed.summaryEn === 'string' && parsed.summaryEn ? parsed.summaryEn : fallback.summaryEn,
      sourceBadge: badge,
    };
    return merged;
  } catch {
    return fallback;
  }
}

function buildStructuredPrompt(bundle: SelectionBundle, seedSpec: VisualSpec): string {
  const formulasText = bundle.formulas
    .map((f, i) => `Eq ${i + 1}: ${f.cleanLatex}`)
    .join('\n');
  const codeText = bundle.codeSnippets.slice(0, 2).join('\n---\n');

  return `You are an expert Deep Learning educator for Dive into Deep Learning (d2l.ai).
Given the student's selected content from d2l.ai, return ONLY a valid JSON object matching the exact VisualSpec v2 schema of the seed below.
STRICT PEDAGOGICAL RULES:
1. NEVER invent an unrelated dummy curve (such as w*x^2) if the topic is purely structural/memory/code-based. For structural topics, omit "plot" and set "availableTabs": ["diagram", "table"].
2. Fill "clarity" with crystal-clear 1-sentence intuition (intuitionVi, intuitionEn) and a concrete interactive tip (interactiveTipVi, interactiveTipEn).
3. If plotting a real mathematical formula, use valid MathJS expressions (+, -, *, /, ^, exp, log, sin, cos, tanh, sqrt, abs, sigmoid, relu, gelu) and provide semantic xLabelVi/xLabelEn and yLabelVi/yLabelEn.
4. For Mermaid diagrams, use flowchart LR with quoted labels like A["Input Tensor"] --> B["Output"] and NO HTML tags.

Selected Mode: ${bundle.mode}
Section: ${bundle.sectionTitle}
Formulas:
${formulasText || '(Topic selection without standalone formula)'}

Context Prose:
${bundle.proseContext.slice(0, 700)}

Python Code Cell:
${codeText.slice(0, 500)}

Seed VisualSpec JSON (keep exact keys and valid types, enrich clarity & accuracy):
${JSON.stringify(seedSpec)}`;
}

export async function detectOllamaModels(
  baseUrl = 'http://localhost:11434',
  fetchImpl: typeof fetch = fetch,
): Promise<string[]> {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const res = await fetchImpl(`${cleanBase}/api/tags`, {
    method: 'GET',
  });
  if (!res.ok) {
    throw new Error(`Ollama returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as { models?: Array<{ name?: string }> };
  return (data.models ?? [])
    .map((m) => m.name ?? '')
    .filter((name) => name.length > 0);
}

export async function synthesizeVisualSpecWithAI(
  bundle: SelectionBundle,
  settings: AISettingsSlice,
  fetchImpl: typeof fetch = fetch,
): Promise<VisualSpec> {
  const fallback = buildVisualSpecFromSelection(bundle);
  if (settings.aiProvider === 'none') {
    return fallback;
  }

  const prompt = buildStructuredPrompt(bundle, fallback);

  if (settings.aiProvider === 'gemini') {
    if (!settings.geminiApiKey.trim()) {
      throw new Error('Missing Gemini API Key');
    }
    const model = settings.geminiModel.trim() || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.geminiApiKey.trim())}`;
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      }),
    });
    if (!res.ok) {
      throw new Error(`Gemini API HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    return parseAndVerifyAiVisualSpec(rawText, fallback, 'gemini-ai');
  }

  // Local Ollama provider
  const cleanBase = (settings.ollamaBaseUrl || 'http://localhost:11434').replace(/\/+$/, '');
  const res = await fetchImpl(`${cleanBase}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: settings.ollamaModel.trim() || 'qwen2.5:7b',
      stream: false,
      format: 'json',
      options: { temperature: 0.2 },
      messages: [
        {
          role: 'system',
          content:
            'Return strictly valid JSON matching the requested VisualSpec schema. Never output markdown fences.',
        },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok) {
    if (res.status === 403) {
      throw new Error(
        'Ollama HTTP 403 (CORS origin blocked). Run: setx OLLAMA_ORIGINS "*" and restart Ollama.',
      );
    }
    throw new Error(`Local Ollama HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    message?: { content?: string };
    response?: string;
  };
  const rawText = json.message?.content ?? json.response ?? '';
  return parseAndVerifyAiVisualSpec(rawText, fallback, 'ollama-ai');
}
