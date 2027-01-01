import type { CSSProperties } from 'react';

export type UieLanguage =
  | 'java'
  | 'python'
  | 'qbasic'
  | 'logic'
  | 'c'
  | 'cpp'
  | 'js';

export type UieArrangement = 'vertical' | 'horizontal' | 'grid';
export type UieArrayLayout = 'horizontal' | 'vertical' | 'grid';
export type UieDataType = 'int' | 'double' | 'String' | 'boolean';
export type UieFontSize = 'sm' | 'base' | 'lg';
export type UieContainerGap = 'tight' | 'normal' | 'loose';
export type UieChartType = 'bar' | 'line' | 'area' | 'pie';

export type UieComponentKind =
  | 'Label'
  | 'TextBox'
  | 'Dropdown'
  | 'Button'
  | 'ResetButton'
  | 'FloatingButton'
  | 'CheckBox'
  | 'Switch'
  | 'ResultDisplay'
  | 'Graph'
  | 'Modal'
  | 'Toast'
  | 'LoadingSpinner'
  | 'ArrayInput'
  | 'ArrayOutput'
  | 'MatrixInput'
  | 'MatrixOutput'
  | 'VerticalArrangement'
  | 'HorizontalArrangement'
  | 'GridArrangement';

export type UieActionMode =
  | 'percentage'
  | 'sum'
  | 'average'
  | 'arrayStats'
  | 'arraySort'
  | 'matrixTranspose'
  | 'matrixRowSum'
  | 'matrixScale'
  | 'concat'
  | 'logic';

export interface UieComponentItem {
  id: string;
  kind: UieComponentKind;
  name: string;
  label: string;
  /** Optional Font Awesome 5 icon class for buttons/labels (e.g. "fas fa-play") */
  faIcon?: string;
  placeholder: string;
  dataType: UieDataType;
  /** Dropdown options */
  options?: string[];
  /** Graph configuration */
  chartType?: UieChartType;
  chartLabels?: string[];
  chartData?: number[];
  /** Choose 'manual' to plot chartData values directly or 'array' to auto-link ArrayInput */
  chartDataSource?: 'manual' | 'array';
  /** Modal configuration */
  modalTitle?: string;
  modalBody?: string;
  /** Spinner size */
  spinnerSize?: 'sm' | 'md' | 'lg';
  /** Optional 1D array length (for ArrayInput / ArrayOutput) */
  arrayLength?: number;
  arrayLayout?: UieArrayLayout;
  arrayCols?: number;
  arrayPlaceholders?: string[];
  /** Optional 2D matrix dimensions (for MatrixInput / MatrixOutput) */
  matrixRows?: number;
  matrixCols?: number;
  matrixPlaceholders?: string[][];
  /** Nested container properties */
  containerCols?: number;
  containerGap?: UieContainerGap;
  children?: UieComponentItem[];
  /** Pre-filled user input or displayed content value */
  value?: string;
  /** Optional target page route or name for button/link redirect via asan.redirect */
  navigateToPage?: string;
  /** DOM-like visual & behavioral properties */
  textColor?: string;
  bgColor?: string;
  visible?: boolean;
  enabled?: boolean;
  fontSize?: UieFontSize;
}

export interface UiePage {
  id: string;
  name: string;
  route: string;
  components: UieComponentItem[];
}

export type UieLinkVarType =
  | 'int'
  | 'double'
  | 'boolean'
  | 'String'
  | 'int[]'
  | 'double[]'
  | 'String[]';

export type UieLinkProp =
  | 'value'
  | 'text'
  | 'label'
  | 'options'
  | 'data'
  | 'visible'
  | 'enabled'
  | 'textColor'
  | 'bgColor';

export type UieLinkDirection = 'two-way' | 'input' | 'output';

export interface UieVarLink {
  id: string;
  varName: string;
  varType: UieLinkVarType;
  initialValue: string;
  componentName: string;
  property: UieLinkProp;
  direction: UieLinkDirection;
}

export interface UieComponentOverride {
  text?: string;
  textColor?: string;
  bgColor?: string;
  visible?: boolean;
  enabled?: boolean;
  fontSize?: UieFontSize;
}

export interface UieLiveState {
  textValues: Record<string, string>;
  checkValues: Record<string, boolean>;
  arrayValues: Record<string, string[]>;
  matrixValues: Record<string, string[][]>;
  outputArrays: Record<string, string[]>;
  outputMatrices: Record<string, string[][]>;
  /** Runtime-replaceable option lists for Dropdown widgets via setOptions(array) */
  dropdownOptions: Record<string, string[]>;
  /** Runtime-replaceable chart data & labels via setData(arr) / setLabels(arr) / asan.output.setChart(...) */
  chartData: Record<string, number[]>;
  chartLabels: Record<string, string[]>;
  /** Live values for variables bound with asan.link.Link */
  linkedVars: Record<string, string>;
  /** Current route & history for asan.redirect */
  activePageRoute?: string;
  pageHistory?: string[];
  openModals: Record<string, boolean>;
  overrides: Record<string, UieComponentOverride>;
  outputText: string;
  exceptionText: string | null;
  toastText: string | null;
  timerTick?: number;
  /** Optional redirect emitted by script execution */
  pendingRedirect?: string | null;
  pendingBack?: boolean;
}

export interface UieSyncSnapshot {
  appName: string;
  packageName?: string;
  version?: string;
  language: UieLanguage;
  arrangement: UieArrangement;
  gridCols: number;
  actionMode: UieActionMode;
  components: UieComponentItem[];
  pages?: UiePage[];
  activePageId?: string;
  customCss?: string;
  live: UieLiveState;
  updatedAt: number;
  lastActor?: 'host' | 'mobile';
}

export interface UieRemoteEvent {
  type:
    | 'text'
    | 'check'
    | 'array_cell'
    | 'matrix_cell'
    | 'button_click'
    | 'open_modal'
    | 'close_modal'
    | 'navigate'
    | 'reset';
  name?: string;
  value?: string | boolean;
  route?: string;
  row?: number;
  col?: number;
  index?: number;
  sentAt: number;
}

export const LANGUAGE_META: { id: UieLanguage; label: string; ext: string }[] = [
  { id: 'java', label: 'Java', ext: '.java' },
  { id: 'python', label: 'Python', ext: '.py' },
  { id: 'qbasic', label: 'QBasic', ext: '.bas' },
  { id: 'logic', label: 'Propositional Logic', ext: '.logic' },
  { id: 'c', label: 'C', ext: '.c' },
  { id: 'cpp', label: 'C++', ext: '.cpp' },
  { id: 'js', label: 'JavaScript', ext: '.js' },
];

export const ACTION_META: { id: UieActionMode; label: string; hint: string }[] = [
  { id: 'percentage', label: 'Percentage (A / B × 100)', hint: 'Uses first 2 TextBoxes' },
  { id: 'sum', label: 'Sum TextBoxes', hint: 'Adds all TextBox numbers' },
  { id: 'average', label: 'Average TextBoxes', hint: 'Mean of all TextBox numbers' },
  { id: 'arrayStats', label: 'Array Stats (Sum, Avg, Min, Max)', hint: 'Reads ArrayInput → ArrayOutput' },
  { id: 'arraySort', label: 'Sort Array (Ascending)', hint: 'Normal sort → ArrayOutput' },
  { id: 'matrixTranspose', label: 'Matrix Transpose (Aᵀ)', hint: 'Rows become cols → MatrixOutput' },
  { id: 'matrixRowSum', label: 'Matrix Row Sums', hint: 'Each row sum → ArrayOutput' },
  { id: 'matrixScale', label: 'Scale Matrix (× factor)', hint: 'Multiplies matrix by first TextBox' },
  { id: 'concat', label: 'Concatenate Text', hint: 'Joins TextBoxes into one string' },
  { id: 'logic', label: 'Propositional AND', hint: 'Evaluates all booleans with ∧' },
];

export const PALETTE_ITEMS: {
  kind: UieComponentKind;
  label: string;
  hint: string;
  group: 'core' | 'layout' | 'data' | 'feedback';
}[] = [
  { kind: 'Label', label: 'Label', hint: 'Heading or live status text', group: 'core' },
  { kind: 'TextBox', label: 'TextBox', hint: 'Named scalar input (getInput)', group: 'core' },
  { kind: 'Dropdown', label: 'Dropdown', hint: 'Option selector (getInput)', group: 'core' },
  { kind: 'CheckBox', label: 'CheckBox', hint: 'Boolean flag (getBool)', group: 'core' },
  { kind: 'Switch', label: 'Switch (On/Off)', hint: 'Toggle switch (getBool)', group: 'core' },
  { kind: 'Button', label: 'Button', hint: 'Triggers asyn/await handler', group: 'core' },
  { kind: 'ResetButton', label: 'Reset Button', hint: 'Clears live inputs & outputs', group: 'core' },
  { kind: 'FloatingButton', label: 'Floating Button (FAB)', hint: 'Corner action button on mobile', group: 'core' },
  { kind: 'VerticalArrangement', label: 'Vertical Arrangement', hint: 'Nested column container', group: 'layout' },
  { kind: 'HorizontalArrangement', label: 'Horizontal Arrangement', hint: 'Nested row with col count', group: 'layout' },
  { kind: 'GridArrangement', label: 'Grid Arrangement', hint: 'Nested multi-column grid', group: 'layout' },
  { kind: 'Graph', label: 'Graph / Chart', hint: 'Bar, Line, Area, or Pie chart', group: 'data' },
  { kind: 'ArrayInput', label: 'Array Input (1D)', hint: 'Cell arrangement with placeholders', group: 'data' },
  { kind: 'ArrayOutput', label: 'Array Output (1D)', hint: 'Displays computed array values', group: 'data' },
  { kind: 'MatrixInput', label: 'Matrix Input (2D)', hint: 'Rows × Cols grid with placeholders', group: 'data' },
  { kind: 'MatrixOutput', label: 'Matrix Output (2D)', hint: 'Displays computed 2D matrix', group: 'data' },
  { kind: 'ResultDisplay', label: 'Result Display', hint: 'Primary output banner', group: 'feedback' },
  { kind: 'LoadingSpinner', label: 'Loading Circle', hint: 'Animated progress indicator', group: 'feedback' },
  { kind: 'Modal', label: 'Modal Dialog', hint: 'Popup dialog trigger & overlay', group: 'feedback' },
  { kind: 'Toast', label: 'Toast Banner', hint: 'Brief status notification', group: 'feedback' },
];

export const DEFAULT_CUSTOM_CSS = `/* styles.css — Customize any UIE component safely by #name or .asan-Kind */
#headingLbl {
  color: #1d4ed8;
  font-weight: 800;
  letter-spacing: -0.02em;
}

#computeBtn {
  border-radius: 14px;
  font-weight: 700;
  box-shadow: 0 6px 14px rgba(37, 99, 235, 0.25);
}

.asan-ResultDisplay {
  border-radius: 12px;
  border: 1px solid #bfdbfe;
}`;

export const COMMON_FA5_ICONS: Array<{ cls: string; label: string }> = [
  { cls: 'fas fa-play', label: 'Play' },
  { cls: 'fas fa-calculator', label: 'Calc' },
  { cls: 'fas fa-chart-bar', label: 'Chart' },
  { cls: 'fas fa-sync-alt', label: 'Sync' },
  { cls: 'fas fa-redo', label: 'Reset' },
  { cls: 'fas fa-plus', label: 'Plus' },
  { cls: 'fas fa-check', label: 'Check' },
  { cls: 'fas fa-times', label: 'Close' },
  { cls: 'fas fa-home', label: 'Home' },
  { cls: 'fas fa-star', label: 'Star' },
  { cls: 'fas fa-heart', label: 'Heart' },
  { cls: 'fas fa-bell', label: 'Bell' },
  { cls: 'fas fa-cog', label: 'Gear' },
  { cls: 'fas fa-info-circle', label: 'Info' },
  { cls: 'fas fa-download', label: 'Save' },
  { cls: 'fas fa-bolt', label: 'Bolt' },
];

export const DEFAULT_DOM_SCRIPT = `// Use normal Java primitive arrays (int[], double[], String[]) with { ... }
int[] marks = {82, 91, 76, 95};
String[] labels = {"T1", "T2", "T3", "T4"};
String[] subjects = {"Maths", "Physics", "Chemistry", "CS"};
scoreGraph.setLabels(labels);
scoreGraph.setData(marks);
subjectPick.setOptions(subjects);
resultView.setColor("#0f172a");
headingLbl.setText("Computation Complete");`;

const ALLOWED_CSS_MAP: Record<string, keyof CSSProperties> = {
  color: 'color',
  background: 'background',
  'background-color': 'backgroundColor',
  'border-radius': 'borderRadius',
  border: 'border',
  padding: 'padding',
  margin: 'margin',
  'font-size': 'fontSize',
  'font-weight': 'fontWeight',
  'letter-spacing': 'letterSpacing',
  opacity: 'opacity',
  'box-shadow': 'boxShadow',
  'text-align': 'textAlign',
};

/**
 * Safe CSS parser converting `#widgetName { ... }` and `.asan-Kind { ... }`
 * rules into whitelisted React CSSProperties objects (no raw HTML/CSS injection).
 */
export function parseSafeCustomCss(cssText: string): {
  byName: Record<string, CSSProperties>;
  byKind: Record<string, CSSProperties>;
} {
  const byName: Record<string, CSSProperties> = {};
  const byKind: Record<string, CSSProperties> = {};
  if (!cssText.trim()) return { byName, byKind };

  const cleaned = cssText.replace(/\/\*[\s\S]*?\*\//g, '');
  const ruleRe = /([#.][a-zA-Z0-9_-]+)\s*\{([^}]*)\}/g;
  let match: RegExpExecArray | null;
  while ((match = ruleRe.exec(cleaned)) !== null) {
    const selector = match[1].trim();
    const body = match[2];
    const style: CSSProperties = {};
    for (const decl of body.split(';')) {
      const idx = decl.indexOf(':');
      if (idx <= 0) continue;
      const rawProp = decl.slice(0, idx).trim().toLowerCase();
      const rawVal = decl.slice(idx + 1).trim();
      const jsProp = ALLOWED_CSS_MAP[rawProp];
      if (!jsProp || !rawVal) continue;
      if (/url\s*\(|expression\s*\(|javascript:/i.test(rawVal)) continue;
      (style as Record<string, string>)[jsProp] = rawVal;
    }
    if (selector.startsWith('#')) {
      const name = selector.slice(1);
      byName[name] = { ...(byName[name] || {}), ...style };
    } else if (selector.startsWith('.asan-')) {
      const kind = selector.slice(6);
      byKind[kind] = { ...(byKind[kind] || {}), ...style };
    }
  }
  return { byName, byKind };
}

export function isContainerKind(kind: UieComponentKind): boolean {
  return (
    kind === 'VerticalArrangement' ||
    kind === 'HorizontalArrangement' ||
    kind === 'GridArrangement'
  );
}

export function flattenComponents(items: UieComponentItem[]): UieComponentItem[] {
  const out: UieComponentItem[] = [];
  for (const item of items) {
    out.push(item);
    if (item.children?.length) {
      out.push(...flattenComponents(item.children));
    }
  }
  return out;
}

export function findComponentById(
  items: UieComponentItem[],
  id: string
): UieComponentItem | null {
  for (const item of items) {
    if (item.id === id) return item;
    if (item.children?.length) {
      const found = findComponentById(item.children, id);
      if (found) return found;
    }
  }
  return null;
}

export function containsDescendant(
  root: UieComponentItem,
  targetId: string
): boolean {
  if (!root.children?.length) return false;
  for (const child of root.children) {
    if (child.id === targetId || containsDescendant(child, targetId)) {
      return true;
    }
  }
  return false;
}

export function updateComponentInTree(
  items: UieComponentItem[],
  id: string,
  patch: Partial<UieComponentItem>
): UieComponentItem[] {
  return items.map((item) => {
    if (item.id === id) return { ...item, ...patch };
    if (item.children?.length) {
      return { ...item, children: updateComponentInTree(item.children, id, patch) };
    }
    return item;
  });
}

export function removeComponentInTree(
  items: UieComponentItem[],
  id: string
): { next: UieComponentItem[]; removed: UieComponentItem | null } {
  let removed: UieComponentItem | null = null;
  const next: UieComponentItem[] = [];
  for (const item of items) {
    if (item.id === id) {
      removed = item;
      continue;
    }
    if (item.children?.length) {
      const res = removeComponentInTree(item.children, id);
      if (res.removed) removed = res.removed;
      next.push({ ...item, children: res.next });
    } else {
      next.push(item);
    }
  }
  return { next, removed };
}

export function insertComponentInTree(
  items: UieComponentItem[],
  parentId: string | null,
  newItem: UieComponentItem,
  insertIndex?: number
): UieComponentItem[] {
  if (parentId === null) {
    const copy = [...items];
    if (insertIndex === undefined || insertIndex < 0 || insertIndex > copy.length) {
      copy.push(newItem);
    } else {
      copy.splice(insertIndex, 0, newItem);
    }
    return copy;
  }
  return items.map((item) => {
    if (item.id === parentId && isContainerKind(item.kind)) {
      const children = [...(item.children || [])];
      if (insertIndex === undefined || insertIndex < 0 || insertIndex > children.length) {
        children.push(newItem);
      } else {
        children.splice(insertIndex, 0, newItem);
      }
      return { ...item, children };
    }
    if (item.children?.length) {
      return {
        ...item,
        children: insertComponentInTree(item.children, parentId, newItem, insertIndex),
      };
    }
    return item;
  });
}

export function moveComponentInTree(
  items: UieComponentItem[],
  sourceId: string,
  targetParentId: string | null,
  targetIndex?: number
): UieComponentItem[] {
  if (sourceId === targetParentId) return items;
  const sourceNode = findComponentById(items, sourceId);
  if (!sourceNode) return items;
  if (targetParentId && containsDescendant(sourceNode, targetParentId)) {
    return items;
  }
  const { next, removed } = removeComponentInTree(items, sourceId);
  if (!removed) return items;
  return insertComponentInTree(next, targetParentId, removed, targetIndex);
}

export const INITIAL_COMPONENTS: UieComponentItem[] = [
  {
    id: 'c-1',
    kind: 'Label',
    name: 'headingLbl',
    label: 'Marks & Matrix Lab',
    placeholder: '',
    dataType: 'String',
    fontSize: 'lg',
    visible: true,
    enabled: true,
  },
  {
    id: 'c-row-1',
    kind: 'HorizontalArrangement',
    name: 'topInputsRow',
    label: 'Top Inputs Row',
    placeholder: '',
    dataType: 'String',
    containerCols: 2,
    containerGap: 'normal',
    visible: true,
    enabled: true,
    children: [
      {
        id: 'c-2',
        kind: 'TextBox',
        name: 'scaleFactor',
        label: 'Scale / Divisor',
        placeholder: '2',
        dataType: 'double',
        visible: true,
        enabled: true,
      },
      {
        id: 'c-drop',
        kind: 'Dropdown',
        name: 'subjectPick',
        label: 'Subject',
        placeholder: 'Physics',
        options: ['Physics', 'Chemistry', 'Maths', 'Computer'],
        dataType: 'String',
        visible: true,
        enabled: true,
      },
    ],
  },
  {
    id: 'c-sw',
    kind: 'Switch',
    name: 'autoMode',
    label: 'Live Auto-Refresh Mode',
    placeholder: '',
    dataType: 'boolean',
    visible: true,
    enabled: true,
  },
  {
    id: 'c-3',
    kind: 'ArrayInput',
    name: 'scoresArr',
    label: 'Scores Array (1D)',
    placeholder: '',
    dataType: 'double',
    arrayLength: 4,
    arrayLayout: 'grid',
    arrayCols: 2,
    arrayPlaceholders: ['82', '91', '76', '95'],
    visible: true,
    enabled: true,
  },
  {
    id: 'c-graph',
    kind: 'Graph',
    name: 'scoreGraph',
    label: 'Scores Live Chart',
    placeholder: '',
    dataType: 'double',
    chartType: 'bar',
    chartLabels: ['T1', 'T2', 'T3', 'T4'],
    chartData: [82, 91, 76, 95],
    visible: true,
    enabled: true,
  },
  {
    id: 'c-btn-row',
    kind: 'HorizontalArrangement',
    name: 'btnRow',
    label: 'Action Row',
    placeholder: '',
    dataType: 'String',
    containerCols: 2,
    containerGap: 'tight',
    visible: true,
    enabled: true,
    children: [
      {
        id: 'c-5',
        kind: 'Button',
        name: 'computeBtn',
        label: 'Run Program',
        placeholder: '',
        dataType: 'String',
        bgColor: '#2563eb',
        textColor: '#ffffff',
        visible: true,
        enabled: true,
      },
      {
        id: 'c-reset',
        kind: 'ResetButton',
        name: 'resetBtn',
        label: 'Reset',
        placeholder: '',
        dataType: 'String',
        visible: true,
        enabled: true,
      },
    ],
  },
  {
    id: 'c-6',
    kind: 'ResultDisplay',
    name: 'resultView',
    label: 'Result Display',
    placeholder: '',
    dataType: 'String',
    visible: true,
    enabled: true,
  },
  {
    id: 'c-7',
    kind: 'ArrayOutput',
    name: 'arrOut',
    label: 'Array Output',
    placeholder: '',
    dataType: 'double',
    arrayLength: 4,
    arrayLayout: 'horizontal',
    arrayCols: 4,
    visible: true,
    enabled: true,
  },
];

export function createInitialLiveState(): UieLiveState {
  return {
    textValues: {},
    checkValues: {},
    arrayValues: {},
    matrixValues: {},
    outputArrays: {},
    outputMatrices: {},
    dropdownOptions: {},
    chartData: {},
    chartLabels: {},
    linkedVars: {},
    activePageRoute: '/home',
    pageHistory: [],
    openModals: {},
    overrides: {},
    outputText: 'Tap Run Program to execute with separate Asyn & Await controllers.',
    exceptionText: null,
    toastText: null,
    timerTick: 0,
    pendingRedirect: null,
    pendingBack: false,
  };
}

export function createInitialPages(): UiePage[] {
  return [
    {
      id: 'page-home',
      name: 'Home',
      route: '/home',
      components: INITIAL_COMPONENTS,
    },
    {
      id: 'page-details',
      name: 'Details',
      route: '/details',
      components: [
        {
          id: 'p2-title',
          kind: 'Label',
          name: 'detailsHeading',
          label: 'Details Page',
          value: 'Details Page',
          placeholder: '',
          dataType: 'String',
          fontSize: 'lg',
          visible: true,
          enabled: true,
        },
        {
          id: 'p2-back',
          kind: 'Button',
          name: 'backHomeBtn',
          label: 'Back to Home',
          faIcon: 'fas fa-home',
          navigateToPage: '/home',
          placeholder: '',
          dataType: 'String',
          bgColor: '#0f172a',
          textColor: '#ffffff',
          visible: true,
          enabled: true,
        },
      ],
    },
  ];
}

export const INITIAL_LINKS: UieVarLink[] = [
  {
    id: 'lnk-title',
    varName: 'pageTitle',
    varType: 'String',
    initialValue: 'Marks & Matrix Lab',
    componentName: 'headingLbl',
    property: 'text',
    direction: 'output',
  },
  {
    id: 'lnk-marks',
    varName: 'marksArr',
    varType: 'double[]',
    initialValue: '82, 91, 76, 95',
    componentName: 'scoresArr',
    property: 'value',
    direction: 'two-way',
  },
  {
    id: 'lnk-graph',
    varName: 'marksArr',
    varType: 'double[]',
    initialValue: '82, 91, 76, 95',
    componentName: 'scoreGraph',
    property: 'data',
    direction: 'output',
  },
];

/**
 * Propagates a single variable value change to all bound UI components
 * with direction 'output' or 'two-way'.
 */
export function applyVarValueToLive(
  live: UieLiveState,
  links: UieVarLink[],
  varName: string,
  rawValue: string
): UieLiveState {
  const nextLinkedVars = { ...(live.linkedVars || {}), [varName]: rawValue };
  const nextTextValues = { ...live.textValues };
  const nextCheckValues = { ...live.checkValues };
  const nextArrayValues = { ...live.arrayValues };
  const nextOutputArrays = { ...live.outputArrays };
  const nextDropdownOptions = { ...(live.dropdownOptions || {}) };
  const nextChartData = { ...(live.chartData || {}) };
  const nextOverrides: Record<string, UieComponentOverride> = { ...live.overrides };

  const asList = () =>
    rawValue
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s !== '');

  for (const link of links) {
    if (link.varName !== varName) continue;
    if (link.direction === 'input') continue;
    const prevOv = nextOverrides[link.componentName] || {};

    if (link.property === 'text' || link.property === 'label') {
      nextOverrides[link.componentName] = { ...prevOv, text: rawValue };
    } else if (link.property === 'value') {
      if (link.varType.endsWith('[]')) {
        const list = asList();
        nextArrayValues[link.componentName] = list;
        nextOutputArrays[link.componentName] = list;
      } else if (link.varType === 'boolean') {
        nextCheckValues[link.componentName] = ['true', '1', 'yes', 'on'].includes(
          rawValue.trim().toLowerCase()
        );
      } else {
        nextTextValues[link.componentName] = rawValue;
        nextOverrides[link.componentName] = { ...prevOv, text: rawValue };
      }
    } else if (link.property === 'options') {
      const list = asList();
      if (list.length > 0) nextDropdownOptions[link.componentName] = list;
    } else if (link.property === 'data') {
      const nums = asList().map(Number).filter(Number.isFinite);
      if (nums.length > 0) nextChartData[link.componentName] = nums;
    } else if (link.property === 'visible') {
      nextOverrides[link.componentName] = {
        ...prevOv,
        visible: !['false', '0', 'no', 'off'].includes(rawValue.trim().toLowerCase()),
      };
    } else if (link.property === 'enabled') {
      nextOverrides[link.componentName] = {
        ...prevOv,
        enabled: !['false', '0', 'no', 'off'].includes(rawValue.trim().toLowerCase()),
      };
    } else if (link.property === 'textColor') {
      nextOverrides[link.componentName] = { ...prevOv, textColor: rawValue };
    } else if (link.property === 'bgColor') {
      nextOverrides[link.componentName] = { ...prevOv, bgColor: rawValue };
    }
  }

  return {
    ...live,
    linkedVars: nextLinkedVars,
    textValues: nextTextValues,
    checkValues: nextCheckValues,
    arrayValues: nextArrayValues,
    outputArrays: nextOutputArrays,
    dropdownOptions: nextDropdownOptions,
    chartData: nextChartData,
    overrides: nextOverrides,
  };
}

/**
 * When a user alters an input UI component, updates all linked variables
 * bound with direction 'input' or 'two-way', and cascades changes to any
 * bound output components sharing the same varName.
 */
export function syncFromComponentInput(
  live: UieLiveState,
  links: UieVarLink[],
  componentName: string,
  newValue: string
): UieLiveState {
  const matching = links.filter(
    (l) => l.componentName === componentName && l.direction !== 'output'
  );
  if (matching.length === 0) return live;
  let next = live;
  for (const link of matching) {
    next = applyVarValueToLive(next, links, link.varName, newValue);
  }
  return next;
}

/**
 * Applies initial values of all links onto a fresh live state.
 */
export function seedLiveFromLinks(
  baseLive: UieLiveState,
  links: UieVarLink[]
): UieLiveState {
  let next = baseLive;
  const seen = new Set<string>();
  for (const link of links) {
    if (seen.has(link.varName)) continue;
    seen.add(link.varName);
    if (link.initialValue !== undefined && link.initialValue !== '') {
      next = applyVarValueToLive(next, links, link.varName, link.initialValue);
    }
  }
  return next;
}

export function safeIdent(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_]/g, '');
  if (!cleaned) return 'field';
  return /^[0-9]/.test(cleaned) ? `v_${cleaned}` : cleaned;
}

export function getEffectiveArrayLength(c: UieComponentItem): number {
  return Math.max(1, Math.min(12, Math.round(c.arrayLength ?? 4)));
}

export function getEffectiveMatrixDims(c: UieComponentItem): { rows: number; cols: number } {
  return {
    rows: Math.max(1, Math.min(6, Math.round(c.matrixRows ?? 2))),
    cols: Math.max(1, Math.min(6, Math.round(c.matrixCols ?? 2))),
  };
}

export function getArrayCellPlaceholder(c: UieComponentItem, index: number): string {
  const list = c.arrayPlaceholders;
  if (list && list[index] !== undefined && list[index] !== '') return list[index];
  return `${c.name}[${index}]`;
}

export function getMatrixCellPlaceholder(c: UieComponentItem, row: number, col: number): string {
  const grid = c.matrixPlaceholders;
  if (grid && grid[row] && grid[row][col] !== undefined && grid[row][col] !== '') {
    return grid[row][col];
  }
  return `${c.name}[${row}][${col}]`;
}

export function resolveArrayRawValues(comp: UieComponentItem, live: UieLiveState): string[] {
  const len = getEffectiveArrayLength(comp);
  const entered = live.arrayValues[comp.name] || [];
  return Array.from({ length: len }, (_, i) => {
    const val = entered[i];
    if (val !== undefined && val !== '') return val.trim();
    const ph = comp.arrayPlaceholders?.[i];
    return ph !== undefined ? String(ph).trim() : '';
  });
}

export function resolveMatrixRawValues(comp: UieComponentItem, live: UieLiveState): string[][] {
  const { rows, cols } = getEffectiveMatrixDims(comp);
  const entered = live.matrixValues[comp.name] || [];
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      const val = entered[r]?.[c];
      if (val !== undefined && val !== '') return val.trim();
      const ph = comp.matrixPlaceholders?.[r]?.[c];
      return ph !== undefined ? String(ph).trim() : '';
    })
  );
}

function parseStrictNumber(raw: string, dataType: UieDataType, label: string): number {
  if (raw === '') {
    throw new Error(`asan.except.EmptyFieldException: "${label}" has no value or placeholder.`);
  }
  if (dataType === 'int') {
    if (!/^-?\d+$/.test(raw)) {
      throw new Error(`asan.except.InputTypeException: "${label}" expected int, got "${raw}".`);
    }
    return parseInt(raw, 10);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`asan.except.InputTypeException: "${label}" expected number, got "${raw}".`);
  }
  return n;
}

function splitArrayLiteral(raw: string): string[] {
  const inner = raw.trim().replace(/^[\[{]|[\]}]$/g, '');
  if (!inner.trim()) return [];
  return inner
    .split(',')
    .map((s) => s.trim().replace(/^["'`]|["'`]$/g, ''))
    .filter((s) => s !== '');
}

function applySafeDomScript(
  script: string,
  allComponents: UieComponentItem[],
  nextOverrides: Record<string, UieComponentOverride>,
  nextDropdownOptions: Record<string, string[]>,
  nextChartData: Record<string, number[]>,
  nextChartLabels: Record<string, string[]>,
  nextLinkedVars: Record<string, string>,
  live: UieLiveState,
  fallbackToast: { text: string | null },
  redirectOut: { target: string | null; back: boolean }
) {
  const validNames = new Set(allComponents.map((c) => c.name));
  const numericVars: Record<string, number[]> = {};
  const stringVars: Record<string, string[]> = {};

  const resolveStringArray = (argRaw: string): string[] | null => {
    const arg = argRaw.trim();
    if (arg.startsWith('{') && arg.endsWith('}')) return splitArrayLiteral(arg);
    if (arg.startsWith('[') && arg.endsWith(']')) return splitArrayLiteral(arg);
    const javaNewMatch = arg.match(/^new\s+\w+\[\]\s*\{([^}]*)\}$/);
    if (javaNewMatch) return splitArrayLiteral(`{${javaNewMatch[1]}}`);
    if (stringVars[arg]) return stringVars[arg];
    if (numericVars[arg]) return numericVars[arg].map(String);
    const refArr = allComponents.find(
      (c) => c.name === arg && (c.kind === 'ArrayInput' || c.kind === 'ArrayOutput')
    );
    if (refArr) {
      const vals =
        refArr.kind === 'ArrayOutput'
          ? live.outputArrays[refArr.name] || []
          : resolveArrayRawValues(refArr, live).filter(Boolean);
      return vals.length > 0 ? vals : null;
    }
    return null;
  };

  const resolveNumberArray = (argRaw: string): number[] | null => {
    const arg = argRaw.trim();
    if (arg.startsWith('{') && arg.endsWith('}')) {
      const nums = splitArrayLiteral(arg).map(Number).filter(Number.isFinite);
      return nums.length > 0 ? nums : null;
    }
    if (arg.startsWith('[') && arg.endsWith(']')) {
      const nums = splitArrayLiteral(arg).map(Number).filter(Number.isFinite);
      return nums.length > 0 ? nums : null;
    }
    const javaNewMatch = arg.match(/^new\s+\w+\[\]\s*\{([^}]*)\}$/);
    if (javaNewMatch) {
      const nums = splitArrayLiteral(`{${javaNewMatch[1]}}`).map(Number).filter(Number.isFinite);
      return nums.length > 0 ? nums : null;
    }
    if (numericVars[arg]) return numericVars[arg];
    const refArr = allComponents.find(
      (c) => c.name === arg && (c.kind === 'ArrayInput' || c.kind === 'ArrayOutput')
    );
    if (refArr) {
      const vals =
        refArr.kind === 'ArrayOutput'
          ? live.outputArrays[refArr.name] || []
          : resolveArrayRawValues(refArr, live);
      const nums = vals.map(Number).filter(Number.isFinite);
      return nums.length > 0 ? nums : null;
    }
    // Inline numeric arguments: setData(10, 20, 30)
    if (arg.includes(',')) {
      const nums = arg.split(',').map((s) => Number(s.trim())).filter(Number.isFinite);
      if (nums.length > 0) return nums;
    }
    return null;
  };

  const lines = script.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim().replace(/;$/, '');
    if (
      !line ||
      line.startsWith('//') ||
      line.startsWith('#') ||
      line.startsWith("'") ||
      /^(?:Delay|Asyn|Await|ArrayUtil|MatrixUtil|TypeConverter|Timer)\s+\w+\s*=/.test(line) ||
      /^(?:await\s+)?(?:asan\.util\.)?[a-zA-Z_]\w*\.(ms|seconds|wait)\(/.test(line)
    ) {
      continue;
    }

    // Parse Java / C / C++ primitive array declarations:
    // e.g. `int[] marks = {80, 92, 74};`, `static double marks[] = new double[]{1.2, 3.4};`, `String[] labels = {"A","B"};`
    const typedArrMatch = line.match(
      /^(?:(?:public|private|protected|static|final|const)\s+)*(int|double|float|long|short|byte|String|char)(?:\[\])?\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\[\])?\s*=\s*(?:new\s+\w+\[\]\s*)?(\{[^}]*\})$/
    );
    if (typedArrMatch) {
      const [, typeName, varName, braceLiteral] = typedArrMatch;
      const items = splitArrayLiteral(braceLiteral);
      if (typeName === 'String' || typeName === 'char') {
        stringVars[varName] = items;
      } else {
        const nums = items.map(Number).filter(Number.isFinite);
        numericVars[varName] = nums;
        stringVars[varName] = nums.map(String);
      }
      continue;
    }

    // Parse JS / Python array declarations: `const marks = [10, 20];` or `marks = [10, 20]`
    const dynArrMatch = line.match(
      /^(?:(?:const|let|var)\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(\[[^\]]*\])$/
    );
    if (dynArrMatch) {
      const [, varName, listLiteral] = dynArrMatch;
      const items = splitArrayLiteral(listLiteral);
      const allNumeric = items.length > 0 && items.every((x) => Number.isFinite(Number(x)));
      if (allNumeric) numericVars[varName] = items.map(Number);
      stringVars[varName] = items;
      continue;
    }

    const redirectBackMatch = line.match(
      /^(?:asan(?:\.|::)redirect(?:\.|::)|[a-zA-Z_]\w*\.)?back\(\s*\)$/i
    );
    if (redirectBackMatch && /redirect|back/i.test(line)) {
      redirectOut.back = true;
      continue;
    }

    const redirectGoMatch = line.match(
      /^(?:asan(?:\.|::)redirect(?:\.|::)|redirect\.)(?:go|to|open)\(\s*["'`]([^"'`]+)["'`]\s*\)$/i
    );
    if (redirectGoMatch) {
      redirectOut.target = redirectGoMatch[1].trim();
      continue;
    }

    // Link.set("varName", value | {a, b} | ["a", "b"])
    const linkSetMatch = line.match(
      /^(?:asan(?:\.|::)link(?:\.|::)|link\.)set\(\s*["'`]([a-zA-Z_][a-zA-Z0-9_]*)["'`]\s*,\s*(.+)\s*\)$/i
    );
    if (linkSetMatch) {
      const [, varName, rawArg] = linkSetMatch;
      const arg = rawArg.trim();
      if ((arg.startsWith('{') && arg.endsWith('}')) || (arg.startsWith('[') && arg.endsWith(']'))) {
        nextLinkedVars[varName] = splitArrayLiteral(arg).join(', ');
      } else {
        const unq =
          (arg.startsWith('"') && arg.endsWith('"')) ||
          (arg.startsWith("'") && arg.endsWith("'"))
            ? arg.slice(1, -1)
            : stringVars[arg]
              ? stringVars[arg].join(', ')
              : numericVars[arg]
                ? numericVars[arg].join(', ')
                : arg;
        nextLinkedVars[varName] = unq;
      }
      continue;
    }

    const toastMatch = line.match(
      /^(?:asan\.(?:output|ui)\.)?(?:toast|show)\(\s*["'`]([^"'`]*)["'`]\s*\)$/
    );
    if (toastMatch) {
      fallbackToast.text = toastMatch[1];
      continue;
    }

    // asan.output.setChart("graphName", values) or setChartData("graphName", values)
    const setChartMatch = line.match(
      /^asan(?:\.|::)output(?:\.|::)(setChart|setChartData|setChartLabels)\(\s*["'`]([a-zA-Z_][a-zA-Z0-9_]*)["'`]\s*,\s*(.+)\s*\)$/
    );
    if (setChartMatch) {
      const [, fnName, graphName, argRaw] = setChartMatch;
      if (validNames.has(graphName)) {
        if (fnName === 'setChartLabels') {
          const parsedLabels = resolveStringArray(argRaw);
          if (parsedLabels?.length) nextChartLabels[graphName] = parsedLabels;
        } else {
          const parsedNums = resolveNumberArray(argRaw);
          if (parsedNums?.length) nextChartData[graphName] = parsedNums;
        }
      }
      continue;
    }

    // Normalize `asan.ui.get("widget").method(...)` or `asan.ui.widget.method(...)`
    // or `asan::ui::get("widget").method(...)` to `widget.method(...)`
    const normalized = line
      .replace(/^asan(?:\.|::)ui(?:\.|::)get\(\s*["'`]([a-zA-Z_][a-zA-Z0-9_]*)["'`]\s*\)\./, '$1.')
      .replace(/^asan(?:\.|::)ui(?:\.|::)([a-zA-Z_][a-zA-Z0-9_]*)\./, '$1.');

    // Dynamic dropdown options: subjectPick.setOptions(subjects) or {"A", "B"} or ["A", "B"]
    const optsMatch = normalized.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\.setOptions\(\s*(.+)\s*\)$/);
    if (optsMatch) {
      const [, widgetName, argRaw] = optsMatch;
      if (!validNames.has(widgetName)) continue;
      const parsedOpts = resolveStringArray(argRaw);
      if (parsedOpts?.length) nextDropdownOptions[widgetName] = parsedOpts;
      continue;
    }

    // Dynamic Graph data: scoreGraph.setData(marks) or scoreGraph.setData({80, 92, 74}) or scoreGraph.setData(80, 92, 74)
    const dataMatch = normalized.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\.setData\(\s*(.+)\s*\)$/);
    if (dataMatch) {
      const [, widgetName, argRaw] = dataMatch;
      if (!validNames.has(widgetName)) continue;
      const parsedNums = resolveNumberArray(argRaw);
      if (parsedNums?.length) nextChartData[widgetName] = parsedNums;
      continue;
    }

    // Dynamic Graph labels: scoreGraph.setLabels(labels) or scoreGraph.setLabels({"T1", "T2"})
    const labelsMatch = normalized.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\.setLabels\(\s*(.+)\s*\)$/);
    if (labelsMatch) {
      const [, widgetName, argRaw] = labelsMatch;
      if (!validNames.has(widgetName)) continue;
      const parsedLabels = resolveStringArray(argRaw);
      if (parsedLabels?.length) nextChartLabels[widgetName] = parsedLabels;
      continue;
    }

    const callMatch = normalized.match(
      /^([a-zA-Z_][a-zA-Z0-9_]*)\.(setText|setColor|setBg|setBackground|setVisible|setEnabled|setFontSize)\(\s*(.+)\s*\)$/
    );
    if (!callMatch) continue;
    const [, widgetName, method, argRaw] = callMatch;
    if (!validNames.has(widgetName)) continue;

    const arg = argRaw.trim();
    const unquoted =
      (arg.startsWith('"') && arg.endsWith('"')) ||
      (arg.startsWith("'") && arg.endsWith("'"))
        ? arg.slice(1, -1)
        : arg;
    const prev = nextOverrides[widgetName] || {};

    if (method === 'setText') nextOverrides[widgetName] = { ...prev, text: unquoted };
    else if (method === 'setColor') nextOverrides[widgetName] = { ...prev, textColor: unquoted };
    else if (method === 'setBg' || method === 'setBackground') {
      nextOverrides[widgetName] = { ...prev, bgColor: unquoted };
    } else if (method === 'setVisible') {
      nextOverrides[widgetName] = {
        ...prev,
        visible: unquoted.toLowerCase() !== 'false' && unquoted !== '0',
      };
    } else if (method === 'setEnabled') {
      nextOverrides[widgetName] = {
        ...prev,
        enabled: unquoted.toLowerCase() !== 'false' && unquoted !== '0',
      };
    } else if (
      method === 'setFontSize' &&
      (unquoted === 'sm' || unquoted === 'base' || unquoted === 'lg')
    ) {
      nextOverrides[widgetName] = { ...prev, fontSize: unquoted };
    }
  }
}

export async function executeUieProgramAsync(
  components: UieComponentItem[],
  live: UieLiveState,
  actionMode: UieActionMode,
  domScript: string,
  onProgress?: (partial: UieLiveState) => void
): Promise<UieLiveState> {
  const delayAliases = new Set<string>(['Delay']);
  const declMatches = domScript.matchAll(
    /(?:asan\.util\.)?Delay\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(?:new\s+)?(?:asan\.util\.)?Delay\(\)/g
  );
  for (const dm of declMatches) delayAliases.add(dm[1]);

  let totalDelayMs = 0;
  const callMatches = domScript.matchAll(
    /(?:await\s+)?(?:[a-zA-Z_]\w*\.(?:wait|resolve)\(\s*)?(?:asan\.util\.)?([a-zA-Z_][a-zA-Z0-9_]*)\.(ms|seconds)\(\s*([\d.]+)\s*\)/g
  );
  for (const m of callMatches) {
    if (!delayAliases.has(m[1])) continue;
    const amt = Number(m[3]);
    if (!Number.isFinite(amt) || amt <= 0) continue;
    totalDelayMs += m[2] === 'seconds' ? amt * 1000 : amt;
  }

  const cappedDelayMs = Math.min(3000, Math.round(totalDelayMs));
  if (cappedDelayMs > 0) {
    onProgress?.({
      ...live,
      toastText: `Waiting ${cappedDelayMs} ms (Delay + Await)...`,
    });
    await new Promise<void>((resolve) => window.setTimeout(resolve, cappedDelayMs));
  }

  return executeUieProgram(components, live, actionMode, domScript);
}

export function executeUieProgram(
  components: UieComponentItem[],
  live: UieLiveState,
  actionMode: UieActionMode,
  domScript: string
): UieLiveState {
  const allComponents = flattenComponents(components);
  const nextOverrides: Record<string, UieComponentOverride> = { ...live.overrides };
  const nextOutputArrays: Record<string, string[]> = { ...live.outputArrays };
  const nextOutputMatrices: Record<string, string[][]> = { ...live.outputMatrices };
  const nextDropdownOptions: Record<string, string[]> = { ...(live.dropdownOptions || {}) };
  const nextChartData: Record<string, number[]> = { ...(live.chartData || {}) };
  const nextChartLabels: Record<string, string[]> = { ...(live.chartLabels || {}) };
  const nextLinkedVars: Record<string, string> = { ...(live.linkedVars || {}) };
  const toastHolder: { text: string | null } = { text: null };
  const redirectOut: { target: string | null; back: boolean } = { target: null, back: false };

  const textBoxes = allComponents.filter((c) => c.kind === 'TextBox' || c.kind === 'Dropdown');
  const checkBoxes = allComponents.filter((c) => c.kind === 'CheckBox' || c.kind === 'Switch');
  const arrayInputs = allComponents.filter((c) => c.kind === 'ArrayInput');
  const arrayOutputs = allComponents.filter((c) => c.kind === 'ArrayOutput');
  const matrixInputs = allComponents.filter((c) => c.kind === 'MatrixInput');
  const matrixOutputs = allComponents.filter((c) => c.kind === 'MatrixOutput');
  const resultViews = allComponents.filter((c) => c.kind === 'ResultDisplay');

  const getInput = (tb: UieComponentItem) => {
    const entered = live.textValues[tb.name];
    if (entered !== undefined && entered !== '') return entered.trim();
    if (tb.value !== undefined && tb.value !== '') return tb.value.trim();
    return (tb.placeholder || tb.options?.[0] || '').trim();
  };

  try {
    let summary = '';

    if (actionMode === 'percentage') {
      if (textBoxes.length < 2) {
        throw new Error('asan.except.InputTypeException: Percentage needs at least 2 TextBoxes.');
      }
      const num = parseStrictNumber(getInput(textBoxes[0]), textBoxes[0].dataType, textBoxes[0].name);
      const den = parseStrictNumber(getInput(textBoxes[1]), textBoxes[1].dataType, textBoxes[1].name);
      if (den === 0) {
        throw new Error(`asan.except.DivisionByZeroException: "${textBoxes[1].name}" cannot be 0.`);
      }
      summary = `Percentage: ${((num / den) * 100).toFixed(2)}%`;
    } else if (actionMode === 'sum') {
      const numericBoxes = textBoxes.filter((t) => t.kind === 'TextBox');
      if (numericBoxes.length === 0) {
        throw new Error('asan.except.EmptyFieldException: Add numeric TextBoxes.');
      }
      const total = numericBoxes.reduce(
        (acc, tb) => acc + parseStrictNumber(getInput(tb), tb.dataType, tb.name),
        0
      );
      summary = `Sum: ${Number(total.toFixed(4))}`;
    } else if (actionMode === 'average') {
      const numericBoxes = textBoxes.filter((t) => t.kind === 'TextBox');
      if (numericBoxes.length === 0) {
        throw new Error('asan.except.EmptyFieldException: Add numeric TextBoxes.');
      }
      const total = numericBoxes.reduce(
        (acc, tb) => acc + parseStrictNumber(getInput(tb), tb.dataType, tb.name),
        0
      );
      summary = `Average: ${(total / numericBoxes.length).toFixed(2)}`;
    } else if (actionMode === 'arrayStats') {
      const src = arrayInputs[0];
      if (!src) throw new Error('asan.except.EmptyFieldException: Add an ArrayInput widget first.');
      const nums = resolveArrayRawValues(src, live).map((v, i) =>
        parseStrictNumber(v, src.dataType === 'String' ? 'double' : src.dataType, `${src.name}[${i}]`)
      );
      const sum = nums.reduce((a, b) => a + b, 0);
      const avg = sum / nums.length;
      const min = Math.min(...nums);
      const max = Math.max(...nums);
      summary = `Sum=${Number(sum.toFixed(2))}, Avg=${avg.toFixed(2)}, Min=${min}, Max=${max}`;
      if (arrayOutputs[0]) {
        nextOutputArrays[arrayOutputs[0].name] = [
          `Sum:${Number(sum.toFixed(2))}`,
          `Avg:${avg.toFixed(2)}`,
          `Min:${min}`,
          `Max:${max}`,
        ];
      }
    } else if (actionMode === 'arraySort') {
      const src = arrayInputs[0];
      if (!src) throw new Error('asan.except.EmptyFieldException: Add an ArrayInput widget first.');
      const raw = resolveArrayRawValues(src, live);
      const sorted =
        src.dataType === 'String'
          ? [...raw].sort((a, b) => a.localeCompare(b))
          : raw
              .map((v, i) => parseStrictNumber(v, src.dataType, `${src.name}[${i}]`))
              .sort((a, b) => a - b)
              .map(String);
      summary = `Sorted [${sorted.join(', ')}]`;
      if (arrayOutputs[0]) {
        nextOutputArrays[arrayOutputs[0].name] = sorted;
      }
    } else if (actionMode === 'matrixTranspose') {
      const src = matrixInputs[0];
      if (!src) {
        // Gracefully fall back to array stats if user deleted MatrixInput
        if (arrayInputs[0]) {
          const nums = resolveArrayRawValues(arrayInputs[0], live).map((v) => Number(v) || 0);
          const total = nums.reduce((a, b) => a + b, 0);
          summary = `Array Sum=${Number(total.toFixed(2))}, Avg=${(total / Math.max(1, nums.length)).toFixed(2)}`;
          if (arrayOutputs[0]) nextOutputArrays[arrayOutputs[0].name] = nums.map(String);
        } else {
          throw new Error('asan.except.EmptyFieldException: Add a MatrixInput widget first.');
        }
      } else {
        const grid = resolveMatrixRawValues(src, live);
        const rows = grid.length;
        const cols = grid[0]?.length || 0;
        const transposed: string[][] = Array.from({ length: cols }, (_, c) =>
          Array.from({ length: rows }, (_, r) => grid[r][c] || '0')
        );
        summary = `Transposed ${rows}×${cols} → ${cols}×${rows}`;
        if (matrixOutputs[0]) nextOutputMatrices[matrixOutputs[0].name] = transposed;
      }
    } else if (actionMode === 'matrixRowSum') {
      const src = matrixInputs[0];
      if (!src) throw new Error('asan.except.EmptyFieldException: Add a MatrixInput widget first.');
      const grid = resolveMatrixRawValues(src, live);
      const rowSums = grid.map((row, r) =>
        Number(
          row
            .reduce(
              (acc, cell, c) =>
                acc +
                parseStrictNumber(
                  cell,
                  src.dataType === 'String' ? 'double' : src.dataType,
                  `${src.name}[${r}][${c}]`
                ),
              0
            )
            .toFixed(2)
        ).toString()
      );
      summary = `Row sums: [${rowSums.join(', ')}]`;
      if (arrayOutputs[0]) nextOutputArrays[arrayOutputs[0].name] = rowSums;
    } else if (actionMode === 'matrixScale') {
      const src = matrixInputs[0];
      if (!src) throw new Error('asan.except.EmptyFieldException: Add a MatrixInput widget first.');
      const factor = textBoxes[0]
        ? parseStrictNumber(getInput(textBoxes[0]), textBoxes[0].dataType, textBoxes[0].name)
        : 2;
      const grid = resolveMatrixRawValues(src, live);
      const scaled = grid.map((row, r) =>
        row.map((cell, c) =>
          String(
            Number(
              (
                parseStrictNumber(
                  cell,
                  src.dataType === 'String' ? 'double' : src.dataType,
                  `${src.name}[${r}][${c}]`
                ) * factor
              ).toFixed(2)
            )
          )
        )
      );
      summary = `Scaled matrix by ×${factor}`;
      if (matrixOutputs[0]) nextOutputMatrices[matrixOutputs[0].name] = scaled;
    } else if (actionMode === 'logic') {
      const bools: boolean[] = [];
      for (const tb of textBoxes) {
        bools.push(['true', '1', 'yes', 'on'].includes(getInput(tb).toLowerCase()));
      }
      for (const cb of checkBoxes) {
        bools.push(Boolean(live.checkValues[cb.name]));
      }
      const res = bools.length > 0 ? bools.every(Boolean) : true;
      summary = `AND Truth Value: ${res ? 'TRUE (1)' : 'FALSE (0)'}`;
    } else {
      summary = `Combined: ${textBoxes.map((tb) => getInput(tb)).filter(Boolean).join(' ')}`;
    }

    for (const rv of resultViews) {
      nextOverrides[rv.name] = {
        ...nextOverrides[rv.name],
        text: summary,
        textColor: '#059669',
        bgColor: '#ecfdf5',
      };
    }

    if (domScript.trim()) {
      applySafeDomScript(
        domScript,
        allComponents,
        nextOverrides,
        nextDropdownOptions,
        nextChartData,
        nextChartLabels,
        nextLinkedVars,
        live,
        toastHolder,
        redirectOut
      );
    }

    return {
      ...live,
      overrides: nextOverrides,
      outputArrays: nextOutputArrays,
      outputMatrices: nextOutputMatrices,
      dropdownOptions: nextDropdownOptions,
      chartData: nextChartData,
      chartLabels: nextChartLabels,
      linkedVars: nextLinkedVars,
      outputText: summary,
      exceptionText: null,
      toastText: toastHolder.text,
      pendingRedirect: redirectOut.target,
      pendingBack: redirectOut.back,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'asan.except.AsanException';
    for (const rv of resultViews) {
      nextOverrides[rv.name] = {
        ...nextOverrides[rv.name],
        text: 'Exception caught by asan.except',
        textColor: '#be123c',
        bgColor: '#fff1f2',
      };
    }
    return {
      ...live,
      overrides: nextOverrides,
      outputText: 'Handled by asan.except',
      exceptionText: msg,
      toastText: null,
    };
  }
}

export function generateNormalUieCode(
  lang: UieLanguage,
  arrangement: UieArrangement,
  gridCols: number,
  components: UieComponentItem[],
  actionMode: UieActionMode,
  domScript: string,
  timerIntervalMs = 2000
): string {
  const allComponents = flattenComponents(components);
  const textBoxes = allComponents.filter((c) => c.kind === 'TextBox' || c.kind === 'Dropdown');
  const checkBoxes = allComponents.filter((c) => c.kind === 'CheckBox' || c.kind === 'Switch');
  const arrIn = allComponents.find((c) => c.kind === 'ArrayInput');
  const arrOut = allComponents.find((c) => c.kind === 'ArrayOutput');
  const matIn = allComponents.find((c) => c.kind === 'MatrixInput');
  const matOut = allComponents.find((c) => c.kind === 'MatrixOutput');
  const graph = allComponents.find((c) => c.kind === 'Graph');
  const resultView = allComponents.find((c) => c.kind === 'ResultDisplay');
  const outName = resultView?.name || 'resultView';

  const cleanDomLines = domScript
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(
      (l) =>
        l &&
        !l.startsWith('//') &&
        !l.startsWith('#') &&
        !l.startsWith("'") &&
        !/^(?:Delay|Asyn|Await|ArrayUtil|MatrixUtil|TypeConverter|Timer)\s+\w+\s*=/.test(l) &&
        !/^(?:await\s+)?(?:asan\.util\.)?[a-zA-Z_]\w*\.(ms|seconds|wait)\(/.test(l)
    );

  if (lang === 'java') {
    const reads: string[] = [];
    for (const tb of textBoxes) {
      const v = safeIdent(tb.name);
      if (tb.dataType === 'int') reads.push(`        int ${v} = conv.toInt(asan.input.getInput("${tb.name}"));`);
      else if (tb.dataType === 'double') reads.push(`        double ${v} = conv.toDouble(asan.input.getInput("${tb.name}"));`);
      else reads.push(`        String ${v} = asan.input.getInput("${tb.name}");`);
    }
    for (const cb of checkBoxes) {
      reads.push(`        boolean ${safeIdent(cb.name)} = asan.input.getBool("${cb.name}");`);
    }
    if (arrIn) reads.push(`        double[] ${safeIdent(arrIn.name)} = asan.input.getDoubleArray("${arrIn.name}");`);
    if (matIn) reads.push(`        double[][] ${safeIdent(matIn.name)} = asan.input.getDoubleMatrix("${matIn.name}");`);

    const javaDomLines = cleanDomLines.map((raw) => {
      const l = raw.replace(/;+$/, '');
      if (
        /^(?:int|double|float|long|short|byte|String|char|boolean)(?:\[\])?\s+/.test(l) ||
        /^asan\./.test(l)
      ) {
        return `        ${l};`;
      }
      return `        ${l};`;
    });

    const chartDemo = graph
      ? `        int[] chartVals = {${(graph.chartData?.length ? graph.chartData : [82, 91, 76, 95]).join(', ')}};
        String[] chartLbls = {${(graph.chartLabels?.length ? graph.chartLabels : ['T1', 'T2', 'T3', 'T4']).map((s) => `"${s}"`).join(', ')}};
        ${graph.name}.setLabels(chartLbls);
        ${graph.name}.setData(chartVals);`
      : '';

    return `// Normal Java — uses primitive arrays (int[], double[], String[]) and methodName() body args
import asan.util.*;

public class MobileApp {
    static Asyn asyn = new Asyn();
    static Await waiter = new Await();
    static Delay delay = new Delay();
    static Timer timer = new Timer();
    static TypeConverter conv = new TypeConverter();
    ${arrIn ? 'static ArrayUtil arrUtil = new ArrayUtil();' : ''}
    ${matIn ? 'static MatrixUtil matUtil = new MatrixUtil();' : ''}

    // 1. Define the body of onClick inside its own named method
    public static void handleComputeClick() {
        waiter.wait(delay.ms(250));
${reads.join('\n') || '        // Read UI inputs here'}
        asan.ui.get("${outName}").setText("Updated (${actionMode})");
        ${arrIn && arrOut ? `asan.output.setArray("${arrOut.name}", arrUtil.sort(${safeIdent(arrIn.name)}));` : ''}
        ${matIn && matOut ? `asan.output.setMatrix("${matOut.name}", matUtil.transpose(${safeIdent(matIn.name)}));` : ''}
${chartDemo}
${javaDomLines.join('\n')}
    }

    // 2. Define the body of useTimer inside its own named method
    public static void handleTimerTick() {
        ${graph ? `asan.output.refreshChart("${graph.name}");` : `asan.ui.get("${outName}").setText("Timer tick updated");`}
    }

    public static void main(String[] args) {
        // 3. Pass methodName() as the body argument
        // Root layout: ${arrangement}${arrangement === 'grid' ? ` (${gridCols} cols)` : ''}
        asyn.onClick("computeBtn", handleComputeClick());
        timer.useTimer(${timerIntervalMs}, handleTimerTick());
    }
}`;
  }

  if (lang === 'python') {
    return `# Normal Python — put listener bodies in named methods and pass methodName() as body arg
from asan.util import Asyn, Await, Delay, Timer, TypeConverter

asyn = Asyn()
waiter = Await()
delay = Delay()
timer = Timer()
conv = TypeConverter()

# 1. Separate handler method for onClick body
async def handle_compute_click():
    await waiter.wait(delay.ms(250))
    asan.ui.get("${outName}").setText("Updated (${actionMode})")
${cleanDomLines
  .filter((l) => !/^(?:int|double|float|long|short|byte|String|char|boolean)(?:\[\])?\s+/.test(l))
  .map((l) => `    ${l.replace(/;+$/, '')}`)
  .join('\n')}

# 2. Separate handler method for useTimer body
def handle_timer_tick():
    ${graph ? `asan.output.refreshChart("${graph.name}")` : `asan.ui.get("${outName}").setText("Timer tick")`}

# 3. Pass methodName() as the body argument
asyn.onClick("computeBtn", handle_compute_click())
timer.useTimer(${timerIntervalMs}, handle_timer_tick())`;
  }

  if (lang === 'js') {
    return `// Standard JavaScript — put listener bodies in named methods and pass methodName() as body arg
const asyn = new asan.util.Asyn();
const waiter = new asan.util.Await();
const delay = new asan.util.Delay();
const timer = new asan.util.Timer();

// 1. Named method holding the onClick body
async function handleComputeClick() {
  await waiter.wait(delay.ms(250));
  asan.ui.get("${outName}").setText("Updated (${actionMode})");
${cleanDomLines
  .filter((l) => !/^(?:int|double|float|long|short|byte|String|char|boolean)(?:\[\])?\s+/.test(l))
  .map((l) => `  ${l.replace(/;+$/, '')};`)
  .join('\n')}
}

// 2. Named method holding the useTimer body
function handleTimerTick() {
  ${graph ? `asan.output.refreshChart("${graph.name}");` : `asan.ui.get("${outName}").setText("Timer tick");`}
}

// 3. Pass methodName() as the body argument
asyn.onClick("computeBtn", handleComputeClick());
timer.useTimer(${timerIntervalMs}, handleTimerTick());`;
  }

  if (lang === 'cpp') {
    return `// Normal C++ — put listener bodies in named methods and pass methodName() as body arg
void handleComputeClick() {
    asan::util::Await waiter;
    asan::util::Delay delay;
    waiter.wait(delay.ms(250));
    asan::ui::get("${outName}").setText("Updated (${actionMode})");
${cleanDomLines.map((l) => `    asan::ui::${l};`).join('\n')}
}

void handleTimerTick() {
    ${graph ? `asan::output::refreshChart("${graph.name}");` : `asan::ui::get("${outName}").setText("Timer tick");`}
}

int main() {
    asan::util::Asyn asyn;
    asan::util::Timer timer;

    // Pass methodName() as the body argument
    asyn.onClick("computeBtn", handleComputeClick());
    timer.useTimer(${timerIntervalMs}, handleTimerTick());
    return 0;
}`;
  }

  if (lang === 'c') {
    return `/* Normal C — put listener bodies in named functions and pass methodName() as body arg */
void handleComputeClick(void) {
    asan_wait(asan_delay_ms(250));
    asan_ui_set_text("${outName}", "Updated (${actionMode})");
}

void handleTimerTick(void) {
    asan_ui_set_text("${outName}", "Timer tick");
}

int main(void) {
    AsanAsyn asyn = asan_util_new_asyn();
    AsanTimer timer = asan_util_new_timer();

    /* Pass methodName() as the body argument */
    asyn.onClick("computeBtn", handleComputeClick());
    timer.useTimer(${timerIntervalMs}, handleTimerTick());
    return 0;
}`;
  }

  if (lang === 'qbasic') {
    return `' Normal QBasic — put listener bodies in named SUBs and pass MethodName() as body arg
DIM asyn AS NEW asan.util.Asyn
DIM waiter AS NEW asan.util.Await
DIM delay AS NEW asan.util.Delay
DIM timer AS NEW asan.util.Timer

SUB HandleComputeClick()
    waiter.Wait delay.Ms(250)
    asan.ui.Get("${outName}").SetText "Updated (${actionMode})"
END SUB

SUB HandleTimerTick()
    asan.ui.Get("${outName}").SetText "Timer tick"
END SUB

' Pass MethodName() as the body argument
CALL asyn.OnClick("computeBtn", HandleComputeClick())
CALL timer.UseTimer(${timerIntervalMs}, HandleTimerTick())`;
  }

  return `// Propositional Logic — put listener bodies in named methods and pass methodName()
OBJECT asyn := NEW Asyn()
OBJECT waiter := NEW Await()
OBJECT delay := NEW Delay()
OBJECT timer := NEW Timer()

METHOD handleComputeClick()
    waiter.wait(delay.ms(250))
    ${outName}.setText("Re-evaluated (${actionMode})")
END METHOD

METHOD handleTimerTick()
    ${outName}.setText("Timer tick")
END METHOD

// Pass methodName() as the body argument
asyn.onClick("computeBtn", handleComputeClick())
timer.useTimer(${timerIntervalMs}, handleTimerTick())`;
}

export interface AsanClassDoc {
  packageName:
    | 'asan.ui'
    | 'asan.input'
    | 'asan.output'
    | 'asan.util'
    | 'asan.link'
    | 'asan.redirect'
    | 'asan.except'
    | 'asan.mobile';
  className: string;
  summary: string;
  methods: Array<{ sig: string; desc: string }>;
  examples: Partial<Record<UieLanguage, string>>;
}

export const ASAN_PACKAGE_DOCS: AsanClassDoc[] = [
  {
    packageName: 'asan.util',
    className: 'Asyn (object: new Asyn())',
    summary: 'Separate asynchronous event listener controller. Create an instance (`Asyn asyn = new Asyn()`) to register click, change, switch, and dropdown listeners cleanly.',
    methods: [
      { sig: 'new Asyn()', desc: 'Creates a reusable event-listener controller object.' },
      { sig: 'asyn.onClick(name, methodName())', desc: 'Registers a click listener on Button, FloatingButton, or ResetButton using methodName().' },
      { sig: 'asyn.onChange(name, methodName())', desc: 'Registers an edit listener for TextBox, Dropdown, ArrayInput, or MatrixInput.' },
      { sig: 'asyn.onToggle(name, methodName())', desc: 'Registers a toggle listener for CheckBox or Switch.' },
    ],
    examples: {
      java: `public static void handleComputeClick() {\n  asan.ui.get("resultView").setText("Clicked!");\n}\nAsyn asyn = new Asyn();\nasyn.onClick("computeBtn", handleComputeClick());`,
      js: `function handleComputeClick() {\n  asan.ui.get("resultView").setText("Clicked!");\n}\nconst asyn = new asan.util.Asyn();\nasyn.onClick("computeBtn", handleComputeClick());`,
    },
  },
  {
    packageName: 'asan.util',
    className: 'Await (object: new Await())',
    summary: 'Separate await coordination controller distinct from `Asyn`. Suspends flow cleanly until a `Delay` or async task resolves.',
    methods: [
      { sig: 'new Await()', desc: 'Creates a reusable await coordinator object.' },
      { sig: 'waiter.wait(task)', desc: 'Waits for a Delay or promise task before executing the next UI line.' },
      { sig: 'waiter.resolve(tasks[])', desc: 'Waits for multiple tasks together.' },
    ],
    examples: {
      java: `Await waiter = new Await();\nDelay delay = new Delay();\nwaiter.wait(delay.ms(300));`,
      python: `waiter = Await()\nawait waiter.wait(delay.ms(300))`,
    },
  },
  {
    packageName: 'asan.util',
    className: 'Delay (object: new Delay())',
    summary: 'Non-blocking pause utility used with `Await` for loading circles, smooth UI feedback, and timed transitions.',
    methods: [
      { sig: 'new Delay()', desc: 'Creates a reusable delay object.' },
      { sig: 'delay.ms(milliseconds)', desc: 'Pauses for the specified milliseconds.' },
      { sig: 'delay.seconds(sec)', desc: 'Pauses for sec × 1000 milliseconds.' },
    ],
    examples: {
      java: `Delay delay = new Delay();\nwaiter.wait(delay.ms(500));`,
    },
  },
  {
    packageName: 'asan.util',
    className: 'Timer & useTimer(intervalMs, methodName())',
    summary: 'Repeats a function body on a fixed interval to update live data, charts, counters, or status banners without manual refreshing.',
    methods: [
      { sig: 'new Timer()', desc: 'Creates a reusable interval timer controller.' },
      { sig: 'timer.useTimer(intervalMs, methodName())', desc: 'Repeatedly invokes `methodName()` every `intervalMs` milliseconds.' },
      { sig: 'timer.stop()', desc: 'Cancels the active repeating timer cleanly.' },
    ],
    examples: {
      java: `public static void handleTimerTick() {\n  asan.output.refreshChart("scoreGraph");\n}\nTimer timer = new Timer();\ntimer.useTimer(2000, handleTimerTick());`,
      js: `function handleTimerTick() {\n  asan.output.refreshChart("scoreGraph");\n}\nconst timer = new asan.util.Timer();\ntimer.useTimer(2000, handleTimerTick());`,
    },
  },
  {
    packageName: 'asan.util',
    className: 'TypeConverter, ArrayUtil, MatrixUtil',
    summary: 'Reusable utility objects for strict parsing, 1D array calculations, and 2D matrix transformations.',
    methods: [
      { sig: 'new TypeConverter() -> toInt / toDouble / toBool', desc: 'Safe typed conversions.' },
      { sig: 'new ArrayUtil() -> sum / avg / min / max / sort', desc: '1D array operations.' },
      { sig: 'new MatrixUtil() -> transpose / rowSums / scale', desc: '2D matrix operations.' },
    ],
    examples: {
      java: `ArrayUtil arr = new ArrayUtil();\nMatrixUtil mat = new MatrixUtil();`,
    },
  },
  {
    packageName: 'asan.ui',
    className: 'Core, Interactive & Feedback Widgets',
    summary: 'Label, TextBox, Dropdown, CheckBox, Switch (on/off), Button, ResetButton, FloatingButton (FAB), ResultDisplay, Graph, LoadingSpinner, Modal, and Toast.',
    methods: [
      { sig: 'Graph(name, chartType: "bar"|"line"|"area"|"pie")', desc: 'Interactive chart widget (live-linked to ArrayInput when present).' },
      { sig: 'Dropdown(name, options[])', desc: 'Select dropdown read via getInput().' },
      { sig: 'Switch(name, label)', desc: 'On/off toggle switch read via getBool().' },
      { sig: 'ResetButton(name, label)', desc: 'Optional button clearing all live inputs & outputs.' },
      { sig: 'FloatingButton(name, label)', desc: 'Corner floating action button (FAB) on mobile preview.' },
      { sig: 'Modal(name, modalTitle, modalBody)', desc: 'Popup modal triggered by tap or code.' },
      { sig: 'Toast(name, label)', desc: 'Transient status notification banner.' },
      { sig: 'LoadingSpinner(name, spinnerSize)', desc: 'Animated loading circle toggleable via setVisible().' },
    ],
    examples: {
      js: `asan.ui.get("spinner").setVisible(true);\nawait waiter.wait(delay.ms(600));\nasan.ui.get("spinner").setVisible(false);`,
    },
  },
  {
    packageName: 'asan.ui',
    className: 'styles.css Custom Styling',
    summary: 'Edit `styles.css` directly in the Studio CSS tab to style any component by `#widgetName` or `.asan-ComponentKind` safely (synced to paired phones).',
    methods: [
      { sig: '#widgetName { color; background; border-radius; ... }', desc: 'Styles a specific widget.' },
      { sig: '.asan-Button { ... } / .asan-ResultDisplay { ... }', desc: 'Styles every widget of that type.' },
    ],
    examples: {
      js: `#computeBtn {\n  border-radius: 14px;\n  box-shadow: 0 6px 14px rgba(37, 99, 235, 0.25);\n}`,
    },
  },
  {
    packageName: 'asan.ui',
    className: 'Nested Arrangements & 1D/2D Arrays/Matrices',
    summary: 'Nest widgets inside VerticalArrangement, HorizontalArrangement (with configurable `cols`), or GridArrangement, alongside ArrayInput/Output and MatrixInput/Output.',
    methods: [
      { sig: 'HorizontalArrangement(name, cols, gap)', desc: 'Side-by-side layout with custom column count.' },
      { sig: 'ArrayInput / ArrayOutput', desc: '1D indexed arrangements with placeholders.' },
      { sig: 'MatrixInput / MatrixOutput', desc: '2D r×c grids with placeholders.' },
    ],
    examples: {
      java: `double[][] T = matUtil.transpose(asan.input.getDoubleMatrix("matA"));\nasan.output.setMatrix("matOut", T);`,
    },
  },
  {
    packageName: 'asan.input',
    className: 'InputBridge',
    summary: 'Reads live values (or placeholders) from TextBox, Dropdown, CheckBox, Switch, ArrayInput, and MatrixInput — including nested widgets.',
    methods: [
      { sig: 'getInput(name) / getBool(name)', desc: 'Reads scalar or boolean controls.' },
      { sig: 'getArray(name) / getMatrix(name)', desc: 'Reads 1D array or 2D matrix inputs.' },
    ],
    examples: {
      java: `String subj = asan.input.getInput("subjectPick");\nboolean auto = asan.input.getBool("autoMode");`,
    },
  },
  {
    packageName: 'asan.output',
    className: 'OutputBridge',
    summary: 'Writes scalars, arrays, matrices, live chart refreshes, and toast banners to desktop and paired phones.',
    methods: [
      { sig: 'show(msg) / toast(msg)', desc: 'Updates result display or toast banner.' },
      { sig: 'setArray(name, arr) / setMatrix(name, mat)', desc: 'Updates array or matrix output widgets.' },
      { sig: 'refreshChart(name)', desc: 'Redraws a Graph widget with latest data.' },
    ],
    examples: {
      js: `asan.output.toast("Refreshed chart!");`,
    },
  },
  {
    packageName: 'asan.except',
    className: 'AsanException & Subclasses',
    summary: 'Structured exceptions caught in try/catch blocks and surfaced clearly in UI banners.',
    methods: [
      { sig: 'EmptyFieldException / InputTypeException', desc: 'Missing or invalid input errors.' },
      { sig: 'DivisionByZeroException / DimensionMismatchException', desc: 'Math and matrix size errors.' },
    ],
    examples: {
      java: `catch (AsanException e) { asan.except.handle(e); }`,
    },
  },
  {
    packageName: 'asan.input',
    className: 'How to Take Input (Guide)',
    summary: 'Step-by-step guide for reading TextBox, Dropdown, CheckBox, Switch, 1D ArrayInput, and 2D MatrixInput values into normal variables. Empty inputs automatically fall back to the widget placeholder.',
    methods: [
      { sig: 'String s = asan.input.getInput("textBoxName")', desc: 'Reads text from a TextBox or the selected option from a Dropdown.' },
      { sig: 'double x = conv.toDouble(asan.input.getInput("numBox"))', desc: 'Converts TextBox text to double (throws InputTypeException if invalid).' },
      { sig: 'boolean on = asan.input.getBool("switchOrCheckName")', desc: 'Reads true/false state from a CheckBox or on/off Switch.' },
      { sig: 'double[] arr = asan.input.getDoubleArray("scoresArr")', desc: 'Reads every cell [0..n-1] from a 1D ArrayInput.' },
      { sig: 'double[][] mat = asan.input.getDoubleMatrix("matA")', desc: 'Reads every [r][c] cell from a 2D MatrixInput.' },
    ],
    examples: {
      java: `TypeConverter conv = new TypeConverter();\ndouble factor = conv.toDouble(asan.input.getInput("scaleFactor"));\nString subject = asan.input.getInput("subjectPick");\nboolean auto = asan.input.getBool("autoMode");\ndouble[] scores = asan.input.getDoubleArray("scoresArr");`,
      python: `factor = conv.to_double(asan.input.getInput("scaleFactor"))\nsubject = asan.input.getInput("subjectPick")\nauto = asan.input.getBool("autoMode")`,
      js: `const factor = Number(asan.input.getInput("scaleFactor"));\nconst subject = asan.input.getInput("subjectPick");\nconst scores = asan.input.getArray("scoresArr").map(Number);`,
    },
  },
  {
    packageName: 'asan.util',
    className: 'How to Use Event Listeners (Named Methods)',
    summary: 'For methods that accept a body as an argument (like `onClick`, `onChange`, `onToggle`, and `useTimer`), place the code body inside its own named method and pass `methodName()` as the argument.',
    methods: [
      { sig: '1. Define handler method', desc: 'Create e.g. `handleComputeClick()` or `handleTimerTick()` containing the UI logic.' },
      { sig: '2. Wire with Asyn', desc: 'Call `asyn.onClick("computeBtn", handleComputeClick())` using `methodName()`.' },
      { sig: '3. Wire with Timer', desc: 'Call `timer.useTimer(2000, handleTimerTick())` to repeatedly run the method body.' },
    ],
    examples: {
      java: `public static void handleComputeClick() {\n  waiter.wait(delay.ms(250));\n  asan.ui.get("resultView").setText("Handled!");\n}\n// Pass methodName() as the body argument:\nasyn.onClick("computeBtn", handleComputeClick());`,
      python: `async def handle_compute_click():\n  await waiter.wait(delay.ms(250))\n  asan.ui.get("resultView").setText("Handled!")\n\nasyn.onClick("computeBtn", handle_compute_click())`,
      js: `async function handleComputeClick() {\n  await waiter.wait(delay.ms(250));\n  asan.ui.get("resultView").setText("Handled!");\n}\nasyn.onClick("computeBtn", handleComputeClick());`,
    },
  },
  {
    packageName: 'asan.output',
    className: 'How to Use Graphs & Charts (Guide)',
    summary: 'Edit chart Values and Labels directly in the Graph inspector, link to an ArrayInput, or update from code using normal primitive arrays like `int[] marks = {82, 91, 76, 95};` with `setData(marks)` and `setLabels(labels)` — no square-bracket list syntax needed in Java.',
    methods: [
      { sig: 'graph.setData(int[] / double[])', desc: 'Updates chart values from a primitive array variable or {a, b, c}.' },
      { sig: 'graph.setLabels(String[])', desc: 'Updates x-axis / slice labels from a String[] variable or {"T1", "T2"}.' },
      { sig: 'asan.output.setChart("scoreGraph", marks)', desc: 'Same shortcut through OutputBridge.' },
      { sig: 'asan.output.refreshChart("scoreGraph")', desc: 'Re-renders the graph with latest live data.' },
    ],
    examples: {
      java: `int[] marks = {82, 91, 76, 95};\nString[] labels = {"T1", "T2", "T3", "T4"};\nscoreGraph.setLabels(labels);\nscoreGraph.setData(marks);\n// Or via timer:\ntimer.useTimer(2000, handleTimerTick());`,
      js: `const marks = [82, 91, 76, 95];\nscoreGraph.setData(marks);\n// Or inline:\nscoreGraph.setData(82, 91, 76, 95);`,
    },
  },
  {
    packageName: 'asan.ui',
    className: 'Dropdown Options & Font Awesome 5 Icons',
    summary: 'Replace any Dropdown\'s options from a normal `String[]` array in Java (`String[] subjects = {"Maths", "Physics", "CS"};`) or an array literal via `setOptions(...)`, and add Font Awesome 5 icons (`fas fa-play`, etc.) to Buttons and Labels.',
    methods: [
      { sig: 'dropdown.setOptions(subjects)', desc: 'Replaces Dropdown options using a String[] or ArrayInput/Output.' },
      { sig: 'dropdown.setOptions({"Math", "Bio", "CS"})', desc: 'Replaces Dropdown options with a Java brace array.' },
      { sig: 'faIcon: "fas fa-calculator"', desc: 'Renders a Font Awesome 5 icon inside Buttons or Labels.' },
    ],
    examples: {
      java: `String[] subjects = {"Maths", "Physics", "CS"};\nsubjectPick.setOptions(subjects);`,
      js: `subjectPick.setOptions(["Maths", "Physics", "CS"]);`,
    },
  },
  {
    packageName: 'asan.link',
    className: 'Link (Reactive Data Binding)',
    summary: 'Binds primitive variables (`int`, `double`, `boolean`), `String`, or arrays (`int[]`, `double[]`, `String[]`) to any UI component property (`value`, `text`, `label`, `options`, `data`, `visible`, `enabled`, `textColor`, `bgColor`). Updating the variable immediately updates linked outputs, and editing a linked input immediately updates the variable.',
    methods: [
      { sig: 'Link link = new Link()', desc: 'Creates a reactive binding controller.' },
      { sig: 'link.bind(varName, componentName, property)', desc: 'Links a variable to a UI widget property.' },
      { sig: 'link.set(varName, valueOrArray)', desc: 'Updates the variable and refreshes all linked outputs immediately.' },
      { sig: 'link.get(varName)', desc: 'Reads the current linked value.' },
    ],
    examples: {
      java: `Link link = new Link();\nString pageTitle = "Updated Marks";\nlink.bind("pageTitle", "headingLbl", "text");\nlink.set("pageTitle", pageTitle);`,
      js: `const link = new asan.link.Link();\nlink.bind("marksArr", "scoreGraph", "data");\nlink.set("marksArr", [88, 92, 79, 96]);`,
    },
  },
  {
    packageName: 'asan.redirect',
    className: 'Redirect (Multi-Page Navigation)',
    summary: 'Handles navigation between pages defined in your standalone app workspace (via the Pages dropdown). Works in Preview mode, Code Editor runs, and paired mobile devices.',
    methods: [
      { sig: 'Redirect redirect = new Redirect()', desc: 'Creates a page redirect controller.' },
      { sig: 'redirect.go("/details")', desc: 'Navigates to the page with the given route or name.' },
      { sig: 'redirect.to("Details")', desc: 'Alias for redirect.go(...) using page name.' },
      { sig: 'redirect.back()', desc: 'Returns to the previous page in navigation history.' },
    ],
    examples: {
      java: `public static void openDetails() {\n  Redirect redirect = new Redirect();\n  redirect.go("/details");\n}\nasyn.onClick("detailsBtn", openDetails());`,
      js: `function openDetails() {\n  asan.redirect.go("/details");\n}\nasyn.onClick("detailsBtn", openDetails());`,
    },
  },
  {
    packageName: 'asan.mobile',
    className: 'PairSession',
    summary: 'Real-time WebSocket relay (/ws/pair) syncing the UI, custom styles.css, graphs, modals, multi-page redirects, and timer updates directly to a paired smartphone.',
    methods: [
      { sig: 'connect(roomCode)', desc: 'Joins a 6-character live relay room.' },
      { sig: 'syncState(snapshot)', desc: 'Pushes widgets, pages, CSS, and live state to phones.' },
    ],
    examples: {
      js: `// Open on mobile: https://<host>/?uieRoom=XXXXXX`,
    },
  },
];
