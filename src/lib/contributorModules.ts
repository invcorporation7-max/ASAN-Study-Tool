import { apiFetch, apiPublicFetch } from './api';

export type ContributorModuleSectionId =
  | 'hub'
  | 'calculator-equations'
  | 'exam-syllabus'
  | 'study-notes'
  | 'chem-observations'
  | 'chem-practicals'
  | 'physics-lab'
  | 'computer-lab'
  | 'practice-prompts'
  | 'questions-base';

export type ContributorModuleKind =
  | 'chemRules'
  | 'syllabusPacks'
  | 'physicsExps'
  | 'computerProblems'
  | 'questionBank'
  | 'chemPracticals'
  | 'practicePrompts';

export type ChemOperationFunction =
  | 'mix'
  | 'heat'
  | 'mix_and_heat'
  | 'dilute'
  | 'indicator_test'
  | 'titrate';

export type ChemMediumRequirement = 'any' | 'aqueous' | 'dry';

export type ChemThermalEffect =
  | 'none'
  | 'exothermic'
  | 'endothermic'
  | 'sublimation'
  | 'boil_fumes';

export interface ChemObservationRule {
  id: string;
  title: string;
  inputA: string;
  inputB: string;
  operationFunction: ChemOperationFunction;
  mediumRequirement: ChemMediumRequirement;
  outputEffect: {
    liquidColor: string;
    precipitate: string;
    precipitateColor: string;
    gas: string;
    thermalEffect: ChemThermalEffect;
    chemicalEquation: string;
    observationLog: string;
  };
  priority: number;
  authorId?: number;
  authorUsername: string;
  createdAt: string;
}

export interface ContributorSyllabusPack {
  id: string;
  title: string;
  boardOrExam: string;
  subject: string;
  classLevel: string;
  chapters: string[];
  mode?: 'replace' | 'append';
  baseCatalogKey?: string;
  authorId?: number;
  authorUsername: string;
  createdAt: string;
}

export type PhysicsApparatusTarget =
  | 'pendulum'
  | 'vernier'
  | 'screw_gauge'
  | 'spherometer'
  | 'hookes_law'
  | 'stokes_law'
  | 'resonance_tube';

export interface PhysicsExpectedReading {
  label: string;
  value: number;
  unit: string;
}

export interface ContributorPhysicsExperiment {
  id: string;
  title: string;
  apparatusId: PhysicsApparatusTarget;
  aim: string;
  marks?: number;
  steps?: string[];
  specimenParamLabel: string;
  specimenValue: number;
  zeroErrorMm?: number;
  formulaHint: string;
  expectedObservationNote: string;
  expectedReadings?: PhysicsExpectedReading[];
  authorId?: number;
  authorUsername: string;
  createdAt: string;
}

export interface ComputerTestCase {
  label: string;
  input: string;
  expectedOutput: string;
}

export interface ContributorComputerLabProblem {
  id: string;
  title: string;
  className: string;
  language: 'java' | 'python' | 'qbasic';
  architecture: 'single' | 'multi_separate' | 'inheritance' | 'method_helper';
  marks?: number;
  questionText: string;
  questionNotes: string;
  starterCode: string;
  sampleInputText: string;
  expectedOutputSummary: string;
  testCases?: ComputerTestCase[];
  authorId?: number;
  authorUsername: string;
  createdAt: string;
}

export interface ContributorQuestionBankItem {
  id: string;
  labCategory: 'Chemistry Lab' | 'Physics Lab' | 'Computer Lab' | 'Practical Viva';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  marks: number;
  topicTag: string;
  questionText: string;
  markingKeyOrAnswer: string;
  authorId?: number;
  authorUsername: string;
  createdAt: string;
}

export interface ContributorChemPractical {
  id: string;
  title: string;
  kind: 'titration' | 'salt_analysis' | 'general';
  marks: number;
  aim: string;
  steps: string[];
  concordantTitreMl?: number;
  expectedSaltId?: string;
  expectedRadicals?: string;
  expectedReadings: PhysicsExpectedReading[];
  authorId?: number;
  authorUsername: string;
  createdAt: string;
}

export interface ContributorPracticePrompt {
  id: string;
  lab: 'physics' | 'chemistry' | 'computer';
  promptType: 'numeric' | 'mcq' | 'text';
  topic: string;
  marks: number;
  questionText: string;
  apparatusId?: PhysicsApparatusTarget;
  specimenValue?: number;
  zeroErrorMm?: number;
  options?: string[];
  correctAnswer: string;
  tolerancePct?: number;
  explanation: string;
  authorId?: number;
  authorUsername: string;
  createdAt: string;
}

export interface ContributorModulesBundle {
  chemRules: ChemObservationRule[];
  syllabusPacks: ContributorSyllabusPack[];
  physicsExps: ContributorPhysicsExperiment[];
  computerProblems: ContributorComputerLabProblem[];
  questionBank: ContributorQuestionBankItem[];
  chemPracticals: ContributorChemPractical[];
  practicePrompts: ContributorPracticePrompt[];
}

export const EMPTY_CONTRIBUTOR_MODULES_BUNDLE: ContributorModulesBundle = {
  chemRules: [],
  syllabusPacks: [],
  physicsExps: [],
  computerProblems: [],
  questionBank: [],
  chemPracticals: [],
  practicePrompts: [],
};

export const CONTRIBUTOR_MODULES_CACHE_KEY = 'asan_contributor_modules_bundle_v1';
export const CONTRIBUTOR_MODULES_UPDATED_EVENT = 'asan-contributor-modules-updated';

export const CHEM_INPUT_OPTIONS: { id: string; label: string; group: string }[] = [
  { id: 'any', label: 'Any Substance (*)', group: 'Wildcard' },
  { id: 'nacl', label: 'Sodium Chloride (NaCl)', group: 'Known Salts' },
  { id: 'cuso4', label: 'Copper Sulfate (CuSO₄·5H₂O)', group: 'Known Salts' },
  { id: 'feso4', label: 'Iron(II) Sulfate (FeSO₄·7H₂O)', group: 'Known Salts' },
  { id: 'pbno32', label: 'Lead(II) Nitrate (Pb(NO₃)₂)', group: 'Known Salts' },
  { id: 'caco3', label: 'Calcium Carbonate (CaCO₃)', group: 'Known Salts' },
  { id: 'nh4cl', label: 'Ammonium Chloride (NH₄Cl)', group: 'Known Salts' },
  { id: 'znso4', label: 'Zinc Sulfate (ZnSO₄)', group: 'Known Salts' },
  { id: 'c10', label: 'Unknown Salt C-10', group: 'Unknown Samples' },
  { id: 'c11', label: 'Unknown Salt C-11', group: 'Unknown Samples' },
  { id: 'c12', label: 'Unknown Salt C-12', group: 'Unknown Samples' },
  { id: 'c13', label: 'Unknown Salt C-13', group: 'Unknown Samples' },
  { id: 'c14', label: 'Unknown Acid C-14', group: 'Unknown Samples' },
  { id: 'c15', label: 'Unknown Base C-15', group: 'Unknown Samples' },
  { id: 'dil_hcl', label: 'Dilute Hydrochloric Acid (Dil. HCl)', group: 'Reagents & Acids' },
  { id: 'dil_h2so4', label: 'Dilute Sulfuric Acid (Dil. H₂SO₄)', group: 'Reagents & Acids' },
  { id: 'acetic_acid', label: 'Acetic Acid (CH₃COOH)', group: 'Reagents & Acids' },
  { id: 'conc_h2so4', label: 'Concentrated Sulfuric Acid (Conc. H₂SO₄)', group: 'Reagents & Acids' },
  { id: 'conc_hcl', label: 'Concentrated Hydrochloric Acid (Conc. HCl)', group: 'Reagents & Acids' },
  { id: 'conc_hno3', label: 'Concentrated Nitric Acid (Conc. HNO₃)', group: 'Reagents & Acids' },
  { id: 'conc_naoh', label: 'Sodium Hydroxide (NaOH)', group: 'Alkalis & Salt Reagents' },
  { id: 'nh4oh', label: 'Ammonium Hydroxide (NH₄OH)', group: 'Alkalis & Salt Reagents' },
  { id: 'bacl2', label: 'Barium Chloride (BaCl₂)', group: 'Alkalis & Salt Reagents' },
  { id: 'agno3', label: 'Silver Nitrate (AgNO₃)', group: 'Alkalis & Salt Reagents' },
  { id: 'iodine', label: 'Iodine / KI Solution (I₂)', group: 'Alkalis & Salt Reagents' },
  { id: 'lime_water', label: 'Lime Water (Ca(OH)₂)', group: 'Alkalis & Salt Reagents' },
  { id: 'ethanol', label: 'Ethanol (C₂H₅OH)', group: 'Alkalis & Salt Reagents' },
  { id: 'phenolphthalein', label: 'Phenolphthalein Indicator', group: 'Indicators' },
  { id: 'methyl_orange', label: 'Methyl Orange Indicator', group: 'Indicators' },
  { id: 'blue_litmus', label: 'Blue Litmus Solution', group: 'Indicators' },
  { id: 'red_litmus', label: 'Red Litmus Solution', group: 'Indicators' },
  { id: 'water', label: 'Distilled Water (H₂O)', group: 'Solvent' },
  { id: 'none', label: 'No Second Input (Single Reactant / Dry Heat)', group: 'None' },
];

export function formatChemInputLabel(id: string): string {
  return CHEM_INPUT_OPTIONS.find((opt) => opt.id === id)?.label || id;
}

export function evaluateChemObservationRules(
  rules: ChemObservationRule[],
  tube: {
    saltId: string;
    waterMl: number;
    reagents: string[];
    indicator: string | null;
    isHeating: boolean;
  }
): {
  matchedRule: ChemObservationRule | null;
  allMatched: ChemObservationRule[];
  observations: string[];
} {
  if (!Array.isArray(rules) || rules.length === 0) {
    return { matchedRule: null, allMatched: [], observations: [] };
  }

  const matchesSingleToken = (token: string): boolean => {
    if (!token || token === 'any') return true;
    if (token === 'none') return true;
    if (token === 'water') return tube.waterMl > 0;
    if (tube.saltId && tube.saltId === token) return true;
    if (tube.reagents.includes(token)) return true;
    if (tube.indicator && tube.indicator === token) return true;
    return false;
  };

  const scored: { rule: ChemObservationRule; score: number }[] = [];

  for (const rule of rules) {
    const medium = rule.mediumRequirement || 'any';
    if (medium === 'aqueous' && tube.waterMl <= 0 && tube.reagents.length === 0) continue;
    if (medium === 'dry' && tube.waterMl > 0) continue;

    const op = rule.operationFunction || 'mix';
    if (op === 'heat' && !tube.isHeating) continue;
    if (op === 'mix_and_heat' && !tube.isHeating) continue;
    if (op === 'dilute' && tube.waterMl <= 0) continue;
    if (op === 'indicator_test' && !tube.indicator) continue;

    if (rule.inputA !== 'any' && !matchesSingleToken(rule.inputA)) continue;

    if (rule.inputB === 'any') {
      const hasSecond = tube.reagents.length > 0 || Boolean(tube.indicator) || tube.waterMl > 0;
      if (!hasSecond) continue;
    } else if (rule.inputB !== 'none') {
      if (!matchesSingleToken(rule.inputB)) continue;
      if (rule.inputA === rule.inputB && rule.inputA !== 'any') continue;
    }

    const specificity =
      (rule.inputA !== 'any' ? 10 : 0) +
      (rule.inputB !== 'any' && rule.inputB !== 'none' ? 10 : 0) +
      (op === 'mix_and_heat' || op === 'heat' ? 4 : 0) +
      (medium !== 'any' ? 2 : 0) +
      Number(rule.priority || 0);

    scored.push({ rule, score: specificity });
  }

  scored.sort((a, b) => b.score - a.score);
  const allMatched = scored.map((s) => s.rule);
  const observations = allMatched
    .map((r) => {
      const eq = r.outputEffect.chemicalEquation ? ` [${r.outputEffect.chemicalEquation}]` : '';
      return `${r.outputEffect.observationLog}${eq}`.trim();
    })
    .filter(Boolean);

  return {
    matchedRule: allMatched[0] || null,
    allMatched,
    observations,
  };
}

export function readCachedContributorModules(): ContributorModulesBundle {
  if (typeof window === 'undefined') return EMPTY_CONTRIBUTOR_MODULES_BUNDLE;
  try {
    const raw = window.localStorage.getItem(CONTRIBUTOR_MODULES_CACHE_KEY);
    if (!raw) return EMPTY_CONTRIBUTOR_MODULES_BUNDLE;
    const parsed = JSON.parse(raw) as Partial<ContributorModulesBundle>;
    return {
      chemRules: Array.isArray(parsed.chemRules) ? parsed.chemRules : [],
      syllabusPacks: Array.isArray(parsed.syllabusPacks) ? parsed.syllabusPacks : [],
      physicsExps: Array.isArray(parsed.physicsExps) ? parsed.physicsExps : [],
      computerProblems: Array.isArray(parsed.computerProblems) ? parsed.computerProblems : [],
      questionBank: Array.isArray(parsed.questionBank) ? parsed.questionBank : [],
      chemPracticals: Array.isArray(parsed.chemPracticals) ? parsed.chemPracticals : [],
      practicePrompts: Array.isArray(parsed.practicePrompts) ? parsed.practicePrompts : [],
    };
  } catch {
    return EMPTY_CONTRIBUTOR_MODULES_BUNDLE;
  }
}

export function writeCachedContributorModules(bundle: ContributorModulesBundle): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONTRIBUTOR_MODULES_CACHE_KEY, JSON.stringify(bundle));
    window.dispatchEvent(
      new CustomEvent<ContributorModulesBundle>(CONTRIBUTOR_MODULES_UPDATED_EVENT, {
        detail: bundle,
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchPublicContributorModules(): Promise<ContributorModulesBundle> {
  try {
    const bundle = await apiPublicFetch<ContributorModulesBundle>('/api/contributor-modules');
    const normalized: ContributorModulesBundle = {
      chemRules: Array.isArray(bundle?.chemRules) ? bundle.chemRules : [],
      syllabusPacks: Array.isArray(bundle?.syllabusPacks) ? bundle.syllabusPacks : [],
      physicsExps: Array.isArray(bundle?.physicsExps) ? bundle.physicsExps : [],
      computerProblems: Array.isArray(bundle?.computerProblems) ? bundle.computerProblems : [],
      questionBank: Array.isArray(bundle?.questionBank) ? bundle.questionBank : [],
      chemPracticals: Array.isArray(bundle?.chemPracticals) ? bundle.chemPracticals : [],
      practicePrompts: Array.isArray(bundle?.practicePrompts) ? bundle.practicePrompts : [],
    };
    writeCachedContributorModules(normalized);
    return normalized;
  } catch {
    return readCachedContributorModules();
  }
}

export async function saveContributorModuleItem<K extends ContributorModuleKind>(
  kind: K,
  item: ContributorModulesBundle[K][number]
): Promise<ContributorModulesBundle> {
  const res = await apiFetch<ContributorModulesBundle>(`/api/contributor-modules/${kind}`, {
    method: 'POST',
    body: JSON.stringify(item),
  });
  writeCachedContributorModules(res);
  return res;
}

export async function deleteContributorModuleItem(
  kind: ContributorModuleKind,
  id: string
): Promise<ContributorModulesBundle> {
  const res = await apiFetch<ContributorModulesBundle>(
    `/api/contributor-modules/${kind}/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    }
  );
  writeCachedContributorModules(res);
  return res;
}
