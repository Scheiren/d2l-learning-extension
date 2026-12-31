export type SelectionMode = 'single' | 'group' | 'topic';

export interface ExtractedFormula {
  id: string;
  rawLatex: string;
  cleanLatex: string;
  lhs?: string;
  computableRhs: string;
  tag?: string;
  isDisplay: boolean;
}

export type TensorOpKind =
  | 'create'
  | 'reshape'
  | 'broadcast'
  | 'slice'
  | 'concat'
  | 'reduce'
  | 'transpose'
  | 'matmul'
  | 'inplace'
  | 'dataframe';

export interface DetectedTensorOp {
  kind: TensorOpKind;
  shapeA: number[];
  shapeB?: number[];
  targetShape?: number[];
  operator?: '+' | '-' | '*' | '/' | '@';
  sliceSpec?: string;
  axis?: number;
  keepdims?: boolean;
  reduceFn?: 'sum' | 'mean';
  rawCode: string;
}

export interface SelectionBundle {
  id: string;
  mode: SelectionMode;
  pageUrl: string;
  pageTitle: string;
  sectionId?: string;
  sectionNumber?: string;
  sectionTitle: string;
  formulas: ExtractedFormula[];
  proseContext: string;
  codeSnippets: string[];
  detectedTensorOp?: DetectedTensorOp;
  createdAt: number;
}
