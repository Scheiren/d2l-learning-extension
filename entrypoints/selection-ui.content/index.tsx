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
import { DEFAULT_SETTINGS, type LanguageCode } from '../../src/types/settings';
import type { RuntimeMessage } from '../../src/types/messages';
import type { SelectionBundle } from '../../src/types/selection';
import type { VisualSpec } from '../../src/types/visual-spec';
import { t } from '../../src/i18n/messages';
import { VisualWorkspaceCard } from '../../src/components/studio/VisualWorkspaceCard';

export default defineContentScript({
  matches: ['https://d2l.ai/*', 'https://*.d2l.ai/*'],
  runAt: 'document_idle',
  main(ctx) {
    const basket = new FormulaBasketController(8);
    const elementById = new Map<string, HTMLElement>();
    let currentLang: LanguageCode = DEFAULT_SETTINGS.lang;
    let badgesEnabled = DEFAULT_SETTINGS.selectionBadgesEnabled;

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

    // Inject inline Topic Visualization chips on Quarto h2 / h3 section headers
    const syncTopicChips = () => {
      const headings = document.querySelectorAll<HTMLElement>(
        'section.level2 > h2, section.level3 > h3',
      );
      headings.forEach((h) => {
        let chip = h.querySelector<HTMLButtonElement>('.d2l-mk-topic-chip');
        const headingClone = h.cloneNode(true) as HTMLElement;
        headingClone.querySelectorAll('.d2l-mk-topic-chip').forEach((n) => n.remove());
        const cleanTitle = (headingClone.textContent ?? '').trim();

        if (!badgesEnabled || isNonVisualSectionTitle(cleanTitle)) {
          chip?.remove();
          return;
        }
        if (!chip) {
          chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'd2l-mk-topic-chip';
          chip.style.cssText = [
            'margin-left: 10px',
            'padding: 2px 9px',
            'font-size: 11.5px',
            'font-weight: 600',
            'font-family: Inter, Segoe UI, sans-serif',
            'border-radius: 999px',
            'border: 1px solid rgba(102, 217, 239, 0.4)',
            'background: rgba(30, 31, 28, 0.85)',
            'color: #66d9ef',
            'cursor: pointer',
            'vertical-align: middle',
            'opacity: 0.78',
            'transition: opacity 0.15s ease, transform 0.1s ease',
          ].join(';');
          chip.addEventListener('mouseenter', () => {
            if (chip) chip.style.opacity = '1';
          });
          chip.addEventListener('mouseleave', () => {
            if (chip) chip.style.opacity = '0.78';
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
        chip.textContent = t(currentLang, 'visualizeTopic');
      });
    };

    refreshFormulaStamps();
    window.addEventListener('d2l-mathjax-stamped', refreshFormulaStamps);

    void getSettings().then((s) => {
      currentLang = s.lang;
      badgesEnabled = s.selectionBadgesEnabled;
      syncTopicChips();
    });

    subscribeSettings((s) => {
      currentLang = s.lang;
      badgesEnabled = s.selectionBadgesEnabled;
      syncTopicChips();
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

    // Create Shadow DOM overlay for Formula Hover Pill, Text Selection Popover & Formula Group Basket
    const shadowHost = document.createElement('div');
    shadowHost.id = 'd2l-monokai-overlay-host';
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' });
    const styleEl = document.createElement('style');
    styleEl.textContent = studioCss;
    const mountEl = document.createElement('div');
    shadowRoot.append(styleEl, mountEl);
    document.body.appendChild(shadowHost);

    const OverlayApp: React.FC = () => {
      const [lang, setLang] = useState<LanguageCode>(currentLang);
      const [enabled, setEnabled] = useState<boolean>(badgesEnabled);
      const [hoveredEl, setHoveredEl] = useState<HTMLElement | null>(null);
      const [pillPos, setPillPos] = useState<{ top: number; left: number } | null>(
        null,
      );
      const [basketItems, setBasketItems] = useState<BasketItem[]>([]);
      const [textSel, setTextSel] = useState<{
        text: string;
        top: number;
        left: number;
      } | null>(null);

      useEffect(() => {
        void getSettings().then((s) => {
          setLang(s.lang);
          setEnabled(s.selectionBadgesEnabled);
        });
        const unsubSettings = subscribeSettings((s) => {
          setLang(s.lang);
          setEnabled(s.selectionBadgesEnabled);
        });
        const unsubBasket = basket.subscribe(setBasketItems);
        return () => {
          unsubSettings();
          unsubBasket();
        };
      }, []);

      useEffect(() => {
        if (!enabled) {
          setHoveredEl(null);
          setPillPos(null);
          return;
        }

        let hideTimer: number | undefined;

        const onMouseOver = (e: MouseEvent) => {
          const target = e.target as HTMLElement | null;
          if (!target) return;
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
          hideTimer = window.setTimeout(() => {
            document
              .querySelectorAll<HTMLElement>('[data-d2l-hovered="true"]')
              .forEach((n) => delete n.dataset.d2lHovered);
            setHoveredEl(null);
            setPillPos(null);
          }, 320);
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
            const rect = sel.getRangeAt(0).getBoundingClientRect();
            if (rect.width > 0) {
              setTextSel({
                text: txt,
                top: Math.max(8, rect.top - 36),
                left: Math.min(window.innerWidth - 200, Math.max(8, rect.left)),
              });
              return;
            }
          }
          setTextSel(null);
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
      }, [enabled]);

      const activeEqId = hoveredEl?.dataset.d2lEqId ?? '';
      const isGrouped = activeEqId ? basket.has(activeEqId) : false;

      return (
        <>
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
                border: '1px solid rgba(166, 226, 46, 0.5)',
                borderRadius: 8,
                boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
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

          {/* Text / Code Highlight Popover */}
          {enabled && textSel && !hoveredEl && (
            <div
              style={{
                position: 'fixed',
                top: textSel.top,
                left: textSel.left,
                zIndex: 2147483639,
              }}
            >
              <button
                type="button"
                className="mk-btn mk-btn-primary"
                style={{
                  padding: '4px 10px',
                  fontSize: 11.5,
                  boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
                }}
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
                width: 300,
                background: '#1e1f1c',
                color: '#f8f8f2',
                border: '1.5px solid rgba(166, 226, 46, 0.5)',
                borderRadius: 11,
                padding: 11,
                boxShadow: '0 12px 32px rgba(0,0,0,0.55)',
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
                  ∑ {t(lang, 'basketTitle')} ({basketItems.length})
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
                    #{idx + 1} {item.label} ✕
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
                ✨ {t(lang, 'basketAction')} ({basketItems.length})
              </button>
            </div>
          )}
        </>
      );
    };

    const overlayRoot = ReactDOM.createRoot(mountEl);
    overlayRoot.render(<OverlayApp />);

    // Handle PIN_VISUAL_TO_PAGE messages to mount an inline Shadow DOM Visual Card right inside the D2L lesson!
    chrome.runtime.onMessage.addListener(
      (msg: RuntimeMessage, sender, sendResponse) => {
        if (sender.id !== chrome.runtime.id) return false;
        if (msg?.type === 'PIN_VISUAL_TO_PAGE') {
          mountPinnedVisualCard(
            msg.selection,
            msg.spec,
            msg.paramValues,
            currentLang,
          );
          sendResponse({ ok: true });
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
  selection: SelectionBundle,
  spec: VisualSpec,
  paramValues: Record<string, number>,
  initialLang: LanguageCode,
) {
  const targetSection =
    (selection.sectionId
      ? document.getElementById(selection.sectionId)
      : null) ??
    document.querySelector('main#quarto-document-content') ??
    document.body;

  const pinHost = document.createElement('div');
  pinHost.className = 'd2l-mk-pinned-visual-host';
  const shadow = pinHost.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = studioCss;
  const mount = document.createElement('div');
  shadow.append(style, mount);

  // Insert right after the section's heading or at the end of the section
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
          root.unmount();
          pinHost.remove();
        }}
      />
    );
  };

  root.render(<PinnedWrapper />);
  pinHost.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
