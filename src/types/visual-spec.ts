import { z } from 'zod';

export const ParameterSpecSchema = z.object({
  name: z.string().min(1),
  labelLatex: z.string().min(1),
  defaultValue: z.number(),
  min: z.number(),
  max: z.number(),
  step: z.number().positive(),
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

export const PlotSpecSchema = z.object({
  kind: z.enum(['2d', 'surface-3d']),
  xVar: z.string().min(1),
  xDomain: z.tuple([z.number(), z.number()]),
  yVar: z.string().optional(),
  yDomain: z.tuple([z.number(), z.number()]).optional(),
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
});

export const SymbolRowSchema = z.object({
  symbolLatex: z.string().min(1),
  meaningVi: z.string().min(1),
  meaningEn: z.string().min(1),
  shapeOrDomain: z.string().min(1),
  codeEquiv: z.string().min(1),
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
  operation: z.enum(['create', 'reshape', 'broadcast', 'slice', 'matmul']),
  shapeA: z.array(z.number().int().positive()).min(1).max(3),
  shapeB: z.array(z.number().int().positive()).min(1).max(3).optional(),
  targetShape: z.array(z.number().int().positive()).min(1).max(3).optional(),
  operator: z.enum(['+', '-', '*', '/', '@']).optional(),
  sliceSpec: z.string().optional(),
  captionVi: z.string(),
  captionEn: z.string(),
});

export const CompGraphSpecSchema = z.object({
  expression: z.string().min(1),
  primaryVar: z.string().min(1),
  captionVi: z.string(),
  captionEn: z.string(),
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
  titleVi: z.string().min(1),
  titleEn: z.string().min(1),
  summaryVi: z.string().min(1),
  summaryEn: z.string().min(1),
  sourceBadge: z.enum(['local-engine', 'd2l-preset', 'gemini-ai', 'ollama-ai']),
  parameters: z.array(ParameterSpecSchema),
  plot: PlotSpecSchema.optional(),
  table: TableSpecSchema,
  diagram: DiagramSpecSchema,
});

export type ParameterSpec = z.infer<typeof ParameterSpecSchema>;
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
