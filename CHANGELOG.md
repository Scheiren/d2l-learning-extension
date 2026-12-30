# Changelog

All notable changes to **D2L Monokai & Visual Learning Studio** are documented here.

## [1.0.1] - 2026-12-31

### UI & Visual Polish
- **Monokai Pro Workbench overhaul:** Added signature Monokai prism hairline, synced `Classic` / `Pro` / `Light` theme tokens across `d2l.ai`, SidePanel, and Popup, and replaced raw emojis with crisp `lucide-react` vector icons.
- **Upgraded Popup Controls:** Added 3 visual Theme Swatch Cards (`Classic`, `Pro`, `Light`), segmented Framework Lock (`PyTorch | JAX | TF | MXNet | Auto`), and tactile toggle switches.
- **Enhanced Plots & Live Tables:** Added soft glow bloom on primary plot curves, custom tactile parameter slider thumbs, `tabular-nums` alignment, and directional slope pills (`↘` / `●` / `↗`) in `TableView`.
- **Smart Dark Matplotlib PNG Plots:** Extended smart dark adaptation (`invert + hue-rotate`) and hover `☀/☾ Plot` toggle buttons to raster `.png` plots rendered inside `.cell-output-display` on `d2l.ai`.
- **Refined Page Overlay & Scrollbars:** Repositioned display-equation hover pills to top-right inside equation containers to prevent prose overlap, plus Monokai `::selection` highlight and thin scrollbars.
- **Updated Documentation & Screenshots:** Replaced repo clone placeholder with `Scheiren/d2l-learning-extension` and refreshed all 7 live `d2l.ai` screenshots in `docs/screenshots/`.

## [1.0.0] - 2026-12-31

### Initial Release
- Zero-FOUC Monokai Classic & Monokai Pro Dark Mode for `https://d2l.ai/*` with Pandoc 29-token syntax highlighting, Smart Matplotlib SVG adaptation, Framework Tab Lock, and Focus Reading Mode (`Alt+Z`).
- MAIN-world MathJax 3 lossless LaTeX extractor (`data-d2l-tex`) and Python tensor snippet parser.
- 3-mode Shadow DOM selection UI: Single Formula (`Alt+Click`), Formula Group Basket (`Shift+Click`), and Topic Section chips, plus inline Shadow DOM pinning.
- Hybrid Visual Learning Studio (`chrome.sidePanel`) with bilingual `VI / EN` switcher, `<50ms` offline zero-`eval` MathJS AST engine, interactive 2D/3D plots, live numerical/symbol/comparison tables, D3 Tensor/Broadcasting grids, Reverse-Mode Autograd Computation Graphs, Mermaid flowcharts, and optional Gemini API (Free Tier) + Local Ollama synthesis.
