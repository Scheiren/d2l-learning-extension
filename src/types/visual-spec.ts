import { z } from 'zod';

export const VisualArchetypeSchema = z.enum([
  'scalar-function',
  'limit-secant',
  'optimization-sgd',
  'vector-geometry-norm',
  'probability-bayes',
  'tensor-structural',
  'autograd-graph',
  'symbolic-identity',
]);

export const StudioTabSchema = z.enum(['plot', 'explain', 'table', 'diagram']);

export const ParameterSpecSchema = z.object({
  name: z.string().min(1),
  labelLatex: z.string().min(1),
  defaultValue: z.number(),
  min: z.number(),
  max: z.number(),
  step: z.number().positive(),
  hintVi: z.string().optional(),
  hintEn: z.string().optional(),
});

export const ClarityMetaSchema = z.object({
  intuitionVi: z.string().min(1),
  intuitionEn: z.string().min(1),
  interactiveTipVi: z.string().min(1),
  interactiveTipEn: z.string().min(1),
  substitutionExpr: z.string().optional(),
  substitutionLabel: z.string().optional(),
  concreteSampleNoteVi: z.string().optional(),
  concreteSampleNoteEn: z.string().optional(),
});

export const PlotSeriesSpecSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  latex: z.string().min(1),
  mathExpr: z.string().min(1),
  color: z.string().min(1),
  isDerivative: z.boolean().optional(),
  dashed: z.boolean().optional(),
});

export const Vector2DConfigSchema = z.object({
  mode: z.enum(['dot-angle', 'lp-norm', 'eigenvector']),
  xParam: z.string().optional(),
  yParam: z.string().optional(),
  pParam: z.string().optional(),
  angleParam: z.string().optional(),
});

export const SgdConfigSchema = z.object({
  lossExpr: z.string().min(1),
  varName: z.string().min(1),
  startParam: z.string().min(1),
  lrParam: z.string().min(1),
  steps: z.number().int().min(3).max(20).default(8),
});

export const SecantConfigSchema = z.object({
  baseExpr: z.string().min(1),
  varName: z.string().min(1),
  x0Param: z.string().min(1),
  hParam: z.string().min(1),
});

export const BarChartModeSchema = z.object({
  mode: z.enum([
    'softmax-simplex',
    'bayes-diagnostic',
    'dtype-bits',
    'coin-lln',
    'attention-weights',
    'dropout-mask',
    'conv2d-output',
  ]),
});

export const PlotSpecSchema = z.object({
  kind: z.enum([
    '2d',
    'surface-3d',
    'secant-limit',
    'vector-2d',
    'sgd-trajectory',
    'bar-interactive',
  ]),
  xVar: z.string().min(1),
  xDomain: z.tuple([z.number(), z.number()]),
  xLabelVi: z.string().optional(),
  xLabelEn: z.string().optional(),
  yVar: z.string().optional(),
  yDomain: z.tuple([z.number(), z.number()]).optional(),
  yLabelVi: z.string().optional(),
  yLabelEn: z.string().optional(),
  series: z.array(PlotSeriesSpecSchema).min(1),
  probeVar: z.string().optional(),
  criticalPoints: z
    .array(
      z.object({
        x: z.number(),
        y: z.number(),
        label: z.string(),
      }),
    )
    .optional(),
  secantConfig: SecantConfigSchema.optional(),
  vector2dConfig: Vector2DConfigSchema.optional(),
  sgdConfig: SgdConfigSchema.optional(),
  barConfig: BarChartModeSchema.optional(),
});

export const SymbolRowSchema = z.object({
  symbolLatex: z.string().min(1),
  meaningVi: z.string().min(1),
  meaningEn: z.string().min(1),
  shapeOrDomain: z.string().min(1),
  codeEquiv: z.string().min(1),
  introducedInChapter: z.number().int().min(1).max(25).optional(),
});

export const ComparisonRowSchema = z.object({
  item: z.string().min(1),
  formulaLatex: z.string().min(1),
  rangeOrShape: z.string().min(1),
  keyPropertyVi: z.string().min(1),
  keyPropertyEn: z.string().min(1),
  dlUsageVi: z.string().min(1),
  dlUsageEn: z.string().min(1),
});

export const TableSpecSchema = z.object({
  evalPoints: z.array(z.number()),
  symbols: z.array(SymbolRowSchema),
  comparisons: z.array(ComparisonRowSchema).optional(),
});

export const TensorDiagramSpecSchema = z.object({
  operation: z.enum([
    'create',
    'reshape',
    'broadcast',
    'slice',
    'concat',
    'reduce',
    'transpose',
    'matmul',
    'inplace',
    'dataframe',
  ]),
  shapeA: z.array(z.number().int().positive()).min(1).max(3),
  shapeB: z.array(z.number().int().positive()).min(1).max(3).optional(),
  targetShape: z.array(z.number().int().positive()).min(1).max(3).optional(),
  operator: z.enum(['+', '-', '*', '/', '@']).optional(),
  sliceSpec: z.string().optional(),
  axis: z.number().int().min(0).max(2).optional(),
  keepdims: z.boolean().optional(),
  reduceFn: z.enum(['sum', 'mean']).optional(),
  captionVi: z.string(),
  captionEn: z.string(),
});

export const CompGraphSpecSchema = z.object({
  expression: z.string().min(1),
  primaryVar: z.string().min(1),
  captionVi: z.string(),
  captionEn: z.string(),
  allowDetachDemo: z.boolean().optional(),
});

export const MermaidDiagramSpecSchema = z.object({
  code: z.string().min(1),
  captionVi: z.string(),
  captionEn: z.string(),
});

export const DiagramSpecSchema = z.object({
  primaryDiagram: z.enum(['tensor', 'comp-graph', 'mermaid']),
  tensor: TensorDiagramSpecSchema.optional(),
  compGraph: CompGraphSpecSchema.optional(),
  mermaid: MermaidDiagramSpecSchema.optional(),
});

export const VisualSpecSchema = z.object({
  archetype: VisualArchetypeSchema.default('scalar-function'),
  availableTabs: z.array(StudioTabSchema).min(1).default(['plot', 'table', 'diagram']),
  primaryTab: StudioTabSchema.default('plot'),
  titleVi: z.string().min(1),
  titleEn: z.string().min(1),
  summaryVi: z.string().min(1),
  summaryEn: z.string().min(1),
  clarity: ClarityMetaSchema.optional(),
  sourceBadge: z.enum(['local-engine', 'd2l-preset', 'gemini-ai', 'ollama-ai']),
  parameters: z.array(ParameterSpecSchema),
  plot: PlotSpecSchema.optional(),
  table: TableSpecSchema,
  diagram: DiagramSpecSchema,
});

export type VisualArchetype = z.infer<typeof VisualArchetypeSchema>;
export type StudioTab = z.infer<typeof StudioTabSchema>;
export type ParameterSpec = z.infer<typeof ParameterSpecSchema>;
export type ClarityMeta = z.infer<typeof ClarityMetaSchema>;
export type PlotSeriesSpec = z.infer<typeof PlotSeriesSpecSchema>;
export type PlotSpec = z.infer<typeof PlotSpecSchema>;
export type SymbolRow = z.infer<typeof SymbolRowSchema>;
export type ComparisonRow = z.infer<typeof ComparisonRowSchema>;
export type TableSpec = z.infer<typeof TableSpecSchema>;
export type TensorDiagramSpec = z.infer<typeof TensorDiagramSpecSchema>;
export type CompGraphSpec = z.infer<typeof CompGraphSpecSchema>;
export type MermaidDiagramSpec = z.infer<typeof MermaidDiagramSpecSchema>;
export type DiagramSpec = z.infer<typeof DiagramSpecSchema>;
export type VisualSpec = z.infer<typeof VisualSpecSchema>;
