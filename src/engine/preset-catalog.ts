import type { SelectionBundle } from '../types/selection';
import type { VisualSpec } from '../types/visual-spec';

const MONOKAI_COLORS = {
  green: '#a6e22e',
  pink: '#f92672',
  cyan: '#66d9ef',
  orange: '#fd971f',
  purple: '#ae81ff',
  yellow: '#e6db74',
};

export function matchD2LTopicPreset(bundle: SelectionBundle): VisualSpec | null {
  const titleLower = `${bundle.sectionTitle} ${bundle.pageTitle}`.toLowerCase();
  const op = bundle.detectedTensorOp;

  // 1. Tensor Operations (Broadcasting / Reshaping / Slicing / Creation)
  if (
    op ||
    /\b(broadcast|broadcasting|reshap|slic|indexing|ndarray|tensor creation)\b/.test(
      titleLower,
    )
  ) {
    const kind =
      op?.kind ??
      (titleLower.includes('broadcast')
        ? 'broadcast'
        : titleLower.includes('slic') || titleLower.includes('index')
          ? 'slice'
          : 'reshape');

    const shapeA =
      op?.shapeA ??
      (kind === 'broadcast' ? [3, 1] : kind === 'slice' ? [3, 4] : [12]);
    const shapeB = op?.shapeB ?? (kind === 'broadcast' ? [1, 2] : undefined);
    const targetShape =
      op?.targetShape ?? (kind === 'reshape' && shapeA.length === 1 ? [3, 4] : [3, 4]);

    return {
      titleVi: `Minh hoạ Tensor: ${bundle.sectionTitle}`,
      titleEn: `Tensor Visualizer: ${bundle.sectionTitle}`,
      summaryVi:
        kind === 'broadcast'
          ? `Cơ chế Broadcasting tự động nhân bản ảo các trục có kích thước 1 để hai tensor khác shape (${shapeA.join('×')} và ${(shapeB ?? [1, 2]).join('×')}) cộng/nhân từng phần tử mà không cần copy bộ nhớ thật.`
          : kind === 'slice'
            ? `Phép cắt lát (Slicing) tạo một góc nhìn (view) trỏ trực tiếp vào vùng bộ nhớ con của Tensor gốc (${shapeA.join('×')}).`
            : `Phép Reshape biến đổi cách đọc chỉ số stride trên cùng một dải bộ nhớ phẳng liên tục (${shapeA.join('×')} → ${targetShape.join('×')}).`,
      summaryEn:
        kind === 'broadcast'
          ? `Broadcasting virtually expands singleton axes so tensors of shapes (${shapeA.join('×')}) and (${(shapeB ?? [1, 2]).join('×')}) combine elementwise without copying underlying memory.`
          : kind === 'slice'
            ? `Tensor slicing creates a strided memory view into a sub-region of the (${shapeA.join('×')}) tensor.`
            : `Reshaping reinterprets axial strides over the exact same contiguous flat buffer (${shapeA.join('×')} → ${targetShape.join('×')}).`,
      sourceBadge: 'd2l-preset',
      parameters: [
        {
          name: 'scale',
          labelLatex: '\\alpha',
          defaultValue: 1,
          min: -3,
          max: 5,
          step: 0.5,
        },
        {
          name: 'shift',
          labelLatex: 'b',
          defaultValue: 0,
          min: -5,
          max: 5,
          step: 0.5,
        },
      ],
      plot: {
        kind: '2d',
        xVar: 'i',
        xDomain: [0, 11],
        series: [
          {
            id: 'mem-val',
            label: 'α·i + b (Element value by flat index)',
            latex: '\\alpha \\cdot i + b',
            mathExpr: 'scale * i + shift',
            color: MONOKAI_COLORS.green,
          },
        ],
      },
      table: {
        evalPoints: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
        symbols: [
          {
            symbolLatex: '\\text{shape}',
            meaningVi: 'Kích thước dọc theo từng trục (axis 0, axis 1, ...)',
            meaningEn: 'Tuple of lengths along each tensor axis',
            shapeOrDomain: kind === 'broadcast' ? `${shapeA.join('×')} ⊕ ${(shapeB ?? [1, 2]).join('×')}` : shapeA.join('×'),
            codeEquiv: 'X.shape',
          },
          {
            symbolLatex: '\\text{stride}',
            meaningVi: 'Bước nhảy trên bộ nhớ phẳng khi tăng chỉ số trục lên 1',
            meaningEn: 'Memory step size needed to advance 1 index along an axis',
            shapeOrDomain: 'Tuple[int, ...]',
            codeEquiv: 'X.stride()',
          },
          {
            symbolLatex: 'C_{i,j} = a_{i,0} + b_{0,j}',
            meaningVi: 'Quy tắc mở rộng chỉ số khi trục có chiều bằng 1',
            meaningEn: 'Index clamping rule along singleton axes during broadcasting',
            shapeOrDomain: ' ℝ^{m × n}',
            codeEquiv: 'a + b',
          },
        ],
        comparisons: [
          {
            item: 'reshape',
            formulaLatex: 'X = x.\\text{reshape}(m, n)',
            rangeOrShape: '(m·n,) → (m, n)',
            keyPropertyVi: 'Chia sẻ vùng nhớ gốc (O(1) zero-copy view khi liên tục)',
            keyPropertyEn: 'Shares contiguous storage (O(1) zero-copy view)',
            dlUsageVi: 'Trải phẳng ảnh (B, C, H, W) → (B, D) trước tầng Linear',
            dlUsageEn: 'Flatten feature maps (B, C, H, W) → (B, D) before Linear layers',
          },
          {
            item: 'broadcasting',
            formulaLatex: 'A_{(m,1)} + B_{(1,n)} \\to C_{(m,n)}',
            rangeOrShape: 'Căn từ trục phải sang trái',
            keyPropertyVi: 'Hai trục tương thích nếu bằng nhau hoặc một trục bằng 1',
            keyPropertyEn: 'Axes match if equal or one of them is 1',
            dlUsageVi: 'Cộng vector bias (1, D) vào cả batch (B, D) hoặc chuẩn hoá LayerNorm',
            dlUsageEn: 'Adding bias (1, D) across batch (B, D) & attention masks',
          },
          {
            item: 'slicing',
            formulaLatex: 'X[r_1:r_2,\\; c_1:c_2]',
            rangeOrShape: '(r₂−r₁, c₂−c₁)',
            keyPropertyVi: 'Ghi đè lên lát cắt sẽ sửa trực tiếp tensor gốc',
            keyPropertyEn: 'In-place writes mutate the original backing tensor',
            dlUsageVi: 'Lấy mini-batch, cắt cửa sổ chuỗi token hoặc crop ảnh',
            dlUsageEn: 'Extracting mini-batches, sequence windows, or spatial crops',
          },
        ],
      },
      diagram: {
        primaryDiagram: 'tensor',
        tensor: {
          operation: kind === 'concat' ? 'create' : kind,
          shapeA,
          shapeB,
          targetShape,
          operator: op?.operator ?? '+',
          sliceSpec: op?.sliceSpec ?? '1:3, 0:2',
          captionVi:
            'Di chuột vào từng ô Tensor để kiểm tra ánh xạ chỉ số (i, j) ↔ địa chỉ bộ nhớ phẳng và nguồn gốc ô nhân bản.',
          captionEn:
            'Hover any tensor cell to inspect (i, j) ↔ flat memory offset mapping and broadcasted source provenance.',
        },
        mermaid: {
          code: `flowchart LR
  Flat["Flat Memory Buffer (0..11)"] --> Stride["Axial Strides & Offset"]
  Stride --> ViewA["Tensor A (${shapeA.join('x')})"]
  ${shapeB ? `Stride --> ViewB["Tensor B (${shapeB.join('x')})"]\n  ViewA --> Out["Broadcast Result"]\n  ViewB --> Out` : `ViewA --> Out["Reshaped / Sliced View (${targetShape.join('x')})"]`}`,
          captionVi: 'Luồng tổ chức bộ nhớ phẳng và góc nhìn Tensor (Zero-Copy View)',
          captionEn: 'Contiguous memory buffer and strided Tensor view pipeline',
        },
      },
    };
  }

  // 2. Activation Functions Topic Preset
  if (
    bundle.mode === 'topic' &&
    /\b(activation|relu|sigmoid|tanh|mlp|multilayer perceptron)\b/.test(titleLower)
  ) {
    return {
      titleVi: 'So sánh Họ Hàm Kích hoạt (ReLU • Sigmoid • Tanh)',
      titleEn: 'Activation Functions Suite (ReLU • Sigmoid • Tanh)',
      summaryVi:
        'Hàm kích hoạt phi tuyến giúp mạng nơ-ron sâu biểu diễn mọi ánh xạ phức tạp thay vì suy biến thành một phép biến đổi tuyến tính đơn.',
      summaryEn:
        'Non-linear activations prevent multilayer networks from collapsing into a single affine transformation.',
      sourceBadge: 'd2l-preset',
      parameters: [
        {
          name: 'beta',
          labelLatex: '\\beta',
          defaultValue: 1,
          min: 0.25,
          max: 4,
          step: 0.25,
        },
        {
          name: 'x0',
          labelLatex: 'x_0',
          defaultValue: 0.8,
          min: -4,
          max: 4,
          step: 0.1,
        },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [-4, 4],
        probeVar: 'x0',
        series: [
          {
            id: 'relu',
            label: 'ReLU(βx)',
            latex: '\\max(0, \\beta x)',
            mathExpr: 'relu(beta * x)',
            color: MONOKAI_COLORS.green,
          },
          {
            id: 'sigmoid',
            label: 'Sigmoid(βx)',
            latex: '\\sigma(\\beta x) = \\frac{1}{1 + e^{-\\beta x}}',
            mathExpr: 'sigmoid(beta * x)',
            color: MONOKAI_COLORS.cyan,
          },
          {
            id: 'tanh',
            label: 'tanh(βx)',
            latex: '\\tanh(\\beta x)',
            mathExpr: 'tanh(beta * x)',
            color: MONOKAI_COLORS.pink,
          },
        ],
      },
      table: {
        evalPoints: [-3, -2, -1, -0.5, 0, 0.5, 1, 2, 3],
        symbols: [
          {
            symbolLatex: '\\text{ReLU}(x)',
            meaningVi: 'Giữ nguyên phần dương, triệt tiêu phần âm',
            meaningEn: 'Rectified Linear Unit: passes positive values unchanged',
            shapeOrDomain: '[0, +∞)',
            codeEquiv: 'torch.relu(x)',
          },
          {
            symbolLatex: '\\sigma(x)',
            meaningVi: 'Ép giá trị thực về khoảng xác suất (0, 1)',
            meaningEn: 'Squashes real inputs smoothly into (0, 1)',
            shapeOrDomain: '(0, 1)',
            codeEquiv: 'torch.sigmoid(x)',
          },
          {
            symbolLatex: '\\tanh(x)',
            meaningVi: 'Đối xứng tâm 0 trong khoảng (-1, 1)',
            meaningEn: 'Zero-centered hyperbolic tangent in (-1, 1)',
            shapeOrDomain: '(-1, 1)',
            codeEquiv: 'torch.tanh(x)',
          },
        ],
        comparisons: [
          {
            item: 'ReLU',
            formulaLatex: '\\max(0, x)',
            rangeOrShape: '[0, ∞)',
            keyPropertyVi: 'Đạo hàm = 1 với x > 0, chống triệt tiêu gradient, tính cực nhanh',
            keyPropertyEn: 'Unit gradient for x > 0; mitigates vanishing gradient',
            dlUsageVi: 'Mặc định cho hầu hết tầng ẩn MLP/CNN',
            dlUsageEn: 'Default hidden activation in MLPs and CNNs',
          },
          {
            item: 'Sigmoid',
            formulaLatex: '1 / (1 + e^{-x})',
            rangeOrShape: '(0, 1)',
            keyPropertyVi: 'Đạo hàm cực đại chỉ 0.25 tại x = 0; bão hoà ở hai đầu |x| > 4',
            keyPropertyEn: 'Max derivative 0.25 at x = 0; saturates for |x| > 4',
            dlUsageVi: 'Đầu ra phân loại nhị phân & cổng đóng/mở LSTM/GRU',
            dlUsageEn: 'Binary probabilities and gating in LSTM/GRU',
          },
          {
            item: 'Tanh',
            formulaLatex: '(1 - e^{-2x})/(1 + e^{-2x})',
            rangeOrShape: '(-1, 1)',
            keyPropertyVi: 'Trung bình quanh 0, đạo hàm = 1 tại x = 0 nhưng vẫn bão hoà ở biên',
            keyPropertyEn: 'Zero-centered with peak slope 1 at x = 0',
            dlUsageVi: 'Trạng thái ẩn RNN và chuẩn hoá biên độ',
            dlUsageEn: 'Bounded recurrent states & score normalization',
          },
        ],
      },
      diagram: {
        primaryDiagram: 'comp-graph',
        compGraph: {
          expression: '1 / (1 + exp(-beta * x))',
          primaryVar: 'x',
          captionVi: 'Đồ thị tính toán Forward & đạo hàm ngược Chain Rule cho Sigmoid(βx)',
          captionEn: 'Forward primal & backward Chain Rule gradient flow for Sigmoid(βx)',
        },
        mermaid: {
          code: `flowchart LR
  X["Input x"] --> Affine["z = Wx + b"]
  Affine --> Act["h = Activation(z)"]
  Act --> Next["Output Layer Wy * h"]`,
          captionVi: 'Vị trí hàm kích hoạt phi tuyến giữa các tầng Affine trong MLP',
          captionEn: 'Non-linear activation breaking linearity between affine layers',
        },
      },
    };
  }

  // 3. Softmax / Probability / Gaussian Preset
  if (
    bundle.mode === 'topic' &&
    bundle.formulas.length === 0 &&
    /\b(normal|gaussian|probability|softmax)\b/.test(titleLower)
  ) {
    return {
      titleVi: 'Phân phối Chuẩn (Gaussian) & Mật độ Xác suất',
      titleEn: 'Gaussian (Normal) Probability Density',
      summaryVi:
        'Điều chỉnh kỳ vọng μ (vị trí đỉnh) và độ lệch chuẩn σ (độ trải rộng) để quan sát sự biến đổi của đường cong hình chuông.',
      summaryEn:
        'Adjust mean μ (center) and standard deviation σ (spread) to explore the bell curve and log-likelihood curvature.',
      sourceBadge: 'd2l-preset',
      parameters: [
        { name: 'mu', labelLatex: '\\mu', defaultValue: 0, min: -3, max: 3, step: 0.1 },
        { name: 'sigma', labelLatex: '\\sigma', defaultValue: 1, min: 0.3, max: 3, step: 0.1 },
      ],
      plot: {
        kind: '2d',
        xVar: 'x',
        xDomain: [-5, 5],
        series: [
          {
            id: 'gauss',
            label: 'p(x | μ, σ)',
            latex: '\\frac{1}{\\sqrt{2\\pi\\sigma^2}} \\exp\\left(-\\frac{(x-\\mu)^2}{2\\sigma^2}\\right)',
            mathExpr: '(1 / sqrt(2 * pi * sigma^2)) * exp(-((x - mu)^2) / (2 * sigma^2))',
            color: MONOKAI_COLORS.cyan,
          },
        ],
      },
      table: {
        evalPoints: [-3, -2, -1, 0, 1, 2, 3],
        symbols: [
          {
            symbolLatex: '\\mu',
            meaningVi: 'Kỳ vọng (trung tâm đối xứng của phân phối)',
            meaningEn: 'Mean / expectation centering the bell curve',
            shapeOrDomain: 'ℝ',
            codeEquiv: 'tensor.mean()',
          },
          {
            symbolLatex: '\\sigma',
            meaningVi: 'Độ lệch chuẩn (quyết định độ rộng và chiều cao đỉnh)',
            meaningEn: 'Standard deviation controlling dispersion',
            shapeOrDomain: '(0, +∞)',
            codeEquiv: 'tensor.std()',
          },
        ],
      },
      diagram: {
        primaryDiagram: 'comp-graph',
        compGraph: {
          expression: 'exp(-((x - mu)^2) / (2 * sigma^2))',
          primaryVar: 'x',
          captionVi: 'Lan truyền giá trị và gradient qua nhân Gaussian',
          captionEn: 'Primal evaluation and backward derivative through Gaussian kernel',
        },
      },
    };
  }

  return null;
}
