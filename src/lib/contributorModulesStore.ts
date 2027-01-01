import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  ChemMediumRequirement,
  ChemObservationRule,
  ChemOperationFunction,
  ChemThermalEffect,
  ComputerTestCase,
  ContributorChemPractical,
  ContributorComputerLabProblem,
  ContributorModuleKind,
  ContributorModulesBundle,
  ContributorPhysicsExperiment,
  ContributorPracticePrompt,
  ContributorQuestionBankItem,
  ContributorSyllabusPack,
  PhysicsApparatusTarget,
  PhysicsExpectedReading,
} from './contributorModules.ts';
import { ensureDatabaseSchema, getPostgresPool } from '../db/index.ts';
import { getSupabaseServerClient } from './supabaseServer.ts';

async function getReadyPgPool() {
  const pool = getPostgresPool();
  if (!pool) return null;
  const ok = await ensureDatabaseSchema();
  return ok ? pool : null;
}

const DATA_ROOT = path.resolve(process.cwd(), '.examledger-data');
const MODULES_JSON_PATH = path.resolve(DATA_ROOT, 'contributor-modules.json');

export const ALLOWED_CONTRIBUTOR_MODULE_KINDS: readonly ContributorModuleKind[] = [
  'chemRules',
  'syllabusPacks',
  'physicsExps',
  'computerProblems',
  'questionBank',
  'chemPracticals',
  'practicePrompts',
] as const;

export function isContributorModuleKind(value: string): value is ContributorModuleKind {
  return (ALLOWED_CONTRIBUTOR_MODULE_KINDS as readonly string[]).includes(value);
}

function emptyBundle(): ContributorModulesBundle {
  return {
    chemRules: [],
    syllabusPacks: [],
    physicsExps: [],
    computerProblems: [],
    questionBank: [],
    chemPracticals: [],
    practicePrompts: [],
  };
}

function ensureLocalDir() {
  if (!fs.existsSync(DATA_ROOT)) {
    fs.mkdirSync(DATA_ROOT, { recursive: true });
  }
}

function readLocalBundle(): ContributorModulesBundle {
  ensureLocalDir();
  if (!fs.existsSync(MODULES_JSON_PATH)) {
    return emptyBundle();
  }
  try {
    const raw = fs.readFileSync(MODULES_JSON_PATH, 'utf-8');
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
    return emptyBundle();
  }
}

function writeLocalBundle(bundle: ContributorModulesBundle) {
  ensureLocalDir();
  fs.writeFileSync(MODULES_JSON_PATH, JSON.stringify(bundle, null, 2), 'utf-8');
}

function clampStr(v: unknown, maxLen: number, fallback = ''): string {
  const s = typeof v === 'string' ? v.trim() : String(v ?? '').trim();
  return (s || fallback).slice(0, maxLen);
}

const CHEM_OPS: readonly ChemOperationFunction[] = [
  'mix',
  'heat',
  'mix_and_heat',
  'dilute',
  'indicator_test',
  'titrate',
];
const CHEM_MEDIUMS: readonly ChemMediumRequirement[] = ['any', 'aqueous', 'dry'];
const CHEM_THERMAL: readonly ChemThermalEffect[] = [
  'none',
  'exothermic',
  'endothermic',
  'sublimation',
  'boil_fumes',
];
const PHYSICS_TARGETS: readonly PhysicsApparatusTarget[] = [
  'pendulum',
  'vernier',
  'screw_gauge',
  'spherometer',
  'hookes_law',
  'stokes_law',
  'resonance_tube',
];

export function sanitizeContributorModuleItem<K extends ContributorModuleKind>(
  kind: K,
  raw: Record<string, unknown>,
  actor: { id: number; username: string }
): ContributorModulesBundle[K][number] {
  const id = clampStr(raw.id, 120) || `${kind}-${crypto.randomUUID()}`;
  const now = clampStr(raw.createdAt, 64) || new Date().toISOString();

  if (kind === 'chemRules') {
    const opRaw = clampStr(raw.operationFunction, 32, 'mix') as ChemOperationFunction;
    const medRaw = clampStr(raw.mediumRequirement, 24, 'any') as ChemMediumRequirement;
    const out = (raw.outputEffect && typeof raw.outputEffect === 'object'
      ? raw.outputEffect
      : {}) as Record<string, unknown>;
    const thermRaw = clampStr(out.thermalEffect, 24, 'none') as ChemThermalEffect;
    const title = clampStr(raw.title, 140);
    const inputA = clampStr(raw.inputA, 64);
    const inputB = clampStr(raw.inputB, 64, 'none');
    if (!title || !inputA) {
      throw new Error('Chemistry observation rule requires a title and Input A.');
    }
    const rule: ChemObservationRule = {
      id,
      title,
      inputA,
      inputB,
      operationFunction: CHEM_OPS.includes(opRaw) ? opRaw : 'mix',
      mediumRequirement: CHEM_MEDIUMS.includes(medRaw) ? medRaw : 'any',
      outputEffect: {
        liquidColor: clampStr(out.liquidColor, 64, 'rgba(186, 230, 253, 0.45)'),
        precipitate: clampStr(out.precipitate, 140),
        precipitateColor: clampStr(out.precipitateColor, 64, '#ffffff'),
        gas: clampStr(out.gas, 140),
        thermalEffect: CHEM_THERMAL.includes(thermRaw) ? thermRaw : 'none',
        chemicalEquation: clampStr(out.chemicalEquation, 280),
        observationLog: clampStr(out.observationLog, 500, title),
        ...(typeof out.heatNeeded === 'boolean' ? { heatNeeded: out.heatNeeded } : {}),
        ...(typeof out.waterNeeded === 'boolean' ? { waterNeeded: out.waterNeeded } : {}),
        ...(out.outputName ? { outputName: clampStr(out.outputName, 140) } : {}),
        ...(out.outputColor ? { outputColor: clampStr(out.outputColor, 64) } : {}),
        ...(typeof out.isPptFormed === 'boolean' ? { isPptFormed: out.isPptFormed } : {}),
        ...(typeof out.isGasEvolved === 'boolean' ? { isGasEvolved: out.isGasEvolved } : {}),
        ...(out.colorOfResidue ? { colorOfResidue: clampStr(out.colorOfResidue, 64) } : {}),
        ...(out.colorOfLiquid ? { colorOfLiquid: clampStr(out.colorOfLiquid, 64) } : {}),
        ...(out.colorOfGasEvolved ? { colorOfGasEvolved: clampStr(out.colorOfGasEvolved, 64) } : {}),
        ...(typeof out.isBubbleShow === 'boolean' ? { isBubbleShow: out.isBubbleShow } : {}),
      },
      priority: Math.max(0, Math.min(100, Number(raw.priority ?? 10) || 10)),
      authorId: actor.id,
      authorUsername: actor.username,
      createdAt: now,
    };
    return rule as ContributorModulesBundle[K][number];
  }

  if (kind === 'syllabusPacks') {
    const title = clampStr(raw.title, 160);
    const entryKind: 'chapters' | 'subject-list' | 'chapter-concepts' =
      raw.entryKind === 'subject-list'
        ? 'subject-list'
        : raw.entryKind === 'chapter-concepts'
          ? 'chapter-concepts'
          : 'chapters';
    const boardOrExam = clampStr(raw.boardOrExam, 80, 'CBSE(SUBJECTIVE)');
    const classLevel = clampStr(raw.classLevel, 40, '11');
    const packMode: 'replace' | 'append' = raw.mode === 'append' ? 'append' : 'replace';
    const baseCatalogKey = clampStr(raw.baseCatalogKey, 120);

    if (entryKind === 'chapter-concepts') {
      const subject = clampStr(raw.subject, 80, 'Physics');
      const conceptEntries = Array.isArray(raw.conceptEntries)
        ? raw.conceptEntries
            .map((entry) => {
              if (!entry || typeof entry !== 'object') return null;
              const obj = entry as Record<string, unknown>;
              const chapter = clampStr(obj.chapter, 160);
              const concepts = Array.isArray(obj.concepts)
                ? obj.concepts.map((c) => clampStr(c, 160)).filter(Boolean).slice(0, 80)
                : [];
              if (!chapter || concepts.length === 0) return null;
              return { chapter, concepts };
            })
            .filter((x): x is { chapter: string; concepts: string[] } => x !== null)
            .slice(0, 60)
        : [];
      if (!title || conceptEntries.length === 0) {
        throw new Error('Chapter concepts pack requires a title and at least one chapter with concepts.');
      }
      const pack: ContributorSyllabusPack = {
        id,
        title,
        boardOrExam,
        subject,
        classLevel,
        chapters: conceptEntries.map((ce) => ce.chapter),
        entryKind: 'chapter-concepts',
        conceptEntries,
        mode: packMode,
        ...(baseCatalogKey ? { baseCatalogKey } : {}),
        authorId: actor.id,
        authorUsername: actor.username,
        createdAt: now,
      };
      return pack as ContributorModulesBundle[K][number];
    }

    if (entryKind === 'subject-list') {
      const subjectsList = Array.isArray(raw.subjectsList)
        ? raw.subjectsList.map((s) => clampStr(s, 80)).filter(Boolean).slice(0, 60)
        : [];
      if (!title || subjectsList.length === 0) {
        throw new Error('Subject list pack requires a title and at least one subject.');
      }
      const pack: ContributorSyllabusPack = {
        id,
        title,
        boardOrExam,
        subject: clampStr(raw.subject, 80, subjectsList[0] || 'All Subjects'),
        classLevel,
        chapters: [],
        entryKind: 'subject-list',
        subjectsList,
        mode: packMode,
        ...(baseCatalogKey ? { baseCatalogKey } : {}),
        authorId: actor.id,
        authorUsername: actor.username,
        createdAt: now,
      };
      return pack as ContributorModulesBundle[K][number];
    }

    const subject = clampStr(raw.subject, 80);
    const chapters = Array.isArray(raw.chapters)
      ? raw.chapters.map((c) => clampStr(c, 160)).filter(Boolean).slice(0, 120)
      : [];
    if (!title || !subject || chapters.length === 0) {
      throw new Error('Syllabus pack requires a title, subject, and at least one chapter.');
    }
    const pack: ContributorSyllabusPack = {
      id,
      title,
      boardOrExam,
      subject,
      classLevel,
      chapters,
      entryKind: 'chapters',
      mode: packMode,
      ...(baseCatalogKey ? { baseCatalogKey } : {}),
      authorId: actor.id,
      authorUsername: actor.username,
      createdAt: now,
    };
    return pack as ContributorModulesBundle[K][number];
  }

  const sanitizeReadings = (val: unknown): PhysicsExpectedReading[] => {
    if (!Array.isArray(val)) return [];
    const out: PhysicsExpectedReading[] = [];
    for (const row of val.slice(0, 12)) {
      if (!row || typeof row !== 'object') continue;
      const obj = row as Record<string, unknown>;
      const label = clampStr(obj.label, 80);
      const num = Number(obj.value);
      if (!label || !Number.isFinite(num)) continue;
      out.push({ label, value: num, unit: clampStr(obj.unit, 24) });
    }
    return out;
  };

  if (kind === 'physicsExps') {
    const title = clampStr(raw.title, 160);
    const apparatusRaw = clampStr(raw.apparatusId, 32, 'vernier') as PhysicsApparatusTarget;
    const apparatusId = PHYSICS_TARGETS.includes(apparatusRaw) ? apparatusRaw : 'vernier';
    const aim = clampStr(raw.aim, 400);
    if (!title || !aim) {
      throw new Error('Physics experiment requires a title and aim.');
    }
    const specVal = Number(raw.specimenValue);
    const zeVal = raw.zeroErrorMm !== undefined && raw.zeroErrorMm !== '' ? Number(raw.zeroErrorMm) : undefined;
    const marksRaw = raw.marks !== undefined ? Number(raw.marks) : undefined;
    const steps = Array.isArray(raw.steps)
      ? raw.steps.map((s) => clampStr(s, 300)).filter(Boolean).slice(0, 20)
      : [];
    const expectedReadings = sanitizeReadings(raw.expectedReadings);
    const exp: ContributorPhysicsExperiment = {
      id,
      title,
      apparatusId,
      aim,
      ...(marksRaw !== undefined && Number.isFinite(marksRaw) && marksRaw > 0
        ? { marks: Math.min(100, Math.max(1, Math.round(marksRaw))) }
        : {}),
      ...(steps.length > 0 ? { steps } : {}),
      specimenParamLabel: clampStr(raw.specimenParamLabel, 80, 'Target Parameter'),
      specimenValue: Number.isFinite(specVal) ? specVal : 1,
      ...(zeVal !== undefined && Number.isFinite(zeVal) ? { zeroErrorMm: zeVal } : {}),
      formulaHint: clampStr(raw.formulaHint, 240),
      expectedObservationNote: clampStr(raw.expectedObservationNote, 500),
      ...(expectedReadings.length > 0 ? { expectedReadings } : {}),
      authorId: actor.id,
      authorUsername: actor.username,
      createdAt: now,
    };
    return exp as ContributorModulesBundle[K][number];
  }

  if (kind === 'computerProblems') {
    const title = clampStr(raw.title, 160);
    const className = clampStr(raw.className, 64, 'MainProgram');
    const langRaw = clampStr(raw.language, 16, 'java');
    const language: ContributorComputerLabProblem['language'] =
      langRaw === 'python' || langRaw === 'qbasic' ? langRaw : 'java';
    const archRaw = clampStr(raw.architecture, 24, 'single');
    const architecture: ContributorComputerLabProblem['architecture'] =
      archRaw === 'multi_separate' || archRaw === 'inheritance' || archRaw === 'method_helper'
        ? archRaw
        : 'single';
    const questionText = clampStr(raw.questionText, 2400);
    if (!title || !questionText) {
      throw new Error('Computer Lab problem requires a title and problem statement.');
    }
    const marksRaw = raw.marks !== undefined ? Number(raw.marks) : undefined;
    const testCases: ComputerTestCase[] = Array.isArray(raw.testCases)
      ? raw.testCases
          .slice(0, 10)
          .map((tc, idx) => {
            const obj = (tc && typeof tc === 'object' ? tc : {}) as Record<string, unknown>;
            return {
              label: clampStr(obj.label, 60, `Case ${idx + 1}`),
              input: clampStr(obj.input, 500),
              expectedOutput: clampStr(obj.expectedOutput, 500),
            };
          })
          .filter((tc) => tc.input !== '' || tc.expectedOutput !== '')
      : [];
    const problem: ContributorComputerLabProblem = {
      id,
      title,
      className,
      language,
      architecture,
      ...(marksRaw !== undefined && Number.isFinite(marksRaw) && marksRaw > 0
        ? { marks: Math.min(100, Math.max(1, Math.round(marksRaw))) }
        : {}),
      questionText,
      questionNotes: clampStr(raw.questionNotes, 1200),
      starterCode: clampStr(raw.starterCode, 8000),
      sampleInputText: clampStr(raw.sampleInputText, 1000),
      expectedOutputSummary: clampStr(raw.expectedOutputSummary, 1000),
      ...(testCases.length > 0 ? { testCases } : {}),
      authorId: actor.id,
      authorUsername: actor.username,
      createdAt: now,
    };
    return problem as ContributorModulesBundle[K][number];
  }

  if (kind === 'chemPracticals') {
    const title = clampStr(raw.title, 160);
    const aim = clampStr(raw.aim, 500);
    if (!title || !aim) {
      throw new Error('Chemistry practical requires a title and aim.');
    }
    const kRaw = clampStr(raw.kind, 24, 'titration');
    const pracKind: ContributorChemPractical['kind'] =
      kRaw === 'salt_analysis' || kRaw === 'general' ? kRaw : 'titration';
    const marks = Math.max(1, Math.min(100, Math.round(Number(raw.marks ?? 10) || 10)));
    const steps = Array.isArray(raw.steps)
      ? raw.steps.map((s) => clampStr(s, 300)).filter(Boolean).slice(0, 20)
      : [];
    const titreRaw = raw.concordantTitreMl !== undefined && raw.concordantTitreMl !== ''
      ? Number(raw.concordantTitreMl)
      : undefined;
    const expectedReadings = sanitizeReadings(raw.expectedReadings);
    const chemPrac: ContributorChemPractical = {
      id,
      title,
      kind: pracKind,
      marks,
      aim,
      steps,
      ...(titreRaw !== undefined && Number.isFinite(titreRaw) ? { concordantTitreMl: titreRaw } : {}),
      ...(clampStr(raw.expectedSaltId, 64) ? { expectedSaltId: clampStr(raw.expectedSaltId, 64) } : {}),
      ...(clampStr(raw.expectedRadicals, 160) ? { expectedRadicals: clampStr(raw.expectedRadicals, 160) } : {}),
      expectedReadings,
      authorId: actor.id,
      authorUsername: actor.username,
      createdAt: now,
    };
    return chemPrac as ContributorModulesBundle[K][number];
  }

  if (kind === 'practicePrompts') {
    const questionText = clampStr(raw.questionText, 1600);
    const correctAnswer = clampStr(raw.correctAnswer, 400);
    if (!questionText || !correctAnswer) {
      throw new Error('Practice prompt requires a question and correct answer.');
    }
    const labRaw = clampStr(raw.lab, 20, 'physics');
    const lab: ContributorPracticePrompt['lab'] =
      labRaw === 'chemistry' || labRaw === 'computer' ? labRaw : 'physics';
    const ptRaw = clampStr(raw.promptType, 20, 'numeric');
    const promptType: ContributorPracticePrompt['promptType'] =
      ptRaw === 'mcq' || ptRaw === 'text' ? ptRaw : 'numeric';
    const appRaw = clampStr(raw.apparatusId, 32) as PhysicsApparatusTarget;
    const apparatusId = PHYSICS_TARGETS.includes(appRaw) ? appRaw : undefined;
    const specVal = raw.specimenValue !== undefined && raw.specimenValue !== '' ? Number(raw.specimenValue) : undefined;
    const zeVal = raw.zeroErrorMm !== undefined && raw.zeroErrorMm !== '' ? Number(raw.zeroErrorMm) : undefined;
    const tolVal = raw.tolerancePct !== undefined && raw.tolerancePct !== '' ? Number(raw.tolerancePct) : undefined;
    const options = Array.isArray(raw.options)
      ? raw.options.map((o) => clampStr(o, 200)).filter(Boolean).slice(0, 6)
      : [];
    const prompt: ContributorPracticePrompt = {
      id,
      lab,
      promptType,
      topic: clampStr(raw.topic, 100, 'Lab Reading Drill'),
      marks: Math.max(1, Math.min(20, Math.round(Number(raw.marks ?? 2) || 2))),
      questionText,
      ...(apparatusId ? { apparatusId } : {}),
      ...(specVal !== undefined && Number.isFinite(specVal) ? { specimenValue: specVal } : {}),
      ...(zeVal !== undefined && Number.isFinite(zeVal) ? { zeroErrorMm: zeVal } : {}),
      ...(options.length > 0 ? { options } : {}),
      correctAnswer,
      ...(tolVal !== undefined && Number.isFinite(tolVal) ? { tolerancePct: Math.max(0, Math.min(25, tolVal)) } : {}),
      explanation: clampStr(raw.explanation, 800),
      authorId: actor.id,
      authorUsername: actor.username,
      createdAt: now,
    };
    return prompt as ContributorModulesBundle[K][number];
  }

  // questionBank (strictly one question at a time)
  const catRaw = clampStr(raw.labCategory, 32, 'Physics Lab');
  const labCategory: ContributorQuestionBankItem['labCategory'] =
    catRaw === 'Chemistry Lab' || catRaw === 'Computer Lab' || catRaw === 'Practical Viva'
      ? catRaw
      : 'Physics Lab';
  const diffRaw = clampStr(raw.difficulty, 16, 'Medium');
  const difficulty: ContributorQuestionBankItem['difficulty'] =
    diffRaw === 'Easy' || diffRaw === 'Hard' ? diffRaw : 'Medium';
  const questionText = clampStr(raw.questionText, 2400);
  if (!questionText) {
    throw new Error('Question text is required.');
  }
  const marksNum = Math.max(1, Math.min(100, Math.round(Number(raw.marks ?? 5) || 5)));
  const qItem: ContributorQuestionBankItem = {
    id,
    labCategory,
    difficulty,
    marks: marksNum,
    topicTag: clampStr(raw.topicTag, 80, 'Lab Practice'),
    questionText,
    markingKeyOrAnswer: clampStr(raw.markingKeyOrAnswer, 2000),
    authorId: actor.id,
    authorUsername: actor.username,
    createdAt: now,
  };
  return qItem as ContributorModulesBundle[K][number];
}

export async function listAllContributorModules(): Promise<ContributorModulesBundle> {
  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('contributor_modules')
        .select('id, kind, payload, author_id, author_username, updated_at')
        .order('updated_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        const bundle = emptyBundle();
        for (const row of data) {
          const kind = String(row.kind || '');
          if (!isContributorModuleKind(kind)) continue;
          const payload =
            row.payload && typeof row.payload === 'object'
              ? { ...(row.payload as Record<string, unknown>) }
              : null;
          if (!payload) continue;
          payload.id = String(row.id || payload.id || '');
          if (row.author_id !== undefined && row.author_id !== null) {
            payload.authorId = Number(row.author_id);
          }
          if (row.author_username) {
            payload.authorUsername = String(row.author_username);
          }
          (bundle[kind] as unknown as Record<string, unknown>[]).push(payload);
        }
        writeLocalBundle(bundle);
        return bundle;
      }
    } catch {
      // fall through to Postgres pool / local json
    }
  }

  const pool = await getReadyPgPool();
  if (pool) {
    try {
      const { rows } = await pool.query(
        `SELECT id, kind, payload, author_id, author_username, updated_at
         FROM contributor_modules
         ORDER BY updated_at DESC`
      );
      const bundle = emptyBundle();
      for (const row of rows) {
        const kind = String(row.kind || '');
        if (!isContributorModuleKind(kind)) continue;
        const payload =
          row.payload && typeof row.payload === 'object'
            ? { ...(row.payload as Record<string, unknown>) }
            : null;
        if (!payload) continue;
        payload.id = String(row.id || payload.id || '');
        if (row.author_id !== undefined && row.author_id !== null) {
          payload.authorId = Number(row.author_id);
        }
        if (row.author_username) {
          payload.authorUsername = String(row.author_username);
        }
        (bundle[kind] as unknown as Record<string, unknown>[]).push(payload);
      }
      writeLocalBundle(bundle);
      return bundle;
    } catch {
      // fall through to local json
    }
  }

  return readLocalBundle();
}

export async function upsertContributorModuleEntry<K extends ContributorModuleKind>(
  kind: K,
  rawPayload: Record<string, unknown>,
  actor: { id: number; username: string; isAdminOrSuper: boolean }
): Promise<ContributorModulesBundle> {
  const sanitized = sanitizeContributorModuleItem(kind, rawPayload, {
    id: actor.id,
    username: actor.username,
  });

  const current = await listAllContributorModules();
  const existing = (current[kind] as { id: string; authorId?: number }[]).find(
    (item) => item.id === sanitized.id
  );
  if (
    kind !== 'syllabusPacks' &&
    existing &&
    existing.authorId !== undefined &&
    existing.authorId !== actor.id &&
    !actor.isAdminOrSuper
  ) {
    throw new Error('Only the author or an Admin/Super user can modify this contributed item.');
  }

  let savedRemote = false;
  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      const { error } = await sb.from('contributor_modules').upsert(
        {
          id: sanitized.id,
          kind,
          payload: sanitized,
          author_id: actor.id,
          author_username: actor.username,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      if (!error) savedRemote = true;
    } catch {
      // fall through to Postgres pool
    }
  }

  if (!savedRemote) {
    const pool = await getReadyPgPool();
    if (pool) {
      try {
        await pool.query(
          `INSERT INTO contributor_modules (id, kind, payload, author_id, author_username, updated_at)
           VALUES ($1, $2, $3::jsonb, $4, $5, NOW())
           ON CONFLICT (id) DO UPDATE SET
             kind = EXCLUDED.kind,
             payload = EXCLUDED.payload,
             author_id = EXCLUDED.author_id,
             author_username = EXCLUDED.author_username,
             updated_at = NOW()`,
          [sanitized.id, kind, JSON.stringify(sanitized), actor.id, actor.username]
        );
      } catch {
        // keep local json updated below
      }
    }
  }

  const local = readLocalBundle();
  const arr = local[kind] as { id: string }[];
  const idx = arr.findIndex((item) => item.id === sanitized.id);
  if (idx >= 0) {
    arr.splice(idx, 1);
  }
  arr.unshift(sanitized);
  writeLocalBundle(local);
  return listAllContributorModules();
}

export async function deleteContributorModuleEntry(
  kind: ContributorModuleKind,
  id: string,
  actor: { id: number; isAdminOrSuper: boolean }
): Promise<ContributorModulesBundle> {
  const cleanId = clampStr(id, 120);
  if (!cleanId) throw new Error('Invalid module item ID.');

  const current = await listAllContributorModules();
  const existing = (current[kind] as { id: string; authorId?: number }[]).find(
    (item) => item.id === cleanId
  );
  if (!existing) {
    throw new Error('Contributed item not found.');
  }
  if (
    existing.authorId !== undefined &&
    existing.authorId !== actor.id &&
    !actor.isAdminOrSuper
  ) {
    throw new Error('Only the author or an Admin/Super user can delete this contributed item.');
  }

  let deletedRemote = false;
  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      const { error } = await sb.from('contributor_modules').delete().eq('id', cleanId).eq('kind', kind);
      if (!error) deletedRemote = true;
    } catch {
      // fall through
    }
  }

  if (!deletedRemote) {
    const pool = await getReadyPgPool();
    if (pool) {
      try {
        await pool.query(`DELETE FROM contributor_modules WHERE id = $1 AND kind = $2`, [cleanId, kind]);
      } catch {
        // continue to local json
      }
    }
  }

  const local = readLocalBundle();
  (local as unknown as Record<string, { id: string }[]>)[kind] = (
    local[kind] as unknown as { id: string }[]
  ).filter((item) => item.id !== cleanId);
  writeLocalBundle(local);
  return listAllContributorModules();
}

export async function propagateContributorUsernameChange(
  userId: number,
  newUsername: string
): Promise<void> {
  const cleanUsername = clampStr(newUsername, 32).toLowerCase();
  if (!cleanUsername || !Number.isFinite(userId)) return;

  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      const { data: rows } = await sb
        .from('contributor_modules')
        .select('id, payload')
        .eq('author_id', userId);
      if (Array.isArray(rows) && rows.length > 0) {
        for (const r of rows) {
          const nextPayload =
            r.payload && typeof r.payload === 'object'
              ? { ...(r.payload as Record<string, unknown>), authorUsername: cleanUsername }
              : { authorUsername: cleanUsername };
          await sb
            .from('contributor_modules')
            .update({
              author_username: cleanUsername,
              payload: nextPayload,
              updated_at: new Date().toISOString(),
            })
            .eq('id', String(r.id));
        }
      }
    } catch {
      // fall through
    }
  }

  const pool = await getReadyPgPool();
  if (pool) {
    try {
      await pool.query(
        `UPDATE contributor_modules
         SET author_username = $1,
             payload = jsonb_set(COALESCE(payload, '{}'::jsonb), '{authorUsername}', to_jsonb($1::text), true),
             updated_at = NOW()
         WHERE author_id = $2`,
        [cleanUsername, userId]
      );
    } catch {
      // keep local synced
    }
  }

  const local = readLocalBundle();
  let changed = false;
  for (const k of ALLOWED_CONTRIBUTOR_MODULE_KINDS) {
    const arr = local[k] as unknown as Array<{ authorId?: number; authorUsername?: string }>;
    for (const item of arr) {
      if (item.authorId === userId && item.authorUsername !== cleanUsername) {
        item.authorUsername = cleanUsername;
        changed = true;
      }
    }
  }
  if (changed) {
    writeLocalBundle(local);
  }
}

