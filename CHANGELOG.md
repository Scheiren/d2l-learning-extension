# Changelog

All notable changes to **D2L Monokai & Visual Learning Studio** are documented here.

## [1.2.0] - 2027-01-02

### Progressive Chapter-Scoped Pedagogy, Plot-First Ergonomics & 4D CNN Shapes
- **Progressive Chapter-Aware Deep Explanation Tab (`Giải thích` / `Deep Guide`):** Added a dedicated section-focused explanation engine (`progressive-explanations.ts`) that detects the active chapter stage (`Ch.1`–`Ch.15`), avoids re-explaining earlier-chapter basics (compressing them into a single ≤20-word 1-line recall), and delivers deep subsection-specific breakdowns (*Core Problem Solved*, *3–4 Step Derivation/Mechanics*, and *Practical Pitfalls* such as Masked Softmax `-1e6` vs `0`, `AdamW` decoupled decay, `LayerNorm` vs `BatchNorm`, Pre-Activation ResNet).
- **Prior-Chapter Symbol Folding & Prerequisite Fading:** In later chapters (`Ch > 1`), `TableView` automatically folds baseline primitives already taught in earlier chapters (`shape`, `stride`, `ᵀ`, `Σ`, basic logits) behind a 1-line expandable footer so focal symbols stay prominent; `Prerequisites` in `Ch > 3` condense into a 1-line summary with `[Ôn nhanh]`.
- **Plot-First Laptop Ergonomics:** Reordered `VisualWorkspaceCard` so Modality Tabs + Active Plot/Diagram + Parameter Sliders sit immediately above the fold on 768px–900px laptop screens without vertical scrolling; `Predict-Before-Reveal` supports 1-click folding once answered.
- **4D CNN & `nn.Sequential` Tensor Shape Inlay Engine v2:** Upgraded `tensor-shape-inlay.ts` to propagate 4D `(B, C, H, W)` shapes layer-by-layer across multi-line `nn.Sequential` pipelines (`Conv2d`/`LazyConv2d`, `MaxPool2d`/`AvgPool2d`, `AdaptiveAvgPool2d`, `Flatten`, `Linear`/`LazyLinear`), plus `.unsqueeze`, `.squeeze`, `.permute`, `.transpose(d0, d1)`, `torch.bmm`, and explicit `# ✕ broadcast mismatch` warnings.
- **Exercise-Specific Hints & Zero-Eval Math Quick-Check:** Upgraded `exercise-workbench.ts` to link directly to `Equation X.Y.Z` references and problem-specific math (Hessian/convexity, FP32 `LogSumExp`, Conv MACs/params, Dropout variance) and embedded a live zero-`eval` formula calculator right inside each exercise's Scratchpad.

## [1.1.0] - 2027-01-02

### Cognitive-Science Learning Engine Overhaul (All 7 Offline Modules)
- **Just-in-Time Hover Reference Peek & Symbol Co-Highlighting (*ScholarPhi*):** Hover any `Equation`, `Figure`, or `Section` cross-reference on `d2l.ai` (both same-page and cross-chapter via same-origin cached fetch) for a zero-scroll flat Monokai preview card with 1-click `[Minh hoạ]`; hovering inline math variables highlights matching equations and Python tokens in the section.
- **X-Ray Inline Tensor Shape Gutter & Bidirectional Math ↔ Code:** Static Python shape tracker (`tensor-shape-inlay.ts`) annotates active Python code lines with flat `# → (m, n)` / `[broadcast]` / `[keepdim]` hints (with per-block `Shapes: ON/OFF` toggle), clickable `Code` cells in `TableView` scroll & flash matching Python blocks on `d2l.ai`, and dual chapters display a collapsible **Scratch ↔ Concise** diff card.
- **Predict-Before-Reveal (10s Micro-Challenges) & 1-Click Failure-Mode Lab:** Deterministic offline prediction prompts ask learners to commit before sliders move to prove the answer; 1-click Failure-Mode chips intentionally break & restore models (`η = 0.37` SGD divergence, `d_k = 256` Attention saturation, `p = 0` Conv2D collapse, Xavier vanishing/exploding).
- **FSRS-4.5 Active Recall Deck & Anki / Obsidian Export:** Saving a visual note auto-generates 3 atomic STEM recall cards (*KaTeX Formula Cloze*, *Core Intuition*, *Math → PyTorch Code*), scheduled locally via FSRS-4.5 (`Stability / Difficulty / Retrievability`, target 90% retention) with topbar due badge (`Ôn: K`) and 1-click **Anki `.tsv` (MathJax)** & **Obsidian `.md`** export.
- **Guided Exercise Workbench & 3-Stage Faded Scaffolding:** Transforms D2L's 19–27 end-of-chapter `Exercises` into trackable study items with completion checkboxes (`Đã giải: X/N`), `[Thử trong Studio]`, auto-saved local Scratchpad, and 3-stage progressive hints.
- **Prerequisite Concept Radar & Sidebar Mastery Indicators:** Clickable prerequisite chips inside Studio (`Attention → [Dot Product • Softmax • Broadcasting]`) with `← Quay lại` history stack, plus flat `6px` mastery squares on `#quarto-sidebar`.
- **Persistent Margin Notes, Pinned Card Restoration & Chapter Cheat-Sheet (`.md`):** `[+ Ghi chú lề]` attaches persistent flat margin notes to chapters, pinned visual cards restore automatically on revisit, and 1-click `.md` compiles an entire chapter's equations, inferred tensor shapes, and margin notes into a study cheat-sheet.

## [1.0.4] - 2027-01-02

### Flat Authentic Monokai UI Redesign
- **Exact Outer Monokai Palette Parity (Zero Gradients):** Removed the rainbow prism bar, gradient brand badge, neon SVG blur glows (`feGaussianBlur`), and glowing box-shadows. Aligned SidePanel, Popup, and SVG canvases 1-to-1 with the outer `d2l.ai` Monokai theme (`#272822` base, `#1e1f1c` deep/code surface, `#2d2e27` card, `#3e3d32` borders; plus `Monokai Pro #221f22` and `Light #ffffff`).
- **Icon & Emoji Cleanup:** Removed all decorative `lucide-react` icons and UI emojis across Topbar, Popup, Tabs, Sub-tabs, Sliders, ClarityHeader, Tables, Diagrams, and on-page topic chips — replacing them with crisp, flat Monokai typography and clean sharp borders (`4px`–`6px` radius).
- **Fixed Duplicate Checkbox:** Removed an accidental duplicate `autoAiFallback` checkbox in the SidePanel empty-state view.

## [1.0.3] - 2026-12-31

### Full Deep Learning Offline Engine (Chapters 1–12 — Zero AI Clicks Needed)
- **Universal Symbolic Projection (`math-ast.ts`):** Automatically projects real D2L symbolic formulas (`\mathbf{w}^\top \mathbf{x} + b`, `\|\mathbf{w}\|_2^2`, `\frac{1}{n}\sum_{i=1}^n ...`, `\mathbb{E}[\cdot]`, piecewise `\begin{cases}...\end{cases}`, `\odot`, `\log_2`, `\ell`) into transparent 1D interactive curves with a live projection badge — eliminating manual AI clicks while keeping pure set declarations (`\in \mathbb{R}^{n\times q}`) honestly plot-free.
- **14 New Deep Learning Offline Presets (Chapters 5–12, total 28 D2L presets):**
  - **Scaled Dot-Product Attention & Transformer (`attention-weights`):** Interactive side-by-side comparison of Unscaled `softmax(QKᵀ)` saturation vs Scaled `softmax(QKᵀ / √d_k)` as `d_k` grows.
  - **2D Convolution, Padding & Stride (`conv2d-output`):** Interactive `(H + 2p)` padded input grid, highlighted `k×k` sliding kernel window, and exact output feature map `O = ⌊(H − k + 2p)/s⌋ + 1`.
  - **Dropout Inverted Scaling (`dropout-mask`):** Live neuron mask & `1/(1−p)` survivor scaling proving `E[h'] = h`.
  - **Plus instant offline visualizers for:** Sinusoidal Positional Encoding, Pooling, BatchNorm/LayerNorm, ResNet Skip Highway (`H(x) = F(x) + x` + `detach()`), Weight Decay ($L_2$), Xavier/Numerical Stability, RNN/BPTT Gradient Clipping, LSTM/GRU Memory Retention ($f_t^k$), Warmup + Cosine Annealing LR Scheduler, Momentum/Adam EWMA, Binary Entropy / KL Divergence, and Huber vs MSE vs MAE Loss.
- **Opt-In Auto-AI Fallback Toggle:** Added `"Tự động gọi AI khi gặp công thức lạ"` toggle in the AI drawer (recommended with free unlimited Local Ollama; off by default to conserve Gemini Free Tier quota).
- **Expanded Verification:** Verified live on **9 real `https://d2l.ai` chapters** (Ch 1–11: `ndarray`, `calculus`, `linear-algebra`, `softmax-regression`, `dropout`, `conv-layer`, `resnet`, `rnn`, `attention-scoring-functions`) + end-to-end MV3 Service Worker ↔ local HTTP Ollama proxy test (`14` unit suites / `35` tests).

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
