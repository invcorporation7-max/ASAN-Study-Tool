export type ScheduleColumnType =
  | 'text'
  | 'date'
  | 'time'
  | 'integer'
  | 'float'
  | 'number' // legacy alias treated as float
  | 'array'
  | 'singleSelect'
  | 'multiSelect'
  | 'status'; // legacy alias treated as singleSelect

export const SCHEDULE_COLUMN_TYPE_OPTIONS: Array<{
  id: ScheduleColumnType;
  label: string;
  short: string;
  hint: string;
  needsOptions?: boolean;
}> = [
  { id: 'text', label: 'Text', short: 'Text', hint: 'Any free-form string' },
  { id: 'integer', label: 'Integer', short: 'Int', hint: 'Whole numbers only (e.g. 10, 42, -3)' },
  { id: 'float', label: 'Floating Point', short: 'Float', hint: 'Decimal numbers (e.g. 24.5, 96.25)' },
  { id: 'date', label: 'Date', short: 'Date', hint: 'Calendar date (YYYY-MM-DD)' },
  { id: 'time', label: 'Time', short: 'Time', hint: 'Clock time (HH:MM)' },
  { id: 'array', label: 'Array (Tags / List)', short: 'Array', hint: 'Multiple custom items separated as chips' },
  {
    id: 'singleSelect',
    label: 'Dropdown (Single Select)',
    short: 'Select',
    hint: 'Pick exactly one option from a list',
    needsOptions: true,
  },
  {
    id: 'multiSelect',
    label: 'Dropdown (Multi Select)',
    short: 'Multi',
    hint: 'Pick one or more options from a list',
    needsOptions: true,
  },
];

export const DEFAULT_STATUS_OPTIONS = [
  'Scheduled',
  'File Ready',
  'Confirmed',
  'In Progress',
  'Completed',
  'Postponed',
  'Cancelled',
];

export interface ScheduleColumn {
  key: string;
  label: string;
  type: ScheduleColumnType;
  options?: string[]; // used by singleSelect / multiSelect / status
}

export interface ScheduleRow {
  id: string;
  cells: Record<string, string>;
}

export interface ScheduleTable {
  id: string;
  title: string;
  category: 'practical' | 'sports' | 'marks' | 'custom';
  description: string;
  columns: ScheduleColumn[];
  rows: ScheduleRow[];
}

export type MarksDivisionMode = 'paired' | 'compact';
export type MarksCalcMethod = 'raw' | 'weighted' | 'bestOfN';
export type MarksCellKind = 'score' | 'percent' | 'absent' | 'na';

export type MarksTableThemeId =
  | 'midnight-violet'
  | 'ocean-slate'
  | 'emerald-ledger'
  | 'crimson-velvet'
  | 'amber-graphite'
  | 'custom';

export interface MarksTableColorDesign {
  themeId: MarksTableThemeId;
  cornerBg: string;
  headerBg: string;
  subHeaderBg: string;
  subjectColBg: string;
  totalObtBg: string;
  totalMaxBg: string;
  pctColBg: string;
  footerBg: string;
  footerAccentBg: string;
  scoreCellBg: string;
  maxCellBg: string;
}

export type MarksCondMetric = 'pct' | 'obt';
export type MarksCondOp = '>' | '>=' | '<' | '<=' | '==' | '!=' | 'between';

export interface MarksConditionalRule {
  id: string;
  name: string;
  enabled: boolean;
  targetColId: string; // 'all' | col.id | '__total__' | '__percentage__'
  ruleMode: 'scale' | 'discrete' | 'cross-cell';
  metric: MarksCondMetric;
  // Color Scale
  scaleMin?: number;
  scaleMid?: number | null;
  scaleMax?: number;
  scaleMinColor?: string;
  scaleMidColor?: string | null;
  scaleMaxColor?: string;
  // Specific / Range Marks
  operator?: MarksCondOp;
  value1?: number;
  value2?: number | null;
  // Cross-cell Dependency (same row)
  referenceTarget?: string; // col.id | '__row_avg__' | '__target_pct__'
  crossOperator?: Exclude<MarksCondOp, 'between'>;
  crossOffset?: number;
  // Visual output
  bgHex?: string;
  textHex?: string;
  borderHex?: string;
}

export interface MarksAssessmentColumn {
  id: string;
  name: string;
  defaultMax: number;
  weightPct: number; // used in weighted mode (scaled relative to sum of weights)
  includeInTotal: boolean;
  linkedExamId?: string;
  linkedExamName?: string;
  linkedExamCode?: string;
}

export interface MarksCellValue {
  kind: MarksCellKind;
  obtained: number | null; // score obtained (or percentage if kind === 'percent')
  max: number | null; // optional per-subject override; null uses column.defaultMax
  linkedExamId?: string;
  linkedExamName?: string;
  linkedExamCode?: string;
  linkedExamDate?: string;
  linkedExamStatus?: 'UPCOMING' | 'DONE' | 'MISSED';
}

export interface MarksSubjectRow {
  id: string;
  subject: string;
  cells: Record<string, MarksCellValue>;
  excludeFromCore?: boolean; // e.g. General Knowledge / Moral Science standalone % row
  standaloneLabel?: string; // e.g. "< Percentage"
  compulsory?: boolean; // always keep in Best-of-N
  directPct?: number | null; // optional direct percentage override for standalone row
}

export interface MarksSheet {
  id: string;
  title: string;
  subtitle?: string;
  displayMode: MarksDivisionMode;
  calcMethod: MarksCalcMethod;
  bestOfN: number;
  columns: MarksAssessmentColumn[];
  rows: MarksSubjectRow[];
  tableDesign?: MarksTableColorDesign;
  conditionalRules?: MarksConditionalRule[];
  showLinkedStatus?: boolean;
  showLinkedDate?: boolean;
}

// Legacy v1 flat marks entry (kept for smooth migration)
export interface LegacyMarksSubjectEntry {
  id: string;
  subject: string;
  obtained: number;
  max: number;
  weight: number;
}

export interface WorkbookSyncMeta {
  spreadsheetId: string;
  spreadsheetUrl: string;
  spreadsheetName: string;
  lastSyncedAt: string;
  lastPulledAt?: string;
}

export interface MySchedulesPayload {
  tables: ScheduleTable[];
  marksSheets: MarksSheet[];
  activeMarksSheetId?: string;
  workbook?: WorkbookSyncMeta | null;
  // Legacy fields retained for backward migration
  marksSubjects?: LegacyMarksSubjectEntry[];
  bestOfN?: number;
}

export function normalizeColumnType(type: ScheduleColumnType): Exclude<ScheduleColumnType, 'number' | 'status'> {
  if (type === 'number') return 'float';
  if (type === 'status') return 'singleSelect';
  return type;
}

export function getEffectiveColumnOptions(col: ScheduleColumn): string[] {
  if (col.options && col.options.length > 0) return col.options;
  if (col.type === 'status') return DEFAULT_STATUS_OPTIONS;
  return ['Option 1', 'Option 2', 'Option 3'];
}

export function parseListCell(raw: string | undefined): string[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((x) => String(x).trim()).filter(Boolean);
      }
    } catch {
      // fall through to comma split
    }
  }
  return trimmed
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function formatListCell(items: string[]): string {
  return Array.from(new Set(items.map((x) => x.trim()).filter(Boolean))).join(', ');
}

export function validateCellValue(
  col: ScheduleColumn,
  raw: string
): { valid: boolean; message?: string } {
  const eff = normalizeColumnType(col.type);
  const v = String(raw ?? '').trim();
  if (!v) return { valid: true };
  if (eff === 'integer') {
    if (!/^-?\d+$/.test(v)) {
      return { valid: false, message: 'Whole integer only' };
    }
  } else if (eff === 'float') {
    if (!/^-?\d+(\.\d+)?$/.test(v) || !Number.isFinite(Number(v))) {
      return { valid: false, message: 'Valid decimal number required' };
    }
  } else if (eff === 'singleSelect') {
    const opts = getEffectiveColumnOptions(col);
    if (opts.length > 0 && !opts.includes(v)) {
      return { valid: false, message: 'Value not in dropdown options' };
    }
  } else if (eff === 'multiSelect') {
    const opts = getEffectiveColumnOptions(col);
    const chosen = parseListCell(v);
    const invalid = chosen.filter((c) => !opts.includes(c));
    if (invalid.length > 0) {
      return { valid: false, message: `Unknown option: ${invalid[0]}` };
    }
  }
  return { valid: true };
}

export function getScoreTierColor(pct: number | null): {
  text: string;
  bg: string;
  badge: string;
  hexText: string;
  hexBg: string;
} {
  if (pct === null || !Number.isFinite(pct)) {
    return {
      text: 'text-slate-400',
      bg: 'bg-slate-100 dark:bg-slate-800/50',
      badge: '—',
      hexText: '#64748b',
      hexBg: '#f1f5f9',
    };
  }
  if (pct >= 90) {
    return {
      text: 'text-blue-700 dark:text-cyan-300',
      bg: 'bg-blue-50 dark:bg-blue-500/15',
      badge: 'A+',
      hexText: '#1d4ed8',
      hexBg: '#dbeafe',
    };
  }
  if (pct >= 80) {
    return {
      text: 'text-emerald-700 dark:text-emerald-300',
      bg: 'bg-emerald-50 dark:bg-emerald-500/15',
      badge: 'A',
      hexText: '#047857',
      hexBg: '#d1fae5',
    };
  }
  if (pct >= 70) {
    return {
      text: 'text-amber-700 dark:text-amber-300',
      bg: 'bg-amber-50 dark:bg-amber-500/15',
      badge: 'B',
      hexText: '#b45309',
      hexBg: '#fef3c7',
    };
  }
  return {
    text: 'text-rose-700 dark:text-rose-300',
    bg: 'bg-rose-50 dark:bg-rose-500/15',
    badge: 'C',
    hexText: '#be123c',
    hexBg: '#ffe4e6',
  };
}

export interface ComputedRowStats {
  row: MarksSubjectRow;
  totalObtained: number;
  totalMax: number;
  rawPct: number | null;
  weightedPct: number | null;
  effectivePct: number | null;
  includedInBestOfN: boolean;
}

export interface ComputedColumnStats {
  col: MarksAssessmentColumn;
  totalObt: number;
  totalMax: number;
  avgObt: number;
  avgMax: number;
  colPct: number | null;
  minPct: number | null;
  maxPct: number | null;
  count: number;
}

export interface MarksSheetAnalytics {
  rowStats: ComputedRowStats[];
  coreRows: ComputedRowStats[];
  standaloneRows: ComputedRowStats[];
  colStats: ComputedColumnStats[];
  grandTotalObt: number;
  grandTotalMax: number;
  avgRowTotalObt: number;
  avgRowTotalMax: number;
  overallRawPct: number;
  overallAvgPct: number;
  overallWeightedPct: number;
  bestOfNPct: number;
  effectiveHeadlinePct: number;
  effectiveBestN: number;
  highestRow: ComputedRowStats | null;
  lowestRow: ComputedRowStats | null;
  tierCounts: { name: string; count: number; color: string }[];
}

export function computeMarksSheetAnalytics(sheet: MarksSheet): MarksSheetAnalytics {
  const includedCols = sheet.columns.filter((c) => c.includeInTotal);
  const weightSum = includedCols.reduce((s, c) => s + Math.max(0, Number(c.weightPct) || 0), 0);

  const rowStats: ComputedRowStats[] = sheet.rows.map((row) => {
    let totalObtained = 0;
    let totalMax = 0;
    let weightedAcc = 0;
    let weightedDen = 0;

    for (const col of sheet.columns) {
      const cell = row.cells[col.id];
      if (!cell || cell.kind === 'na' || cell.kind === 'absent') {
        if (cell?.kind === 'absent' && col.includeInTotal) {
          totalMax += Math.max(0, cell.max ?? col.defaultMax ?? 0);
        }
        continue;
      }
      if (cell.kind === 'percent') {
        const p = Number(cell.obtained);
        if (Number.isFinite(p) && col.includeInTotal) {
          const effMax = Math.max(1, cell.max ?? col.defaultMax ?? 100);
          totalObtained += (p / 100) * effMax;
          totalMax += effMax;
          if (weightSum > 0 && col.weightPct > 0) {
            weightedAcc += p * col.weightPct;
            weightedDen += col.weightPct;
          }
        }
        continue;
      }
      if (cell.obtained === null || cell.obtained === undefined || !Number.isFinite(Number(cell.obtained))) {
        continue;
      }
      const obt = Number(cell.obtained);
      const maxVal = Math.max(0, Number(cell.max ?? col.defaultMax ?? 0));
      if (col.includeInTotal) {
        totalObtained += obt;
        totalMax += maxVal;
        if (maxVal > 0 && weightSum > 0 && col.weightPct > 0) {
          weightedAcc += (obt / maxVal) * 100 * col.weightPct;
          weightedDen += col.weightPct;
        }
      }
    }

    let rawPct: number | null = totalMax > 0 ? (totalObtained / totalMax) * 100 : null;
    if (row.excludeFromCore && row.directPct !== null && row.directPct !== undefined && Number.isFinite(row.directPct)) {
      rawPct = row.directPct;
    }
    const weightedPct = weightedDen > 0 ? weightedAcc / weightedDen : rawPct;
    const effectivePct =
      sheet.calcMethod === 'weighted' ? weightedPct : rawPct;

    return {
      row,
      totalObtained: Number(totalObtained.toFixed(2)),
      totalMax: Number(totalMax.toFixed(2)),
      rawPct,
      weightedPct,
      effectivePct,
      includedInBestOfN: false,
    };
  });

  const coreRows = rowStats.filter((r) => !r.row.excludeFromCore);
  const standaloneRows = rowStats.filter((r) => r.row.excludeFromCore);

  // Best-of-N selection (respect compulsory flag first, then highest effectivePct)
  const effectiveBestN = Math.max(1, Math.min(coreRows.length || 1, Math.round(sheet.bestOfN || coreRows.length || 1)));
  const compulsoryRows = coreRows.filter((r) => r.row.compulsory && r.effectivePct !== null);
  const nonCompulsory = coreRows
    .filter((r) => !r.row.compulsory && r.effectivePct !== null)
    .sort((a, b) => (b.effectivePct ?? 0) - (a.effectivePct ?? 0));
  const bestSelected = [...compulsoryRows, ...nonCompulsory].slice(0, effectiveBestN);
  const bestIds = new Set(bestSelected.map((x) => x.row.id));
  for (const r of rowStats) {
    r.includedInBestOfN = bestIds.has(r.row.id);
  }
  const bestOfNPct =
    bestSelected.length > 0
      ? bestSelected.reduce((s, x) => s + (x.effectivePct ?? 0), 0) / bestSelected.length
      : 0;

  // Column stats over core rows
  const colStats: ComputedColumnStats[] = sheet.columns.map((col) => {
    let totalObt = 0;
    let totalMax = 0;
    let count = 0;
    const pcts: number[] = [];

    for (const r of coreRows) {
      const cell = r.row.cells[col.id];
      if (!cell || cell.kind === 'na') continue;
      if (cell.kind === 'absent') {
        const mx = Math.max(0, Number(cell.max ?? col.defaultMax ?? 0));
        totalMax += mx;
        count += 1;
        if (mx > 0) pcts.push(0);
        continue;
      }
      if (cell.kind === 'percent') {
        const p = Number(cell.obtained);
        if (!Number.isFinite(p)) continue;
        const mx = Math.max(1, Number(cell.max ?? col.defaultMax ?? 100));
        totalObt += (p / 100) * mx;
        totalMax += mx;
        count += 1;
        pcts.push(p);
        continue;
      }
      if (cell.obtained === null || cell.obtained === undefined || !Number.isFinite(Number(cell.obtained))) continue;
      const obt = Number(cell.obtained);
      const mx = Math.max(0, Number(cell.max ?? col.defaultMax ?? 0));
      totalObt += obt;
      totalMax += mx;
      count += 1;
      if (mx > 0) pcts.push((obt / mx) * 100);
    }

    return {
      col,
      totalObt: Number(totalObt.toFixed(2)),
      totalMax: Number(totalMax.toFixed(2)),
      avgObt: count > 0 ? totalObt / count : 0,
      avgMax: count > 0 ? totalMax / count : col.defaultMax,
      colPct: totalMax > 0 ? (totalObt / totalMax) * 100 : null,
      minPct: pcts.length > 0 ? Math.min(...pcts) : null,
      maxPct: pcts.length > 0 ? Math.max(...pcts) : null,
      count,
    };
  });

  const grandTotalObt = coreRows.reduce((s, r) => s + r.totalObtained, 0);
  const grandTotalMax = coreRows.reduce((s, r) => s + r.totalMax, 0);
  const avgRowTotalObt = coreRows.length > 0 ? grandTotalObt / coreRows.length : 0;
  const avgRowTotalMax = coreRows.length > 0 ? grandTotalMax / coreRows.length : 0;

  const overallRawPct = grandTotalMax > 0 ? (grandTotalObt / grandTotalMax) * 100 : 0;
  const validCorePcts = coreRows.filter((r) => r.rawPct !== null);
  const overallAvgPct =
    validCorePcts.length > 0
      ? validCorePcts.reduce((s, r) => s + (r.rawPct ?? 0), 0) / validCorePcts.length
      : 0;
  const validWeighted = coreRows.filter((r) => r.weightedPct !== null);
  const overallWeightedPct =
    validWeighted.length > 0
      ? validWeighted.reduce((s, r) => s + (r.weightedPct ?? 0), 0) / validWeighted.length
      : overallRawPct;

  const effectiveHeadlinePct =
    sheet.calcMethod === 'bestOfN'
      ? bestOfNPct
      : sheet.calcMethod === 'weighted'
      ? overallWeightedPct
      : overallRawPct;

  const sortedByPct = [...validCorePcts].sort((a, b) => (b.effectivePct ?? 0) - (a.effectivePct ?? 0));
  const highestRow = sortedByPct[0] || null;
  const lowestRow = sortedByPct[sortedByPct.length - 1] || null;

  const tiers = [
    { name: '90%+', count: 0, color: '#0ea5e9' },
    { name: '80–89%', count: 0, color: '#10b981' },
    { name: '70–79%', count: 0, color: '#f59e0b' },
    { name: '<70%', count: 0, color: '#f43f5e' },
  ];
  for (const r of validCorePcts) {
    const p = r.effectivePct ?? 0;
    if (p >= 90) tiers[0].count += 1;
    else if (p >= 80) tiers[1].count += 1;
    else if (p >= 70) tiers[2].count += 1;
    else tiers[3].count += 1;
  }

  return {
    rowStats,
    coreRows,
    standaloneRows,
    colStats,
    grandTotalObt: Number(grandTotalObt.toFixed(2)),
    grandTotalMax: Number(grandTotalMax.toFixed(2)),
    avgRowTotalObt,
    avgRowTotalMax,
    overallRawPct,
    overallAvgPct,
    overallWeightedPct,
    bestOfNPct,
    effectiveHeadlinePct,
    effectiveBestN,
    highestRow,
    lowestRow,
    tierCounts: tiers,
  };
}

// --- DEFAULT TABLES & PRESETS ---
export const DEFAULT_TABLES: ScheduleTable[] = [
  {
    id: 'tbl_preboard_practical',
    title: 'Pre-Board Practical Schedule',
    category: 'practical',
    description: 'Track ISC/CBSE Class XI–XII practical exam dates, batch timings, apparatus readiness & viva slots.',
    columns: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'time', label: 'Batch Time', type: 'time' },
      { key: 'subject', label: 'Subject / Experiment', type: 'text' },
      { key: 'venue', label: 'Lab / Batch', type: 'text' },
      { key: 'status', label: 'Status', type: 'singleSelect', options: DEFAULT_STATUS_OPTIONS },
      { key: 'max_marks', label: 'Max Marks', type: 'integer' },
      { key: 'notes', label: 'Remarks', type: 'text' },
    ],
    rows: [
      {
        id: 'r_p1',
        cells: {
          date: '2026-12-22',
          time: '09:00',
          subject: 'Physics (Lens & Meter Bridge + Viva)',
          venue: 'Physics Lab 1 · Batch A',
          status: 'Scheduled',
          max_marks: '30',
          notes: 'Carry signed practical file & calculator',
        },
      },
      {
        id: 'r_p2',
        cells: {
          date: '2026-12-24',
          time: '11:30',
          subject: 'Chemistry (KMnO4 Titration & Salt C-10)',
          venue: 'Chem Lab 2 · Batch A',
          status: 'File Ready',
          max_marks: '30',
          notes: 'Verify confirmatory wet tests & indicator endpoint',
        },
      },
      {
        id: 'r_p3',
        cells: {
          date: '2026-12-27',
          time: '09:00',
          subject: 'Computer Science (Java ISC PDM Paper 2)',
          venue: 'CS Lab · Terminal 14',
          status: 'Scheduled',
          max_marks: '30',
          notes: 'Include VDT & IPO trace in documentation',
        },
      },
    ],
  },
  {
    id: 'tbl_sports_day',
    title: 'Sports Day Events List',
    category: 'sports',
    description: 'Manage track heats, field finals, inter-house matches, reporting times & house points.',
    columns: [
      { key: 'date', label: 'Event Date', type: 'date' },
      { key: 'time', label: 'Reporting Time', type: 'time' },
      { key: 'event', label: 'Event / Heat', type: 'text' },
      { key: 'venue', label: 'Arena / Track', type: 'text' },
      { key: 'status', label: 'Status', type: 'singleSelect', options: DEFAULT_STATUS_OPTIONS },
      { key: 'tags', label: 'Houses / Tags', type: 'multiSelect', options: ['Red', 'Blue', 'Green', 'Gold'] },
      { key: 'points', label: 'Score / Timing', type: 'float' },
    ],
    rows: [
      {
        id: 'r_s1',
        cells: {
          date: '2026-12-29',
          time: '08:30',
          event: 'March Past & Opening Ceremony',
          venue: 'Main Stadium Ground',
          status: 'Scheduled',
          tags: 'Red, Blue, Green, Gold',
          points: '0',
        },
      },
      {
        id: 'r_s2',
        cells: {
          date: '2026-12-29',
          time: '10:15',
          event: '400m Senior Boys Final',
          venue: '400m Track Lane 3',
          status: 'Confirmed',
          tags: 'Blue',
          points: '10.0',
        },
      },
      {
        id: 'r_s3',
        cells: {
          date: '2026-12-30',
          time: '14:00',
          event: 'Inter-House Relay 4x100m',
          venue: 'North Straight',
          status: 'Scheduled',
          tags: 'Blue, Gold',
          points: '5.5',
        },
      },
    ],
  },
];

export function createTerm1Cl11PairedPreset(): MarksSheet {
  const mk = (obt: number, max: number | null = null): MarksCellValue => ({
    kind: 'score',
    obtained: obt,
    max,
  });
  return {
    id: `ms_term1_cl11_${Date.now().toString(36)}`,
    title: 'TERM 1 CL 11',
    subtitle: 'Variable max marks per subject (20/80 vs 30/70 split)',
    displayMode: 'paired',
    calcMethod: 'raw',
    bestOfN: 4,
    columns: [
      { id: 'monday_test', name: 'Monday Test', defaultMax: 40, weightPct: 20, includeInTotal: true },
      { id: 'project', name: 'Project', defaultMax: 20, weightPct: 20, includeInTotal: true },
      { id: 'ia', name: 'Internal Assessment', defaultMax: 10, weightPct: 10, includeInTotal: true },
      { id: 'half_yearly', name: 'Half Yearly Exam', defaultMax: 80, weightPct: 50, includeInTotal: true },
    ],
    rows: [
      {
        id: 'sub_el',
        subject: 'English Language',
        compulsory: true,
        cells: { monday_test: mk(32, 40), project: mk(20, 20), ia: mk(10, 10), half_yearly: mk(55.5, 80) },
      },
      {
        id: 'sub_elit',
        subject: 'English Literature',
        cells: { monday_test: mk(27, 40), project: mk(20, 20), ia: mk(10, 10), half_yearly: mk(73, 80) },
      },
      {
        id: 'sub_math',
        subject: 'Mathematics',
        cells: { monday_test: mk(27, 40), project: mk(20, 20), ia: mk(10, 10), half_yearly: mk(75, 80) },
      },
      {
        id: 'sub_phy',
        subject: 'Physics',
        cells: { monday_test: mk(29, 40), project: mk(30, 30), ia: mk(10, 10), half_yearly: mk(54, 70) },
      },
      {
        id: 'sub_chem',
        subject: 'Chemistry',
        cells: { monday_test: mk(35, 40), project: mk(30, 30), ia: mk(10, 10), half_yearly: mk(68, 70) },
      },
      {
        id: 'sub_cs',
        subject: 'Computer Science',
        cells: { monday_test: mk(40, 40), project: mk(30, 30), ia: mk(10, 10), half_yearly: mk(67.5, 70) },
      },
    ],
  };
}

export function createUniformCompactPreset(): MarksSheet {
  const mk = (obt: number): MarksCellValue => ({
    kind: 'score',
    obtained: obt,
    max: null,
  });
  return {
    id: `ms_uniform_${Date.now().toString(36)}`,
    title: 'Class X Half-Yearly',
    subtitle: 'Uniform max marks across core subjects + standalone GK %',
    displayMode: 'compact',
    calcMethod: 'raw',
    bestOfN: 5,
    columns: [
      { id: 'monday_test', name: 'Monday Test', defaultMax: 25, weightPct: 25, includeInTotal: true },
      { id: 'project', name: 'Project', defaultMax: 20, weightPct: 20, includeInTotal: true },
      { id: 'ia', name: 'Internal Assessment', defaultMax: 10, weightPct: 10, includeInTotal: true },
      { id: 'half_yearly', name: 'Half Yearly Exam', defaultMax: 50, weightPct: 45, includeInTotal: true },
    ],
    rows: [
      { id: 'u_el', subject: 'English Language', cells: { monday_test: mk(23), project: mk(20), ia: mk(10), half_yearly: mk(46) } },
      { id: 'u_elit', subject: 'English Literature', cells: { monday_test: mk(22), project: mk(20), ia: mk(10), half_yearly: mk(50) } },
      { id: 'u_hi', subject: 'L2 (Hindi)', cells: { monday_test: mk(24.5), project: mk(20), ia: mk(10), half_yearly: mk(47) } },
      { id: 'u_math', subject: 'Mathematics', cells: { monday_test: mk(25), project: mk(20), ia: mk(10), half_yearly: mk(49.5) } },
      { id: 'u_sst', subject: 'Social Studies', cells: { monday_test: mk(22), project: mk(20), ia: mk(10), half_yearly: mk(47.5) } },
      { id: 'u_sci', subject: 'General Science', cells: { monday_test: mk(24.5), project: mk(19), ia: mk(10), half_yearly: mk(49) } },
      { id: 'u_cs', subject: 'Computer Studies', cells: { monday_test: mk(23.75), project: mk(20), ia: mk(10), half_yearly: mk(44.5) } },
      {
        id: 'u_gk',
        subject: 'General Knowledge',
        excludeFromCore: true,
        standaloneLabel: '< Percentage',
        directPct: 100,
        cells: { monday_test: { kind: 'score', obtained: 25, max: 25 }, project: { kind: 'na', obtained: null, max: null }, ia: { kind: 'na', obtained: null, max: null }, half_yearly: { kind: 'na', obtained: null, max: null } },
      },
    ],
  };
}

export function createBlankMarksSheet(title = 'New Term Marks'): MarksSheet {
  return {
    id: `ms_${Date.now().toString(36)}`,
    title,
    subtitle: 'Custom hybrid marks sheet',
    displayMode: 'paired',
    calcMethod: 'raw',
    bestOfN: 4,
    columns: [
      { id: 'unit_test', name: 'Unit Test', defaultMax: 25, weightPct: 20, includeInTotal: true },
      { id: 'project', name: 'Project / Practical', defaultMax: 25, weightPct: 20, includeInTotal: true },
      { id: 'final_exam', name: 'Term Exam', defaultMax: 50, weightPct: 60, includeInTotal: true },
    ],
    rows: [
      {
        id: `sub_${Date.now().toString(36)}_1`,
        subject: 'English',
        cells: {
          unit_test: { kind: 'score', obtained: 22, max: 25 },
          project: { kind: 'score', obtained: 23, max: 25 },
          final_exam: { kind: 'score', obtained: 44, max: 50 },
        },
      },
      {
        id: `sub_${Date.now().toString(36)}_2`,
        subject: 'Mathematics',
        cells: {
          unit_test: { kind: 'score', obtained: 24, max: 25 },
          project: { kind: 'score', obtained: 24, max: 25 },
          final_exam: { kind: 'score', obtained: 47, max: 50 },
        },
      },
    ],
  };
}

export function getDefaultMarksSheets(): MarksSheet[] {
  const s1 = createTerm1Cl11PairedPreset();
  s1.id = 'ms_term1_cl11_default';
  const s2 = createUniformCompactPreset();
  s2.id = 'ms_uniform_default';
  return [s1, s2];
}

export function migrateSchedulesPayload(raw: Partial<MySchedulesPayload> | null | undefined): MySchedulesPayload {
  const tables =
    raw && Array.isArray(raw.tables) && raw.tables.length > 0
      ? raw.tables.map((t) => ({
          ...t,
          columns: (t.columns || []).map((c) => ({
            ...c,
            type: c.type || 'text',
            options: c.type === 'status' && (!c.options || c.options.length === 0) ? DEFAULT_STATUS_OPTIONS : c.options,
          })),
        }))
      : DEFAULT_TABLES;

  let marksSheets: MarksSheet[] = [];
  if (raw && Array.isArray(raw.marksSheets) && raw.marksSheets.length > 0) {
    marksSheets = raw.marksSheets;
  } else if (raw && Array.isArray(raw.marksSubjects) && raw.marksSubjects.length > 0) {
    // Migrate legacy flat marks ledger cleanly
    marksSheets = [
      {
        id: 'ms_migrated_legacy',
        title: 'Term Marks',
        subtitle: 'Migrated from legacy marks ledger',
        displayMode: 'paired',
        calcMethod: 'raw',
        bestOfN: raw.bestOfN || 4,
        columns: [
          { id: 'score', name: 'Final Exam', defaultMax: 100, weightPct: 100, includeInTotal: true },
        ],
        rows: raw.marksSubjects.map((m) => ({
          id: m.id,
          subject: m.subject,
          cells: {
            score: { kind: 'score', obtained: Number(m.obtained) || 0, max: Math.max(1, Number(m.max) || 100) },
          },
        })),
      },
    ];
  } else {
    marksSheets = getDefaultMarksSheets();
  }

  return {
    tables,
    marksSheets,
    activeMarksSheetId: raw?.activeMarksSheetId || marksSheets[0]?.id,
    workbook: raw?.workbook || null,
  };
}
