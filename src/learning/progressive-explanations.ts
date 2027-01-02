import type { SelectionBundle } from '../types/selection';
import type { SymbolRow, VisualSpec } from '../types/visual-spec';
import { computeSymbolicDerivative } from '../engine/math-ast';

export interface ProgressiveSectionGuide {
  chapterNumber: number;
  sectionLabel: string;
  whyThisMattersVi: string;
  whyThisMattersEn: string;
  deepStepsVi: string[];
  deepStepsEn: string[];
  pitfallVi: string;
  pitfallEn: string;
  priorRecallVi?: string;
  priorRecallEn?: string;
}

const URL_CHAPTER_MAP: Array<[RegExp, number]> = [
  [/chapter_preliminaries/, 1],
  [/chapter_linear-regression/, 2],
  [/chapter_linear-classification/, 3],
  [/chapter_multilayer-perceptrons/, 5],
  [/chapter_builders-guide/, 6],
  [/chapter_convolutional-neural-networks/, 7],
  [/chapter_convolutional-modern/, 8],
  [/chapter_recurrent-neural-networks/, 9],
  [/chapter_recurrent-modern/, 10],
  [/chapter_attention-mechanisms-and-transformers/, 11],
  [/chapter_optimization/, 12],
  [/chapter_computational-performance/, 13],
  [/chapter_computer-vision/, 14],
  [/chapter_natural-language-processing/, 15],
];

export function detectChapterStage(selection: SelectionBundle): number {
  for (const [re, ch] of URL_CHAPTER_MAP) {
    if (re.test(selection.pageUrl)) return ch;
  }
  const numMatch =
    selection.sectionTitle.trim().match(/^(\d+)\./) ??
    selection.pageTitle.trim().match(/^(\d+)\./);
  if (numMatch) {
    const n = Number(numMatch[1]);
    if (Number.isFinite(n) && n >= 1 && n <= 25) return n;
  }
  return 1;
}

export function inferSymbolOriginChapter(sym: SymbolRow): number {
  if (sym.introducedInChapter) return sym.introducedInChapter;
  const tex = sym.symbolLatex.toLowerCase();
  const code = sym.codeEquiv.toLowerCase();

  if (/shape|stride|axis|dim|float32|bfloat16|int8|\\top|\^t|\\sum|\\mathbb\{e\}|\\nabla/.test(`${tex} ${code}`)) {
    return 1;
  }
  if (/^(\\eta|lr)$/.test(tex) || /w\^\{\(t\+1\)\}/.test(tex)) {
    return 2;
  }
  if (/^o_j$/.test(tex) || /^torch\.softmax\(o/.test(code)) {
    return 3;
  }
  if (/^\\text\{relu\}|^\\sigma\(x\)|^\\tanh\(x\)/.test(tex)) {
    return 5;
  }
  return 99; // Treated as current-section focal symbol
}

/**
 * Separates focal symbols of the current chapter/section from foundational
 * symbols already taught in earlier chapters so advanced chapters stay laser-focused.
 */
export function partitionSymbolsByChapterStage(
  symbols: SymbolRow[],
  currentChapter: number,
): { focused: SymbolRow[]; prior: SymbolRow[] } {
  if (currentChapter <= 1 || symbols.length <= 2) {
    return { focused: symbols, prior: [] };
  }

  const focused: SymbolRow[] = [];
  const prior: SymbolRow[] = [];

  for (const s of symbols) {
    const origin = inferSymbolOriginChapter(s);
    if (origin < currentChapter) prior.push(s);
    else focused.push(s);
  }

  // Never leave focused list empty
  if (focused.length === 0) {
    return { focused: symbols.slice(0, 2), prior: symbols.slice(2) };
  }
  return { focused, prior };
}

interface DomainGuideTemplate {
  match: (key: string) => boolean;
  whyVi: string;
  whyEn: string;
  stepsVi: string[];
  stepsEn: string[];
  pitfallVi: string;
  pitfallEn: string;
  priorVi?: string;
  priorEn?: string;
}

const SUBSECTION_AND_TOPIC_GUIDES: DomainGuideTemplate[] = [
  // Subsection-specific: Masked Softmax / Causal Masking (Ch 10/11)
  {
    match: (k) => /masked softmax|causal mask|masking/.test(k),
    whyVi:
      'Trong chuỗi độ dài khác nhau (padding) hoặc bộ giải mã tự hồi quy (decoder), mô hình tuyệt đối không được phép "nhìn trộm" token đệm <pad> hoặc token tương lai tại bước t+1.',
    whyEn:
      'Variable-length batches and autoregressive decoders must strictly block attention to <pad> tokens and future positions > t.',
    stepsVi: [
      '1. Tạo mặt nạ nhị phân M cùng kích thước ma trận điểm số S (n × m): vị trí hợp lệ giữ nguyên, vị trí cấm đánh dấu mask.',
      '2. Gán điểm số tại các ô bị cấm thành một số âm cực lớn (ví dụ −1e6) TRƯỚC khi đưa vào hàm mũ exp(·).',
      '3. Khi tính exp(−1e6) ≈ 0, các vị trí cấm đóng góp đúng 0 vào cả tử số lẫn mẫu số chuẩn hoá, đảm bảo tổng các trọng số hợp lệ vẫn bằng đúng 100%.',
    ],
    stepsEn: [
      '1. Construct validity mask M matching score matrix S (n × m) for valid lengths or causal prefix ≤ t.',
      '2. Fill masked coordinates with a large negative constant (−1e6) BEFORE exponentiation.',
      '3. Since exp(−1e6) ≈ 0, masked positions vanish from both numerator and partition sum so valid weights still sum to 1.',
    ],
    pitfallVi:
      'Sai lầm kinh điển: gán ô cấm bằng 0 thay vì −1e6 trước Softmax (vì exp(0) = 1 > 0 nên token rác vẫn ăn trọng số!), hoặc dùng −inf khi cả hàng đều bị mask gây ra 0/0 = NaN.',
    pitfallEn:
      'Classic bug: masking with 0 before Softmax (exp(0) = 1 leaks weight!) or using −inf on an all-masked row (producing 0/0 = NaN).',
    priorVi: 'Nhắc gọn Ch 3.1: Softmax biến vector điểm thực thành phân phối dương tổng bằng 1 (bất biến khi tịnh tiến hằng số).',
    priorEn: 'Ch 3.1 recall: Softmax maps real scores to a positive simplex summing to 1.',
  },
  // Scaled Dot-Product Attention & Score Variance (Ch 10/11)
  {
    match: (k) => /attention|transformer|dot-product/.test(k) && !/positional/.test(k),
    whyVi:
      'Thay vì nén toàn bộ câu vào 1 vector cố định như RNN, mục này cho phép mỗi Query truy xuất trực tiếp mọi Key song song với độ phức tạp đường truyền thông tin chỉ O(1) bước.',
    whyEn:
      'Replaces RNN sequential bottlenecks with direct O(1)-hop content-based retrieval from Queries to Keys in parallel.',
    stepsVi: [
      '1. Giả sử các chiều của q, k độc lập có trung bình 0, phương sai 1 → tích vô hướng qᵀk = Σ qᵢkᵢ có trung bình 0 nhưng phương sai phình lên thành d_k.',
      '2. Chia điểm số cho √d_k đưa độ lệch chuẩn trở về đúng 1 bất kể d_k = 64 hay 512, giữ các logit nằm trong vùng tuyến tính nhạy của hàm chuẩn hoá.',
      '3. Nhân ma trận trọng số α (n × m) với V (m × d_v) tạo ra tổ hợp lồi của các vector Value — mỗi hàng đầu ra là bản tóm tắt ngữ cảnh riêng cho đúng Query đó.',
    ],
    stepsEn: [
      '1. For zero-mean unit-variance q, k ∈ ℝ^{d_k}, inner product qᵀk accumulates variance Var(qᵀk) = d_k.',
      '2. Dividing by √d_k restores unit variance regardless of head size, keeping scores inside the high-gradient region.',
      '3. Multiplying α (n × m) by V (m × d_v) computes a convex combination of Values tailored to each Query.',
    ],
    pitfallVi:
      'Đừng nhầm chiều ma trận: QKᵀ có kích thước (số_query × số_key) chứ KHÔNG phải (d_k × d_k) — vì vậy bộ nhớ Attention tăng bậc hai O(L²) theo độ dài chuỗi L!',
    pitfallEn:
      'Watch matrix order: QKᵀ has shape (num_queries × num_keys), NOT (d_k × d_k) — causing O(L²) memory scaling in sequence length L!',
    priorVi: 'Nhắc gọn Ch 1.3 & 3.1: qᵀk đo độ cùng hướng hai vector; Softmax chuẩn hoá từng hàng về tổng 1.',
    priorEn: 'Ch 1.3 & 3.1 recall: qᵀk measures vector alignment; row-wise Softmax normalizes weights to 1.',
  },
  // Positional Encoding (Ch 10/11)
  {
    match: (k) => /positional encoding|rope|rotary/.test(k),
    whyVi:
      'Phép Attention bất biến với hoán vị (đảo thứ tự từ trong câu không làm đổi tập hợp Q, K, V), nên bắt buộc phải bơm thông tin vị trí trực tiếp vào biểu diễn đầu vào.',
    whyEn:
      'Self-attention is permutation-equivariant (word order blind), requiring explicit position signals injected into token embeddings.',
    stepsVi: [
      '1. Mỗi cặp chiều (2i, 2i+1) được gán một tần số góc ωᵢ = 1 / 10000^(2i/d) giảm theo cấp số nhân từ bước sóng ngắn (2π) tới rất dài (20000π).',
      '2. Dùng cặp (sin(pos·ωᵢ), cos(pos·ωᵢ)) giúp vị trí tương đối PE(pos + δ) biểu diễn được thành phép quay tuyến tính 2×2 chỉ phụ thuộc độ lệch δ!',
      '3. Cộng trực tiếp X + P (không nối concat) để tiết kiệm tham số vì không gian embedding chiều cao d ≥ 512 đủ trực giao để tách ngữ nghĩa và vị trí.',
    ],
    stepsEn: [
      '1. Each dimension pair (2i, 2i+1) gets geometric frequency ωᵢ = 1 / 10000^(2i/d) spanning local to global wavelengths.',
      '2. Pairing sin and cos lets shifted position PE(pos + δ) be expressed as a 2×2 rotation matrix depending solely on offset δ.',
      '3. P is added elementwise (X + P) rather than concatenated, preserving model width d.',
    ],
    pitfallVi:
      'Trong code PyTorch, P có shape (1, max_len, d) phải cắt P[:, :X.shape[1], :] theo đúng chiều dài thực của batch hiện tại trước khi cộng broadcast.',
    pitfallEn:
      'Always slice P[:, :X.shape[1], :] to the current batch sequence length before broadcasting X + P.',
    priorVi: 'Nhắc gọn Ch 1.1: Phép cộng X(B, L, d) + P(1, L, d) tự nhân bản P qua trục batch nhờ Broadcasting.',
    priorEn: 'Ch 1.1 recall: X(B, L, d) + P(1, L, d) broadcasts P across the batch dimension.',
  },
  // Conv2D, Padding, Stride & Channels (Ch 7)
  {
    match: (k) =>
      /conv2d|convolutions? for images|padding|stride|channels|lenet|alexnet|vgg|googlenet|inception|\bnin\b/.test(
        k,
      ),
    whyVi:
      'Nếu dùng tầng Linear đầy đủ cho ảnh 1000×1000×3 với 1 triệu nơ-ron ẩn sẽ cần 3×10¹² tham số (3 TB RAM!); tích chập khai thác tính bất biến tịnh tiến và tính cục bộ để giảm còn vài trăm tham số.',
    whyEn:
      'Dense layers on megapixel images require trillions of weights; convolution exploits translation invariance and locality to share a tiny k×k kernel.',
    stepsVi: [
      '1. Chia sẻ tham số (Translation Invariance): Cùng một bộ lọc K(k_h × k_w) quét qua mọi toạ độ (i, j), nên vật thể dịch chuyển ở đâu cũng kích hoạt cùng đặc trưng.',
      '2. Đa kênh (C_in → C_out): Mỗi bộ lọc thực chất là khối 3D (C_in × k_h × k_w) cộng gộp qua toàn bộ C_in kênh vào để sinh ra 1 kênh ra; cần C_out bộ lọc như vậy.',
      '3. Công thức kích thước tổng quát: O = ⌊(H − k + 2p) / s⌋ + 1. Chọn p = (k−1)/2 với k lẻ và s = 1 giữ nguyên kích thước không gian H = O.',
    ],
    stepsEn: [
      '1. Weight sharing: A single k_h × k_w kernel slides across all (i, j), enforcing translation equivariance.',
      '2. Multi-channel summation: Each output channel sums over all C_in input channels using a (C_in × k_h × k_w) 3D kernel; total weights = C_out·C_in·k_h·k_w.',
      '3. Spatial output size: O = ⌊(H − k + 2p)/s⌋ + 1; setting p = (k−1)/2 with s = 1 preserves H.',
    ],
    pitfallVi:
      'Conv 1×1 KHÔNG nhìn lân cận không gian nhưng thực hiện phép nhân tuyến tính trộn kênh (C_in → C_out) tại từng pixel — công cụ cốt lõi để nén số kênh trong ResNet/Inception!',
    pitfallEn:
      '1×1 Conv has zero spatial mixing yet acts as a per-pixel fully connected layer across channels (C_in → C_out) for bottleneck compression!',
    priorVi: 'Nhắc gọn Ch 1.3: Mỗi vị trí cửa sổ thực chất là tích vô hướng phẳng giữa vùng ảnh con và tensor kernel.',
    priorEn: 'Ch 1.3 recall: Each kernel window computes a Frobenius inner product with the local image patch.',
  },
  // BatchNorm & LayerNorm (Ch 8.5)
  {
    match: (k) => /batch normalization|layer normalization|group norm/.test(k),
    whyVi:
      'Khi mạng sâu cập nhật trọng số các tầng đầu, phân phối đầu vào của các tầng sau liên tục bị xê dịch biên độ làm gradient bất ổn; chuẩn hoá ghim chặt trung bình = 0, phương sai = 1 ngay giữa các tầng.',
    whyEn:
      'Stabilizes internal activation distributions across deep layers, smoothing the loss landscape and enabling much larger learning rates.',
    stepsVi: [
      '1. BatchNorm2d tính μ, σ² cho TỪNG KÊNH C gộp trên toàn bộ (B × H × W) pixel trong minibatch → shape của μ, σ², γ, β là (1, C, 1, 1).',
      '2. Nhân γ và cộng β học được sau khi chia √(σ² + ε) để nếu mạng thực sự cần phân phối khác N(0,1), nó tự khôi phục được mà không mất năng lực biểu diễn.',
      '3. Khác biệt sống còn Train vs Eval: Lúc train dùng μ_B, σ²_B của batch hiện tại (tạo nhiễu điều chuẩn nhẹ); lúc eval cố định bằng trung bình trượt moving_mean / moving_var!',
    ],
    stepsEn: [
      '1. BatchNorm2d computes per-channel stats over (B × H × W), giving μ, σ², γ, β shape (1, C, 1, 1).',
      '2. Learnable scale γ and shift β ensure normalization never restricts expressive power.',
      '3. Train vs Eval split: Training uses live minibatch stats; inference freezes running exponential moving averages.',
    ],
    pitfallVi:
      'BatchNorm sập khi batch_size = 1 (phương sai = 0!) và phụ thuộc độ dài câu biến thiên — vì vậy Transformer luôn dùng LayerNorm (chuẩn hoá dọc trục đặc trưng d cho từng token độc lập, không phụ thuộc batch)!',
    pitfallEn:
      'BatchNorm breaks at batch_size = 1 and variable sequence lengths — which is why Transformers use LayerNorm (normalizing per-token across features d independently of batch)!',
    priorVi: 'Nhắc gọn Ch 1.2: Phép chuẩn hoá (x − μ)/σ đưa biến về tâm 0, độ trải đơn vị.',
    priorEn: 'Ch 1.2 recall: Standardization (x − μ)/σ centers mean at 0 with unit scale.',
  },
  // ResNet / Residual Connections (Ch 8.6)
  {
    match: (k) => /resnet|densenet|residual/.test(k),
    whyVi:
      'Thêm tầng thông thường F(x) không đảm bảo mạng sâu hơn sẽ tốt hơn mạng nông (vì học ánh xạ đồng nhất F(x) = x bằng các tầng phi tuyến rất khó!); đổi sang học phần dư F(x) = H(x) − x biến bài toán giữ nguyên tín hiệu thành việc đơn giản ép trọng số F → 0.',
    whyEn:
      'Guarantees nested function classes (deeper networks strictly contain shallower ones) by reframing learning around residual F(x) = H(x) − x.',
    stepsVi: [
      '1. Bảo toàn lớp hàm lồng nhau (Nested Function Classes): Khi trọng số nhánh F bằng 0, khối H(x) = F(x) + x trở thành đúng hàm đồng nhất x, nên thêm tầng không bao giờ làm tăng lỗi huấn luyện lý thuyết.',
      '2. Cao tốc đạo hàm ngược: Theo quy tắc chuỗi, ∂L/∂x = (∂L/∂H)·(1 + ∂F/∂x). Số hạng "+1" truyền nguyên vẹn gradient từ hàm mất mát thẳng về tầng đầu tiên mà không bị nhân dồn các ma trận nhỏ.',
      '3. Khi nhánh F giảm kích thước không gian (stride=2) hoặc đổi số kênh C_in ≠ C_out, nhánh tắt x phải đi qua 1 tầng Conv 1×1 (stride=2) để khớp đúng shape trước khi cộng.',
    ],
    stepsEn: [
      '1. Nested function classes: Zeroing branch F yields exact identity H(x) = x, preventing degradation in deep nets.',
      '2. Unimpeded backward highway: ∂L/∂x = (∂L/∂H)(1 + ∂F/∂x) carries an additive +1 term directly from loss to early layers.',
      '3. Shape projection: When stride = 2 or channels change, a 1×1 Conv projects the skip path x to match F(x)’s shape.',
    ],
    pitfallVi:
      'Vị trí hàm ReLU: Khối ResNet gốc đặt ReLU SAU phép cộng `ReLU(F(x) + x)`; thiết kế Pre-Activation hiện đại đặt `x + F(BN(ReLU(x)))` giúp đường tắt hoàn toàn tuyến tính không bị chặn dưới tại 0!',
    pitfallEn:
      'Post-addition ReLU clips negative values on the skip path; modern Pre-Activation ResNet/Transformer blocks keep the residual stream strictly clean (`x + Sublayer(Norm(x))`).',
    priorVi: 'Nhắc gọn Ch 1.5 & 5.4: Tích chuỗi nhiều ma trận < 1 làm tắt gradient; phép cộng tách đạo hàm thành tổng.',
    priorEn: 'Ch 1.5 & 5.4 recall: Multiplicative chains vanish; addition splits derivatives additively.',
  },
  // RNN, BPTT & Gradient Clipping (Ch 9)
  {
    match: (k) => /\b(rnn|recurrent neural|bptt|gradient clipping|perplexity)\b/.test(k) && !/lstm|gru/.test(k),
    whyVi:
      'Mô hình chuỗi cần xử lý độ dài câu bất kỳ với bộ tham số cố định bằng cách tái sử dụng cùng cặp ma trận (W_xh, W_hh) qua mọi bước thời gian t = 1..T.',
    whyEn:
      'Processes arbitrary-length sequences with fixed parameter count by sharing transition weights (W_xh, W_hh) across all timesteps t.',
    stepsVi: [
      '1. Công thức truy hồi: H_t = φ(X_t W_xh + H_{t-1} W_hh + b_h) nén toàn bộ lịch sử x₁..x_t vào trạng thái ẩn kích thước (batch × h).',
      '2. Giải phẫu BPTT: Đạo hàm ∂L_T/∂W_hh chứa tổng các tích luỹ thừa (W_hhᵀ)^{T−t} — nếu trị riêng lớn nhất > 1 thì nổ tung, < 1 thì ký ức xa bị xoá sạch.',
      '3. Gradient Clipping g ← min(1, θ / ||g||)·g chỉ thu nhỏ ĐỘ DÀI vector tổng khi vượt ngưỡng θ nhưng giữ nguyên HƯỚNG đi xuống dốc!',
    ],
    stepsEn: [
      '1. State recurrence H_t = φ(X_t W_xh + H_{t-1} W_hh + b_h) summarizes prefix history in O(h) memory.',
      '2. BPTT unrolls powers (W_hhᵀ)^{T−t}: eigenvalues > 1 explode exponentially while < 1 erase long-range dependencies.',
      '3. Global norm clipping g ← min(1, θ / ||g||)g rescales magnitude above θ while preserving exact descent direction.',
    ],
    pitfallVi:
      'Kẹp theo chuẩn toàn cục `clip_grad_norm_` (giữ nguyên tỷ lệ giữa các tham số, bảo toàn hướng gradient) tốt hơn hẳn kẹp từng phần tử `clamp(-θ, θ)` (làm méo hướng vector đạo hàm)!',
    pitfallEn:
      'Always prefer global norm clipping (`clip_grad_norm_`, direction-preserving) over elementwise clamping (which distorts gradient direction)!',
    priorVi: 'Nhắc gọn Ch 1.3 & 3.1: Perplexity = exp(Cross-Entropy) đo số lựa chọn từ trung bình mà mô hình đang phân vân.',
    priorEn: 'Ch 3.1 recall: Perplexity = exp(Cross-Entropy) measures effective branching uncertainty.',
  },
  // Beam Search & Sequence Decoding (Ch 9/10)
  {
    match: (k) => /beam search|beam width|greedy decoding|exhaustive search/.test(k),
    whyVi:
      'Giải mã tham lam (Greedy, w=1) dễ mắc kẹt vì chọn từ cục bộ tốt nhất ở bước 1 có thể dẫn tới câu cụt ở bước 3; trong khi vét cạn |V|ᵀ bất khả thi. Beam Search giữ đúng w nhánh tốt nhất để cân bằng chất lượng và chi phí O(w·|V|·T).',
    whyEn:
      'Greedy decoding (w=1) commits irreversibly to locally optimal tokens, while exhaustive |V|ᵀ search is intractable; Beam Search tracks the top-w prefixes in O(w·|V|·T) time.',
    stepsVi: [
      '1. Tại bước t=1, chọn w từ có P(y₁ | c) cao nhất. Ở mỗi bước tiếp theo, mở rộng đồng thời w tiền tố sang toàn bộ từ vựng |V| → chấm điểm w·|V| ứng viên bằng tổng log-xác suất cộng dồn.',
      '2. Cắt tỉa (Pruning): Chỉ giữ lại đúng top-w chuỗi có tổng điểm cao nhất cho bước sau (khi w=1 thu về Greedy; khi w → ∞ thu về Exhaustive Search).',
      '3. Phạt độ dài 1/L^α (α ≈ 0.75): Vì mỗi log P(y_t) < 0 nên cộng thuần tuý sẽ phạt nặng câu dài; chia cho L^α giúp câu hoàn chỉnh không bị thua thiệt trước câu dừng sớm <eos>.',
    ],
    stepsEn: [
      '1. Start with the w highest-probability tokens; at each step expand all w survivors across |V| tokens and score all w·|V| candidates by cumulative log-probability.',
      '2. Prune back down to the top-w prefixes (setting w=1 recovers greedy decoding; unbounded w recovers exhaustive search).',
      '3. Normalize final sequence scores by 1/L^α (α ≈ 0.75) so negative per-token log-probabilities do not unfairly favor prematurely terminated <eos> outputs.',
    ],
    pitfallVi:
      'Tăng beam width w quá lớn (ví dụ w > 15–20) trong dịch máy/LLM thực tế thường làm chất lượng BLEU GIẢM chứ không tăng (hiện tượng Beam Search Curse: mô hình quá thiên vị các câu ngắn cực kỳ chung chung hoặc dừng <eos> sớm)!',
    pitfallEn:
      'Overly wide beams (w > 15–20) often degrade generation quality ("Beam Search Curse"), over-selecting generic short sequences or early <eos> tokens!',
    priorVi: 'Nhắc gọn Ch 1.6 & 9.7: Tích xác suất chuỗi ∏ P(y_t | y_{<t}) chuyển sang miền log thành tổng cộng dồn chống tràn dưới 0 (underflow).',
    priorEn: 'Ch 1.6 & 9.7 recall: Chain-rule product ∏ P(y_t | y_{<t}) becomes an additive log-sum to avoid float underflow.',
  },
  // LSTM & GRU (Ch 10)
  {
    match: (k) => /lstm|long short-term|gru|gated recurrent/.test(k),
    whyVi:
      'Để khắc phục việc RNN thường ghi đè toàn bộ trạng thái ẩn ở mỗi bước, LSTM/GRU tách riêng một đường băng nhớ cộng tính C_t được bảo vệ bởi các cổng Sigmoid ∈ (0, 1) học được khi nào cần nhớ, ghi thêm hay xoá.',
    whyEn:
      'Solves vanilla RNN state overwriting by introducing a gated additive memory cell C_t that learns when to retain, write, or reset.',
    stepsVi: [
      '1. Ba cổng điều khiển F_t (Quên), I_t (Nhập), O_t (Xuất) đều dùng hàm Sigmoid nén về (0, 1) đóng vai trò van mở tuyến tính theo từng chiều.',
      '2. Cập nhật ô nhớ cộng tính: C_t = F_t ⊙ C_{t-1} + I_t ⊙ C̃_t. Đạo hàm ∂C_t/∂C_{t-1} ≈ F_t — khi mạng học đặt F_t ≈ 1, gradient đi thẳng qua hàng chục bước thời gian không suy giảm!',
      '3. Trạng thái ẩn đầu ra H_t = O_t ⊙ tanh(C_t) cho phép ô nhớ C_t lưu giữ thông tin nền ngầm mà chưa cần phát ra ngay ở bước hiện tại.',
    ],
    stepsEn: [
      '1. Forget (F_t), Input (I_t), and Output (O_t) gates use Sigmoid ∈ (0, 1) as soft differentiable valves.',
      '2. Additive cell update C_t = F_t ⊙ C_{t-1} + I_t ⊙ C̃_t gives Jacobian ∂C_t/∂C_{t-1} ≈ F_t, sustaining gradients whenever F_t ≈ 1.',
      '3. Output state H_t = O_t ⊙ tanh(C_t) decouples long-term internal storage C_t from immediate step output H_t.',
    ],
    pitfallVi:
      'Mẹo khởi tạo thực chiến: Khởi tạo bias của Cổng Quên F_t dương (+1.0) ngay từ epoch đầu tiên để mặc định F_t = σ(1) ≈ 0.73 mở đường nhớ, tránh chết ký ức sớm!',
    pitfallEn:
      'Practical init tip: Initialize Forget Gate bias to +1.0 so F_t starts open (~0.73), preventing early memory starvation.',
    priorVi: 'Nhắc gọn Ch 5.1 & 9.5: Sigmoid ∈ (0,1) làm van đóng/mở; Tanh ∈ (−1,1) tạo giá trị ứng viên đối xứng tâm 0.',
    priorEn: 'Ch 5.1 & 9.5 recall: Sigmoid gates in (0,1); Tanh bounds candidate values in (−1,1).',
  },
  // Dropout (Ch 5.6)
  {
    match: (k) => /dropout/.test(k),
    whyVi:
      'Mạng nhiều tham số dễ học vẹt bằng cách để các nơ-ron "dựa dẫm đồng lõa" sửa sai cho nhau trên tập train; tắt ngẫu nhiên từng nơ-ron buộc mỗi đặc trưng phải tự hữu ích độc lập như đang huấn luyện tổ hợp 2^h mạng con.',
    whyEn:
      'Prevents fragile co-adaptation of hidden units by training an implicit ensemble of exponentially many thinned subnetworks.',
    stepsVi: [
      '1. Mỗi lượt forward lúc train lấy mẫu mặt nạ độc lập mᵢ ~ Bernoulli(1 − p) mới hoàn toàn cho từng ví dụ trong minibatch.',
      '2. Inverted Scaling: Chia ngay các nơ-ron sống sót cho (1 − p) để E[h′] = (1 − p)·(h / (1 − p)) + p·0 = h không đổi theo p.',
      '3. Lúc đánh giá `model.eval()`, tắt hoàn toàn mặt nạ (h′ = h) để dự đoán tất định, ổn định và không phải nhân chia lại trọng số.',
    ],
    stepsEn: [
      '1. Sample fresh mask mᵢ ~ Bernoulli(1 − p) per forward pass during training.',
      '2. Inverted scaling divides survivors by (1 − p) so expectation E[h′] = h remains invariant.',
      '3. Under `model.eval()`, Dropout becomes an exact no-op identity mapping.',
    ],
    pitfallVi:
      'Quên gọi `model.eval()` khi kiểm thử/chấm điểm sẽ làm kết quả dao động ngẫu nhiên giữa các lần chạy và làm giảm độ chính xác validation!',
    pitfallEn:
      'Forgetting `model.eval()` at test time leaves stochastic dropping active, injecting noise and degrading accuracy!',
    priorVi: 'Nhắc gọn Ch 1.6: Kỳ vọng của biến Bernoulli(1−p) bằng (1−p), nên nhân 1/(1−p) triệt tiêu đúng hệ số này.',
    priorEn: 'Ch 1.6 recall: Bernoulli(1−p) has mean (1−p), canceling 1/(1−p).',
  },
  // Weight Decay (Ch 3.7 / 5.2)
  {
    match: (k) => /weight decay|l2 penalty|ridge/.test(k),
    whyVi:
      'Khi số đặc trưng d lớn, đa thức/mạng dễ gán trọng số khổng lồ trái dấu để đi qua mọi điểm nhiễu; phạt chuẩn L2 giới hạn bán kính không gian hàm, ép nghiệm trơn và ổn định.',
    whyEn:
      'Constrains model complexity in high dimensions by penalizing large weight norms, yielding smoother predictions resistant to label noise.',
    stepsVi: [
      '1. Đạo hàm của hạng phạt (λ/2)||w||₂² chính là λ·w (số 1/2 được đặt có chủ đích để triệt tiêu số mũ 2!).',
      '2. Thay vào quy tắc cập nhật: w_{t+1} = w_t − η(∇L_data + λw_t) = (1 − ηλ)w_t − η∇L_data.',
      '3. Ở mỗi bước, vector trọng số luôn bị co ngắn lại bởi thừa số (1 − ηλ) < 1 trước khi bước theo hướng giảm lỗi dữ liệu — chính là nguồn gốc tên gọi "Weight Decay".',
    ],
    stepsEn: [
      '1. The factor 1/2 in (λ/2)||w||₂² cancels the exponent so its gradient is simply λw.',
      '2. Substituting into SGD gives w_{t+1} = (1 − ηλ)w_t − η∇L_data.',
      '3. Every update multiplicatively decays weights by (1 − ηλ) < 1 before taking the data-gradient step.',
    ],
    pitfallVi:
      'Với Adam, cộng L2 vào hàm loss KHÔNG tương đương Weight Decay thật (do bị chia cho √ŝ)! Trong thực tế luôn dùng `torch.optim.AdamW` để tách riêng bước co trọng số (decoupled weight decay) và KHÔNG phạt `bias` hay `LayerNorm.weight`.',
    pitfallEn:
      'In adaptive optimizers, L2 loss penalty differs from true weight decay due to √ŝ rescaling — always use `AdamW` (decoupled decay) and exclude biases/norm scales!',
    priorVi: 'Nhắc gọn Ch 1.3 & 2.1: Chuẩn L2 bình phương trơn khả vi tại 0 (khác L1 có góc nhọn tạo nghiệm thưa bằng 0).',
    priorEn: 'Ch 1.3 & 2.1 recall: Squared L2 norm is smooth everywhere, unlike L1 which induces exact zeros.',
  },
  // Optimizers: Momentum / Adam / LR Schedulers (Ch 12)
  {
    match: (k) => /adam|momentum|rmsprop|adagrad|learning rate schedul|cosine annealing/.test(k),
    whyVi:
      'Bề mặt mất mát thực tế có dạng hẻm núi hẹp (dốc đứng ở chiều này nhưng thoải gần 0 ở chiều kia): SGD thuần với 1 tốc độ học η chung sẽ bị bật zíc-zắc ngang hẻm núi mà bò cực chậm dọc đáy hẻm.',
    whyEn:
      'Ill-conditioned ravines have steep walls and flat valleys: scalar-LR SGD oscillates across walls while crawling along the valley floor.',
    stepsVi: [
      '1. Momentum tích luỹ vận tốc v_t = β₁v_{t-1} + (1−β₁)g_t: các thành phần dao động trái dấu tự triệt tiêu nhau, còn thành phần cùng chiều dọc đáy hẻm được cộng hưởng tăng tốc.',
      '2. Adam chuẩn hoá thêm từng toạ độ bằng căn bậc hai phương sai trượt s_t = β₂s_{t-1} + (1−β₂)g_t²: chiều nào dốc gắt (s_t lớn) được giảm bước nhảy, chiều nào phẳng (s_t nhỏ) được phóng bước nhảy!',
      '3. Hiệu chỉnh độ lệch v̂_t = v_t / (1 − β₁ᵗ) ở những bước đầu (t = 1, 2...) bù lại việc khởi tạo v₀ = 0 làm v_t bị kéo thấp gần 0.',
    ],
    stepsEn: [
      '1. First moment v_t = β₁v_{t-1} + (1−β₁)g_t cancels opposite-sign oscillations while accelerating consistent directions.',
      '2. Second moment s_t = β₂s_{t-1} + (1−β₂)g_t² adapts per-coordinate step size ~ 1/(√ŝ_t + ε) to equalize ill-conditioned curvature.',
      '3. Bias correction 1/(1 − βᵗ) counteracts zero-initialization shrinkage during early steps t = 1..20.',
    ],
    pitfallVi:
      'Khi dùng Transformer/AdamW với batch lớn, nếu bỏ giai đoạn Linear Warmup ở vài trăm bước đầu, ước lượng phương sai s_t còn nhiễu sẽ gây bước nhảy vọt làm hỏng tầng Attention ngay epoch 1!',
    pitfallEn:
      'Skipping Linear Warmup with Adam on Transformers lets noisy early second-moment estimates s_t trigger destructive large updates in epoch 1!',
    priorVi: 'Nhắc gọn Ch 2.1: SGD cơ bản dùng bước cập nhật đồng nhất −η·g_t cho mọi chiều tham số.',
    priorEn: 'Ch 2.1 recall: Vanilla SGD uses a single isotropic step size η across all coordinates.',
  },
];

/**
 * Builds a chapter-stage progressive, deep explanation focused strictly on
 * what is NEW and critical in the selected section, compressing old-chapter
 * foundations into a single 1-line recall.
 */
export function buildProgressiveExplanation(
  spec: VisualSpec,
  selection: SelectionBundle,
): ProgressiveSectionGuide {
  const chapterNumber = detectChapterStage(selection);
  const searchKey = `${selection.sectionTitle} ${spec.titleEn} ${selection.pageTitle}`.toLowerCase();

  for (const tpl of SUBSECTION_AND_TOPIC_GUIDES) {
    if (tpl.match(searchKey)) {
      return {
        chapterNumber,
        sectionLabel: selection.sectionTitle,
        whyThisMattersVi: tpl.whyVi,
        whyThisMattersEn: tpl.whyEn,
        deepStepsVi: tpl.stepsVi,
        deepStepsEn: tpl.stepsEn,
        pitfallVi: tpl.pitfallVi,
        pitfallEn: tpl.pitfallEn,
        priorRecallVi: chapterNumber > 1 ? tpl.priorVi : undefined,
        priorRecallEn: chapterNumber > 1 ? tpl.priorEn : undefined,
      };
    }
  }

  // Tensor structural operations (Ch 1 & beyond) — subsection-focused!
  if (spec.diagram.tensor) {
    const op = spec.diagram.tensor.operation;
    const isKeepdimSec = /keepdim|reduction|sum|mean/.test(searchKey);
    const isInplaceSec = /in-place|memory|allocation/.test(searchKey);
    return {
      chapterNumber,
      sectionLabel: selection.sectionTitle,
      whyThisMattersVi: spec.summaryVi,
      whyThisMattersEn: spec.summaryEn,
      deepStepsVi: isKeepdimSec
        ? [
            '1. Phép gộp `X.sum(axis=k)` mặc định xoá bỏ hoàn toàn trục k (ví dụ shape (3, 4) gộp axis=1 thành vector 1D (3,)).',
            '2. Nếu lấy `X / X.sum(axis=1)` sẽ lỗi ngay vì Broadcasting căn từ phải sang: (3, 4) vs (3,) bị lệch trục 4 ≠ 3!',
            '3. Bật `keepdims=True` giữ lại trục độ dài 1 → shape (3, 1) khớp hoàn hảo để chia chuẩn hoá từng hàng `X / X.sum(1, keepdim=True)`.',
          ]
        : isInplaceSec
          ? [
              '1. Viết `Y = Y + X` cấp phát một vùng nhớ mới hoàn toàn, tính kết quả rồi trỏ biến Y sang địa chỉ `id(Y)` mới (tốn gấp đôi đỉnh VRAM).',
              '2. Viết `Y[:] = Y + X` hoặc `Y += X` ghi đè kết quả trực tiếp vào bộ đệm sẵn có, giữ nguyên `id(Y)`.',
              '3. Chỉ dùng in-place cho tham số cập nhật dưới `torch.no_grad()` hoặc tầng ReLU khi chắc chắn không còn nút đạo hàm nào cần giá trị cũ.',
            ]
          : [
              `1. Xác định bộ kích thước trục (shape) đầu vào: A(${spec.diagram.tensor.shapeA.join('×')})${spec.diagram.tensor.shapeB ? ` và B(${spec.diagram.tensor.shapeB.join('×')})` : ''}.`,
              `2. Áp dụng quy tắc biến đổi chỉ số của phép "${op}" trên mảng bộ nhớ phẳng liên tục (row-major stride) mà không cần vòng lặp Python chậm.`,
              `3. Kiểm tra bảo toàn số phần tử (với reshape/transpose) hoặc quy tắc căn phải trục bằng 1 (với broadcast).`,
            ],
      deepStepsEn: isKeepdimSec
        ? [
            '1. `X.sum(axis=k)` drops axis k by default (e.g. (3, 4) reduced on axis=1 becomes 1D (3,)).',
            '2. Dividing `X / X.sum(1)` fails right-aligned broadcasting because trailing dims 4 ≠ 3.',
            '3. Passing `keepdims=True` preserves shape (3, 1), broadcasting cleanly row-wise in `X / X.sum(1, keepdim=True)`.',
          ]
        : isInplaceSec
          ? [
              '1. `Y = Y + X` allocates a brand-new buffer and rebinds Y to a new `id(Y)` address, doubling peak memory.',
              '2. `Y[:] = Y + X` or `Y += X` mutates the existing buffer in-place with zero extra allocation.',
              '3. Only mutate in-place when prior forward values are not needed by Autograd backward hooks.',
            ]
          : [
              `1. Inspect input axial shapes: A(${spec.diagram.tensor.shapeA.join('×')})${spec.diagram.tensor.shapeB ? ` and B(${spec.diagram.tensor.shapeB.join('×')})` : ''}.`,
              `2. Apply "${op}" index mapping over contiguous row-major memory strides in vectorized C++/CUDA.`,
              `3. Verify element-count conservation (reshape/transpose) or right-aligned singleton expansion (broadcast).`,
            ],
      pitfallVi: isInplaceSec
        ? 'Cảnh báo Autograd: Gán in-place `X += 1` lên một tensor trung gian đang nằm trên nhánh cần tính `.backward()` sẽ làm PyTorch báo `RuntimeError: one of the variables needed for gradient computation has been modified by an inplace operation`!'
        : 'Luôn kiểm tra `X.shape` ngay sau phép gộp/cắt lát: một trục `(n,)` khác hẳn `(n, 1)` khi đem cộng hoặc chia với ma trận `(n, d)`!',
      pitfallEn: isInplaceSec
        ? 'Autograd hazard: Mutating an active intermediate tensor in-place throws `RuntimeError` during `.backward()` if its original value was saved for gradient computation!'
        : 'Always distinguish 1D `(n,)` from 2D `(n, 1)` — mixing them silently broadcasts into an `(n, n)` outer matrix!',
    };
  }

  // Dynamic formula-specific derivation guide for any scalar/algebraic formula!
  const primarySeries = spec.plot?.series[0];
  const xVar = spec.plot?.xVar ?? 'x';
  const deriv = primarySeries
    ? computeSymbolicDerivative(primarySeries.mathExpr, xVar)
    : '';

  return {
    chapterNumber,
    sectionLabel: selection.sectionTitle,
    whyThisMattersVi: spec.clarity?.intuitionVi ?? spec.summaryVi,
    whyThisMattersEn: spec.clarity?.intuitionEn ?? spec.summaryEn,
    deepStepsVi: [
      `1. Đầu vào & Tham số trọng tâm của mục "${selection.sectionTitle}": biến chính ${xVar}${spec.parameters.length > 0 ? `, điều khiển bởi (${spec.parameters.map((p) => p.name).join(', ')})` : ''}.`,
      deriv
        ? `2. Tốc độ biến thiên giải tích: ∂/∂${xVar} = ${deriv} — dấu của biểu thức này quyết định chiều tăng/giảm cục bộ và độ nhạy gradient.`
        : `2. Quan sát mối quan hệ biến đổi giữa các thành phần ký hiệu trong "${selection.sectionTitle}" và đoạn mã thực thi tương ứng.`,
      spec.plot?.criticalPoints && spec.plot.criticalPoints.length > 0
        ? `3. Điểm dừng / cực trị tại ${spec.plot.criticalPoints.map((c) => c.label).join(', ')} là nơi đạo hàm đổi dấu bằng 0 (trạng thái cân bằng tối ưu).`
        : `3. Kiểm tra hành vi tại hai biên miền xác định [${spec.plot?.xDomain.join(', ') ?? '−∞, +∞'}] để thấy rõ vùng tuyến tính vs vùng bão hoà / suy biến.`,
    ],
    deepStepsEn: [
      `1. Focal variables in "${selection.sectionTitle}": primary variable ${xVar}${spec.parameters.length > 0 ? `, controlled by (${spec.parameters.map((p) => p.name).join(', ')})` : ''}.`,
      deriv
        ? `2. Analytical rate of change: ∂/∂${xVar} = ${deriv}, governing local slope sign and gradient sensitivity.`
        : `2. Trace how each algebraic term maps directly onto vectorized tensor operations in this section.`,
      spec.plot?.criticalPoints && spec.plot.criticalPoints.length > 0
        ? `3. Stationary point(s) at ${spec.plot.criticalPoints.map((c) => c.label).join(', ')} mark zero-gradient optima.`
        : `3. Inspect boundary behavior across [${spec.plot?.xDomain.join(', ') ?? '−∞, +∞'}] to contrast linear sensitivity vs saturation.`,
    ],
    pitfallVi:
      selection.proseContext && selection.proseContext.length > 30
        ? `Ngữ cảnh trực tiếp từ mục này: "${selection.proseContext.slice(0, 200)}${selection.proseContext.length > 200 ? '...' : ''}"`
        : 'Khi cài đặt bằng code, luôn kiểm tra điều kiện ổn định số học (chia cho 0, log(0), hoặc exp tràn số ở biên).',
    pitfallEn:
      selection.proseContext && selection.proseContext.length > 30
        ? `Direct context from this section: "${selection.proseContext.slice(0, 200)}${selection.proseContext.length > 200 ? '...' : ''}"`
        : 'When implementing in code, always guard numerical edge cases (division by 0, log(0), or exp overflow).',
    priorRecallVi:
      chapterNumber > 1
        ? `Đang ở Chương ${chapterNumber}: các phép toán nền tảng từ Chương 1–${chapterNumber - 1} đã được lược gọn trong tab Bảng biểu để tập trung trọn vẹn vào mục này.`
        : undefined,
    priorRecallEn:
      chapterNumber > 1
        ? `Chapter ${chapterNumber} focus mode: baseline primitives from Chapters 1–${chapterNumber - 1} are folded in Tables to keep focus on this section.`
        : undefined,
  };
}
