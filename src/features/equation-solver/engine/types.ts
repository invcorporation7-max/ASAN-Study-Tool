export type FormulaType = 'ALG' | 'GEO' | 'DIFF' | 'INT';
export type Subject = 'Physics' | 'Chemistry' | 'Mathematics';
export type ContextId = string;
export type StepCategory =
  | 'setup'
  | 'algebra'
  | 'geometry'
  | 'differentiation'
  | 'integration'
  | 'root'
  | 'evaluation'
  | 'rk4'
  | 'complex';

export interface StoredFormula {
  id: number;
  subject?: Subject;
  context: string;
  expr: string;
  type?: FormulaType;
  varDefs: Record<string, string>;
  enabled: boolean;
  notes?: string;
}

export interface SymbolMeaningOption {
  context: string;
  subject: Subject;
  meaning: string;
}

export interface AmbiguousSymbolInfo {
  symbol: string;
  detectedContext: string;
  detectedMeaning: string;
  isOverridden: boolean;
  options: SymbolMeaningOption[];
}

export interface QuerySymbolInfo {
  rawSymbol: string;
  canonicalSymbol: string;
  status: 'identified' | 'ambiguous' | 'unrecognized';
  detectedContext?: string;
  detectedMeaning: string;
  isOverridden: boolean;
  isAliasMapped: boolean;
  mappedAlias?: string;
  customMeaning?: string;
  options: SymbolMeaningOption[];
}

export type AstNode =
  | { type: 'num'; val: number }
  | { type: 'sym'; name: string }
  | { type: 'neg'; a: AstNode }
  | { type: 'fn'; name: string; arg: AstNode }
  | { type: 'bin'; op: '+' | '-' | '*' | '/' | '^'; l: AstNode; r: AstNode };

export interface Complex {
  re: number;
  im: number;
}

export interface CalculusSubStep {
  rule: string;
  expression: string;
  explanation: string;
}

export interface DerivationStep {
  id: number;
  category: StepCategory;
  context?: string;
  title: string;
  formula: string;
  result: string;
  explanation: string;
  subSteps?: CalculusSubStep[];
}

export interface CollisionEntry {
  meaning: string;
  contexts: string[];
}

export interface AutoDetectReason {
  context: string;
  matchedVars: string[];
  score: number;
}

export interface AutoDetectResult {
  contexts: string[];
  reasons: AutoDetectReason[];
  avoidedCollisions: string[];
}

export interface SolvedItem {
  symbol: string;
  valueText: string;
  numericValue?: number;
  complexValue?: Complex;
  expression?: string;
  meaning?: string;
  context?: string;
  unitSymbol?: string;
  unitCommonName?: string;
  fundamentalUnitExpr?: string;
  fundamentalValue?: number;
  siValue?: number;
  siUnitSymbol?: string;
  unitOptions?: string[];
  unitWarning?: string;
}

export type GeometryFigure =
  | { kind: 'point'; label: string; x: number; y: number; color?: string }
  | { kind: 'segment'; label: string; x1: number; y1: number; x2: number; y2: number; distance?: number }
  | { kind: 'line'; label: string; slope: number; intercept: number; equation: string }
  | { kind: 'circle'; label: string; h: number; k: number; r: number; equation: string }
  | { kind: 'implicit'; label: string; exprAst: AstNode; env: Record<string, number>; equation: string };

export interface TrajectorySeries {
  symbol: string;
  indep: string;
  points: Array<{ x: number; y: number }>;
}

export interface UsedConstantInfo {
  symbol: string;
  name: string;
  unit: string;
  defaultValue: number;
  activeValue?: number;
  isSymbolic: boolean;
  source: 'input' | 'override' | 'custom' | 'default';
}

export interface SolveResult {
  items: SolvedItem[];
  funcs: Record<string, AstNode>;
  knownNums: Record<string, number>;
  complexExprs: Record<string, AstNode>;
  indep: string;
  steps: DerivationStep[];
  trajectories: TrajectorySeries[];
  geometryFigures: GeometryFigure[];
  activeContextsUsed: string[];
  collisions: Record<string, CollisionEntry[]>;
  appliedAliases?: Record<string, string>;
  resolvedConflicts?: Record<string, { context: string; meaning: string; source: 'saved' | 'auto' }>;
  unmatchedSymbols?: string[];
  usedConstants?: UsedConstantInfo[];
  unitSystem?: 'SI' | 'CGS' | 'FPS';
  isComplexMode: boolean;
  isGeometryMode: boolean;
}

export interface CustomConstantDef {
  value: number;
  unit: string;
  name: string;
}

export interface SavedSymbolPreferences {
  contextBySymbol: Record<string, string>;
  aliasToCanonical: Record<string, string>;
  customMeaningBySymbol?: Record<string, string>;
  constantOverrides?: Record<string, number | 'symbolic'>;
  customConstants?: Record<string, CustomConstantDef>;
  preferredUnitSystem?: 'SI' | 'CGS' | 'FPS';
  outputUnitsBySymbol?: Record<string, string>;
  dismissOverlapBanner?: boolean;
}

export interface SolverPreset {
  id: string;
  label: string;
  subject: Subject;
  category: string;
  contexts: string[];
  input: string;
  output: string;
  complexPlotExpr?: string;
  description: string;
}

export interface PhysicalConstantDef {
  symbol: string;
  value: number;
  unit: string;
  name: string;
}

export type AppTab =
  | 'solver'
  | 'vault'
  | 'diagram'
  | 'blocks'
  | 'graph-vectors'
  | 'iupac-quiz'
  | 'jee-patterns'
  | 'multistep'
  | 'docs';

export type GraphMode = 'calculus' | 'complex' | 'geometry';
export type JeePatternTool =
  | 'stats'
  | 'biomed'
  | 'prob'
  | 'errors'
  | 'poly-num'
  | 'chem-eq'
  | 'conic'
  | 'matrix'
  | 'ionic'
  | 'limits';
