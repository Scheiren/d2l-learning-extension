import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import studioCss from '../../src/styles/studio.css?inline';
import {
  isNonVisualSectionTitle,
  scrapeFormulaGroupBundle,
  scrapeSingleFormulaBundle,
  scrapeTopicSectionBundle,
  stampPreMathJaxFormulas,
} from '../../src/extractor/context-scraper';
import { normalizeD2LLatex } from '../../src/extractor/latex-normalizer';
import { parsePythonTensorSnippet } from '../../src/extractor/python-tensor-parser';
import {
  FormulaBasketController,
  type BasketItem,
} from '../../src/selection/basket-state';
import { getSettings, subscribeSettings } from '../../src/storage/store';
import {
  listMarginNotes,
  listPinnedVisuals,
  normalizeUrlPath,
  removePinnedVisual,
  saveMarginNote,
  savePinnedVisual,
} from '../../src/storage/learning-store';
import { DEFAULT_SETTINGS, type ExtensionSettings, type LanguageCode } from '../../src/types/settings';
import type { RuntimeMessage } from '../../src/types/messages';
import type { SelectionBundle } from '../../src/types/selection';
import type { VisualSpec } from '../../src/types/visual-spec';
import { t } from '../../src/i18n/messages';
import { KaTeXMath } from '../../src/components/common/KaTeXMath';
import { VisualWorkspaceCard } from '../../src/components/studio/VisualWorkspaceCard';
import {
  resolveReferencePeek,
  type ReferencePeekData,
} from '../../src/learning/reference-peek';
import {
  coHighlightSymbolInSection,
  highlightCodeFragmentOnPage,
  syncExerciseWorkbench,
  syncInlineTensorShapes,
  syncPersistentMarginNotes,
  syncSidebarMasteryDots,
} from '../../src/learning/page-enhancers';
import { buildChapterCheatSheetMarkdown } from '../../src/learning/chapter-cheatsheet';

export default defineContentScript({
  matches: ['https://d2l.ai/*', 'https://*.d2l.ai/*'],
  runAt: 'document_idle',
  main(ctx) {
    const basket = new FormulaBasketController(8);
    const elementById = new Map<string, HTMLElement>();
    let currentSettings: ExtensionSettings = DEFAULT_SETTINGS;

    const refreshFormulaStamps = () => {
      stampPreMathJaxFormulas(document);
      document.querySelectorAll<HTMLElement>('[data-d2l-tex]').forEach((el) => {
        const id = el.dataset.d2lEqId;
        if (id) elementById.set(id, el);
      });
    };

    const sendSelectionToStudio = (bundle: SelectionBundle) => {
      const msg: RuntimeMessage = { type: 'VISUALIZE_SELECTION', bundle };
      void chrome.runtime.sendMessage(msg);
    };

    // Inject flat Monokai Topic Visualization chips on Quarto h2 / h3 section headers
    const syncTopicChips = () => {
      const headings = document.querySelectorAll<HTMLElement>(
        'section.level2 > h2, section.level3 > h3',
      );
      headings.forEach((h) => {
        let chip = h.querySelector<HTMLButtonElement>('.d2l-mk-topic-chip');
        const headingClone = h.cloneNode(true) as HTMLElement;
        headingClone
          .querySelectorAll('.d2l-mk-topic-chip, .d2l-mk-ex-badge')
          .forEach((n) => n.remove());
        const cleanTitle = (headingClone.textContent ?? '').trim();

        if (!currentSettings.selectionBadgesEnabled || isNonVisualSectionTitle(cleanTitle)) {
          chip?.remove();
          return;
        }
        if (!chip) {
          chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'd2l-mk-topic-chip';
          chip.style.cssText = [
            'margin-left: 10px',
            'padding: 2px 8px',
            'font-size: 11px',
            'font-weight: 600',
            'font-family: Inter, Segoe UI, sans-serif',
            'border-radius: 4px',
            'border: 1px solid #3e3d32',
            'background: #1e1f1c',
            'color: #66d9ef',
            'cursor: pointer',
            'vertical-align: middle',
            'opacity: 0.85',
            'transition: border-color 0.12s ease, opacity 0.12s ease',
          ].join(';');
          chip.addEventListener('mouseenter', () => {
            if (chip) chip.style.opacity = '1';
          });
          chip.addEventListener('mouseleave', () => {
            if (chip) chip.style.opacity = '0.85';
          });
          chip.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            refreshFormulaStamps();
            const sec = h.closest<HTMLElement>('section');
            if (sec) {
              sendSelectionToStudio(scrapeTopicSectionBundle(sec, document));
            }
          });
          h.appendChild(chip);
        }
        chip.textContent = t(currentSettings.lang, 'visualizeTopic');
      });
    };

    const syncAllPageEnhancers = () => {
      syncTopicChips();
      syncInlineTensorShapes(document, currentSettings.inlineShapesEnabled);
      void syncExerciseWorkbench(
        document,
        window.location.href,
        currentSettings.lang,
        currentSettings.exerciseWorkbenchEnabled,
        sendSelectionToStudio,
      );
      void syncSidebarMasteryDots(document);
      void syncPersistentMarginNotes(document, window.location.href);
    };

    refreshFormulaStamps();
    window.addEventListener('d2l-mathjax-stamped', () => {
      refreshFormulaStamps();
    });

    void getSettings().then((s) => {
      currentSettings = s;
      syncAllPageEnhancers();
      // Restore previously pinned visual cards for this chapter
      void listPinnedVisuals(window.location.href).then((records) => {
        for (const rec of records) {
          mountPinnedVisualCard(
            rec.id,
            rec.selection,
            rec.spec,
            rec.paramValues,
            currentSettings.lang,
            false,
          );
        }
      });
    });

    subscribeSettings((s) => {
      currentSettings = s;
      syncAllPageEnhancers();
    });

    // Sync DOM data-d2l-grouped outline whenever basket changes
    basket.subscribe((items) => {
      const ids = new Set(items.map((i) => i.id));
      document.querySelectorAll<HTMLElement>('[data-d2l-tex]').forEach((el) => {
        const eqId = el.dataset.d2lEqId ?? '';
        if (ids.has(eqId)) el.dataset.d2lGrouped = 'true';
        else delete el.dataset.d2lGrouped;
      });
    });

    // Shadow DOM overlay for Formula Pill, Hover Reference Peek, Margin Note Input & Formula Basket
    const shadowHost = document.createElement('div');
    shadowHost.id = 'd2l-monokai-overlay-host';
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' });
    const styleEl = document.createElement('style');
    styleEl.textContent = studioCss;
    const mountEl = document.createElement('div');
    shadowRoot.append(styleEl, mountEl);
    document.body.appendChild(shadowHost);

    const OverlayApp: React.FC = () => {
      const [settings, setSettings] = useState<ExtensionSettings>(currentSettings);
      const [hoveredEl, setHoveredEl] = useState<HTMLElement | null>(null);
      const [pillPos, setPillPos] = useState<{ top: number; left: number } | null>(null);
      const [basketItems, setBasketItems] = useState<BasketItem[]>([]);
      const [textSel, setTextSel] = useState<{
        text: string;
        sectionId?: string;
        top: number;
        left: number;
      } | null>(null);
      const [noteDraft, setNoteDraft] = useState<string | null>(null);
      const [peekData, setPeekData] = useState<ReferencePeekData | null>(null);
      const [peekPos, setPeekPos] = useState<{ top: number; left: number } | null>(null);

      const lang = settings.lang;
      const enabled = settings.selectionBadgesEnabled;

      useEffect(() => {
        void getSettings().then(setSettings);
        const unsubSettings = subscribeSettings(setSettings);
        const unsubBasket = basket.subscribe(setBasketItems);
        return () => {
          unsubSettings();
          unsubBasket();
        };
      }, []);

      useEffect(() => {
        let hideTimer: number | undefined;
        let peekTimer: number | undefined;

        const onMouseOver = (e: MouseEvent) => {
          const target = e.target as HTMLElement | null;
          if (!target) return;

          // 1. Just-in-Time Reference Peek on #eq- / #fig- / #sec- links
          const refLink = target.closest<HTMLAnchorElement>(
            'a[href*="#eq-"], a[href*="#fig-"], a[href*="#sec-"]',
          );
          if (refLink && settings.referencePeekEnabled && !refLink.closest('#quarto-sidebar, #TOC')) {
            window.clearTimeout(peekTimer);
            const href = refLink.getAttribute('href') ?? '';
            const label = (refLink.textContent ?? '').trim();
            const rect = refLink.getBoundingClientRect();
            void resolveReferencePeek(href, label, document, window.location.href).then((data) => {
              if (!data) return;
              window.clearTimeout(peekTimer);
              setPeekData(data);
              setPeekPos({
                top: Math.min(window.innerHeight - 230, Math.max(10, rect.bottom + 8)),
                left: Math.min(window.innerWidth - 360, Math.max(10, rect.left)),
              });
            });
            return;
          }

          // 2. Formula Hover Pill & ScholarPhi Symbol Co-Highlighting
          if (!enabled) return;
          const formulaEl = target.closest<HTMLElement>('[data-d2l-tex]');
          if (formulaEl) {
            window.clearTimeout(hideTimer);
            refreshFormulaStamps();
            document
              .querySelectorAll<HTMLElement>('[data-d2l-hovered="true"]')
              .forEach((n) => {
                if (n !== formulaEl) delete n.dataset.d2lHovered;
              });
            formulaEl.dataset.d2lHovered = 'true';

            // Auto-highlight matching variable tokens in section if inline single variable
            const cleanShort = normalizeD2LLatex(
              formulaEl.dataset.d2lTex ?? '',
              'hl',
              false,
            ).computableRhs;
            if (/^[A-Za-z][A-Za-z0-9_]{0,6}$/.test(cleanShort)) {
              coHighlightSymbolInSection(document, formulaEl, cleanShort);
            }

            const rect = formulaEl.getBoundingClientRect();
            const isDisplayEq = formulaEl.dataset.d2lDisplay === 'true';
            setHoveredEl(formulaEl);
            setPillPos({
              top: isDisplayEq
                ? Math.max(8, rect.top + 6)
                : Math.max(8, rect.top - 36),
              left: isDisplayEq
                ? Math.min(window.innerWidth - 196, Math.max(8, rect.right - 186))
                : Math.min(window.innerWidth - 196, Math.max(8, rect.left)),
            });
          }
        };

        const onMouseOut = (e: MouseEvent) => {
          const related = e.relatedTarget as HTMLElement | null;
          if (related?.closest('#d2l-monokai-overlay-host')) return;
          if (!related?.closest('[data-d2l-tex]')) {
            hideTimer = window.setTimeout(() => {
              document
                .querySelectorAll<HTMLElement>('[data-d2l-hovered="true"]')
                .forEach((n) => delete n.dataset.d2lHovered);
              setHoveredEl(null);
              setPillPos(null);
            }, 320);
          }
          if (!related?.closest('a[href*="#eq-"], a[href*="#fig-"], a[href*="#sec-"]')) {
            peekTimer = window.setTimeout(() => {
              setPeekData(null);
              setPeekPos(null);
            }, 420);
          }
        };

        const onClick = (e: MouseEvent) => {
          const target = e.target as HTMLElement | null;
          const formulaEl = target?.closest<HTMLElement>('[data-d2l-tex]');
          if (!formulaEl) return;

          if (e.shiftKey) {
            e.preventDefault();
            e.stopPropagation();
            window.getSelection()?.removeAllRanges();
            const id = formulaEl.dataset.d2lEqId ?? `eq-${Date.now()}`;
            formulaEl.dataset.d2lEqId = id;
            elementById.set(id, formulaEl);
            const norm = normalizeD2LLatex(
              formulaEl.dataset.d2lTex ?? '',
              id,
              formulaEl.dataset.d2lDisplay === 'true',
            );
            basket.toggle({
              id,
              label: (norm.lhs ?? norm.cleanLatex).slice(0, 28),
            });
          } else if (e.altKey) {
            e.preventDefault();
            e.stopPropagation();
            sendSelectionToStudio(scrapeSingleFormulaBundle(formulaEl, document));
          }
        };

        const onMouseUp = () => {
          const sel = window.getSelection();
          const txt = sel?.toString().trim() ?? '';
          if (txt.length >= 12 && sel && sel.rangeCount > 0) {
            const range = sel.getRangeAt(0);
            const rect = range.getBoundingClientRect();
            const anchorEl =
              range.startContainer.nodeType === Node.ELEMENT_NODE
                ? (range.startContainer as HTMLElement)
                : range.startContainer.parentElement;
            const secId = anchorEl?.closest<HTMLElement>('section[id]')?.id;
            if (rect.width > 0) {
              setTextSel({
                text: txt,
                sectionId: secId,
                top: Math.max(8, rect.top - 36),
                left: Math.min(window.innerWidth - 260, Math.max(8, rect.left)),
              });
              setNoteDraft(null);
              return;
            }
          }
          if (noteDraft === null) setTextSel(null);
        };

        document.addEventListener('mouseover', onMouseOver);
        document.addEventListener('mouseout', onMouseOut);
        document.addEventListener('click', onClick, true);
        document.addEventListener('mouseup', onMouseUp);

        return () => {
          document.removeEventListener('mouseover', onMouseOver);
          document.removeEventListener('mouseout', onMouseOut);
          document.removeEventListener('click', onClick, true);
          document.removeEventListener('mouseup', onMouseUp);
        };
      }, [enabled, settings.referencePeekEnabled, noteDraft]);

      const activeEqId = hoveredEl?.dataset.d2lEqId ?? '';
      const isGrouped = activeEqId ? basket.has(activeEqId) : false;

      return (
        <div data-studio-theme={settings.theme}>
          {/* Just-in-Time Hover Reference Peek Card (ScholarPhi style) */}
          {peekData && peekPos && (
            <div
              className="mk-peek-card"
              style={{
                position: 'fixed',
                top: peekPos.top,
                left: peekPos.left,
                zIndex: 2147483642,
                width: 344,
                maxHeight: 260,
                overflowY: 'auto',
                background: '#1e1f1c',
                color: '#f8f8f2',
                border: '1px solid #575647',
                borderLeft: '3px solid #66d9ef',
                borderRadius: 5,
                padding: '9px 11px',
                fontFamily: 'Inter, Segoe UI, sans-serif',
              }}
              onMouseLeave={() => {
                setPeekData(null);
                setPeekPos(null);
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 5 }}>
                <span className="mk-badge">
                  {peekData.kind.toUpperCase()} {peekData.isCrossPage ? '· CROSS-CHAPTER' : ''}
                </span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {peekData.latex && (
                    <button
                      type="button"
                      className="mk-btn mk-btn-primary"
                      style={{ padding: '1px 7px', fontSize: 10.5 }}
                      onClick={() => {
                        const f = normalizeD2LLatex(peekData.latex!, `peek-${Date.now()}`, true);
                        sendSelectionToStudio({
                          id: `peek-${Date.now()}`,
                          mode: 'single',
                          pageUrl: peekData.fullUrl,
                          pageTitle: peekData.title,
                          sectionTitle: peekData.title,
                          formulas: [f],
                          proseContext: peekData.summary ?? peekData.title,
                          codeSnippets: [],
                          createdAt: Date.now(),
                        });
                        setPeekData(null);
                      }}
                    >
                      {t(lang, 'visualizeFormula')}
                    </button>
                  )}
                  <button
                    type="button"
                    className="mk-btn"
                    style={{ padding: '1px 6px', fontSize: 10.5 }}
                    onClick={() => setPeekData(null)}
                  >
                    ×
                  </button>
                </div>
              </div>

              <div style={{ fontWeight: 700, fontSize: 12, color: '#e6db74', marginBottom: 4 }}>
                {peekData.title}
              </div>
              {peekData.latex && (
                <div className="mk-formula-chip" style={{ marginBottom: 6 }}>
                  <KaTeXMath tex={peekData.latex} />
                </div>
              )}
              {peekData.imgSrc && (
                <img
                  src={peekData.imgSrc}
                  alt={peekData.title}
                  style={{
                    maxWidth: '100%',
                    maxHeight: 130,
                    display: 'block',
                    margin: '4px auto 6px',
                    filter:
                      settings.theme !== 'light' && settings.svgSmartDark
                        ? 'invert(0.885) hue-rotate(180deg)'
                        : undefined,
                  }}
                />
              )}
              {peekData.summary && (
                <div style={{ fontSize: 11.5, color: '#bdb9a6', lineHeight: 1.45 }}>
                  {peekData.summary}
                </div>
              )}
            </div>
          )}

          {/* Hover Action Pill on any Formula */}
          {enabled && hoveredEl && pillPos && (
            <div
              style={{
                position: 'fixed',
                top: pillPos.top,
                left: pillPos.left,
                zIndex: 2147483640,
                display: 'inline-flex',
                gap: 4,
                padding: '3px 5px',
                background: '#1e1f1c',
                border: '1px solid #a6e22e',
                borderRadius: 4,
              }}
            >
              <button
                type="button"
                className="mk-btn mk-btn-primary"
                style={{ padding: '2px 8px', fontSize: 11 }}
                onClick={() => {
                  sendSelectionToStudio(
                    scrapeSingleFormulaBundle(hoveredEl, document),
                  );
                }}
              >
                {t(lang, 'visualizeFormula')}
              </button>
              <button
                type="button"
                className="mk-btn"
                style={{
                  padding: '2px 8px',
                  fontSize: 11,
                  color: isGrouped ? '#a6e22e' : '#66d9ef',
                }}
                onClick={() => {
                  const id = hoveredEl.dataset.d2lEqId ?? `eq-${Date.now()}`;
                  hoveredEl.dataset.d2lEqId = id;
                  elementById.set(id, hoveredEl);
                  const norm = normalizeD2LLatex(
                    hoveredEl.dataset.d2lTex ?? '',
                    id,
                    hoveredEl.dataset.d2lDisplay === 'true',
                  );
                  basket.toggle({
                    id,
                    label: (norm.lhs ?? norm.cleanLatex).slice(0, 28),
                  });
                }}
              >
                {isGrouped ? t(lang, 'inGroup') : t(lang, 'addToGroup')}
              </button>
            </div>
          )}

          {/* Text / Code Highlight Popover + Inline Persistent Margin Note Creator */}
          {enabled && textSel && !hoveredEl && (
            <div
              style={{
                position: 'fixed',
                top: textSel.top,
                left: textSel.left,
                zIndex: 2147483639,
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
              }}
            >
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className="mk-btn mk-btn-primary"
                  style={{ padding: '3px 9px', fontSize: 11.5 }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    const detectedTensorOp = parsePythonTensorSnippet(textSel.text);
                    const bundle: SelectionBundle = {
                      id: `text-sel-${Date.now()}`,
                      mode: 'topic',
                      pageUrl: window.location.href,
                      pageTitle: document.title,
                      sectionTitle: textSel.text.slice(0, 64),
                      formulas: [],
                      proseContext: textSel.text,
                      codeSnippets: detectedTensorOp ? [textSel.text] : [],
                      detectedTensorOp,
                      createdAt: Date.now(),
                    };
                    sendSelectionToStudio(bundle);
                    setTextSel(null);
                  }}
                >
                  {t(lang, 'visualizeSelection')}
                </button>
                <button
                  type="button"
                  className="mk-btn"
                  style={{ padding: '3px 9px', fontSize: 11.5, color: '#e6db74' }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setNoteDraft('');
                  }}
                >
                  {t(lang, 'addMarginNote')}
                </button>
              </div>

              {noteDraft !== null && (
                <div
                  style={{
                    width: 280,
                    padding: 8,
                    background: '#1e1f1c',
                    border: '1px solid #e6db74',
                    borderRadius: 4,
                  }}
                >
                  <textarea
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder={
                      lang === 'vi'
                        ? 'Viết ghi chú cá nhân (tự khôi phục khi quay lại bài)...'
                        : 'Write a personal margin note (restored on revisit)...'
                    }
                    style={{
                      width: '100%',
                      minHeight: 52,
                      background: '#272822',
                      color: '#f8f8f2',
                      border: '1px solid #3e3d32',
                      borderRadius: 3,
                      padding: 6,
                      fontSize: 11.5,
                      fontFamily: 'inherit',
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 5, marginTop: 6 }}>
                    <button
                      type="button"
                      className="mk-btn"
                      style={{ padding: '2px 8px', fontSize: 11 }}
                      onClick={() => {
                        setNoteDraft(null);
                        setTextSel(null);
                      }}
                    >
                      ×
                    </button>
                    <button
                      type="button"
                      className="mk-btn mk-btn-primary"
                      style={{ padding: '2px 9px', fontSize: 11 }}
                      onClick={() => {
                        const content = noteDraft.trim();
                        if (!content) return;
                        void saveMarginNote({
                          id: `mn-${Date.now()}`,
                          urlPath: normalizeUrlPath(window.location.href),
                          sectionId: textSel.sectionId,
                          quoteText: textSel.text,
                          noteText: content,
                          createdAt: Date.now(),
                        }).then(() =>
                          void syncPersistentMarginNotes(document, window.location.href),
                        );
                        setNoteDraft(null);
                        setTextSel(null);
                      }}
                    >
                      {t(lang, 'saveNotebook')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Floating Formula Group Basket (Bottom-Right) */}
          {basketItems.length > 0 && (
            <div
              style={{
                position: 'fixed',
                right: 18,
                bottom: 18,
                zIndex: 2147483641,
                width: 296,
                background: '#1e1f1c',
                color: '#f8f8f2',
                border: '1px solid #a6e22e',
                borderRadius: 5,
                padding: 10,
                fontFamily: 'Inter, Segoe UI, sans-serif',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 7,
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 700, color: '#a6e22e' }}>
                  {t(lang, 'basketTitle')} ({basketItems.length})
                </span>
                <button
                  type="button"
                  className="mk-btn"
                  style={{ padding: '2px 7px', fontSize: 10.5 }}
                  onClick={() => basket.clear()}
                >
                  {t(lang, 'basketClear')}
                </button>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 5,
                  marginBottom: 9,
                }}
              >
                {basketItems.map((item, idx) => (
                  <span
                    key={item.id}
                    className="mk-badge"
                    style={{ cursor: 'pointer' }}
                    onClick={() => basket.remove(item.id)}
                    title="Click to remove"
                  >
                    #{idx + 1} {item.label} ×
                  </span>
                ))}
              </div>

              <button
                type="button"
                className="mk-btn mk-btn-primary"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => {
                  const els = basketItems
                    .map((i) => elementById.get(i.id))
                    .filter((el): el is HTMLElement => Boolean(el));
                  if (els.length > 0) {
                    sendSelectionToStudio(scrapeFormulaGroupBundle(els, document));
                  }
                }}
              >
                {t(lang, 'basketAction')} ({basketItems.length})
              </button>
            </div>
          )}
        </div>
      );
    };

    const overlayRoot = ReactDOM.createRoot(mountEl);
    overlayRoot.render(<OverlayApp />);

    // Handle runtime messages from SidePanel (Pin, Bidirectional Code Highlight, Chapter Cheat-Sheet)
    chrome.runtime.onMessage.addListener(
      (msg: RuntimeMessage, sender, sendResponse) => {
        if (sender.id !== chrome.runtime.id) return false;
        if (msg?.type === 'PIN_VISUAL_TO_PAGE') {
          const pinId = `pin-${Date.now()}`;
          mountPinnedVisualCard(
            pinId,
            msg.selection,
            msg.spec,
            msg.paramValues,
            currentSettings.lang,
            true,
          );
          void savePinnedVisual({
            id: pinId,
            urlPath: normalizeUrlPath(window.location.href),
            sectionId: msg.selection.sectionId,
            selection: msg.selection,
            spec: msg.spec,
            paramValues: msg.paramValues,
            createdAt: Date.now(),
          });
          sendResponse({ ok: true });
          return false;
        }
        if (msg?.type === 'HIGHLIGHT_CODE_PATTERN') {
          const found = highlightCodeFragmentOnPage(document, msg.codeFragment);
          sendResponse({ ok: found });
          return false;
        }
        if (msg?.type === 'REQUEST_CHAPTER_CHEATSHEET') {
          refreshFormulaStamps();
          void listMarginNotes(window.location.href).then((notes) => {
            const markdown = buildChapterCheatSheetMarkdown(
              document,
              window.location.href,
              notes,
              currentSettings.lang,
            );
            sendResponse({ ok: true, markdown });
          });
          return true;
        }
        return false;
      },
    );

    ctx.onInvalidated(() => {
      overlayRoot.unmount();
      shadowHost.remove();
    });
  },
});

function mountPinnedVisualCard(
  pinId: string,
  selection: SelectionBundle,
  spec: VisualSpec,
  paramValues: Record<string, number>,
  initialLang: LanguageCode,
  scrollIntoView: boolean,
) {
  if (document.querySelector(`.d2l-mk-pinned-visual-host[data-pin-id="${pinId}"]`)) {
    return;
  }
  const targetSection =
    (selection.sectionId
      ? document.getElementById(selection.sectionId)
      : null) ??
    document.querySelector('main#quarto-document-content') ??
    document.body;

  const pinHost = document.createElement('div');
  pinHost.className = 'd2l-mk-pinned-visual-host';
  pinHost.dataset.pinId = pinId;
  const shadow = pinHost.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = studioCss;
  const mount = document.createElement('div');
  shadow.append(style, mount);

  const heading = targetSection.querySelector('h1, h2, h3');
  if (heading && heading.nextSibling) {
    heading.parentNode?.insertBefore(pinHost, heading.nextSibling);
  } else {
    targetSection.appendChild(pinHost);
  }

  const root = ReactDOM.createRoot(mount);

  const PinnedWrapper: React.FC = () => {
    const [lang, setLang] = useState<LanguageCode>(initialLang);
    useEffect(() => subscribeSettings((s) => setLang(s.lang)), []);
    return (
      <VisualWorkspaceCard
        selection={selection}
        spec={spec}
        lang={lang}
        initialParams={paramValues}
        compactInline
        onCloseInline={() => {
          void removePinnedVisual(pinId);
          root.unmount();
          pinHost.remove();
        }}
      />
    );
  };

  root.render(<PinnedWrapper />);
  if (scrollIntoView) {
    pinHost.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}
