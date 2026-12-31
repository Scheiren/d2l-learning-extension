import type { SelectionBundle, TensorOpKind } from '../types/selection';
import type { VisualSpec } from '../types/visual-spec';
import { matchDeepLearningPreset } from './dl-presets';

const MK = {
  green: '#a6e22e',
  pink: '#f92672',
  cyan: '#66d9ef',
  orange: '#fd971f',
  purple: '#ae81ff',
  yellow: '#e6db74',
};

export function matchD2LTopicPreset(bundle: SelectionBundle): VisualSpec | null {
  // Check specific Deep Learning architecture/optimization presets (Ch 5-12) first so
  // their formulas (which naturally reuse softmax, norms, dot-products, memory) are never
  // hijacked by Chapter 1-3 primitive matchers.
  const dlPreset = matchDeepLearningPreset(bundle);
  if (dlPreset) return dlPreset;

  const titleText = `${bundle.sectionTitle} ${bundle.pageTitle}`.toLowerCase();
  const formulaTex = bundle.formulas.map((f) => f.rawLatex).join(' ').toLowerCase();
  const allText = `${titleText} ${formulaTex}`;
  const op = bundle.detectedTensorOp;

  // 1. Data Types (float32 / bfloat16 / float16 / int8 bit layout & memory footprint)
  if (/\b(data types?|dtype|floating-?point)\b/.test(titleText) && !titleText.includes('pandas')) {
    return {
      archetype: 'probability-bayes',
      availableTabs: ['plot', 'table'],
      primaryTab: 'plot',
      titleVi: 'Kiểu dữ liệu Tensor (Bit Layout & Bộ nhớ GPU)',
      titleEn: 'Tensor Data Types (Bit Layout & GPU Memory)',
      summaryVi:
        'So sánh trực quan cấu trúc bit (Sign / Exponent / Mantissa) và dung lượng bộ nhớ của float64, float32, bfloat16, float16 và int8 trong Deep Learning.',
      summaryEn:
        'Compares Sign/Exponent/Mantissa bit allocation and VRAM footprint across float64, float32, bfloat16, float16, and int8.',
      clarity: {
        intuitionVi:
          'bfloat16 giữ nguyên 8 bit số mũ (dải giá trị rộng như float32, tránh tràn số) nhưng giảm 1/2 dung lượng VRAM và tăng tốc gấp đôi trên GPU hiện đại.',
        intuitionEn:
          'bfloat16 preserves float32’s 8-bit exponent range (preventing overflow) while halving VRAM bandwidth and doubling tensor-core throughput.',
        interactiveTipVi:
          'Kéo thanh trượt số lượng tham số (Triệu params) để xem mức VRAM tiêu thụ thay đổi giữa FP32, BF16 và INT8.',
        interactiveTipEn:
          'Drag the parameter count slider (Millions) to see exact VRAM usage across FP32, BF16, and INT8.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        {
          name: 'millions',
          labelLatex: 'M_{\\text{params}}',
          defaultValue: 100,
          min: 10,
          max: 1000,
          step: 10,
        },
      ],
      plot: {
        kind: 'bar-interactive',
        xVar: 'dtype',
        xDomain: [0, 5],
        xLabelVi: 'Kiểu dữ liệu Tensor',
        xLabelEn: 'Tensor Dtype',
        yLabelVi: 'Số bit / VRAM (MB)',
        yLabelEn: 'Bit Width / VRAM (MB)',
        series: [
          {
            id: 'dtype-mem',
            label: 'Memory Footprint',
            latex: '\\text{VRAM} = N \\times \\text{bytes}',
            mathExpr: 'millions * 4',
            color: MK.cyan,
          },
        ],
        barConfig: { mode: 'dtype-bits' },
      },
      table: {
        evalPoints: [10, 50, 100, 500, 1000],
        symbols: [
          {
            symbolLatex: '\\text{float32}',
            meaningVi: 'Chuẩn mặc định PyTorch (1 sign + 8 exp + 23 mantissa)',
            meaningEn: 'Default PyTorch precision (1 sign + 8 exp + 23 mantissa)',
            shapeOrDomain: '4 bytes / phần tử',
            codeEquiv: 'torch.float32',
          },
          {
            symbolLatex: '\\text{bfloat16}',
            meaningVi: 'Dải số rộng như FP32, chuyên dùng huấn luyện LLM/Transformer',
            meaningEn: 'FP32 dynamic range in 16 bits; standard for modern training',
            shapeOrDomain: '2 bytes / phần tử',
            codeEquiv: 'torch.bfloat16',
          },
          {
            symbolLatex: '\\text{int8}',
            meaningVi: 'Số nguyên 8-bit dùng cho lượng tử hoá (quantization) suy luận',
            meaningEn: '8-bit integer used for fast quantized inference',
            shapeOrDomain: '1 byte / phần tử',
            codeEquiv: 'torch.int8',
          },
        ],
      },
      diagram: { primaryDiagram: 'mermaid' },
    };
  }

  // 2. Bayes' Theorem & Diagnostic Testing (Chapter 1.6.5)
  if (
    /\b(bayes|conditional probability|diagnostic testing)\b/.test(titleText) ||
    /p\([^)]*\\mid[^)]*\)\s*=\s*\\frac/.test(formulaTex)
  ) {
    return {
      archetype: 'probability-bayes',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Định lý Bayes & Nghịch lý Xét nghiệm Chẩn đoán',
      titleEn: 'Bayes’ Theorem & Diagnostic Testing Posterior',
      summaryVi:
        'Minh hoạ cách xác suất hậu nghiệm P(Bệnh | Dương tính) phụ thuộc cực mạnh vào tỷ lệ mắc nền P(Bệnh) và tỷ lệ dương tính giả.',
      summaryEn:
        'Demonstrates how posterior P(Disease | Positive) depends critically on base-rate prevalence P(D) and false-positive rate.',
      clarity: {
        intuitionVi:
          'Dù xét nghiệm nhạy 99%, nếu bệnh rất hiếm (tỷ lệ nền 0.15%) và tỷ lệ báo nhầm 1%, đa số ca dương tính vẫn là người khoẻ mạnh vì nhóm khoẻ đông gấp hàng trăm lần.',
        intuitionEn:
          'Even with 99% sensitivity, when a disease is rare (0.15% base rate) and false positives are 1%, most positive tests come from healthy people.',
        interactiveTipVi:
          'Kéo tỷ lệ mắc nền P(D) từ 0.0015 lên 0.20 để thấy xác suất thực sự mắc bệnh P(D|+) nhảy vọt từ ~13% lên >96%.',
        interactiveTipEn:
          'Slide base prevalence P(D) from 0.0015 to 0.20 to watch posterior P(D|+) surge from ~13% to >96%.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'prior', labelLatex: 'P(D)', defaultValue: 0.0015, min: 0.001, max: 0.3, step: 0.001 },
        { name: 'sens', labelLatex: 'P(+\\mid D)', defaultValue: 0.99, min: 0.5, max: 0.999, step: 0.01 },
        { name: 'fpr', labelLatex: 'P(+\\mid \\neg D)', defaultValue: 0.01, min: 0.001, max: 0.2, step: 0.002 },
      ],
      plot: {
        kind: 'bar-interactive',
        xVar: 'prior',
        xDomain: [0.001, 0.3],
        xLabelVi: 'Thành phần xác suất Bayes',
        xLabelEn: 'Bayesian Probability Components',
        yLabelVi: 'Xác suất (%)',
        yLabelEn: 'Probability (%)',
        series: [
          {
            id: 'bayes-post',
            label: 'P(D | +)',
            latex: 'P(D \\mid +) = \\frac{P(+\\mid D)P(D)}{P(+\\mid D)P(D) + P(+\\mid \\neg D)(1-P(D))}',
            mathExpr: '(sens * prior) / (sens * prior + fpr * (1 - prior))',
            color: MK.green,
          },
        ],
        barConfig: { mode: 'bayes-diagnostic' },
      },
      table: {
        evalPoints: [0.0015, 0.01, 0.05, 0.1, 0.2],
        symbols: [
          {
            symbolLatex: 'P(D)',
            meaningVi: 'Xác suất tiên nghiệm (Prior — tỷ lệ mắc bệnh trong dân số)',
            meaningEn: 'Prior base rate / prevalence in population',
            shapeOrDomain: '(0, 1)',
            codeEquiv: 'p_D = 0.0015',
          },
          {
            symbolLatex: 'P(+\\mid D)',
            meaningVi: 'Độ nhạy (Sensitivity / True Positive Rate)',
            meaningEn: 'Likelihood / Sensitivity (True Positive Rate)',
            shapeOrDomain: '(0, 1)',
            codeEquiv: 'p_pos_given_D = 0.99',
          },
          {
            symbolLatex: 'P(D\\mid +)',
            meaningVi: 'Xác suất hậu nghiệm (Posterior — thực sự bệnh khi test dương tính)',
            meaningEn: 'Posterior probability of disease given positive test',
            shapeOrDomain: '(0, 1)',
            codeEquiv: '(sens * p_D) / p_pos',
          },
        ],
      },
      diagram: {
        primaryDiagram: 'mermaid',
        mermaid: {
          code: `flowchart LR
  Pop["Dân số (100%)"] --> Sick["Bệnh P(D)"]
  Pop --> Healthy["Khoẻ 1 - P(D)"]
  Sick --> TP["Dương tính thật (TP)"]
  Healthy --> FP["Dương tính giả (FP)"]
  TP --> Post["Posterior = TP / (TP + FP)"]
  FP --> Post`,
          captionVi: 'Cây xác suất Bayes phân tách Dương tính thật (TP) và Dương tính giả (FP)',
          captionEn: 'Bayesian probability tree separating True Positives (TP) and False Positives (FP)',
        },
      },
    };
  }

  // 3. Coin Toss / Sampling / Law of Large Numbers (1.6.1)
  if (/\b(coin toss|sampling|frequencies and probabilities)\b/.test(titleText)) {
    return {
      archetype: 'probability-bayes',
      availableTabs: ['plot', 'table'],
      primaryTab: 'plot',
      titleVi: 'Luật Số Lớn & Tần suất Tung Đồng xu',
      titleEn: 'Law of Large Numbers & Simulated Coin Tosses',
      summaryVi:
        'Khi số lần tung n tăng dần, tần suất thực nghiệm hội tụ về xác suất lý thuyết p trong khi sai số chuẩn thu hẹp theo tỷ lệ 1/√n.',
      summaryEn:
        'As sample size n grows, empirical frequency converges to true probability p while standard error shrinks at rate 1/√n.',
      clarity: {
        intuitionVi:
          'Muốn giảm sai số ước lượng đi 2 lần, bạn phải tăng số mẫu n lên gấp 4 lần vì độ lệch chuẩn tỷ lệ nghịch với căn bậc hai của n.',
        intuitionEn:
          'Cutting estimation error in half requires 4× as many samples because standard error scales as 1/√n.',
        interactiveTipVi:
          'Thay đổi xác suất thực p và cỡ mẫu tối đa n để quan sát hành lang sai số ±√(p(1-p)/n) thắt chặt dần.',
        interactiveTipEn:
          'Adjust true probability p and max sample size n to observe the ±√(p(1-p)/n) error band narrowing.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'p', labelLatex: 'p', defaultValue: 0.5, min: 0.05, max: 0.95, step: 0.05 },
        { name: 'n_max', labelLatex: 'n', defaultValue: 200, min: 20, max: 1000, step: 20 },
      ],
      plot: {
        kind: 'bar-interactive',
        xVar: 'n',
        xDomain: [1, 200],
        xLabelVi: 'Số lần thử (n)',
        xLabelEn: 'Number of Trials (n)',
        yLabelVi: 'Tần suất / Xác suất',
        yLabelEn: 'Empirical Frequency',
        series: [
          {
            id: 'se-curve',
            label: 'Standard Error √(p(1-p)/n)',
            latex: '\\text{SE}(n) = \\sqrt{\\frac{p(1-p)}{n}}',
            mathExpr: 'sqrt(p * (1 - p) / n)',
            color: MK.cyan,
          },
        ],
        barConfig: { mode: 'coin-lln' },
      },
      table: {
        evalPoints: [10, 50, 100, 400, 1000],
        symbols: [
          {
            symbolLatex: '\\hat{p}_n',
            meaningVi: 'Tần suất thực nghiệm sau n lần tung',
            meaningEn: 'Empirical frequency after n trials',
            shapeOrDomain: '[0, 1]',
            codeEquiv: 'counts / n',
          },
          {
            symbolLatex: '\\sqrt{\\frac{p(1-p)}{n}}',
            meaningVi: 'Sai số chuẩn của tần suất (giảm theo 1/√n)',
            meaningEn: 'Standard error of sample frequency (scales as 1/√n)',
            shapeOrDomain: '(0, 0.5]',
            codeEquiv: 'math.sqrt(p * (1 - p) / n)',
          },
        ],
      },
      diagram: { primaryDiagram: 'mermaid' },
    };
  }

  // 4. Softmax, Calibration Temperature & Cross-Entropy (Chapter 3.1)
  if (
    !/\b(attention|transformer)\b/.test(titleText) &&
    (/\b(softmax|cross-?entropy|calibration|temperature|class labels|linear scores)\b/.test(
      titleText,
    ) ||
      /\\mathrm\{softmax\}|\\text\{softmax\}/.test(formulaTex))
  ) {
    return {
      archetype: 'probability-bayes',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Hàm Softmax, Nhiệt độ T & Cross-Entropy Loss (3 Lớp)',
      titleEn: 'Softmax Simplex, Temperature T & Cross-Entropy (3 Classes)',
      summaryVi:
        'Chuyển đổi điểm logit thô (o₁, o₂, o₃) thành phân phối xác suất dương có tổng bằng 100% và tính trực tiếp hàm mất mát Cross-Entropy.',
      summaryEn:
        'Maps raw logits (o₁, o₂, o₃) into positive probabilities summing to 100% and computes live Cross-Entropy loss.',
      clarity: {
        intuitionVi:
          'Nhiệt độ T nhỏ (< 1) làm Softmax sắc nhọn (tự tin tuyệt đối vào lớp cao nhất); T lớn (> 1) làm phẳng phân phối về đều nhau.',
        intuitionEn:
          'Low temperature T (< 1) sharpens Softmax toward argmax; high T (> 1) softens probabilities toward uniform.',
        interactiveTipVi:
          'Kéo điểm logit o₁ của lớp đúng hoặc kéo nhiệt độ T để xem xác suất p₁ và mất mát -log(p₁) biến đổi ngay lập tức.',
        interactiveTipEn:
          'Drag true-class logit o₁ or temperature T to watch probability p₁ and Cross-Entropy loss -log(p₁) react live.',
        concreteSampleNoteVi: 'Mô phỏng cụ thể bài toán phân loại q = 3 lớp (Lớp 1 là nhãn đúng y₁ = 1)',
        concreteSampleNoteEn: 'Concrete q = 3 class classification instance (Class 1 is ground truth y₁ = 1)',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'o1', labelLatex: 'o_1', defaultValue: 2.0, min: -4, max: 6, step: 0.2 },
        { name: 'o2', labelLatex: 'o_2', defaultValue: 0.5, min: -4, max: 6, step: 0.2 },
        { name: 'o3', labelLatex: 'o_3', defaultValue: -1.0, min: -4, max: 6, step: 0.2 },
        { name: 'T', labelLatex: 'T', defaultValue: 1.0, min: 0.2, max: 4.0, step: 0.1 },
      ],
      plot: {
        kind: 'bar-interactive',
        xVar: 'o1',
        xDomain: [-4, 6],
        xLabelVi: 'Lớp phân loại (Class 1, 2, 3)',
        xLabelEn: 'Classes (1, 2, 3)',
        yLabelVi: 'Xác suất Softmax (%)',
        yLabelEn: 'Softmax Probability (%)',
        series: [
          {
            id: 'ce-loss',
            label: 'Cross-Entropy -log(p₁)',
            latex: '-\\log\\hat{y}_1',
            mathExpr: '-log(exp(o1/T) / (exp(o1/T) + exp(o2/T) + exp(o3/T)))',
            color: MK.pink,
          },
        ],
        barConfig: { mode: 'softmax-simplex' },
      },
      table: {
        evalPoints: [-2, -1, 0, 1, 2, 4],
        symbols: [
          {
            symbolLatex: 'o_j',
            meaningVi: 'Điểm thô (Logit) trước khi chuẩn hoá xác suất',
            meaningEn: 'Unnormalized linear score (logit) for class j',
            shapeOrDomain: 'ℝ',
            codeEquiv: 'o = X @ W + b',
          },
          {
            symbolLatex: '\\hat{y}_j = \\frac{e^{o_j/T}}{\\sum_k e^{o_k/T}}',
            meaningVi: 'Xác suất dự đoán lớp j (luôn > 0 và tổng = 1)',
            meaningEn: 'Predicted class probability (strictly positive, sums to 1)',
            shapeOrDomain: '(0, 1)',
            codeEquiv: 'torch.softmax(o / T, dim=-1)',
          },
          {
            symbolLatex: '-\\log \\hat{y}_y',
            meaningVi: 'Cross-Entropy phạt cực nặng nếu xác suất lớp đúng gần 0',
            meaningEn: 'Cross-Entropy penalty growing to +∞ as true-class prob → 0',
            shapeOrDomain: '[0, +∞)',
            codeEquiv: 'F.cross_entropy(o, y)',
          },
        ],
      },
      diagram: {
        primaryDiagram: 'comp-graph',
        compGraph: {
          expression: '-log(exp(o1 / T) / (exp(o1 / T) + exp(o2 / T) + exp(o3 / T)))',
          primaryVar: 'o1',
          captionVi: 'Lan truyền xuôi & đạo hàm ngược ∂L/∂o₁ = (ŷ₁ - 1)/T (luôn nằm trong [-1, 0])',
          captionEn: 'Forward pass & backward gradient ∂L/∂o₁ = (ŷ₁ - 1)/T',
        },
        mermaid: {
          code: `flowchart LR
  Logits["Logits (o1, o2, o3)"] --> Exp["exp(o_j / T)"]
  Exp --> Norm["Chia tổng Z = sum(exp)"]
  Norm --> Probs["Xác suất (p1, p2, p3)"]
  Probs --> CE["Loss = -log(p_true)"]`,
          captionVi: 'Quy trình biến đổi từ Logits → Softmax → Cross-Entropy Loss',
          captionEn: 'Logits → Softmax Normalization → Cross-Entropy Pipeline',
        },
      },
    };
  }

  // 5. Vector Geometry: Dot Product, Cosine Angle, Lp Norms, Eigenvectors (Chapter 1.3.3 - 1.3.5)
  if (
    (!/\b(attention|transformer)\b/.test(titleText) &&
      /\b(norms?|euclidean length|frobenius|dot products?|angles?|cosine|eigenvectors?|eigenvalues?)\b/.test(
        titleText,
      )) ||
    (/\\\|[^|]+\\\|_/.test(formulaTex) && !/\\sum|\\frac\{1\}\{n\}|\\lambda/.test(formulaTex)) ||
    /\\cos\s*\\theta/.test(formulaTex)
  ) {
    const vecMode = /\b(eigenvectors?|eigenvalues?)\b/.test(titleText)
      ? 'eigenvector'
      : /\b(norms?|frobenius)\b/.test(titleText) || /\\\|[^|]+\\\|_/.test(formulaTex)
        ? 'lp-norm'
        : 'dot-angle';

    return {
      archetype: 'vector-geometry-norm',
      availableTabs: ['plot', 'table'],
      primaryTab: 'plot',
      titleVi:
        vecMode === 'lp-norm'
          ? 'Hình học Chuẩn ℓ₁, ℓ₂ & ℓₚ (Quả cầu Đơn vị 2D)'
          : vecMode === 'eigenvector'
            ? 'Vector riêng & Trị riêng (A·v = λ·v)'
            : 'Hình học Tích vô hướng & Góc Cosine (xᵀy)',
      titleEn:
        vecMode === 'lp-norm'
          ? 'ℓ₁, ℓ₂ & ℓₚ Norm Geometry (2D Unit Ball)'
          : vecMode === 'eigenvector'
            ? 'Eigenvectors & Eigenvalues (A·v = λ·v)'
            : 'Dot Product & Cosine Angle Geometry',
      summaryVi:
        vecMode === 'lp-norm'
          ? 'Quả cầu đơn vị ||x||ₚ = 1 biến dạng trực tiếp từ hình thoi (ℓ₁ gây thưa hoá trọng số) sang hình tròn (ℓ₂ chuẩn Euclid) và hình vuông (ℓ∞).'
          : vecMode === 'eigenvector'
            ? 'Khi nhân ma trận A vào vector v bất kỳ, v thường bị xoay hướng; riêng vector riêng chỉ bị kéo giãn đúng theo phương cũ với hệ số λ.'
            : 'Tích vô hướng xᵀy đo độ dài hình chiếu của x lên y: dương khi cùng chiều (<90°), bằng 0 khi vuông góc (90°), âm khi ngược chiều (>90°).',
      summaryEn:
        vecMode === 'lp-norm'
          ? 'Watch the unit ball ||x||ₚ = 1 morph from diamond (ℓ₁ sparsity) to circle (ℓ₂ Euclidean) to square (ℓ∞ max-norm).'
          : vecMode === 'eigenvector'
            ? 'Multiplying by matrix A rotates most vectors, whereas eigenvectors stay strictly aligned with their original direction scaled by λ.'
            : 'Dot product xᵀy measures directional alignment and orthogonal projection: positive (<90°), zero (orthogonal 90°), negative (>90°).',
      clarity: {
        intuitionVi:
          vecMode === 'lp-norm'
            ? 'Góc nhọn của hình thoi ℓ₁ nằm trên các trục toạ độ — đó là lý do Regularization L1 (Lasso) đẩy nhiều trọng số về đúng 0.'
            : vecMode === 'eigenvector'
              ? 'Phân rã trị riêng giúp tìm các trục biến thiên chính của dữ liệu (PCA) và phân tích độ ổn định gradient qua nhiều tầng.'
              : 'Cosine Similarity chỉ quan tâm góc θ mà bỏ qua độ dài vector — chuẩn vàng để đo độ giống nhau giữa các embedding văn bản.',
        intuitionEn:
          vecMode === 'lp-norm'
            ? 'Sharp corners of the ℓ₁ diamond lie on the coordinate axes, explaining why L1 regularization drives weights to exact zero.'
            : vecMode === 'eigenvector'
              ? 'Eigen-decomposition reveals principal axes of variance (PCA) and governs gradient explosion/vanishing across deep layers.'
              : 'Cosine similarity isolates angle θ regardless of vector length — standard for comparing neural embeddings.',
        interactiveTipVi:
          vecMode === 'lp-norm'
            ? 'Kéo thanh trượt bậc chuẩn p từ 1.0 → 2.0 → 8.0 để xem biên quả cầu đơn vị đổi hình dạng.'
            : vecMode === 'eigenvector'
              ? 'Xoay góc vector v về đúng 0° hoặc 90° để thấy mũi tên A·v (hồng) chập khít cùng phương với v (xanh)!'
              : 'Kéo góc θ đi qua 90° để thấy hình chiếu và tích vô hướng đổi dấu từ dương sang 0 rồi sang âm.',
        interactiveTipEn:
          vecMode === 'lp-norm'
            ? 'Slide norm order p from 1.0 → 2.0 → 8.0 to morph the unit ball boundary.'
            : vecMode === 'eigenvector'
              ? 'Rotate vector v to 0° or 90° to watch A·v (pink) align perfectly with v (green)!'
              : 'Sweep angle θ across 90° to watch the projection and dot product cross zero.',
      },
      sourceBadge: 'd2l-preset',
      parameters:
        vecMode === 'lp-norm'
          ? [
              { name: 'p', labelLatex: 'p', defaultValue: 2, min: 0.5, max: 8, step: 0.1 },
              { name: 'x1', labelLatex: 'x_1', defaultValue: 0.8, min: -1.5, max: 1.5, step: 0.05 },
              { name: 'x2', labelLatex: 'x_2', defaultValue: 0.6, min: -1.5, max: 1.5, step: 0.05 },
            ]
          : vecMode === 'eigenvector'
            ? [
                { name: 'theta', labelLatex: '\\theta^\\circ', defaultValue: 35, min: 0, max: 360, step: 5 },
                { name: 'lam1', labelLatex: '\\lambda_1', defaultValue: 2.0, min: -2.5, max: 3, step: 0.1 },
                { name: 'lam2', labelLatex: '\\lambda_2', defaultValue: 0.7, min: -2.5, max: 3, step: 0.1 },
              ]
            : [
                { name: 'theta', labelLatex: '\\theta^\\circ', defaultValue: 45, min: 0, max: 180, step: 5 },
                { name: 'lenX', labelLatex: '\\|\\mathbf{x}\\|', defaultValue: 1.2, min: 0.3, max: 2.0, step: 0.1 },
                { name: 'lenY', labelLatex: '\\|\\mathbf{y}\\|', defaultValue: 1.0, min: 0.3, max: 2.0, step: 0.1 },
              ],
      plot: {
        kind: 'vector-2d',
        xVar: vecMode === 'lp-norm' ? 'p' : 'theta',
        xDomain: vecMode === 'lp-norm' ? [0.5, 8] : [0, 180],
        xLabelVi: 'Trục x₁',
        xLabelEn: 'Axis x₁',
        yLabelVi: 'Trục x₂',
        yLabelEn: 'Axis x₂',
        series: [
          {
            id: 'vec-metric',
            label:
              vecMode === 'lp-norm'
                ? '||x||_p = (|x₁|^p + |x₂|^p)^(1/p)'
                : vecMode === 'eigenvector'
                  ? 'Ratio ||Av|| / ||v||'
                  : 'xᵀy = ||x||·||y||·cos(θ)',
            latex:
              vecMode === 'lp-norm'
                ? '\\|\\mathbf{x}\\|_p = (|x_1|^p + |x_2|^p)^{1/p}'
                : vecMode === 'eigenvector'
                  ? '\\mathbf{A}\\mathbf{v} = \\lambda\\mathbf{v}'
                  : '\\mathbf{x}^\\top\\mathbf{y} = \\|\\mathbf{x}\\|\\|\\mathbf{y}\\|\\cos\\theta',
            mathExpr:
              vecMode === 'lp-norm'
                ? '(abs(x1)^p + abs(x2)^p)^(1/p)'
                : vecMode === 'eigenvector'
                  ? 'sqrt((lam1 * cos(theta * pi / 180))^2 + (lam2 * sin(theta * pi / 180))^2)'
                  : 'lenX * lenY * cos(theta * pi / 180)',
            color: MK.green,
          },
        ],
        vector2dConfig: { mode: vecMode },
      },
      table: {
        evalPoints: vecMode === 'lp-norm' ? [1, 1.5, 2, 3, 5, 8] : [0, 30, 45, 60, 90, 120, 180],
        symbols: [
          {
            symbolLatex: '\\|\\mathbf{x}\\|_1',
            meaningVi: 'Chuẩn Manhattan (tổng trị tuyệt đối — khuyến khích trọng số thưa)',
            meaningEn: 'L1 Manhattan norm (sum of absolute entries — encourages sparsity)',
            shapeOrDomain: '[0, +∞)',
            codeEquiv: 'torch.abs(x).sum()',
          },
          {
            symbolLatex: '\\|\\mathbf{x}\\|_2',
            meaningVi: 'Chuẩn Euclid (khoảng cách hình học quen thuộc, dùng trong Weight Decay)',
            meaningEn: 'L2 Euclidean norm (standard distance & Weight Decay penalty)',
            shapeOrDomain: '[0, +∞)',
            codeEquiv: 'torch.norm(x)',
          },
          {
            symbolLatex: '\\cos\\theta',
            meaningVi: 'Độ tương đồng Cosine trong khoảng [-1, 1]',
            meaningEn: 'Cosine similarity bounded in [-1, 1]',
            shapeOrDomain: '[-1, 1]',
            codeEquiv: 'F.cosine_similarity(x, y, dim=0)',
          },
        ],
      },
      diagram: { primaryDiagram: 'mermaid' },
    };
  }

  // 6. Derivative as Limit & First-Order Linear Approximation (Chapter 1.4.1.1 & 1.4.1.3)
  if (
    /\b(derivative as a limit|first-order linear approximation)\b/.test(titleText) ||
    /\\lim_\{h\s*\\(to|rightarrow)\s*0\}/.test(formulaTex) ||
    /f\(x\s*\+\s*h\)\s*\\approx/.test(formulaTex)
  ) {
    return {
      archetype: 'limit-secant',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Đạo hàm qua Giới hạn Cát tuyến & Xấp xỉ Tuyến tính',
      titleEn: 'Secant-to-Tangent Limit & First-Order Linear Approximation',
      summaryVi:
        'Khi bước nhảy h thu nhỏ về 0, đường cát tuyến nối (w₀, L(w₀)) và (w₀+h, L(w₀+h)) chập khít vào tiếp tuyến, còn sai số xấp xỉ bậc hai 3h² biến mất nhanh hơn h.',
      summaryEn:
        'As step h → 0, the secant line through (w₀, L(w₀)) and (w₀+h, L(w₀+h)) converges onto the tangent while quadratic error 3h² vanishes rapidly.',
      clarity: {
        intuitionVi:
          'Đạo hàm f\'(w₀) chính là độ dốc của đường thẳng xấp xỉ tốt nhất cho hàm cong L(w) quanh điểm w₀ với sai số tỷ lệ với h².',
        intuitionEn:
          'The derivative f\'(w₀) is the exact slope of the best linear approximation around w₀ with O(h²) curvature error.',
        substitutionExpr: '3 * w^2 - 4 * w + 2',
        substitutionLabel: 'L(w)',
        interactiveTipVi:
          'Kéo thanh trượt bước nhảy h từ 1.0 về 0.05 để quan sát đường cát tuyến màu cam xoay sát vào tiếp tuyến màu xanh Cyan!',
        interactiveTipEn:
          'Drag step size h from 1.0 down to 0.05 to watch the orange secant converge onto the cyan tangent!',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'w_0', labelLatex: 'w_0', defaultValue: 1.0, min: -1.5, max: 2.5, step: 0.05 },
        { name: 'h', labelLatex: 'h', defaultValue: 0.8, min: 0.02, max: 1.5, step: 0.02 },
      ],
      plot: {
        kind: 'secant-limit',
        xVar: 'w',
        xDomain: [-1.5, 3.0],
        xLabelVi: 'Tham số mô hình w',
        xLabelEn: 'Model parameter w',
        yLabelVi: 'Hàm mất mát L(w)',
        yLabelEn: 'Loss value L(w)',
        probeVar: 'w_0',
        series: [
          {
            id: 'base-loss',
            label: 'L(w) = 3w² - 4w + 2',
            latex: 'L(w) = 3w^2 - 4w + 2',
            mathExpr: '3 * w^2 - 4 * w + 2',
            color: MK.green,
          },
        ],
        secantConfig: {
          baseExpr: '3 * w^2 - 4 * w + 2',
          varName: 'w',
          x0Param: 'w_0',
          hParam: 'h',
        },
      },
      table: {
        evalPoints: [-1, 0, 0.5, 0.6667, 1, 1.5, 2],
        symbols: [
          {
            symbolLatex: 'h',
            meaningVi: 'Độ lớn bước nhiễu nhỏ quanh điểm w₀',
            meaningEn: 'Perturbation step size around w₀',
            shapeOrDomain: '(0, 1.5]',
            codeEquiv: 'h = 1e-4',
          },
          {
            symbolLatex: '\\frac{L(w_0+h)-L(w_0)}{h}',
            meaningVi: 'Độ dốc cát tuyến (Sai phân hữu hạn tiến)',
            meaningEn: 'Secant slope (forward finite difference)',
            shapeOrDomain: 'ℝ',
            codeEquiv: '(loss(w + h) - loss(w)) / h',
          },
          {
            symbolLatex: 'L\'(w_0) = 6w_0 - 4',
            meaningVi: 'Đạo hàm giải tích chính xác (giới hạn khi h → 0)',
            meaningEn: 'Exact analytical derivative (limit as h → 0)',
            shapeOrDomain: 'ℝ',
            codeEquiv: '6 * w - 4',
          },
        ],
      },
      diagram: {
        primaryDiagram: 'comp-graph',
        compGraph: {
          expression: '3 * w^2 - 4 * w + 2',
          primaryVar: 'w',
          captionVi: 'Đồ thị tính toán xác nhận đạo hàm L\'(w₀) bằng Chain Rule',
          captionEn: 'Computation Graph confirming exact L\'(w₀) via Chain Rule',
        },
      },
    };
  }

  // 7. Numerical Precision Limits of Finite Differences (1.4.2.2)
  if (/\b(numerical precision|finite differences)\b/.test(titleText)) {
    return {
      archetype: 'scalar-function',
      availableTabs: ['plot', 'table'],
      primaryTab: 'plot',
      titleVi: 'Đánh đổi Sai số Cắt cụt vs Làm tròn Dấu phẩy động',
      titleEn: 'Truncation vs Floating-Point Roundoff Error Trade-off',
      summaryVi:
        'Biểu đồ chữ V kinh điển của sai phân hữu hạn: h lớn gây sai số cắt cụt O(h), h quá nhỏ (<10⁻⁸) gây bùng nổ sai số làm tròn O(ε/h).',
      summaryEn:
        'Classic V-curve of finite differences: large h suffers O(h) truncation error, while tiny h (<10⁻⁸) explodes due to O(ε/h) roundoff.',
      clarity: {
        intuitionVi:
          'Sai phân số học không thể đạt chính xác tuyệt đối khi h → 0 trên máy tính float64; đó là lý do Deep Learning phải dùng Automatic Differentiation (Autograd).',
        intuitionEn:
          'Finite differences hit a floating-point precision wall on computers, motivating exact Automatic Differentiation (Autograd).',
        interactiveTipVi:
          'Di chuột dọc trục log₁₀(h) để tìm đáy chữ V tối ưu quanh h ≈ 10⁻⁸ (float64) hoặc h ≈ 10⁻⁴ (float32).',
        interactiveTipEn:
          'Hover along log₁₀(h) to locate the sweet-spot minimum around h ≈ 10⁻⁸ (float64).',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'epsExp', labelLatex: '\\log_{10}\\varepsilon', defaultValue: -16, min: -16, max: -7, step: 1 },
      ],
      plot: {
        kind: '2d',
        xVar: 'logh',
        xDomain: [-15, -1],
        xLabelVi: 'log₁₀(h) — Cỡ bước sai phân',
        xLabelEn: 'log₁₀(h) — Step size exponent',
        yLabelVi: 'log₁₀(Sai số tổng)',
        yLabelEn: 'log₁₀(Total Error)',
        series: [
          {
            id: 'total-err',
            label: 'Total Error log₁₀(3·10^logh + 10^(eps - logh))',
            latex: '\\log_{10}\\left(3h + \\frac{\\varepsilon}{h}\\right)',
            mathExpr: 'log10(3 * 10^logh + 10^(epsExp - logh))',
            color: MK.pink,
          },
          {
            id: 'trunc-err',
            label: 'Truncation O(h)',
            latex: '\\log_{10}(3h)',
            mathExpr: 'log10(3 * 10^logh)',
            color: MK.cyan,
            dashed: true,
          },
        ],
      },
      table: {
        evalPoints: [-14, -12, -10, -8, -6, -4, -2],
        symbols: [
          {
            symbolLatex: 'O(h)',
            meaningVi: 'Sai số cắt cụt Taylor (giảm khi h nhỏ)',
            meaningEn: 'Taylor truncation error (decreases with smaller h)',
            shapeOrDomain: 'Tăng tuyến tính theo h',
            codeEquiv: '3 * h',
          },
          {
            symbolLatex: 'O(\\varepsilon / h)',
            meaningVi: 'Sai số triệt tiêu dấu phẩy động (bùng nổ khi h quá nhỏ)',
            meaningEn: 'Catastrophic cancellation error (explodes as h → 0)',
            shapeOrDomain: 'ε ≈ 2.2e-16 (float64)',
            codeEquiv: 'eps / h',
          },
        ],
      },
      diagram: { primaryDiagram: 'mermaid' },
    };
  }

  // 8. Gradient Descent, Learning Rate & Linear Regression Squared Loss (1.4.2.3, 2.1.1.3, 2.1.2.3-4)
  if (
    (!/\b(schedul|cosine annealing|warmup)/.test(titleText) &&
      /\b(steepest descent|gradient descent|minibatch|learning rate|squared loss|linear regression|normal equations|minimizing the loss)\b/.test(
        titleText,
      )) ||
    /\\sum_\{i=1\}\^n\s*\\frac\{1\}\{2\}/.test(formulaTex)
  ) {
    return {
      archetype: 'optimization-sgd',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Quỹ đạo Gradient Descent & Tác động Tốc độ học η',
      titleEn: 'Gradient Descent Trajectory & Learning Rate η Dynamics',
      summaryVi:
        'Mô phỏng trực tiếp từng bước cập nhật w ← w − η·L\'(w) trên parabol hàm mất mát L(w) = 3w² − 4w + 2 để thấy ranh giới hội tụ, dao động và phân kỳ.',
      summaryEn:
        'Simulates step-by-step updates w ← w − η·L\'(w) on quadratic loss L(w) = 3w² − 4w + 2 showing convergence, oscillation, and divergence.',
      clarity: {
        intuitionVi:
          'Với L(w) = 3w² − 4w + 2 có độ cong L\'\'=6, bước học ổn định phải thoả η < 2/6 ≈ 0.333: nhỏ quá thì chậm, vượt 0.333 sẽ văng ra vô cực!',
        intuitionEn:
          'With curvature L\'\' = 6, stability requires η < 2/6 ≈ 0.333: too small crawls, exceeding 0.333 diverges explosively!',
        substitutionExpr: '3 * w^2 - 4 * w + 2',
        substitutionLabel: 'L(w)',
        interactiveTipVi:
          'Thử kéo η = 0.08 (hội tụ êm) → η = 0.28 (dao động qua đáy) → η = 0.36 (phân kỳ văng khỏi đáy)!',
        interactiveTipEn:
          'Try η = 0.08 (smooth) → η = 0.28 (oscillating) → η = 0.36 (diverging)!',
        concreteSampleNoteVi: 'Mô phỏng cụ thể với n = 3 mẫu huấn luyện D2L cho L(w) = 3w² − 4w + 2 (đáy w* = 2/3)',
        concreteSampleNoteEn: 'Concrete n = 3 D2L training sample giving L(w) = 3w² − 4w + 2 (minimum w* = 2/3)',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'w_start', labelLatex: 'w^{(0)}', defaultValue: 2.2, min: -1.5, max: 2.8, step: 0.1 },
        { name: 'eta', labelLatex: '\\eta', defaultValue: 0.12, min: 0.02, max: 0.4, step: 0.01 },
      ],
      plot: {
        kind: 'sgd-trajectory',
        xVar: 'w',
        xDomain: [-1.6, 3.0],
        xLabelVi: 'Trọng số w',
        xLabelEn: 'Weight w',
        yLabelVi: 'Hàm mất mát L(w)',
        yLabelEn: 'Squared Loss L(w)',
        series: [
          {
            id: 'sgd-loss',
            label: 'L(w) = 3w² - 4w + 2',
            latex: 'L(w) = 3w^2 - 4w + 2',
            mathExpr: '3 * w^2 - 4 * w + 2',
            color: MK.green,
          },
        ],
        sgdConfig: {
          lossExpr: '3 * w^2 - 4 * w + 2',
          varName: 'w',
          startParam: 'w_start',
          lrParam: 'eta',
          steps: 8,
        },
      },
      table: {
        evalPoints: [-1, 0, 0.5, 0.6667, 1, 1.5, 2.2],
        symbols: [
          {
            symbolLatex: '\\eta',
            meaningVi: 'Tốc độ học (Learning Rate — quyết định độ dài mỗi bước nhảy)',
            meaningEn: 'Learning rate controlling step magnitude',
            shapeOrDomain: '(0, 0.333) ổn định',
            codeEquiv: 'lr = 0.12',
          },
          {
            symbolLatex: 'w^{(t+1)} = w^{(t)} - \\eta L\'(w^{(t)})',
            meaningVi: 'Quy tắc đi ngược chiều Gradient để giảm hàm mất mát',
            meaningEn: 'Steepest descent parameter update rule',
            shapeOrDomain: 'Hội tụ về w* = 2/3',
            codeEquiv: 'w -= lr * w.grad',
          },
        ],
      },
      diagram: {
        primaryDiagram: 'comp-graph',
        compGraph: {
          expression: '3 * w^2 - 4 * w + 2',
          primaryVar: 'w',
          captionVi: 'Lan truyền Forward & Backward tính độ dốc L\'(w) cho mỗi bước cập nhật SGD',
          captionEn: 'Forward & Backward pass computing L\'(w) at each SGD step',
        },
      },
    };
  }

  // 9. Autograd & Chain Rule (Chapter 1.5, 1.4.3)
  if (
    /\b(autograd|automatic differentiation|forward pass|backward pass|detaching|gradient tracking|control flow|chain rule|forward and reverse mode)\b/.test(
      titleText,
    )
  ) {
    return {
      archetype: 'autograd-graph',
      availableTabs: ['diagram', 'table'],
      primaryTab: 'diagram',
      titleVi: `Đồ thị Tính toán Autograd — ${bundle.sectionTitle}`,
      titleEn: `Autograd Computation Graph — ${bundle.sectionTitle}`,
      summaryVi:
        'Tự động ghi lại chuỗi phép toán ở lượt tính xuôi (Forward) rồi nhân ngược từng đạo hàm cục bộ theo Quy tắc Dây chuyền ở lượt đi ngược (Backward).',
      summaryEn:
        'Records operations during the Forward pass and propagates local partial derivatives backward via the Chain Rule.',
      clarity: {
        intuitionVi:
          'Gọi y.detach() biến một nút trung gian thành hằng số đối với đồ thị đạo hàm, cắt đứt luồng gradient ngược đi qua nhánh đó về 0.',
        intuitionEn:
          'Calling y.detach() treats an intermediate tensor as a constant, severing backward gradient flow through that branch to 0.',
        interactiveTipVi:
          'Chuyển giữa "Bước 1: Forward" / "Bước 2: Backward", click vào từng nút để xem phép nhân Chain Rule, hoặc bật công tắc detach()!',
        interactiveTipEn:
          'Toggle Forward vs Backward passes, click any node to inspect Chain Rule products, or flip the detach() switch!',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'x_0', labelLatex: 'x', defaultValue: 2.0, min: -4, max: 4, step: 0.2 },
      ],
      table: {
        evalPoints: [-2, -1, 0, 1, 2, 3],
        symbols: [
          {
            symbolLatex: 'v_i',
            meaningVi: 'Giá trị trung gian lưu tạm trong lượt Forward Pass (màu Cyan)',
            meaningEn: 'Intermediate primal value cached during Forward Pass (Cyan)',
            shapeOrDomain: 'ℝ / Tensor',
            codeEquiv: 'y = x * x',
          },
          {
            symbolLatex: '\\frac{\\partial L}{\\partial v_i}',
            meaningVi: 'Đạo hàm ngược tích luỹ trong lượt Backward Pass (màu Pink)',
            meaningEn: 'Accumulated reverse-mode gradient (Pink)',
            shapeOrDomain: 'Cùng shape với v_i',
            codeEquiv: 'z.backward(); x.grad',
          },
          {
            symbolLatex: '\\text{detach}()',
            meaningVi: 'Cắt liên kết khỏi đồ thị tính toán (không truyền gradient qua nhánh này)',
            meaningEn: 'Severs branch from computation graph (blocks gradient flow)',
            shapeOrDomain: 'requires_grad = False',
            codeEquiv: 'u = y.detach()',
          },
        ],
      },
      diagram: {
        primaryDiagram: 'comp-graph',
        compGraph: {
          expression: 'x * x * 2 + 3 * x',
          primaryVar: 'x',
          allowDetachDemo: true,
          captionVi:
            'Click bất kỳ nút nào để xem công thức nhân Chain Rule chi tiết, hoặc bật mô phỏng detach() để quan sát luồng gradient bị cắt.',
          captionEn:
            'Click any node for the explicit Chain Rule multiplication breakdown, or toggle detach() to cut gradient flow.',
        },
        mermaid: {
          code: `flowchart LR
  X["Input x (requires_grad=True)"] --> U["u = x^2"]
  U --> Z["z = 2*u + 3*x"]
  Z -- "z.backward()" --> Grad["x.grad = 4*x + 3"]`,
          captionVi: 'Hai pha tách biệt của Reverse-Mode Automatic Differentiation',
          captionEn: 'Two-phase Reverse-Mode Automatic Differentiation',
        },
      },
    };
  }

  // 10. Pandas Data Cleaning, Missing Values & One-Hot Encoding (1.2)
  if (
    (/\b(pandas|csv files|missing values|categorical features|cleaning and encoding|loading and inspecting|separating inputs)\b/.test(
      titleText,
    ) ||
      op?.kind === 'dataframe') &&
    !titleText.includes('standardization')
  ) {
    return {
      archetype: 'tensor-structural',
      availableTabs: ['diagram', 'table'],
      primaryTab: 'diagram',
      titleVi: `Tiền xử lý Bảng dữ liệu Pandas — ${bundle.sectionTitle}`,
      titleEn: `Pandas Data Preprocessing — ${bundle.sectionTitle}`,
      summaryVi:
        'Minh hoạ trực tiếp cách điền giá trị khuyết (NaN → Trung bình cột) và mã hoá cột phân loại chữ (One-Hot Encoding) thành ma trận số sẵn sàng đưa vào Tensor.',
      summaryEn:
        'Visualizes missing-value imputation (NaN → column mean) and categorical One-Hot Encoding into numeric tensors.',
      clarity: {
        intuitionVi:
          'Mạng nơ-ron chỉ nhân được ma trận số thực (không đọc được chuỗi chữ hay NaN); tiền xử lý biến bảng thô thành Tensor sạch hoàn toàn.',
        intuitionEn:
          'Neural networks only multiply dense numeric tensors; imputation and one-hot encoding eliminate NaNs and string categories cleanly.',
        interactiveTipVi:
          'Quan sát từng ô NaN màu cam được thay bằng giá trị trung bình cột và cột văn bản Alley tách thành các cột nhị phân 0/1.',
        interactiveTipEn:
          'Observe orange NaN cells imputed with column means and string categories expanded into binary 0/1 columns.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [],
      table: {
        evalPoints: [],
        symbols: [
          {
            symbolLatex: '\\text{NaN} \\to \\bar{x}_j',
            meaningVi: 'Điền ô trống bằng giá trị trung bình của các ô hợp lệ cùng cột',
            meaningEn: 'Replace missing numeric cells with column mean',
            shapeOrDomain: 'Numeric columns',
            codeEquiv: 'inputs = inputs.fillna(inputs.mean(numeric_only=True))',
          },
          {
            symbolLatex: '\\text{One-Hot}',
            meaningVi: 'Tách cột chữ có k nhãn thành k cột nhị phân {0, 1}',
            meaningEn: 'Expand k-category string column into k binary indicator columns',
            shapeOrDomain: '{0, 1}^k',
            codeEquiv: 'pd.get_dummies(inputs, dummy_na=True)',
          },
        ],
      },
      diagram: {
        primaryDiagram: 'tensor',
        tensor: {
          operation: 'dataframe',
          shapeA: [4, 3],
          captionVi: 'Biến đổi trực tiếp Bảng thô (chứa NaN & Nhãn chữ) → Ma trận Tensor số thực',
          captionEn: 'Raw DataFrame (NaNs + Strings) → Clean Numeric Tensor Matrix',
        },
        mermaid: {
          code: `flowchart LR
  CSV["CSV File"] --> DF["Pandas DataFrame (NaN + Text)"]
  DF --> Fill["fillna(mean) — Điền NaN"]
  Fill --> OHE["get_dummies() — One-Hot 0/1"]
  OHE --> Ten["torch.tensor(X.to_numpy(dtype=float))"]`,
          captionVi: 'Pipeline chuẩn 4 bước từ file CSV sang PyTorch Tensor trên d2l.ai',
          captionEn: 'Standard 4-stage CSV → PyTorch Tensor pipeline in d2l.ai',
        },
      },
    };
  }

  // 11. Standardization (1.2.3.1: (x - mu) / sigma)
  if (titleText.includes('standardization')) {
    return {
      archetype: 'scalar-function',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Chuẩn hoá Z-Score: z = (x − μ) / σ',
      titleEn: 'Feature Standardization (Z-Score): z = (x − μ) / σ',
      summaryVi:
        'Dịch tâm dữ liệu về trung bình 0 và chia tỷ lệ về độ lệch chuẩn 1 giúp các đặc trưng khác đơn vị (ví dụ diện tích m² vs số phòng) cùng thang đo.',
      summaryEn:
        'Centers features to zero mean and unit variance so differently scaled columns share a balanced optimization landscape.',
      clarity: {
        intuitionVi:
          'Dịch ngang theo μ đưa tâm về 0; chia σ làm thay đổi độ dốc đường tuyến tính để mọi đặc trưng có biên độ tương đương nhau.',
        intuitionEn:
          'Subtracting μ shifts center to 0; dividing by σ rescales slope so all features contribute equally to gradients.',
        substitutionExpr: '(x - mu) / sigma',
        substitutionLabel: 'z(x)',
        interactiveTipVi:
          'Kéo μ và σ để thấy đường chuẩn hoá z(x) dịch gốc và đổi độ dốc so với đường gốc y = x.',
        interactiveTipEn:
          'Slide μ and σ to see the standardized mapping z(x) shift and rescale compared to raw y = x.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'mu', labelLatex: '\\mu', defaultValue: 1.0, min: -4, max: 4, step: 0.2 },
        { name: 'sigma', labelLatex: '\\sigma', defaultValue: 1.5, min: 0.3, max: 4, step: 0.1 },
        { name: 'x_0', labelLatex: 'x_0', defaultValue: 2.5, min: -4, max: 6, step: 0.1 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [-4, 6],
        xLabelVi: 'Giá trị đặc trưng gốc x',
        xLabelEn: 'Raw feature value x',
        yLabelVi: 'Giá trị chuẩn hoá z',
        yLabelEn: 'Standardized z-score',
        probeVar: 'x_0',
        series: [
          {
            id: 'zscore',
            label: 'z(x) = (x - μ) / σ',
            latex: 'z(x) = \\frac{x - \\mu}{\\sigma}',
            mathExpr: '(x - mu) / sigma',
            color: MK.green,
          },
          {
            id: 'raw-x',
            label: 'Raw y = x',
            latex: 'y = x',
            mathExpr: 'x',
            color: MK.cyan,
            dashed: true,
          },
        ],
      },
      table: {
        evalPoints: [-2, 0, 1, 2.5, 4, 5.5],
        symbols: [
          {
            symbolLatex: '\\mu',
            meaningVi: 'Trung bình mẫu của cột đặc trưng',
            meaningEn: 'Sample mean of feature column',
            shapeOrDomain: 'ℝ',
            codeEquiv: 'X.mean(axis=0)',
          },
          {
            symbolLatex: '\\sigma',
            meaningVi: 'Độ lệch chuẩn của cột đặc trưng',
            meaningEn: 'Sample standard deviation of feature column',
            shapeOrDomain: '(0, +∞)',
            codeEquiv: 'X.std(axis=0)',
          },
        ],
      },
      diagram: {
        primaryDiagram: 'comp-graph',
        compGraph: {
          expression: '(x - mu) / sigma',
          primaryVar: 'x',
          captionVi: 'Đồ thị tính toán Z-score với độ dốc không đổi ∂z/∂x = 1/σ',
          captionEn: 'Z-score Computation Graph with constant slope ∂z/∂x = 1/σ',
        },
      },
    };
  }

  // 12. Structural Tensor & Matrix Operations (ZERO FAKE PLOT! Only Diagram + Table!)
  if (
    op ||
    !/\b(lstm|long short-?term|gru|attention|transformer|dropout|convolutions?|conv2d|resnet|residual|batch norm|layer norm|rnn|bptt|pooling|weight decay|positional encoding|learning rate|momentum|adam|entropy|huber)\b/.test(
      titleText,
    ) &&
    /\b(broadcast|reshap|slic|indexing|writing elements|concatenation|reductions?|keepdims|reduced axis|memory|in-place|allocation|conversion|transpose|matrix-?vector|matrix-?matrix|hadamard|elementwise|tensor creation|shape|initial values|scalars|vectors|matrices|higher-order tensors)\b/.test(
      titleText,
    )
  ) {
    let kind: TensorOpKind = op?.kind ?? 'create';
    if (titleText.includes('broadcast')) kind = 'broadcast';
    else if (titleText.includes('concat')) kind = 'concat';
    else if (/\b(reduction|reduced axis|keepdims)\b/.test(titleText)) kind = 'reduce';
    else if (/\b(in-place|allocation|memory)\b/.test(titleText)) kind = 'inplace';
    else if (/\b(transpose)\b/.test(titleText)) kind = 'transpose';
    else if (/\b(matrix-?matrix|matrix-?vector|products)\b/.test(titleText)) kind = 'matmul';
    else if (/\b(slic|indexing|writing)\b/.test(titleText)) kind = 'slice';
    else if (/\b(reshap)\b/.test(titleText)) kind = 'reshape';

    const shapeA =
      op?.shapeA ??
      (kind === 'broadcast'
        ? [3, 1]
        : kind === 'reshape'
          ? [12]
          : kind === 'matmul'
            ? [2, 3]
            : kind === 'concat'
              ? [2, 3]
              : [3, 4]);
    const shapeB =
      op?.shapeB ??
      (kind === 'broadcast'
        ? [1, 2]
        : kind === 'matmul'
          ? [3, 2]
          : kind === 'concat' || kind === 'inplace'
            ? [2, 3]
            : undefined);
    const targetShape =
      op?.targetShape ?? (kind === 'reshape' ? [3, 4] : kind === 'transpose' ? [shapeA[1] ?? 3, shapeA[0]] : undefined);

    const intuitionMap: Record<TensorOpKind, { vi: string; en: string; tipVi: string; tipEn: string }> = {
      broadcast: {
        vi: 'Broadcasting căn phải 2 shape: trục nào bằng 1 được nhân bản ảo (nét đứt) để khớp kích thước mà không tốn thêm RAM copy.',
        en: 'Broadcasting right-aligns shapes and virtually expands singleton axes (dashed cells) without copying backing memory.',
        tipVi: 'Di chuột vào bất kỳ ô kết quả Out nào để thấy đường nối chỉ rõ ô nguồn từ A và B.',
        tipEn: 'Hover any Output cell to trace curved provenance arrows back to source cells in A and B.',
      },
      reshape: {
        vi: 'Reshape giữ nguyên hoàn toàn mảng phẳng 0..11 trong RAM, chỉ thay đổi bước nhảy stride để đọc thành lưới nhiều chiều mới.',
        en: 'Reshape preserves the exact flat buffer 0..11 in memory, merely changing axial strides to form the new grid.',
        tipVi: 'Thử đổi Target từ "3, 4" sang "2, 6" hoặc "4, 3" và quan sát chỉ số bộ nhớ #0..#11 không đổi thứ tự.',
        tipEn: 'Change Target from "3, 4" to "2, 6" or "4, 3" and watch memory offsets #0..#11 stay contiguous.',
      },
      slice: {
        vi: 'Slicing X[r1:r2, c1:c2] chọn cửa sổ con ngay trên bộ nhớ gốc; gán giá trị vào lát cắt sẽ sửa trực tiếp tensor ban đầu.',
        en: 'Slicing X[r1:r2, c1:c2] creates a live sub-window view; writing to it mutates the original tensor.',
        tipVi: 'Thử đổi lát cắt Slice (ví dụ "0:2, 1:4" hoặc "-1, :") để xem vùng ô sáng thay đổi tức thì.',
        tipEn: 'Edit the Slice spec (e.g. "0:2, 1:4" or "-1, :") to highlight different sub-blocks live.',
      },
      concat: {
        vi: 'Concatenation nối 2 tensor dọc theo trục chọn: axis=0 xếp chồng theo hàng (tăng số hàng), axis=1 ghép nối ngang theo cột.',
        en: 'Concatenation joins tensors along an axis: axis=0 stacks rows vertically; axis=1 appends columns horizontally.',
        tipVi: 'Chuyển đổi giữa axis=0 (dọc) và axis=1 (ngang) để thấy hình dạng đầu ra đổi từ (4×3) sang (2×6).',
        tipEn: 'Toggle axis=0 vs axis=1 to compare vertical stacking (4×3) vs horizontal joining (2×6).',
      },
      reduce: {
        vi: 'Reduction gộp toàn bộ giá trị dọc 1 trục thành tổng/trung bình; bật keepdims=True giữ trục bằng 1 để chia chuẩn hoá bằng Broadcasting.',
        en: 'Reduction collapses an axis via sum/mean; keepdims=True retains a length-1 axis so you can divide back via Broadcasting.',
        tipVi: 'Thử bật/tắt keepdims và đổi axis=0 / axis=1 để thấy rõ sự khác biệt shape (3,) vs (3, 1)!',
        tipEn: 'Toggle keepdims and axis=0 / axis=1 to compare collapsed shape (3,) vs broadcast-safe (3, 1)!',
      },
      transpose: {
        vi: 'Chuyển vị Aᵀ đổi chỗ chỉ số hàng i và cột j (Aᵀ[j, i] = A[i, j]), biến ma trận (m×n) thành (n×m).',
        en: 'Transpose swaps row and column indices (Aᵀ[j, i] = A[i, j]), turning an (m×n) matrix into (n×m).',
        tipVi: 'Di chuột vào ô (j, i) ở ma trận kết quả để thấy vị trí đối xứng (i, j) tương ứng trong ma trận gốc.',
        tipEn: 'Hover any transposed cell (j, i) to highlight its symmetric source (i, j) in A.',
      },
      matmul: {
        vi: 'Mỗi ô C[i, j] là tích vô hướng giữa toàn bộ HÀNG i của A và CỘT j của B (điều kiện bắt buộc: số cột A = số hàng B).',
        en: 'Each output entry C[i, j] equals the dot product of ROW i of A and COLUMN j of B (requires inner dimensions to match).',
        tipVi: 'Di chuột vào bất kỳ ô kết quả C[i, j] nào để làm sáng nguyên Hàng i của A và Cột j của B cùng phép tính chi tiết!',
        tipEn: 'Hover any cell C[i, j] to illuminate Row i of A and Column j of B with the exact dot-product sum!',
      },
      inplace: {
        vi: 'Phép gán Y = Y + X cấp phát vùng RAM mới (id thay đổi), còn Y[:] = Y + X hoặc Y += X ghi đè tại chỗ giữ nguyên địa chỉ bộ nhớ.',
        en: 'Y = Y + X allocates a new memory buffer (id changes), while Y[:] = Y + X or Y += X overwrites in place at the same address.',
        tipVi: 'So sánh địa chỉ vùng nhớ @0x7F10 giữa phép cấp phát mới (tốn gấp đôi RAM) và cập nhật tại chỗ (In-place).',
        tipEn: 'Compare memory address @0x7F10 between new allocation (2× RAM) and in-place overwrite.',
      },
      create: {
        vi: 'Mỗi phần tử trong Tensor đa chiều được lưu tuần tự thành một dải phẳng trong bộ nhớ với cặp toạ độ (row, col) và chỉ số phẳng #offset.',
        en: 'Multidimensional tensors map coordinates (row, col) onto a contiguous flat memory buffer indexed by #offset.',
        tipVi: 'Thử đổi phép toán ở menu trên (Reshape, Broadcast, Concat, Reduce, MatMul) để trực quan hoá ngay trên lưới này.',
        tipEn: 'Switch operations above (Reshape, Broadcast, Concat, Reduce, MatMul) to explore right on this grid.',
      },
      dataframe: {
        vi: 'Tiền xử lý bảng dữ liệu Pandas thành ma trận số.',
        en: 'Preprocessing Pandas tables into numeric tensors.',
        tipVi: 'Xem các ô NaN và nhãn chữ được chuyển thành số.',
        tipEn: 'Inspect NaN imputation and one-hot columns.',
      },
    };

    const meta = intuitionMap[kind];
    return {
      archetype: 'tensor-structural',
      availableTabs: ['diagram', 'table'], // ZERO FAKE PLOT!
      primaryTab: 'diagram',
      titleVi: `Minh hoạ Cấu trúc Tensor: ${bundle.sectionTitle}`,
      titleEn: `Tensor Structure Visualizer: ${bundle.sectionTitle}`,
      summaryVi: meta.vi,
      summaryEn: meta.en,
      clarity: {
        intuitionVi: meta.vi,
        intuitionEn: meta.en,
        interactiveTipVi: meta.tipVi,
        interactiveTipEn: meta.tipEn,
      },
      sourceBadge: 'd2l-preset',
      parameters: [],
      table: {
        evalPoints: [],
        symbols: [
          {
            symbolLatex: '\\text{shape}',
            meaningVi: 'Bộ kích thước dọc theo từng trục (axis 0 = hàng, axis 1 = cột)',
            meaningEn: 'Dimension sizes per axis (axis 0 = rows, axis 1 = cols)',
            shapeOrDomain: shapeB ? `${shapeA.join('×')} & ${shapeB.join('×')}` : shapeA.join('×'),
            codeEquiv: 'X.shape',
          },
          {
            symbolLatex: '\\text{stride}',
            meaningVi: 'Số phần tử cần nhảy trên RAM phẳng để sang ô kế tiếp theo mỗi trục',
            meaningEn: 'Flat memory jump per step along each tensor axis',
            shapeOrDomain: 'Tuple[int, ...]',
            codeEquiv: 'X.stride()',
          },
          {
            symbolLatex: '\\text{axis / dim}',
            meaningVi: 'Trục tác động của phép gộp (sum/mean) hoặc nối (cat)',
            meaningEn: 'Target axis for reductions (sum/mean) or concatenation (cat)',
            shapeOrDomain: '0 (hàng) | 1 (cột)',
            codeEquiv: 'X.sum(axis=0, keepdims=True)',
          },
        ],
        comparisons: [
          {
            item: 'broadcast',
            formulaLatex: '(m,1) + (1,n) \\to (m,n)',
            rangeOrShape: 'Căn từ trục phải',
            keyPropertyVi: 'Mở rộng trục bằng 1 không copy RAM',
            keyPropertyEn: 'Virtually expands size-1 axes with zero copy',
            dlUsageVi: 'Cộng bias, chuẩn hoá BatchNorm/LayerNorm',
            dlUsageEn: 'Bias addition, LayerNorm & attention masks',
          },
          {
            item: 'reduce + keepdims',
            formulaLatex: '(m,n) \\xrightarrow{\\text{axis}=1} (m,1)',
            rangeOrShape: 'Giữ bậc tensor',
            keyPropertyVi: 'Tránh lỗi lệch trục khi chia ngược lại ma trận gốc',
            keyPropertyEn: 'Keeps tensor rank broadcast-compatible for normalization',
            dlUsageVi: 'Tính mẫu số Softmax: X_exp / X_exp.sum(1, keepdim=True)',
            dlUsageEn: 'Softmax denominator: X_exp / X_exp.sum(1, keepdim=True)',
          },
          {
            item: 'in-place [:]',
            formulaLatex: 'Y[:] = Y + X',
            rangeOrShape: 'Giữ nguyên id(Y)',
            keyPropertyVi: 'Không cấp phát mảng mới, giảm 50% đỉnh RAM',
            keyPropertyEn: 'Reuses memory buffer, avoiding 2× peak VRAM',
            dlUsageVi: 'Cập nhật trọng số trong optimizer.step() (dưới torch.no_grad)',
            dlUsageEn: 'Parameter updates inside optimizer.step() under no_grad',
          },
        ],
      },
      diagram: {
        primaryDiagram: 'tensor',
        tensor: {
          operation: kind,
          shapeA,
          shapeB,
          targetShape,
          operator: op?.operator ?? (kind === 'matmul' ? '@' : '+'),
          sliceSpec: op?.sliceSpec ?? '1:3, 0:2',
          axis: op?.axis ?? 0,
          keepdims: op?.keepdims ?? true,
          reduceFn: op?.reduceFn ?? 'sum',
          captionVi: meta.tipVi,
          captionEn: meta.tipEn,
        },
        mermaid: {
          code: `flowchart LR
  Mem["Bộ nhớ phẳng (RAM/VRAM)"] --> A["Tensor A (${shapeA.join('x')})"]
  ${shapeB ? `A --> Op["Phép toán: ${kind}"]\n  B["Tensor B (${shapeB.join('x')})"] --> Op\n  Op --> Out["Kết quả Output"]` : `A --> Op["Phép toán: ${kind}"]\n  Op --> Out["Kết quả Output"]`}`,
          captionVi: `Luồng xử lý Tensor cho phép toán ${kind}`,
          captionEn: `Tensor dataflow for ${kind}`,
        },
      },
    };
  }

  // 13. Activation Functions Topic Preset
  if (
    bundle.mode === 'topic' &&
    /\b(activation|relu|sigmoid|tanh|mlp|multilayer perceptron)\b/.test(titleText)
  ) {
    return {
      archetype: 'scalar-function',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'So sánh Họ Hàm Kích hoạt (ReLU • Sigmoid • Tanh)',
      titleEn: 'Activation Functions Suite (ReLU • Sigmoid • Tanh)',
      summaryVi:
        'Hàm kích hoạt phi tuyến giúp mạng nơ-ron sâu học được ranh giới phức tạp thay vì suy biến thành phép biến đổi tuyến tính đơn.',
      summaryEn:
        'Non-linear activations prevent multilayer networks from collapsing into a single affine transformation.',
      clarity: {
        intuitionVi:
          'Sigmoid và Tanh bị phẳng (đạo hàm ≈ 0) khi |x| > 4 gây triệt tiêu gradient; ReLU giữ độ dốc = 1 ở nửa dương giúp mạng sâu học rất nhanh.',
        intuitionEn:
          'Sigmoid and Tanh saturate (slope ≈ 0) for |x| > 4 causing vanishing gradients; ReLU keeps slope 1 on x > 0.',
        interactiveTipVi:
          'Kéo độ dốc β lên 3.0 để thấy Sigmoid/Tanh bão hoà gắt hơn trong khi ReLU vẫn tuyến tính không bão hoà ở nhánh dương.',
        interactiveTipEn:
          'Increase steepness β to 3.0 to compare sharp saturation in Sigmoid/Tanh vs linear growth in ReLU.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'beta', labelLatex: '\\beta', defaultValue: 1, min: 0.25, max: 4, step: 0.25 },
        { name: 'x_0', labelLatex: 'x_0', defaultValue: 0.8, min: -4, max: 4, step: 0.1 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [-4, 4],
        xLabelVi: 'Đầu vào trước kích hoạt z',
        xLabelEn: 'Pre-activation input z',
        yLabelVi: 'Đầu ra kích hoạt a(z)',
        yLabelEn: 'Activation output a(z)',
        probeVar: 'x_0',
        series: [
          { id: 'relu', label: 'ReLU(βx)', latex: '\\max(0, \\beta x)', mathExpr: 'relu(beta * x)', color: MK.green },
          { id: 'sigmoid', label: 'Sigmoid(βx)', latex: '\\sigma(\\beta x)', mathExpr: 'sigmoid(beta * x)', color: MK.cyan },
          { id: 'tanh', label: 'tanh(βx)', latex: '\\tanh(\\beta x)', mathExpr: 'tanh(beta * x)', color: MK.pink },
        ],
      },
      table: {
        evalPoints: [-3, -2, -1, -0.5, 0, 0.5, 1, 2, 3],
        symbols: [
          { symbolLatex: '\\text{ReLU}(x)', meaningVi: 'Giữ phần dương, cắt phần âm về 0', meaningEn: 'Passes positive inputs, zeros negatives', shapeOrDomain: '[0, +∞)', codeEquiv: 'torch.relu(x)' },
          { symbolLatex: '\\sigma(x)', meaningVi: 'Nén số thực về khoảng xác suất (0, 1)', meaningEn: 'Squashes reals into probability (0, 1)', shapeOrDomain: '(0, 1)', codeEquiv: 'torch.sigmoid(x)' },
          { symbolLatex: '\\tanh(x)', meaningVi: 'Đối xứng quanh 0 trong (-1, 1)', meaningEn: 'Zero-centered in (-1, 1)', shapeOrDomain: '(-1, 1)', codeEquiv: 'torch.tanh(x)' },
        ],
        comparisons: [
          { item: 'ReLU', formulaLatex: '\\max(0, x)', rangeOrShape: '[0, ∞)', keyPropertyVi: 'Đạo hàm = 1 với x > 0, chống vanishing gradient', keyPropertyEn: 'Unit slope on x > 0; avoids saturation', dlUsageVi: 'Mặc định tầng ẩn MLP/CNN', dlUsageEn: 'Default hidden activation' },
          { item: 'Sigmoid', formulaLatex: '1 / (1 + e^{-x})', rangeOrShape: '(0, 1)', keyPropertyVi: 'Đạo hàm cực đại 0.25 tại x = 0', keyPropertyEn: 'Max slope 0.25 at x = 0', dlUsageVi: 'Đầu ra nhị phân & cổng LSTM', dlUsageEn: 'Binary output & LSTM gates' },
          { item: 'Tanh', formulaLatex: '\\tanh(x)', rangeOrShape: '(-1, 1)', keyPropertyVi: 'Đối xứng tâm 0, độ dốc đỉnh = 1', keyPropertyEn: 'Zero-centered, peak slope = 1', dlUsageVi: 'Trạng thái ẩn RNN', dlUsageEn: 'Recurrent hidden states' },
        ],
      },
      diagram: {
        primaryDiagram: 'comp-graph',
        compGraph: {
          expression: '1 / (1 + exp(-beta * x))',
          primaryVar: 'x',
          captionVi: 'Đồ thị tính toán Forward & Chain Rule cho Sigmoid(βx)',
          captionEn: 'Forward & Chain Rule Computation Graph for Sigmoid(βx)',
        },
      },
    };
  }

  // 14. Gaussian / Normal Distribution (1.6 / 2.1.3)
  if (
    bundle.mode === 'topic' &&
    /\b(normal distribution|gaussian|maximum likelihood)\b/.test(titleText)
  ) {
    return {
      archetype: 'scalar-function',
      availableTabs: ['plot', 'table', 'diagram'],
      primaryTab: 'plot',
      titleVi: 'Phân phối Chuẩn (Gaussian) & Mật độ Xác suất',
      titleEn: 'Gaussian (Normal) Probability Density',
      summaryVi:
        'Điều chỉnh kỳ vọng μ (vị trí đỉnh chuông) và độ lệch chuẩn σ (độ trải rộng) để quan sát mối liên hệ giữa Gaussian và hàm mất mát bình phương MSE.',
      summaryEn:
        'Adjust mean μ (peak center) and standard deviation σ (spread) to explore Gaussian density and its link to squared loss.',
      clarity: {
        intuitionVi:
          'Tối đa hoá hợp lý (MLE) dưới nhiễu Gaussian chính là tối thiểu hoá tổng bình phương sai số (MSE) vì -log(exp(-(y-ŷ)²/2σ²)) tỷ lệ trực tiếp với (y-ŷ)².',
        intuitionEn:
          'Maximizing Gaussian likelihood is mathematically identical to minimizing squared error because -log(exp(-(y-ŷ)²/2σ²)) ∝ (y-ŷ)².',
        substitutionExpr: '(1 / sqrt(2 * pi * sigma^2)) * exp(-((x - mu)^2) / (2 * sigma^2))',
        substitutionLabel: 'p(x)',
        interactiveTipVi:
          'Kéo σ nhỏ xuống 0.4 để thấy đỉnh chuông nhọn cao (ít nhiễu), tăng σ lên 2.5 để thấy phân phối trải phẳng (nhiễu lớn).',
        interactiveTipEn:
          'Lower σ to 0.4 for a sharp high-confidence peak or raise σ to 2.5 for wide uncertainty.',
      },
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'mu', labelLatex: '\\mu', defaultValue: 0, min: -3, max: 3, step: 0.1 },
        { name: 'sigma', labelLatex: '\\sigma', defaultValue: 1, min: 0.3, max: 3, step: 0.1 },
        { name: 'x_0', labelLatex: 'x_0', defaultValue: 0.5, min: -4, max: 4, step: 0.1 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [-5, 5],
        xLabelVi: 'Biến ngẫu nhiên x',
        xLabelEn: 'Random variable x',
        yLabelVi: 'Mật độ p(x | μ, σ)',
        yLabelEn: 'Density p(x | μ, σ)',
        probeVar: 'x_0',
        series: [
          {
            id: 'gauss',
            label: 'p(x | μ, σ)',
            latex: '\\frac{1}{\\sqrt{2\\pi\\sigma^2}} \\exp\\left(-\\frac{(x-\\mu)^2}{2\\sigma^2}\\right)',
            mathExpr: '(1 / sqrt(2 * pi * sigma^2)) * exp(-((x - mu)^2) / (2 * sigma^2))',
            color: MK.cyan,
          },
        ],
      },
      table: {
        evalPoints: [-3, -2, -1, 0, 1, 2, 3],
        symbols: [
          { symbolLatex: '\\mu', meaningVi: 'Kỳ vọng (tâm đối xứng của đỉnh chuông)', meaningEn: 'Mean / center of the bell curve', shapeOrDomain: 'ℝ', codeEquiv: 'x.mean()' },
          { symbolLatex: '\\sigma', meaningVi: 'Độ lệch chuẩn (quyết định độ rộng và độ cao đỉnh)', meaningEn: 'Standard deviation controlling width and peak height', shapeOrDomain: '(0, +∞)', codeEquiv: 'x.std()' },
        ],
      },
      diagram: {
        primaryDiagram: 'comp-graph',
        compGraph: {
          expression: 'exp(-((x - mu)^2) / (2 * sigma^2))',
          primaryVar: 'x',
          captionVi: 'Lan truyền giá trị và đạo hàm qua nhân hàm mũ Gaussian',
          captionEn: 'Primal & backward derivative flow through Gaussian exponential kernel',
        },
      },
    };
  }

  return null;
}
