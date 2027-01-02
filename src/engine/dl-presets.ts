import type { SelectionBundle } from '../types/selection';
import type { VisualSpec } from '../types/visual-spec';

const MK = {
  green: '#a6e22e',
  pink: '#f92672',
  cyan: '#66d9ef',
  orange: '#fd971f',
  purple: '#ae81ff',
  yellow: '#e6db74',
};

/**
 * Chapters 5-12 Deep Learning offline interactive presets:
 * Weight Decay, Xavier/Stability, Dropout, Conv2D, Pooling, BatchNorm/LayerNorm,
 * ResNet Skip Highway, RNN/BPTT Gradient Clipping, LSTM/GRU Memory Gates,
 * Scaled Dot-Product Attention & Transformer, Positional Encoding,
 * Momentum/Adam/LR Scheduler, Huber & Information Theory (Entropy/KL/Perplexity).
 */
export function matchDeepLearningPreset(bundle: SelectionBundle): VisualSpec | null {
  const titleText = `${bundle.sectionTitle} ${bundle.pageTitle}`.toLowerCase();
  const formulaTex = bundle.formulas.map((f) => f.rawLatex).join(' ').toLowerCase();
  const allText = `${titleText} ${formulaTex}`;

  // 15. Scaled Dot-Product Attention / Multi-Head Attention / Transformer (Ch 11)
  if (
    (!/\b(positional encoding|rotary|rope)\b/.test(titleText) &&
      /\b(attention|transformer|self-?attention|multi-?head|scaled dot-?product|nadaraya)\b/.test(
        titleText,
      )) ||
    /\\sqrt\{d_k\}|qk\^\\top|q\s*k\^t/.test(formulaTex)
  ) {
    return {
      archetype: 'probability-bayes',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Scaled Dot-Product Attention — Vì sao phải chia cho √d_k?',
      titleEn: 'Scaled Dot-Product Attention — Why Divide by √d_k?',
      summaryVi:
        'So sánh trực tiếp trọng số Softmax khi KHÔNG chia √d_k (bão hoà 100%/0% làm triệt tiêu gradient khi d_k lớn) và khi CÓ chia √d_k trong Transformer.',
      summaryEn:
        'Compares unscaled softmax(QKᵀ) saturation vs scaled softmax(QKᵀ/√d_k) stability as head dimension d_k grows.',
      clarity: {
        intuitionVi:
          'Khi chiều d_k tăng (ví dụ 64 hay 128), phương sai của tích vô hướng Q·K tăng tỷ lệ với d_k khiến Softmax bị bão hoà cực đoan; chia cho √d_k đưa phương sai về đúng 1.',
        intuitionEn:
          'As d_k grows (64–128), dot-product variance scales with d_k and saturates Softmax; dividing by √d_k restores unit variance.',
        concreteSampleNoteVi:
          'Mô phỏng 4 Key mẫu (K₁ khớp mạnh, K₂ khớp vừa, K₃ trung tính, K₄ ngược chiều) với điểm tương đồng cơ sở.',
        concreteSampleNoteEn:
          'Concrete 4-key attention demo (K₁ strong match, K₂ partial, K₃ neutral, K₄ opposite).',
        interactiveTipVi:
          'Kéo chiều d_k từ 4 lên 128 để thấy thanh Unscaled (hồng) sụp về 100%/0%, trong khi thanh Scaled (xanh) vẫn mượt và phân bổ đều.',
        interactiveTipEn:
          'Drag head dimension d_k from 4 to 128 to watch unscaled weights saturate while scaled weights stay smooth.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'dk', labelLatex: 'd_k', defaultValue: 64, min: 1, max: 256, step: 1 },
        { name: 'q_match', labelLatex: 's_q', defaultValue: 1.0, min: 0.2, max: 2.5, step: 0.1 },
      ],
      plot: {
        kind: 'bar-interactive',
        xVar: 'dk',
        xDomain: [1, 256],
        xLabelVi: 'Các token Key (K₁..K₄)',
        xLabelEn: 'Key Tokens (K₁..K₄)',
        yLabelVi: 'Trọng số Attention α',
        yLabelEn: 'Attention Weight α',
        series: [
          {
            id: 'attn-scale',
            label: '1 / √d_k',
            latex: '\\text{softmax}\\left(\\frac{QK^\\top}{\\sqrt{d_k}}\\right)V',
            mathExpr: 'q_match / sqrt(dk)',
            color: MK.green,
          },
        ],
        barConfig: { mode: 'attention-weights' },
      },
      table: {
        evalPoints: [4, 16, 64, 128, 256],
        symbols: [
          { symbolLatex: 'Q, K, V', meaningVi: 'Ma trận Truy vấn (Query), Khoá (Key), Giá trị (Value)', meaningEn: 'Query, Key, and Value projection matrices', shapeOrDomain: '(n, d_k), (m, d_k), (m, d_v)', codeEquiv: 'F.scaled_dot_product_attention(Q, K, V)' },
          { symbolLatex: '\\sqrt{d_k}', meaningVi: 'Hệ số chuẩn hoá phương sai ngăn bão hoà Softmax', meaningEn: 'Variance scaling factor preventing Softmax saturation', shapeOrDomain: 'Scalar > 0', codeEquiv: 'math.sqrt(Q.shape[-1])' },
          { symbolLatex: '\\alpha(q, k_i)', meaningVi: 'Trọng số chú ý không âm có tổng bằng 1', meaningEn: 'Normalized attention weight summing to 1', shapeOrDomain: '[0, 1], Σ α_i = 1', codeEquiv: 'torch.softmax(scores, dim=-1)' },
        ],
      },
      diagram: {
        primaryDiagram: 'mermaid',
        mermaid: {
          code: `flowchart LR
  Q["Query Q (n×d_k)"] --> Dot["Q · Kᵀ"]
  K["Key K (m×d_k)"] --> Dot
  Dot --> Scale["÷ √d_k (Ổn định phương sai)"]
  Scale --> SM["Softmax → Trọng số α"]
  SM --> Out["α · V (Tổng có trọng số)"]
  V["Value V (m×d_v)"] --> Out`,
          captionVi: 'Kiến trúc Scaled Dot-Product Attention trong Transformer',
          captionEn: 'Scaled Dot-Product Attention pipeline in Transformers',
        },
      },
    };
  }

  // 16. Sinusoidal Positional Encoding (Ch 11.6)
  if (/\b(positional encoding|rotary|rope)\b/.test(titleText)) {
    return {
      archetype: 'scalar-function',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Mã hoá Vị trí Hình sin (Sinusoidal Positional Encoding)',
      titleEn: 'Sinusoidal Positional Encoding Waves',
      summaryVi:
        'Transformer xử lý song song không có thứ tự tự nhiên, nên cộng thêm các sóng sin/cos ở nhiều tần số khác nhau theo chỉ số chiều i.',
      summaryEn:
        'Injects token order into self-attention using multi-frequency sine and cosine waves indexed by embedding dimension i.',
      clarity: {
        intuitionVi:
          'Chiều thấp (i nhỏ) dao động tần số cao giúp phân biệt token liền kề; chiều cao (i lớn) có bước sóng rất dài mã hoá vị trí vĩ mô trong câu.',
        intuitionEn:
          'Low dimensions oscillate rapidly to distinguish adjacent tokens; high dimensions have long wavelengths capturing global position.',
        substitutionExpr: 'sin(x / (10000 ^ (2 * dim_i / d_model)))',
        substitutionLabel: 'PE(pos, 2i)',
        interactiveTipVi:
          'Kéo chỉ số chiều i từ 0 lên 16 để thấy bước sóng giãn rộng dần theo hàm mũ 10000^(2i/d).',
        interactiveTipEn:
          'Increase dimension index i from 0 to 16 to watch the wavelength stretch exponentially.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'dim_i', labelLatex: 'i', defaultValue: 2, min: 0, max: 24, step: 1 },
        { name: 'd_model', labelLatex: 'd', defaultValue: 64, min: 16, max: 256, step: 16 },
        { name: 'x_0', labelLatex: 'pos_0', defaultValue: 8, min: 0, max: 50, step: 1 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [0, 50],
        xLabelVi: 'Vị trí token (pos)',
        xLabelEn: 'Token position (pos)',
        yLabelVi: 'Giá trị PE(pos, 2i / 2i+1)',
        yLabelEn: 'Encoding value PE',
        probeVar: 'x_0',
        series: [
          { id: 'pe-sin', label: 'sin(pos / 10000^(2i/d))', latex: '\\sin(pos / 10000^{2i/d})', mathExpr: 'sin(x / (10000 ^ (2 * dim_i / d_model)))', color: MK.green },
          { id: 'pe-cos', label: 'cos(pos / 10000^(2i/d))', latex: '\\cos(pos / 10000^{2i/d})', mathExpr: 'cos(x / (10000 ^ (2 * dim_i / d_model)))', color: MK.cyan, dashed: true },
        ],
      },
      table: {
        evalPoints: [0, 5, 10, 20, 35, 50],
        symbols: [
          { symbolLatex: 'pos', meaningVi: 'Vị trí của từ/token trong chuỗi đầu vào', meaningEn: 'Token index along sequence', shapeOrDomain: '0, 1, ..., L-1', codeEquiv: 'torch.arange(seq_len)' },
          { symbolLatex: '10000^{2i/d}', meaningVi: 'Chu kỳ bước sóng tăng cấp số nhân theo chiều i', meaningEn: 'Geometric wavelength progression across dimensions', shapeOrDomain: '[1, 10000]', codeEquiv: 'torch.pow(10000, 2*i/d)' },
        ],
      },
      diagram: {
        primaryDiagram: 'comp-graph',
        compGraph: {
          expression: 'sin(x / (10000 ^ (2 * dim_i / d_model)))',
          primaryVar: 'x',
          captionVi: 'Đồ thị tính toán sóng mã hoá vị trí sin(pos / ω)',
          captionEn: 'Computation graph of positional sine wave',
        },
      },
    };
  }

  // 17. Dropout & Inverted Scaling (Ch 5.6)
  if (/\bdropout\b/.test(titleText)) {
    return {
      archetype: 'probability-bayes',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Dropout & Kỹ thuật Khuếch đại Đảo (Inverted Scaling)',
      titleEn: 'Dropout & Inverted Scaling (1 / (1 − p))',
      summaryVi:
        'Ngẫu nhiên tắt xác suất p số nơ-ron khi huấn luyện và nhân các nơ-ron sống sót với 1/(1−p) để giữ nguyên kỳ vọng đầu ra E[h′] = h.',
      summaryEn:
        'Randomly zeroes activations with probability p during training while scaling survivors by 1/(1−p) so expectation E[h′] = h stays invariant.',
      clarity: {
        intuitionVi:
          'Nhân bù với 1/(1−p) khi training giúp lúc suy luận (inference) ta không cần nhân gì cả — mô hình tự khớp đúng biên độ tín hiệu trung bình.',
        intuitionEn:
          'Scaling survivors by 1/(1−p) during training means inference needs zero rescaling while preventing neuron co-adaptation.',
        interactiveTipVi:
          'Kéo tỷ lệ Dropout p từ 0.0 lên 0.7 để xem các nơ-ron bị tắt và biên độ các nơ-ron còn lại tăng bù 1/(1−p).',
        interactiveTipEn:
          'Slide dropout probability p from 0.0 to 0.7 to watch dropped units zero out and surviving activations boost by 1/(1−p).',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'p', labelLatex: 'p', defaultValue: 0.5, min: 0, max: 0.8, step: 0.05 },
      ],
      plot: {
        kind: 'bar-interactive',
        xVar: 'p',
        xDomain: [0, 0.8],
        xLabelVi: 'Các nơ-ron tầng ẩn (h₁..h₆)',
        xLabelEn: 'Hidden Neurons (h₁..h₆)',
        yLabelVi: 'Giá trị sau Dropout',
        yLabelEn: 'Post-Dropout Activation',
        series: [
          { id: 'drop-scale', label: '1 / (1 - p)', latex: 'h\' = \\frac{h}{1-p}', mathExpr: '1 / (1 - p)', color: MK.green },
        ],
        barConfig: { mode: 'dropout-mask' },
      },
      table: {
        evalPoints: [0, 0.2, 0.3, 0.5, 0.7],
        symbols: [
          { symbolLatex: 'p', meaningVi: 'Xác suất tắt (zero-out) một nơ-ron ẩn', meaningEn: 'Drop probability per hidden unit', shapeOrDomain: '[0, 1)', codeEquiv: 'nn.Dropout(p=0.5)' },
          { symbolLatex: '\\frac{1}{1-p}', meaningVi: 'Hệ số nhân bù giữ nguyên kỳ vọng E[h′] = h', meaningEn: 'Inverted scaling factor preserving E[h′] = h', shapeOrDomain: '[1, +∞)', codeEquiv: 'mask * X / (1.0 - p)' },
        ],
      },
      diagram: {
        primaryDiagram: 'mermaid',
        mermaid: {
          code: `flowchart LR
  H["Tầng ẩn h"] --> Mask["Mặt nạ Bernoulli(1−p)"]
  Mask -->|"Giữ lại (1−p)"| Scale["× 1/(1−p) (Inverted)"]
  Mask -->|"Tắt (p)"| Zero["0 (Cắt gradient)"]
  Scale --> Out["Đầu ra h′ (E[h′] = h)"]`,
          captionVi: 'Cơ chế Inverted Dropout trong quá trình huấn luyện',
          captionEn: 'Inverted Dropout training pass',
        },
      },
    };
  }

  // 18. 2D Convolution, Cross-Correlation, Padding, Stride & Classic CNN Architectures (Ch 7/8)
  if (
    /\b(convolutions? for images|cross-?correlation|padding and stride|receptive field|channels|conv2d|convolutional|lenet|alexnet|vgg|googlenet|inception|network in network|\bnin\b|layer shapes)\b/.test(
      titleText,
    )
  ) {
    return {
      archetype: 'probability-bayes',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Tích chập 2D (Conv2D): Kích thước Output, Padding & Stride',
      titleEn: '2D Convolution: Output Feature Map, Padding & Stride',
      summaryVi:
        'Trực quan hoá cửa sổ nhân tích chập k×k trượt qua ảnh đầu vào H×H có viền Padding p và bước nhảy Stride s để tính kích thước đầu ra O = ⌊(H − k + 2p)/s⌋ + 1.',
      summaryEn:
        'Visualizes a k×k kernel sliding across an H×H input with padding p and stride s, computing output size O = ⌊(H − k + 2p)/s⌋ + 1.',
      clarity: {
        intuitionVi:
          'Padding p = (k−1)/2 giữ nguyên kích thước ảnh (không mất biên); Stride s = 2 giảm một nửa chiều dài & rộng (giảm 4× số điểm ảnh).',
        intuitionEn:
          'Padding p = (k−1)/2 preserves spatial resolution; stride s = 2 halves height & width (4× fewer spatial locations).',
        interactiveTipVi:
          'Thử đặt k = 3, p = 1, s = 1 (giữ nguyên H = 6 → O = 6), rồi tăng stride s = 2 để xem O giảm còn 3×3.',
        interactiveTipEn:
          'Try k = 3, p = 1, s = 1 (same padding: 6 → 6), then increase stride s = 2 to downsample to 3×3.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'H', labelLatex: 'H', defaultValue: 6, min: 3, max: 12, step: 1 },
        { name: 'k', labelLatex: 'k', defaultValue: 3, min: 1, max: 5, step: 1 },
        { name: 'p', labelLatex: 'p', defaultValue: 1, min: 0, max: 2, step: 1 },
        { name: 's', labelLatex: 's', defaultValue: 1, min: 1, max: 3, step: 1 },
      ],
      plot: {
        kind: 'bar-interactive',
        xVar: 'H',
        xDomain: [3, 12],
        xLabelVi: 'Lưới Đầu vào + Padding → Feature Map Đầu ra',
        xLabelEn: 'Padded Input Grid → Output Feature Map',
        yLabelVi: 'Kích thước đầu ra O',
        yLabelEn: 'Output Spatial Size O',
        series: [
          {
            id: 'conv-out',
            label: 'O = floor((H - k + 2p)/s) + 1',
            latex: 'O = \\lfloor (H - k + 2p) / s \\rfloor + 1',
            mathExpr: 'floor((H - k + 2 * p) / s) + 1',
            color: MK.green,
          },
        ],
        barConfig: { mode: 'conv2d-output' },
      },
      table: {
        evalPoints: [4, 6, 8, 12, 28, 32],
        symbols: [
          { symbolLatex: 'H \\times W', meaningVi: 'Chiều cao × chiều rộng ảnh / feature map đầu vào', meaningEn: 'Input spatial height × width', shapeOrDomain: 'ℕ⁺ × ℕ⁺', codeEquiv: 'X.shape[-2:]' },
          { symbolLatex: 'k_h \\times k_w', meaningVi: 'Kích thước cửa sổ bộ lọc (Kernel)', meaningEn: 'Convolutional kernel window size', shapeOrDomain: 'Thường 3×3, 5×5, 1×1', codeEquiv: 'nn.Conv2d(c_in, c_out, kernel_size=k)' },
          { symbolLatex: 'p, s', meaningVi: 'Số pixel đệm biên (Padding) & bước nhảy (Stride)', meaningEn: 'Border padding p & sliding stride s', shapeOrDomain: 'p ≥ 0, s ≥ 1', codeEquiv: 'padding=p, stride=s' },
        ],
      },
      diagram: {
        primaryDiagram: 'mermaid',
        mermaid: {
          code: `flowchart LR
  In["Input (C_in × H × W)"] --> Pad["Zero Padding (+2p)"]
  Pad --> Conv["Kernel (C_out × C_in × k × k), stride=s"]
  Conv --> Out["Output (C_out × O × O)"]`,
          captionVi: 'Luồng biến đổi Tensor qua tầng Conv2D',
          captionEn: 'Conv2D spatial & channel tensor transformation',
        },
      },
    };
  }

  // 19. Pooling (MaxPool vs AvgPool — Ch 7.5)
  if (/\bpooling\b/.test(titleText)) {
    return {
      archetype: 'tensor-structural',
      availableTabs: ['diagram', 'table'],
      primaryTab: 'diagram',
      titleVi: 'Gộp Đặc trưng (Max Pooling & Average Pooling)',
      titleEn: 'Pooling Layers (MaxPool2d vs AvgPool2d)',
      summaryVi:
        'Giảm độ phân giải không gian và tăng tính bất biến với dịch chuyển nhỏ bằng cách lấy giá trị cực đại hoặc trung bình trong từng vùng k×k.',
      summaryEn:
        'Downsamples feature maps and introduces local translation invariance by summarizing each k×k neighborhood with max or mean.',
      clarity: {
        intuitionVi:
          'MaxPool giữ lại đặc trưng kích hoạt mạnh nhất (cạnh/góc rõ nhất), còn AvgPool làm mượt toàn vùng — cả hai đều có 0 tham số cần học.',
        intuitionEn:
          'MaxPool preserves strongest local activations while AvgPool smooths neighborhoods; neither adds learnable parameters.',
        interactiveTipVi:
          'Quan sát cách phép gộp giảm chiều (Reduce) nén hàng/cột trên lưới Tensor bên dưới.',
        interactiveTipEn:
          'Inspect how pooling reduces spatial grid dimensions below without learnable weights.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [],
      table: {
        evalPoints: [],
        symbols: [
          { symbolLatex: '\\text{MaxPool}_{2\\times 2}', meaningVi: 'Lấy giá trị lớn nhất trong mỗi cửa sổ 2×2', meaningEn: 'Takes maximum value in each 2×2 window', shapeOrDomain: 'Giảm 2× mỗi chiều', codeEquiv: 'nn.MaxPool2d(kernel_size=2, stride=2)' },
          { symbolLatex: '\\text{AvgPool}_{2\\times 2}', meaningVi: 'Lấy trung bình cộng trong mỗi cửa sổ 2×2', meaningEn: 'Takes arithmetic mean in each 2×2 window', shapeOrDomain: 'Giảm 2× mỗi chiều', codeEquiv: 'nn.AvgPool2d(kernel_size=2, stride=2)' },
        ],
      },
      diagram: {
        primaryDiagram: 'tensor',
        tensor: {
          operation: 'reduce',
          shapeA: [4, 4],
          axis: 1,
          keepdims: false,
          reduceFn: 'mean',
          captionVi: 'Nén giảm chiều không gian tương tự Global/Local Pooling',
          captionEn: 'Spatial reduction similar to Pooling',
        },
      },
    };
  }

  // 20. Batch Normalization & Layer Normalization (Ch 8.5)
  if (/\b(batch normalization|layer normalization|group norm|rmsnorm)\b/.test(titleText)) {
    return {
      archetype: 'scalar-function',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Chuẩn hoá BatchNorm / LayerNorm: γ·(x − μ)/√(σ² + ε) + β',
      titleEn: 'Batch / Layer Normalization: γ·(x − μ)/√(σ² + ε) + β',
      summaryVi:
        'Đưa đầu ra tầng ẩn về phân phối ổn định (trung bình 0, phương sai 1) rồi cho phép mạng tự học lại tỷ lệ γ và độ lệch β tối ưu.',
      summaryEn:
        'Stabilizes hidden activations to zero mean & unit variance before applying learnable scale γ and shift β.',
      clarity: {
        intuitionVi:
          'Dù phân phối đầu vào bị trôi (μ, σ thay đổi), bước chuẩn hoá luôn kéo về tâm 0 để kích hoạt không bị bão hoà; γ, β đảm bảo không làm mất sức biểu diễn.',
        intuitionEn:
          'Normalizing removes scale/shift drift across layers while learnable γ and β preserve full representational capacity.',
        substitutionExpr: 'gamma * (x - mu) / sqrt(sigma^2 + 0.001) + beta',
        substitutionLabel: 'BN(x)',
        interactiveTipVi:
          'Kéo μ và σ để mô phỏng phân phối bị lệch, sau đó chỉnh γ và β để xem ánh xạ chuẩn hoá dịch chuyển mượt thế nào.',
        interactiveTipEn:
          'Adjust μ and σ to simulate activation drift, then tune learnable γ and β.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'mu', labelLatex: '\\mu', defaultValue: 1.5, min: -4, max: 4, step: 0.1 },
        { name: 'sigma', labelLatex: '\\sigma', defaultValue: 2.0, min: 0.3, max: 4, step: 0.1 },
        { name: 'gamma', labelLatex: '\\gamma', defaultValue: 1.0, min: 0.2, max: 3, step: 0.1 },
        { name: 'beta', labelLatex: '\\beta', defaultValue: 0.0, min: -3, max: 3, step: 0.1 },
        { name: 'x_0', labelLatex: 'x_0', defaultValue: 1.5, min: -4, max: 4, step: 0.1 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [-4, 4],
        xLabelVi: 'Đầu vào trước chuẩn hoá x',
        xLabelEn: 'Pre-norm activation x',
        yLabelVi: 'Giá trị sau chuẩn hoá',
        yLabelEn: 'Normalized output',
        probeVar: 'x_0',
        series: [
          { id: 'bn-out', label: 'BN(x) = γ(x−μ)/√(σ²+ε)+β', latex: '\\gamma \\frac{x-\\mu}{\\sqrt{\\sigma^2+\\epsilon}} + \\beta', mathExpr: 'gamma * (x - mu) / sqrt(sigma^2 + 0.001) + beta', color: MK.green },
          { id: 'bn-raw', label: 'Gốc y = x', latex: 'y = x', mathExpr: 'x', color: MK.cyan, dashed: true },
        ],
      },
      table: {
        evalPoints: [-2, 0, 1.5, 3, 4],
        symbols: [
          { symbolLatex: '\\mu_B, \\sigma_B^2', meaningVi: 'Trung bình và phương sai tính trên minibatch (hoặc layer)', meaningEn: 'Minibatch (or per-token layer) mean and variance', shapeOrDomain: 'ℝ, ℝ⁺', codeEquiv: 'x.mean(dim), x.var(dim)' },
          { symbolLatex: '\\gamma, \\beta', meaningVi: 'Tham số học được (scale & shift)', meaningEn: 'Learnable scale and shift parameters', shapeOrDomain: 'Cùng số kênh C', codeEquiv: 'nn.BatchNorm2d(C)' },
        ],
      },
      diagram: {
        primaryDiagram: 'comp-graph',
        compGraph: {
          expression: 'gamma * (x - mu) / sqrt(sigma^2 + 0.001) + beta',
          primaryVar: 'x',
          captionVi: 'Đồ thị tính toán lan truyền ngược qua tầng BatchNorm',
          captionEn: 'Forward & backward graph through Normalization layer',
        },
      },
    };
  }

  // 21. ResNet / DenseNet / Residual Connections (Ch 8.6-8.7)
  if (/\b(residual|resnet|densenet|skip connection|highway)\b/.test(titleText)) {
    return {
      archetype: 'scalar-function',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Kết nối Tắt ResNet: H(x) = F(x) + x & Cao tốc Gradient',
      titleEn: 'ResNet Residual Block: H(x) = F(x) + x & Gradient Highway',
      summaryVi:
        'Cộng trực tiếp đầu vào x vào nhánh phi tuyến F(x) giúp đạo hàm ∂H/∂x = 1 + ∂F/∂x luôn có hằng số +1 truyền thẳng về các tầng rất sâu.',
      summaryEn:
        'Adding skip connection x to F(x) ensures ∂H/∂x = 1 + ∂F/∂x maintains an unimpeded gradient highway across 100+ layers.',
      clarity: {
        intuitionVi:
          'Ngay cả khi trọng số nhánh F(x) gần 0 (F′(x) ≈ 0), đạo hàm toàn khối vẫn bằng 1 thay vì 0 — xoá sổ tình trạng suy giảm khi tăng độ sâu mạng.',
        intuitionEn:
          'Even when residual weights vanish (F′(x) ≈ 0), block gradient stays 1 instead of collapsing to 0.',
        substitutionExpr: 'w * tanh(x) + x',
        substitutionLabel: 'H(x)',
        interactiveTipVi:
          'Kéo trọng số nhánh w về 0: nhánh F(x) phẳng lì (hồng), nhưng H(x) = F(x) + x (xanh) vẫn là ánh xạ đồng nhất y = x bảo toàn tín hiệu!',
        interactiveTipEn:
          'Slide branch weight w toward 0: F(x) collapses to 0, yet H(x) = F(x) + x cleanly falls back to the identity y = x.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'w', labelLatex: 'w_F', defaultValue: 0.6, min: -2, max: 2, step: 0.1 },
        { name: 'x_0', labelLatex: 'x_0', defaultValue: 1.0, min: -3, max: 3, step: 0.1 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [-3, 3],
        xLabelVi: 'Đầu vào khối x',
        xLabelEn: 'Block input x',
        yLabelVi: 'Đầu ra khối ResNet',
        yLabelEn: 'Residual block output',
        probeVar: 'x_0',
        series: [
          { id: 'res-h', label: 'H(x) = w·tanh(x) + x', latex: 'H(x) = F(x) + x', mathExpr: 'w * tanh(x) + x', color: MK.green },
          { id: 'res-f', label: 'Nhánh F(x) = w·tanh(x)', latex: 'F(x) = w\\tanh(x)', mathExpr: 'w * tanh(x)', color: MK.pink, dashed: true },
          { id: 'res-id', label: 'Đường tắt y = x', latex: 'y = x', mathExpr: 'x', color: MK.cyan, dashed: true },
        ],
      },
      table: {
        evalPoints: [-2, -1, 0, 1, 2],
        symbols: [
          { symbolLatex: 'F(x)', meaningVi: 'Phần dư (Residual mapping) do các tầng Conv học', meaningEn: 'Learned residual branch (Conv-BN-ReLU-Conv)', shapeOrDomain: 'Cùng shape với x', codeEquiv: 'F = conv2(relu(conv1(x)))' },
          { symbolLatex: '1 + \\frac{\\partial F}{\\partial x}', meaningVi: 'Gradient truyền qua khối không bị triệt tiêu về 0', meaningEn: 'Unimpeded gradient highway through skip path', shapeOrDomain: '≈ 1 khi F ≈ 0', codeEquiv: 'return F + x' },
        ],
      },
      diagram: {
        primaryDiagram: 'comp-graph',
        compGraph: {
          expression: 'w * tanh(x) + x',
          primaryVar: 'x',
          allowDetachDemo: true,
          captionVi: 'Đồ thị Autograd cho khối ResNet H(x) = w·tanh(x) + x (thử bấm detach trên nhánh F!)',
          captionEn: 'Autograd DAG for H(x) = w·tanh(x) + x (try detaching the F branch!)',
        },
      },
    };
  }

  // 22. Weight Decay / L2 Regularization (Ch 3.7 / 5)
  if (/\b(weight decay|regularization|l2 penalty|ridge)\b/.test(titleText)) {
    return {
      archetype: 'scalar-function',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Suy giảm Trọng số (Weight Decay / L2 Regularization)',
      titleEn: 'Weight Decay (L2 Regularization) Optimum Shrinkage',
      summaryVi:
        'Cộng hạng phạt (λ/2)w² vào hàm mất mát gốc kéo cực tiểu w* dịch gần về 0, giảm phương sai mô hình và chống Overfitting.',
      summaryEn:
        'Adds penalty (λ/2)w² to the unregularized loss, shrinking optimal weight w* = w₀/(1 + λ/2) toward 0 to prevent overfitting.',
      clarity: {
        intuitionVi:
          'λ càng lớn thì hố parabol tổng (xanh) càng hẹp và kéo cực tiểu về sát 0; ở mỗi bước SGD, trọng số tự bị nhân thu nhỏ bởi hệ số (1 − ηλ).',
        intuitionEn:
          'Larger λ pulls the total loss minimum closer to 0; each SGD step explicitly shrinks weights by (1 − ηλ).',
        substitutionExpr: '(x - w0)^2 + 0.5 * lambda * x^2',
        substitutionLabel: 'L_reg(w)',
        interactiveTipVi:
          'Kéo λ từ 0 lên 4.0 để thấy điểm cực tiểu của đường xanh dịch dần từ w₀ = 2.5 về sát 0.',
        interactiveTipEn:
          'Increase λ from 0 to 4.0 to watch the regularized minimum pull from w₀ = 2.5 toward 0.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'lambda', labelLatex: '\\lambda', defaultValue: 1.0, min: 0, max: 6, step: 0.2 },
        { name: 'w0', labelLatex: 'w_0', defaultValue: 2.5, min: -3, max: 3, step: 0.1 },
        { name: 'x_0', labelLatex: 'w_{probe}', defaultValue: 1.5, min: -4, max: 4, step: 0.1 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [-3.5, 4.5],
        xLabelVi: 'Trọng số mô hình w',
        xLabelEn: 'Model weight w',
        yLabelVi: 'Giá trị mất mát L(w)',
        yLabelEn: 'Loss value L(w)',
        probeVar: 'x_0',
        series: [
          { id: 'wd-tot', label: 'Tổng: (w−w₀)² + (λ/2)w²', latex: '(w-w_0)^2 + \\frac{\\lambda}{2}w^2', mathExpr: '(x - w0)^2 + 0.5 * lambda * x^2', color: MK.green },
          { id: 'wd-raw', label: 'Mất mát gốc (w−w₀)²', latex: '(w-w_0)^2', mathExpr: '(x - w0)^2', color: MK.cyan, dashed: true },
          { id: 'wd-pen', label: 'Hạng phạt (λ/2)w²', latex: '\\frac{\\lambda}{2}w^2', mathExpr: '0.5 * lambda * x^2', color: MK.pink, dashed: true },
        ],
      },
      table: {
        evalPoints: [-1, 0, 1, 1.67, 2.5, 3.5],
        symbols: [
          { symbolLatex: '\\lambda', meaningVi: 'Hệ số điều chuẩn Weight Decay (λ = 0 là không phạt)', meaningEn: 'Weight decay strength (λ = 0 disables penalty)', shapeOrDomain: '[0, +∞)', codeEquiv: 'optim.SGD(params, weight_decay=lam)' },
          { symbolLatex: 'w^* = \\frac{w_0}{1 + \\lambda/2}', meaningVi: 'Nghiệm cực tiểu mới bị co về 0', meaningEn: 'Shrunken optimal weight', shapeOrDomain: 'ℝ', codeEquiv: 'w = (1 - lr * lam) * w - lr * grad' },
        ],
      },
      diagram: {
        primaryDiagram: 'comp-graph',
        compGraph: {
          expression: '(x - w0)^2 + 0.5 * lambda * x^2',
          primaryVar: 'x',
          captionVi: 'Gradient tổng = Gradient dữ liệu + λ·w (lực kéo về 0)',
          captionEn: 'Total gradient = data gradient + λ·w shrinkage pull',
        },
      },
    };
  }

  // 23. Numerical Stability, Vanishing/Exploding Gradients & Xavier Init (Ch 5.4)
  if (/\b(numerical stability|vanishing|exploding|xavier|initialization)\b/.test(titleText)) {
    return {
      archetype: 'scalar-function',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Ổn định Số học: Triệt tiêu / Bùng nổ Gradient & Khởi tạo Xavier',
      titleEn: 'Numerical Stability: Vanishing/Exploding Gradients & Xavier Init',
      summaryVi:
        'Qua L tầng sâu, phương sai tín hiệu và gradient nhân luỹ thừa theo (n·σ²)ᴸ: chỉ cần lệch nhẹ khỏi 1 là sập về 0 hoặc nổ tung thành NaN.',
      summaryEn:
        'Across depth L, variance and gradients scale as (n·σ²)ᴸ: slight deviation from 1 causes exponential collapse or explosion.',
      clarity: {
        intuitionVi:
          'Khởi tạo Xavier đặt σ² = 2/(n_in + n_out) sao cho tích n·σ² = 1, giữ tín hiệu ổn định suốt hàng chục tầng sâu.',
        intuitionEn:
          'Xavier initialization sets σ² = 2/(n_in + n_out) so n·σ² = 1, keeping variance stable across deep layers.',
        substitutionExpr: 'factor ^ x',
        substitutionLabel: 'Var(L)',
        interactiveTipVi:
          'Kéo hệ số nhân mỗi tầng (n·σ²) sang 0.7 (triệt tiêu về 0), đúng 1.0 (Xavier phẳng ổn định), và 1.3 (bùng nổ cấp số nhân!).',
        interactiveTipEn:
          'Slide per-layer gain (n·σ²) across 0.7 (vanishing), 1.0 (Xavier flat stability), and 1.3 (exploding!).',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'factor', labelLatex: 'n\\sigma^2', defaultValue: 0.85, min: 0.4, max: 1.5, step: 0.05 },
        { name: 'x_0', labelLatex: 'L_0', defaultValue: 8, min: 1, max: 16, step: 1 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [0, 16],
        xLabelVi: 'Độ sâu mạng (Số tầng L)',
        xLabelEn: 'Network Depth (Layer L)',
        yLabelVi: 'Biên độ phương sai / Gradient (nσ²)ᴸ',
        yLabelEn: 'Variance / Gradient Scale (nσ²)ᴸ',
        probeVar: 'x_0',
        series: [
          { id: 'stab-cur', label: 'Mạng hiện tại (nσ²)ᴸ', latex: '(n\\sigma^2)^L', mathExpr: 'factor ^ x', color: MK.green },
          { id: 'stab-xav', label: 'Chuẩn Xavier = 1.0', latex: '1^L = 1', mathExpr: '1 + 0 * x', color: MK.cyan, dashed: true },
        ],
      },
      table: {
        evalPoints: [1, 2, 4, 8, 12, 16],
        symbols: [
          { symbolLatex: 'n \\sigma^2', meaningVi: 'Hệ số khuếch đại phương sai qua 1 tầng tuyến tính', meaningEn: 'Per-layer variance gain factor', shapeOrDomain: 'Lý tưởng = 1.0', codeEquiv: 'nn.init.xavier_uniform_(W)' },
        ],
      },
      diagram: {
        primaryDiagram: 'comp-graph',
        compGraph: {
          expression: 'factor ^ x',
          primaryVar: 'x',
          captionVi: 'Tích luỹ luỹ thừa theo độ sâu L trong lan truyền ngược',
          captionEn: 'Exponential compounding across depth L',
        },
      },
    };
  }

  // 24. RNN, BPTT & Gradient Clipping (Ch 9)
  if (
    /\b(recurrent neural|rnn|bptt|backpropagation through time|gradient clipping|perplexity)\b/.test(
      titleText,
    )
  ) {
    return {
      archetype: 'scalar-function',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'RNN, BPTT & Cắt Gradient (Gradient Clipping)',
      titleEn: 'RNN, BPTT & Gradient Clipping',
      summaryVi:
        'Lan truyền ngược qua T bước thời gian nhân liên tiếp ma trận W_hh tạo ra biên độ |λ|ᵗ dễ bùng nổ; Gradient Clipping kẹp chuẩn gradient tối đa ở ngưỡng θ.',
      summaryEn:
        'Backpropagating through T timesteps multiplies W_hh repeatedly (|λ|ᵗ); Gradient Clipping caps gradient norm at threshold θ.',
      clarity: {
        intuitionVi:
          'Khi trị riêng lớn nhất |λ| > 1, gradient bùng nổ theo hàm mũ theo độ dài câu T; cắt ngưỡng g ← min(1, θ/‖g‖)·g giữ bước cập nhật luôn an toàn.',
        intuitionEn:
          'When spectral radius |λ| > 1, gradients explode exponentially over sequence length T; clipping caps norm at θ.',
        substitutionExpr: 'min(lam ^ x, theta)',
        substitutionLabel: '‖g_clip(t)‖',
        interactiveTipVi:
          'Kéo |λ| lên 1.25 để thấy đường hồng (chưa cắt) vọt lên trời trong khi đường xanh (đã Clip ở ngưỡng θ) được giữ ổn định.',
        interactiveTipEn:
          'Raise |λ| to 1.25 to watch unclipped BPTT (pink) explode while clipped gradient (green) stays capped at θ.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'lam', labelLatex: '|\\lambda|', defaultValue: 1.2, min: 0.5, max: 1.5, step: 0.05 },
        { name: 'theta', labelLatex: '\\theta', defaultValue: 5.0, min: 1, max: 15, step: 0.5 },
        { name: 'x_0', labelLatex: 't_0', defaultValue: 8, min: 1, max: 18, step: 1 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [0, 18],
        xLabelVi: 'Số bước thời gian BPTT (t)',
        xLabelEn: 'BPTT Timesteps (t)',
        yLabelVi: 'Chuẩn Gradient ‖g‖',
        yLabelEn: 'Gradient Norm ‖g‖',
        probeVar: 'x_0',
        series: [
          { id: 'rnn-clip', label: 'Sau Clip: min(|λ|ᵗ, θ)', latex: '\\min(|\\lambda|^t, \\theta)', mathExpr: 'min(lam ^ x, theta)', color: MK.green },
          { id: 'rnn-raw', label: 'Gốc BPTT: |λ|ᵗ', latex: '|\\lambda|^t', mathExpr: 'lam ^ x', color: MK.pink, dashed: true },
        ],
      },
      table: {
        evalPoints: [1, 3, 6, 9, 12, 16],
        symbols: [
          { symbolLatex: '\\mathbf{H}_t', meaningVi: 'Trạng thái ẩn tại bước thời gian t: tanh(X_t W_xh + H_{t-1} W_hh + b)', meaningEn: 'Recurrent hidden state at step t', shapeOrDomain: '(batch, num_hiddens)', codeEquiv: 'H, _ = nn.RNN(d, h)(X)' },
          { symbolLatex: '\\theta', meaningVi: 'Ngưỡng cắt Gradient Clipping chống tràn số NaN', meaningEn: 'Gradient clipping norm threshold θ', shapeOrDomain: 'θ > 0 (thường 1.0–5.0)', codeEquiv: 'nn.utils.clip_grad_norm_(params, theta)' },
        ],
      },
      diagram: {
        primaryDiagram: 'mermaid',
        mermaid: {
          code: `flowchart LR
  H0["H_{t-1}"] --> Cell["tanh(X_t·W_xh + H_{t-1}·W_hh + b)"]
  Xt["Input X_t"] --> Cell
  Cell --> Ht["H_t (Chuyển sang bước t+1)"]
  Ht --> Out["Output O_t = H_t·W_hq + b_q"]`,
          captionVi: 'Vòng lặp trạng thái ẩn RNN và chuỗi lan truyền BPTT',
          captionEn: 'RNN hidden state recurrence & BPTT chain',
        },
      },
    };
  }

  // 25b. Beam Search & Length-Normalized Sequence Decoding (Ch 9/10)
  if (/\b(beam search|beam width|greedy decoding|exhaustive search)\b/.test(titleText)) {
    return {
      archetype: 'scalar-function',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Beam Search — Phạt Độ dài L^α & Chi phí Tìm kiếm w·|V|',
      titleEn: 'Beam Search — Length Penalty L^α & w·|V| Search Trade-off',
      summaryVi:
        'Beam Search giữ top-w tiền tố tốt nhất tại mỗi bước (độ phức tạp O(w·|V|·T)) và chuẩn hoá điểm log-xác suất bằng 1/L^α để không thiên vị câu quá ngắn.',
      summaryEn:
        'Beam Search retains the top-w prefixes per step (O(w·|V|·T)) and normalizes cumulative log-probabilities by 1/L^α to prevent short-sequence bias.',
      clarity: {
        intuitionVi:
          'Vì log P(y_t) < 0, câu càng dài tổng điểm càng âm; chia cho L^α (thường α = 0.75) giúp câu dài đầy đủ ý nghĩa cạnh tranh công bằng với câu cụt.',
        intuitionEn:
          'Since each token adds negative log P < 0, unnormalized sums penalize longer sentences; dividing by L^α (α ≈ 0.75) balances length fairly.',
        substitutionExpr: '(x * logp) / (x ^ alpha)',
        substitutionLabel: 'Score(L)',
        interactiveTipVi:
          'So sánh đường xanh (đã chuẩn hoá L^α) với đường hồng (α = 0 chưa chuẩn hoá bị tụt dốc mạnh theo độ dài L); kéo α từ 0 → 1 để cảm nhận.',
        interactiveTipEn:
          'Compare length-normalized score (green, α=0.75) against raw cumulative log-prob (pink, α=0); sweep α from 0 to 1.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'alpha', labelLatex: '\\alpha', defaultValue: 0.75, min: 0, max: 1, step: 0.05 },
        { name: 'logp', labelLatex: '\\overline{\\log P}', defaultValue: -0.6, min: -2.0, max: -0.1, step: 0.05 },
        { name: 'w', labelLatex: 'w', defaultValue: 4, min: 1, max: 16, step: 1 },
        { name: 'x_0', labelLatex: 'L_0', defaultValue: 10, min: 1, max: 25, step: 1 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [1, 25],
        xLabelVi: 'Độ dài chuỗi sinh ra (L tokens)',
        xLabelEn: 'Generated Sequence Length (L tokens)',
        yLabelVi: 'Điểm xếp hạng chuỗi Score(L)',
        yLabelEn: 'Sequence Ranking Score(L)',
        probeVar: 'x_0',
        series: [
          { id: 'beam-norm', label: 'Chuẩn hoá: (L·logP) / L^α', latex: '\\frac{1}{L^\\alpha}\\sum_{t=1}^L \\log P_t', mathExpr: '(x * logp) / (x ^ alpha)', color: MK.green },
          { id: 'beam-raw', label: 'Gốc (α=0): L·logP', latex: '\\sum_{t=1}^L \\log P_t', mathExpr: 'x * logp', color: MK.pink, dashed: true },
        ],
      },
      table: {
        evalPoints: [1, 3, 5, 10, 15, 20],
        symbols: [
          { symbolLatex: 'w', meaningVi: 'Độ rộng chùm (Beam width): w=1 là Tham lam (Greedy), w→∞ là Vét cạn', meaningEn: 'Beam width (w=1 recovers Greedy; large w approaches Exhaustive)', shapeOrDomain: 'w ∈ ℕ⁺ (thường 4–10)', codeEquiv: 'num_beams=4' },
          { symbolLatex: 'w \\cdot |\\mathcal{V}|', meaningVi: 'Số ứng viên mở rộng cần chấm điểm tại mỗi bước thời gian t', meaningEn: 'Candidate extensions scored per decoding step t', shapeOrDomain: 'O(w·|V|·T) thay vì |V|ᵀ', codeEquiv: 'topk(scores.view(-1), k=w)' },
          { symbolLatex: '\\alpha', meaningVi: 'Hệ số phạt độ dài (α=0 không chuẩn hoá, α=1 trung bình mỗi token, chuẩn D2L α=0.75)', meaningEn: 'Length penalty exponent (D2L standard α = 0.75)', shapeOrDomain: 'α ∈ [0, 1]', codeEquiv: 'length_penalty=0.75' },
        ],
      },
      diagram: {
        primaryDiagram: 'mermaid',
        mermaid: {
          code: `flowchart LR
  P0["Bước t-1: Giữ top-w tiền tố"] --> Exp["Mở rộng toàn từ vựng: w · |V| ứng viên"]
  Exp --> Score["Cộng dồn log P / L^α"]
  Score --> Prune["Cắt tỉa (Prune): Chỉ giữ lại top-w chuỗi cao nhất"]`,
          captionVi: 'Chu trình Mở rộng (w·|V|) → Chấm điểm → Cắt tỉa (top-w) của Beam Search',
          captionEn: 'Beam Search Expand (w·|V|) → Score → Prune (top-w) loop',
        },
      },
    };
  }

  // 25. LSTM & GRU Memory Cell Highway (Ch 10)
  if (/\b(lstm|long short-?term|gru|gated recurrent|seq2seq|encoder-?decoder)\b/.test(titleText)) {
    return {
      archetype: 'scalar-function',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Cổng Nhớ LSTM / GRU — Độ bền Ký ức Dài hạn f^k',
      titleEn: 'LSTM / GRU Gating — Long-Term Memory Retention f^k',
      summaryVi:
        'Cổng quên f_t ∈ (0, 1) điều khiển trực tiếp lượng thông tin giữ lại trong ô nhớ C_t = f_t ⊙ C_{t-1} + i_t ⊙ C̃_t qua k bước thời gian.',
      summaryEn:
        'Forget gate f_t ∈ (0, 1) controls memory cell retention C_t = f_t ⊙ C_{t-1} + i_t ⊙ C̃_t over k timesteps.',
      clarity: {
        intuitionVi:
          'Khi cổng quên f ≈ 0.95 (mở cao tốc nhớ), tín hiệu từ 20 bước trước vẫn còn giữ >35% mà không bị triệt tiêu như RNN thường.',
        intuitionEn:
          'When forget gate f ≈ 0.95, information from 20 steps ago retains >35% strength instead of vanishing like vanilla RNNs.',
        substitutionExpr: 'f_gate ^ x',
        substitutionLabel: 'Mem(k)',
        interactiveTipVi:
          'So sánh cổng quên f = 0.95 (nhớ xa) với f = 0.5 (quên nhanh sau 5 bước) bằng thanh trượt f_gate.',
        interactiveTipEn:
          'Compare forget gate f = 0.95 (long-range memory) against f = 0.5 (rapid decay within 5 steps).',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'f_gate', labelLatex: 'f_t', defaultValue: 0.92, min: 0.1, max: 0.99, step: 0.01 },
        { name: 'x_0', labelLatex: 'k_0', defaultValue: 10, min: 0, max: 30, step: 1 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [0, 30],
        xLabelVi: 'Khoảng cách bước thời gian (k)',
        xLabelEn: 'Timestep Lag (k)',
        yLabelVi: 'Tỷ lệ ký ức còn lại f^k',
        yLabelEn: 'Retained Memory Fraction f^k',
        probeVar: 'x_0',
        series: [
          { id: 'lstm-mem', label: 'LSTM/GRU Memory (f_t)^k', latex: 'f_t^k', mathExpr: 'f_gate ^ x', color: MK.green },
          { id: 'rnn-ref', label: 'RNN thường (0.5^k)', latex: '0.5^k', mathExpr: '0.5 ^ x', color: MK.pink, dashed: true },
        ],
      },
      table: {
        evalPoints: [0, 2, 5, 10, 20, 30],
        symbols: [
          { symbolLatex: 'F_t, I_t, O_t', meaningVi: 'Cổng Quên (Forget), Cổng Nhập (Input), Cổng Xuất (Output)', meaningEn: 'Forget, Input, and Output sigmoid gates in (0, 1)', shapeOrDomain: '(batch, h)', codeEquiv: 'nn.LSTM(d, h)' },
          { symbolLatex: 'C_t', meaningVi: 'Ô nhớ dài hạn (Cell State) truyền cộng thẳng tránh vanishing', meaningEn: 'Additive memory cell highway', shapeOrDomain: '(batch, h)', codeEquiv: 'C = F * C + I * C_tilde' },
        ],
      },
      diagram: {
        primaryDiagram: 'mermaid',
        mermaid: {
          code: `flowchart LR
  Cprev["Ô nhớ C_{t-1}"] --> MulF["× Cổng Quên F_t"]
  MulF --> Add["+ (Cao tốc ký ức)"]
  Cand["Ứng viên C̃_t"] --> MulI["× Cổng Nhập I_t"]
  MulI --> Add
  Add --> Ct["Ô nhớ mới C_t"]
  Ct --> Out["tanh(C_t) × Cổng Xuất O_t → H_t"]`,
          captionVi: 'Kiến trúc cao tốc ô nhớ C_t và 3 cổng trong LSTM',
          captionEn: 'LSTM memory cell highway & 3-gate architecture',
        },
      },
    };
  }

  // 26. Learning Rate Schedulers (Cosine Annealing + Warmup — Ch 12.11)
  if (/\b(learning rate schedul|cosine annealing|warmup)/.test(titleText)) {
    return {
      archetype: 'scalar-function',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Lập lịch Tốc độ học (Warmup + Cosine Annealing)',
      titleEn: 'Learning Rate Schedule (Linear Warmup + Cosine Annealing)',
      summaryVi:
        'Tăng tuyến tính η trong giai đoạn Warmup để ổn định gradient ban đầu, sau đó giảm mượt theo đường cong Cosine về sát 0 ở cuối huấn luyện.',
      summaryEn:
        'Ramps η linearly during warmup to stabilize early updates, then decays smoothly along a half-cosine curve.',
      clarity: {
        intuitionVi:
          'Cosine Annealing giữ tốc độ học cao ở đầu để thoát yên ngựa và hạ thật êm ở cuối giúp hội tụ sâu vào thung lũng phẳng.',
        intuitionEn:
          'Cosine decay stays large early to escape saddles and tapers gently at the end to settle into flat minima.',
        substitutionExpr:
          'step(warmup - x) * (lr_max * x / warmup) + (1 - step(warmup - x)) * (0.5 * lr_max * (1 + cos(pi * (x - warmup) / (T_max - warmup))))',
        substitutionLabel: 'η(t)',
        interactiveTipVi:
          'Kéo số epoch Warmup và η_max để xem đường cong Cosine thích ứng tức thì so với suy giảm hàm mũ.',
        interactiveTipEn:
          'Adjust Warmup epochs and peak lr_max to compare Warmup+Cosine against exponential decay.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'lr_max', labelLatex: '\\eta_{\\max}', defaultValue: 0.1, min: 0.01, max: 0.5, step: 0.01 },
        { name: 'warmup', labelLatex: 'T_w', defaultValue: 10, min: 1, max: 30, step: 1 },
        { name: 'T_max', labelLatex: 'T_{\\max}', defaultValue: 100, min: 40, max: 120, step: 10 },
        { name: 'x_0', labelLatex: 't_0', defaultValue: 30, min: 0, max: 100, step: 2 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [0, 100],
        xLabelVi: 'Epoch huấn luyện (t)',
        xLabelEn: 'Training Epoch (t)',
        yLabelVi: 'Tốc độ học η(t)',
        yLabelEn: 'Learning Rate η(t)',
        probeVar: 'x_0',
        series: [
          {
            id: 'lr-cos',
            label: 'Warmup + Cosine η(t)',
            latex: '\\eta_{\\text{cos}}(t)',
            mathExpr:
              'step(warmup - x) * (lr_max * x / warmup) + (1 - step(warmup - x)) * (0.5 * lr_max * (1 + cos(pi * clamp(x - warmup, 0, T_max - warmup) / (T_max - warmup))))',
            color: MK.green,
          },
          {
            id: 'lr-exp',
            label: 'Exponential Decay',
            latex: '\\eta_{\\max} \\cdot 0.96^t',
            mathExpr: 'lr_max * (0.96 ^ x)',
            color: MK.cyan,
            dashed: true,
          },
        ],
      },
      table: {
        evalPoints: [0, 5, 10, 30, 60, 90, 100],
        symbols: [
          { symbolLatex: '\\eta_{\\max}', meaningVi: 'Tốc độ học đỉnh đạt được ngay sau giai đoạn Warmup', meaningEn: 'Peak learning rate after warmup', shapeOrDomain: '(0, 1)', codeEquiv: 'lr_scheduler.CosineAnnealingLR' },
          { symbolLatex: 'T_w', meaningVi: 'Số bước Warmup tăng tuyến tính từ 0 lên η_max', meaningEn: 'Linear warmup steps', shapeOrDomain: 'Thường 5–10% tổng bước', codeEquiv: 'lr_scheduler.LinearLR' },
        ],
      },
      diagram: {
        primaryDiagram: 'mermaid',
        mermaid: {
          code: `flowchart LR
  S0["t = 0 (η ≈ 0)"] --> W["Linear Warmup (0..T_w)"]
  W --> Peak["Đỉnh η_max"]
  Peak --> Cos["Cosine Annealing (T_w..T_max)"]
  Cos --> End["Hội tụ đáy phẳng (η → 0)"]`,
          captionVi: 'Chu trình 2 pha Warmup + Cosine Annealing chuẩn LLM/ViT',
          captionEn: 'Standard Warmup + Cosine Annealing training schedule',
        },
      },
    };
  }

  // 27. Momentum, RMSProp, Adagrad & Adam (Ch 12)
  if (/\b(momentum|adam|rmsprop|adagrad|adadelta)\b/.test(titleText)) {
    return {
      archetype: 'scalar-function',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Trung bình Trượt Hàm mũ (EWMA) trong Momentum & Adam',
      titleEn: 'Exponentially Weighted Moving Average (Momentum & Adam)',
      summaryVi:
        'Momentum & Adam dùng trung bình trượt v_t = β·v_{t-1} + (1−β)·g_t để ghi nhớ quán tính ~1/(1−β) bước gần nhất, triệt tiêu dao động ngang.',
      summaryEn:
        'Momentum & Adam smooth noisy gradients via v_t = β·v_{t-1} + (1−β)·g_t with effective memory window ~1/(1−β) steps.',
      clarity: {
        intuitionVi:
          'Với β = 0.9 (mặc định Momentum/Adam β₁), trọng số gộp trung bình khoảng 10 bước gần nhất; với β₂ = 0.999, Adam tích luỹ phương sai qua ~1000 bước.',
        intuitionEn:
          'β = 0.9 averages roughly the last 10 gradients; β₂ = 0.999 tracks squared gradient variance over ~1000 steps.',
        substitutionExpr: '(1 - beta) * (beta ^ x)',
        substitutionLabel: 'w(lag k)',
        interactiveTipVi:
          'Kéo β từ 0.5 lên 0.95 để thấy đuôi quán tính trải dài ra nhiều bước quá khứ hơn.',
        interactiveTipEn:
          'Slide β from 0.5 to 0.95 to watch past gradient memory extend across many steps.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'beta', labelLatex: '\\beta', defaultValue: 0.9, min: 0.2, max: 0.98, step: 0.02 },
        { name: 'x_0', labelLatex: 'k_0', defaultValue: 5, min: 0, max: 25, step: 1 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [0, 25],
        xLabelVi: 'Độ trễ bước quá khứ (k)',
        xLabelEn: 'Past Step Lag (k)',
        yLabelVi: 'Trọng số đóng góp (1−β)βᵏ',
        yLabelEn: 'Weight Contribution (1−β)βᵏ',
        probeVar: 'x_0',
        series: [
          { id: 'ewma-w', label: 'Trọng số (1−β)βᵏ', latex: '(1-\\beta)\\beta^k', mathExpr: '(1 - beta) * (beta ^ x)', color: MK.green },
          { id: 'ewma-bias', label: 'Hiệu chỉnh độ lệch Adam (1−βᵗ)', latex: '1 - \\beta^t', mathExpr: '1 - beta ^ (x + 1)', color: MK.cyan, dashed: true },
        ],
      },
      table: {
        evalPoints: [0, 1, 3, 5, 10, 20],
        symbols: [
          { symbolLatex: '\\beta_1, \\beta_2', meaningVi: 'Hệ số quán tính bậc 1 (0.9) và phương sai bậc 2 (0.999) trong Adam', meaningEn: 'First-moment (0.9) & second-moment (0.999) decay rates', shapeOrDomain: '(0, 1)', codeEquiv: 'optim.Adam(params, lr=1e-3, betas=(0.9, 0.999))' },
          { symbolLatex: '\\frac{1}{1-\\beta}', meaningVi: 'Cửa sổ nhớ hiệu dụng của bộ lọc trung bình trượt', meaningEn: 'Effective averaging window length', shapeOrDomain: 'β=0.9 → ~10 bước', codeEquiv: 'v = beta * v + (1 - beta) * g' },
        ],
      },
      diagram: {
        primaryDiagram: 'mermaid',
        mermaid: {
          code: `flowchart LR
  G["Gradient g_t"] --> M["Mô-men bậc 1: v_t = β₁v + (1-β₁)g"]
  G --> S["Mô-men bậc 2: s_t = β₂s + (1-β₂)g²"]
  M --> Fix["Hiệu chỉnh bias: v̂ = v/(1-β₁ᵗ), ŝ = s/(1-β₂ᵗ)"]
  S --> Fix
  Fix --> Step["Cập nhật: w ← w − η · v̂ / (√ŝ + ε)"]`,
          captionVi: 'Thuật toán tối ưu Adam kết hợp Momentum & RMSProp',
          captionEn: 'Adam optimizer combining Momentum & adaptive RMS scaling',
        },
      },
    };
  }

  // 28. Information Theory (Entropy, KL Divergence) & Huber Loss
  if (
    !/cross-?entropy/.test(titleText) &&
    /\b(entropy|kl divergence|kullback|information theory)\b/.test(titleText)
  ) {
    return {
      archetype: 'scalar-function',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Entropy Nhị phân H(p) & Độ bất định Thông tin',
      titleEn: 'Binary Entropy H(p) & Information Uncertainty',
      summaryVi:
        'H(p) = −p·log₂(p) − (1−p)·log₂(1−p) đạt cực đại 1 bit khi p = 0.5 (bất định tuyệt đối) và bằng 0 bit khi chắc chắn (p = 0 hoặc 1).',
      summaryEn:
        'Binary entropy peaks at 1 bit when p = 0.5 (maximum surprise) and drops to 0 when certain (p = 0 or 1).',
      clarity: {
        intuitionVi:
          'Entropy đo số bit trung bình tối thiểu để mã hoá sự kiện; Cross-Entropy = Entropy + KL Divergence nên giảm Cross-Entropy cũng là kéo phân phối dự đoán sát thực tế.',
        intuitionEn:
          'Cross-Entropy = Entropy + KL Divergence, so minimizing cross-entropy aligns predicted distribution with ground truth.',
        substitutionExpr: '-x * log2(x) - (1 - x) * log2(1 - x)',
        substitutionLabel: 'H(p)',
        interactiveTipVi:
          'Kéo p₀ về 0.5 để thấy đỉnh 1.0 bit, rồi kéo về 0.05 để thấy độ bất định giảm nhanh về 0.',
        interactiveTipEn:
          'Slide p₀ to 0.5 for the 1.0-bit peak, then toward 0.05 to see uncertainty collapse.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'q', labelLatex: 'q', defaultValue: 0.5, min: 0.05, max: 0.95, step: 0.05 },
        { name: 'x_0', labelLatex: 'p_0', defaultValue: 0.5, min: 0.02, max: 0.98, step: 0.02 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [0.01, 0.99],
        xLabelVi: 'Xác suất p',
        xLabelEn: 'Probability p',
        yLabelVi: 'Số bit thông tin',
        yLabelEn: 'Information (bits)',
        probeVar: 'x_0',
        series: [
          { id: 'ent-h', label: 'Entropy H(p)', latex: 'H(p) = -p\\log_2 p - (1-p)\\log_2(1-p)', mathExpr: '-x * log2(x) - (1 - x) * log2(1 - x)', color: MK.green },
          { id: 'ent-kl', label: 'KL(p || q)', latex: 'D_{KL}(p\\|q)', mathExpr: 'x * log2(x / q) + (1 - x) * log2((1 - x) / (1 - q))', color: MK.pink, dashed: true },
        ],
      },
      table: {
        evalPoints: [0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95],
        symbols: [
          { symbolLatex: 'H(p)', meaningVi: 'Độ bất định trung bình (bit)', meaningEn: 'Average uncertainty (bits)', shapeOrDomain: '[0, 1] bit', codeEquiv: '-(p * p.log2() + (1-p)*(1-p).log2())' },
          { symbolLatex: 'D_{KL}(p\\|q)', meaningVi: 'Phân kỳ KL luôn ≥ 0, bằng 0 khi và chỉ khi p = q', meaningEn: 'KL Divergence ≥ 0; zero iff p = q', shapeOrDomain: '[0, +∞)', codeEquiv: 'F.kl_div(q.log(), p)' },
        ],
      },
      diagram: {
        primaryDiagram: 'comp-graph',
        compGraph: {
          expression: '-x * log2(x) - (1 - x) * log2(1 - x)',
          primaryVar: 'x',
          captionVi: 'Đồ thị tính toán Entropy nhị phân H(p)',
          captionEn: 'Computation graph of binary entropy H(p)',
        },
      },
    };
  }

  if (/\b(huber|robust loss|l1 loss|mae)\b/.test(allText)) {
    return {
      archetype: 'scalar-function',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'So sánh Hàm mất mát: Huber vs MSE (L2) vs MAE (L1)',
      titleEn: 'Loss Comparison: Huber vs MSE (L2) vs MAE (L1)',
      summaryVi:
        'Huber Loss kết hợp ưu điểm mượt quanh 0 của L2 (dễ hội tụ) và tuyến tính ở đuôi của L1 (chống nhiễu ngoại lai Outlier).',
      summaryEn:
        'Huber Loss combines L2 smoothness near 0 with L1 linear tails for outlier robustness.',
      clarity: {
        intuitionVi:
          'Khi sai số |r| > δ, đạo hàm của Huber bị chặn cứng ở ±δ thay vì tăng vọt như MSE — giúp ngoại lai không kéo lệch mô hình.',
        intuitionEn:
          'For residuals |r| > δ, Huber gradient stays bounded at ±δ so outliers cannot hijack training.',
        substitutionExpr: 'huber(x, delta)',
        substitutionLabel: 'L_δ(r)',
        interactiveTipVi:
          'Kéo ngưỡng δ nhỏ xuống 0.5 để Huber tiến gần L1, hoặc tăng δ lên 3.0 để tiến gần L2.',
        interactiveTipEn:
          'Lower δ toward 0.5 to approach L1, or raise δ toward 3.0 to approach L2.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'delta', labelLatex: '\\delta', defaultValue: 1.0, min: 0.2, max: 3.5, step: 0.1 },
        { name: 'x_0', labelLatex: 'r_0', defaultValue: 1.5, min: -4, max: 4, step: 0.1 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [-4, 4],
        xLabelVi: 'Sai số dự đoán r = y − ŷ',
        xLabelEn: 'Residual error r = y − ŷ',
        yLabelVi: 'Giá trị hàm mất mát',
        yLabelEn: 'Loss value',
        probeVar: 'x_0',
        series: [
          { id: 'loss-huber', label: 'Huber(r, δ)', latex: 'L_\\delta(r)', mathExpr: 'huber(x, delta)', color: MK.green },
          { id: 'loss-l2', label: 'MSE (½r²)', latex: '\\frac{1}{2}r^2', mathExpr: '0.5 * x^2', color: MK.pink, dashed: true },
          { id: 'loss-l1', label: 'MAE (|r|)', latex: '|r|', mathExpr: 'abs(x)', color: MK.cyan, dashed: true },
        ],
      },
      table: {
        evalPoints: [-3, -1.5, -0.5, 0, 0.5, 1.5, 3],
        symbols: [
          { symbolLatex: '\\delta', meaningVi: 'Ngưỡng chuyển giữa nhánh bậc hai L2 và nhánh tuyến tính L1', meaningEn: 'Transition threshold between quadratic and linear tails', shapeOrDomain: 'δ > 0', codeEquiv: 'nn.HuberLoss(delta=1.0)' },
        ],
      },
      diagram: {
        primaryDiagram: 'comp-graph',
        compGraph: {
          expression: '0.5 * x^2',
          primaryVar: 'x',
          captionVi: 'Nhánh bậc hai của Huber / MSE quanh điểm tối ưu',
          captionEn: 'Quadratic region of Huber / MSE near optimum',
        },
      },
    };
  }

  return null;
}
