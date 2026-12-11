import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  ChemMediumRequirement,
  ChemObservationRule,
  ChemOperationFunction,
  ChemThermalEffect,
  ContributorComputerLabProblem,
  ContributorModuleKind,
  ContributorModulesBundle,
  ContributorPhysicsExperiment,
  ContributorQuestionBankItem,
  ContributorSyllabusPack,
  PhysicsApparatusTarget,
} from './contributorModules.ts';
import { getSupabaseServerClient } from './supabaseServer.ts';

const DATA_ROOT = path.resolve(process.cwd(), '.examledger-data');
const MODULES_JSON_PATH = path.resolve(DATA_ROOT, 'contributor-modules.json');

export const ALLOWED_CONTRIBUTOR_MODULE_KINDS: readonly ContributorModuleKind[] = [
  'chemRules',
  'syllabusPacks',
  'physicsExps',
  'computerProblems',
  'questionBank',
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
    const subject = clampStr(raw.subject, 80);
    const classLevel = clampStr(raw.classLevel, 40, '11');
    const chapters = Array.isArray(raw.chapters)
      ? raw.chapters.map((c) => clampStr(c, 160)).filter(Boolean).slice(0, 120)
      : [];
    if (!title || !subject || chapters.length === 0) {
      throw new Error('Syllabus pack requires a title, subject, and at least one chapter.');
    }
    const pack: ContributorSyllabusPack = {
      id,
      title,
      boardOrExam: clampStr(raw.boardOrExam, 80, 'CBSE / ISC'),
      subject,
      classLevel,
      chapters,
      authorId: actor.id,
      authorUsername: actor.username,
      createdAt: now,
    };
    return pack as ContributorModulesBundle[K][number];
  }

  if (kind === 'physicsExps') {
    const title = clampStr(raw.title, 160);
    const apparatusRaw = clampStr(raw.apparatusId, 32, 'vernier') as PhysicsApparatusTarget;
    const apparatusId = PHYSICS_TARGETS.includes(apparatusRaw) ? apparatusRaw : 'vernier';
    const aim = clampStr(raw.aim, 300);
    if (!title || !aim) {
      throw new Error('Physics experiment requires a title and aim.');
    }
    const specVal = Number(raw.specimenValue);
    const zeVal = raw.zeroErrorMm !== undefined && raw.zeroErrorMm !== '' ? Number(raw.zeroErrorMm) : undefined;
    const exp: ContributorPhysicsExperiment = {
      id,
      title,
      apparatusId,
      aim,
      specimenParamLabel: clampStr(raw.specimenParamLabel, 80, 'Target Parameter'),
      specimenValue: Number.isFinite(specVal) ? specVal : 1,
      ...(zeVal !== undefined && Number.isFinite(zeVal) ? { zeroErrorMm: zeVal } : {}),
      formulaHint: clampStr(raw.formulaHint, 240),
      expectedObservationNote: clampStr(raw.expectedObservationNote, 500),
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
    const problem: ContributorComputerLabProblem = {
      id,
      title,
      className,
      language,
      architecture,
      questionText,
      questionNotes: clampStr(raw.questionNotes, 1200),
      starterCode: clampStr(raw.starterCode, 8000),
      sampleInputText: clampStr(raw.sampleInputText, 1000),
      expectedOutputSummary: clampStr(raw.expectedOutputSummary, 1000),
      authorId: actor.id,
      authorUsername: actor.username,
      createdAt: now,
    };
    return problem as ContributorModulesBundle[K][number];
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
    existing &&
    existing.authorId !== undefined &&
    existing.authorId !== actor.id &&
    !actor.isAdminOrSuper
  ) {
    throw new Error('Only the author or an Admin/Super user can modify this contributed item.');
  }

  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      await sb.from('contributor_modules').upsert(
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
    } catch {
      // keep local json updated below
    }
  }

  const local = readLocalBundle();
  const arr = local[kind] as { id: string }[];
  const idx = arr.findIndex((item) => item.id === sanitized.id);
  if (idx >= 0) {
    arr[idx] = sanitized;
  } else {
    arr.unshift(sanitized);
  }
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

  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      await sb.from('contributor_modules').delete().eq('id', cleanId).eq('kind', kind);
    } catch {
      // continue to local json
    }
  }

  const local = readLocalBundle();
  (local as unknown as Record<string, { id: string }[]>)[kind] = (
    local[kind] as unknown as { id: string }[]
  ).filter((item) => item.id !== cleanId);
  writeLocalBundle(local);
  return listAllContributorModules();
}
