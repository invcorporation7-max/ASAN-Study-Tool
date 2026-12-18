import { PHYSICAL_CONSTANTS } from '../storage/formulaStore';
import { getVars, parseExpr } from './ast';
import { convertExtendedJeeUnit, extractJeeDomainEntities, normalizeJeeQuestionText } from './jeeNlu';
import { getAmbiguousSymbolsForQuery } from './solver';
import type { SolveResult, StoredFormula } from './types';
import type { UnitConversionRecord } from './unitParser';

export type BlockCategory = 'input' | 'variable' | 'condition' | 'output';
export type BlockValueMode = 'number' | 'variable' | 'expression';

export interface ScratchBlock {
  id: string;
  category: BlockCategory;
  symbol: string;
  label: string;
  valueMode: BlockValueMode;
  value: string;
  valueExpr?: string;
  unit: string;
  sourcePhrase?: string;
  isImplicit?: boolean;
  contextHint?: string;
}

export interface HighlightedToken {
  text: string;
  kind: 'plain' | 'input' | 'variable' | 'implicit' | 'output' | 'context';
  tag?: string;
}

export interface ClarifyingAction {
  type: 'upsert-block' | 'remap-symbol' | 'set-context' | 'add-output';
  symbol: string;
  label?: string;
  value?: string;
  unit?: string;
  valueMode?: BlockValueMode;
  contextHint?: string;
  newSymbol?: string;
}

export interface ClarifyingOption {
  id: string;
  label: string;
  actions: ClarifyingAction[];
  action?: ClarifyingAction;
}

export interface ClarifyingQuestion {
  id: string;
  title: string;
  subtitle: string;
  priority: 'required' | 'recommended';
  targetSymbol?: string;
  allowCustomValue?: boolean;
  customPlaceholder?: string;
  customDefaultUnit?: string;
  options: ClarifyingOption[];
}

export interface ScratchProgram {
  questionText: string;
  blocks: ScratchBlock[];
  suggestedContexts: string[];
  contexts?: string[];
  highlightedTokens: HighlightedToken[];
  highlights?: any[];
  notes: string[];
}

export interface CompiledScratchProgram {
  inputParams: string;
  outputParams: string;
  outputs?: string | string[];
  contexts?: string[];
  contextTags?: string[];
  unitConversions: UnitConversionRecord[];
  symbolicVars: string[];
}

export interface PaletteItem {
  group: 'Variables' | 'Motion' | 'Fields & Gas' | 'Trigonometry' | 'Outputs';
  category: BlockCategory;
  symbol: string;
  label: string;
  valueMode: BlockValueMode;
  value: string;
  unit: string;
  contextHint: string;
  defaultExpr?: string;
  defaultUnit?: string;
  contexts?: string[];
}

export const SCRATCH_PALETTE: PaletteItem[] = [
  { group: 'Variables', category: 'variable', symbol: 's', label: 'Distance (var r)', valueMode: 'variable', value: 'r', unit: '', contextHint: 'Kinematics' },
  { group: 'Variables', category: 'variable', symbol: 'r', label: 'Separation (var r)', valueMode: 'variable', value: 'r', unit: '', contextHint: 'Electrostatics' },
  { group: 'Variables', category: 'variable', symbol: 'm', label: 'Mass (var m)', valueMode: 'variable', value: 'm', unit: '', contextHint: 'Mechanics' },
  { group: 'Variables', category: 'variable', symbol: 'q1', label: 'Charge q₁ (var q)', valueMode: 'variable', value: 'q', unit: '', contextHint: 'Electrostatics' },
  { group: 'Variables', category: 'variable', symbol: 'g', label: 'Gravity (symbolic g)', valueMode: 'variable', value: 'g', unit: '', contextHint: 'Kinematics' },

  { group: 'Motion', category: 'input', symbol: 'u', label: 'Initial Velocity', valueMode: 'number', value: '0', unit: 'm/s', contextHint: 'Kinematics' },
  { group: 'Motion', category: 'input', symbol: 'a', label: 'Acceleration', valueMode: 'number', value: '10', unit: 'm/s^2', contextHint: 'Kinematics' },
  { group: 'Motion', category: 'input', symbol: 't', label: 'Time', valueMode: 'number', value: '4', unit: 'mins', contextHint: 'Kinematics' },
  { group: 'Motion', category: 'input', symbol: 'm', label: 'Mass', valueMode: 'number', value: '2', unit: 'kg', contextHint: 'Mechanics' },
  { group: 'Motion', category: 'input', symbol: 'omega', label: 'Angular Velocity ω', valueMode: 'number', value: '10', unit: 'rad/s', contextHint: 'Kinematics' },
  { group: 'Motion', category: 'input', symbol: 'alpha', label: 'Angular Accel α', valueMode: 'number', value: '2', unit: 'rad/s^2', contextHint: 'Rotation' },
  { group: 'Motion', category: 'input', symbol: 'theta', label: 'Launch Angle θ', valueMode: 'number', value: '30', unit: 'deg', contextHint: 'Projectile Motion' },

  { group: 'Fields & Gas', category: 'input', symbol: 'P', label: 'Gas Pressure', valueMode: 'number', value: '2', unit: 'atm', contextHint: 'Thermal Physics' },
  { group: 'Fields & Gas', category: 'input', symbol: 'V', label: 'Gas Volume', valueMode: 'number', value: '10', unit: 'L', contextHint: 'Thermal Physics' },
  { group: 'Fields & Gas', category: 'input', symbol: 'n', label: 'Moles n', valueMode: 'number', value: '1', unit: 'mol', contextHint: 'Thermal Physics' },
  { group: 'Fields & Gas', category: 'input', symbol: 'I', label: 'Current I', valueMode: 'number', value: '50', unit: 'mA', contextHint: 'Circuits' },
  { group: 'Fields & Gas', category: 'input', symbol: 'R', label: 'Resistance R', valueMode: 'number', value: '100', unit: 'ohm', contextHint: 'Circuits' },

  { group: 'Trigonometry', category: 'input', symbol: 'theta_tr', label: 'Angle θ', valueMode: 'number', value: '30', unit: 'deg', contextHint: 'Trigonometry' },
  { group: 'Trigonometry', category: 'input', symbol: 'A_ang', label: 'Angle A', valueMode: 'number', value: '45', unit: 'deg', contextHint: 'Trigonometry' },
  { group: 'Trigonometry', category: 'input', symbol: 'B_ang', label: 'Angle B', valueMode: 'number', value: '30', unit: 'deg', contextHint: 'Trigonometry' },
  { group: 'Trigonometry', category: 'input', symbol: 'a_side', label: 'Triangle Side a', valueMode: 'number', value: '6', unit: '', contextHint: 'Trigonometry' },
  { group: 'Trigonometry', category: 'input', symbol: 'b_side', label: 'Triangle Side b', valueMode: 'number', value: '8', unit: '', contextHint: 'Trigonometry' },
  { group: 'Trigonometry', category: 'input', symbol: 'C_ang', label: 'Included Angle C', valueMode: 'number', value: '60', unit: 'deg', contextHint: 'Trigonometry' },

  { group: 'Outputs', category: 'output', symbol: 'v', label: 'Final Velocity', valueMode: 'variable', value: 'v', unit: '', contextHint: 'Kinematics' },
  { group: 'Outputs', category: 'output', symbol: 's', label: 'Distance', valueMode: 'variable', value: 's', unit: '', contextHint: 'Kinematics' },
  { group: 'Outputs', category: 'output', symbol: 'K', label: 'Kinetic Energy', valueMode: 'variable', value: 'K', unit: '', contextHint: 'Energy' },
  { group: 'Outputs', category: 'output', symbol: 'F', label: 'Force', valueMode: 'variable', value: 'F', unit: '', contextHint: 'Electrostatics' },
  { group: 'Outputs', category: 'output', symbol: 'sin_2t', label: 'sin(2θ)', valueMode: 'variable', value: 'sin_2t', unit: '', contextHint: 'Trigonometry' },
  { group: 'Outputs', category: 'output', symbol: 'Delta_tri', label: 'Triangle Area Δ', valueMode: 'variable', value: 'Delta_tri', unit: '', contextHint: 'Trigonometry' },
];

export const EXAMPLE_WORD_QUESTIONS: Array<{ label: string; question: string }> = [
  { label: 'Vertical Ascent (40 m/s)', question: 'Find the maximum height of ascent of object thrown upward with velocity of 40 m/s.' },
  { label: "Symbolic Distance 'r'", question: "A car starts from rest and accelerates uniformly at 4 m/s^2 over a distance 'r'. Find its final velocity and time taken for mass m." },
  { label: 'Electrostatics (q, 2q, r)', question: 'Two charges q and 2q are separated by a distance r. Find the electrostatic force.' },
  { label: 'Mixed Units Kinematics', question: 'Given initial velocity 18 km/h, acceleration 10 m/s^2, time 4 mins, find the distance travelled and final velocity.' },
  { label: 'Projectile Motion', question: 'A projectile is thrown at 20 m/s at an angle of 30 degrees. Calculate the horizontal range, maximum height, and time of flight.' },
  { label: 'Trigonometry Relations', question: 'Given angle theta 30 deg, side a 6, side b 8, included angle C 60 deg, find sin(2theta), cos(2theta), third side, and triangle area.' },
  { label: 'Ideal Gas Mixed Units', question: 'A gas of 2 moles is at pressure 2 atm and volume 10 L. Determine its temperature.' },
  { label: 'Ray Optics (Convex Lens)', question: 'An object is placed 30 cm in front of a convex lens of focal length 15 cm. Find the image distance.' },
  { label: 'YDSE Fringe Width', question: "In Young's double slit experiment, wavelength is 600 nm, screen distance is 1.5 m, and slit separation is 0.5 mm. Find the fringe width." },
  { label: 'Buffer pH (Chemistry)', question: 'A buffer solution has pKa 4.76, salt concentration 0.2 and acid concentration 0.1. Find the pH.' },
];

export const COMMON_UNITS = [
  '', 'm/s', 'km/h', 'm/s^2', 'm', 'cm', 'mm', 'km', 'nm', 'angstrom', 'm^2', 'cm^2', 's', 'mins', 'h', 's^-1',
  'Hz', 'MHz', 'rad/s', 'rpm', 'kg', 'g', 'kg/m^3', 'g/cm^3', 'N', 'N/m', 'J', 'kJ', 'eV', 'MeV', 'kJ/mol',
  'deg', 'rad', 'Pa', 'atm', 'L', 'm^3', 'K', 'C', 'uC', 'mC', 'V', 'A', 'mA', 'ohm', 'kohm', 'T', 'mT',
  'uF', 'pF', 'H', 'mH', 'mol',
];

let blockIdCounter = 1;
const nextBlockId = () => `blk_${blockIdCounter++}_${Math.random().toString(36).slice(2, 6)}`;

const QUANTITY_CATALOG: Array<{ regex: RegExp; symbol: string; label: string; contextHint?: string }> = [
  { regex: /\bsin\s*\(\s*2\s*(?:theta|θ)\s*\)|\bsin_2t\b/i, symbol: 'sin_2t', label: 'sin(2θ)', contextHint: 'Trigonometry' },
  { regex: /\bcos\s*\(\s*2\s*(?:theta|θ)\s*\)|\bcos_2t\b/i, symbol: 'cos_2t', label: 'cos(2θ)', contextHint: 'Trigonometry' },
  { regex: /\bsin\s*\(\s*3\s*(?:theta|θ)\s*\)|\bsin_3t\b/i, symbol: 'sin_3t', label: 'sin(3θ)', contextHint: 'Trigonometry' },
  { regex: /\bthird\s+side\b|\bc_side\b/i, symbol: 'c_side', label: 'Side c', contextHint: 'Trigonometry' },
  { regex: /\btriangle\s+area\b|\bDelta_tri\b/i, symbol: 'Delta_tri', label: 'Triangle Area Δ', contextHint: 'Trigonometry' },
  { regex: /\bhorizontal\s+range\b|\brange\b/i, symbol: 'R_proj', label: 'Horizontal Range', contextHint: 'Projectile Motion' },
  { regex: /\bmax(?:imum)?\s+height\b|\bheight\s+of\s+ascent\b/i, symbol: 'H_proj', label: 'Max Height', contextHint: 'Projectile Motion' },
  { regex: /\btime\s+of\s+flight\b/i, symbol: 'T_proj', label: 'Time of Flight', contextHint: 'Projectile Motion' },
  { regex: /\binitial\s+velocity\b|\binitial\s+speed\b/i, symbol: 'u', label: 'Initial Velocity u', contextHint: 'Kinematics' },
  { regex: /\bfinal\s+velocity\b|\bfinal\s+speed\b|\bspeed\b|\bvelocity\b/i, symbol: 'v', label: 'Final Velocity v', contextHint: 'Kinematics' },
  { regex: /\bacceleration\b/i, symbol: 'a', label: 'Acceleration a', contextHint: 'Kinematics' },
  { regex: /\bdistance\s+travelled\b|\bdisplacement\b|\bdistance\b/i, symbol: 's', label: 'Distance s', contextHint: 'Kinematics' },
  { regex: /\btime\s+taken\b|\btime\b/i, symbol: 't', label: 'Time t', contextHint: 'Kinematics' },
  { regex: /\bkinetic\s+energy\b/i, symbol: 'K', label: 'Kinetic Energy K', contextHint: 'Energy' },
  { regex: /\bpotential\s+energy\b/i, symbol: 'U', label: 'Potential Energy U', contextHint: 'Energy' },
  { regex: /\belectrostatic\s+force\b|\bforce\b/i, symbol: 'F', label: 'Force F', contextHint: 'Mechanics' },
  { regex: /\btemperature\b/i, symbol: 'T', label: 'Temperature T', contextHint: 'Thermal Physics' },
  { regex: /\bpressure\b/i, symbol: 'P', label: 'Pressure P', contextHint: 'Thermal Physics' },
  { regex: /\bvolume\b/i, symbol: 'V', label: 'Volume V', contextHint: 'Thermal Physics' },
  { regex: /\bimage\s+distance\b/i, symbol: 'v_img', label: 'Image Distance v', contextHint: 'Ray Optics' },
  { regex: /\bfringe\s+width\b/i, symbol: 'beta_fringe', label: 'Fringe Width β', contextHint: 'Wave Optics' },
  { regex: /\bpH\b/i, symbol: 'pH', label: 'pH', contextHint: 'Equilibrium' },
  { regex: /\bpower\b/i, symbol: 'P', label: 'Power P', contextHint: 'Circuits' },
  { regex: /\bcurrent\b/i, symbol: 'I', label: 'Current I', contextHint: 'Circuits' },
  { regex: /\bwork\s+done\b|\bwork\b/i, symbol: 'W', label: 'Work W', contextHint: 'Energy' },
  { regex: /\bmomentum\b/i, symbol: 'p', label: 'Momentum p', contextHint: 'Momentum' },
];

const PHRASE_NUMERIC_SPECS: Array<{ re: RegExp; symbol: string; label: string; unit: string; negate?: boolean; ctx?: string }> = [
  { re: /initial\s+(?:velocity|speed)\s*(?:of|is|=)?\s*(-?\d+(?:\.\d+)?)\s*(km\/h|m\/s|cm\/s)?/i, symbol: 'u', label: 'Initial Velocity', unit: 'm/s', ctx: 'Kinematics' },
  { re: /(?:velocity|speed)\s*(?:of|is|=)?\s*(-?\d+(?:\.\d+)?)\s*(km\/h|m\/s|cm\/s)\b/i, symbol: 'u', label: 'Velocity', unit: 'm/s', ctx: 'Kinematics' },
  { re: /(?:accelerates|acceleration)\s*(?:uniformly\s*)?(?:at|of|is|=)?\s*(-?\d+(?:\.\d+)?)\s*(m\/s\^?2|cm\/s\^?2)?/i, symbol: 'a', label: 'Acceleration', unit: 'm/s^2', ctx: 'Kinematics' },
  { re: /(?:retards|retardation|decelerates|deceleration)\s*(?:uniformly\s*)?(?:at|of|is|=)?\s*(-?\d+(?:\.\d+)?)\s*(m\/s\^?2|cm\/s\^?2)?/i, symbol: 'a', label: 'Deceleration', unit: 'm/s^2', negate: true, ctx: 'Kinematics' },
  { re: /(?:time|after|for)\s*(?:taken|interval)?\s*(?:of|is|=)?\s*(\d+(?:\.\d+)?)\s*(mins?|minutes?|hrs?|hours?|h|s|secs?|seconds?)\b/i, symbol: 't', label: 'Time', unit: 's', ctx: 'Kinematics' },
  { re: /angle\s+(?:theta|θ)?\s*(?:of|is|=)?\s*(\d+(?:\.\d+)?)\s*(deg|degrees|rad|radians)?/i, symbol: 'theta', label: 'Angle θ', unit: 'deg', ctx: 'Projectile Motion' },
  { re: /side\s+a\s*(?:of|is|=)?\s*(\d+(?:\.\d+)?)/i, symbol: 'a_side', label: 'Side a', unit: '', ctx: 'Trigonometry' },
  { re: /side\s+b\s*(?:of|is|=)?\s*(\d+(?:\.\d+)?)/i, symbol: 'b_side', label: 'Side b', unit: '', ctx: 'Trigonometry' },
  { re: /included\s+angle\s+c\s*(?:of|is|=)?\s*(\d+(?:\.\d+)?)\s*(deg|degrees|rad)?/i, symbol: 'C_ang', label: 'Included Angle C', unit: 'deg', ctx: 'Trigonometry' },
  { re: /(\d+(?:\.\d+)?)\s*(moles?|mol)\b/i, symbol: 'n', label: 'Moles n', unit: 'mol', ctx: 'Thermal Physics' },
  { re: /pressure\s*(?:of|is|=)?\s*(\d+(?:\.\d+)?)\s*(atm|Pa|kPa|bar|mmHg|torr)?/i, symbol: 'P', label: 'Pressure', unit: 'Pa', ctx: 'Thermal Physics' },
  { re: /volume\s*(?:of|is|=)?\s*(\d+(?:\.\d+)?)\s*(L|mL|m\^3|cm\^3)?/i, symbol: 'V', label: 'Volume', unit: 'L', ctx: 'Thermal Physics' },
  { re: /mass\s*(?:of|is|=)?\s*(\d+(?:\.\d+)?)\s*(kg|g|mg)?/i, symbol: 'm', label: 'Mass', unit: 'kg', ctx: 'Mechanics' },
];

export function parseQuestionToBlocks(questionText: string): ScratchProgram {
  const norm = normalizeJeeQuestionText(questionText.trim());
  const blocks: ScratchBlock[] = [];
  const suggestedContexts = new Set<string>();
  const notes: string[] = [];

  if (!norm) {
    return { questionText, blocks: [], suggestedContexts: [], highlightedTokens: [], notes: [] };
  }

  // Split ask clause vs given context
  const askMatch = norm.match(/\b(find|calculate|determine|compute|what\s+is|solve\s+for)\b(.+)$/i);
  const findText = askMatch ? askMatch[2] : '';
  const givenText = norm;

  const upsertBlock = (cand: Omit<ScratchBlock, 'id'>) => {
    const existing = blocks.find((b) => b.category === cand.category && b.symbol === cand.symbol);
    if (existing) {
      if (cand.value && !cand.isImplicit) {
        existing.value = cand.value;
        existing.valueMode = cand.valueMode;
        if (cand.unit) existing.unit = cand.unit;
      }
      return;
    }
    blocks.push({ id: nextBlockId(), ...cand });
    if (cand.contextHint) suggestedContexts.add(cand.contextHint);
  };

  // Explicit g = ...
  const gMatch = norm.match(/(?:take\s+|assume\s+)?\bg\s*=\s*(\d+(?:\.\d+)?)/i);
  if (gMatch) {
    upsertBlock({
      category: 'condition',
      symbol: 'g',
      label: 'Gravity g',
      valueMode: 'number',
      value: gMatch[1],
      unit: 'm/s^2',
      sourcePhrase: gMatch[0],
      contextHint: 'Kinematics',
    });
  }

  // Domain entities (30-Ch JEE NLU)
  const jeeRes = extractJeeDomainEntities(norm, givenText, findText);
  jeeRes.extraContexts.forEach((c) => suggestedContexts.add(c));
  for (const g of jeeRes.givens) {
    upsertBlock({
      category: g.isImplicit ? 'condition' : 'input',
      symbol: g.symbol,
      label: g.label,
      valueMode: g.valueMode,
      value: g.value,
      unit: g.unit,
      sourcePhrase: g.sourcePhrase,
      isImplicit: g.isImplicit,
      contextHint: g.contextHint,
    });
  }
  for (const o of jeeRes.outputs) {
    upsertBlock({
      category: 'output',
      symbol: o.symbol,
      label: o.label,
      valueMode: 'variable',
      value: o.symbol,
      unit: '',
      sourcePhrase: o.sourcePhrase,
      contextHint: o.contextHint,
    });
  }

  // Implicit kinematics / physics cues
  const lower = norm.toLowerCase();
  const isVerticalUp = /\bthrown\s+upward|vertically\s+up|projected\s+upward/i.test(lower);
  const isVerticalUpTimed = isVerticalUp && /\b(after|in|at)\s+\d+(?:\.\d+)?\s*(s|sec|min)/i.test(lower) && !/max(?:imum)?\s+height/i.test(lower);
  if (isVerticalUp && !isVerticalUpTimed) {
    upsertBlock({ category: 'condition', symbol: 'theta', label: 'Vertical angle θ', valueMode: 'number', value: '90', unit: 'deg', sourcePhrase: 'thrown upward', isImplicit: true, contextHint: 'Projectile Motion' });
  } else if (isVerticalUpTimed) {
    upsertBlock({ category: 'condition', symbol: 'a', label: 'Gravity a = −g', valueMode: 'number', value: gMatch ? `-${gMatch[1]}` : '-9.8', unit: 'm/s^2', sourcePhrase: 'thrown upward', isImplicit: true, contextHint: 'Kinematics' });
  }

  if (/\bfrom\s+rest\b|\bdropped\b|\breleased\b/i.test(lower)) {
    upsertBlock({ category: 'condition', symbol: 'u', label: 'Starts from rest', valueMode: 'number', value: '0', unit: 'm/s', sourcePhrase: 'from rest', isImplicit: true, contextHint: 'Kinematics' });
  }
  if (/\bcomes\s+to\s+rest\b|\bstops\b/i.test(lower)) {
    upsertBlock({ category: 'condition', symbol: 'v', label: 'Stops (v=0)', valueMode: 'number', value: '0', unit: 'm/s', sourcePhrase: 'stops', isImplicit: true, contextHint: 'Kinematics' });
  }
  if (/\bfree\s+fall\b/i.test(lower)) {
    upsertBlock({ category: 'condition', symbol: 'a', label: 'Free fall accel', valueMode: 'number', value: gMatch ? gMatch[1] : '9.8', unit: 'm/s^2', sourcePhrase: 'free fall', isImplicit: true, contextHint: 'Kinematics' });
  }
  if (/\bat\s+stp\b/i.test(lower)) {
    upsertBlock({ category: 'condition', symbol: 'T', label: 'STP Temp', valueMode: 'number', value: '273.15', unit: 'K', sourcePhrase: 'STP', isImplicit: true, contextHint: 'Thermal Physics' });
    upsertBlock({ category: 'condition', symbol: 'P', label: 'STP Pressure', valueMode: 'number', value: '1', unit: 'atm', sourcePhrase: 'STP', isImplicit: true, contextHint: 'Thermal Physics' });
  }

  // Two charges: "two charges q and 2q ... distance r"
  const twoChargeSym = norm.match(/two\s+charges\s+([a-zA-Z0-9_*]+)\s+and\s+([a-zA-Z0-9_*]+)/i);
  if (twoChargeSym) {
    upsertBlock({ category: 'variable', symbol: 'q1', label: 'Charge q₁', valueMode: 'variable', value: twoChargeSym[1], unit: '', sourcePhrase: twoChargeSym[1], contextHint: 'Electrostatics' });
    upsertBlock({ category: 'variable', symbol: 'q2', label: 'Charge q₂', valueMode: 'variable', value: twoChargeSym[2], unit: '', sourcePhrase: twoChargeSym[2], contextHint: 'Electrostatics' });
    suggestedContexts.add('Electrostatics');
  }

  // Symbolic distance 'r' or mass m
  const symDist = norm.match(/\bdistance\s+['"]?([a-zA-Z])['"]?\b/i);
  if (symDist) {
    const varName = symDist[1];
    if (suggestedContexts.has('Electrostatics') || /charge|coulomb/i.test(lower)) {
      upsertBlock({ category: 'variable', symbol: 'r', label: `Separation ${varName}`, valueMode: 'variable', value: varName, unit: '', sourcePhrase: symDist[0], contextHint: 'Electrostatics' });
    } else {
      upsertBlock({ category: 'variable', symbol: 's', label: `Distance ${varName}`, valueMode: 'variable', value: varName, unit: '', sourcePhrase: symDist[0], contextHint: 'Kinematics' });
    }
  }
  const symMass = norm.match(/\bmass\s+['"]?([a-zA-Z])['"]?\b(?!\s*=|\s*\d)/i);
  if (symMass && symMass[1].toLowerCase() !== 'm' || /\bmass\s+m\b/i.test(lower)) {
    const vName = symMass ? symMass[1] : 'm';
    upsertBlock({ category: 'variable', symbol: 'm', label: `Mass ${vName}`, valueMode: 'variable', value: vName, unit: '', sourcePhrase: symMass ? symMass[0] : 'mass m', contextHint: 'Mechanics' });
  }

  // Phrase numeric extraction
  for (const spec of PHRASE_NUMERIC_SPECS) {
    const m = norm.match(spec.re);
    if (m) {
      let valStr = m[1];
      if (spec.negate && !valStr.startsWith('-')) valStr = `-${valStr}`;
      const unitStr = m[2] || spec.unit;
      // Trigonometry uses theta_tr
      const sym = spec.symbol === 'theta' && /sin\(|cos\(|triangle/i.test(lower) ? 'theta_tr' : spec.symbol;
      upsertBlock({
        category: 'input',
        symbol: sym,
        label: spec.label,
        valueMode: 'number',
        value: valStr,
        unit: unitStr === 'degrees' ? 'deg' : unitStr === 'radians' ? 'rad' : unitStr,
        sourcePhrase: m[0],
        contextHint: spec.ctx,
      });
    }
  }

  // Angle fallback when only "at X degrees"
  if (!blocks.some((b) => b.symbol === 'theta' || b.symbol === 'theta_tr')) {
    const angM = norm.match(/\bat\s+(?:an\s+)?(?:angle\s+(?:of\s+)?)?(\d+(?:\.\d+)?)\s*(deg|degrees)\b/i);
    if (angM) {
      upsertBlock({ category: 'input', symbol: 'theta', label: 'Launch angle θ', valueMode: 'number', value: angM[1], unit: 'deg', sourcePhrase: angM[0], contextHint: 'Projectile Motion' });
    }
  }

  // Output extraction
  const askLower = (findText || norm).toLowerCase();
  for (const q of QUANTITY_CATALOG) {
    if (q.regex.test(askLower)) {
      if (q.symbol === 's' && blocks.some((b) => b.symbol === 's')) continue;
      if (q.symbol === 'v' && !/find|calculate|determine/i.test(norm.slice(0, norm.toLowerCase().indexOf('velocity') + 10))) {
        if (!askMatch || !q.regex.test(askMatch[2])) continue;
      }
      if (askMatch && !q.regex.test(askMatch[2])) continue;
      upsertBlock({
        category: 'output',
        symbol: q.symbol,
        label: q.label,
        valueMode: 'variable',
        value: q.symbol,
        unit: '',
        sourcePhrase: q.label,
        contextHint: q.contextHint,
      });
    }
  }

  // Ensure projectile context when H_proj / R_proj / T_proj detected
  if (blocks.some((b) => ['H_proj', 'R_proj', 'T_proj'].includes(b.symbol))) {
    suggestedContexts.add('Projectile Motion');
  }

  // Build highlighted tokens for "How I Understood Your Words"
  const highlightedTokens: HighlightedToken[] = [];
  const usedPhrases = blocks
    .filter((b) => b.sourcePhrase && b.sourcePhrase.length >= 2)
    .map((b) => ({
      phrase: b.sourcePhrase!,
      kind: (b.category === 'output' ? 'output' : b.isImplicit ? 'implicit' : b.valueMode === 'variable' ? 'variable' : 'input') as HighlightedToken['kind'],
      tag: b.symbol,
    }));

  if (usedPhrases.length === 0) {
    highlightedTokens.push({ text: questionText, kind: 'plain' });
  } else {
    let cursor = 0;
    const rawL = questionText.toLowerCase();
    const spans: Array<{ start: number; end: number; kind: HighlightedToken['kind']; tag: string }> = [];
    for (const u of usedPhrases) {
      const idx = rawL.indexOf(u.phrase.toLowerCase());
      if (idx >= 0) {
        const overlaps = spans.some((sp) => !(idx + u.phrase.length <= sp.start || idx >= sp.end));
        if (!overlaps) spans.push({ start: idx, end: idx + u.phrase.length, kind: u.kind, tag: u.tag });
      }
    }
    spans.sort((a, b) => a.start - b.start);
    for (const sp of spans) {
      if (sp.start > cursor) highlightedTokens.push({ text: questionText.slice(cursor, sp.start), kind: 'plain' });
      highlightedTokens.push({ text: questionText.slice(sp.start, sp.end), kind: sp.kind, tag: sp.tag });
      cursor = sp.end;
    }
    if (cursor < questionText.length) {
      highlightedTokens.push({ text: questionText.slice(cursor), kind: 'plain' });
    }
  }

  return {
    questionText,
    blocks,
    suggestedContexts: Array.from(suggestedContexts),
    contexts: Array.from(suggestedContexts),
    highlightedTokens,
    highlights: highlightedTokens,
    notes,
  };
}

export function compileProgramToSolver(program: ScratchProgram): CompiledScratchProgram {
  const inputAssignments: string[] = [];
  const outputs: string[] = [];
  const unitConversions: UnitConversionRecord[] = [];
  const symbolicVars = new Set<string>();
  const funcNames = new Set(['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'ln', 'log', 'exp', 'sqrt', 'abs', 'pi', 'e', 'i']);

  for (const blk of program.blocks) {
    if (!blk.symbol.trim()) continue;
    if (blk.category === 'output') {
      outputs.push(blk.symbol.trim());
      continue;
    }
    if (blk.valueMode === 'number') {
      const num = Number(blk.value);
      if (Number.isFinite(num)) {
        const conv = convertExtendedJeeUnit(num, blk.unit);
        inputAssignments.push(`${blk.symbol}=${conv.siValue}`);
        if (conv.converted) {
          unitConversions.push({
            symbol: blk.symbol,
            explanation: `${blk.value} ${blk.unit} → ${conv.siValue} ${conv.siUnit}`,
          });
        }
      } else if (blk.value.trim()) {
        inputAssignments.push(`${blk.symbol}=${blk.value.trim()}`);
      }
    } else {
      const exprNorm = blk.value.trim().replace(/(\d)([a-zA-Z])/g, '$1*$2') || blk.symbol;
      inputAssignments.push(`${blk.symbol}=${exprNorm}`);
      try {
        getVars(parseExpr(exprNorm)).forEach((v) => {
          if (!funcNames.has(v)) symbolicVars.add(v);
        });
      } catch {
        // ignore
      }
    }
  }

  const outStr = Array.from(new Set(outputs)).join(', ');
  return {
    inputParams: inputAssignments.join(', '),
    outputParams: outStr,
    outputs: outStr,
    contexts: program.suggestedContexts || program.contexts || [],
    unitConversions,
    symbolicVars: Array.from(symbolicVars),
  };
}

export function generateClarifyingQuestions(
  program: ScratchProgram,
  _allFormulas: StoredFormula[],
  solveResult: SolveResult | null
): ClarifyingQuestion[] {
  const questions: ClarifyingQuestion[] = [];
  const inputBlocks = program.blocks.filter((b) => b.category !== 'output');
  const outputBlocks = program.blocks.filter((b) => b.category === 'output');

  if (inputBlocks.length > 0 && outputBlocks.length === 0) {
    questions.push({
      id: 'q-missing-output',
      title: 'Which quantity should we solve for?',
      subtitle: 'Pick a target output to append an output block.',
      priority: 'required',
      options: [
        { id: 'out-v', label: 'Final velocity (v)', actions: [{ type: 'add-output', symbol: 'v', label: 'Final velocity v' }] },
        { id: 'out-s', label: 'Distance (s)', actions: [{ type: 'add-output', symbol: 's', label: 'Distance s' }] },
        { id: 'out-K', label: 'Kinetic energy (K)', actions: [{ type: 'add-output', symbol: 'K', label: 'Kinetic Energy K' }] },
        { id: 'out-F', label: 'Force (F)', actions: [{ type: 'add-output', symbol: 'F', label: 'Force F' }] },
        { id: 'out-T', label: 'Temperature (T)', actions: [{ type: 'add-output', symbol: 'T', label: 'Temperature T' }] },
      ],
    });
  }

  const rVarBlock = inputBlocks.find((b) => b.value === 'r' && (b.symbol === 's' || b.symbol === 'r'));
  if (rVarBlock && (outputBlocks.some((o) => o.symbol === 'a_c' || o.symbol === 'F' || o.symbol === 'v'))) {
    questions.push({
      id: 'q-distance-r-role',
      title: `How is the symbolic variable 'r' used here?`,
      subtitle: 'Disambiguate between 1D linear distance, circular radius, and charge separation.',
      priority: 'recommended',
      targetSymbol: rVarBlock.symbol,
      options: [
        { id: 'r-linear', label: 'Linear displacement (s = r)', actions: [{ type: 'remap-symbol', symbol: rVarBlock.symbol, newSymbol: 's', value: 'r', valueMode: 'variable', contextHint: 'Kinematics' }] },
        { id: 'r-circ', label: 'Circular radius (R = r)', actions: [{ type: 'remap-symbol', symbol: rVarBlock.symbol, newSymbol: 'R', value: 'r', valueMode: 'variable', contextHint: 'Rotation' }] },
        { id: 'r-sep', label: 'Point charge separation (r = r)', actions: [{ type: 'remap-symbol', symbol: rVarBlock.symbol, newSymbol: 'r', value: 'r', valueMode: 'variable', contextHint: 'Electrostatics' }] },
      ],
    });
  }

  if (solveResult) {
    const unknownItems = solveResult.items.filter((it) => it.valueText === 'Unknown');
    for (const uk of unknownItems.slice(0, 2)) {
      const sym = uk.symbol;
      questions.push({
        id: `q-missing-${sym}`,
        title: `Missing parameter to solve ${sym}`,
        subtitle: `Specify an initial/missing parameter so the solver can determine ${sym}.`,
        priority: 'required',
        targetSymbol: sym,
        allowCustomValue: true,
        customPlaceholder: 'e.g. u = 0 or a = 9.8',
        options: [
          { id: `${sym}-u0`, label: 'Starts from rest (u = 0)', actions: [{ type: 'upsert-block', symbol: 'u', label: 'Initial Velocity u', value: '0', unit: 'm/s', valueMode: 'number' }] },
          { id: `${sym}-g98`, label: 'Gravity a = 9.8 m/s²', actions: [{ type: 'upsert-block', symbol: 'a', label: 'Acceleration a', value: '9.8', unit: 'm/s^2', valueMode: 'number' }] },
          { id: `${sym}-g10`, label: 'JEE Gravity g = 10 m/s²', actions: [{ type: 'upsert-block', symbol: 'g', label: 'Gravity g', value: '10', unit: 'm/s^2', valueMode: 'number' }] },
          { id: `${sym}-m1`, label: 'Unit mass m = 1 kg', actions: [{ type: 'upsert-block', symbol: 'm', label: 'Mass m', value: '1', unit: 'kg', valueMode: 'number' }] },
        ],
      });
    }
  }

  // Gravity convention option if Projectile/Kinematics without explicit g
  if (
    (program.suggestedContexts.includes('Projectile Motion') || program.suggestedContexts.includes('Kinematics')) &&
    !inputBlocks.some((b) => b.symbol === 'g')
  ) {
    questions.push({
      id: 'q-gravity-convention',
      title: 'Which gravity g value should be used?',
      subtitle: 'Standard SI is 9.8 m/s², while JEE problems often take g = 10 m/s².',
      priority: 'recommended',
      options: [
        { id: 'g-98', label: '9.8 m/s² (SI)', actions: [{ type: 'upsert-block', symbol: 'g', label: 'Gravity g', value: '9.8', unit: 'm/s^2', valueMode: 'number' }] },
        { id: 'g-10', label: '10 m/s² (JEE)', actions: [{ type: 'upsert-block', symbol: 'g', label: 'Gravity g', value: '10', unit: 'm/s^2', valueMode: 'number' }] },
        { id: 'g-sym', label: 'Keep symbolic g', actions: [{ type: 'upsert-block', symbol: 'g', label: 'Gravity g', value: 'g', unit: '', valueMode: 'variable' }] },
      ],
    });
  }

  // Ambiguous symbols from formula vault
  const ambig = getAmbiguousSymbolsForQuery([], '', '');
  void ambig;

  return questions.slice(0, 6);
}
