import type { CSSProperties } from 'react';
import type {
  ComputedRowStats,
  MarksAssessmentColumn,
  MarksCellValue,
  MarksCondMetric,
  MarksCondOp,
  MarksConditionalRule,
  MarksSheet,
  MarksTableColorDesign,
  MarksTableThemeId,
} from '../types/mySchedules';

export interface MarksTablePresetMeta {
  id: Exclude<MarksTableThemeId, 'custom'>;
  name: string;
  description: string;
  design: MarksTableColorDesign;
}

export const MARKS_TABLE_DESIGN_PRESETS: MarksTablePresetMeta[] = [
  {
    id: 'midnight-violet',
    name: 'Midnight Violet',
    description: 'Deep indigo headers, crimson percentage strip & teal summary footer',
    design: {
      themeId: 'midnight-violet',
      cornerBg: '#09090b',
      headerBg: '#3b208f',
      subHeaderBg: '#2c1570',
      subjectColBg: '#432494',
      totalObtBg: '#6d0f33',
      totalMaxBg: '#d97706',
      pctColBg: '#6d0f33',
      footerBg: '#0f4c5c',
      footerAccentBg: '#86198f',
      scoreCellBg: '#0a1224',
      maxCellBg: '#050814',
    },
  },
  {
    id: 'ocean-slate',
    name: 'Oceanic Slate',
    description: 'Precision cobalt headers with dark slate cells & cyan totals',
    design: {
      themeId: 'ocean-slate',
      cornerBg: '#020617',
      headerBg: '#1e3a8a',
      subHeaderBg: '#172554',
      subjectColBg: '#1d4ed8',
      totalObtBg: '#0369a1',
      totalMaxBg: '#0f766e',
      pctColBg: '#0c4a6e',
      footerBg: '#0f172a',
      footerAccentBg: '#0284c7',
      scoreCellBg: '#0b1325',
      maxCellBg: '#060c1a',
    },
  },
  {
    id: 'emerald-ledger',
    name: 'Emerald Ledger',
    description: 'Forest green ledger styling with gold max highlights',
    design: {
      themeId: 'emerald-ledger',
      cornerBg: '#022c22',
      headerBg: '#065f46',
      subHeaderBg: '#064e3b',
      subjectColBg: '#047857',
      totalObtBg: '#0f766e',
      totalMaxBg: '#ca8a04',
      pctColBg: '#115e59',
      footerBg: '#14532d',
      footerAccentBg: '#059669',
      scoreCellBg: '#06201a',
      maxCellBg: '#031510',
    },
  },
  {
    id: 'crimson-velvet',
    name: 'Crimson Velvet',
    description: 'Warm burgundy contrast headers with amber accent totals',
    design: {
      themeId: 'crimson-velvet',
      cornerBg: '#1c0a12',
      headerBg: '#881337',
      subHeaderBg: '#4c0519',
      subjectColBg: '#9f1239',
      totalObtBg: '#9a3412',
      totalMaxBg: '#b45309',
      pctColBg: '#7f1d1d',
      footerBg: '#27272a',
      footerAccentBg: '#e11d48',
      scoreCellBg: '#180c14',
      maxCellBg: '#0f070c',
    },
  },
  {
    id: 'amber-graphite',
    name: 'Amber Graphite',
    description: 'Clean neutral graphite grid with warm amber highlights',
    design: {
      themeId: 'amber-graphite',
      cornerBg: '#09090b',
      headerBg: '#27272a',
      subHeaderBg: '#18181b',
      subjectColBg: '#3f3f46',
      totalObtBg: '#92400e',
      totalMaxBg: '#b45309',
      pctColBg: '#78350f',
      footerBg: '#1e293b',
      footerAccentBg: '#d97706',
      scoreCellBg: '#111827',
      maxCellBg: '#090d16',
    },
  },
];

export function resolveMarksTableDesign(sheet: MarksSheet): MarksTableColorDesign {
  if (sheet.tableDesign) {
    return sheet.tableDesign;
  }
  return MARKS_TABLE_DESIGN_PRESETS[0].design;
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = String(hex || '').trim();
  if (!/^#[0-9a-f]{6}$/i.test(clean)) return null;
  return [
    parseInt(clean.slice(1, 3), 16),
    parseInt(clean.slice(3, 5), 16),
    parseInt(clean.slice(5, 7), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  if (!a || !b) return hexA;
  const f = Math.max(0, Math.min(1, t));
  return rgbToHex(
    a[0] + (b[0] - a[0]) * f,
    a[1] + (b[1] - a[1]) * f,
    a[2] + (b[2] - a[2]) * f
  );
}

export function getContrastTextHex(bgHex: string): string {
  const rgb = parseHexRgb(bgHex);
  if (!rgb) return '#f8fafc';
  // Relative luminance
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.42 ? '#0f172a' : '#f8fafc';
}

function getColumnNumericMetric(
  cell: MarksCellValue | undefined,
  col: MarksAssessmentColumn | undefined,
  metric: MarksCondMetric
): number | null {
  if (!cell || cell.kind === 'na') return null;
  const effMax = Math.max(1, Number(cell.max ?? col?.defaultMax ?? 100));
  if (cell.kind === 'absent') {
    return 0;
  }
  if (cell.obtained === null || cell.obtained === undefined || !Number.isFinite(Number(cell.obtained))) {
    return null;
  }
  const val = Number(cell.obtained);
  if (cell.kind === 'percent') {
    return metric === 'pct' ? val : (val / 100) * effMax;
  }
  return metric === 'pct' ? (val / effMax) * 100 : val;
}

function compareOp(lhs: number, op: MarksCondOp, rhs1: number, rhs2?: number | null): boolean {
  switch (op) {
    case '>':
      return lhs > rhs1;
    case '>=':
      return lhs >= rhs1;
    case '<':
      return lhs < rhs1;
    case '<=':
      return lhs <= rhs1;
    case '==':
      return Math.abs(lhs - rhs1) < 1e-6;
    case '!=':
      return Math.abs(lhs - rhs1) >= 1e-6;
    case 'between': {
      const lo = Math.min(rhs1, rhs2 ?? rhs1);
      const hi = Math.max(rhs1, rhs2 ?? rhs1);
      return lhs >= lo && lhs <= hi;
    }
  }
}

export interface EvaluatedCellFormat {
  style: CSSProperties;
  matchedRuleNames: string[];
}

export function evaluateMarksCellFormatting(params: {
  sheet: MarksSheet;
  rowStats: ComputedRowStats;
  targetId: string; // col.id | '__total__' | '__percentage__'
  targetPct: number;
  baseBgHex?: string;
}): EvaluatedCellFormat {
  const { sheet, rowStats, targetId, targetPct, baseBgHex } = params;
  const rules = sheet.conditionalRules || [];
  const style: CSSProperties = {};
  const matchedRuleNames: string[] = [];

  if (baseBgHex) {
    style.backgroundColor = baseBgHex;
  }

  // Determine numeric value of current target cell
  const getTargetVal = (metric: MarksCondMetric): number | null => {
    if (targetId === '__percentage__') {
      return rowStats.effectivePct;
    }
    if (targetId === '__total__') {
      return metric === 'pct' ? rowStats.rawPct : rowStats.totalObtained;
    }
    const col = sheet.columns.find((c) => c.id === targetId);
    const cell = rowStats.row.cells[targetId];
    return getColumnNumericMetric(cell, col, metric);
  };

  for (const rule of rules) {
    if (!rule.enabled) continue;
    const isColCell = targetId !== '__total__' && targetId !== '__percentage__';
    const matchesTarget =
      rule.targetColId === targetId || (rule.targetColId === 'all' && isColCell);
    if (!matchesTarget) continue;

    const lhs = getTargetVal(rule.metric);
    if (lhs === null || !Number.isFinite(lhs)) continue;

    if (rule.ruleMode === 'scale') {
      const minV = Number(rule.scaleMin ?? 0);
      const maxV = Number(rule.scaleMax ?? 100);
      const minC = rule.scaleMinColor || '#7f1d1d';
      const maxC = rule.scaleMaxColor || '#065f46';
      const midC = rule.scaleMidColor;
      const midV =
        rule.scaleMid !== null && rule.scaleMid !== undefined
          ? Number(rule.scaleMid)
          : (minV + maxV) / 2;

      let resolvedBg = minC;
      if (maxV > minV) {
        if (midC && midV > minV && midV < maxV) {
          if (lhs <= midV) {
            resolvedBg = lerpHex(minC, midC, (lhs - minV) / (midV - minV));
          } else {
            resolvedBg = lerpHex(midC, maxC, (lhs - midV) / (maxV - midV));
          }
        } else {
          resolvedBg = lerpHex(minC, maxC, (lhs - minV) / (maxV - minV));
        }
      }
      style.backgroundColor = resolvedBg;
      style.color = getContrastTextHex(resolvedBg);
      matchedRuleNames.push(rule.name);
      continue;
    }

    if (rule.ruleMode === 'discrete') {
      const op = rule.operator || '>=';
      const v1 = Number(rule.value1 ?? 0);
      const v2 = rule.value2 ?? null;
      if (compareOp(lhs, op, v1, v2)) {
        if (rule.bgHex) {
          style.backgroundColor = rule.bgHex;
          style.color = rule.textHex || getContrastTextHex(rule.bgHex);
        } else if (rule.textHex) {
          style.color = rule.textHex;
        }
        if (rule.borderHex) {
          style.boxShadow = `inset 0 0 0 2px ${rule.borderHex}`;
        }
        matchedRuleNames.push(rule.name);
      }
      continue;
    }

    if (rule.ruleMode === 'cross-cell') {
      const refTarget = rule.referenceTarget || '__row_avg__';
      // Never compare a column to itself trivially unless offset makes sense, still allow safely
      let refVal: number | null = null;
      if (refTarget === '__row_avg__') {
        refVal = rowStats.effectivePct;
      } else if (refTarget === '__target_pct__') {
        refVal = targetPct;
      } else if (refTarget === '__percentage__') {
        refVal = rowStats.effectivePct;
      } else {
        const refCol = sheet.columns.find((c) => c.id === refTarget);
        const refCell = rowStats.row.cells[refTarget];
        refVal = getColumnNumericMetric(refCell, refCol, rule.metric);
      }
      if (refVal === null || !Number.isFinite(refVal)) continue;

      const rhs = refVal + Number(rule.crossOffset ?? 0);
      const op = rule.crossOperator || '>';
      if (compareOp(lhs, op, rhs)) {
        if (rule.bgHex) {
          style.backgroundColor = rule.bgHex;
          style.color = rule.textHex || getContrastTextHex(rule.bgHex);
        } else if (rule.textHex) {
          style.color = rule.textHex;
        }
        if (rule.borderHex) {
          style.boxShadow = `inset 0 0 0 2px ${rule.borderHex}`;
        }
        matchedRuleNames.push(rule.name);
      }
    }
  }

  return { style, matchedRuleNames };
}

export function createConditionalRulePreset(
  preset: 'heat-scale' | 'distinction-90' | 'below-target-cross' | 'col-improve-cross',
  cols: MarksAssessmentColumn[]
): MarksConditionalRule {
  const uid = `cr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const firstCol = cols[0]?.id || 'all';
  const lastCol = cols[cols.length - 1]?.id || firstCol;

  switch (preset) {
    case 'heat-scale':
      return {
        id: uid,
        name: 'Heat Color Scale (Red → Amber → Emerald)',
        enabled: true,
        targetColId: 'all',
        ruleMode: 'scale',
        metric: 'pct',
        scaleMin: 50,
        scaleMid: 78,
        scaleMax: 98,
        scaleMinColor: '#7f1d1d',
        scaleMidColor: '#92400e',
        scaleMaxColor: '#065f46',
      };
    case 'distinction-90':
      return {
        id: uid,
        name: 'Distinction Marks (90% – 100%)',
        enabled: true,
        targetColId: 'all',
        ruleMode: 'discrete',
        metric: 'pct',
        operator: 'between',
        value1: 90,
        value2: 100,
        bgHex: '#065f46',
        textHex: '#a7f3d0',
        borderHex: '#10b981',
      };
    case 'below-target-cross':
      return {
        id: uid,
        name: 'Below Target % Alert (Cross-Cell)',
        enabled: true,
        targetColId: '__percentage__',
        ruleMode: 'cross-cell',
        metric: 'pct',
        referenceTarget: '__target_pct__',
        crossOperator: '<',
        crossOffset: 0,
        bgHex: '#881337',
        textHex: '#ffe4e6',
        borderHex: '#fb7185',
      };
    case 'col-improve-cross':
      return {
        id: uid,
        name: `Improved vs ${cols[0]?.name || 'First Exam'} (+5%)`,
        enabled: true,
        targetColId: lastCol,
        ruleMode: 'cross-cell',
        metric: 'pct',
        referenceTarget: firstCol,
        crossOperator: '>=',
        crossOffset: 5,
        bgHex: '#1e3a8a',
        textHex: '#bae6fd',
        borderHex: '#38bdf8',
      };
  }
}
