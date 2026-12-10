export type ProgrammingLanguage = 'java' | 'python' | 'qbasic';
export type ClassArchitecture = 'single' | 'inheritance' | 'multi-class';
export type AlgorithmMode = 'single' | 'separate';
export type TaskStatus = 'DONE' | 'PENDING';

export type StatusFieldKey =
  | 'question'
  | 'algorithm'
  | 'flowchart'
  | 'sourceCode'
  | 'vdt'
  | 'output'
  | 'comments';

export type IdeOutputFormat =
  | 'bluej'
  | 'eclipse'
  | 'vscode'
  | 'idle'
  | 'python-interactive'
  | 'qb64';

export type AlgoTier = 'low' | 'moderate' | 'high';

export interface ClassUnit {
  id: string;
  name: string;
  role: 'standalone' | 'superclass' | 'subclass' | 'helper';
  extendsClassName?: string;
}

export interface WorkspaceDataFile {
  id: string;
  name: string;
  content: string;
  origin: 'user' | 'program';
  updatedAt: string;
}

export interface ImportedImage {
  id: string;
  name: string;
  dataUrl: string;
  width?: number;
  height?: number;
  addedAt: string;
}

export interface VariableRow {
  id: string;
  name: string;
  dataType: string;
  scope: 'Global' | 'Field' | 'Constructor' | 'Method' | 'Loop' | 'Local';
  description: string;
}

export type ScratchBlockType =
  | 'start'
  | 'end'
  | 'input'
  | 'output'
  | 'declare'
  | 'set'
  | 'array'
  | 'process'
  | 'for'
  | 'while'
  | 'do-while'
  | 'if'
  | 'if-else'
  | 'function'
  | 'call'
  | 'return'
  | 'comment';

export interface ScratchBlock {
  id: string;
  type: ScratchBlockType;
  label: string;
  condition?: string;
  children?: ScratchBlock[];
  elseChildren?: ScratchBlock[];
}

export type FlowchartShape = 'oval' | 'parallelogram' | 'rect' | 'diamond' | 'subroutine';

export interface FlowchartNode {
  id: string;
  blockId: string;
  shape: FlowchartShape;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  nextIds: { to: string; edgeLabel?: string }[];
}

export interface ExecutedTranscriptSegment {
  kind: 'stdout' | 'stdin' | 'stderr' | 'system' | 'prompt';
  text: string;
}

export interface ExecutedOutputRecord {
  format: IdeOutputFormat;
  stdout: string;
  stderr: string;
  segments: ExecutedTranscriptSegment[];
  stdin: string;
  exitCode: number;
  durationMs: number;
  executedAt: string;
  engineLabel: string;
  entryClassName: string;
  awaitingInput?: boolean;
  inputHint?: string;
  touchedFiles?: string[];
  interactiveCommands?: string[];
}

export interface PrintExportSpecs {
  includeProgressIndex: boolean;
  includeQuestionImages: boolean;
  includeQuestionText: boolean;
  includeProgram: boolean;
  includeAlgorithm: boolean;
  includeFlowchart: boolean;
  includeVdt: boolean;
  includeOutputExecuted: boolean;
  includeOutputManual: boolean;
  includeOutputScreenshots: boolean;
  includeComments: boolean;
  excludedItemIds: string[];
}

export interface AutoDetectCompletionPrefs {
  enabled: boolean;
  vdt: boolean;
  output: boolean;
  comments: boolean;
}

export interface ProgramQuestionItem {
  id: string;
  slNo: number;
  language: ProgrammingLanguage;
  architecture: ClassArchitecture;
  classes: ClassUnit[];
  algorithmMode: AlgorithmMode;
  statuses: Record<StatusFieldKey, TaskStatus>;
  questionText: string;
  questionNotes: string;
  questionImages: ImportedImage[];
  sharedAlgorithm: string;
  sharedBlocks: ScratchBlock[];
  flowchartNodes: FlowchartNode[];
  outputText: string;
  outputImages: ImportedImage[];
  sampleInputText: string;
  commentsText: string;
  preferredOutputFormat?: IdeOutputFormat;
  executedOutput?: ExecutedOutputRecord | null;
  managedFiles?: WorkspaceDataFile[];
  terminalProjectName?: string;
  programsByClass: Record<string, string>;
  vdtByClass: Record<string, VariableRow[]>;
  algorithmsByClass: Record<string, string>;
  blocksByClass: Record<string, ScratchBlock[]>;
  updatedAt: string;
}

export interface PDMWorkspace {
  id: string;
  name: string;
  description: string;
  terminalUsername?: string;
  createdAt: string;
  updatedAt: string;
  activeItemId: string | null;
  items: ProgramQuestionItem[];
}

export interface NumberRandomSpec {
  count: number;
  numberKind: 'integer' | 'decimal';
  decimalPlaces: number;
  min: number;
  max: number;
  parity: 'any' | 'even' | 'odd';
  primality: 'any' | 'prime' | 'composite';
  power: 'any' | 'square' | 'cube';
  divisibleBy: number | null;
  commonDivisorOf: string;
  customCondition: string;
}

export interface StringRandomSpec {
  mode: 'specify' | 'words' | 'chars';
  count: number;
  specifiedValues: string;
  wordPool: string;
  minWords: number;
  maxWords: number;
  separator: string;
  caseMode: 'as-is' | 'upper' | 'lower' | 'title';
  charPool: string;
  minLength: number;
  maxLength: number;
}

export interface GeneratedTestCase {
  id: string;
  category: 'standard' | 'alternate' | 'min-edge' | 'max-edge' | 'invalid-guard' | 'random-valid';
  title: string;
  rationale: string;
  stdin: string;
  lastRunResult?: {
    exitCode: number;
    stdout: string;
    stderr: string;
    durationMs: number;
    passedExpectation: boolean;
  } | null;
}

export interface DetectedMethodInfo {
  id: string;
  className: string;
  name: string;
  isStatic: boolean;
  isConstructor: boolean;
  returnType: string;
  params: { name: string; type: string }[];
  isInternalHelper: boolean;
  selected: boolean;
}

export interface MainMethodAnalysis {
  language: ProgrammingLanguage;
  codeShape: 'raw-snippet' | 'missing-main' | 'has-main';
  targetClassName: string;
  constructors: DetectedMethodInfo[];
  methods: DetectedMethodInfo[];
  hasMainAlready: boolean;
  detectedIssues: string[];
}
