# D2L Monokai & Visual Learning Studio

[![Manifest V3](https://img.shields.io/badge/Chrome%20%2F%20Edge-Manifest%20V3-a6e22e?style=flat-square&logo=googlechrome&logoColor=272822)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-66d9ef?style=flat-square&logo=typescript&logoColor=272822)](https://www.typescriptlang.org/)
[![WXT](https://img.shields.io/badge/Built%20with-WXT-f92672?style=flat-square)](https://wxt.dev/)
[![Bilingual VI/EN](https://img.shields.io/badge/Language-VI%20%2F%20EN-fd971f?style=flat-square)](#tính-năng-nổi-bật--features)
[![License: MIT](https://img.shields.io/badge/License-MIT-ae81ff?style=flat-square)](LICENSE)

> **Monokai Dark Mode chuẩn (Zero-FOUC)** & **Visual Learning Studio tương tác** dành cho sách **[Dive into Deep Learning (`d2l.ai`)](https://d2l.ai/chapter_preliminaries/ndarray.html)** — chọn **1 công thức**, **1 nhóm công thức**, hoặc **1 chủ đề bài học** để vẽ tức thì **Đồ thị 2D/3D**, **Bảng biểu số liệu sống**, và **Hình vẽ Tensor / Broadcasting / Autograd Computation Graph**.

---

## Ảnh chụp Thực tế trên `https://d2l.ai` (Screenshots)

### 1. Monokai Dark Mode + Smart Matplotlib SVG + Gom nhóm Công thức
| Trang `1.1 Data Manipulation` (`ndarray.html`) | Chọn nhóm Công thức (`Shift+Click`) trên `calculus.html` |
| :---: | :---: |
| ![Monokai Dark Mode trên ndarray.html](docs/screenshots/live-ndarray-monokai.png) | ![Gom nhóm công thức trên calculus.html](docs/screenshots/live-calculus-group-selection.png) |

### 2. Visual Learning Studio (`v1.2.0` — Giải thích Luỹ tiến theo Chương + Bố cục Plot-First)
| Đồ thị 2D, Dự đoán 10s & Thế số sống | Chuẩn $\ell_p$ & Vector 2D (`linear-algebra.html`) | Softmax & Xác suất (`softmax-regression.html`) | Lưới Tensor 10 phép toán (`ndarray.html`) |
| :---: | :---: | :---: | :---: |
| ![PlotView](docs/screenshots/live-studio-plot.png) | ![VectorNorm](docs/screenshots/live-studio-vector-norm.png) | ![SoftmaxBars](docs/screenshots/live-studio-softmax-bars.png) | ![TensorGrid](docs/screenshots/live-studio-tensor-broadcast.png) |

| Scaled Dot-Product Attention (`d_k`) | Tích chập 2D (`Conv2D` Padding & Stride) | Ôn tập Chủ động FSRS-4.5 (Cloze & Anki) |
| :---: | :---: | :---: |
| ![Attention](docs/screenshots/live-studio-attention.png) | ![Conv2D](docs/screenshots/live-studio-conv2d.png) | ![FSRSRecall](docs/screenshots/live-studio-recall.png) |

---

## Tính năng nổi bật / Features

- **🎨 Monokai Dark Mode không chớp trắng (Zero-FOUC):**
  - 2 preset **Monokai Classic (`#272822`)** & **Monokai Pro (`#1E1F1C`)** + chế độ Sáng gốc, phủ toàn bộ bố cục Quarto (`#quarto-sidebar`, `#quarto-document-content`, `#quarto-margin-sidebar`, bảng, callout, MathJax 3).
  - Highlight chuẩn 29 class token Pandoc/Python, tối ưu nền tối thông minh cho hình SVG Matplotlib (kèm nút `☀/☾ SVG` riêng trên từng hình).
  - **Khoá tab Framework** (`PyTorch` / `JAX` / `TensorFlow` / `MXNet`) và **Focus Reading Mode** (`Alt+Z`).
- **🎯 Chọn 3 Cấp độ trực tiếp trên bài học:**
  1. **1 Công thức:** Di chuột → bấm **`✨ Minh hoạ`** (hoặc `Alt+Click`).
  2. **Nhóm Công thức:** Giữ **`Shift+Click`** nhiều công thức (hoặc bấm **`+ Nhóm`**) → vẽ so sánh chồng lớp & bảng đối chiếu.
  3. **Chủ đề / Vùng chọn:** Bấm chip **`📊 Minh hoạ chủ đề`** cạnh các tiêu đề mục (`Broadcasting`, `Reshaping`, `Derivatives`, `Activations`...) hoặc bôi đen văn bản/code.
- **📊 3 Kiểu Minh hoạ Đúng Bản Chất Toán Học (`Zero-Fake-Plot` + Thanh trượt `60fps`):**
  - **Clarity Banner 3 tầng:** Mỗi thẻ minh hoạ đều mở đầu bằng *Trực giác cốt lõi*, *Thay số trực tiếp theo thanh trượt*, *Gợi ý tự thử nghiệm*, và nhãn minh bạch ví dụ cụ thể.
  - **Đồ thị chuyên biệt 5 chế độ (tự ẩn tab Đồ thị với các mục thuần cấu trúc Tensor/Pandas):** Đường cong 2D + đạo hàm $f'(x)$ + tiếp tuyến động + cực trị; **Cát tuyến tiến tới Tiếp tuyến** ($\Delta h \to 0$); **Quỹ đạo SGD** (hội tụ / dao động / phân kỳ); **Không gian Vector 2D** (hình cầu đơn vị chuẩn $\ell_p$, tích vô hướng & góc $\theta$, vector riêng); **Biểu đồ cột Xác suất & Bit-layout** (Softmax $\tau$, Bayes chẩn đoán y khoa, Luật Số Lớn, IEEE-754 `float32/float16/int64`); và bề mặt 3D Loss Landscape.
  - **Bảng biểu & Giải phẫu Ký hiệu:** Bảng giá trị sống (cho phép nhập thêm điểm kiểm chứng & copy Markdown), Từ điển Ký hiệu & Tensor Shape (tự động mở mặc định cho mục không có đồ thị số), Bảng đối chiếu.
  - **Hình vẽ 10 phép toán Tensor/Pandas & Autograd `detach()`:** Lưới **Tensor & Pandas** (`Broadcasting`, `Reshape`, `Slice`, `Concat`, `Reduce/keepdims`, `Transpose`, `MatMul`, `In-Place id(Z)`, `DataFrame NaN/One-Hot`, `Create`) với thanh quy tắc 3 bước & mũi tên nguồn gốc SVG; **Đồ thị tính toán Reverse-Mode Autograd** có bộ lọc `All / Forward / Backward`, công tắc ngắt gradient **`detach()`**, và thanh giải phẫu Chain Rule; cùng **Sơ đồ Mermaid**.
- **📖 Giải thích Chuyên sâu Luỹ tiến theo Chương (`v1.2.0` — Tab `Giải thích`):**
  - Tự nhận diện cấp độ chương (`Ch.1` → `Ch.15`): **không nhắc lại dài dòng kiến thức chương cũ** (chỉ tóm gọn thành 1 dòng nhắc nhớ ≤20 từ và tự gập nhóm ký hiệu nền trong `Bảng biểu`), dành trọn không gian giải thích sâu **Trọng tâm riêng của tiểu mục hiện tại • Cơ chế & Biến đổi từng bước • Bẫy thực chiến dễ nhầm** (như Masked Softmax `−1e6` vs `0`, `AdamW` decoupled decay, `BatchNorm` vs `LayerNorm`, `1×1 Conv`).
  - **Bố cục Plot-First chống mỏi cuộn:** Đồ thị và Thanh trượt luôn nằm liền kề ngay nửa trên khung nhìn laptop mà không cần cuộn trang.
- **🧠 Bộ 7 Công cụ Tăng tốc Hiệu quả Học tập (`100% Offline`):**
  1. **Hover Reference Peek & Symbol Trace (*ScholarPhi*):** Di chuột lên `Equation / Figure / Section` (kể cả khác chương) để xem trước không cần cuộn trang; tự tô sáng đồng bộ biến toán học trong các công thức và ô code xung quanh.
  2. **Inline Tensor Shape Gutter & Scratch ↔ Concise:** Tự suy luận & gắn chú thích `# → (m, n) [broadcast / keepdim]` dọc lề phải dòng code Python, liên kết bấm từ bảng ký hiệu nhảy thẳng tới dòng code tương ứng, kèm thẻ đối chiếu *From-Scratch vs Concise*.
  3. **Dự đoán 10 giây (`Predict-Before-Reveal`) & Kịch bản Phá thử:** Đặt câu hỏi dự đoán trước khi thanh trượt tự chạy chứng minh + nút 1-click phá thử mô hình (`η phân kỳ`, `d_k bão hoà`, `bỏ padding`).
  4. **Sổ tay Ôn tập Chủ động FSRS-4.5:** Tự sinh 3 thẻ nhớ nguyên tử (*KaTeX Cloze*, *Trực giác*, *Toán → Code*), lập lịch FSRS-4.5 và xuất 1-click ra **Anki (`.tsv` chuẩn MathJax)** & **Obsidian (`.md`)**.
  5. **Trạm luyện Bài tập `Exercises`:** Tick tiến độ `Đã giải: X/N`, nút `Thử trong Studio`, khung nháp tự lưu cục bộ và **Gợi ý mở dần 3 tầng**.
  6. **Bản đồ Kiến thức Nền (`Prerequisites`) & Tiến độ Sidebar:** Mở nhanh kiến thức tiên quyết ngay trong Studio kèm nút `← Quay lại` + chấm trạng thái nắm vững phẳng trên `#quarto-sidebar`.
  7. **Ghi chú Lề bền vững, Khôi phục Thẻ ghim & Tóm tắt Chương (`.md`):** Bôi đen tạo ghi chú lề tự khôi phục khi quay lại bài và xuất 1-click toàn bộ công thức + Tensor Shape + ghi chú của chương ra Markdown.
- **🌐 Song ngữ `VI / EN` tức thì:** Nút chuyển đổi `VI | EN` ngay trên thanh tiêu đề Popup & SidePanel.
- **⚡ Hybrid Engine (Offline Toàn diện Chương 1–12 `<50ms` + AI Tuỳ chọn / Tự động):**
  - **Mặc định Offline 100% không cần bấm AI:** 28 mẫu chủ đề D2L từ Chương 1 đến Chương 12 (Tensor, Linear Algebra, Calculus, Probability, Softmax, Weight Decay, Xavier, Dropout, Conv2D, Pooling, BatchNorm, ResNet, RNN/BPTT Clipping, LSTM/GRU, Scaled Dot-Product Attention, Positional Encoding, Warmup+Cosine LR, Momentum/Adam, Entropy/KL, Huber) + bộ **Chiếu Ký hiệu Tự động** (tự biên dịch tích vô hướng $\mathbf{w}^\top\mathbf{x}$, chuẩn $\|\mathbf{w}\|_2^2$, tổng $\sum$, hàm phân nhánh `\begin{cases}`).
  - **AI nâng cao (BYOK — Gemini Free Tier & Local Ollama):** Giữ nút thủ công **`Phân tích sâu AI`** để tiết kiệm quota, đồng thời có thêm công tắc tuỳ chọn **`Tự động gọi AI khi gặp công thức lạ`** (lý tưởng khi dùng Local Ollama miễn phí).
- **📌 Ghim vào bài & Lưu sổ tay:** Ghim thẻ minh hoạ trực tiếp xuống dưới mục bài học (cô lập Shadow DOM) và lưu vào Sổ tay học tập (IndexedDB).

---

## Cài đặt & Sử dụng nhanh (Quick Start)

### Yêu cầu hệ thống
- **Trình duyệt:** Chrome **114+**, Edge **114+**, Brave hoặc trình duyệt nhân Chromium hỗ trợ Manifest V3 & Side Panel.
- **Để build từ mã nguồn:** Node.js **20+** và `npm`.
- **Chạy Offline / Gemini API Free Tier:** Máy tính phổ thông bất kỳ (~30–80 MB RAM, không cần GPU).
- **Chạy Local Ollama (tuỳ chọn):** RAM 8 GB (model 3B–4B) hoặc 16 GB / GPU 6–8 GB VRAM (model 7B–8B như `qwen2.5:7b`).

### Cách 1: Build từ mã nguồn
```bash
git clone https://github.com/Scheiren/d2l-learning-extension.git
cd d2l-learning-extension
npm install
npm run build
```

### Cách 2: Nạp vào Chrome / Edge
1. Mở `chrome://extensions` (hoặc `edge://extensions`).
2. Bật **Developer mode** ở góc trên bên phải.
3. Bấm **Load unpacked** và chọn thư mục `.output/chrome-mv3`.
4. Mở một trang bất kỳ trên [`https://d2l.ai`](https://d2l.ai/chapter_preliminaries/ndarray.html) và trải nghiệm!

---

## Cấu hình AI Tuỳ chọn (Gemini Free Tier & Local Ollama)

Mở SidePanel (`Alt+V`) → bấm nút **`🤖 AI`**:

1. **Gemini API (Free Tier):**
   - Tạo API key miễn phí tại [Google AI Studio](https://aistudio.google.com/apikey), dán vào ô API Key và chọn `gemini-2.5-flash` hoặc `gemini-2.5-flash-lite`.
   - API key chỉ được lưu cục bộ trong `chrome.storage.local` trên máy bạn.
2. **Local Ollama (Chạy offline trên máy bạn):**
   - Cài đặt [Ollama](https://ollama.com/) và tải 1 model (ví dụ `ollama pull qwen2.5:7b`).
   - Bấm **`🔍 Quét model Ollama`** trong SidePanel để tự nhận diện model.
   - *Lưu ý CORS trên Windows/macOS/Linux:* Nếu Ollama trả về `HTTP 403`, cấp phép origin rồi khởi động lại Ollama:
     ```powershell
     # Windows PowerShell
     setx OLLAMA_ORIGINS "*"
     ```
     ```bash
     # macOS / Linux
     OLLAMA_ORIGINS="*" ollama serve
     ```

---

## Phím tắt (Shortcuts)

| Thao tác / Phím tắt | Chức năng |
| --- | --- |
| `Alt + V` | Mở / đóng Visual Learning Studio (Side Panel) |
| `Alt + Z` | Bật / tắt Focus Reading Mode (ẩn 2 thanh bên trên `d2l.ai`) |
| `Alt + Click` vào công thức | Minh hoạ nhanh 1 công thức ngay lập tức |
| `Shift + Click` vào nhiều công thức | Gom nhiều công thức vào khay so sánh nhóm |

---

## Kiến trúc & Lệnh phát triển

```text
├── entrypoints/
│   ├── monokai-early.content/   # Zero-FOUC Monokai CSS & theme boot (document_start)
│   ├── mathjax-bridge.content.ts# MAIN-world MathJax 3 lossless LaTeX extractor
│   ├── selection-ui.content/    # Shadow DOM hover pills, Group Basket, Topic chips & Pinned cards
│   ├── background.ts            # MV3 Service Worker (SidePanel, ContextMenu, Gemini/Ollama proxy)
│   ├── sidepanel/               # Visual Learning Studio UI (VI/EN, Sliders, Plots, Tables, Diagrams)
│   └── popup/                   # Quick controls popup
├── src/
│   ├── extractor/               # LaTeX normalizer, Python tensor parser, Quarto context scraper
│   ├── engine/                  # Zero-eval MathJS AST, symbolic derivative, Autograd DAG, AI synthesizer
│   ├── components/              # PlotView, TableView, TensorGridD3, ComputationGraphD3, MermaidDiagram
│   ├── i18n/                    # Bilingual VI / EN dictionary
│   └── storage/                 # Typed chrome.storage.local & IndexedDB notebook store
└── tests/
    ├── unit/                    # 16 Vitest suites (43 unit & React UI integration tests)
    └── e2e/                     # Automated Chromium MV3, AI proxy, 3-theme & 10-chapter live d2l.ai verification
```

```bash
npm run compile    # Kiểm tra TypeScript strict
npm run test:unit  # Chạy 43 unit & React UI integration tests
npm run test:e2e   # Chạy kiểm thử E2E trên Chromium MV3 thật + AI Proxy + 3 Theme
npm run build      # Build bản production tại .output/chrome-mv3
npm run zip        # Đóng gói file .zip sẵn sàng phát hành
```

---

## License

Distributed under the **MIT License**. See [LICENSE](LICENSE) for details.
