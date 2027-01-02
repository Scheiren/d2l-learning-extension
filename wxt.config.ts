import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    esbuild: {
      charset: 'ascii',
    },
    plugins: [
      {
        name: 'mv3-chrome-utf8-nonchar-guard',
        generateBundle(_options, bundle) {
          for (const item of Object.values(bundle)) {
            if (item.type === 'chunk' && typeof item.code === 'string') {
              item.code = item.code.replace(
                /[\uFDD0-\uFDEF\uFFFE\uFFFF]/g,
                (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`,
              );
            }
          }
        },
      },
    ],
  }),
  manifest: {
    name: 'D2L Monokai & Visual Learning Studio',
    short_name: 'D2L Studio',
    description:
      'Monokai Pro/Classic Dark Mode & Interactive Visual Learning Studio (Plots, Live Tables, Tensor/Computation Diagrams & Gemini/Ollama AI) for d2l.ai',
    version: '1.2.0',
    permissions: ['storage', 'sidePanel', 'contextMenus'],
    host_permissions: [
      'https://d2l.ai/*',
      'https://*.d2l.ai/*',
    ],
    optional_host_permissions: [
      'https://generativelanguage.googleapis.com/*',
      'http://localhost:11434/*',
      'http://127.0.0.1:11434/*',
    ],
    side_panel: {
      default_path: 'sidepanel.html',
    },
    action: {
      default_title: 'D2L Monokai & Visual Learning Studio',
    },
    icons: {
      16: 'icon/16.png',
      48: 'icon/48.png',
      128: 'icon/128.png',
    },
    commands: {
      'toggle-focus-mode': {
        suggested_key: {
          default: 'Alt+Z',
        },
        description: 'Toggle D2L Focus Reading Mode (hide sidebars)',
      },
      'open-visual-studio': {
        suggested_key: {
          default: 'Alt+V',
        },
        description: 'Open D2L Visual Learning Studio Side Panel',
      },
    },
  },
});
