import type { SelectionBundle } from '../types/selection';
import type { VisualSpec } from '../types/visual-spec';

export interface PrerequisiteLink {
  id: string;
  labelVi: string;
  labelEn: string;
  bundle: SelectionBundle;
}

export interface ScratchConciseDiff {
  topicVi: string;
  topicEn: string;
  scratchCode: string;
  conciseCode: string;
  whyBetterVi: string;
  whyBetterEn: string;
}

function makePresetBundle(
  id: string,
  sectionTitle: string,
  pageTitle: string,
  pageUrl: string,
): SelectionBundle {
  return {
    id: `prereq-${id}`,
    mode: 'topic',
    pageUrl,
    pageTitle,
    sectionTitle,
    formulas: [],
    proseContext: sectionTitle,
    codeSnippets: [],
    createdAt: Date.now(),
  };
}

const PREREQ_NODES: Record<string, PrerequisiteLink> = {
  broadcast: {
    id: 'broadcast',
    labelVi: '1.1.3 Broadcasting',
    labelEn: '1.1.3 Broadcasting',
    bundle: makePresetBundle(
      'broadcast',
      '1.1.3.2 Broadcasting',
      '1.1 Data Manipulation',
      'https://d2l.ai/chapter_preliminaries/ndarray.html#sec-broadcasting',
    ),
  },
  reduce: {
    id: 'reduce',
    labelVi: '1.3.2 Reduce & keepdims',
    labelEn: '1.3.2 Reduce & keepdims',
    bundle: makePresetBundle(
      'reduce',
      '1.3.2.2 Reductions Along Axes',
      '1.3 Linear Algebra',
      'https://d2l.ai/chapter_preliminaries/linear-algebra.html',
    ),
  },
  dot: {
    id: 'dot',
    labelVi: '1.3.3 Tích vô hướng (xᵀy)',
    labelEn: '1.3.3 Dot Product (xᵀy)',
    bundle: makePresetBundle(
      'dot',
      '1.3.3 Dot Products and Angles',
      '1.3 Linear Algebra',
      'https://d2l.ai/chapter_preliminaries/linear-algebra.html',
    ),
  },
  norm: {
    id: 'norm',
    labelVi: '1.3.4 Chuẩn ℓ₁ / ℓ₂',
    labelEn: '1.3.4 ℓ₁ / ℓ₂ Norms',
    bundle: makePresetBundle(
      'norm',
      '1.3.4.2 The l1, lp, and Frobenius Norms',
      '1.3 Linear Algebra',
      'https://d2l.ai/chapter_preliminaries/linear-algebra.html',
    ),
  },
  deriv: {
    id: 'deriv',
    labelVi: '1.4.1 Đạo hàm & Tiếp tuyến',
    labelEn: '1.4.1 Derivative Limit',
    bundle: makePresetBundle(
      'deriv',
      '1.4.1.1 The Derivative as a Limit',
      '1.4 Calculus',
      'https://d2l.ai/chapter_preliminaries/calculus.html',
    ),
  },
  autograd: {
    id: 'autograd',
    labelVi: '1.5 Autograd & Chain Rule',
    labelEn: '1.5 Autograd & Chain Rule',
    bundle: makePresetBundle(
      'autograd',
      '1.5 Automatic Differentiation',
      '1.5 Autograd',
      'https://d2l.ai/chapter_preliminaries/autograd.html',
    ),
  },
  standardize: {
    id: 'standardize',
    labelVi: '1.2.3 Chuẩn hoá (x−μ)/σ',
    labelEn: '1.2.3 Standardization',
    bundle: makePresetBundle(
      'standardize',
      '1.2.3.1 Standardization',
      '1.2 Data Preprocessing',
      'https://d2l.ai/chapter_preliminaries/pandas.html',
    ),
  },
  sgd: {
    id: 'sgd',
    labelVi: '2.1.2 Quỹ đạo SGD',
    labelEn: '2.1.2 SGD Trajectory',
    bundle: makePresetBundle(
      'sgd',
      '2.1.2.3 Minibatch Stochastic Gradient Descent',
      '2.1 Linear Regression',
      'https://d2l.ai/chapter_linear-regression/linear-regression.html',
    ),
  },
  softmax: {
    id: 'softmax',
    labelVi: '3.1 Softmax & Cross-Entropy',
    labelEn: '3.1 Softmax & Cross-Entropy',
    bundle: makePresetBundle(
      'softmax',
      '3.1.1.3 The Softmax',
      '3.1 Softmax Regression',
      'https://d2l.ai/chapter_linear-classification/softmax-regression.html',
    ),
  },
  activations: {
    id: 'activations',
    labelVi: '5.1 Hàm kích hoạt',
    labelEn: '5.1 Activations',
    bundle: makePresetBundle(
      'activations',
      '5.1.2 Activation Functions',
      '5.1 Multilayer Perceptrons',
      'https://d2l.ai/chapter_multilayer-perceptrons/mlp.html',
    ),
  },
  xavier: {
    id: 'xavier',
    labelVi: '5.4 Ổn định Gradient',
    labelEn: '5.4 Numerical Stability',
    bundle: makePresetBundle(
      'xavier',
      '5.4 Numerical Stability and Initialization',
      '5.4 Numerical Stability',
      'https://d2l.ai/chapter_multilayer-perceptrons/numerical-stability-and-init.html',
    ),
  },
  conv2d: {
    id: 'conv2d',
    labelVi: '7.2 Conv2D & Padding',
    labelEn: '7.2 Conv2D & Padding',
    bundle: makePresetBundle(
      'conv2d',
      '7.2 Convolutions for Images',
      '7.2 Convolutions',
      'https://d2l.ai/chapter_convolutional-neural-networks/conv-layer.html',
    ),
  },
  rnn: {
    id: 'rnn',
    labelVi: '9.5 RNN & BPTT',
    labelEn: '9.5 RNN & BPTT',
    bundle: makePresetBundle(
      'rnn',
      '9.5 Recurrent Neural Networks & Gradient Clipping',
      '9.5 RNN',
      'https://d2l.ai/chapter_recurrent-neural-networks/rnn.html',
    ),
  },
};

export function getPrerequisitesForSpec(
  spec: VisualSpec,
  selection: SelectionBundle,
): PrerequisiteLink[] {
  const key = `${spec.titleEn} ${selection.sectionTitle}`.toLowerCase();

  if (/\b(attention|transformer)\b/.test(key)) {
    return [PREREQ_NODES.dot, PREREQ_NODES.softmax, PREREQ_NODES.broadcast];
  }
  if (/\b(positional encoding)\b/.test(key)) {
    return [PREREQ_NODES.broadcast, PREREQ_NODES.dot];
  }
  if (/\b(resnet|residual)\b/.test(key)) {
    return [PREREQ_NODES.autograd, PREREQ_NODES.xavier, PREREQ_NODES.conv2d];
  }
  if (/\b(batch|layer) normalization\b/.test(key)) {
    return [PREREQ_NODES.standardize, PREREQ_NODES.broadcast, PREREQ_NODES.xavier];
  }
  if (/\b(lstm|gru)\b/.test(key)) {
    return [PREREQ_NODES.rnn, PREREQ_NODES.activations, PREREQ_NODES.autograd];
  }
  if (/\b(rnn|bptt)\b/.test(key)) {
    return [PREREQ_NODES.autograd, PREREQ_NODES.xavier, PREREQ_NODES.activations];
  }
  if (/\b(conv2d|convolution|padding|stride)\b/.test(key)) {
    return [PREREQ_NODES.broadcast, PREREQ_NODES.reduce];
  }
  if (/\b(weight decay|regularization)\b/.test(key)) {
    return [PREREQ_NODES.norm, PREREQ_NODES.sgd];
  }
  if (/\b(dropout)\b/.test(key)) {
    return [PREREQ_NODES.activations, PREREQ_NODES.broadcast];
  }
  if (/\b(softmax)\b/.test(key)) {
    return [PREREQ_NODES.reduce, PREREQ_NODES.broadcast];
  }
  if (/\b(adam|momentum|learning rate schedul)\b/.test(key)) {
    return [PREREQ_NODES.sgd, PREREQ_NODES.deriv];
  }
  if (/\b(sgd|gradient descent)\b/.test(key)) {
    return [PREREQ_NODES.deriv, PREREQ_NODES.autograd];
  }
  return [];
}

export function getScratchVsConciseDiff(
  pageUrl: string,
  sectionTitle: string,
): ScratchConciseDiff | null {
  const txt = `${pageUrl} ${sectionTitle}`.toLowerCase();

  if (txt.includes('softmax-regression')) {
    return {
      topicVi: 'Softmax + Cross-Entropy (Scratch vs Concise)',
      topicEn: 'Softmax + Cross-Entropy (Scratch vs Concise)',
      scratchCode: `X_exp = torch.exp(O)\nY_hat = X_exp / X_exp.sum(1, keepdim=True)\nloss = -torch.log(Y_hat[range(len(y)), y]).mean()`,
      conciseCode: `loss = F.cross_entropy(O, y)`,
      whyBetterVi:
        'Bản Concise gộp Softmax + Log bằng mẹo LogSumExp (trừ max(O) trước khi exp) để tránh tràn số NaN/Inf khi logit lớn hoặc underflow khi xác suất ≈ 0.',
      whyBetterEn:
        'Concise fuses Softmax + Log via the LogSumExp trick (subtracting max(O)) to prevent exp overflow (Inf) and log(0) underflow (NaN).',
    };
  }

  if (txt.includes('linear-regression')) {
    return {
      topicVi: 'Hồi quy Tuyến tính (Scratch vs Concise)',
      topicEn: 'Linear Regression (Scratch vs Concise)',
      scratchCode: `y_hat = torch.matmul(X, w) + b\nloss = ((y_hat - y.reshape(y_hat.shape)) ** 2 / 2).mean()`,
      conciseCode: `net = nn.LazyLinear(1)\nloss = nn.MSELoss()(net(X), y)`,
      whyBetterVi:
        'nn.LazyLinear tự suy luận chiều vào d ở lần forward đầu tiên và dùng nhân BLAS tối ưu trên GPU thay vì khởi tạo thủ công w, b.',
      whyBetterEn:
        'nn.LazyLinear infers input dim d on first forward pass and dispatches fused BLAS kernels without manual parameter bookkeeping.',
    };
  }

  if (txt.includes('weight-decay')) {
    return {
      topicVi: 'Weight Decay L2 (Scratch vs Concise)',
      topicEn: 'Weight Decay L2 (Scratch vs Concise)',
      scratchCode: `loss = mse(y_hat, y) + (wd / 2) * (w ** 2).sum()`,
      conciseCode: `optim.SGD([{'params': net.weight, 'weight_decay': wd}, {'params': net.bias}])`,
      whyBetterVi:
        'Bản Concise áp dụng trực tiếp hệ số co (1 − ηλ) chỉ lên trọng số W (không phạt bias b) ngay trong bước optimizer, tránh tính thêm đồ thị đạo hàm.',
      whyBetterEn:
        'Concise applies weight shrinkage directly in the optimizer step exclusively to weights (excluding bias) without extra autograd ops.',
    };
  }

  if (txt.includes('dropout')) {
    return {
      topicVi: 'Inverted Dropout (Scratch vs Concise)',
      topicEn: 'Inverted Dropout (Scratch vs Concise)',
      scratchCode: `mask = (torch.rand(X.shape) > p).float()\nH = mask * X / (1.0 - p)`,
      conciseCode: `nn.Dropout(p=0.5)  # tự tắt khi gọi model.eval()`,
      whyBetterVi:
        'nn.Dropout tự động tắt khi chuyển model.eval() và dùng CUDA RNG song song không cấp phát tensor mask thừa trên CPU.',
      whyBetterEn:
        'nn.Dropout automatically becomes identity under model.eval() and uses fused GPU RNG kernels.',
    };
  }

  if (txt.includes('batch-norm')) {
    return {
      topicVi: 'Batch Normalization (Scratch vs Concise)',
      topicEn: 'Batch Normalization (Scratch vs Concise)',
      scratchCode: `mean = X.mean(dim=(0,2,3), keepdim=True)\nX_hat = (X - mean) / torch.sqrt(var + eps)\nY = gamma * X_hat + beta`,
      conciseCode: `nn.LazyBatchNorm2d()  # tự cập nhật moving_mean / moving_var`,
      whyBetterVi:
        'Bản Concise tự duy trì trung bình trượt (running stats) phục vụ suy luận và dùng kernel cuDNN gộp tốc độ cao hơn 3–5×.',
      whyBetterEn:
        'Concise tracks running mean/variance automatically for inference and runs fused cuDNN kernels 3–5× faster.',
    };
  }

  return null;
}
