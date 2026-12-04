import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calculator,
  Clock,
  Code2,
  Copy,
  Eye,
  EyeOff,
  FlaskConical,
  GitBranch,
  Play,
  Plus,
  Repeat,
  Square,
  Trash2,
  Variable,
} from 'lucide-react';
import { evalBoolCondition, evalMathExpr } from '../../engine/shapeEquations';

export type LabMode = 'physics' | 'chemistry';

export type LabBlockType =
  | 'phys_pendulum'
  | 'phys_vernier'
  | 'phys_screw_gauge'
  | 'phys_spherometer'
  | 'phys_hookes'
  | 'phys_stokes'
  | 'phys_resonance'
  | 'chem_tube_action'
  | 'chem_add_salt'
  | 'chem_add_water'
  | 'chem_add_reagent'
  | 'chem_indicator'
  | 'chem_burner'
  | 'chem_titration'
  | 'chem_divide_parts'
  | 'chem_custom_spec'
  | 'repeat'
  | 'for_loop'
  | 'while_loop'
  | 'do_while'
  | 'if_cond'
  | 'switch_case'
  | 'delay_ms'
  | 'set_var'
  | 'unary_op'
  | 'create_array'
  | 'sort_array'
  | 'search_array'
  | 'math_eval';

export type LabCategory = 'apparatus' | 'logic' | 'variables' | 'math';

export interface LabElseIfBranch {
  id: string;
  condition: string;
  children: LabBlockNode[];
}

export interface LabSwitchCase {
  id: string;
  matchValue: string;
  children: LabBlockNode[];
}

export interface LabBlockNode {
  id: string;
  type: LabBlockType;
  enabled: boolean;
  // Apparatus params
  param1?: string;
  param2?: string;
  param3?: string;
  boolFlag?: boolean;
  // Logic & Loops
  count?: string;
  varName?: string;
  initVar?: string;
  initExpr?: string;
  condition?: string;
  stepExpr?: string;
  ifMode?: 'if' | 'if_else' | 'ladder';
  elseIfBranches?: LabElseIfBranch[];
  elseChildren?: LabBlockNode[];
  switchExpr?: string;
  switchCases?: LabSwitchCase[];
  defaultChildren?: LabBlockNode[];
  // Vars / Arrays / Math
  expr?: string;
  unaryOp?: 'inc' | 'dec' | 'neg' | 'not' | 'bitnot' | 'add_assign' | 'sub_assign' | 'mul_assign' | 'div_assign';
  arrayValues?: string;
  sortOrder?: 'asc' | 'desc';
  searchAlgo?: 'linear' | 'binary';
  targetExpr?: string;
  resultVar?: string;
  children?: LabBlockNode[];
}

export interface PhysicsExecutionPayload {
  activeExp?: 'pendulum' | 'vernier' | 'screw_gauge' | 'spherometer' | 'hookes_law' | 'stokes_law' | 'resonance_tube';
  pendulumLength?: number;
  pendulumGravity?: number;
  pendulumAmplitudeDeg?: number;
  mainScaleMm?: number;
  vernierCoincide?: number;
  pitchScaleMm?: number;
  circularDiv?: number;
  spherometerLegDist?: number;
  spherometerShedHeight?: number;
  springConstant?: number;
  appliedLoadKg?: number;
  ballRadiusMm?: number;
  tuningFrequencyHz?: number;
  waterLevelCm?: number;
}

export interface ChemistryExecutionPayload {
  tubeAction?: 'take_empty' | 'mount_tube';
  slotId?: number;
  addSalt?: string;
  waterMl?: number;
  addReagents?: string[];
  addIndicator?: string | null;
  burner?: { heating?: boolean; flame?: 'blue' | 'yellow' };
  titration?: { buretteVolumeMl?: number; stopcockOpen?: boolean; indicator?: string };
  divideIntoParts?: number;
  customAppearance?: { customColor?: string; precipitate?: string; pptColor?: string };
}

export interface LabExecutionStep {
  physicsPatch: PhysicsExecutionPayload;
  chemistryPatch: ChemistryExecutionPayload;
  delayAfterMs: number;
  logs: string[];
}

export interface LabExecutionResult {
  physicsPatch: PhysicsExecutionPayload;
  chemistryPatch: ChemistryExecutionPayload;
  variables: Record<string, number>;
  arrays: Record<string, number[]>;
  logs: string[];
  steps: LabExecutionStep[];
}

let labCounter = 300;
export function nextLabBlockId(prefix = 'lblk'): string {
  labCounter += 1;
  return `${prefix}_${labCounter}_${Math.random().toString(36).slice(2, 5)}`;
}

export function createDefaultLabBlock(type: LabBlockType): LabBlockNode {
  const id = nextLabBlockId(type);
  switch (type) {
    case 'phys_pendulum':
      return { id, type, enabled: true, param1: '1.2', param2: '9.81', param3: '15' };
    case 'phys_vernier':
      return { id, type, enabled: true, param1: '2.4', param2: '4' };
    case 'phys_screw_gauge':
      return { id, type, enabled: true, param1: '5.5', param2: '28' };
    case 'phys_spherometer':
      return { id, type, enabled: true, param1: '4.0', param2: '0.35' };
    case 'phys_hookes':
      return { id, type, enabled: true, param1: '40', param2: '1.2' };
    case 'phys_stokes':
      return { id, type, enabled: true, param1: '3.0' };
    case 'phys_resonance':
      return { id, type, enabled: true, param1: '512', param2: '16.8' };
    case 'chem_tube_action':
      return { id, type, enabled: true, param1: 'take_empty', param2: '1' };
    case 'chem_add_salt':
      return { id, type, enabled: true, param1: 'cu' };
    case 'chem_add_water':
      return { id, type, enabled: true, param1: '6' };
    case 'chem_add_reagent':
      return { id, type, enabled: true, param1: 'nh4oh' };
    case 'chem_indicator':
      return { id, type, enabled: true, param1: 'phenolphthalein' };
    case 'chem_burner':
      return { id, type, enabled: true, boolFlag: true, param1: 'blue' };
    case 'chem_titration':
      return { id, type, enabled: true, param1: '22.4', param2: 'phenolphthalein', boolFlag: true };
    case 'chem_divide_parts':
      return { id, type, enabled: true, param1: '3' };
    case 'chem_custom_spec':
      return { id, type, enabled: true, param1: '#38bdf8', param2: 'Deep Blue Complex' };
    case 'repeat':
      return { id, type, enabled: true, count: '3', varName: 'i', children: [] };
    case 'for_loop':
      return { id, type, enabled: true, initVar: 'k', initExpr: '0', condition: 'k < 3', stepExpr: 'k + 1', children: [] };
    case 'while_loop':
      return { id, type, enabled: true, condition: 'k < 3', children: [] };
    case 'do_while':
      return { id, type, enabled: true, condition: 'k < 2', children: [] };
    case 'if_cond':
      return {
        id,
        type,
        enabled: true,
        ifMode: 'if_else',
        condition: 'i % 2 == 0',
        children: [],
        elseIfBranches: [],
        elseChildren: [],
      };
    case 'switch_case':
      return {
        id,
        type,
        enabled: true,
        switchExpr: 'i % 2',
        switchCases: [
          { id: nextLabBlockId('case'), matchValue: '0', children: [] },
          { id: nextLabBlockId('case'), matchValue: '1', children: [] },
        ],
        defaultChildren: [],
      };
    case 'delay_ms':
      return { id, type, enabled: true, param1: '600' };
    case 'set_var':
      return { id, type, enabled: true, varName: 'len', expr: 'Math.pow(1.2, 2)' };
    case 'unary_op':
      return { id, type, enabled: true, varName: 'k', unaryOp: 'inc', expr: '1' };
    case 'create_array':
      return { id, type, enabled: true, varName: 'trials', arrayValues: '0.8, 1.2, 1.6, 2.0' };
    case 'sort_array':
      return { id, type, enabled: true, varName: 'trials', sortOrder: 'asc' };
    case 'search_array':
      return { id, type, enabled: true, varName: 'trials', searchAlgo: 'binary', targetExpr: '1.2', resultVar: 'foundIdx' };
    case 'math_eval':
      return { id, type, enabled: true, varName: 'period', expr: '2 * Math.PI * Math.sqrt(1.2 / 9.81)' };
  }
}

export const INITIAL_PHYSICS_BLOCKS: LabBlockNode[] = [
  { id: 'pb_arr', type: 'create_array', enabled: true, varName: 'lengths', arrayValues: '1.4, 0.8, 1.15' },
  { id: 'pb_sort', type: 'sort_array', enabled: true, varName: 'lengths', sortOrder: 'asc' },
  {
    id: 'pb_for',
    type: 'for_loop',
    enabled: true,
    initVar: 'i',
    initExpr: '0',
    condition: 'i < 3',
    stepExpr: 'i + 1',
    children: [
      { id: 'pb_eval', type: 'math_eval', enabled: true, varName: 'T_calc', expr: '2 * Math.PI * Math.sqrt(lengths[i] / 9.81)' },
      { id: 'pb_pen', type: 'phys_pendulum', enabled: true, param1: 'lengths[i]', param2: '9.81', param3: '15' },
    ],
  },
];

export const INITIAL_CHEMISTRY_BLOCKS: LabBlockNode[] = [
  { id: 'cb_1', type: 'chem_tube_action', enabled: true, param1: 'take_empty', param2: '1' },
  { id: 'cb_2', type: 'chem_add_salt', enabled: true, param1: 'cu' },
  { id: 'cb_3', type: 'chem_add_water', enabled: true, param1: '6' },
  { id: 'cb_if', type: 'if_cond', enabled: true, ifMode: 'if_else', condition: 'true', children: [
    { id: 'cb_reg', type: 'chem_add_reagent', enabled: true, param1: 'nh4oh' },
  ], elseChildren: [] },
];

export function executeLabBlocks(blocks: LabBlockNode[]): LabExecutionResult {
  const vars: Record<string, number> = {};
  const arrays: Record<string, number[]> = {};
  const logs: string[] = [];
  const physicsPatch: PhysicsExecutionPayload = {};
  const chemistryPatch: ChemistryExecutionPayload = { addReagents: [] };

  const steps: LabExecutionStep[] = [];
  let curStepPhys: PhysicsExecutionPayload = {};
  let curStepChem: ChemistryExecutionPayload = { addReagents: [] };
  let curStepLogs: string[] = [];

  const flushStep = (delayAfterMs: number) => {
    steps.push({
      physicsPatch: { ...curStepPhys },
      chemistryPatch: {
        ...curStepChem,
        addReagents: curStepChem.addReagents ? [...curStepChem.addReagents] : [],
      },
      delayAfterMs,
      logs: [...curStepLogs],
    });
    curStepPhys = {};
    curStepChem = { addReagents: [] };
    curStepLogs = [];
  };

  function runList(list: LabBlockNode[]) {
    for (const blk of list) {
      if (!blk.enabled) continue;

      if (blk.type === 'delay_ms') {
        const ms = Math.max(0, Math.round(evalMathExpr(blk.param1, vars, 600, arrays)));
        const msg = `Delay(${ms} ms)`;
        logs.push(msg);
        curStepLogs.push(msg);
        flushStep(ms);
        continue;
      }

      if (blk.type === 'set_var' || blk.type === 'math_eval') {
        const vn = (blk.varName || 'v').trim();
        if (vn) {
          const val = evalMathExpr(blk.expr, vars, 0, arrays);
          vars[vn] = val;
          logs.push(`${vn} = ${Number(val.toFixed(4))}`);
        }
        continue;
      }

      if (blk.type === 'unary_op') {
        const vn = (blk.varName || 'k').trim();
        const cur = vars[vn] ?? 0;
        const op = evalMathExpr(blk.expr, vars, 1, arrays);
        let next = cur;
        switch (blk.unaryOp || 'inc') {
          case 'inc': next = cur + 1; break;
          case 'dec': next = cur - 1; break;
          case 'neg': next = -cur; break;
          case 'not': next = cur ? 0 : 1; break;
          case 'bitnot': next = ~(cur | 0); break;
          case 'add_assign': next = cur + op; break;
          case 'sub_assign': next = cur - op; break;
          case 'mul_assign': next = cur * op; break;
          case 'div_assign': next = Math.abs(op) > 1e-8 ? cur / op : cur; break;
        }
        vars[vn] = next;
        logs.push(`${vn} -> ${Number(next.toFixed(4))}`);
        continue;
      }

      if (blk.type === 'create_array') {
        const an = (blk.varName || 'arr').trim();
        const parsed = (blk.arrayValues || '1, 2, 3').split(',').map((s) => evalMathExpr(s.trim(), vars, 0, arrays));
        arrays[an] = parsed;
        vars[`${an}_len`] = parsed.length;
        logs.push(`Array ${an} = [${parsed.join(', ')}]`);
        continue;
      }

      if (blk.type === 'sort_array') {
        const an = (blk.varName || 'arr').trim();
        const cur = arrays[an] ? [...arrays[an]] : [];
        cur.sort((a, b) => (blk.sortOrder === 'desc' ? b - a : a - b));
        arrays[an] = cur;
        logs.push(`Sorted ${an} (${blk.sortOrder || 'asc'}): [${cur.join(', ')}]`);
        continue;
      }

      if (blk.type === 'search_array') {
        const an = (blk.varName || 'arr').trim();
        const target = evalMathExpr(blk.targetExpr, vars, 0, arrays);
        const resVar = (blk.resultVar || 'foundIdx').trim();
        const arr = arrays[an] || [];
        let found = -1;
        if (blk.searchAlgo === 'binary') {
          const sorted = [...arr].sort((a, b) => a - b);
          let lo = 0;
          let hi = sorted.length - 1;
          while (lo <= hi) {
            const mid = Math.floor((lo + hi) / 2);
            if (Math.abs(sorted[mid] - target) < 1e-6) { found = mid; break; }
            if (sorted[mid] < target) lo = mid + 1;
            else hi = mid - 1;
          }
        } else {
          found = arr.findIndex((v) => Math.abs(v - target) < 1e-6);
        }
        vars[resVar] = found;
        logs.push(`Search ${an} for ${target} => ${resVar}=${found}`);
        continue;
      }

      if (blk.type === 'repeat') {
        const c = Math.max(1, Math.min(40, Math.round(evalMathExpr(blk.count, vars, 3, arrays))));
        const vn = (blk.varName || 'i').trim() || 'i';
        for (let i = 0; i < c; i++) {
          vars[vn] = i;
          runList(blk.children || []);
        }
        continue;
      }

      if (blk.type === 'for_loop') {
        const iv = (blk.initVar || 'k').trim() || 'k';
        vars[iv] = evalMathExpr(blk.initExpr ?? '0', vars, 0, arrays);
        let guard = 0;
        while (guard < 48 && evalBoolCondition(blk.condition || `${iv} < 3`, vars, arrays)) {
          runList(blk.children || []);
          vars[iv] = evalMathExpr(blk.stepExpr || `${iv} + 1`, vars, vars[iv] + 1, arrays);
          guard += 1;
        }
        continue;
      }

      if (blk.type === 'while_loop') {
        let guard = 0;
        while (guard < 48 && evalBoolCondition(blk.condition || 'k < 3', vars, arrays)) {
          runList(blk.children || []);
          guard += 1;
        }
        continue;
      }

      if (blk.type === 'do_while') {
        let guard = 0;
        do {
          runList(blk.children || []);
          guard += 1;
        } while (guard < 48 && evalBoolCondition(blk.condition || 'false', vars, arrays));
        continue;
      }

      if (blk.type === 'if_cond') {
        if (evalBoolCondition(blk.condition, vars, arrays)) {
          runList(blk.children || []);
        } else {
          let matched = false;
          if (blk.ifMode === 'ladder' && blk.elseIfBranches) {
            for (const br of blk.elseIfBranches) {
              if (evalBoolCondition(br.condition, vars, arrays)) {
                runList(br.children || []);
                matched = true;
                break;
              }
            }
          }
          if (!matched && (blk.ifMode === 'if_else' || blk.ifMode === 'ladder')) {
            runList(blk.elseChildren || []);
          }
        }
        continue;
      }

      if (blk.type === 'switch_case') {
        const val = evalMathExpr(blk.switchExpr, vars, 0, arrays);
        let matched = false;
        for (const sc of blk.switchCases || []) {
          if (Math.abs(val - evalMathExpr(sc.matchValue, vars, NaN, arrays)) < 1e-6) {
            runList(sc.children || []);
            matched = true;
            break;
          }
        }
        if (!matched) runList(blk.defaultChildren || []);
        continue;
      }

      // Physics apparatus actions
      if (blk.type === 'phys_pendulum') {
        physicsPatch.activeExp = 'pendulum';
        physicsPatch.pendulumLength = evalMathExpr(blk.param1, vars, 1.2, arrays);
        physicsPatch.pendulumGravity = evalMathExpr(blk.param2, vars, 9.81, arrays);
        physicsPatch.pendulumAmplitudeDeg = evalMathExpr(blk.param3, vars, 15, arrays);
        Object.assign(curStepPhys, {
          activeExp: physicsPatch.activeExp,
          pendulumLength: physicsPatch.pendulumLength,
          pendulumGravity: physicsPatch.pendulumGravity,
          pendulumAmplitudeDeg: physicsPatch.pendulumAmplitudeDeg,
        });
        const m = `Pendulum(L=${physicsPatch.pendulumLength.toFixed(2)}m, g=${physicsPatch.pendulumGravity.toFixed(2)})`;
        logs.push(m);
        curStepLogs.push(m);
      } else if (blk.type === 'phys_vernier') {
        physicsPatch.activeExp = 'vernier';
        physicsPatch.mainScaleMm = evalMathExpr(blk.param1, vars, 2.4, arrays);
        physicsPatch.vernierCoincide = Math.round(evalMathExpr(blk.param2, vars, 4, arrays));
        Object.assign(curStepPhys, {
          activeExp: physicsPatch.activeExp,
          mainScaleMm: physicsPatch.mainScaleMm,
          vernierCoincide: physicsPatch.vernierCoincide,
        });
        const m = `Vernier(MSR=${physicsPatch.mainScaleMm}mm, VSD=#${physicsPatch.vernierCoincide})`;
        logs.push(m);
        curStepLogs.push(m);
      } else if (blk.type === 'phys_screw_gauge') {
        physicsPatch.activeExp = 'screw_gauge';
        physicsPatch.pitchScaleMm = evalMathExpr(blk.param1, vars, 5.5, arrays);
        physicsPatch.circularDiv = Math.round(evalMathExpr(blk.param2, vars, 28, arrays));
        Object.assign(curStepPhys, {
          activeExp: physicsPatch.activeExp,
          pitchScaleMm: physicsPatch.pitchScaleMm,
          circularDiv: physicsPatch.circularDiv,
        });
        const m = `ScrewGauge(PSR=${physicsPatch.pitchScaleMm}mm, CSR=${physicsPatch.circularDiv})`;
        logs.push(m);
        curStepLogs.push(m);
      } else if (blk.type === 'phys_spherometer') {
        physicsPatch.activeExp = 'spherometer';
        physicsPatch.spherometerLegDist = evalMathExpr(blk.param1, vars, 4.0, arrays);
        physicsPatch.spherometerShedHeight = evalMathExpr(blk.param2, vars, 0.35, arrays);
        Object.assign(curStepPhys, {
          activeExp: physicsPatch.activeExp,
          spherometerLegDist: physicsPatch.spherometerLegDist,
          spherometerShedHeight: physicsPatch.spherometerShedHeight,
        });
        const m = `Spherometer(l=${physicsPatch.spherometerLegDist}cm, h=${physicsPatch.spherometerShedHeight}cm)`;
        logs.push(m);
        curStepLogs.push(m);
      } else if (blk.type === 'phys_hookes') {
        physicsPatch.activeExp = 'hookes_law';
        physicsPatch.springConstant = evalMathExpr(blk.param1, vars, 40, arrays);
        physicsPatch.appliedLoadKg = evalMathExpr(blk.param2, vars, 1.2, arrays);
        Object.assign(curStepPhys, {
          activeExp: physicsPatch.activeExp,
          springConstant: physicsPatch.springConstant,
          appliedLoadKg: physicsPatch.appliedLoadKg,
        });
        const m = `HookesLaw(k=${physicsPatch.springConstant}N/m, m=${physicsPatch.appliedLoadKg}kg)`;
        logs.push(m);
        curStepLogs.push(m);
      } else if (blk.type === 'phys_stokes') {
        physicsPatch.activeExp = 'stokes_law';
        physicsPatch.ballRadiusMm = evalMathExpr(blk.param1, vars, 3.0, arrays);
        Object.assign(curStepPhys, {
          activeExp: physicsPatch.activeExp,
          ballRadiusMm: physicsPatch.ballRadiusMm,
        });
        const m = `StokesLaw(r=${physicsPatch.ballRadiusMm}mm)`;
        logs.push(m);
        curStepLogs.push(m);
      } else if (blk.type === 'phys_resonance') {
        physicsPatch.activeExp = 'resonance_tube';
        physicsPatch.tuningFrequencyHz = evalMathExpr(blk.param1, vars, 512, arrays);
        physicsPatch.waterLevelCm = evalMathExpr(blk.param2, vars, 16.8, arrays);
        Object.assign(curStepPhys, {
          activeExp: physicsPatch.activeExp,
          tuningFrequencyHz: physicsPatch.tuningFrequencyHz,
          waterLevelCm: physicsPatch.waterLevelCm,
        });
        const m = `ResonanceTube(f=${physicsPatch.tuningFrequencyHz}Hz, L=${physicsPatch.waterLevelCm}cm)`;
        logs.push(m);
        curStepLogs.push(m);
      }

      // Chemistry apparatus actions
      else if (blk.type === 'chem_tube_action') {
        chemistryPatch.tubeAction = (blk.param1 as 'take_empty' | 'mount_tube') || 'take_empty';
        chemistryPatch.slotId = Math.round(evalMathExpr(blk.param2, vars, 1, arrays));
        curStepChem.tubeAction = chemistryPatch.tubeAction;
        curStepChem.slotId = chemistryPatch.slotId;
        const m = `Tube(${chemistryPatch.tubeAction}, slot=${chemistryPatch.slotId})`;
        logs.push(m);
        curStepLogs.push(m);
      } else if (blk.type === 'chem_add_salt') {
        chemistryPatch.addSalt = blk.param1 || 'cu';
        curStepChem.addSalt = chemistryPatch.addSalt;
        const m = `AddSample(${chemistryPatch.addSalt})`;
        logs.push(m);
        curStepLogs.push(m);
      } else if (blk.type === 'chem_add_water') {
        chemistryPatch.waterMl = evalMathExpr(blk.param1, vars, 6, arrays);
        curStepChem.waterMl = chemistryPatch.waterMl;
        const m = `AddWater(${chemistryPatch.waterMl}mL)`;
        logs.push(m);
        curStepLogs.push(m);
      } else if (blk.type === 'chem_add_reagent') {
        const reg = blk.param1 || 'nh4oh';
        chemistryPatch.addReagents = Array.from(new Set([...(chemistryPatch.addReagents || []), reg]));
        curStepChem.addReagents = Array.from(new Set([...(curStepChem.addReagents || []), reg]));
        const m = `AddReagent(${reg})`;
        logs.push(m);
        curStepLogs.push(m);
      } else if (blk.type === 'chem_indicator') {
        chemistryPatch.addIndicator = blk.param1 || null;
        curStepChem.addIndicator = chemistryPatch.addIndicator;
        const m = `Indicator(${blk.param1})`;
        logs.push(m);
        curStepLogs.push(m);
      } else if (blk.type === 'chem_burner') {
        chemistryPatch.burner = {
          heating: blk.boolFlag !== false,
          flame: (blk.param1 as 'blue' | 'yellow') || 'blue',
        };
        curStepChem.burner = chemistryPatch.burner;
        const m = `Burner(heating=${chemistryPatch.burner.heating}, ${chemistryPatch.burner.flame})`;
        logs.push(m);
        curStepLogs.push(m);
      } else if (blk.type === 'chem_titration') {
        chemistryPatch.titration = {
          buretteVolumeMl: evalMathExpr(blk.param1, vars, 22.4, arrays),
          indicator: blk.param2 || 'phenolphthalein',
          stopcockOpen: blk.boolFlag !== false,
        };
        curStepChem.titration = chemistryPatch.titration;
        const m = `Titration(${chemistryPatch.titration.buretteVolumeMl}mL)`;
        logs.push(m);
        curStepLogs.push(m);
      } else if (blk.type === 'chem_divide_parts') {
        const parts = Math.max(2, Math.min(10, Math.round(evalMathExpr(blk.param1, vars, 3, arrays))));
        chemistryPatch.divideIntoParts = parts;
        curStepChem.divideIntoParts = parts;
        const m = `DivideIntoParts(n=${parts})`;
        logs.push(m);
        curStepLogs.push(m);
      } else if (blk.type === 'chem_custom_spec') {
        chemistryPatch.customAppearance = {
          customColor: blk.param1 || '#38bdf8',
          precipitate: blk.param2 || 'Custom Spec',
          pptColor: '#ffffff',
        };
        curStepChem.customAppearance = chemistryPatch.customAppearance;
        const m = `CustomSpec(${blk.param2})`;
        logs.push(m);
        curStepLogs.push(m);
      }
    }
  }

  runList(blocks);
  if (
    Object.keys(curStepPhys).length > 0 ||
    Object.keys(curStepChem).some((k) => k !== 'addReagents' || (curStepChem.addReagents?.length ?? 0) > 0) ||
    curStepLogs.length > 0
  ) {
    flushStep(0);
  }
  return { physicsPatch, chemistryPatch, variables: vars, arrays, logs, steps };
}

interface LabBlockWorkspaceProps {
  mode: LabMode;
  blocks: LabBlockNode[];
  onChangeBlocks: (next: LabBlockNode[]) => void;
  onExecute: (result: LabExecutionResult) => void;
  presets: { id: string; name: string; signature: string; onLoadBlocks: () => LabBlockNode[] }[];
  jsonPreview?: string;
  onImportJson?: (raw: string) => void;
  statusMessage?: string | null;
}

const CAT_META: Record<LabCategory, { label: string; bg: string; border: string }> = {
  apparatus: { label: 'Apparatus', bg: 'bg-[#0e3240]', border: 'border-teal-400/45' },
  logic: { label: 'Loops & If', bg: 'bg-[#3b290c]', border: 'border-amber-400/50' },
  variables: { label: 'Variables', bg: 'bg-[#381d38]', border: 'border-fuchsia-400/45' },
  math: { label: 'Math & Ops', bg: 'bg-[#133529]', border: 'border-emerald-400/45' },
};

const MATH_CHIPS = [
  { label: 'Math.pow(a,b)', snippet: 'Math.pow(2, 2)' },
  { label: 'Math.sin', snippet: 'Math.sin(x)' },
  { label: 'Math.cos', snippet: 'Math.cos(x)' },
  { label: 'Math.sqrt', snippet: 'Math.sqrt(x)' },
  { label: 'Math.log10', snippet: 'Math.log10(10)' },
  { label: 'Math.abs', snippet: 'Math.abs(x)' },
  { label: 'Ternary ?:', snippet: '(i % 2 == 0) ? 1.5 : 0.8' },
  { label: 'Rel & Logic', snippet: '(x >= 1 && y < 10) || !flag' },
  { label: 'Bitwise', snippet: '(a & 3) | (1 << 1)' },
];

export const LabBlockWorkspace: React.FC<LabBlockWorkspaceProps> = ({
  mode,
  blocks,
  onChangeBlocks,
  onExecute,
  presets,
  jsonPreview,
  onImportJson,
  statusMessage,
}) => {
  const [activeCategory, setActiveCategory] = useState<LabCategory>('apparatus');
  const [showJsonDrawer, setShowJsonDrawer] = useState(false);
  const [jsonInput, setJsonInput] = useState(jsonPreview || '');
  const [runningStepMsg, setRunningStepMsg] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const cancelRunRef = useRef(false);

  useEffect(() => {
    return () => {
      cancelRunRef.current = true;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const paletteItems: { type: LabBlockType; label: string; category: LabCategory }[] = [
    ...(mode === 'physics'
      ? [
          { type: 'phys_pendulum' as LabBlockType, label: 'Pendulum (L, g, θ)', category: 'apparatus' as LabCategory },
          { type: 'phys_vernier' as LabBlockType, label: 'Vernier Callipers', category: 'apparatus' as LabCategory },
          { type: 'phys_screw_gauge' as LabBlockType, label: 'Screw Gauge', category: 'apparatus' as LabCategory },
          { type: 'phys_spherometer' as LabBlockType, label: 'Spherometer', category: 'apparatus' as LabCategory },
          { type: 'phys_hookes' as LabBlockType, label: "Hooke's Law Spring", category: 'apparatus' as LabCategory },
          { type: 'phys_stokes' as LabBlockType, label: "Stokes' Law Glycerine", category: 'apparatus' as LabCategory },
          { type: 'phys_resonance' as LabBlockType, label: 'Resonance Tube', category: 'apparatus' as LabCategory },
        ]
      : [
          { type: 'chem_tube_action' as LabBlockType, label: 'Mount / Empty Tube', category: 'apparatus' as LabCategory },
          { type: 'chem_add_salt' as LabBlockType, label: 'Add Salt / Sachet', category: 'apparatus' as LabCategory },
          { type: 'chem_add_water' as LabBlockType, label: 'Dispense Water', category: 'apparatus' as LabCategory },
          { type: 'chem_add_reagent' as LabBlockType, label: 'Add Reagent', category: 'apparatus' as LabCategory },
          { type: 'chem_indicator' as LabBlockType, label: 'Add Indicator', category: 'apparatus' as LabCategory },
          { type: 'chem_burner' as LabBlockType, label: 'Bunsen Burner', category: 'apparatus' as LabCategory },
          { type: 'chem_titration' as LabBlockType, label: 'Titration Burette', category: 'apparatus' as LabCategory },
          { type: 'chem_divide_parts' as LabBlockType, label: 'Divide into n Parts', category: 'apparatus' as LabCategory },
          { type: 'chem_custom_spec' as LabBlockType, label: 'Custom Color / PPT', category: 'apparatus' as LabCategory },
        ]),
    { type: 'repeat', label: 'Repeat Loop', category: 'logic' },
    { type: 'for_loop', label: 'For (init; cond; step)', category: 'logic' },
    { type: 'while_loop', label: 'While Loop', category: 'logic' },
    { type: 'do_while', label: 'Do-While Loop', category: 'logic' },
    { type: 'if_cond', label: 'If / Else-If Ladder', category: 'logic' },
    { type: 'switch_case', label: 'Switch-Case', category: 'logic' },
    { type: 'delay_ms', label: 'Delay (ms)', category: 'logic' },
    { type: 'set_var', label: 'Set Variable', category: 'variables' },
    { type: 'unary_op', label: 'Unary / += Op', category: 'variables' },
    { type: 'create_array', label: 'Create Array []', category: 'variables' },
    { type: 'sort_array', label: 'Sort Array', category: 'variables' },
    { type: 'search_array', label: 'Search Array', category: 'variables' },
    { type: 'math_eval', label: 'Math / Operator Eval', category: 'math' },
  ];

  const compiled = executeLabBlocks(blocks);

  const mapBranches = (n: LabBlockNode, fn: (a: LabBlockNode[]) => LabBlockNode[]): LabBlockNode => ({
    ...n,
    children: n.children ? fn(n.children) : n.children,
    elseIfBranches: n.elseIfBranches
      ? n.elseIfBranches.map((br) => ({ ...br, children: fn(br.children) }))
      : n.elseIfBranches,
    elseChildren: n.elseChildren ? fn(n.elseChildren) : n.elseChildren,
    switchCases: n.switchCases
      ? n.switchCases.map((sc) => ({ ...sc, children: fn(sc.children) }))
      : n.switchCases,
    defaultChildren: n.defaultChildren ? fn(n.defaultChildren) : n.defaultChildren,
  });

  const updateInTree = (list: LabBlockNode[], id: string, patch: Partial<LabBlockNode>): LabBlockNode[] =>
    list.map((b) => (b.id === id ? { ...b, ...patch } : mapBranches(b, (sub) => updateInTree(sub, id, patch))));

  const deleteInTree = (list: LabBlockNode[], id: string): LabBlockNode[] =>
    list.filter((b) => b.id !== id).map((b) => mapBranches(b, (sub) => deleteInTree(sub, id)));

  const moveInTree = (list: LabBlockNode[], id: string, dir: -1 | 1): LabBlockNode[] => {
    const idx = list.findIndex((b) => b.id === id);
    if (idx !== -1) {
      const target = idx + dir;
      if (target < 0 || target >= list.length) return list;
      const copy = [...list];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    }
    return list.map((b) => mapBranches(b, (sub) => moveInTree(sub, id, dir)));
  };

  const duplicateInTree = (list: LabBlockNode[], id: string): LabBlockNode[] => {
    const clone = (n: LabBlockNode): LabBlockNode => ({
      ...n,
      id: nextLabBlockId(n.type),
      children: n.children?.map(clone),
      elseIfBranches: n.elseIfBranches?.map((br) => ({ ...br, id: nextLabBlockId('elif'), children: br.children.map(clone) })),
      elseChildren: n.elseChildren?.map(clone),
      switchCases: n.switchCases?.map((sc) => ({ ...sc, id: nextLabBlockId('case'), children: sc.children.map(clone) })),
      defaultChildren: n.defaultChildren?.map(clone),
    });
    const idx = list.findIndex((b) => b.id === id);
    if (idx !== -1) {
      const copy = [...list];
      copy.splice(idx + 1, 0, clone(list[idx]));
      return copy;
    }
    return list.map((b) => mapBranches(b, (sub) => duplicateInTree(sub, id)));
  };

  const appendChild = (list: LabBlockNode[], parentId: string, branchKey: string, child: LabBlockNode): LabBlockNode[] =>
    list.map((b) => {
      if (b.id === parentId) {
        if (branchKey === 'main') return { ...b, children: [...(b.children || []), child] };
        if (branchKey === 'else') return { ...b, elseChildren: [...(b.elseChildren || []), child] };
        if (branchKey === 'default') return { ...b, defaultChildren: [...(b.defaultChildren || []), child] };
        if (branchKey.startsWith('elif:')) {
          const bid = branchKey.slice(5);
          return { ...b, elseIfBranches: (b.elseIfBranches || []).map((br) => (br.id === bid ? { ...br, children: [...br.children, child] } : br)) };
        }
        if (branchKey.startsWith('case:')) {
          const cid = branchKey.slice(5);
          return { ...b, switchCases: (b.switchCases || []).map((sc) => (sc.id === cid ? { ...sc, children: [...sc.children, child] } : sc)) };
        }
      }
      return mapBranches(b, (sub) => appendChild(sub, parentId, branchKey, child));
    });

  const getCategoryForType = (t: LabBlockType): LabCategory => {
    if (t.startsWith('phys_') || t.startsWith('chem_')) return 'apparatus';
    if (t === 'repeat' || t === 'for_loop' || t === 'while_loop' || t === 'do_while' || t === 'if_cond' || t === 'switch_case' || t === 'delay_ms') return 'logic';
    if (t === 'math_eval') return 'math';
    return 'variables';
  };

  const inlineInput = (val: string | undefined, onChange: (v: string) => void, w = 'w-14', ph = '0') => (
    <input
      type="text"
      value={val ?? ''}
      onChange={(e) => onChange(e.target.value)}
      placeholder={ph}
      className={`${w} bg-[#060a14]/85 border border-white/15 rounded px-1.5 py-0.5 text-[11px] font-mono-tabular text-slate-100 focus:outline-none focus:border-sky-400`}
    />
  );

  const renderBranch = (parentId: string, branchKey: string, items: LabBlockNode[], label?: string) => (
    <div className="ml-3 mr-1.5 mb-2 pl-2.5 pt-1.5 pb-1.5 rounded-r bg-[#070d18]/90 border border-white/10">
      {label && <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/80 mb-1">{label}</div>}
      {items.length === 0 ? (
        <div className="text-[10px] text-slate-500 py-1 text-center">Add nested lab or logic blocks below</div>
      ) : (
        items.map((c) => renderBlock(c))
      )}
      <div className="flex flex-wrap gap-1 pt-1">
        {(mode === 'physics'
          ? (['phys_pendulum', 'phys_hookes', 'delay_ms', 'set_var', 'if_cond'] as LabBlockType[])
          : (['chem_add_salt', 'chem_add_reagent', 'chem_burner', 'delay_ms', 'if_cond'] as LabBlockType[])
        ).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => onChangeBlocks(appendChild(blocks, parentId, branchKey, createDefaultLabBlock(t)))}
            className="px-1.5 py-0.5 rounded bg-[#101a2e] hover:bg-[#192845] border border-white/10 text-[10px] text-slate-300 flex items-center gap-0.5"
          >
            <Plus className="w-2.5 h-2.5" />
            {t === 'delay_ms' ? 'Delay ms' : t.replace('phys_', '').replace('chem_', '')}
          </button>
        ))}
      </div>
    </div>
  );

  const renderBlock = (blk: LabBlockNode): React.ReactNode => {
    const cat = getCategoryForType(blk.type);
    const meta = CAT_META[cat];
    const upd = (p: Partial<LabBlockNode>) => onChangeBlocks(updateInTree(blocks, blk.id, p));
    const isLoop = blk.type === 'repeat' || blk.type === 'for_loop' || blk.type === 'while_loop' || blk.type === 'do_while';

    return (
      <div
        key={blk.id}
        className={`scratch-block rounded-md border ${meta.bg} ${meta.border} ${blk.enabled ? 'opacity-100' : 'opacity-45'} mb-1.5 text-slate-100`}
      >
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 pt-2 pb-1.5 text-[11px]">
          {blk.type === 'phys_pendulum' && (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span className="font-semibold text-teal-200">Pendulum</span>
              <span>L(m)</span>{inlineInput(blk.param1, (v) => upd({ param1: v }), 'w-14')}
              <span>g</span>{inlineInput(blk.param2, (v) => upd({ param2: v }), 'w-12')}
              <span>θ°</span>{inlineInput(blk.param3, (v) => upd({ param3: v }), 'w-11')}
            </>
          )}
          {blk.type === 'phys_vernier' && (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span className="font-semibold text-teal-200">Vernier</span>
              <span>MSR(mm)</span>{inlineInput(blk.param1, (v) => upd({ param1: v }), 'w-12')}
              <span>VSD</span>{inlineInput(blk.param2, (v) => upd({ param2: v }), 'w-10')}
            </>
          )}
          {blk.type === 'phys_screw_gauge' && (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span className="font-semibold text-teal-200">ScrewGauge</span>
              <span>PSR(mm)</span>{inlineInput(blk.param1, (v) => upd({ param1: v }), 'w-12')}
              <span>CSR</span>{inlineInput(blk.param2, (v) => upd({ param2: v }), 'w-10')}
            </>
          )}
          {blk.type === 'phys_spherometer' && (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span className="font-semibold text-teal-200">Spherometer</span>
              <span>l(cm)</span>{inlineInput(blk.param1, (v) => upd({ param1: v }), 'w-12')}
              <span>h(cm)</span>{inlineInput(blk.param2, (v) => upd({ param2: v }), 'w-12')}
            </>
          )}
          {blk.type === 'phys_hookes' && (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span className="font-semibold text-teal-200">Hooke&apos;s Law</span>
              <span>k</span>{inlineInput(blk.param1, (v) => upd({ param1: v }), 'w-12')}
              <span>Load(kg)</span>{inlineInput(blk.param2, (v) => upd({ param2: v }), 'w-12')}
            </>
          )}
          {blk.type === 'phys_stokes' && (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span className="font-semibold text-teal-200">Stokes&apos; Law</span>
              <span>Ball r(mm)</span>{inlineInput(blk.param1, (v) => upd({ param1: v }), 'w-14')}
            </>
          )}
          {blk.type === 'phys_resonance' && (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span className="font-semibold text-teal-200">ResonanceTube</span>
              <span>f(Hz)</span>{inlineInput(blk.param1, (v) => upd({ param1: v }), 'w-14')}
              <span>H₂O(cm)</span>{inlineInput(blk.param2, (v) => upd({ param2: v }), 'w-12')}
            </>
          )}

          {blk.type === 'chem_tube_action' && (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span className="font-semibold text-teal-200">Tube</span>
              <select
                value={blk.param1 || 'take_empty'}
                onChange={(e) => upd({ param1: e.target.value })}
                className="bg-[#060a14]/90 border border-white/15 rounded px-1.5 py-0.5 text-[10px] text-teal-100"
              >
                <option value="take_empty">Take Empty Clamp Tube</option>
                <option value="mount_tube">Mount From Rack Slot</option>
              </select>
              {blk.param1 === 'mount_tube' && inlineInput(blk.param2, (v) => upd({ param2: v }), 'w-10', '1')}
            </>
          )}
          {blk.type === 'chem_add_salt' && (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span className="font-semibold text-teal-200">Add Sample</span>
              <select
                value={blk.param1 || 'cu'}
                onChange={(e) => upd({ param1: e.target.value })}
                className="bg-[#060a14]/90 border border-white/15 rounded px-1.5 py-0.5 text-[10px] text-teal-100"
              >
                <option value="cu">Copper Sulphate (Cu²⁺)</option>
                <option value="fe3">Ferric Chloride (Fe³⁺)</option>
                <option value="fe2">Ferrous Sulphate (Fe²⁺)</option>
                <option value="pb">Lead Nitrate (Pb²⁺)</option>
                <option value="zn">Zinc Sulphate (Zn²⁺)</option>
                <option value="c10">Unknown Sachet C-10</option>
                <option value="c11">Unknown Sachet C-11</option>
                <option value="c12">Unknown Beaker C-12 (Acid)</option>
              </select>
            </>
          )}
          {blk.type === 'chem_add_water' && (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span className="font-semibold text-teal-200">Dispense H₂O (mL)</span>
              {inlineInput(blk.param1, (v) => upd({ param1: v }), 'w-12', '6')}
            </>
          )}
          {blk.type === 'chem_add_reagent' && (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span className="font-semibold text-teal-200">Add Reagent</span>
              <select
                value={blk.param1 || 'nh4oh'}
                onChange={(e) => upd({ param1: e.target.value })}
                className="bg-[#060a14]/90 border border-white/15 rounded px-1.5 py-0.5 text-[10px] text-teal-100"
              >
                <option value="nh4oh">NH₄OH</option>
                <option value="naoh">NaOH</option>
                <option value="dil_hcl">Dil. HCl</option>
                <option value="dil_h2so4">Dil. H₂SO₄</option>
                <option value="bacl2">BaCl₂</option>
                <option value="agno3">AgNO₃</option>
                <option value="ki">KI</option>
                <option value="k4fe">K₄[Fe(CN)₆]</option>
                <option value="conc_h2so4">Conc. H₂SO₄ (Strong)</option>
                <option value="conc_hno3">Conc. HNO₃ (Strong)</option>
              </select>
            </>
          )}
          {blk.type === 'chem_indicator' && (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span className="font-semibold text-teal-200">Indicator</span>
              <select
                value={blk.param1 || 'phenolphthalein'}
                onChange={(e) => upd({ param1: e.target.value })}
                className="bg-[#060a14]/90 border border-white/15 rounded px-1.5 py-0.5 text-[10px] text-teal-100"
              >
                <option value="phenolphthalein">Phenolphthalein</option>
                <option value="methyl_orange">Methyl Orange</option>
                <option value="blue_litmus">Blue Litmus</option>
                <option value="red_litmus">Red Litmus</option>
              </select>
            </>
          )}
          {blk.type === 'chem_burner' && (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-teal-200">Burner</span>
              <select
                value={blk.boolFlag ? 'on' : 'off'}
                onChange={(e) => upd({ boolFlag: e.target.value === 'on' })}
                className="bg-[#060a14]/90 border border-white/15 rounded px-1 py-0.5 text-[10px]"
              >
                <option value="on">Heat ON</option>
                <option value="off">Heat OFF</option>
              </select>
              <select
                value={blk.param1 || 'blue'}
                onChange={(e) => upd({ param1: e.target.value })}
                className="bg-[#060a14]/90 border border-white/15 rounded px-1 py-0.5 text-[10px]"
              >
                <option value="blue">Blue Flame</option>
                <option value="yellow">Yellow Flame</option>
              </select>
            </>
          )}
          {blk.type === 'chem_titration' && (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span className="font-semibold text-teal-200">Titrate mL</span>
              {inlineInput(blk.param1, (v) => upd({ param1: v }), 'w-12', '22.4')}
              <span>Ind</span>{inlineInput(blk.param2, (v) => upd({ param2: v }), 'w-20', 'phenolphthalein')}
            </>
          )}
          {blk.type === 'chem_divide_parts' && (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span className="font-semibold text-teal-200">Divide Tube into</span>
              {inlineInput(blk.param1, (v) => upd({ param1: v }), 'w-11', '3')}
              <span>equal parts</span>
            </>
          )}
          {blk.type === 'chem_custom_spec' && (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span className="font-semibold text-teal-200">Custom Color</span>
              <input
                type="color"
                value={blk.param1 || '#38bdf8'}
                onChange={(e) => upd({ param1: e.target.value })}
                className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
              />
              {inlineInput(blk.param2, (v) => upd({ param2: v }), 'w-24', 'Precipitate')}
            </>
          )}

          {blk.type === 'repeat' && (
            <>
              <Repeat className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-amber-200">Repeat</span>
              {inlineInput(blk.count, (v) => upd({ count: v }), 'w-10', '3')}
              <span>as</span>{inlineInput(blk.varName, (v) => upd({ varName: v }), 'w-8', 'i')}
            </>
          )}
          {blk.type === 'for_loop' && (
            <>
              <Repeat className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-amber-200">For</span>
              {inlineInput(blk.initVar, (v) => upd({ initVar: v }), 'w-8', 'k')}
              <span>=</span>{inlineInput(blk.initExpr, (v) => upd({ initExpr: v }), 'w-8', '0')}
              <span>;</span>{inlineInput(blk.condition, (v) => upd({ condition: v }), 'w-14', 'k<3')}
              <span>;</span>{inlineInput(blk.stepExpr, (v) => upd({ stepExpr: v }), 'w-12', 'k+1')}
            </>
          )}
          {(blk.type === 'while_loop' || blk.type === 'do_while') && (
            <>
              <Repeat className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-amber-200">{blk.type === 'do_while' ? 'Do-While' : 'While'}</span>
              {inlineInput(blk.condition, (v) => upd({ condition: v }), 'w-28', 'k < 3')}
            </>
          )}
          {blk.type === 'if_cond' && (
            <>
              <GitBranch className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-amber-200">If</span>
              {inlineInput(blk.condition, (v) => upd({ condition: v }), 'w-24', 'i % 2 == 0')}
              <select
                value={blk.ifMode || 'if_else'}
                onChange={(e) =>
                  upd({
                    ifMode: e.target.value as 'if' | 'if_else' | 'ladder',
                    elseIfBranches:
                      e.target.value === 'ladder' && (!blk.elseIfBranches || blk.elseIfBranches.length === 0)
                        ? [{ id: nextLabBlockId('elif'), condition: 'i == 1', children: [] }]
                        : blk.elseIfBranches,
                  })
                }
                className="bg-[#060a14]/90 border border-white/15 rounded px-1 py-0.5 text-[10px] text-amber-200"
              >
                <option value="if">Simple If</option>
                <option value="if_else">If / Else</option>
                <option value="ladder">If / Else-If Ladder</option>
              </select>
            </>
          )}
          {blk.type === 'switch_case' && (
            <>
              <GitBranch className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-amber-200">Switch</span>
              {inlineInput(blk.switchExpr, (v) => upd({ switchExpr: v }), 'w-16', 'i % 2')}
              <button
                type="button"
                onClick={() =>
                  upd({
                    switchCases: [
                      ...(blk.switchCases || []),
                      { id: nextLabBlockId('case'), matchValue: String((blk.switchCases || []).length), children: [] },
                    ],
                  })
                }
                className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[10px] text-amber-200"
              >
                + Case
              </button>
            </>
          )}
          {blk.type === 'delay_ms' && (
            <>
              <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-amber-200">Delay</span>
              {inlineInput(blk.param1, (v) => upd({ param1: v }), 'w-16', '600')}
              <span className="text-amber-200/80 font-mono-tabular">ms</span>
            </>
          )}
          {(blk.type === 'set_var' || blk.type === 'math_eval') && (
            <>
              {blk.type === 'math_eval' ? (
                <Calculator className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              ) : (
                <Variable className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
              )}
              <span className="font-semibold">{blk.type === 'math_eval' ? 'Eval' : 'Set'}</span>
              {inlineInput(blk.varName, (v) => upd({ varName: v }), 'w-14', 'x')}
              <span>=</span>
              {inlineInput(blk.expr, (v) => upd({ expr: v }), 'w-32', 'Math.pow(2,2)')}
            </>
          )}
          {blk.type === 'unary_op' && (
            <>
              <Variable className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
              {inlineInput(blk.varName, (v) => upd({ varName: v }), 'w-10', 'k')}
              <select
                value={blk.unaryOp || 'inc'}
                onChange={(e) => upd({ unaryOp: e.target.value as LabBlockNode['unaryOp'] })}
                className="bg-[#060a14]/90 border border-white/15 rounded px-1 py-0.5 text-[10px] text-fuchsia-200"
              >
                <option value="inc">++</option>
                <option value="dec">--</option>
                <option value="neg">-x</option>
                <option value="not">!x</option>
                <option value="bitnot">~x</option>
                <option value="add_assign">+=</option>
                <option value="sub_assign">-=</option>
                <option value="mul_assign">*=</option>
                <option value="div_assign">/=</option>
              </select>
              {(blk.unaryOp === 'add_assign' || blk.unaryOp === 'sub_assign' || blk.unaryOp === 'mul_assign' || blk.unaryOp === 'div_assign') &&
                inlineInput(blk.expr, (v) => upd({ expr: v }), 'w-12', '1')}
            </>
          )}
          {blk.type === 'create_array' && (
            <>
              <Variable className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
              <span className="font-semibold text-fuchsia-200">Array</span>
              {inlineInput(blk.varName, (v) => upd({ varName: v }), 'w-14', 'trials')}
              <span>= [</span>
              {inlineInput(blk.arrayValues, (v) => upd({ arrayValues: v }), 'w-28', '1, 2, 3')}
              <span>]</span>
            </>
          )}
          {blk.type === 'sort_array' && (
            <>
              <Variable className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
              <span className="font-semibold text-fuchsia-200">Sort</span>
              {inlineInput(blk.varName, (v) => upd({ varName: v }), 'w-14', 'trials')}
              <select
                value={blk.sortOrder || 'asc'}
                onChange={(e) => upd({ sortOrder: e.target.value as 'asc' | 'desc' })}
                className="bg-[#060a14]/90 border border-white/15 rounded px-1 py-0.5 text-[10px] text-fuchsia-200"
              >
                <option value="asc">Asc</option>
                <option value="desc">Desc</option>
              </select>
            </>
          )}
          {blk.type === 'search_array' && (
            <>
              <Variable className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
              <span className="font-semibold text-fuchsia-200">Search</span>
              {inlineInput(blk.varName, (v) => upd({ varName: v }), 'w-12', 'trials')}
              <select
                value={blk.searchAlgo || 'binary'}
                onChange={(e) => upd({ searchAlgo: e.target.value as 'linear' | 'binary' })}
                className="bg-[#060a14]/90 border border-white/15 rounded px-1 py-0.5 text-[10px] text-fuchsia-200"
              >
                <option value="linear">Linear</option>
                <option value="binary">Binary</option>
              </select>
              <span>for</span>
              {inlineInput(blk.targetExpr, (v) => upd({ targetExpr: v }), 'w-11', '1.2')}
              <span>→</span>
              {inlineInput(blk.resultVar, (v) => upd({ resultVar: v }), 'w-12', 'idx')}
            </>
          )}

          {/* Action buttons */}
          <div className="ml-auto flex items-center gap-0.5 shrink-0">
            <button type="button" onClick={() => upd({ enabled: !blk.enabled })} className="p-1 rounded hover:bg-white/10 text-slate-300">
              {blk.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            </button>
            <button type="button" onClick={() => onChangeBlocks(moveInTree(blocks, blk.id, -1))} className="p-1 rounded hover:bg-white/10 text-slate-300">
              <ArrowUp className="w-3 h-3" />
            </button>
            <button type="button" onClick={() => onChangeBlocks(moveInTree(blocks, blk.id, 1))} className="p-1 rounded hover:bg-white/10 text-slate-300">
              <ArrowDown className="w-3 h-3" />
            </button>
            <button type="button" onClick={() => onChangeBlocks(duplicateInTree(blocks, blk.id))} className="p-1 rounded hover:bg-white/10 text-slate-300">
              <Copy className="w-3 h-3" />
            </button>
            <button type="button" onClick={() => onChangeBlocks(deleteInTree(blocks, blk.id))} className="p-1 rounded hover:bg-rose-500/20 text-slate-300 hover:text-rose-300">
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {isLoop && renderBranch(blk.id, 'main', blk.children || [])}

        {blk.type === 'if_cond' && (
          <div className="space-y-1">
            {renderBranch(blk.id, 'main', blk.children || [], 'Then')}
            {(blk.ifMode || 'if_else') === 'ladder' && (
              <>
                {(blk.elseIfBranches || []).map((br) => (
                  <div key={br.id} className="space-y-1">
                    <div className="px-2.5 flex items-center gap-1.5 text-[10px]">
                      <span className="font-semibold text-amber-300">Else-If</span>
                      {inlineInput(br.condition, (v) =>
                        upd({
                          elseIfBranches: (blk.elseIfBranches || []).map((x) =>
                            x.id === br.id ? { ...x, condition: v } : x
                          ),
                        }), 'w-24', 'i == 1')}
                      <button
                        type="button"
                        onClick={() =>
                          upd({ elseIfBranches: (blk.elseIfBranches || []).filter((x) => x.id !== br.id) })
                        }
                        className="ml-auto text-rose-300"
                      >
                        Remove
                      </button>
                    </div>
                    {renderBranch(blk.id, `elif:${br.id}`, br.children)}
                  </div>
                ))}
                <div className="px-3 pb-1">
                  <button
                    type="button"
                    onClick={() =>
                      upd({
                        elseIfBranches: [
                          ...(blk.elseIfBranches || []),
                          { id: nextLabBlockId('elif'), condition: 'i > 1', children: [] },
                        ],
                      })
                    }
                    className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[10px] text-amber-200"
                  >
                    + Else-If Branch
                  </button>
                </div>
              </>
            )}
            {(blk.ifMode === 'if_else' || blk.ifMode === 'ladder') &&
              renderBranch(blk.id, 'else', blk.elseChildren || [], 'Else')}
          </div>
        )}

        {blk.type === 'switch_case' && (
          <div className="space-y-1">
            {(blk.switchCases || []).map((sc) => (
              <div key={sc.id} className="space-y-1">
                <div className="px-2.5 flex items-center gap-1.5 text-[10px]">
                  <span className="font-semibold text-amber-300">Case</span>
                  {inlineInput(sc.matchValue, (v) =>
                    upd({
                      switchCases: (blk.switchCases || []).map((x) =>
                        x.id === sc.id ? { ...x, matchValue: v } : x
                      ),
                    }), 'w-14', '0')}
                </div>
                {renderBranch(blk.id, `case:${sc.id}`, sc.children)}
              </div>
            ))}
            {renderBranch(blk.id, 'default', blk.defaultChildren || [], 'Default')}
          </div>
        )}
      </div>
    );
  };

  const varList = Object.entries(compiled.variables);
  const arrList = Object.entries(compiled.arrays);

  return (
    <div className="rounded-2xl border border-slate-700/80 bg-[#080f1d] text-slate-100 p-4 space-y-3 shadow-lg">
      {/* Header & Presets Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-sky-500/20">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-400/40 flex items-center justify-center">
            <Code2 className="w-4 h-4 text-sky-400" />
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              {mode === 'physics' ? 'Physics' : 'Chemistry'} Visual Code Blocks Studio
            </h3>
            <p className="text-[10px] text-slate-400">
              Identical Scratch-style C-blocks with Java loops, if-else ladders, switch-case, Math.*, arrays &amp; variables
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onImportJson && (
            <button
              type="button"
              onClick={() => setShowJsonDrawer((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-[#0e192e] border border-sky-500/25 text-[11px] font-semibold text-slate-300 hover:text-white"
            >
              {showJsonDrawer ? 'Hide JSON' : 'JSON Import'}
            </button>
          )}
          {runningStepMsg ? (
            <button
              type="button"
              onClick={() => {
                cancelRunRef.current = true;
                if (timerRef.current !== null) window.clearTimeout(timerRef.current);
                setRunningStepMsg(null);
              }}
              className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 shadow"
            >
              <Square className="w-3.5 h-3.5" />
              Stop Sequence
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                const hasDelays = compiled.steps.some((s) => s.delayAfterMs > 0);
                if (!hasDelays || compiled.steps.length <= 1) {
                  onExecute(compiled);
                  return;
                }
                cancelRunRef.current = false;
                const runStep = (idx: number) => {
                  if (cancelRunRef.current || idx >= compiled.steps.length) {
                    setRunningStepMsg(null);
                    return;
                  }
                  const step = compiled.steps[idx];
                  onExecute({
                    ...compiled,
                    physicsPatch: step.physicsPatch,
                    chemistryPatch: step.chemistryPatch,
                    logs: step.logs,
                  });
                  if (step.delayAfterMs > 0 && idx + 1 < compiled.steps.length) {
                    setRunningStepMsg(
                      `Step ${idx + 1}/${compiled.steps.length} complete — waiting ${step.delayAfterMs} ms...`
                    );
                    timerRef.current = window.setTimeout(() => runStep(idx + 1), step.delayAfterMs);
                  } else {
                    runStep(idx + 1);
                  }
                };
                runStep(0);
              }}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow"
            >
              <Play className="w-3.5 h-3.5" />
              Run Blocks on Bench
            </button>
          )}
        </div>
      </div>

      {(runningStepMsg || statusMessage) && (
        <div
          className={`px-3 py-2 rounded-lg border text-xs font-semibold ${
            runningStepMsg
              ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
              : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
          }`}
        >
          {runningStepMsg || statusMessage}
        </div>
      )}

      {/* Quick Preset Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-mono text-slate-400 mr-1">Apparatus Presets:</span>
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onChangeBlocks(p.onLoadBlocks())}
            title={p.signature}
            className="px-2 py-1 rounded-md bg-[#0e192e] hover:bg-sky-600/30 border border-sky-500/25 text-[11px] text-sky-200 font-medium"
          >
            {p.name}
          </button>
        ))}
      </div>

      {showJsonDrawer && onImportJson && (
        <div className="p-2.5 rounded-lg bg-[#050a14] border border-sky-500/25 space-y-2">
          <textarea
            rows={5}
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            className="w-full bg-transparent text-cyan-300 font-mono text-[11px] focus:outline-none"
            spellCheck={false}
          />
          <button
            type="button"
            onClick={() => onImportJson(jsonInput)}
            className="px-3 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
          >
            Apply JSON to Bench
          </button>
        </div>
      )}

      {/* 4 Category Filter Tabs matching 3D Studio BlockWorkspace */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#050a14] border border-sky-500/20">
        {(['apparatus', 'logic', 'variables', 'math'] as LabCategory[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveCategory(cat)}
            className={`py-1 px-2 rounded text-[11px] font-semibold transition-colors ${
              activeCategory === cat ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {CAT_META[cat].label}
          </button>
        ))}
      </div>

      {/* Block Palette Strip */}
      <div className="flex flex-wrap gap-1.5">
        {paletteItems
          .filter((i) => i.category === activeCategory)
          .map((item) => {
            const st = CAT_META[item.category];
            return (
              <button
                key={item.type}
                type="button"
                onClick={() => onChangeBlocks([...blocks, createDefaultLabBlock(item.type)])}
                className={`px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 ${st.bg} ${st.border} text-slate-100 hover:brightness-110`}
              >
                <Plus className="w-3 h-3" />
                {item.label}
              </button>
            );
          })}
      </div>

      {activeCategory === 'math' && (
        <div className="flex flex-wrap gap-1 p-2 rounded-lg bg-[#081512] border border-emerald-500/25">
          {MATH_CHIPS.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => {
                const blk = createDefaultLabBlock('math_eval');
                blk.expr = c.snippet;
                onChangeBlocks([...blocks, blk]);
              }}
              className="px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-400/30 text-[10px] font-mono-tabular text-emerald-200 hover:bg-emerald-800/60"
            >
              + {c.label}
            </button>
          ))}
        </div>
      )}

      {/* Live Variables & Arrays Inspector */}
      {(varList.length > 0 || arrList.length > 0) && (
        <div className="p-2 rounded-lg bg-[#140a1a] border border-fuchsia-500/25 flex flex-wrap gap-1.5 text-[10px] font-mono-tabular">
          {varList.map(([k, v]) => (
            <span key={k} className="px-1.5 py-0.5 rounded bg-fuchsia-950/60 border border-fuchsia-400/30 text-fuchsia-100">
              {k} = {Number.isFinite(v) ? Number(v.toFixed(3)) : String(v)}
            </span>
          ))}
          {arrList.map(([k, a]) => (
            <span key={k} className="px-1.5 py-0.5 rounded bg-sky-950/60 border border-sky-400/30 text-sky-100">
              {k} = [{a.map((n) => Number(n.toFixed(2))).join(', ')}]
            </span>
          ))}
        </div>
      )}

      {/* Interlocking Scratch-like Block Stack */}
      <div className="max-h-[460px] overflow-y-auto pr-1 space-y-0.5">
        {blocks.length === 0 ? (
          <div className="h-28 flex items-center justify-center rounded-lg border border-dashed border-sky-500/25 text-xs text-slate-400">
            Click any block or preset above to assemble your lab program
          </div>
        ) : (
          blocks.map((b) => renderBlock(b))
        )}
      </div>

      {compiled.logs.length > 0 && (
        <div className="p-2 rounded-lg bg-[#050a14] border border-sky-500/20 text-[10px] font-mono-tabular text-sky-300 space-y-0.5 max-h-24 overflow-y-auto">
          {compiled.logs.map((ln, idx) => (
            <div key={idx}>› {ln}</div>
          ))}
        </div>
      )}
    </div>
  );
};
