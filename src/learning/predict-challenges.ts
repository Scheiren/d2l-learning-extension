import type { SelectionBundle } from '../types/selection';
import type { VisualSpec } from '../types/visual-spec';
import {
  compileSafeMathEvaluator,
  computeSymbolicDerivative,
} from '../engine/math-ast';

export interface PredictOption {
  id: string;
  labelVi: string;
  labelEn: string;
  isCorrect: boolean;
}

export interface PredictChallenge {
  id: string;
  questionVi: string;
  questionEn: string;
  options: PredictOption[];
  revealParams: Record<string, number>;
  explanationVi: string;
  explanationEn: string;
}

export interface FailureScenario {
  id: string;
  labelVi: string;
  labelEn: string;
  isFailure: boolean;
  params: Record<string, number>;
  noteVi: string;
  noteEn: string;
}

export function getPredictChallenge(
  spec: VisualSpec,
  selection: SelectionBundle,
): PredictChallenge | null {
  const title = `${spec.titleEn} ${selection.sectionTitle}`.toLowerCase();
  const barMode = spec.plot?.barConfig?.mode;
  const vecMode = spec.plot?.vector2dConfig?.mode;

  if (barMode === 'attention-weights') {
    return {
      id: 'pred-attention-dk',
      questionVi:
        'Nếu tăng chiều d_k từ 4 lên 128 mà KHÔNG chia cho √d_k, trọng số Softmax của Key mạnh nhất sẽ:',
      questionEn:
        'If head dim d_k grows from 4 to 128 WITHOUT dividing by √d_k, the top key Softmax weight will:',
      options: [
        { id: 'a', labelVi: 'Phẳng đều ~25%', labelEn: 'Flatten toward 25%', isCorrect: false },
        { id: 'b', labelVi: 'Bão hoà >99% (tắt gradient)', labelEn: 'Saturate >99% (vanishing grad)', isCorrect: true },
        { id: 'c', labelVi: 'Giữ nguyên ~52%', labelEn: 'Stay unchanged ~52%', isCorrect: false },
      ],
      revealParams: { dk: 128, q_match: 1.0 },
      explanationVi:
        'Phương sai của Q·K tăng theo d_k khiến logit chênh lệch cực lớn, ép Softmax Unscaled (thanh hồng) sập về 99.9%/0%.',
      explanationEn:
        'Dot-product variance scales with d_k, pushing unscaled logits apart so Unscaled Softmax (pink) saturates near 100%.',
    };
  }

  if (barMode === 'conv2d-output') {
    return {
      id: 'pred-conv2d-stride',
      questionVi:
        'Với ảnh H = 6, kernel k = 3, padding p = 1: nếu đổi stride từ s = 1 sang s = 2, kích thước đầu ra O là:',
      questionEn:
        'With H = 6, kernel k = 3, padding p = 1: changing stride from s = 1 to s = 2 gives output size O:',
      options: [
        { id: 'a', labelVi: 'O = 3 (3×3)', labelEn: 'O = 3 (3×3)', isCorrect: true },
        { id: 'b', labelVi: 'O = 4 (4×4)', labelEn: 'O = 4 (4×4)', isCorrect: false },
        { id: 'c', labelVi: 'O = 6 (6×6)', labelEn: 'O = 6 (6×6)', isCorrect: false },
      ],
      revealParams: { H: 6, k: 3, p: 1, s: 2 },
      explanationVi:
        'O = floor((6 - 3 + 2·1) / 2) + 1 = floor(5/2) + 1 = 3. Stride 2 giảm một nửa mỗi chiều (giảm 4× số pixel).',
      explanationEn:
        'O = floor((6 - 3 + 2·1) / 2) + 1 = 3. Stride 2 halves both spatial dimensions (4× fewer outputs).',
    };
  }

  if (barMode === 'dropout-mask') {
    return {
      id: 'pred-dropout',
      questionVi:
        'Khi đặt Dropout p = 0.5, các nơ-ron CÒN SỐNG phải được nhân với hệ số nào để giữ nguyên kỳ vọng E[h′] = h?',
      questionEn:
        'At Dropout p = 0.5, surviving neurons must be multiplied by what factor to keep E[h′] = h?',
      options: [
        { id: 'a', labelVi: '× 0.5', labelEn: '× 0.5', isCorrect: false },
        { id: 'b', labelVi: '× 1.0 (không đổi)', labelEn: '× 1.0 (unchanged)', isCorrect: false },
        { id: 'c', labelVi: '× 2.0 = 1/(1−0.5)', labelEn: '× 2.0 = 1/(1−0.5)', isCorrect: true },
      ],
      revealParams: { p: 0.5 },
      explanationVi:
        'Inverted Dropout nhân bù 1/(1−p) = 2× ngay lúc train để lúc inference không cần nhân thêm hệ số nào.',
      explanationEn:
        'Inverted Dropout boosts survivors by 1/(1−p) = 2× during training so inference requires zero rescaling.',
    };
  }

  if (barMode === 'softmax-simplex') {
    return {
      id: 'pred-softmax-t',
      questionVi:
        'Nếu hạ nhiệt độ T từ 1.0 xuống 0.25, phân phối xác suất Softmax(o/T) sẽ biến đổi thế nào?',
      questionEn:
        'Lowering temperature T from 1.0 to 0.25 causes Softmax(o/T) probabilities to:',
      options: [
        { id: 'a', labelVi: 'Sắc nhọn về gần 100% lớp lớn nhất', labelEn: 'Sharpen near 100% on max logit', isCorrect: true },
        { id: 'b', labelVi: 'Phẳng đều về 33.3% mỗi lớp', labelEn: 'Flatten toward 33.3% each', isCorrect: false },
      ],
      revealParams: { T: 0.25 },
      explanationVi:
        'Chia cho T nhỏ làm phóng đại khoảng cách giữa các logit, đẩy Softmax tiến sát hàm argmax (tự tin cực cao).',
      explanationEn:
        'Dividing by small T magnifies logit gaps, pushing Softmax toward hard argmax.',
    };
  }

  if (barMode === 'bayes-diagnostic') {
    return {
      id: 'pred-bayes',
      questionVi:
        'Bệnh hiếm P(D)=0.15%, test nhạy 99% nhưng báo nhầm 1%. Nếu bạn dương tính, xác suất thực sự mắc bệnh gần mức nào?',
      questionEn:
        'Rare disease P(D)=0.15%, 99% sensitivity, 1% false positive. If you test positive, true P(D|+) is closest to:',
      options: [
        { id: 'a', labelVi: '~99%', labelEn: '~99%', isCorrect: false },
        { id: 'b', labelVi: '~50%', labelEn: '~50%', isCorrect: false },
        { id: 'c', labelVi: '~13% (đa số là dương tính giả)', labelEn: '~13% (mostly false positives)', isCorrect: true },
      ],
      revealParams: { prior: 0.0015, sens: 0.99, fpr: 0.01 },
      explanationVi:
        'Vì số người khoẻ đông gấp ~665 lần người bệnh, 1% dương tính giả (~100 ca) áp đảo 99% dương tính thật (~15 ca) trên 10.000 người.',
      explanationEn:
        'Healthy people outnumber sick people ~665:1, so 1% false positives (~100) overwhelm true positives (~15) per 10,000 tested.',
    };
  }

  if (spec.plot?.kind === 'sgd-trajectory') {
    return {
      id: 'pred-sgd-lr',
      questionVi:
        'Với L(w) = 3w² − 4w + 2 (L″ = 6), nếu đặt tốc độ học η = 0.36 (> 2/6), quỹ đạo SGD sẽ:',
      questionEn:
        'For L(w) = 3w² − 4w + 2 (L″ = 6), setting learning rate η = 0.36 (> 2/6) causes SGD to:',
      options: [
        { id: 'a', labelVi: 'Hội tụ nhanh gấp 3 lần', labelEn: 'Converge 3× faster', isCorrect: false },
        { id: 'b', labelVi: 'Phân kỳ văng khỏi đáy (bùng nổ)', labelEn: 'Diverge explosively', isCorrect: true },
      ],
      revealParams: { eta: 0.36, w_start: 2.2 },
      explanationVi:
        'Điều kiện ổn định bậc hai là η < 2/L″ = 1/3 ≈ 0.333. Vượt ngưỡng này khiến mỗi bước nhảy bật xa hơn điểm cũ.',
      explanationEn:
        'Quadratic stability requires η < 2/L″ = 1/3 ≈ 0.333; exceeding it amplifies overshoot at every step.',
    };
  }

  if (vecMode === 'lp-norm') {
    return {
      id: 'pred-lp-norm',
      questionVi:
        'Khi hạ bậc chuẩn p từ 2.0 xuống 1.0, biên quả cầu đơn vị ||x||_p = 1 đổi từ hình tròn sang hình gì?',
      questionEn:
        'Lowering norm order p from 2.0 to 1.0 transforms the unit ball ||x||_p = 1 from a circle into a:',
      options: [
        { id: 'a', labelVi: 'Hình vuông cạnh song song trục', labelEn: 'Axis-aligned square', isCorrect: false },
        { id: 'b', labelVi: 'Hình thoi có đỉnh nhọn nằm trên trục (gây thưa L1)', labelEn: 'Diamond with sharp corners on axes (L1 sparsity)', isCorrect: true },
      ],
      revealParams: { p: 1.0 },
      explanationVi:
        'Đỉnh nhọn của hình thoi L1 nằm đúng trên các trục toạ độ nên đường đồng mức loss rất dễ chạm tại điểm có toạ độ bằng 0.',
      explanationEn:
        'Sharp L1 diamond corners sit directly on coordinate axes, making loss contours hit sparse zero-weight solutions.',
    };
  }

  if (title.includes('weight decay')) {
    return {
      id: 'pred-wd',
      questionVi:
        'Khi tăng hệ số Weight Decay λ từ 0 lên 4.0, điểm cực tiểu w* của hàm mất mát tổng sẽ:',
      questionEn:
        'Increasing Weight Decay λ from 0 to 4.0 moves the total loss minimum w*:',
      options: [
        { id: 'a', labelVi: 'Dịch gần về 0 (thu nhỏ trọng số)', labelEn: 'Closer to 0 (shrinks weight)', isCorrect: true },
        { id: 'b', labelVi: 'Dịch ra xa 0 hơn', labelEn: 'Farther from 0', isCorrect: false },
      ],
      revealParams: { lambda: 4.0 },
      explanationVi:
        'Nghiệm mới w* = w₀ / (1 + λ/2): với w₀ = 2.5 và λ = 4, w* co từ 2.5 xuống còn 0.833.',
      explanationEn:
        'Optimal weight shrinks via w* = w₀ / (1 + λ/2): at w₀ = 2.5 and λ = 4, w* drops from 2.5 to 0.833.',
    };
  }

  if (title.includes('resnet') || title.includes('residual')) {
    return {
      id: 'pred-resnet',
      questionVi:
        'Nếu trọng số nhánh F(x) bị triệt tiêu (w_F → 0), đạo hàm ∂H/∂x của khối ResNet H(x) = F(x) + x bằng bao nhiêu?',
      questionEn:
        'If residual branch weights vanish (w_F → 0), what is the ResNet block gradient ∂H/∂x?',
      options: [
        { id: 'a', labelVi: '0 (tắt gradient)', labelEn: '0 (vanishing)', isCorrect: false },
        { id: 'b', labelVi: '1 (cao tốc đồng nhất)', labelEn: '1 (identity highway)', isCorrect: true },
      ],
      revealParams: { w: 0 },
      explanationVi:
        '∂(F(x)+x)/∂x = F′(x) + 1 = 0 + 1 = 1 — đường tắt giữ nguyên tín hiệu và gradient qua hàng trăm tầng.',
      explanationEn:
        '∂(F(x)+x)/∂x = F′(x) + 1 = 1, preserving both activations and gradients through 100+ layers.',
    };
  }

  if (title.includes('rnn') || title.includes('bptt')) {
    return {
      id: 'pred-rnn-clip',
      questionVi:
        'Khi trị riêng |λ| = 1.35 qua 15 bước thời gian BPTT mà KHÔNG cắt gradient, chuẩn ||g|| sẽ:',
      questionEn:
        'With |λ| = 1.35 over 15 BPTT steps WITHOUT gradient clipping, gradient norm ||g|| will:',
      options: [
        { id: 'a', labelVi: 'Tăng bùng nổ > 90 (dễ tràn NaN)', labelEn: 'Explode > 90 (NaN risk)', isCorrect: true },
        { id: 'b', labelVi: 'Giảm dần về 0', labelEn: 'Decay to 0', isCorrect: false },
      ],
      revealParams: { lam: 1.35, theta: 5.0 },
      explanationVi:
        '1.35^15 ≈ 90.2 trong khi Gradient Clipping chặn cứng đường xanh tại ngưỡng θ = 5.0.',
      explanationEn:
        '1.35^15 ≈ 90.2 whereas Gradient Clipping cleanly caps the green curve at θ = 5.0.',
    };
  }

  if (title.includes('lstm') || title.includes('gru')) {
    return {
      id: 'pred-lstm',
      questionVi:
        'Để giữ lại >35% thông tin sau 20 bước thời gian, cổng quên f_t trong LSTM phải gần giá trị nào?',
      questionEn:
        'To retain >35% memory after 20 timesteps, LSTM forget gate f_t should stay near:',
      options: [
        { id: 'a', labelVi: 'f_t ≈ 0.50', labelEn: 'f_t ≈ 0.50', isCorrect: false },
        { id: 'b', labelVi: 'f_t ≈ 0.95', labelEn: 'f_t ≈ 0.95', isCorrect: true },
      ],
      revealParams: { f_gate: 0.95, x_0: 20 },
      explanationVi:
        '0.95^20 ≈ 0.358 (giữ 35.8%), trong khi 0.5^20 ≈ 0.000001 (quên sạch).',
      explanationEn:
        '0.95^20 ≈ 0.358 (35.8% retained), whereas 0.5^20 ≈ 10⁻⁶ (completely forgotten).',
    };
  }

  if (title.includes('numerical stability') || title.includes('xavier')) {
    return {
      id: 'pred-xavier',
      questionVi:
        'Nếu phương sai mỗi tầng nσ² = 1.3 (chỉ hơn 1 một chút), qua L = 12 tầng tín hiệu sẽ nhân lên khoảng:',
      questionEn:
        'If per-layer variance gain nσ² = 1.3, after L = 12 layers variance scales by roughly:',
      options: [
        { id: 'a', labelVi: '1.3×', labelEn: '1.3×', isCorrect: false },
        { id: 'b', labelVi: '> 23× (bùng nổ cấp số nhân)', labelEn: '> 23× (exponential explosion)', isCorrect: true },
      ],
      revealParams: { factor: 1.3, x_0: 12 },
      explanationVi:
        '1.3^12 ≈ 23.3. Đó là lý do khởi tạo Xavier/Kaiming giữ nσ² = 1.0 chặt chẽ.',
      explanationEn:
        '1.3^12 ≈ 23.3, demonstrating why Xavier/Kaiming initialization enforces nσ² = 1.0.',
    };
  }

  // Generic deterministic prediction for ANY plottable 1D formula!
  if (spec.plot?.kind === '2d' && spec.plot.series.length > 0 && spec.plot.probeVar) {
    const primary = spec.plot.series[0];
    const xVar = spec.plot.xVar;
    const probeParam = spec.parameters.find((p) => p.name === spec.plot?.probeVar);
    const defaultScope: Record<string, number> = {};
    for (const p of spec.parameters) defaultScope[p.name] = p.defaultValue;
    const testX = probeParam ? Number((probeParam.defaultValue * 0.5).toFixed(2)) : 0;
    const dExpr = computeSymbolicDerivative(primary.mathExpr, xVar);
    const slope = dExpr
      ? compileSafeMathEvaluator(dExpr)({ ...defaultScope, [xVar]: testX })
      : NaN;

    if (Number.isFinite(slope) && Math.abs(slope) > 0.08) {
      const goingUp = slope > 0;
      return {
        id: `pred-generic-${xVar}`,
        questionVi: `Tại ${xVar} = ${testX}, tiếp tuyến của đồ thị dốc lên hay dốc xuống? Nếu đi ngược gradient để giảm hàm, ${xVar} sẽ dịch sang:`,
        questionEn: `At ${xVar} = ${testX}, is the curve sloping up or down? Gradient descent moves ${xVar}:`,
        options: [
          {
            id: 'left',
            labelVi: 'Dốc lên → Dịch sang TRÁI (giảm x)',
            labelEn: 'Sloping up → Move LEFT (decrease)',
            isCorrect: goingUp,
          },
          {
            id: 'right',
            labelVi: 'Dốc xuống → Dịch sang PHẢI (tăng x)',
            labelEn: 'Sloping down → Move RIGHT (increase)',
            isCorrect: !goingUp,
          },
        ],
        revealParams: { [spec.plot.probeVar]: testX },
        explanationVi: `Đạo hàm tại ${xVar} = ${testX} bằng ${slope >= 0 ? '+' : ''}${slope.toFixed(2)}, nên bước −η·f′(${xVar}) đi sang ${goingUp ? 'trái' : 'phải'}.`,
        explanationEn: `Derivative at ${xVar} = ${testX} is ${slope >= 0 ? '+' : ''}${slope.toFixed(2)}, so −η·f′(${xVar}) moves ${goingUp ? 'left' : 'right'}.`,
      };
    }
  }

  return null;
}

export function getFailureModeScenarios(spec: VisualSpec): FailureScenario[] {
  const barMode = spec.plot?.barConfig?.mode;
  const title = spec.titleEn.toLowerCase();

  if (barMode === 'attention-weights') {
    return [
      {
        id: 'ok',
        labelVi: 'Chuẩn d_k = 64',
        labelEn: 'Standard d_k = 64',
        isFailure: false,
        params: { dk: 64, q_match: 1.0 },
        noteVi: 'Chia √d_k giữ phân phối mượt.',
        noteEn: 'Dividing by √d_k keeps weights smooth.',
      },
      {
        id: 'fail-sat',
        labelVi: 'Phá: d_k = 256 (Bão hoà)',
        labelEn: 'Break: d_k = 256 (Saturate)',
        isFailure: true,
        params: { dk: 256, q_match: 1.5 },
        noteVi: 'Không chia √d_k làm thanh hồng sập 100%/0%, gradient = 0.',
        noteEn: 'Without √d_k scaling, unscaled Softmax collapses to 100%/0%.',
      },
    ];
  }

  if (spec.plot?.kind === 'sgd-trajectory') {
    return [
      {
        id: 'ok-sgd',
        labelVi: 'Chuẩn η = 0.10',
        labelEn: 'Stable η = 0.10',
        isFailure: false,
        params: { eta: 0.1, w_start: 2.2 },
        noteVi: 'Hội tụ êm về đáy w* = 0.667.',
        noteEn: 'Smooth convergence to w* = 0.667.',
      },
      {
        id: 'osc-sgd',
        labelVi: 'Dao động η = 0.28',
        labelEn: 'Oscillate η = 0.28',
        isFailure: true,
        params: { eta: 0.28, w_start: 2.2 },
        noteVi: 'Bật qua lại 2 bên đáy do bước học gần ngưỡng 1/3.',
        noteEn: 'Zig-zags across minimum near stability limit 1/3.',
      },
      {
        id: 'div-sgd',
        labelVi: 'Phá: η = 0.37 (Phân kỳ)',
        labelEn: 'Break: η = 0.37 (Diverge)',
        isFailure: true,
        params: { eta: 0.37, w_start: 2.2 },
        noteVi: 'Vượt ngưỡng 2/L″ = 0.333 → loss nổ tung ra vô cực.',
        noteEn: 'Exceeds 2/L″ = 0.333 → loss explodes.',
      },
    ];
  }

  if (barMode === 'conv2d-output') {
    return [
      {
        id: 'same-pad',
        labelVi: 'Same Pad (k=3, p=1, s=1)',
        labelEn: 'Same Pad (k=3, p=1, s=1)',
        isFailure: false,
        params: { H: 6, k: 3, p: 1, s: 1 },
        noteVi: 'Giữ nguyên độ phân giải 6×6 → 6×6.',
        noteEn: 'Preserves 6×6 spatial resolution.',
      },
      {
        id: 'shrink-nopad',
        labelVi: 'Phá: Bỏ Padding (p=0, k=5)',
        labelEn: 'Break: No Pad (p=0, k=5)',
        isFailure: true,
        params: { H: 6, k: 5, p: 0, s: 1 },
        noteVi: 'Ảnh 6×6 teo ngay còn 2×2 — mất sạch thông tin biên sau 1 tầng!',
        noteEn: '6×6 collapses to 2×2 in one layer — border features destroyed!',
      },
    ];
  }

  if (barMode === 'dropout-mask') {
    return [
      {
        id: 'drop-ok',
        labelVi: 'Chuẩn p = 0.5',
        labelEn: 'Standard p = 0.5',
        isFailure: false,
        params: { p: 0.5 },
        noteVi: 'Cân bằng chống overfitting và năng lực biểu diễn.',
        noteEn: 'Balanced regularization vs capacity.',
      },
      {
        id: 'drop-fail',
        labelVi: 'Phá: p = 0.8 (Underfit)',
        labelEn: 'Break: p = 0.8 (Underfit)',
        isFailure: true,
        params: { p: 0.8 },
        noteVi: 'Tắt 80% nơ-ron khiến hệ số nhân vọt 5×, tín hiệu nhiễu cực mạnh.',
        noteEn: 'Dropping 80% units spikes scaling to 5× with severe signal loss.',
      },
    ];
  }

  if (title.includes('numerical stability') || title.includes('xavier')) {
    return [
      {
        id: 'xav-ok',
        labelVi: 'Xavier (nσ² = 1.0)',
        labelEn: 'Xavier (nσ² = 1.0)',
        isFailure: false,
        params: { factor: 1.0, x_0: 12 },
        noteVi: 'Phương sai ổn định qua mọi độ sâu.',
        noteEn: 'Stable variance across all depths.',
      },
      {
        id: 'xav-vanish',
        labelVi: 'Phá: σ nhỏ (Triệt tiêu)',
        labelEn: 'Break: Small σ (Vanish)',
        isFailure: true,
        params: { factor: 0.55, x_0: 12 },
        noteVi: '0.55^12 ≈ 0.0007 → tầng đầu học không nổi.',
        noteEn: '0.55^12 ≈ 0.0007 → early layers receive ~0 gradient.',
      },
      {
        id: 'xav-explode',
        labelVi: 'Phá: σ lớn (Bùng nổ)',
        labelEn: 'Break: Large σ (Explode)',
        isFailure: true,
        params: { factor: 1.4, x_0: 12 },
        noteVi: '1.4^12 ≈ 56.7 → tràn số NaN.',
        noteEn: '1.4^12 ≈ 56.7 → numerical NaN overflow.',
      },
    ];
  }

  if (title.includes('rnn') || title.includes('bptt')) {
    return [
      {
        id: 'rnn-ok',
        labelVi: 'Ổn định |λ| = 0.95',
        labelEn: 'Stable |λ| = 0.95',
        isFailure: false,
        params: { lam: 0.95, theta: 5.0 },
        noteVi: 'Gradient truyền ổn định không cần cắt mạnh.',
        noteEn: 'Gradual decay without explosion.',
      },
      {
        id: 'rnn-explode',
        labelVi: 'Phá: |λ| = 1.4 (Nổ BPTT)',
        labelEn: 'Break: |λ| = 1.4 (Explode)',
        isFailure: true,
        params: { lam: 1.4, theta: 5.0 },
        noteVi: 'Đường hồng vọt >400 sau 18 bước; Clip (xanh) cứu mạng khỏi NaN.',
        noteEn: 'Unclipped pink shoots >400 by step 18; green clipping saves training.',
      },
    ];
  }

  return [];
}
