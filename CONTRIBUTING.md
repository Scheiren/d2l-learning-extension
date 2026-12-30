# Contributing to D2L Monokai & Visual Learning Studio

## Local Development Setup

```bash
git clone <your-repo-url>
cd <repo-folder>
npm install
npm run dev
```

Load the unpacked extension from `.output/chrome-mv3` in `chrome://extensions` (with **Developer mode** enabled).

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start WXT development watcher with HMR |
| `npm run compile` | Run strict TypeScript typecheck (`tsc --noEmit`) |
| `npm run test:unit` | Run Vitest unit & React UI integration suite |
| `npm run test:e2e` | Run Chromium Manifest V3 E2E verification |
| `npm run build` | Build production MV3 bundle to `.output/chrome-mv3` |
| `npm run zip` | Package production `.zip` into `.output/` |

## Guidelines

- Keep the extension strictly **Manifest V3 CSP compliant** (zero `eval()`, zero `new Function()`, zero raw `innerHTML` with untrusted content).
- Keep `esbuild: { charset: 'ascii' }` enabled in `wxt.config.ts` so Chrome never rejects content scripts on Unicode noncharacters.
- Add or update unit tests in `tests/unit/` when changing parsers, math evaluators, or visual simulators.
