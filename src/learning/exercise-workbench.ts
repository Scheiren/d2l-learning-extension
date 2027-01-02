import type { LanguageCode } from '../types/settings';

export interface ExerciseHintSet {
  stage1Vi: string;
  stage1En: string;
  stage2Vi: string;
  stage2En: string;
  stage3Vi: string;
  stage3En: string;
}

const SAFE_FUNCS: Record<string, (...args: number[]) => number> = {
  floor: (a) => Math.floor(a),
  ceil: (a) => Math.ceil(a),
  round: (a) => Math.round(a),
  sqrt: (a) => Math.sqrt(a),
  exp: (a) => Math.exp(a),
  log: (a) => Math.log(a),
  ln: (a) => Math.log(a),
  log2: (a) => Math.log2(a),
  log10: (a) => Math.log10(a),
  abs: (a) => Math.abs(a),
  sin: (a) => Math.sin(a),
  cos: (a) => Math.cos(a),
  tanh: (a) => Math.tanh(a),
  min: (...xs) => Math.min(...xs),
  max: (...xs) => Math.max(...xs),
};

/**
 * Lightweight zero-eval, zero-dependency recursive-descent arithmetic evaluator
 * (keeps 1.8 MB mathjs out of MV3 content scripts while supporting Python `**` and `^`).
 */
export function evaluateQuickCheckExpression(rawExpr: string): string | null {
  const src = rawExpr.replace(/\*\*/g, '^').trim();
  if (!src || src.length > 160) return null;
  let pos = 0;

  const skipWs = () => {
    while (pos < src.length && /\s/.test(src[pos])) pos++;
  };

  const parseExpr = (): number => {
    let left = parseTerm();
    while (true) {
      skipWs();
      const ch = src[pos];
      if (ch === '+' || ch === '-') {
        pos++;
        const right = parseTerm();
        left = ch === '+' ? left + right : left - right;
      } else break;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    while (true) {
      skipWs();
      const ch = src[pos];
      if (ch === '*' || ch === '/') {
        pos++;
        const right = parsePower();
        left = ch === '*' ? left * right : left / right;
      } else break;
    }
    return left;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    skipWs();
    if (src[pos] === '^') {
      pos++;
      return Math.pow(base, parsePower());
    }
    return base;
  };

  const parseUnary = (): number => {
    skipWs();
    if (src[pos] === '+') {
      pos++;
      return parseUnary();
    }
    if (src[pos] === '-') {
      pos++;
      return -parseUnary();
    }
    return parseAtom();
  };

  const parseAtom = (): number => {
    skipWs();
    if (src[pos] === '(') {
      pos++;
      const v = parseExpr();
      skipWs();
      if (src[pos] !== ')') return Number.NaN;
      pos++;
      return v;
    }
    const numMatch = src.slice(pos).match(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i);
    if (numMatch) {
      pos += numMatch[0].length;
      return Number(numMatch[0]);
    }
    const idMatch = src.slice(pos).match(/^[a-zA-Z_]\w*/);
    if (idMatch) {
      const name = idMatch[0].toLowerCase();
      pos += idMatch[0].length;
      skipWs();
      if (name === 'pi') return Math.PI;
      if (name === 'e') return Math.E;
      const fn = SAFE_FUNCS[name];
      if (!fn || src[pos] !== '(') return Number.NaN;
      pos++;
      const args: number[] = [parseExpr()];
      while (true) {
        skipWs();
        if (src[pos] === ',') {
          pos++;
          args.push(parseExpr());
        } else break;
      }
      skipWs();
      if (src[pos] !== ')') return Number.NaN;
      pos++;
      return fn(...args);
    }
    return Number.NaN;
  };

  const val = parseExpr();
  skipWs();
  if (pos !== src.length || !Number.isFinite(val)) return null;
  return Number(val.toFixed(6)).toString();
}

/**
 * Generates 3-stage Faded Scaffolding hints tailored specifically to the
 * concepts, referenced equations, and mathematical operators inside each exercise `<li>`.
 */
export function generateOfflineExerciseHints(
  exerciseText: string,
  chapterFormulas: Array<{ cleanLatex: string }>,
  chapterTitle: string,
  _lang: LanguageCode,
  exerciseLocalLatex: string[] = [],
  referencedEqLabels: string[] = [],
): ExerciseHintSet {
  const lower = exerciseText.toLowerCase();
  const eqRefNoteVi =
    referencedEqLabels.length > 0
      ? ` (đặc biệt xem lại ${referencedEqLabels.join(', ')} bằng cách di chuột hover lên link)`
      : '';
  const eqRefNoteEn =
    referencedEqLabels.length > 0
      ? ` (hover ${referencedEqLabels.join(', ')} directly to peek at the exact formula)`
      : '';
  const localFormula = exerciseLocalLatex[0] ?? chapterFormulas[0]?.cleanLatex;

  // Topic-specific deep exercise recognition
  if (/broadcast/.test(lower)) {
    return {
      stage1Vi: `Định hướng Broadcasting${eqRefNoteVi}: Viết tường minh tuple shape của 2 tensor căn từ trục PHẢI sang trái.`,
      stage1En: `Broadcasting direction${eqRefNoteEn}: Write both shape tuples right-aligned from trailing axes.`,
      stage2Vi: 'Khung kiểm tra: Hai trục tương ứng chỉ hợp lệ khi bằng nhau hoặc một trong hai bằng 1. Nếu lên 3D (a, b, c) + (b, 1), trục thiếu bên trái tự đệm thành (1, b, 1).',
      stage2En: 'Rule check: Aligned axes must either match or have one equal to 1; missing leading axes pad with 1 on the left.',
      stage3Vi: 'Tự kiểm chứng: Bấm [Thử trong Studio] → mở Lưới Tensor Broadcasting, nhập đúng 2 shape vừa suy luận để đối chiếu kết quả.',
      stage3En: 'Self-verify: Click [Try in Studio] → input your 2 shapes into the Tensor Broadcasting Grid.',
    };
  }

  if (/second derivative|hessian|convex/.test(lower)) {
    return {
      stage1Vi: `Định hướng Đạo hàm bậc hai${eqRefNoteVi}: Lấy đạo hàm lần 1 theo biến mục tiêu trước, rút gọn tối đa rồi mới đạo hàm lần 2.`,
      stage1En: `Second-derivative direction${eqRefNoteEn}: Compute and simplify the first derivative before differentiating again.`,
      stage2Vi: 'Khung biến đổi: Với Softmax p_i = exp(o_i)/Σexp(o_k), nhớ ∂p_i/∂o_i = p_i(1 − p_i) ≥ 0 và ∂p_i/∂o_j = −p_i·p_j (i ≠ j) → ma trận Hessian nửa xác định dương (hàm lồi!).',
      stage2En: 'Key identity: For Softmax p_i, ∂p_i/∂o_i = p_i(1 − p_i) and ∂p_i/∂o_j = −p_i·p_j, making the negative log-likelihood Hessian positive semi-definite (convex).',
      stage3Vi: 'Tự kiểm chứng: Thử thế số p = 0.5 vào ô Tính nhanh bên dưới (`0.5 * (1 - 0.5) = 0.25` là độ cong cực đại).',
      stage3En: 'Self-verify: Plug p = 0.5 into the Quick-Check calculator below (`0.5 * (1 - 0.5) = 0.25` max curvature).',
    };
  }

  if (/padding|stride|kernel|receptive field|conv/.test(lower)) {
    return {
      stage1Vi: `Định hướng Kích thước & Tham số Tích chập${eqRefNoteVi}: Tách riêng 2 công thức — kích thước không gian O và số tham số học được.`,
      stage1En: `Convolution sizing${eqRefNoteEn}: Separate spatial output resolution O from learnable parameter count.`,
      stage2Vi: 'Khung công thức: Kích thước O = floor((H - k + 2*p) / s) + 1. Số tham số = C_out * (C_in * k_h * k_w + 1 nếu có bias); số phép nhân-cộng MACs = O_h * O_w * C_out * C_in * k_h * k_w.',
      stage2En: 'Formulas: Spatial O = floor((H - k + 2*p)/s) + 1. Parameters = C_out * (C_in * k_h * k_w + 1); MACs = O_h * O_w * C_out * C_in * k_h * k_w.',
      stage3Vi: 'Tự kiểm chứng: Gõ thẳng biểu thức `floor((H - k + 2*p)/s) + 1` với số cụ thể của đề bài vào ô Tính nhanh bên dưới!',
      stage3En: 'Self-verify: Type `floor((H - k + 2*p)/s) + 1` with the problem numbers into the Quick-Check box below!',
    };
  }

  if (/overflow|underflow|logsumexp|numerical|nan|inf/.test(lower)) {
    return {
      stage1Vi: `Định hướng Ổn định Số học FP32${eqRefNoteVi}: Trong float32, exp(x) tràn thành Inf ngay khi x > 88.7!`,
      stage1En: `FP32 numerical stability${eqRefNoteEn}: In float32, exp(x) overflows to Inf as soon as x > 88.7!`,
      stage2Vi: 'Khung khử tràn: Đặt c = max(o). Trừ c khỏi mọi logit trước khi mũ hoá: log(Σ exp(o_j)) = c + log(Σ exp(o_j − c)), đảm bảo số mũ lớn nhất luôn là exp(0) = 1.',
      stage2En: 'LogSumExp trick: Let c = max(o) and rewrite log(Σ exp(o_j)) = c + log(Σ exp(o_j − c)) so the largest exponent is exp(0) = 1.',
      stage3Vi: 'Tự kiểm chứng: Mở thẻ [Đối chiếu Scratch ↔ Concise] trong Studio để xem cách PyTorch gộp `F.cross_entropy`.',
      stage3En: 'Self-verify: Open [Scratch ↔ Concise Diff] in Studio to inspect fused `F.cross_entropy`.',
    };
  }

  if (/dropout|variance|expectation/.test(lower)) {
    return {
      stage1Vi: `Định hướng Kỳ vọng & Phương sai trong "${chapterTitle}"${eqRefNoteVi}: Dùng tính tuyến tính E[aX + b] = aE[X] + b và Var(aX) = a²Var(X) cho các biến độc lập.`,
      stage1En: `Expectation & Variance in "${chapterTitle}"${eqRefNoteEn}: Use E[aX + b] = aE[X] + b and Var(aX) = a²Var(X) under independence.`,
      stage2Vi: 'Khung biến đổi: Với tổng d hạng tử độc lập phương sai 1 thì chia √d giữ Var = 1; với mặt nạ Bernoulli B ~ Bern(1−p), Var(B·h / (1−p)) = h² · p / (1−p).',
      stage2En: 'Derivation scaffold: Summing d unit-variance terms requires dividing by √d to keep Var = 1; for Bernoulli(1−p), Var(B·h/(1−p)) = h²·p/(1−p).',
      stage3Vi: 'Tự kiểm chứng: Mở Studio kéo thanh trượt tham số hoặc dùng ô Tính nhanh bên dưới để kiểm tra giá trị phương sai cụ thể.',
      stage3En: 'Self-verify: Sweep parameters in Studio or verify numerically in the Quick-Check box below.',
    };
  }

  const isCodeTask =
    /\b(implement|code|run|modify|experiment|change|increase|decrease|pytorch|tensor|shape|benchmark|runtime|memory)\b/.test(
      lower,
    );
  const isProofTask =
    /\b(prove|show that|derive|gradient|derivative|chain rule|limit|bound|kl|entropy)\b/.test(
      lower,
    );

  const stage1Vi = localFormula
    ? `Định hướng từ biểu thức câu hỏi${eqRefNoteVi}: Xuất phát từ (${localFormula.slice(0, 68)}) trong "${chapterTitle}", viết rõ chiều (shape) và biến cần tìm.`
    : `Định hướng${eqRefNoteVi}: Xác định giả thiết đầu vào, kích thước Tensor (shape) và quy tắc biến đổi cốt lõi của "${chapterTitle}".`;

  const stage1En = localFormula
    ? `Equation-linked direction${eqRefNoteEn}: Start from (${localFormula.slice(0, 68)}) in "${chapterTitle}" and write down shapes and target variables.`
    : `Direction${eqRefNoteEn}: Identify input assumptions, tensor shapes, and the core rule of "${chapterTitle}".`;

  const stage2Vi = isProofTask
    ? 'Khung chứng minh: (1) Khai triển theo chỉ số phần tử (i, j) → (2) Áp dụng đạo hàm hàm hợp (Chain Rule) → (3) Kiểm tra dấu và điều kiện biên tại 0, 1, ±∞.'
    : isCodeTask
      ? 'Khung thực nghiệm: (1) Ghi rõ X.shape trước/sau phép toán → (2) Chỉ thay đổi ĐÚNG 1 siêu tham số mỗi lần thử → (3) Đối chiếu độ chênh loss/memory với cấu hình chuẩn.'
      : 'Khung giải: Thử với kích thước tối giản (n=2, d=1) bằng ô Tính nhanh bên dưới để bắt quy luật trước khi kết luận tổng quát.';

  const stage2En = isProofTask
    ? 'Proof scaffold: (1) Expand index-wise (i, j) → (2) Apply Chain Rule → (3) Check boundary cases at 0, 1, ±∞.'
    : isCodeTask
      ? 'Experiment scaffold: (1) Track X.shape before/after → (2) Vary ONE hyperparameter at a time → (3) Compare loss/memory against baseline.'
      : 'Analysis scaffold: Test a minimal concrete case (n=2, d=1) in the Quick-Check calculator below before generalizing.';

  const stage3Vi =
    'Tự kiểm chứng: Dùng ô Tính nhanh bên dưới hoặc bấm [Thử trong Studio] để kiểm tra bằng số cụ thể, sau đó lưu tóm tắt lời giải vào Nháp.';

  const stage3En =
    'Self-verify: Use the Quick-Check calculator below or click [Try in Studio] to verify numerically, then save your takeaway in the Scratchpad.';

  return { stage1Vi, stage1En, stage2Vi, stage2En, stage3Vi, stage3En };
}
