import './monokai.css';
import { DEFAULT_SETTINGS } from '../../src/types/settings';
import { getSettings, saveSettings, subscribeSettings } from '../../src/storage/store';
import {
  applyThemeAttributes,
  attachFigureLightToggles,
  lockFrameworkTabs,
} from '../../src/theme/theme-controller';

export default defineContentScript({
  matches: ['https://d2l.ai/*', 'https://*.d2l.ai/*'],
  runAt: 'document_start',
  main() {
    // Immediate zero-FOUC boot before first browser paint
    applyThemeAttributes(document, DEFAULT_SETTINGS);

    let currentSettings = DEFAULT_SETTINGS;

    const syncDomFeatures = () => {
      lockFrameworkTabs(document, currentSettings.preferredFramework);
      attachFigureLightToggles(document);
    };

    void getSettings().then((saved) => {
      currentSettings = saved;
      applyThemeAttributes(document, saved);
      if (document.readyState !== 'loading') {
        syncDomFeatures();
      }
    });

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', syncDomFeatures, { once: true });
    } else {
      syncDomFeatures();
    }

    subscribeSettings((next) => {
      currentSettings = next;
      applyThemeAttributes(document, next);
      syncDomFeatures();
    });

    // Listen to Alt+Z focus shortcut from background command
    chrome.runtime.onMessage.addListener((msg, sender) => {
      if (sender.id !== chrome.runtime.id) return false;
      if (msg?.type === 'TOGGLE_FOCUS_MODE') {
        void saveSettings({ focusMode: !currentSettings.focusMode });
      }
      return false;
    });
  },
});
