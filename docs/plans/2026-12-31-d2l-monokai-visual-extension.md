# D2L Monokai & Visual Learning Studio — Implementation Plan

> **Execution:** Follow this plan task-by-task within the user-authorized scope. If the installed environment provides an `executing-plans` skill, read it before use (`agentic-awesome-skills` plugin).

**Goal:** Build a production-grade Manifest V3 browser extension for `https://d2l.ai/*` featuring a Zero-FOUC Monokai Dark Mode (with Pandoc 29-token syntax highlighting and smart Matplotlib SVG dark adaptation) and an interactive Visual Learning Studio that turns any selected single formula, formula group, or chapter topic into interactive plots, live numerical/comparison tables, and pedagogical diagrams (D3 Tensor/Broadcasting grids, Computation Graphs, and Mermaid diagrams).

**Architecture:** Client-only Manifest V3 extension built with WXT + TypeScript + React across four isolated contexts: (1) `document_start` Early Theme Injector for zero-flash Monokai styling; (2) `MAIN`-world MathJax 3 & Quarto bridge stamping lossless raw LaTeX (`data-d2l-tex`); (3) Shadow DOM Content Script for 3-mode selection (single formula, multi-formula basket, section topic) and inline pinned visual cards; (4) `chrome.sidePanel` + Background Service Worker running a Dual-Engine Hybrid Visualizer (Tier 1 `<50ms` deterministic `@cortex-js/compute-engine` + `mathjs` AST engine; Tier 2 optional BYOK Zod-validated JSON `VisualSpec` AI synthesizer).

**Tech Stack:** WXT (MV3), TypeScript 5, React 19, Tailwind CSS v4 (Shadow DOM + SidePanel scoped), `@cortex-js/compute-engine`, `mathjs`, `plotly.js-gl3d-dist-min`, `d3`, `mermaid`, `katex`, `zod`, `idb-keyval`, `vitest`, `@playwright/test`.

---

## Grounded Target Audit (`https://d2l.ai/*`)

- **Framework:** Quarto + Bootstrap 5 (`body.nav-sidebar.floating.nav-fixed.quarto-light`, `#quarto-header`, `#quarto-sidebar`, `#quarto-margin-sidebar`, `main#quarto-document-content`).
- **Math:** Server-rendered `<span class="math inline">` and `<span id="eq-..."><span class="math display">` hydrated by MathJax 3 (`tex-chtml-full.js`) into `<mjx-container class="MathJax" jax="CHTML">`.
- **Code & Tabs:** `.panel-tabset[data-group="framework"]` (`PyTorch`, `TensorFlow`, `JAX`, `MXNet`) and Pandoc 29-token `div.sourceCode pre.sourceCode.python code span.{kw,cf,im,op,fu,at,ex,dt,bu,st,ch,vs,ss,dv,bn,fl,cn,va,ot,pp,co,cv,do,an,in,al,er,wa,sc}`.
- **Figures:** Matplotlib v3.11 `.svg` assets (`.quarto-figure img.figure-img[src$=".svg"]`) containing hardcoded white background patches (`fill: #ffffff`), handled via `invert(0.88) hue-rotate(180deg) contrast(1.04)` plus per-figure light/dark toggle.

---

## Ordered TDD Tasks

### Task 1: Scaffold WXT Manifest V3 Workspace & Real D2L HTML Fixtures
- **Create:** `package.json`, `tsconfig.json`, `wxt.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `tests/e2e/fixtures/d2l-ndarray-sample.html`, `tests/e2e/fixtures/d2l-calculus-sample.html`, `tests/unit/smoke.test.ts`
- **Verify:** `npm run test:unit` -> PASS; `npm run build` -> outputs `.output/chrome-mv3/manifest.json` with least-privilege permissions (`storage`, `sidePanel`, `contextMenus`, host `https://d2l.ai/*`).

### Task 2: Zero-FOUC Monokai Dark Mode Engine & Reading Ergonomics
- **Create:** `src/storage/store.ts`, `entrypoints/monokai-early.content/monokai.css`, `entrypoints/monokai-early.content/index.ts`
- **Test:** `tests/unit/theme-boot.test.ts`
- **Verify:** `monokai-classic` (`#272822`) and `monokai-pro` (`#1E1F1C`) presets apply at `document_start` with zero white flash, WCAG AAA body/math contrast (`#F8F8F2` on `#272822` > `12:1`), full 29 Pandoc syntax classes, smart SVG darkening toggle, and automatic framework tab lock (`PyTorch` / `JAX` / `TensorFlow` / `MXNet`).

### Task 3: MAIN-World MathJax 3 Bridge & D2L Context Extractor
- **Create:** `src/types/selection.ts`, `src/extractor/latex-normalizer.ts`, `src/extractor/python-tensor-parser.ts`, `src/extractor/context-scraper.ts`, `entrypoints/mathjax-bridge.content.ts`
- **Test:** `tests/unit/latex-normalizer.test.ts`, `tests/unit/python-tensor-parser.test.ts`
- **Verify:** Lossless `data-d2l-tex` extraction for inline & display equations, clean stripping of `\tag{...}`, extraction of surrounding variable-definition prose and active framework Python `.cell` tensor shapes (`arange`, `reshape`, `slice`, `broadcast`).

### Task 4: 3-Mode Shadow DOM Selection UI (Single Formula • Formula Group • Topic)
- **Create:** `entrypoints/selection-ui.content/FormulaHighlighter.ts`, `entrypoints/selection-ui.content/TopicChipInjector.ts`, `entrypoints/selection-ui.content/SelectionBasket.tsx`, `entrypoints/selection-ui.content/index.tsx`
- **Test:** `tests/unit/selection-basket.test.ts`
- **Verify:** Hover micro-pill `[✨ Minh hoạ]` for 1-click formula viz, `Shift+Click` / `+ Nhóm` multi-formula tray (up to 8 formulas), `[📊 Minh hoạ chủ đề]` chip on `h2.anchored` / `h3.anchored` + text-highlight popover, content-script bundle `< 35KB` gzipped.

### Task 5: Tier 1 Local Deterministic Math AST & D2L Topic Preset Catalog
- **Create:** `src/types/visual-spec.ts`, `src/engine/math-ast.ts`, `src/engine/preset-catalog.ts`
- **Test:** `tests/unit/math-ast.test.ts`, `tests/unit/visual-spec-schema.test.ts`
- **Verify:** Zero-`eval` compilation of D2L LaTeX equations into fast AST evaluators (`<30ms`), automatic independent-variable vs parameter-slider detection, analytical/numerical derivatives, critical points, and built-in interactive specs for core D2L concepts (`Tensor Creation`, `Reshaping`, `Slicing`, `Broadcasting`, `Derivatives`, `Chain Rule / Autograd`, `Softmax`, `Activations`).

### Task 6: Interactive Plot Renderer (`PlotView`) & Live Tables (`TableView`)
- **Create:** `src/components/studio/ParameterSliders.tsx`, `src/components/studio/PlotView.tsx`, `src/components/studio/TableView.tsx`
- **Test:** `tests/unit/table-evaluator.test.ts`
- **Verify:** 60fps parameter sliders with sweep animation; Monokai-themed Plotly 2D, multi-formula overlay, tangent/gradient overlays, and 3D Surface + Contour plots; 3-mode TableView (Live Editable Evaluation Table with sparkbars, Symbol & Shape Dictionary, Multi-Formula/Topic Comparison Matrix).

### Task 7: Interactive Pedagogical Diagrams (`TensorGridD3`, `ComputationGraphD3`, `MermaidDiagram`)
- **Create:** `src/components/diagrams/TensorGridD3.tsx`, `src/components/diagrams/ComputationGraphD3.tsx`, `src/components/diagrams/MermaidDiagram.tsx`, `src/components/studio/DiagramView.tsx`
- **Test:** `tests/unit/tensor-broadcast-sim.test.ts`
- **Verify:** Interactive D3 1D/2D/3D tensor grid visualizing memory offsets, reshaping, slicing, and ghost-cell broadcasting arrows; live D3 Computation Graph updating forward values (`#66D9EF`) and backward Chain Rule gradients (`#F92672`) as sliders move; strict-mode Monokai Mermaid flowcharts with SVG/PNG export.

### Task 8: Tier 2 BYOK Structured AI Synthesizer, SidePanel Studio, Inline Pinning & Playwright E2E
- **Create:** `src/engine/ai-synthesizer.ts`, `entrypoints/background.ts`, `entrypoints/sidepanel/App.tsx`, `entrypoints/popup/App.tsx`, `entrypoints/selection-ui.content/PinnedVisualHost.tsx`, `src/components/studio/SavedNotesDrawer.tsx`
- **Test:** `tests/unit/ai-synthesizer.test.ts`, `tests/e2e/extension.spec.ts`
- **Verify:** Zod-validated BYOK AI synthesis (Gemini / OpenAI / Claude / local Ollama) via Background Service Worker, inline Shadow DOM visual card pinning beneath D2L sections, IndexedDB study notebook export, and green unit + Playwright E2E suite.
