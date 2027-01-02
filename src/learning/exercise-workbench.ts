import type { LanguageCode } from '../types/settings';

export interface ExerciseHintSet {
  stage1Vi: string;
  stage1En: string;
  stage2Vi: string;
  stage2En: string;
  stage3Vi: string;
  stage3En: string;
}

/**
 * Generates 3-stage Faded Scaffolding hints 100% offline for any D2L end-of-chapter exercise.
 * Never dumps a full answer immediately — guides direction -> structure -> self-verification.
 */
export function generateOfflineExerciseHints(
  exerciseText: string,
  chapterFormulas: Array<{ cleanLatex: string }>,
  chapterTitle: string,
  _lang: LanguageCode,
): ExerciseHintSet {
  const lower = exerciseText.toLowerCase();
  const sampleFormula = chapterFormulas[0]?.cleanLatex;

  const isCodeTask =
    /\b(implement|code|run|modify|experiment|change|increase|decrease|pytorch|tensor|shape|benchmark|runtime|memory)\b/.test(
      lower,
    );
  const isProofTask =
    /\b(prove|show that|derive|gradient|derivative|hessian|convex|variance|expectation|limit|bound)\b/.test(
      lower,
    );

  const stage1Vi = sampleFormula
    ? `Định hướng: Bắt đầu từ biểu thức trung tâm của chương "${chapterTitle}" (${sampleFormula.slice(0, 64)}) và xác định rõ biến đầu vào, tham số và kích thước (shape).`
    : `Định hướng: Xác định lại giả thiết đầu vào, kích thước Tensor (shape) và quy tắc biến đổi chính trong "${chapterTitle}".`;

  const stage1En = sampleFormula
    ? `Direction: Start from the core equation of "${chapterTitle}" (${sampleFormula.slice(0, 64)}) and explicitly write down input shapes and free parameters.`
    : `Direction: Identify input assumptions, tensor shapes, and the primary transformation rule from "${chapterTitle}".`;

  const stage2Vi = isProofTask
    ? 'Khung biến đổi: (1) Viết dạng tường minh theo từng phần tử i, j → (2) Áp dụng quy tắc chuỗi (Chain Rule) hoặc tuyến tính của kỳ vọng E[aX+b] → (3) Kiểm tra dấu và điều kiện biên.'
    : isCodeTask
      ? 'Khung thực nghiệm: (1) In X.shape trước và sau phép biến đổi → (2) Thay đổi 1 siêu tham số duy nhất (lr, batch_size, padding, p) → (3) So sánh giá trị loss/output với trường hợp gốc.'
      : 'Khung phân tích: Chia câu hỏi thành 2 vế — trường hợp kích thước nhỏ (d=1 hoặc n=2) để lấy trực giác, sau đó tổng quát hoá cho chiều n×d.';

  const stage2En = isProofTask
    ? 'Derivation scaffold: (1) Expand index-wise (i, j) → (2) Apply Chain Rule or linearity of expectation → (3) Verify boundary cases and signs.'
    : isCodeTask
      ? 'Experiment scaffold: (1) Print tensor .shape before & after the op → (2) Vary one hyperparameter at a time → (3) Compare loss/output against the baseline.'
      : 'Analysis scaffold: Solve a tiny concrete case (d=1 or 2×2) first to verify intuition, then generalize to n×d.';

  const stage3Vi =
    'Tự kiểm chứng: Bấm nút [Thử trong Studio] để vẽ đồ thị / kéo thanh trượt kiểm chứng kết quả ở trường hợp cụ thể (ví dụ x = 0, x = 1, n = 2), rồi ghi vắn tắt kết luận vào ô Nháp lời giải.';

  const stage3En =
    'Self-verify: Click [Try in Studio] to plot or sweep a concrete case (e.g. x = 0, x = 1, n = 2) and record your conclusion in the Scratchpad.';

  return {
    stage1Vi,
    stage1En,
    stage2Vi,
    stage2En,
    stage3Vi,
    stage3En,
  };
}
