import { apiFetch, apiPublicFetch } from './api';

export type ContributorModuleSectionId =
  | 'hub'
  | 'calculator-equations'
  | 'exam-syllabus'
  | 'chapter-concepts'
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
    // ASAN v1.18 structured visual observation arrow metadata
    heatNeeded?: boolean;
    waterNeeded?: boolean;
    outputName?: string;
    outputColor?: string;
    isPptFormed?: boolean;
    isGasEvolved?: boolean;
    colorOfResidue?: string;
    colorOfLiquid?: string;
    colorOfGasEvolved?: string;
    isBubbleShow?: boolean;
  };
  priority: number;
  authorId?: number;
  authorUsername: string;
  createdAt: string;
}

export interface ChapterConceptEntry {
  chapter: string;
  concepts: string[];
}

export interface ContributorSyllabusPack {
  id: string;
  title: string;
  boardOrExam: string;
  subject: string;
  classLevel: string;
  chapters: string[];
  entryKind?: 'chapters' | 'subject-list' | 'chapter-concepts';
  subjectsList?: string[];
  conceptEntries?: ChapterConceptEntry[];
  mode?: 'replace' | 'append';
  baseCatalogKey?: string;
  authorId?: number;
  authorUsername: string;
  createdAt: string;
}

export const EXAM_FOCUS_COMBO_PRESETS: Array<{
  id: string;
  label: string;
  boardKeys: string[];
}> = [
  { id: 'jee-main', label: 'JEE Main Only', boardKeys: ['jee_main'] },
  { id: 'jee-main-adv', label: 'JEE Main + Advanced', boardKeys: ['jee_main', 'jee_advanced'] },
  { id: 'jee-main-adv-isc', label: 'JEE Main + Adv + ISC', boardKeys: ['jee_main', 'jee_advanced', 'isc'] },
  { id: 'jee-main-adv-cbse', label: 'JEE Main + Adv + CBSE', boardKeys: ['jee_main', 'jee_advanced', 'cbse'] },
  { id: 'jee-isc', label: 'JEE + ISC', boardKeys: ['jee_main', 'isc'] },
  { id: 'jee-cbse', label: 'JEE + CBSE', boardKeys: ['jee_main', 'cbse'] },
  { id: 'neet-only', label: 'NEET UG Only', boardKeys: ['neet_ug'] },
  { id: 'neet-isc', label: 'NEET + ISC', boardKeys: ['neet_ug', 'isc'] },
  { id: 'neet-cbse', label: 'NEET + CBSE', boardKeys: ['neet_ug', 'cbse'] },
  { id: 'isc-only', label: 'ISC Only', boardKeys: ['isc', 'isc_practical'] },
  { id: 'cbse-only', label: 'CBSE Only', boardKeys: ['cbse', 'cbse_practical'] },
  { id: 'icse-only', label: 'ICSE Only', boardKeys: ['icse'] },
];

export function packMatchesExamFocus(
  packBoardOrExam: string,
  focusBoardKeys: string[]
): boolean {
  if (!focusBoardKeys || focusBoardKeys.length === 0) return true;
  const pKey = normalizeBoardExamKey(packBoardOrExam);
  if (pKey === 'general') return true;
  return focusBoardKeys.some(
    (fk) =>
      fk === pKey ||
      pKey.includes(fk) ||
      fk.includes(pKey)
  );
}

export function resolveConceptsForChapter(
  chapter: string,
  subject: string | undefined,
  contribPacks: ContributorSyllabusPack[] = []
): string[] {
  const chNorm = (chapter || '').trim().toLowerCase();
  if (!chNorm) return [];
  const subNorm = (subject || '').trim().toLowerCase();
  const out: string[] = [];
  const seen = new Set<string>();
  for (const pack of contribPacks) {
    if (pack.entryKind !== 'chapter-concepts' || !Array.isArray(pack.conceptEntries)) continue;
    if (subNorm && pack.subject && pack.subject.trim().toLowerCase() !== subNorm && pack.subject.toLowerCase() !== 'all subjects') {
      continue;
    }
    for (const entry of pack.conceptEntries) {
      const eCh = (entry.chapter || '').trim().toLowerCase();
      if (!eCh) continue;
      if (eCh === chNorm || eCh.includes(chNorm) || chNorm.includes(eCh)) {
        for (const c of entry.concepts || []) {
          const clean = c.trim();
          if (clean && !seen.has(clean.toLowerCase())) {
            seen.add(clean.toLowerCase());
            out.push(clean);
          }
        }
      }
    }
  }
  return out;
}

export const BOARD_EXAM_PRESETS = [
  'JEE Main(OBJECTIVE)',
  'JEE Advanced(OBJECTIVE)',
  'NEET UG(OBJECTIVE)',
  'ISC(SUBJECTIVE)',
  'CBSE(SUBJECTIVE)',
  'ICSE(SUBJECTIVE)',
  'ISC(PRACTICAL)',
  'CBSE(PRACTICAL)',
] as const;

export function normalizeBoardExamKey(raw: string): string {
  const s = (raw || '').trim().toLowerCase();
  if (!s) return 'general';
  if (s.includes('jee') && s.includes('adv')) return 'jee_advanced';
  if (s.includes('jee')) return 'jee_main';
  if (s.includes('neet')) return 'neet_ug';
  if (s.includes('isc') && s.includes('pract')) return 'isc_practical';
  if (s.includes('cbse') && s.includes('pract')) return 'cbse_practical';
  if (s.includes('isc')) return 'isc';
  if (s.includes('icse')) return 'icse';
  if (s.includes('cbse')) return 'cbse';
  return s.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

export const BUILTIN_BOARD_SUBJECT_TEMPLATES: Array<{
  id: string;
  boardOrExam: string;
  classLevels: string[];
  subjects: string[];
}> = [
  {
    id: 'tpl-jee-main-pcm',
    boardOrExam: 'JEE Main(OBJECTIVE)',
    classLevels: ['11', '12'],
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
  },
  {
    id: 'tpl-jee-adv-pcm',
    boardOrExam: 'JEE Advanced(OBJECTIVE)',
    classLevels: ['11', '12'],
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
  },
  {
    id: 'tpl-neet-pcmb',
    boardOrExam: 'NEET UG(OBJECTIVE)',
    classLevels: ['11', '12'],
    subjects: ['Physics', 'Chemistry', 'Biology', 'Mathematics'],
  },
  {
    id: 'tpl-isc-11-12',
    boardOrExam: 'ISC(SUBJECTIVE)',
    classLevels: ['11', '12'],
    subjects: [
      'English',
      'Physics',
      'Chemistry',
      'Mathematics',
      'Biology',
      'Computer Science',
      'Economics',
      'History',
      'Geography',
    ],
  },
  {
    id: 'tpl-cbse-11-12',
    boardOrExam: 'CBSE(SUBJECTIVE)',
    classLevels: ['11', '12'],
    subjects: [
      'English',
      'Physics',
      'Chemistry',
      'Mathematics',
      'Biology',
      'Computer Science',
      'Economics',
      'History',
      'Geography',
    ],
  },
  {
    id: 'tpl-cbse-junior',
    boardOrExam: 'CBSE(SUBJECTIVE)',
    classLevels: ['3', '4', '5', '6', '7', '8', '9', '10'],
    subjects: ['English', 'Mathematics', 'Science', 'Social Studies', 'Computer Science'],
  },
  {
    id: 'tpl-icse-middle',
    boardOrExam: 'ICSE(SUBJECTIVE)',
    classLevels: ['3', '4', '5', '6', '7', '8', '9', '10'],
    subjects: [
      'English',
      'Mathematics',
      'Physics',
      'Chemistry',
      'Biology',
      'History',
      'Geography',
      'Computer Science',
      'Economics',
      'Science',
    ],
  },
  {
    id: 'tpl-isc-practical',
    boardOrExam: 'ISC(PRACTICAL)',
    classLevels: ['11', '12'],
    subjects: ['Physics', 'Chemistry', 'Biology', 'Computer Science'],
  },
  {
    id: 'tpl-cbse-practical',
    boardOrExam: 'CBSE(PRACTICAL)',
    classLevels: ['11', '12'],
    subjects: ['Physics', 'Chemistry', 'Biology', 'Computer Science'],
  },
];

export function resolveEffectiveSubjectsForBoardAndClass(
  boardOrExam: string,
  classLevels: string[],
  contribPacks: ContributorSyllabusPack[] = [],
  customSubjects: string[] = []
): string[] {
  const targetBoardKey = normalizeBoardExamKey(boardOrExam);
  const targetClasses = classLevels.length ? classLevels.map((c) => c.trim()) : ['11'];

  // 1) Check contributed subject-list packs matching board & class (or 'All')
  const matchedPacks = contribPacks.filter((p) => {
    if (p.entryKind !== 'subject-list' || !Array.isArray(p.subjectsList) || p.subjectsList.length === 0) {
      return false;
    }
    const pBoardKey = normalizeBoardExamKey(p.boardOrExam);
    const boardMatches =
      pBoardKey === targetBoardKey ||
      (targetBoardKey !== 'general' &&
        (pBoardKey.includes(targetBoardKey) || targetBoardKey.includes(pBoardKey)));
    if (!boardMatches) return false;
    const pCls = (p.classLevel || '').trim().toLowerCase();
    return (
      pCls === 'all' ||
      targetClasses.some((c) => c.toLowerCase() === pCls) ||
      pCls.split(/[,\s/]+/).some((part) => targetClasses.includes(part))
    );
  });

  if (matchedPacks.length > 0) {
    const replacePack = matchedPacks.find((p) => p.mode !== 'append');
    const appendPacks = matchedPacks.filter((p) => p.mode === 'append');
    const base = replacePack ? [...(replacePack.subjectsList || [])] : [];
    const seen = new Set(base.map((s) => s.trim().toLowerCase()));
    if (replacePack) {
      for (const ap of appendPacks) {
        for (const s of ap.subjectsList || []) {
          const clean = s.trim();
          if (clean && !seen.has(clean.toLowerCase())) {
            seen.add(clean.toLowerCase());
            base.push(clean);
          }
        }
      }
      return Array.from(new Set([...base, ...customSubjects]));
    }
  }

  // 2) Fall back to built-in exam-board / class subject template
  const tplMatches = BUILTIN_BOARD_SUBJECT_TEMPLATES.filter((tpl) => {
    const tplKey = normalizeBoardExamKey(tpl.boardOrExam);
    const boardMatch =
      tplKey === targetBoardKey ||
      (targetBoardKey !== 'general' &&
        (tplKey.includes(targetBoardKey) || targetBoardKey.includes(tplKey)));
    if (!boardMatch) return false;
    return targetClasses.some((c) => tpl.classLevels.includes(c));
  });

  if (tplMatches.length > 0) {
    const merged: string[] = [];
    const seen = new Set<string>();
    for (const m of tplMatches) {
      for (const s of m.subjects) {
        if (!seen.has(s.toLowerCase())) {
          seen.add(s.toLowerCase());
          merged.push(s);
        }
      }
    }
    // Also add any contributed chapter packs specifically targeting this board + class
    for (const cp of contribPacks) {
      if (cp.entryKind === 'subject-list') continue;
      if (normalizeBoardExamKey(cp.boardOrExam) === targetBoardKey && targetClasses.includes(cp.classLevel)) {
        if (cp.subject && !seen.has(cp.subject.toLowerCase())) {
          seen.add(cp.subject.toLowerCase());
          merged.push(cp.subject);
        }
      }
    }
    for (const cs of customSubjects) {
      if (cs && !seen.has(cs.toLowerCase())) {
        seen.add(cs.toLowerCase());
        merged.push(cs);
      }
    }
    return merged;
  }

  // 3) Fallback standard subjects + contributed/custom subjects
  const defaults =
    targetClasses.every((c) => Number(c) >= 11)
      ? ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English', 'Computer Science', 'Economics']
      : ['English', 'Mathematics', 'Science', 'Social Studies', 'Physics', 'Chemistry', 'Biology', 'Computer Science'];
  return Array.from(new Set([...defaults, ...customSubjects]));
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
  { id: 'cuso4', label: 'Copper(II) Sulfate (CuSO₄·5H₂O)', group: 'Known Salts' },
  { id: 'feso4', label: 'Iron(II) Sulfate (FeSO₄·7H₂O)', group: 'Known Salts' },
  { id: 'pbno32', label: 'Lead(II) Nitrate (Pb(NO₃)₂) — Ex. 2', group: 'Known Salts' },
  { id: 'pbac2', label: 'Lead(II) Acetate (Pb(CH₃COO)₂) — Ex. 3', group: 'Known Salts' },
  { id: 'caco3', label: 'Calcium Carbonate (CaCO₃)', group: 'Known Salts' },
  { id: 'nh4cl', label: 'Ammonium Chloride (NH₄Cl) — Ex. 4', group: 'Known Salts' },
  { id: 'znso4', label: 'Zinc Sulfate (ZnSO₄)', group: 'Known Salts' },
  { id: 'mgso4', label: 'Magnesium Sulfate (MgSO₄) — Ex. 1', group: 'Known Salts' },
  { id: 'bacl2_salt', label: 'Barium Chloride (BaCl₂) — Ex. 5', group: 'Known Salts' },
  { id: 'znac2', label: 'Zinc Acetate (Zn(CH₃COO)₂) — Ex. 6', group: 'Known Salts' },
  { id: 'al2so43', label: 'Aluminium Sulfate (Al₂(SO₄)₃) — Ex. 7', group: 'Known Salts' },
  { id: 'na2co3', label: 'Sodium Carbonate (Na₂CO₃)', group: 'Known Salts' },
  { id: 'na2so3', label: 'Sodium Sulfite (Na₂SO₃)', group: 'Known Salts' },
  { id: 'na2s', label: 'Sodium Sulfide (Na₂S)', group: 'Known Salts' },
  { id: 'nano2', label: 'Sodium Nitrite (NaNO₂)', group: 'Known Salts' },
  { id: 'kbr', label: 'Potassium Bromide (KBr)', group: 'Known Salts' },
  { id: 'ki', label: 'Potassium Iodide (KI)', group: 'Known Salts' },
  { id: 'na2c2o4', label: 'Sodium Oxalate (Na₂C₂O₄)', group: 'Known Salts' },
  { id: 'na3po4', label: 'Trisodium Phosphate (Na₃PO₄)', group: 'Known Salts' },
  { id: 'fecl3_salt', label: 'Iron(III) Chloride (FeCl₃)', group: 'Known Salts' },
  { id: 'cocl2', label: 'Cobalt(II) Chloride (CoCl₂)', group: 'Known Salts' },
  { id: 'niso4', label: 'Nickel(II) Sulfate (NiSO₄)', group: 'Known Salts' },
  { id: 'mnso4', label: 'Manganese(II) Sulfate (MnSO₄)', group: 'Known Salts' },
  { id: 'srcl2', label: 'Strontium Chloride (SrCl₂)', group: 'Known Salts' },
  { id: 'as2o3', label: 'Arsenic(III) Oxide (As₂O₃)', group: 'Known Salts' },
  { id: 'c10', label: 'Unknown Salt C-10 (NH₄Cl)', group: 'Unknown Samples' },
  { id: 'c11', label: 'Unknown Salt C-11 (CuSO₄)', group: 'Unknown Samples' },
  { id: 'c12', label: 'Unknown Salt C-12 (CaCO₃)', group: 'Unknown Samples' },
  { id: 'c13', label: 'Unknown Salt C-13 (Pb(NO₃)₂)', group: 'Unknown Samples' },
  { id: 'c14', label: 'Unknown Acid C-14', group: 'Unknown Samples' },
  { id: 'c15', label: 'Unknown Base C-15', group: 'Unknown Samples' },
  { id: 'c16', label: 'Unknown Salt C-16 (Zn(CH₃COO)₂)', group: 'Unknown Samples' },
  { id: 'c17', label: 'Unknown Salt C-17 (BaCl₂)', group: 'Unknown Samples' },
  { id: 'c18', label: 'Unknown Salt C-18 (Al₂(SO₄)₃)', group: 'Unknown Samples' },
  { id: 'c19', label: 'Unknown Salt C-19 (MgSO₄)', group: 'Unknown Samples' },
  { id: 'dil_hcl', label: 'Dilute Hydrochloric Acid (Dil. HCl)', group: 'Reagents & Acids' },
  { id: 'dil_h2so4', label: 'Dilute Sulfuric Acid (Dil. H₂SO₄)', group: 'Reagents & Acids' },
  { id: 'dil_hno3', label: 'Dilute Nitric Acid (Dil. HNO₃)', group: 'Reagents & Acids' },
  { id: 'acetic_acid', label: 'Acetic Acid (CH₃COOH)', group: 'Reagents & Acids' },
  { id: 'conc_h2so4', label: 'Concentrated Sulfuric Acid (Conc. H₂SO₄)', group: 'Reagents & Acids' },
  { id: 'conc_hcl', label: 'Concentrated Hydrochloric Acid (Conc. HCl)', group: 'Reagents & Acids' },
  { id: 'conc_hno3', label: 'Concentrated Nitric Acid (Conc. HNO₃)', group: 'Reagents & Acids' },
  { id: 'dil_naoh', label: 'Dilute Sodium Hydroxide (Dil. NaOH)', group: 'Alkalis & Salt Reagents' },
  { id: 'conc_naoh', label: 'Sodium Hydroxide 40% (Conc. NaOH)', group: 'Alkalis & Salt Reagents' },
  { id: 'dil_nh4oh', label: 'Dilute Ammonium Hydroxide (Dil. NH₄OH)', group: 'Alkalis & Salt Reagents' },
  { id: 'nh4oh', label: 'Ammonium Hydroxide (NH₄OH)', group: 'Alkalis & Salt Reagents' },
  { id: 'bacl2', label: 'Barium Chloride (BaCl₂)', group: 'Alkalis & Salt Reagents' },
  { id: 'agno3', label: 'Silver Nitrate (AgNO₃)', group: 'Alkalis & Salt Reagents' },
  { id: 'fecl3', label: 'Neutral Iron(III) Chloride (FeCl₃)', group: 'Alkalis & Salt Reagents' },
  { id: 'feso4_fresh', label: 'Freshly Prepared FeSO₄ Soln', group: 'Alkalis & Salt Reagents' },
  { id: 'k4fec6', label: 'Potassium Ferrocyanide (K₄[Fe(CN)₆])', group: 'Alkalis & Salt Reagents' },
  { id: 'lead_acetate', label: 'Lead Acetate Solution', group: 'Alkalis & Salt Reagents' },
  { id: 'h2s_water', label: 'Hydrogen Sulfide Gas / Water (H₂S)', group: 'Alkalis & Salt Reagents' },
  { id: 'na2hpo4', label: 'Disodium Hydrogen Phosphate (Na₂HPO₄)', group: 'Alkalis & Salt Reagents' },
  { id: 'nh4_2c2o4', label: 'Ammonium Oxalate ((NH₄)₂C₂O₄)', group: 'Alkalis & Salt Reagents' },
  { id: 'nh4_2so4', label: 'Ammonium Sulfate ((NH₄)₂SO₄)', group: 'Alkalis & Salt Reagents' },
  { id: 'nh4cl_reagent', label: 'Ammonium Chloride Solid (NH₄Cl)', group: 'Alkalis & Salt Reagents' },
  { id: 'nh4_2co3', label: 'Ammonium Carbonate ((NH₄)₂CO₃)', group: 'Alkalis & Salt Reagents' },
  { id: 'cacl2', label: 'Calcium Chloride (CaCl₂)', group: 'Alkalis & Salt Reagents' },
  { id: 'k2cro4', label: 'Potassium Chromate (K₂CrO₄)', group: 'Alkalis & Salt Reagents' },
  { id: 'k2cr2o7', label: 'Potassium Dichromate (K₂Cr₂O₇)', group: 'Alkalis & Salt Reagents' },
  { id: 'ki_reagent', label: 'Potassium Iodide (KI)', group: 'Alkalis & Salt Reagents' },
  { id: 'kmno4', label: 'Potassium Permanganate (KMnO₄)', group: 'Alkalis & Salt Reagents' },
  { id: 'nesslers', label: "Nessler's Reagent (K₂HgI₄)", group: 'Alkalis & Salt Reagents' },
  { id: 'na_nitroprusside', label: 'Sodium Nitroprusside', group: 'Alkalis & Salt Reagents' },
  { id: 'nh4_molybdate', label: 'Ammonium Molybdate', group: 'Alkalis & Salt Reagents' },
  { id: 'dmg', label: 'Dimethylglyoxime (DMG)', group: 'Alkalis & Salt Reagents' },
  { id: 'kno2', label: 'Potassium Nitrite (KNO₂)', group: 'Alkalis & Salt Reagents' },
  { id: 'cl2_water', label: 'Chlorine Water (Cl₂)', group: 'Alkalis & Salt Reagents' },
  { id: 'cs2', label: 'Carbon Disulfide (CS₂)', group: 'Alkalis & Salt Reagents' },
  { id: 'br2_water', label: 'Bromine Water (Br₂)', group: 'Alkalis & Salt Reagents' },
  { id: 'pbo2', label: 'Lead Dioxide (PbO₂)', group: 'Alkalis & Salt Reagents' },
  { id: 'cu_turnings', label: 'Copper Turnings (Cu)', group: 'Alkalis & Salt Reagents' },
  { id: 'mno2', label: 'Manganese Dioxide (MnO₂)', group: 'Alkalis & Salt Reagents' },
  { id: 'diphenylamine', label: 'Diphenylamine Reagent', group: 'Alkalis & Salt Reagents' },
  { id: 'cdco3', label: 'Cadmium Carbonate (CdCO₃)', group: 'Alkalis & Salt Reagents' },
  { id: 'cobalt_nitrate', label: 'Cobalt Nitrate (Co(NO₃)₂)', group: 'Alkalis & Salt Reagents' },
  { id: 'iodine', label: 'Iodine / KI Solution (I₂)', group: 'Alkalis & Salt Reagents' },
  { id: 'lime_water', label: 'Lime Water (Ca(OH)₂)', group: 'Alkalis & Salt Reagents' },
  { id: 'ethanol', label: 'Ethanol (C₂H₅OH)', group: 'Alkalis & Salt Reagents' },
  { id: 'starch', label: 'Starch Solution / Paper', group: 'Alkalis & Salt Reagents' },
  { id: 'oxalic_acid', label: 'Oxalic Acid Crystals (H₂C₂O₄)', group: 'Alkalis & Salt Reagents' },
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
