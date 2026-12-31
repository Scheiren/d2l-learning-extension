# Changelog

All notable changes to **D2L Monokai & Visual Learning Studio** are documented here.

## [1.0.2] - 2026-12-31

### Zero-Fake-Plot Overhaul & Pedagogical Clarity v2
- **Zero-Fake-Plot Policy (`availableTabs`):** Removed all fallback dummy `w*x^2` curves and fake `scale*i + shift` tables. Structural Tensor/Pandas sections (e.g. `Broadcasting`, `Reshape`, `Slicing`, `In-Place Memory`, `DataFrame NaN/One-Hot`) and pure symbolic identities now dynamically hide the `Plots` tab and focus cleanly on interactive Diagrams and Symbol Anatomy.
- **16 Domain-Accurate D2L Archetypes:** Added specialized visualizers across D2L chapters:
  - **2D Vector Geometry (`VectorNormCanvas`):** Interactive $\ell_p$-Norm unit ball (`p` from `0.5` to `∞`), Dot Product & Cosine Angle projection, and Eigenvector stretch/shear canvas (`linear-algebra.html`).
  - **Probability & Bit-Layout Bars (`ProbabilityBarPlot`):** Interactive Softmax Temperature $\tau$ & Cross-Entropy bars (`softmax-regression.html`), Bayes Diagnostic Testing base-rate fallacy bars (`probability.html`), Coin Toss Law of Large Numbers convergence, and IEEE-754 `float32/float16/int64` bit layout (`ndarray.html`).
  - **Calculus & Optimization Overlays (`PlotView` v2):** Semantic X/Y axis labels, Secant-to-Tangent limit error gap $\Delta$, Finite-Difference numerical vs analytical V-curve, and interactive SGD Learning Rate trajectory (`converging` / `oscillating` / `diverging`).
- **3-Layer Pedagogical Clarity Banner (`ClarityHeader`):** Every visualization opens with Core Intuition (1 sentence), Live Numeric Substitution Strip (updates dynamically as sliders move), Interactive Experiment Prompt, and a Concrete Sample Transparency badge.
- **10-Op `TensorGridD3` v2:** Added interactive memory/shape simulations for `broadcast`, `reshape`, `slice`, `concat`, `reduce` (`keepdims`), `transpose`, `matmul`, `inplace` (`id(Z)` before/after), `dataframe` (NaN imputation + One-Hot), and `create`, with a 3-step visual rule strip, 40px cells, and curved SVG provenance arrows.
- **Upgraded `ComputationGraphD3` & `TableView`:** Added `All | Forward | Backward` pass filter, interactive `detach()` gradient-cut toggle, clickable Chain Rule breakdown bar, and automatic `Symbols & Anatomy` fallback in `TableView` when a topic has no numeric plot.
- **Cleaner Topic Extraction:** Excluded non-visual sections (`Summary`, `Exercises`, `References`) from topic chip injection, filtered junk inline LaTeX fragments (e.g. `[1] [1]`, `3 \times 4`), and upgraded LaTeX normalization (`\hat`, `\tilde`, `\bar`, `x^{(i)}`, `\textrm`, `\operatorname*`).
- **AI Prompt v2 (Manual Trigger Preserved):** Updated Gemini/Ollama structured prompt to enforce Zero-Fake-Plot and 3-layer Clarity while keeping the manual `"Phân tích sâu AI"` button to conserve free-tier quota.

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
