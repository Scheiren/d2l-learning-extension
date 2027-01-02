import type { SavedVisualNote } from '../storage/store';
import type { LanguageCode } from '../types/settings';

export type FsrsRating = 1 | 2 | 3 | 4; // 1=Again, 2=Hard, 3=Good, 4=Easy

export type RecallCardKind = 'cloze' | 'intuition' | 'code-map';

export interface RecallCard {
  id: string;
  noteId: string;
  pageUrl: string;
  pageTitle: string;
  kind: RecallCardKind;
  frontVi: string;
  frontEn: string;
  frontLatex?: string;
  backVi: string;
  backEn: string;
  backLatex?: string;
  // FSRS-4.5 state
  stability: number; // days until retrievability drops to 90%
  difficulty: number; // [1, 10]
  reps: number;
  lapses: number;
  lastReviewAt: number;
  dueAt: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Compact FSRS-4.5 default weights (w0..w4 initial stability, w5..w8 difficulty/decay)
const W_INIT_S = [0.4, 0.9, 2.4, 5.8];
const DESIRED_RETENTION = 0.9;

export function computeRetrievability(card: RecallCard, now = Date.now()): number {
  if (card.reps === 0 || card.stability <= 0) return 0;
  const elapsedDays = Math.max(0, (now - card.lastReviewAt) / DAY_MS);
  // FSRS forgetting curve: R(t, S) = (1 + t / (9 * S))^(-1)
  return Math.pow(1 + elapsedDays / (9 * card.stability), -1);
}

export function scheduleFsrsCard(
  card: RecallCard,
  rating: FsrsRating,
  now = Date.now(),
): RecallCard {
  let stability = card.stability;
  let difficulty = card.difficulty;
  let reps = card.reps;
  let lapses = card.lapses;

  if (reps === 0) {
    stability = W_INIT_S[rating - 1];
    difficulty = Math.min(10, Math.max(1, 5.2 - (rating - 3) * 1.15));
    reps = 1;
    if (rating === 1) lapses += 1;
  } else {
    const r = computeRetrievability(card, now);
    // Update difficulty with mean reversion toward 5
    const nextD = difficulty - 0.65 * (rating - 3);
    difficulty = Math.min(10, Math.max(1, 0.9 * nextD + 0.1 * 5));

    if (rating === 1) {
      // Lapse: shrink stability smoothly instead of resetting to 0
      stability = Math.max(0.25, 0.35 * Math.pow(stability, 0.5) * Math.exp(0.2 * (1 - r)));
      lapses += 1;
    } else {
      const hardPenalty = rating === 2 ? 0.65 : 1.0;
      const easyBonus = rating === 4 ? 1.35 : 1.0;
      const gain =
        Math.exp(0.85) *
        (11 - difficulty) *
        Math.pow(Math.max(0.1, stability), -0.18) *
        (Math.exp(0.95 * (1 - r)) - 1) *
        hardPenalty *
        easyBonus;
      stability = Math.max(0.4, stability * (1 + Math.max(0.15, gain)));
      reps += 1;
    }
  }

  // Exact interval solving R(I, S) = DESIRED_RETENTION => I = 9 * S * (1/R - 1)
  const intervalDays =
    rating === 1
      ? 0.01 // ~15 minutes re-test for forgotten card
      : Math.max(0.5, Math.min(365, 9 * stability * (1 / DESIRED_RETENTION - 1)));

  return {
    ...card,
    stability: Number(stability.toFixed(3)),
    difficulty: Number(difficulty.toFixed(3)),
    reps,
    lapses,
    lastReviewAt: now,
    dueAt: now + Math.round(intervalDays * DAY_MS),
  };
}

function extractBalancedBraces(src: string, openIdx: number): { content: string; endIdx: number } | null {
  if (src[openIdx] !== '{') return null;
  let depth = 0;
  for (let i = openIdx; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return { content: src.slice(openIdx + 1, i), endIdx: i };
    }
  }
  return null;
}

/**
 * Masks a meaningful sub-expression in a LaTeX equation for atomic Cloze recall
 * instead of testing the entire equation as a rote block.
 */
export function buildFormulaCloze(cleanLatex: string): {
  maskedLatex: string;
  answer: string;
} {
  const s = cleanLatex.trim();
  // Priority 1: mask denominator of a balanced \frac{num}{den} (supports nested braces like \sqrt{d_k})
  const fracIdx = s.indexOf('\\frac');
  if (fracIdx !== -1) {
    let cur = fracIdx + 5;
    while (s[cur] === ' ') cur++;
    const num = extractBalancedBraces(s, cur);
    if (num) {
      cur = num.endIdx + 1;
      while (s[cur] === ' ') cur++;
      const den = extractBalancedBraces(s, cur);
      if (den) {
        const maskedLatex = `${s.slice(0, fracIdx)}\\frac{${num.content}}{\\color{#f92672}{\\boxed{?}}}${s.slice(den.endIdx + 1)}`;
        return { maskedLatex, answer: den.content };
      }
    }
  }
  // Priority 2: mask RHS after top-level '='
  const eqIdx = s.indexOf('=');
  if (eqIdx > 0 && eqIdx < s.length - 2) {
    const lhs = s.slice(0, eqIdx).trim();
    const rhs = s.slice(eqIdx + 1).trim();
    return {
      maskedLatex: `${lhs} = \\color{#f92672}{\\boxed{?}}`,
      answer: rhs,
    };
  }
  return {
    maskedLatex: `\\color{#f92672}{\\boxed{?}}`,
    answer: s,
  };
}

/**
 * Generates up to 3 atomic STEM active-recall cards from a saved visual note:
 * 1. Formula Cloze (missing key term)
 * 2. Core Intuition / Boundary behavior
 * 3. Math-to-PyTorch Code mapping
 */
export function generateRecallCardsFromNote(
  note: SavedVisualNote,
  now = Date.now(),
): RecallCard[] {
  const cards: RecallCard[] = [];
  const base = {
    noteId: note.id,
    pageUrl: note.pageUrl,
    pageTitle: note.pageTitle,
    stability: 0,
    difficulty: 5,
    reps: 0,
    lapses: 0,
    lastReviewAt: 0,
    dueAt: now,
  };

  // Card 1: Formula Cloze (from first formula or plot series latex)
  const rawTex =
    note.selection.formulas[0]?.cleanLatex ??
    note.spec.plot?.series[0]?.latex ??
    '';
  if (rawTex && rawTex.length >= 4) {
    const { maskedLatex, answer } = buildFormulaCloze(rawTex);
    cards.push({
      ...base,
      id: `${note.id}-cloze`,
      kind: 'cloze',
      frontVi: `[Điền khuyết công thức] ${note.spec.titleVi}: Thành phần trong ô [?] là gì?`,
      frontEn: `[Formula Cloze] ${note.spec.titleEn}: What belongs in [?]?`,
      frontLatex: maskedLatex,
      backVi: `Đáp án: ${answer}. ${note.spec.clarity?.intuitionVi ?? note.spec.summaryVi}`,
      backEn: `Answer: ${answer}. ${note.spec.clarity?.intuitionEn ?? note.spec.summaryEn}`,
      backLatex: rawTex,
    });
  }

  // Card 2: Core Intuition / Mental Model
  const intVi = note.spec.clarity?.intuitionVi ?? note.spec.summaryVi;
  const intEn = note.spec.clarity?.intuitionEn ?? note.spec.summaryEn;
  cards.push({
    ...base,
    id: `${note.id}-intuition`,
    kind: 'intuition',
    frontVi: `[Bản chất trực quan] Hãy giải thích vai trò và điều kiện biên của "${note.spec.titleVi}"?`,
    frontEn: `[Core Intuition] Explain the core mechanism and boundary behavior of "${note.spec.titleEn}"?`,
    backVi: intVi,
    backEn: intEn,
  });

  // Card 3: Math-to-PyTorch Code Mapping
  const sym = note.spec.table.symbols.find(
    (s) => s.codeEquiv && s.codeEquiv !== 'd2l.ai',
  );
  if (sym) {
    cards.push({
      ...base,
      id: `${note.id}-codemap`,
      kind: 'code-map',
      frontVi: `[Toán → Code] Ký hiệu / khái niệm dưới đây (${sym.meaningVi}) viết bằng PyTorch/NumPy như thế nào và có shape/miền nào?`,
      frontEn: `[Math → Code] How is this symbol (${sym.meaningEn}) written in PyTorch/NumPy and what is its shape/domain?`,
      frontLatex: sym.symbolLatex,
      backVi: `Code: ${sym.codeEquiv} | Shape/Miền: ${sym.shapeOrDomain}`,
      backEn: `Code: ${sym.codeEquiv} | Shape/Domain: ${sym.shapeOrDomain}`,
    });
  }

  return cards;
}

export function getDueRecallCards(cards: RecallCard[], now = Date.now()): RecallCard[] {
  return cards
    .filter((c) => c.dueAt <= now)
    .sort((a, b) => a.dueAt - b.dueAt);
}

/**
 * Exports RecallCards as Anki-ready TSV (tab-separated) with native MathJax \( ... \) delimiters.
 */
export function exportCardsToAnkiTsv(
  cards: RecallCard[],
  lang: LanguageCode,
): string {
  const esc = (s: string) => s.replace(/\t/g, ' ').replace(/\r?\n/g, '<br>');
  const lines = [
    '#separator:tab',
    '#html:true',
    '#tags column:3',
  ];
  for (const c of cards) {
    const frontTxt = lang === 'vi' ? c.frontVi : c.frontEn;
    const backTxt = lang === 'vi' ? c.backVi : c.backEn;
    const front = c.frontLatex ? `${esc(frontTxt)}<br>\\(${esc(c.frontLatex)}\\)` : esc(frontTxt);
    const back = c.backLatex ? `${esc(backTxt)}<br>\\(${esc(c.backLatex)}\\)` : esc(backTxt);
    const tag = `d2l_${c.kind.replace('-', '_')}`;
    lines.push(`${front}\t${back}\t${tag}`);
  }
  return lines.join('\n');
}

/**
 * Exports SavedVisualNotes as an Obsidian-compatible Markdown study notebook.
 */
export function exportNotesToObsidianMd(
  notes: SavedVisualNote[],
  lang: LanguageCode,
): string {
  const out: string[] = [
    `# D2L Monokai Study Notebook`,
    '',
    `> Exported ${notes.length} visual notes from Dive into Deep Learning (d2l.ai)`,
    '',
  ];
  for (const n of notes) {
    const title = lang === 'vi' ? n.spec.titleVi : n.spec.titleEn;
    const summary = lang === 'vi' ? n.spec.summaryVi : n.spec.summaryEn;
    const intuition =
      lang === 'vi' ? n.spec.clarity?.intuitionVi : n.spec.clarity?.intuitionEn;
    out.push(`## ${title}`);
    out.push(`- Source: [${n.pageTitle}](${n.pageUrl})`);
    out.push(`- Summary: ${summary}`);
    if (intuition) out.push(`- Intuition: ${intuition}`);
    if (n.selection.formulas.length > 0) {
      out.push('');
      for (const f of n.selection.formulas.slice(0, 4)) {
        out.push(`$$${f.cleanLatex}$$`);
      }
    }
    if (n.spec.table.symbols.length > 0) {
      out.push('');
      out.push('| Symbol | Meaning | Shape / Domain | Code |');
      out.push('| --- | --- | --- | --- |');
      for (const s of n.spec.table.symbols) {
        out.push(
          `| $${s.symbolLatex}$ | ${lang === 'vi' ? s.meaningVi : s.meaningEn} | ${s.shapeOrDomain} | \`${s.codeEquiv}\` |`,
        );
      }
    }
    out.push('');
    out.push('---');
    out.push('');
  }
  return out.join('\n');
}
