import {
  detectOllamaModels,
  synthesizeVisualSpecWithAI,
} from '../src/engine/ai-synthesizer';
import {
  getSettings,
  saveActiveSelection,
  saveSettings,
} from '../src/storage/store';
import type { RuntimeMessage } from '../src/types/messages';
import type { SelectionBundle } from '../src/types/selection';

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(() => {
    try {
      chrome.contextMenus.create({
        id: 'd2l-visualize-selection',
        title: '✨ D2L Studio: Minh hoạ công thức / chủ đề đang chọn',
        contexts: ['selection', 'page'],
        documentUrlPatterns: ['https://d2l.ai/*', 'https://*.d2l.ai/*'],
      });
    } catch {
      // Ignore duplicate menu ID across hot reloads
    }
  });

  chrome.contextMenus?.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId !== 'd2l-visualize-selection' || !tab?.id) return;
    if (chrome.sidePanel?.open) {
      await chrome.sidePanel.open({ tabId: tab.id });
    }
    const text = (info.selectionText ?? '').trim();
    if (text) {
      const bundle: SelectionBundle = {
        id: `ctx-${Date.now()}`,
        mode: 'topic',
        pageUrl: tab.url ?? 'https://d2l.ai/',
        pageTitle: tab.title ?? 'Dive into Deep Learning',
        sectionTitle: text.slice(0, 72),
        formulas: [],
        proseContext: text,
        codeSnippets: [],
        createdAt: Date.now(),
      };
      await saveActiveSelection(bundle);
    }
  });

  chrome.commands?.onCommand.addListener(async (command) => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (command === 'toggle-focus-mode') {
      const cur = await getSettings();
      await saveSettings({ focusMode: !cur.focusMode });
    } else if (command === 'open-visual-studio' && tab?.id && chrome.sidePanel?.open) {
      await chrome.sidePanel.open({ tabId: tab.id });
    }
  });

  chrome.runtime.onMessage.addListener(
    (rawMsg: RuntimeMessage, sender, sendResponse) => {
      if (sender.id !== chrome.runtime.id || !rawMsg || typeof rawMsg !== 'object') {
        return false;
      }

      if (rawMsg.type === 'VISUALIZE_SELECTION') {
        const tabId = sender.tab?.id;
        // Call sidePanel.open synchronously inside user-gesture turn whenever tabId is present
        if (tabId && chrome.sidePanel?.open) {
          void chrome.sidePanel.open({ tabId }).catch(() => {});
        }
        void saveActiveSelection(rawMsg.bundle).then(() => {
          sendResponse({ ok: true });
        });
        return true;
      }

      if (rawMsg.type === 'OPEN_SIDE_PANEL') {
        void chrome.tabs
          .query({ active: true, currentWindow: true })
          .then(async ([tab]) => {
            if (tab?.id && chrome.sidePanel?.open) {
              await chrome.sidePanel.open({ tabId: tab.id });
            }
            sendResponse({ ok: true });
          })
          .catch((err: unknown) => {
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : 'Failed to open side panel',
            });
          });
        return true;
      }

      if (rawMsg.type === 'SYNTHESIZE_AI_SPEC') {
        void (async () => {
          try {
            const settings = await getSettings();
            const spec = await synthesizeVisualSpecWithAI(rawMsg.bundle, settings);
            sendResponse({ ok: true, spec });
          } catch (err: unknown) {
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : 'AI synthesis error',
            });
          }
        })();
        return true;
      }

      if (rawMsg.type === 'DETECT_OLLAMA_MODELS') {
        void detectOllamaModels(rawMsg.baseUrl)
          .then((models) => sendResponse({ ok: true, models }))
          .catch((err: unknown) =>
            sendResponse({
              ok: false,
              error:
                err instanceof Error
                  ? err.message
                  : 'Cannot connect to Local Ollama at localhost:11434',
            }),
          );
        return true;
      }

      return false;
    },
  );
});
