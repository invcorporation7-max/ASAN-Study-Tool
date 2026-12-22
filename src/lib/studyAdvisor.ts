import { ddMmYyyyToIso, readCachedExamLedgerRecords, type SyncedExamLedgerItem } from './examLedgerSync';
import { loadLocalUserProfile, type LocalUserStudyProfile } from './localWorkspaceStore';
import type {
  ExamCountdownItem,
  ExamScheduleItem,
  NavSection,
  StudyLogItem,
  StudyNotebook,
  StudyNotePage,
  StudyTask,
} from '../types';

export interface StudyPulseSnapshotLite {
  answers?: {
    syllabusCompletion?: number;
    activeRecallPct?: number;
    revisionPct?: number;
    focusBlockMins?: number;
    distractionMins?: number;
  };
  tests?: Array<{
    id: string;
    subject: string;
    chapter: string;
    date: string;
    obtained: number;
    max: number;
    errorType: string;
  }>;
  exams?: Array<{
    id: string;
    name: string;
    date: string;
    readiness: number;
    weight: number;
  }>;
  history?: Array<{
    date: string;
    efficiency?: number;
    effectiveness?: number;
    tmq?: number;
    pq?: number;
    erq?: number;
    piq?: number;
  }>;
}

export interface ChapterRecommendation {
  id: string;
  subject: string;
  chapter: string;
  urgency: 'critical' | 'high' | 'steady';
  score: number;
  reason: string;
  suggestedAction: string;
  recommendedMinutes: number;
  targetSection: NavSection;
  sourceSignals: string[];
}

export interface SubjectHealthSummary {
  subject: string;
  testAvgPct: number | null;
  gradedCount: number;
  upcomingDays: number | null;
  pendingTasks: number;
  noteCount: number;
  loggedMinutes: number;
  status: 'needs-attention' | 'upcoming-focus' | 'on-track' | 'untouched';
  topChapterToTouch: string;
}

export interface StudyAdvisorReport {
  aim: string;
  subjects: string[];
  focusHeadline: string;
  pulseBadge: {
    piq: number | null;
    tmq: number | null;
    pq: number | null;
    erq: number | null;
    syllabusPct: number | null;
    revisionPct: number | null;
  };
  metrics: {
    testsDoneCount: number;
    testsUpcomingCount: number;
    avgScorePct: number | null;
    pendingTasksCount: number;
  };
  subjectSummaries: SubjectHealthSummary[];
  recommendations: ChapterRecommendation[];
}

const DEFAULT_CHAPTERS_BY_SUBJECT: Record<string, Record<string, string[]>> = {
  physics: {
    'JEE Main & Advanced': ['Rotational Motion', 'Electrostatics & Gauss Law', 'Current Electricity & RC Circuits', 'Ray & Wave Optics', 'Modern Physics & Photoelectric Effect', 'Thermodynamics & KTG'],
    'NEET UG': ['Electrostatics & Capacitance', 'Current Electricity', 'Laws of Motion & Friction', 'Optics & Optical Instruments', 'Semiconductors & Logic Gates', 'Thermodynamics'],
    default: ['Rotational Mechanics', 'Current Electricity', 'Optics & Wave Phenomena', 'Modern Physics', 'SHM & Waves'],
  },
  chemistry: {
    'JEE Main & Advanced': ['Chemical Bonding & MOT', 'Electrochemistry & Conductance', 'Chemical Kinetics', 'Aldehydes, Ketones & Carboxylic Acids', 'Coordination Compounds', 'Chemical Thermodynamics'],
    'NEET UG': ['Chemical Bonding', 'General Organic Chemistry (GOC)', 'Coordination Compounds', 'Electrochemistry', 'd- and f-Block Elements', 'Biomolecules'],
    default: ['Solutions & Colligative Properties', 'Electrochemistry', 'Chemical Kinetics', 'Aldehydes & Ketones', 'Coordination Compounds'],
  },
  mathematics: {
    'JEE Main & Advanced': ['Definite Integration & Area', 'Vectors & 3D Geometry', 'Matrices & Determinants', 'Differential Equations', 'Conic Sections (Parabola/Ellipse)', 'Probability & Bayes Theorem'],
    default: ['Continuity & Differentiability', 'Integrals & Applications', 'Matrices & Determinants', 'Vectors & 3D Geometry', 'Probability'],
  },
  biology: {
    'NEET UG': ['Molecular Basis of Inheritance', 'Principles of Inheritance & Variation', 'Human Physiology (Neural & Chemical)', 'Cell Cycle & Cell Division', 'Biotechnology: Principles & Processes', 'Photosynthesis & Respiration'],
    default: ['Genetics & Inheritance', 'Cell Division & Mitosis', 'Plant Physiology (Osmosis & Transpiration)', 'Biotechnology', 'Human Reproduction'],
  },
  'computer science': {
    default: ['Recursion & Backtracking', 'Data Structures (Stacks, Queues & Trees)', 'Object-Oriented Programming & Inheritance', 'Boolean Algebra & Logic Gates', 'File Handling & Exceptions', 'Time & Space Complexity'],
  },
  'data structures': {
    default: ['Trees & BST Traversals', 'Graphs (BFS/DFS & Shortest Path)', 'Dynamic Programming', 'Stacks, Queues & Linked Lists', 'Sorting & Binary Search'],
  },
  algorithms: {
    default: ['Greedy & Divide-and-Conquer', 'Dynamic Programming Transitions', 'Graph Shortest Paths', 'Recursion Trees & Master Theorem'],
  },
  english: {
    default: ['Reading Comprehension & Inference', 'Essay & Argumentative Writing', 'Literature Extract Analysis', 'Grammar & Transformation Drills'],
  },
};

function readStudyPulseSnapshot(userKey: string): StudyPulseSnapshotLite | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.localStorage.getItem(`asan_study_pulse_v1_${userKey || 'guest'}`) ||
      window.localStorage.getItem('studypulse_v4_full_state');
    if (!raw) return null;
    return JSON.parse(raw) as StudyPulseSnapshotLite;
  } catch {
    return null;
  }
}

function normalizeSubjectName(input: string, configuredSubjects: string[]): string {
  const clean = String(input || '').trim();
  if (!clean) return configuredSubjects[0] || 'General Study';
  const lower = clean.toLowerCase();

  for (const sub of configuredSubjects) {
    const sl = sub.toLowerCase();
    if (lower === sl || lower.includes(sl) || sl.includes(lower)) return sub;
  }

  if (lower.includes('phys') || lower.includes('mech') || lower.includes('optic')) {
    return configuredSubjects.find((s) => s.toLowerCase().includes('phys')) || 'Physics';
  }
  if (lower.includes('chem') || lower.includes('organic') || lower.includes('titration')) {
    return configuredSubjects.find((s) => s.toLowerCase().includes('chem')) || 'Chemistry';
  }
  if (lower.includes('math') || lower.includes('calc') || lower.includes('alge')) {
    return configuredSubjects.find((s) => s.toLowerCase().includes('math')) || 'Mathematics';
  }
  if (lower.includes('bio') || lower.includes('genet') || lower.includes('botany')) {
    return configuredSubjects.find((s) => s.toLowerCase().includes('bio')) || 'Biology';
  }
  if (lower.includes('comp') || lower.includes('java') || lower.includes('python') || lower.includes('cs') || lower.includes('code')) {
    return configuredSubjects.find((s) => s.toLowerCase().includes('comp') || s.toLowerCase().includes('data')) || 'Computer Science';
  }
  return clean;
}

function parseSyllabusChapters(rawSyllabus: string, fallbackChapter: string): string[] {
  const clean = String(rawSyllabus || '').trim();
  if (!clean) return fallbackChapter ? [fallbackChapter] : [];
  const parts = clean
    .split(/[,;/|\n]+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2);
  return parts.length > 0 ? parts.slice(0, 4) : [clean];
}

function daysUntilDateString(dateStr?: string): number | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  const iso = /^\d{2}-\d{2}-\d{4}$/.test(trimmed)
    ? ddMmYyyyToIso(trimmed)
    : /^\d{4}-\d{2}-\d{2}/.test(trimmed)
      ? trimmed.slice(0, 10)
      : '';
  if (!iso) return null;
  const target = new Date(`${iso}T09:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function pickDefaultChaptersForSubject(subject: string, aim: string): string[] {
  const lower = subject.toLowerCase();
  const matchedKey =
    Object.keys(DEFAULT_CHAPTERS_BY_SUBJECT).find((k) => lower.includes(k)) || '';
  if (!matchedKey) {
    return [`${subject} Core Concepts`, `${subject} Past Paper Problems`];
  }
  const byAim = DEFAULT_CHAPTERS_BY_SUBJECT[matchedKey];
  if (byAim[aim]) return byAim[aim];
  if (aim.toLowerCase().includes('jee') && byAim['JEE Main & Advanced']) {
    return byAim['JEE Main & Advanced'];
  }
  if (aim.toLowerCase().includes('neet') && byAim['NEET UG']) {
    return byAim['NEET UG'];
  }
  return byAim.default || [`${subject} Core Units`, `${subject} Practice Set`];
}

function suggestTargetSectionForSubject(subject: string, urgency: ChapterRecommendation['urgency']): NavSection {
  const lower = subject.toLowerCase();
  if (urgency === 'critical') return 'study-pulse';
  if (lower.includes('phys')) return 'physics-lab';
  if (lower.includes('chem')) return 'chemistry-lab';
  if (lower.includes('comp') || lower.includes('data') || lower.includes('algo')) return 'computer-lab';
  if (lower.includes('bio')) return 'biology-lab';
  if (lower.includes('math')) return 'specialized-calculators';
  return 'notes';
}

export function generateStudyAdvisorReport(params: {
  userKey: string;
  tasks: StudyTask[];
  notebooks: StudyNotebook[];
  notePages: StudyNotePage[];
  exams: ExamScheduleItem[];
  countdowns: ExamCountdownItem[];
  studyLogs: StudyLogItem[];
  ledgerExams?: SyncedExamLedgerItem[];
  profileOverride?: LocalUserStudyProfile;
}): StudyAdvisorReport {
  const userProfile = params.profileOverride || loadLocalUserProfile(params.userKey);
  const aim = userProfile.primaryAim || userProfile.aim || userProfile.aims?.[0] || 'JEE Main & Advanced';
  const configuredSubjects =
    userProfile.subjects && userProfile.subjects.length > 0
      ? userProfile.subjects
      : ['Physics', 'Chemistry', 'Mathematics'];

  const pulse = readStudyPulseSnapshot(params.userKey);
  const ledger =
    params.ledgerExams && params.ledgerExams.length > 0
      ? params.ledgerExams
      : readCachedExamLedgerRecords();

  const latestPulseHist =
    pulse?.history && pulse.history.length > 0
      ? pulse.history[pulse.history.length - 1]
      : undefined;
  const pulsePiq = typeof latestPulseHist?.piq === 'number' ? Math.round(latestPulseHist.piq) : null;
  const pulseTmq = typeof latestPulseHist?.tmq === 'number' ? Math.round(latestPulseHist.tmq) : null;
  const pulsePq = typeof latestPulseHist?.pq === 'number' ? Math.round(latestPulseHist.pq) : null;
  const pulseErq = typeof latestPulseHist?.erq === 'number' ? Math.round(latestPulseHist.erq) : null;
  const syllabusPct =
    typeof pulse?.answers?.syllabusCompletion === 'number'
      ? Math.round(pulse.answers.syllabusCompletion)
      : null;
  const revisionPct =
    typeof pulse?.answers?.revisionPct === 'number'
      ? Math.round(pulse.answers.revisionPct)
      : null;

  interface ChapterAccumulator {
    id: string;
    subject: string;
    chapter: string;
    weightScore: number;
    testScores: number[];
    errorTypes: string[];
    nearestExamDays: number | null;
    upcomingExamNames: string[];
    pendingTasks: number;
    hasNotes: boolean;
    signals: Set<string>;
  }

  const chapterMap = new Map<string, ChapterAccumulator>();
  const ensureChapter = (rawSub: string, rawChap: string): ChapterAccumulator => {
    const subject = normalizeSubjectName(rawSub, configuredSubjects);
    const chapter = rawChap.trim() || `${subject} Core Revision`;
    const key = `${subject.toLowerCase()}::${chapter.toLowerCase()}`;
    const existing = chapterMap.get(key);
    if (existing) return existing;
    const created: ChapterAccumulator = {
      id: key,
      subject,
      chapter,
      weightScore: configuredSubjects.some((s) => s.toLowerCase() === subject.toLowerCase()) ? 22 : 6,
      testScores: [],
      errorTypes: [],
      nearestExamDays: null,
      upcomingExamNames: [],
      pendingTasks: 0,
      hasNotes: false,
      signals: new Set<string>(),
    };
    chapterMap.set(key, created);
    return created;
  };

  // Seed aim-aligned chapters for every configured subject so even zero-log users get concrete guidance
  for (const sub of configuredSubjects) {
    const defaults = pickDefaultChaptersForSubject(sub, aim);
    defaults.slice(0, 3).forEach((chap, idx) => {
      const entry = ensureChapter(sub, chap);
      entry.weightScore += 14 - idx * 3;
      entry.signals.add(`${aim} core topic`);
    });
  }

  let testsDoneCount = 0;
  let testsUpcomingCount = 0;
  const allGradedPcts: number[] = [];

  // 1. Ingest StudyPulse Test Records (Done Tests with error taxonomy)
  for (const t of pulse?.tests || []) {
    if (t.max <= 0) continue;
    testsDoneCount += 1;
    const pct = Math.round((t.obtained / t.max) * 100);
    allGradedPcts.push(pct);
    const chaps = parseSyllabusChapters(t.chapter, `${t.subject} Test Review`);
    for (const c of chaps) {
      const entry = ensureChapter(t.subject, c);
      entry.testScores.push(pct);
      if (t.errorType) entry.errorTypes.push(t.errorType);
      const weaknessBoost = pct < 50 ? 48 : pct < 70 ? 32 : pct < 82 ? 16 : 4;
      entry.weightScore += weaknessBoost;
      entry.signals.add(`StudyPulse test ${pct}%${t.errorType ? ` (${t.errorType})` : ''}`);
    }
  }

  // 2. Ingest Exam Ledger (Done & Upcoming Exams)
  for (const ex of ledger) {
    const isDone =
      ex.statusPhase === 'DONE' ||
      (typeof ex.marksScored === 'number' && typeof ex.fullMarks === 'number' && ex.fullMarks > 0);
    const ledgerSubject = Array.isArray(ex.subject)
      ? ex.subject[0] || ex.name
      : String(ex.subject || ex.name || '');
    const ledgerSyllabusStr = Array.isArray(ex.syllabus)
      ? ex.syllabus.join(', ')
      : String(ex.syllabus || '');
    const chaps = parseSyllabusChapters(ledgerSyllabusStr, ex.name || ledgerSubject);
    if (isDone && typeof ex.marksScored === 'number' && typeof ex.fullMarks === 'number' && ex.fullMarks > 0) {
      testsDoneCount += 1;
      const pct = Math.round((ex.marksScored / ex.fullMarks) * 100);
      allGradedPcts.push(pct);
      for (const c of chaps) {
        const entry = ensureChapter(ledgerSubject, c);
        entry.testScores.push(pct);
        entry.weightScore += pct < 55 ? 46 : pct < 75 ? 28 : 8;
        entry.signals.add(`Exam "${ex.name}" ${pct}%`);
      }
    } else {
      testsUpcomingCount += 1;
      const days = daysUntilDateString(ex.date);
      for (const c of chaps) {
        const entry = ensureChapter(ledgerSubject, c);
        if (days !== null && days >= 0) {
          entry.nearestExamDays =
            entry.nearestExamDays === null ? days : Math.min(entry.nearestExamDays, days);
        }
        entry.upcomingExamNames.push(ex.name);
        const urgencyBoost =
          days !== null && days <= 3 ? 52 : days !== null && days <= 10 ? 38 : days !== null && days <= 21 ? 26 : 18;
        entry.weightScore += urgencyBoost;
        entry.signals.add(
          days !== null && days >= 0
            ? `Upcoming "${ex.name}" in ${days === 0 ? 'today' : `${days}d`}`
            : `Upcoming "${ex.name}"`
        );
      }
    }
    // Weightage & Mistake History boosts from Exam Tracker
    if (Array.isArray(ex.mistakeChapters)) {
      for (const mCh of ex.mistakeChapters) {
        const cleanM = String(mCh || '').trim();
        if (!cleanM) continue;
        const entry = ensureChapter(ledgerSubject, cleanM);
        entry.weightScore += 24;
        entry.signals.add(`Mistake chapter in "${ex.name}"`);
      }
    }
    if (Array.isArray(ex.mistakeConcepts)) {
      for (const mc of ex.mistakeConcepts) {
        const mCh = String(mc?.chapter || '').trim();
        const mCo = String(mc?.concept || '').trim();
        if (!mCh || !mCo) continue;
        const entry = ensureChapter(ledgerSubject, mCh);
        entry.weightScore += 18;
        entry.errorTypes.push(mCo);
        entry.signals.add(`Mistake concept: ${mCo}`);
      }
    }
    if (ex.chapterWeightages && typeof ex.chapterWeightages === 'object') {
      for (const [wCh, wVal] of Object.entries(ex.chapterWeightages)) {
        const num = Number(wVal);
        if (!wCh.trim() || !Number.isFinite(num) || num <= 0) continue;
        const entry = ensureChapter(ledgerSubject, wCh);
        entry.weightScore += Math.min(20, Math.round(num * 1.1));
        entry.signals.add(`Weightage ${num}%`);
      }
    }
  }

  // 3. Ingest Calendar/Workspace ExamSchedules & StudyPulse ExamPlans
  for (const ex of params.exams) {
    const examDatePart = String(ex.seatingTime || '').slice(0, 10);
    const days = daysUntilDateString(examDatePart);
    if (days !== null && days < 0) continue;
    testsUpcomingCount += 1;
    const examTitle = ex.paperName || ex.customExamType || ex.examType || ex.subject;
    const chaps = parseSyllabusChapters(examTitle, ex.subject || examTitle);
    for (const c of chaps) {
      const entry = ensureChapter(ex.subject || examTitle, c);
      if (days !== null) {
        entry.nearestExamDays =
          entry.nearestExamDays === null ? days : Math.min(entry.nearestExamDays, days);
      }
      entry.weightScore += days !== null && days <= 7 ? 38 : 20;
      entry.signals.add(days !== null ? `Scheduled in ${days}d` : `Scheduled exam`);
    }
  }

  for (const spEx of pulse?.exams || []) {
    const days = daysUntilDateString(spEx.date);
    if (days !== null && days < 0) continue;
    const subGuess = normalizeSubjectName(spEx.name, configuredSubjects);
    const defaults = pickDefaultChaptersForSubject(subGuess, aim);
    const entry = ensureChapter(subGuess, defaults[0]);
    if (days !== null) {
      entry.nearestExamDays =
        entry.nearestExamDays === null ? days : Math.min(entry.nearestExamDays, days);
    }
    const readinessGap = Math.max(0, 100 - (spEx.readiness || 60));
    entry.weightScore += Math.round(readinessGap * 0.45);
    entry.signals.add(`${spEx.name} readiness ${spEx.readiness}%`);
  }

  // 4. Ingest Tasks (Preparation backlog)
  const pendingTasks = params.tasks.filter((t) => t.status !== 'done');
  for (const t of pendingTasks) {
    const sub = normalizeSubjectName(t.subject, configuredSubjects);
    const chap = t.title.trim();
    const entry = ensureChapter(sub, chap);
    entry.pendingTasks += 1;
    const priorityBoost = t.priority === 'high' ? 28 : t.priority === 'medium' ? 18 : 10;
    entry.weightScore += priorityBoost;
    entry.signals.add(`Pending task (${t.priority})`);
  }

  // 5. Ingest Notes & Study Logs per Subject
  const notesCountBySub = new Map<string, number>();
  for (const nb of params.notebooks) {
    const sub = normalizeSubjectName(nb.subject || nb.title, configuredSubjects);
    notesCountBySub.set(sub, (notesCountBySub.get(sub) || 0) + 1);
  }
  for (const pg of params.notePages) {
    const sub = normalizeSubjectName(pg.title, configuredSubjects);
    for (const entry of chapterMap.values()) {
      if (
        entry.subject === sub &&
        pg.title.toLowerCase().includes(entry.chapter.toLowerCase().slice(0, 6))
      ) {
        entry.hasNotes = true;
      }
    }
  }

  const minsBySub = new Map<string, number>();
  for (const log of params.studyLogs) {
    const sub = normalizeSubjectName(log.label || log.mode, configuredSubjects);
    minsBySub.set(sub, (minsBySub.get(sub) || 0) + Math.round((log.durationSeconds || 0) / 60));
  }

  // Boost neglected subjects (0 logged minutes or low StudyPulse revision/syllabus)
  for (const sub of configuredSubjects) {
    const mins = minsBySub.get(sub) || 0;
    if (mins < 45) {
      const defaults = pickDefaultChaptersForSubject(sub, aim);
      const top = ensureChapter(sub, defaults[0]);
      top.weightScore += mins === 0 ? 22 : 12;
      top.signals.add(mins === 0 ? 'Zero focus mins logged recently' : `Only ${mins}m logged`);
    }
  }

  // StudyPulse adaptive modifiers
  const isLowRecall = revisionPct !== null && revisionPct < 45;
  const isLowTmq = pulseTmq !== null && pulseTmq < 60;
  const isLowErq = pulseErq !== null && pulseErq < 60;

  // Build final sorted chapter recommendations
  const ranked: ChapterRecommendation[] = Array.from(chapterMap.values())
    .map((item) => {
      let score = item.weightScore;
      if (isLowRecall) score += 8;
      if (!item.hasNotes && (item.testScores.some((s) => s < 70) || item.nearestExamDays !== null)) {
        score += 7;
        item.signals.add('No dedicated revision notes matched');
      }

      const avgTest =
        item.testScores.length > 0
          ? Math.round(item.testScores.reduce((a, b) => a + b, 0) / item.testScores.length)
          : null;

      const urgency: ChapterRecommendation['urgency'] =
        score >= 62 ||
        (avgTest !== null && avgTest < 55) ||
        (item.nearestExamDays !== null && item.nearestExamDays <= 4)
          ? 'critical'
          : score >= 36
            ? 'high'
            : 'steady';

      const reasonParts: string[] = [];
      if (avgTest !== null) reasonParts.push(`Test avg ${avgTest}%`);
      if (item.nearestExamDays !== null) {
        reasonParts.push(
          item.nearestExamDays === 0 ? 'Exam today' : `Exam in ${item.nearestExamDays}d`
        );
      }
      if (item.pendingTasks > 0) reasonParts.push(`${item.pendingTasks} pending task(s)`);
      if (reasonParts.length === 0) {
        reasonParts.push(`Core ${aim} priority in ${item.subject}`);
      }

      const primaryError = item.errorTypes[0] || '';
      const suggestedAction =
        primaryError.includes('Silly') || isLowErq
          ? `Run 20 timed questions with error-log self-check on ${item.chapter}.`
          : avgTest !== null && avgTest < 65
            ? `Rebuild core derivations & solve 15 graded PYQs for ${item.chapter}.`
            : isLowRecall
              ? `15m active-recall sheet + 25m mixed problem drill (${aim}).`
              : isLowTmq
                ? `Start a distraction-free 30m Sprint Timer on ${item.chapter}.`
                : `Touch ${item.chapter} for a structured concept & problem block.`;

      const recommendedMinutes =
        urgency === 'critical' ? 45 : urgency === 'high' ? 35 : 25;

      return {
        id: item.id,
        subject: item.subject,
        chapter: item.chapter,
        urgency,
        score,
        reason: reasonParts.join(' · '),
        suggestedAction,
        recommendedMinutes,
        targetSection: suggestTargetSectionForSubject(item.subject, urgency),
        sourceSignals: Array.from(item.signals).slice(0, 3),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  // Build per-subject summaries across the user's Aim Subject List
  const subjectSummaries: SubjectHealthSummary[] = configuredSubjects.map((sub) => {
    const entries = Array.from(chapterMap.values()).filter(
      (c) => c.subject.toLowerCase() === sub.toLowerCase()
    );
    const subScores = entries.flatMap((e) => e.testScores);
    const testAvgPct =
      subScores.length > 0
        ? Math.round(subScores.reduce((a, b) => a + b, 0) / subScores.length)
        : null;
    const upcomingDaysList = entries
      .map((e) => e.nearestExamDays)
      .filter((d): d is number => d !== null && d >= 0);
    const upcomingDays =
      upcomingDaysList.length > 0 ? Math.min(...upcomingDaysList) : null;
    const subPending = entries.reduce((sum, e) => sum + e.pendingTasks, 0);
    const noteCount = notesCountBySub.get(sub) || 0;
    const loggedMinutes = minsBySub.get(sub) || 0;

    const topRec = ranked.find((r) => r.subject.toLowerCase() === sub.toLowerCase());
    const status: SubjectHealthSummary['status'] =
      testAvgPct !== null && testAvgPct < 65
        ? 'needs-attention'
        : upcomingDays !== null && upcomingDays <= 7
          ? 'upcoming-focus'
          : loggedMinutes === 0 && subScores.length === 0 && subPending === 0
            ? 'untouched'
            : 'on-track';

    return {
      subject: sub,
      testAvgPct,
      gradedCount: subScores.length,
      upcomingDays,
      pendingTasks: subPending,
      noteCount,
      loggedMinutes,
      status,
      topChapterToTouch:
        topRec?.chapter || pickDefaultChaptersForSubject(sub, aim)[0] || `${sub} Revision`,
    };
  });

  const avgScorePct =
    allGradedPcts.length > 0
      ? Math.round(allGradedPcts.reduce((a, b) => a + b, 0) / allGradedPcts.length)
      : null;

  const topRec = ranked[0];
  const focusHeadline = topRec
    ? `Touch ${topRec.subject}: ${topRec.chapter} (${topRec.recommendedMinutes}m · ${topRec.reason})`
    : `Balanced pace across ${configuredSubjects.join(', ')} for ${aim}.`;

  return {
    aim,
    subjects: configuredSubjects,
    focusHeadline,
    pulseBadge: {
      piq: pulsePiq,
      tmq: pulseTmq,
      pq: pulsePq,
      erq: pulseErq,
      syllabusPct,
      revisionPct,
    },
    metrics: {
      testsDoneCount,
      testsUpcomingCount,
      avgScorePct,
      pendingTasksCount: pendingTasks.length,
    },
    subjectSummaries,
    recommendations: ranked,
  };
}
