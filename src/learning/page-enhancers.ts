import { normalizeD2LLatex } from '../extractor/latex-normalizer';
import type { SelectionBundle } from '../types/selection';
import type { LanguageCode } from '../types/settings';
import { t } from '../i18n/messages';
import {
  deleteMarginNote,
  getAllChapterProgress,
  listMarginNotes,
  normalizeUrlPath,
  updateChapterProgress,
  type MarginNote,
} from '../storage/learning-store';
import { inferPythonLineShapes } from './tensor-shape-inlay';
import {
  evaluateQuickCheckExpression,
  generateOfflineExerciseHints,
} from './exercise-workbench';

const SHAPE_INLAY_CLASS = 'd2l-mk-shape-inlay';
const SHAPE_TOGGLE_CLASS = 'd2l-mk-shape-toggle';
const EX_BOX_CLASS = 'd2l-mk-ex-workbench';
const MARGIN_NOTE_CLASS = 'd2l-mk-margin-note';
const SIDEBAR_DOT_CLASS = 'd2l-mk-mastery-dot';

/**
 * Attaches flat Monokai inline Tensor Shape inlay comments (# -> (3, 2))
 * onto active Python code blocks on d2l.ai, with a compact per-block toggle.
 */
export function syncInlineTensorShapes(doc: Document, enabled: boolean): void {
  doc.querySelectorAll(`.${SHAPE_INLAY_CLASS}, .${SHAPE_TOGGLE_CLASS}`).forEach((n) => n.remove());
  if (!enabled) return;

  const sharedEnv = new Map<string, string[]>();
  const codeBlocks = Array.from(
    doc.querySelectorAll<HTMLElement>('pre.sourceCode.python > code, pre.python > code'),
  );

  for (const codeEl of codeBlocks) {
    const preEl = codeEl.closest('pre');
    if (!preEl) continue;

    // Pandoc renders each code line as a direct child <span id="cbX-Y">
    const lineSpans = Array.from(codeEl.querySelectorAll<HTMLElement>(':scope > span'));
    const rawCode =
      lineSpans.length > 0
        ? lineSpans.map((sp) => sp.textContent ?? '').join('\n')
        : codeEl.textContent ?? '';

    const inferred = inferPythonLineShapes(rawCode, sharedEnv);
    if (inferred.length === 0) continue;

    const addedInlays: HTMLElement[] = [];

    if (lineSpans.length > 0) {
      for (const item of inferred) {
        const lineEl = lineSpans[item.lineIndex];
        if (!lineEl) continue;
        const hint = doc.createElement('span');
        hint.className = SHAPE_INLAY_CLASS;
        hint.textContent = `  ${item.annotation}`;
        hint.style.cssText =
          'color: #66d9ef; opacity: 0.72; font-style: normal; font-size: 0.9em; user-select: none;';
        lineEl.appendChild(hint);
        addedInlays.push(hint);
      }
    } else {
      // Fallback for plain <pre><code> without line spans (e.g. fixtures)
      const summary = doc.createElement('div');
      summary.className = SHAPE_INLAY_CLASS;
      summary.textContent = inferred.map((x) => `${x.varName} ${x.annotation}`).join('   ');
      summary.style.cssText =
        'margin-top: 6px; padding-top: 5px; border-top: 1px solid #3e3d32; color: #66d9ef; font-size: 11px; font-family: Consolas, monospace; user-select: none;';
      codeEl.appendChild(summary);
      addedInlays.push(summary);
    }

    if (addedInlays.length > 0) {
      preEl.style.position = 'relative';
      const toggle = doc.createElement('button');
      toggle.type = 'button';
      toggle.className = SHAPE_TOGGLE_CLASS;
      toggle.textContent = 'Shapes: ON';
      toggle.style.cssText =
        'position: absolute; top: 6px; right: 38px; padding: 1px 6px; font-size: 10px; font-family: Consolas, monospace; background: #1e1f1c; color: #66d9ef; border: 1px solid #3e3d32; border-radius: 3px; cursor: pointer; z-index: 4;';
      let visible = true;
      toggle.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        visible = !visible;
        toggle.textContent = visible ? 'Shapes: ON' : 'Shapes: OFF';
        toggle.style.color = visible ? '#66d9ef' : '#75715e';
        for (const el of addedInlays) {
          el.style.display = visible ? '' : 'none';
        }
      });
      preEl.appendChild(toggle);
    }
  }
}

/**
 * Enhances D2L's end-of-chapter Exercises section with completion checkboxes,
 * persistent local Scratchpad, Try-in-Studio button, and 3-stage Faded Hints.
 */
export async function syncExerciseWorkbench(
  doc: Document,
  pageUrl: string,
  lang: LanguageCode,
  enabled: boolean,
  onTryInStudio: (bundle: SelectionBundle) => void,
): Promise<void> {
  doc.querySelectorAll(`.${EX_BOX_CLASS}, .d2l-mk-ex-badge`).forEach((n) => n.remove());
  if (!enabled) return;

  const sections = Array.from(doc.querySelectorAll<HTMLElement>('section'));
  const exSec = sections.find((sec) => {
    const h = sec.querySelector(':scope > h2, :scope > h3');
    return h ? /\bexercises\b/i.test(h.textContent ?? '') : false;
  });
  if (!exSec) return;

  // Support both direct <section><ol><li> and Quarto framework-tabbed <div class="tab-pane active"><ol><li>
  const rawItems = Array.from(
    exSec.querySelectorAll<HTMLLIElement>(':scope > ol > li, .tab-pane.active > ol > li'),
  );
  const items =
    rawItems.length > 0
      ? rawItems
      : Array.from(exSec.querySelectorAll<HTMLLIElement>('ol > li')).filter((li) => {
          const pane = li.closest('.tab-pane');
          return (!pane || pane.classList.contains('active')) && !li.parentElement?.closest('li');
        });
  if (items.length === 0) return;

  const pageTitle =
    doc.querySelector('h1.title, main h1')?.textContent?.trim() ?? doc.title;
  const urlPath = normalizeUrlPath(pageUrl);
  const allProgress = await getAllChapterProgress();
  const chapterProg = allProgress[urlPath];
  const solvedSet = new Set<string>(chapterProg?.solvedExercises ?? []);
  const scratchpads: Record<string, string> = { ...(chapterProg?.scratchpads ?? {}) };

  const chapterFormulas = Array.from(
    doc.querySelectorAll<HTMLElement>('[data-d2l-tex][data-d2l-display="true"]'),
  )
    .slice(0, 8)
    .map((el) => normalizeD2LLatex(el.dataset.d2lTex ?? '', 'ex', true));

  const heading = exSec.querySelector<HTMLElement>(':scope > h2, :scope > h3');
  const progressBadge = doc.createElement('span');
  progressBadge.className = 'd2l-mk-ex-badge';
  progressBadge.style.cssText =
    'margin-left: 10px; padding: 2px 7px; font-size: 11px; font-family: Consolas, monospace; background: #1e1f1c; color: #a6e22e; border: 1px solid #3e3d32; border-radius: 3px; vertical-align: middle;';

  const updateBadge = () => {
    progressBadge.textContent = `${t(lang, 'exerciseSolved')}: ${solvedSet.size}/${items.length}`;
  };
  updateBadge();
  heading?.appendChild(progressBadge);

  items.forEach((li, idx) => {
    const exId = `ex-${idx + 1}`;
    const exText = (li.textContent ?? '').trim();
    const localLatex = Array.from(li.querySelectorAll<HTMLElement>('[data-d2l-tex]'))
      .slice(0, 3)
      .map((el) => normalizeD2LLatex(el.dataset.d2lTex ?? '', 'ex-loc', false).cleanLatex)
      .filter((s) => s.length > 3);
    const refEqs = Array.from(li.querySelectorAll<HTMLAnchorElement>('a[href*="#eq-"]'))
      .map((a) => (a.textContent ?? '').trim())
      .filter(Boolean);
    const hints = generateOfflineExerciseHints(
      exText,
      chapterFormulas,
      pageTitle,
      lang,
      localLatex,
      refEqs,
    );

    const bar = doc.createElement('div');
    bar.className = EX_BOX_CLASS;
    bar.style.cssText =
      'margin-top: 6px; padding: 6px 8px; background: #1e1f1c; border: 1px solid #3e3d32; border-radius: 4px; font-family: Inter, Segoe UI, sans-serif; font-size: 11.5px;';

    const controls = doc.createElement('div');
    controls.style.cssText = 'display: flex; flex-wrap: wrap; align-items: center; gap: 6px;';

    // 1. Solved Checkbox
    const chkLabel = doc.createElement('label');
    chkLabel.style.cssText =
      'display: inline-flex; align-items: center; gap: 5px; cursor: pointer; color: #a6e22e; font-weight: 600;';
    const chk = doc.createElement('input');
    chk.type = 'checkbox';
    chk.checked = solvedSet.has(exId);
    chk.style.accentColor = '#a6e22e';
    chk.addEventListener('change', () => {
      if (chk.checked) solvedSet.add(exId);
      else solvedSet.delete(exId);
      updateBadge();
      void updateChapterProgress(pageUrl, pageTitle, (cur) => ({
        ...cur,
        solvedExercises: Array.from(solvedSet),
      })).then(() => void syncSidebarMasteryDots(doc));
    });
    const chkTxt = doc.createElement('span');
    chkTxt.textContent = `#${idx + 1} ${t(lang, 'exerciseSolved')}`;
    chkLabel.append(chk, chkTxt);

    const mkFlatBtn = (label: string, color = '#f8f8f2') => {
      const b = doc.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = `padding: 2px 7px; font-size: 11px; background: #2d2e27; color: ${color}; border: 1px solid #3e3d32; border-radius: 3px; cursor: pointer;`;
      return b;
    };

    // 2. Try in Studio button
    const tryBtn = mkFlatBtn(t(lang, 'exerciseTryStudio'), '#66d9ef');
    tryBtn.addEventListener('click', () => {
      const liFormulas = Array.from(li.querySelectorAll<HTMLElement>('[data-d2l-tex]'))
        .slice(0, 4)
        .map((el, i) =>
          normalizeD2LLatex(
            el.dataset.d2lTex ?? '',
            `ex-${idx + 1}-f-${i}`,
            el.dataset.d2lDisplay === 'true',
          ),
        );
      onTryInStudio({
        id: `exercise-${idx + 1}-${Date.now()}`,
        mode: liFormulas.length > 0 ? 'single' : 'topic',
        pageUrl,
        pageTitle,
        sectionTitle: `${pageTitle} — Exercise #${idx + 1}`,
        formulas: liFormulas,
        proseContext: exText.slice(0, 600),
        codeSnippets: [],
        createdAt: Date.now(),
      });
    });

    // 3. 3-Stage Faded Hint button
    let hintStage = 0;
    const hintBtn = mkFlatBtn(`${t(lang, 'exerciseHint')} (1/3)`, '#e6db74');
    const hintBox = doc.createElement('div');
    hintBox.style.cssText =
      'display: none; margin-top: 6px; padding: 6px 8px; background: #272822; border-left: 2px solid #e6db74; color: #f8f8f2; font-size: 11.5px; line-height: 1.5;';

    hintBtn.addEventListener('click', () => {
      hintStage = (hintStage + 1) % 4;
      if (hintStage === 0) {
        hintBox.style.display = 'none';
        hintBtn.textContent = `${t(lang, 'exerciseHint')} (1/3)`;
        return;
      }
      hintBox.style.display = 'block';
      const lines: string[] = [];
      if (hintStage >= 1) lines.push(`[1/3] ${lang === 'vi' ? hints.stage1Vi : hints.stage1En}`);
      if (hintStage >= 2) lines.push(`[2/3] ${lang === 'vi' ? hints.stage2Vi : hints.stage2En}`);
      if (hintStage >= 3) lines.push(`[3/3] ${lang === 'vi' ? hints.stage3Vi : hints.stage3En}`);
      hintBox.textContent = lines.join('\n');
      hintBox.style.whiteSpace = 'pre-wrap';
      hintBtn.textContent =
        hintStage < 3
          ? `${t(lang, 'exerciseHint')} (${hintStage + 1}/3)`
          : `${t(lang, 'exerciseHint')} (Ẩn)`;
    });

    // 4. Local Scratchpad + Inline Zero-Eval Math Quick-Check Evaluator
    const padBtn = mkFlatBtn(
      scratchpads[exId] ? `${t(lang, 'exerciseScratchpad')} *` : t(lang, 'exerciseScratchpad'),
      '#bdb9a6',
    );
    const padWrap = doc.createElement('div');
    padWrap.style.cssText = 'display: none; margin-top: 6px;';

    const quickRow = doc.createElement('div');
    quickRow.style.cssText = 'display: flex; align-items: center; gap: 6px; margin-bottom: 5px;';
    const quickInput = doc.createElement('input');
    quickInput.type = 'text';
    quickInput.placeholder = t(lang, 'quickCheckPlaceholder');
    quickInput.style.cssText =
      'flex: 1; padding: 4px 7px; background: #272822; color: #66d9ef; border: 1px solid #3e3d32; border-radius: 3px; font-family: Consolas, monospace; font-size: 11px;';
    const quickOut = doc.createElement('span');
    quickOut.style.cssText =
      'min-width: 72px; font-family: Consolas, monospace; font-size: 11.5px; font-weight: 700; color: #a6e22e;';
    quickOut.textContent = '= —';
    quickInput.addEventListener('input', () => {
      const res = evaluateQuickCheckExpression(quickInput.value);
      quickOut.textContent = res !== null ? `= ${res}` : '= —';
    });
    quickRow.append(quickInput, quickOut);

    const padArea = doc.createElement('textarea');
    padArea.value = scratchpads[exId] ?? '';
    padArea.placeholder =
      lang === 'vi'
        ? 'Ghi nháp công thức, nhận xét hoặc lời giải của bạn (tự lưu cục bộ)...'
        : 'Write your derivation notes or solution draft (auto-saved locally)...';
    padArea.style.cssText =
      'width: 100%; min-height: 56px; padding: 6px 8px; background: #272822; color: #f8f8f2; border: 1px solid #3e3d32; border-radius: 3px; font-family: Consolas, monospace; font-size: 11.5px; resize: vertical;';
    let saveTimer: number | undefined;
    padArea.addEventListener('input', () => {
      scratchpads[exId] = padArea.value;
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => {
        void updateChapterProgress(pageUrl, pageTitle, (cur) => ({
          ...cur,
          scratchpads: { ...cur.scratchpads, [exId]: padArea.value },
        }));
      }, 300);
    });
    padWrap.append(quickRow, padArea);

    padBtn.addEventListener('click', () => {
      padWrap.style.display = padWrap.style.display === 'none' ? 'block' : 'none';
    });

    controls.append(chkLabel, tryBtn, hintBtn, padBtn);
    bar.append(controls, hintBox, padWrap);
    li.appendChild(bar);
  });
}

/**
 * Renders subtle 6px flat Monokai mastery squares next to chapters in #quarto-sidebar.
 */
export async function syncSidebarMasteryDots(doc: Document): Promise<void> {
  doc.querySelectorAll(`.${SIDEBAR_DOT_CLASS}`).forEach((n) => n.remove());
  const progress = await getAllChapterProgress();
  const links = Array.from(
    doc.querySelectorAll<HTMLAnchorElement>('#quarto-sidebar a.sidebar-item-text[href]'),
  );

  for (const a of links) {
    const urlPath = normalizeUrlPath(a.href);
    const entry = progress[urlPath];
    if (!entry) continue;
    const mastered =
      entry.predictionsCorrect > 0 || entry.solvedExercises.length > 0;
    const explored = entry.exploredCount > 0;
    if (!mastered && !explored) continue;

    const dot = doc.createElement('span');
    dot.className = SIDEBAR_DOT_CLASS;
    dot.title = mastered
      ? `Mastered (${entry.predictionsCorrect} predictions, ${entry.solvedExercises.length} exercises)`
      : `Explored (${entry.exploredCount} topics)`;
    dot.style.cssText = `display: inline-block; width: 6px; height: 6px; margin-right: 6px; border-radius: 1px; vertical-align: middle; background: ${mastered ? '#a6e22e' : '#e6db74'};`;
    a.prepend(dot);
  }
}

/**
 * Restores and renders persistent flat Monokai Margin Notes saved for the current chapter.
 */
export async function syncPersistentMarginNotes(
  doc: Document,
  pageUrl: string,
): Promise<void> {
  doc.querySelectorAll(`.${MARGIN_NOTE_CLASS}`).forEach((n) => n.remove());
  const notes = await listMarginNotes(pageUrl);
  if (notes.length === 0) return;

  for (const note of notes) {
    const anchor =
      (note.sectionId ? doc.getElementById(note.sectionId) : null) ??
      doc.querySelector<HTMLElement>('main#quarto-document-content, main');
    if (!anchor) continue;
    const card = buildMarginNoteCard(doc, note, () => {
      void deleteMarginNote(note.id).then(() => card.remove());
    });
    const heading = anchor.querySelector(':scope > h2, :scope > h3, :scope > h1');
    if (heading && heading.parentElement === anchor) {
      heading.insertAdjacentElement('afterend', card);
    } else {
      anchor.prepend(card);
    }
  }
}

function buildMarginNoteCard(
  doc: Document,
  note: MarginNote,
  onDelete: () => void,
): HTMLElement {
  const box = doc.createElement('div');
  box.className = MARGIN_NOTE_CLASS;
  box.dataset.noteId = note.id;
  box.style.cssText =
    'margin: 10px 0; padding: 8px 10px; background: #2d2e27; border: 1px solid #3e3d32; border-left: 3px solid #e6db74; border-radius: 4px; font-family: Inter, Segoe UI, sans-serif; font-size: 12px; color: #f8f8f2;';

  const top = doc.createElement('div');
  top.style.cssText =
    'display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;';
  const quote = doc.createElement('span');
  quote.style.cssText = 'color: #bdb9a6; font-size: 11px; font-style: italic;';
  quote.textContent = `"${note.quoteText.slice(0, 90)}"`;
  const del = doc.createElement('button');
  del.type = 'button';
  del.textContent = '×';
  del.style.cssText =
    'background: #1e1f1c; color: #f92672; border: 1px solid #3e3d32; border-radius: 3px; padding: 0 6px; cursor: pointer; font-family: Consolas, monospace;';
  del.addEventListener('click', onDelete);
  top.append(quote, del);

  const body = doc.createElement('div');
  body.textContent = note.noteText;
  body.style.cssText = 'color: #f8f8f2; white-space: pre-wrap; line-height: 1.5;';

  box.append(top, body);
  return box;
}

/**
 * Bidirectional Math -> Code bridge: locates and flashes the matching Python block on d2l.ai.
 */
export function highlightCodeFragmentOnPage(
  doc: Document,
  codeFragment: string,
): boolean {
  const token = codeFragment
    .replace(/\(.*$/, '')
    .replace(/^.*\./, '')
    .trim();
  if (!token || token.length < 2) return false;

  const blocks = Array.from(
    doc.querySelectorAll<HTMLElement>('pre.sourceCode.python, pre.python'),
  );
  for (const pre of blocks) {
    const pane = pre.closest('.tab-pane');
    if (pane && !pane.classList.contains('active')) continue;
    if ((pre.textContent ?? '').includes(token)) {
      pre.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const prevOutline = pre.style.outline;
      pre.style.outline = '2px solid #a6e22e';
      window.setTimeout(() => {
        pre.style.outline = prevOutline;
      }, 2200);
      return true;
    }
  }
  return false;
}

/**
 * ScholarPhi-style Symbol Co-Highlighting: highlights all matching equations & code tokens
 * sharing the selected variable/symbol name in the current section.
 */
export function coHighlightSymbolInSection(
  doc: Document,
  anchorEl: HTMLElement,
  symbolToken: string,
): void {
  doc.querySelectorAll<HTMLElement>('[data-d2l-sym-hl]').forEach((el) => {
    delete el.dataset.d2lSymHl;
    el.style.removeProperty('background-color');
    el.style.removeProperty('outline');
  });

  const clean = symbolToken.replace(/[^A-Za-z0-9_]/g, '');
  if (!clean || clean.length > 16) return;

  const sec = anchorEl.closest('section') ?? doc.body;
  const re = new RegExp(`\\b${clean}\\b`);

  sec.querySelectorAll<HTMLElement>('[data-d2l-tex]').forEach((el) => {
    if (re.test(el.dataset.d2lTex ?? '')) {
      el.dataset.d2lSymHl = clean;
      el.style.outline = '1px solid #66d9ef';
      el.style.backgroundColor = 'rgba(102, 217, 239, 0.14)';
    }
  });

  sec.querySelectorAll<HTMLElement>('pre.sourceCode code span.va, pre.sourceCode code span.er').forEach((sp) => {
    if ((sp.textContent ?? '').trim() === clean) {
      sp.dataset.d2lSymHl = clean;
      sp.style.backgroundColor = 'rgba(102, 217, 239, 0.22)';
    }
  });
}
