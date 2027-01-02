import type { MarginNote } from '../storage/learning-store';
import type { LanguageCode } from '../types/settings';
import { normalizeD2LLatex } from '../extractor/latex-normalizer';
import { inferPythonLineShapes } from './tensor-shape-inlay';

/**
 * Compiles a 1-page Markdown Study Cheat-Sheet from the active d2l.ai chapter DOM:
 * - Section outline
 * - All display equations (lossless KaTeX/MathJax)
 * - Inferred key tensor shapes from Python code blocks
 * - User's persistent inline Margin Notes
 */
export function buildChapterCheatSheetMarkdown(
  doc: Document,
  pageUrl: string,
  marginNotes: MarginNote[],
  lang: LanguageCode,
): string {
  const title =
    doc.querySelector('h1.title, main h1')?.textContent?.trim() ??
    doc.title ??
    'D2L Chapter';

  const lines: string[] = [
    `# ${title} — Cheat-Sheet`,
    '',
    `- Source: ${pageUrl}`,
    `- Generated: ${new Date().toISOString().slice(0, 10)}`,
    '',
  ];

  // 1. Key Sections & Display Equations
  lines.push(lang === 'vi' ? '## 1. Công thức Cốt lõi theo Mục' : '## 1. Core Equations by Section');
  lines.push('');

  const sections = Array.from(doc.querySelectorAll<HTMLElement>('section.level2, section.level3'));
  const seenLatex = new Set<string>();
  let eqTotal = 0;

  for (const sec of sections) {
    const h = sec.querySelector(':scope > h2, :scope > h3');
    if (!h) continue;
    const clone = h.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.d2l-mk-topic-chip, .d2l-mk-ex-badge').forEach((n) => n.remove());
    const secTitle = (clone.textContent ?? '').trim();
    if (!secTitle || /\b(summary|exercises|references)\b/i.test(secTitle)) continue;

    const eqs = Array.from(sec.querySelectorAll<HTMLElement>('[data-d2l-tex][data-d2l-display="true"]'))
      .map((el) => normalizeD2LLatex(el.dataset.d2lTex ?? '', 'cs', true).cleanLatex)
      .filter((tex) => tex.length > 2 && !seenLatex.has(tex));

    if (eqs.length > 0) {
      lines.push(`### ${secTitle}`);
      for (const tex of eqs.slice(0, 6)) {
        seenLatex.add(tex);
        eqTotal++;
        lines.push(`$$${tex}$$`);
      }
      lines.push('');
    }
  }

  if (eqTotal === 0) {
    lines.push(
      lang === 'vi'
        ? '_Chương này chủ yếu là thực hành code Tensor (không có phương trình hiển thị riêng)._'
        : '_This chapter focuses on tensor code manipulation without standalone display equations._',
    );
    lines.push('');
  }

  // 2. Key Inferred Tensor Shapes from active Python code blocks
  const env = new Map<string, string[]>();
  const shapeSummary: string[] = [];
  const codeBlocks = Array.from(
    doc.querySelectorAll<HTMLElement>('pre.sourceCode.python code, pre.python code'),
  );
  for (const cb of codeBlocks.slice(0, 20)) {
    const panel = cb.closest('.tab-pane');
    if (panel && !panel.classList.contains('active')) continue;
    const raw = (cb.textContent ?? '').trim();
    const inferred = inferPythonLineShapes(raw, env);
    for (const inf of inferred) {
      const entry = `- \`${inf.varName}\` ${inf.annotation.replace(/^#\s*/, '')}`;
      if (!shapeSummary.includes(entry)) shapeSummary.push(entry);
    }
  }

  if (shapeSummary.length > 0) {
    lines.push(lang === 'vi' ? '## 2. Luồng Tensor Shape Chính' : '## 2. Key Tensor Shape Flow');
    lines.push('');
    lines.push(...shapeSummary.slice(0, 16));
    lines.push('');
  }

  // 3. Personal Margin Notes
  if (marginNotes.length > 0) {
    lines.push(lang === 'vi' ? '## 3. Ghi chú Cá nhân trong Chương' : '## 3. Personal Margin Notes');
    lines.push('');
    for (const n of marginNotes) {
      lines.push(`- > "${n.quoteText.slice(0, 120)}"`);
      lines.push(`  - **Note:** ${n.noteText}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
