import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  apiFetch,
  downloadWorkspaceVaultFile,
  fetchWorkspaceVault,
  fetchWorkspaceVaultBlob,
  saveWorkspaceVaultSheet,
} from '../lib/api';
import {
  ddMmYyyyToIso,
  EXAM_LEDGER_UPDATED_EVENT,
  fetchCanonicalLedgerExams,
  readCachedExamLedgerRecords,
  type SyncedExamLedgerItem,
} from '../lib/examLedgerSync';
import { generateUniqueExamPaperCode } from '../lib/paperCode';
import type { ExamBlueprintItem, ExamScheduleItem } from '../types';
import { ConfirmDialog } from './ConfirmDialog';

const EXAM_TYPES = ['JEE Main', 'JEE ADV', 'ISC', 'CBSE', 'NEET UG', 'CUET', 'Other'];

interface ExamMasterCardsProps {
  ledgerExams?: SyncedExamLedgerItem[];
  scheduledExams?: ExamScheduleItem[];
}

interface CombinableExamSource {
  key: string;
  sourceType: 'card' | 'ledger' | 'scheduled';
  sourceLabel: string;
  cardId?: number;
  title: string;
  paperCode: string;
  subject: string;
  examType: string;
  examDate: string;
  examTime: string;
  totalMarks: number;
  marksScored: number | null;
  syllabus: string[];
  questionPaperUrl: string;
  answerSheetUrl: string;
  correctedAnswerSheetUrl: string;
}

function extractAttachmentRef(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    const candidate = obj.url ?? obj.driveUrl ?? obj.link ?? obj.fileName ?? obj.name;
    return typeof candidate === 'string' ? candidate.trim() : '';
  }
  return '';
}

function extractDateTimeFromSeating(seatingTime: string): { examDate: string; examTime: string } {
  const raw = String(seatingTime || '').trim();
  const isoMatch = raw.match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/);
  if (isoMatch) {
    return {
      examDate: isoMatch[1],
      examTime: isoMatch[2] || '09:00',
    };
  }
  const parsed = raw ? new Date(raw) : null;
  if (parsed && !Number.isNaN(parsed.getTime())) {
    return {
      examDate: parsed.toISOString().slice(0, 10),
      examTime: `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`,
    };
  }
  return {
    examDate: new Date().toISOString().slice(0, 10),
    examTime: '09:00',
  };
}

function clampString(value: string, maxLen: number): string {
  const trimmed = value.trim();
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen).trim() : trimmed;
}

function dedupeOrdered(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = item.trim();
    if (!clean) continue;
    const lower = clean.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    out.push(clean);
  }
  return out;
}

export const ExamMasterCards: React.FC<ExamMasterCardsProps> = ({
  ledgerExams,
  scheduledExams = [],
}) => {
  const {
    dbUser,
    isGuest,
    isWorkspaceEnabled,
    isEffectiveProOrAdmin,
    signIn,
    error: authError,
    clearError,
  } = useAuth();

  const [cards, setCards] = useState<ExamBlueprintItem[]>([]);
  const [fallbackLedgerExams, setFallbackLedgerExams] = useState<SyncedExamLedgerItem[]>(() =>
    readCachedExamLedgerRecords()
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [savedVaultSheet, setSavedVaultSheet] = useState<{ id: number; name: string } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create / Edit Form State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [subject, setSubject] = useState('Physics');
  const [examType, setExamType] = useState('JEE Main');
  const [examDate, setExamDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [examTime, setExamTime] = useState('09:00');
  const [totalMarks, setTotalMarks] = useState<string>('100');
  const [marksScored, setMarksScored] = useState<string>('');
  const [syllabusText, setSyllabusText] = useState('Electrostatics, Current Electricity, Capacitors');
  const [questionPaperUrl, setQuestionPaperUrl] = useState('');
  const [answerSheetUrl, setAnswerSheetUrl] = useState('');
  const [correctedAnswerSheetUrl, setCorrectedAnswerSheetUrl] = useState('');

  // Combine Multiple Exams -> Master Card Builder State
  const [combineOpen, setCombineOpen] = useState(false);
  const [combineFilter, setCombineFilter] = useState<'all' | 'card' | 'ledger' | 'scheduled'>('all');
  const [combineQuery, setCombineQuery] = useState('');
  const [selectedCombineKeys, setSelectedCombineKeys] = useState<string[]>([]);
  const [combineSubject, setCombineSubject] = useState('');
  const [combineExamType, setCombineExamType] = useState('Combined Master');
  const [combineDate, setCombineDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [combineTime, setCombineTime] = useState('09:00');
  const [combineTotalMarks, setCombineTotalMarks] = useState('100');
  const [combineMarksScored, setCombineMarksScored] = useState('');
  const [combineSyllabusText, setCombineSyllabusText] = useState('');
  const [combineQpUrl, setCombineQpUrl] = useState('');
  const [combineAsUrl, setCombineAsUrl] = useState('');
  const [combineCorrectedUrl, setCombineCorrectedUrl] = useState('');
  const [deleteOriginalsAfterCombine, setDeleteOriginalsAfterCombine] = useState(false);

  // 3-char destructive delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<ExamBlueprintItem | null>(null);

  const loadCards = useCallback(async () => {
    if (isGuest || !dbUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const rows = await apiFetch<ExamBlueprintItem[]>('/api/exam-blueprints');
      setCards(rows);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load exam master cards');
    } finally {
      setLoading(false);
    }
  }, [dbUser, isGuest]);

  useEffect(() => {
    loadCards();
  }, [loadCards]);

  useEffect(() => {
    if (ledgerExams !== undefined) return;
    let active = true;
    void fetchCanonicalLedgerExams().then((rows) => {
      if (active && rows) setFallbackLedgerExams(rows);
    });
    const onLedgerUpdated = (evt: Event) => {
      const detail = (evt as CustomEvent<{ records?: SyncedExamLedgerItem[] }>).detail;
      if (Array.isArray(detail?.records)) {
        setFallbackLedgerExams(detail.records);
      } else {
        setFallbackLedgerExams(readCachedExamLedgerRecords());
      }
    };
    window.addEventListener(EXAM_LEDGER_UPDATED_EVENT, onLedgerUpdated);
    return () => {
      active = false;
      window.removeEventListener(EXAM_LEDGER_UPDATED_EVENT, onLedgerUpdated);
    };
  }, [ledgerExams]);

  const effectiveLedgerExams = ledgerExams !== undefined ? ledgerExams : fallbackLedgerExams;

  const combinableSources = useMemo<CombinableExamSource[]>(() => {
    const out: CombinableExamSource[] = [];

    for (const c of cards) {
      out.push({
        key: `card:${c.id}`,
        sourceType: 'card',
        sourceLabel: 'Master Card',
        cardId: c.id,
        title: `${c.subject} (${c.paperCode})`,
        paperCode: c.paperCode,
        subject: c.subject || 'Subject',
        examType: c.examType || 'JEE Main',
        examDate: c.examDate || '',
        examTime: c.examTime || '09:00',
        totalMarks: Math.max(1, Number(c.totalMarks) || 100),
        marksScored:
          c.marksScored !== null && c.marksScored !== undefined && Number.isFinite(Number(c.marksScored))
            ? Number(c.marksScored)
            : null,
        syllabus: Array.isArray(c.syllabus) ? c.syllabus.filter(Boolean) : [],
        questionPaperUrl: c.questionPaperUrl || '',
        answerSheetUrl: c.answerSheetUrl || '',
        correctedAnswerSheetUrl: c.correctedAnswerSheetUrl || '',
      });
    }

    for (const ex of effectiveLedgerExams) {
      const isoDate = ddMmYyyyToIso(ex.date) || new Date().toISOString().slice(0, 10);
      const subj = Array.isArray(ex.subject) && ex.subject.length > 0 ? ex.subject.join(', ') : 'General';
      out.push({
        key: `ledger:${ex.id}`,
        sourceType: 'ledger',
        sourceLabel: 'Exam Ledger',
        title: ex.name || subj,
        paperCode: ex.code || '',
        subject: subj,
        examType: ex.typeBoard || ex.type || 'Exam Ledger',
        examDate: isoDate,
        examTime: ex.time || '09:00',
        totalMarks: Math.max(1, Number(ex.fullMarks) || 100),
        marksScored:
          ex.marksScored !== null && ex.marksScored !== undefined && Number.isFinite(Number(ex.marksScored))
            ? Number(ex.marksScored)
            : null,
        syllabus: Array.isArray(ex.syllabus) ? ex.syllabus.filter(Boolean) : [],
        questionPaperUrl: extractAttachmentRef(ex.qp),
        answerSheetUrl: extractAttachmentRef(ex.as),
        correctedAnswerSheetUrl: extractAttachmentRef(ex.cf),
      });
    }

    for (const sc of scheduledExams) {
      const dt = extractDateTimeFromSeating(sc.seatingTime);
      out.push({
        key: `sched:${sc.id}`,
        sourceType: 'scheduled',
        sourceLabel: 'Calendar',
        title: sc.paperName || sc.subject,
        paperCode: '',
        subject: sc.subject || 'General',
        examType: sc.customExamType?.trim() || sc.examType || 'Scheduled',
        examDate: dt.examDate,
        examTime: dt.examTime,
        totalMarks: 100,
        marksScored: null,
        syllabus: sc.paperName?.trim() ? [sc.paperName.trim()] : [],
        questionPaperUrl: '',
        answerSheetUrl: '',
        correctedAnswerSheetUrl: '',
      });
    }

    return out;
  }, [cards, effectiveLedgerExams, scheduledExams]);

  const sourceByKey = useMemo(
    () => new Map(combinableSources.map((src) => [src.key, src])),
    [combinableSources]
  );

  // Prune stale selected keys if cards/records change
  useEffect(() => {
    setSelectedCombineKeys((prev) => {
      const next = prev.filter((k) => sourceByKey.has(k));
      return next.length === prev.length ? prev : next;
    });
  }, [sourceByKey]);

  const selectedSources = useMemo(
    () =>
      selectedCombineKeys
        .map((k) => sourceByKey.get(k))
        .filter((x): x is CombinableExamSource => Boolean(x)),
    [selectedCombineKeys, sourceByKey]
  );

  // Recompute default merged fields whenever selected exams change
  useEffect(() => {
    if (selectedSources.length === 0) return;

    const subjectTokens = dedupeOrdered(
      selectedSources.flatMap((s) =>
        s.subject
          .split(/[,+/&]+/)
          .map((part) => part.trim())
          .filter(Boolean)
      )
    );
    const mergedSubject = clampString(subjectTokens.join(' + ') || 'Combined Exam', 100);

    const uniqueTypes = dedupeOrdered(selectedSources.map((s) => s.examType));
    const mergedType =
      uniqueTypes.length === 1 ? clampString(uniqueTypes[0], 60) : 'Combined Master';

    const sortedByDate = [...selectedSources]
      .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s.examDate))
      .sort((a, b) => `${a.examDate} ${a.examTime}`.localeCompare(`${b.examDate} ${b.examTime}`));
    const earliest = sortedByDate[0] || selectedSources[0];

    const sumTotalMarks = selectedSources.reduce(
      (sum, s) => sum + Math.max(1, Number(s.totalMarks) || 0),
      0
    );
    const hasAnyScored = selectedSources.some((s) => s.marksScored !== null);
    const sumScored = selectedSources.reduce(
      (sum, s) => sum + (s.marksScored !== null ? Number(s.marksScored) || 0 : 0),
      0
    );

    const mergedSyllabus = dedupeOrdered(selectedSources.flatMap((s) => s.syllabus));
    const mergedQp = clampString(
      dedupeOrdered(selectedSources.map((s) => s.questionPaperUrl)).join(' | '),
      500
    );
    const mergedAs = clampString(
      dedupeOrdered(selectedSources.map((s) => s.answerSheetUrl)).join(' | '),
      500
    );
    const mergedCf = clampString(
      dedupeOrdered(selectedSources.map((s) => s.correctedAnswerSheetUrl)).join(' | '),
      500
    );

    setCombineSubject(mergedSubject);
    setCombineExamType(mergedType);
    setCombineDate(earliest.examDate || new Date().toISOString().slice(0, 10));
    setCombineTime(earliest.examTime || '09:00');
    setCombineTotalMarks(String(Math.max(1, sumTotalMarks)));
    setCombineMarksScored(hasAnyScored ? String(Number(sumScored.toFixed(2))) : '');
    setCombineSyllabusText(mergedSyllabus.join(', '));
    setCombineQpUrl(mergedQp);
    setCombineAsUrl(mergedAs);
    setCombineCorrectedUrl(mergedCf);
  }, [selectedSources]);

  const parsedSyllabus = useMemo(
    () =>
      syllabusText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [syllabusText]
  );

  const parsedCombineSyllabus = useMemo(
    () =>
      combineSyllabusText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [combineSyllabusText]
  );

  const previewPaperCode = useMemo(() => {
    const existingCodes = cards
      .filter((c) => c.id !== editingId)
      .map((c) => c.paperCode);
    return generateUniqueExamPaperCode({
      subject,
      examDate,
      totalMarks: Number(totalMarks) || 100,
      syllabusCount: parsedSyllabus.length,
      existingCodes,
    });
  }, [subject, examDate, totalMarks, parsedSyllabus.length, cards, editingId]);

  const combinePreviewCode = useMemo(() => {
    const existingCodes = cards.map((c) => c.paperCode);
    return generateUniqueExamPaperCode({
      subject: combineSubject || 'Combined',
      examDate: combineDate,
      totalMarks: Number(combineTotalMarks) || 100,
      syllabusCount: parsedCombineSyllabus.length,
      existingCodes,
    });
  }, [cards, combineSubject, combineDate, combineTotalMarks, parsedCombineSyllabus.length]);

  const computedPercentage = useMemo(() => {
    const t = Number(totalMarks);
    const m = Number(marksScored);
    if (marksScored.trim() === '' || !Number.isFinite(t) || t <= 0 || !Number.isFinite(m)) {
      return '—';
    }
    return `${((m / t) * 100).toFixed(1)}%`;
  }, [totalMarks, marksScored]);

  const combineComputedPercentage = useMemo(() => {
    const t = Number(combineTotalMarks);
    const m = Number(combineMarksScored);
    if (combineMarksScored.trim() === '' || !Number.isFinite(t) || t <= 0 || !Number.isFinite(m)) {
      return '—';
    }
    return `${((m / t) * 100).toFixed(1)}%`;
  }, [combineTotalMarks, combineMarksScored]);

  const filteredCombinableSources = useMemo(() => {
    const q = combineQuery.trim().toLowerCase();
    return combinableSources.filter((src) => {
      if (combineFilter !== 'all' && src.sourceType !== combineFilter) return false;
      if (!q) return true;
      return (
        src.title.toLowerCase().includes(q) ||
        src.subject.toLowerCase().includes(q) ||
        src.examType.toLowerCase().includes(q) ||
        src.paperCode.toLowerCase().includes(q) ||
        src.examDate.toLowerCase().includes(q)
      );
    });
  }, [combinableSources, combineFilter, combineQuery]);

  const selectedMasterCardIds = useMemo(
    () =>
      selectedSources
        .filter((s) => s.sourceType === 'card' && typeof s.cardId === 'number')
        .map((s) => s.cardId as number),
    [selectedSources]
  );

  const toggleCombineSelection = (key: string) => {
    setSelectedCombineKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleLoadCombinedIntoForm = () => {
    if (selectedSources.length < 2) return;
    setEditingId(null);
    setSubject(clampString(combineSubject || 'Combined Exam', 100));
    setExamType(
      EXAM_TYPES.includes(combineExamType) ? combineExamType : 'Other'
    );
    setExamDate(combineDate || new Date().toISOString().slice(0, 10));
    setExamTime(combineTime || '09:00');
    setTotalMarks(combineTotalMarks || '100');
    setMarksScored(combineMarksScored);
    setSyllabusText(combineSyllabusText);
    setQuestionPaperUrl(combineQpUrl);
    setAnswerSheetUrl(combineAsUrl);
    setCorrectedAnswerSheetUrl(combineCorrectedUrl);
    setStatusMsg(
      `Loaded combined fields from ${selectedSources.length} exams into the Add Exam Card form.`
    );
    setErrorMsg(null);
  };

  const handleCreateCombinedMasterCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedSources.length < 2) {
      setErrorMsg('Select at least 2 exams to combine into a Master Card.');
      return;
    }
    if (!combineSubject.trim() || !combineDate) {
      setErrorMsg('Combined Subject and Exam Date are required.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);

    const tMarks = Math.max(1, Number(combineTotalMarks) || 100);
    const scored =
      combineMarksScored.trim() === '' || !Number.isFinite(Number(combineMarksScored))
        ? null
        : Number(combineMarksScored);
    const pct =
      scored !== null && tMarks > 0 ? `${((scored / tMarks) * 100).toFixed(1)}%` : '';

    try {
      const created = await apiFetch<ExamBlueprintItem>('/api/exam-blueprints', {
        method: 'POST',
        body: JSON.stringify({
          paperCode: combinePreviewCode,
          subject: clampString(combineSubject, 100),
          examType: clampString(combineExamType || 'Combined Master', 60),
          examDate: clampString(combineDate, 20),
          examTime: clampString(combineTime || '09:00', 20),
          totalMarks: tMarks,
          marksScored: scored,
          percentage: clampString(pct, 20),
          syllabus: parsedCombineSyllabus,
          questionPaperUrl: clampString(combineQpUrl, 500),
          answerSheetUrl: clampString(combineAsUrl, 500),
          correctedAnswerSheetUrl: clampString(combineCorrectedUrl, 500),
        }),
      });

      let deletedCount = 0;
      if (deleteOriginalsAfterCombine && selectedMasterCardIds.length > 0) {
        for (const oldId of selectedMasterCardIds) {
          await apiFetch(`/api/exam-blueprints/${oldId}`, { method: 'DELETE' });
          if (editingId === oldId) resetForm();
          deletedCount += 1;
        }
      }

      setSelectedCombineKeys([]);
      setDeleteOriginalsAfterCombine(false);
      setCombineOpen(false);
      await loadCards();
      setStatusMsg(
        `Combined ${selectedSources.length} exams into Master Card ${created.paperCode} (${created.subject}, ${created.totalMarks} marks)${
          deletedCount > 0 ? ` and removed ${deletedCount} source Master Card(s)` : ''
        }.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create combined Master Card');
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setSubject('Physics');
    setExamType('JEE Main');
    setExamDate(new Date().toISOString().slice(0, 10));
    setExamTime('09:00');
    setTotalMarks('100');
    setMarksScored('');
    setSyllabusText('Electrostatics, Current Electricity');
    setQuestionPaperUrl('');
    setAnswerSheetUrl('');
    setCorrectedAnswerSheetUrl('');
  };

  const handleStartEdit = (card: ExamBlueprintItem) => {
    setEditingId(card.id);
    setSubject(card.subject);
    setExamType(card.examType);
    setExamDate(card.examDate);
    setExamTime(card.examTime);
    setTotalMarks(String(card.totalMarks));
    setMarksScored(card.marksScored !== null && card.marksScored !== undefined ? String(card.marksScored) : '');
    setSyllabusText(card.syllabus.join(', '));
    setQuestionPaperUrl(card.questionPaperUrl || '');
    setAnswerSheetUrl(card.answerSheetUrl || '');
    setCorrectedAnswerSheetUrl(card.correctedAnswerSheetUrl || '');
    setStatusMsg(null);
    setErrorMsg(null);
  };

  const handleSaveCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !examDate) return;
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);

    const tMarks = Math.max(1, Number(totalMarks) || 100);
    const scored = marksScored.trim() === '' ? null : Number(marksScored);
    const pct =
      scored !== null && Number.isFinite(scored)
        ? `${((scored / tMarks) * 100).toFixed(1)}%`
        : '';

    try {
      if (editingId) {
        const existingCard = cards.find((c) => c.id === editingId);
        const code = existingCard?.paperCode || previewPaperCode;
        await apiFetch(`/api/exam-blueprints/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            paperCode: code,
            subject: subject.trim(),
            examType,
            examDate,
            examTime,
            totalMarks: tMarks,
            marksScored: scored,
            percentage: pct,
            syllabus: parsedSyllabus,
            questionPaperUrl: questionPaperUrl.trim(),
            answerSheetUrl: answerSheetUrl.trim(),
            correctedAnswerSheetUrl: correctedAnswerSheetUrl.trim(),
          }),
        });
        setStatusMsg(`Updated Exam Master card (${code}).`);
      } else {
        const created = await apiFetch<ExamBlueprintItem>('/api/exam-blueprints', {
          method: 'POST',
          body: JSON.stringify({
            paperCode: previewPaperCode,
            subject: subject.trim(),
            examType,
            examDate,
            examTime,
            totalMarks: tMarks,
            marksScored: scored,
            percentage: pct,
            syllabus: parsedSyllabus,
            questionPaperUrl: questionPaperUrl.trim(),
            answerSheetUrl: answerSheetUrl.trim(),
            correctedAnswerSheetUrl: correctedAnswerSheetUrl.trim(),
          }),
        });
        setStatusMsg(`Created Exam Master card with Paper Code ${created.paperCode}.`);
      }
      resetForm();
      await loadCards();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save Exam Master card');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await apiFetch(`/api/exam-blueprints/${deleteTarget.id}`, { method: 'DELETE' });
      if (editingId === deleteTarget.id) resetForm();
      setSelectedCombineKeys((prev) => prev.filter((k) => k !== `card:${deleteTarget.id}`));
      setStatusMsg(`Permanently deleted card ${deleteTarget.paperCode}.`);
      setDeleteTarget(null);
      await loadCards();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncToMasterSheet = async () => {
    if (!isEffectiveProOrAdmin) return;
    setSheetBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    setSavedVaultSheet(null);
    clearError();
    try {
      const headers = [
        'Col 1 · Marks',
        'Col 2 · Schedule & Syllabus',
        'Col 3 · Identity & Type',
        'Col 4 · Papers',
      ];
      const values: (string | number)[][] = [];
      for (const c of cards) {
        const pct =
          c.marksScored !== null && c.marksScored !== undefined && c.totalMarks > 0
            ? `${((c.marksScored / c.totalMarks) * 100).toFixed(1)}%`
            : c.percentage || '';
        values.push([
          c.marksScored !== null && c.marksScored !== undefined ? c.marksScored : '',
          c.syllabus.join(', '),
          c.subject,
          c.questionPaperUrl || '',
        ]);
        values.push([c.totalMarks, c.examDate, c.paperCode, c.answerSheetUrl || '']);
        values.push([pct, c.examTime, c.examType, c.correctedAnswerSheetUrl || '']);
      }
      const res = await saveWorkspaceVaultSheet({
        title: 'master_test_dates',
        category: 'exam_sheet',
        headers,
        rows: values,
      });
      setSavedVaultSheet({ id: res.file.id, name: res.file.fileName });
      setStatusMsg(
        `Encrypted & synced ${cards.length} 3×4 Exam Master card(s) to "master_test_dates" (${res.file.encryptedDriveName || res.file.fileName}) inside ASAN-Master-Folder.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to sync to encrypted "master" sheet');
    } finally {
      setSheetBusy(false);
    }
  };

  const handlePullFromMasterSheet = async () => {
    if (!isEffectiveProOrAdmin) return;
    setSheetBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    clearError();
    try {
      const vault = await fetchWorkspaceVault();
      const latest = vault.files.find((f) => f.category === 'exam_sheet');
      if (!latest) {
        setErrorMsg('No encrypted "master_test_dates" sheet found in your Vault yet. Sync cards first.');
        setSheetBusy(false);
        return;
      }
      const blob = await fetchWorkspaceVaultBlob(latest.id);
      const csvText = await blob.text();
      const parseCsvLine = (line: string): string[] => {
        const out: string[] = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
              cur += '"';
              i += 1;
            } else {
              inQuotes = !inQuotes;
            }
          } else if (ch === ',' && !inQuotes) {
            out.push(cur);
            cur = '';
          } else {
            cur += ch;
          }
        }
        out.push(cur);
        return out;
      };

      const cleanRows = csvText
        .split(/\r?\n/)
        .filter((l) => l.trim().length > 0)
        .slice(1)
        .map(parseCsvLine)
        .filter((r) => r.some((cell) => String(cell || '').trim() !== ''));

      const pulled: Omit<ExamBlueprintItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>[] = [];
      for (let i = 0; i + 2 < cleanRows.length; i += 3) {
        const r1 = cleanRows[i];
        const r2 = cleanRows[i + 1];
        const r3 = cleanRows[i + 2];
        const marksRaw = String(r1[0] || '').trim();
        const totalRaw = Number(r2[0] || 100);
        const totalMarks = Number.isFinite(totalRaw) && totalRaw > 0 ? totalRaw : 100;
        const marksScored = marksRaw !== '' && Number.isFinite(Number(marksRaw)) ? Number(marksRaw) : null;
        const subj = String(r1[2] || '').trim();
        const pCode = String(r2[2] || '').trim().toUpperCase();
        const eDate = String(r2[1] || '').trim();
        if (!subj || !eDate) continue;
        pulled.push({
          paperCode: pCode,
          subject: subj,
          examType: String(r3[2] || 'JEE Main').trim(),
          examDate: eDate,
          examTime: String(r3[1] || '09:00').trim(),
          totalMarks,
          marksScored,
          percentage:
            marksScored !== null
              ? `${((marksScored / totalMarks) * 100).toFixed(1)}%`
              : String(r3[0] || '').trim(),
          syllabus: String(r1[1] || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          questionPaperUrl: String(r1[3] || '').trim(),
          answerSheetUrl: String(r2[3] || '').trim(),
          correctedAnswerSheetUrl: String(r3[3] || '').trim(),
        });
      }

      const existingByCode = new Map(cards.map((c) => [c.paperCode.toUpperCase(), c]));
      let added = 0;
      let updated = 0;

      for (const row of pulled) {
        const code =
          row.paperCode ||
          generateUniqueExamPaperCode({
            subject: row.subject,
            examDate: row.examDate,
            totalMarks: row.totalMarks,
            syllabusCount: row.syllabus.length,
            existingCodes: existingByCode.keys(),
          });

        const match = existingByCode.get(code);
        if (match) {
          await apiFetch(`/api/exam-blueprints/${match.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ ...row, paperCode: code }),
          });
          updated += 1;
        } else {
          await apiFetch('/api/exam-blueprints', {
            method: 'POST',
            body: JSON.stringify({ ...row, paperCode: code }),
          });
          added += 1;
        }
      }
      await loadCards();
      setStatusMsg(
        `Pulled from encrypted Vault "master_test_dates": ${added} new card(s) added, ${updated} updated.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to pull from encrypted "master" sheet');
    } finally {
      setSheetBusy(false);
    }
  };

  if (isGuest) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3 asan-card-hover">
        <Lock className="mx-auto h-6 w-6 text-blue-600 dark:text-blue-400" />
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
          Exam Master Cards Require Google Sign-In
        </h2>
        <p className="mx-auto max-w-lg text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          Exam Master Cards (3×4 Blueprint with unique Paper Code &amp; Google Sheets <code className="font-mono">master / test_dates</code> arrangement) are viewable as cards for Basic and Pro users signed in with Google.
        </p>
        <button
          type="button"
          onClick={signIn}
          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Combine Trigger + Pro Vault "master" -> "test_dates" Sync */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between asan-card-hover">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Exam Master Schedule Cards · &ldquo;master&rdquo; / &ldquo;test_dates&rdquo; Blueprint
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            3 rows × 4 columns per exam card with auto-generated unique Paper Code · Combine 2+ exams into one Master Card.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCombineOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              combineOpen || selectedCombineKeys.length > 0
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {selectedCombineKeys.length > 0
              ? `Combine Exams (${selectedCombineKeys.length})`
              : combineOpen
                ? 'Close Combiner'
                : 'Combine Exams'}
          </button>

          {isWorkspaceEnabled && (isEffectiveProOrAdmin ? (
            <>
              <button
                type="button"
                onClick={handleSyncToMasterSheet}
                disabled={sheetBusy || cards.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {sheetBusy ? 'Syncing...' : 'Sync "master" to Vault'}
              </button>
              <button
                type="button"
                onClick={handlePullFromMasterSheet}
                disabled={sheetBusy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                Pull from Vault
              </button>
              {savedVaultSheet && (
                <button
                  type="button"
                  onClick={() =>
                    downloadWorkspaceVaultFile(savedVaultSheet.id, savedVaultSheet.name)
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Download CSV
                  <ExternalLink className="h-3 w-3" />
                </button>
              )}
            </>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
              <FileSpreadsheet className="h-3.5 w-3.5 text-slate-400" />
              Vault Sheet &ldquo;master&rdquo; sync requires Pro
            </div>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}
      {(errorMsg || authError) && (
        <div className="rounded-lg border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {errorMsg || authError}
        </div>
      )}

      {/* Combine Multiple Exams -> Master Card Builder */}
      {combineOpen && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800/80 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Combine Multiple Exams into a Master Card
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Select 2 or more exams from existing Master Cards, Exam Ledger records, or Calendar tests to merge marks, dates, syllabus chapters, and paper links.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {selectedCombineKeys.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedCombineKeys([])}
                  className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Clear ({selectedCombineKeys.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setCombineOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Close combine builder"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Selectable Exams across all 3 sources */}
            <div className="lg:col-span-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                  {(
                    [
                      ['all', 'All'],
                      ['card', 'Master Cards'],
                      ['ledger', 'Exam Ledger'],
                      ['scheduled', 'Calendar'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCombineFilter(val)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        combineFilter === val
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={combineQuery}
                  onChange={(e) => setCombineQuery(e.target.value)}
                  placeholder="Filter exams..."
                  className="w-full sm:w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {filteredCombinableSources.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    No exams found in this filter. Create Master Cards, sync Exam Ledger tests, or schedule Calendar exams first.
                  </div>
                ) : (
                  filteredCombinableSources.map((src) => {
                    const checked = selectedCombineKeys.includes(src.key);
                    const badgeStyle =
                      src.sourceType === 'card'
                        ? 'bg-slate-900 dark:bg-blue-600 text-white'
                        : src.sourceType === 'ledger'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                          : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300';

                    return (
                      <label
                        key={src.key}
                        className={`flex items-start gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-colors ${
                          checked
                            ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCombineSelection(src.key)}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${badgeStyle}`}>
                              {src.sourceLabel}
                            </span>
                            {src.paperCode && (
                              <span className="rounded bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-800 dark:text-slate-200">
                                {src.paperCode}
                              </span>
                            )}
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {src.title}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            <span>{src.subject}</span>
                            <span>{src.examType}</span>
                            <span>{src.examDate} · {src.examTime}</span>
                            <span>
                              {src.marksScored !== null ? `${src.marksScored}/` : 'Max '}
                              {src.totalMarks} marks
                            </span>
                            {src.syllabus.length > 0 && (
                              <span>{src.syllabus.length} ch.</span>
                            )}
                          </div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right: Merged Master Card Preview & Editor */}
            <form onSubmit={handleCreateCombinedMasterCard} className="lg:col-span-6 space-y-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Merged Master Card Preview ({selectedSources.length} selected)
                </div>
                <span className="rounded bg-slate-900 dark:bg-blue-600 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                  {combinePreviewCode}
                </span>
              </div>

              {selectedSources.length < 2 ? (
                <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Check at least <span className="font-semibold text-slate-700 dark:text-slate-200">2 exams</span> on the left (or on existing cards below) to merge marks, chapters, schedule, and paper links.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        Combined Subject
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={combineSubject}
                        onChange={(e) => setCombineSubject(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        Type (Row 3)
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={combineExamType}
                        onChange={(e) => setCombineExamType(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        Master Exam Date
                      </label>
                      <input
                        type="date"
                        required
                        value={combineDate}
                        onChange={(e) => setCombineDate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        Time
                      </label>
                      <input
                        type="time"
                        value={combineTime}
                        onChange={(e) => setCombineTime(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        Combined Scored
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={combineMarksScored}
                        onChange={(e) => setCombineMarksScored(e.target.value)}
                        placeholder="—"
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        Total Marks
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={combineTotalMarks}
                        onChange={(e) => setCombineTotalMarks(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        Percentage
                      </label>
                      <div className="mt-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {combineComputedPercentage}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Combined Syllabus ({parsedCombineSyllabus.length} unique chapters)
                    </label>
                    <textarea
                      rows={2}
                      value={combineSyllabusText}
                      onChange={(e) => setCombineSyllabusText(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                    <input
                      type="text"
                      maxLength={500}
                      value={combineQpUrl}
                      onChange={(e) => setCombineQpUrl(e.target.value)}
                      placeholder="Merged QP link/ref"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      maxLength={500}
                      value={combineAsUrl}
                      onChange={(e) => setCombineAsUrl(e.target.value)}
                      placeholder="Merged Answer Sheet"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      maxLength={500}
                      value={combineCorrectedUrl}
                      onChange={(e) => setCombineCorrectedUrl(e.target.value)}
                      placeholder="Merged Corrected Sheet"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  {selectedMasterCardIds.length > 0 && (
                    <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={deleteOriginalsAfterCombine}
                        onChange={(e) => setDeleteOriginalsAfterCombine(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      Remove the {selectedMasterCardIds.length} selected source Master Card(s) after combining
                    </label>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      <CheckSquare className="h-3.5 w-3.5" />
                      {saving ? 'Creating Master Card...' : 'Create Combined Master Card'}
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadCombinedIntoForm}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Load into Editor Form
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form to Add / Update Exam Blueprint Card */}
        <form
          onSubmit={handleSaveCard}
          className="lg:col-span-4 h-fit rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5 asan-card-hover"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              {editingId ? 'Edit Exam Master Card' : 'Add Exam Master Card'}
            </h3>
            <span className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-700 dark:text-blue-400">
              {editingId
                ? cards.find((c) => c.id === editingId)?.paperCode
                : previewPaperCode}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Subject</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Type (Row 3)</label>
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              >
                {EXAM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Date</label>
              <input
                type="date"
                required
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 text-xs tabular-nums focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Time</label>
              <input
                type="time"
                value={examTime}
                onChange={(e) => setExamTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 text-xs tabular-nums focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Scored (Opt)
              </label>
              <input
                type="number"
                step="any"
                value={marksScored}
                onChange={(e) => setMarksScored(e.target.value)}
                placeholder="—"
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 text-xs tabular-nums focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Total Marks</label>
              <input
                type="number"
                required
                min={1}
                value={totalMarks}
                onChange={(e) => setTotalMarks(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 text-xs tabular-nums focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Percentage</label>
              <div className="mt-1 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                {computedPercentage}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
              Syllabus Chapters (comma-separated · count = {parsedSyllabus.length}, hex{' '}
              {Math.min(255, parsedSyllabus.length).toString(16).toUpperCase().padStart(2, '0')})
            </label>
            <textarea
              rows={2}
              value={syllabusText}
              onChange={(e) => setSyllabusText(e.target.value)}
              placeholder="Kinematics, Laws of Motion, Work & Energy"
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-2">
            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              Col 4 Links (Optional)
            </div>
            <input
              type="text"
              value={questionPaperUrl}
              onChange={(e) => setQuestionPaperUrl(e.target.value)}
              placeholder="Question Paper URL or Ref"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
            <input
              type="text"
              value={answerSheetUrl}
              onChange={(e) => setAnswerSheetUrl(e.target.value)}
              placeholder="Answer Sheet URL or Ref"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
            <input
              type="text"
              value={correctedAnswerSheetUrl}
              onChange={(e) => setCorrectedAnswerSheetUrl(e.target.value)}
              placeholder="Corrected Answer Sheet URL (Optional)"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : editingId ? 'Update Exam Card' : 'Add Exam Card'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {/* 3x4 Exam Blueprint Cards List */}
        <div className="lg:col-span-8 space-y-4">
          {selectedCombineKeys.length >= 2 && !combineOpen && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-4 py-2.5">
              <span className="text-xs font-medium text-blue-900 dark:text-blue-200">
                {selectedCombineKeys.length} exams selected for combining into a Master Card.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCombineKeys([])}
                  className="rounded-md border border-blue-200 dark:border-blue-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setCombineOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
                >
                  <Layers className="h-3 w-3" />
                  Combine Selected ({selectedCombineKeys.length})
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-xs text-slate-500 dark:text-slate-400 asan-card-hover">
              Loading Exam Master cards...
            </div>
          ) : cards.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-xs text-slate-500 dark:text-slate-400 asan-card-hover">
              No Exam Master cards yet. Create one on the left, combine existing Exam Ledger/Calendar tests above, or pull from your &ldquo;master&rdquo; Google Sheet (&ldquo;test_dates&rdquo; tab).
            </div>
          ) : (
            cards.map((card) => {
              const cardKey = `card:${card.id}`;
              const isSelectedForCombine = selectedCombineKeys.includes(cardKey);
              const pct =
                card.marksScored !== null &&
                card.marksScored !== undefined &&
                card.totalMarks > 0
                  ? `${((card.marksScored / card.totalMarks) * 100).toFixed(1)}%`
                  : card.percentage || 'Pending';

              const renderCellValue = (val: string, label: string) => {
                if (!val) return <span className="text-slate-400 dark:text-slate-500">—</span>;
                if (val.startsWith('http://') || val.startsWith('https://')) {
                  return (
                    <a
                      href={val}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      {label}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  );
                }
                return <span className="text-slate-800 dark:text-slate-200 break-all">{val}</span>;
              };

              return (
                <div
                  key={card.id}
                  className={`rounded-xl border overflow-hidden shadow-xs asan-card-hover transition-colors ${
                    isSelectedForCombine
                      ? 'border-blue-500 bg-blue-50/20 dark:bg-blue-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-900 dark:bg-blue-600 px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-white">
                        {card.paperCode}
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{card.subject}</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">· {card.examType}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <label
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer select-none transition-colors ${
                          isSelectedForCombine
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelectedForCombine}
                          onChange={() => toggleCombineSelection(cardKey)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        Combine
                      </label>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(card)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(card)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400"
                        aria-label={`Delete ${card.paperCode}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Exact 3-row x 4-col Matrix Blueprint */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse tabular-nums">
                      <thead>
                        <tr className="bg-slate-50/70 dark:bg-slate-800/40 text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-800">
                          <th className="px-3 py-1.5 font-semibold w-1/5">Col 1 · Marks</th>
                          <th className="px-3 py-1.5 font-semibold w-2/5">Col 2 · Schedule &amp; Syllabus</th>
                          <th className="px-3 py-1.5 font-semibold w-1/5">Col 3 · Identity &amp; Type</th>
                          <th className="px-3 py-1.5 font-semibold w-1/5">Col 4 · Papers (Opt)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {/* Row 1 */}
                        <tr>
                          <td className="px-3 py-2.5">
                            <div className="text-[10px] text-slate-400 dark:text-slate-500">Marks Scored</div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {card.marksScored !== null && card.marksScored !== undefined
                                ? card.marksScored
                                : '—'}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="text-[10px] text-slate-400 dark:text-slate-500">
                              Syllabus ({card.syllabus.length} chapters)
                            </div>
                            <div className="text-slate-800 dark:text-slate-200">
                              {card.syllabus.length > 0 ? card.syllabus.join(', ') : '—'}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="text-[10px] text-slate-400 dark:text-slate-500">Subject</div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100">{card.subject}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="text-[10px] text-slate-400 dark:text-slate-500">Question Paper</div>
                            <div>{renderCellValue(card.questionPaperUrl, 'Open QP')}</div>
                          </td>
                        </tr>
                        {/* Row 2 */}
                        <tr>
                          <td className="px-3 py-2.5">
                            <div className="text-[10px] text-slate-400 dark:text-slate-500">Total Marks</div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100">{card.totalMarks}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="text-[10px] text-slate-400 dark:text-slate-500">Exam Date</div>
                            <div className="font-medium text-slate-900 dark:text-slate-100">{card.examDate}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="text-[10px] text-slate-400 dark:text-slate-500">Paper Code</div>
                            <div className="font-mono font-bold text-blue-700 dark:text-blue-400">
                              {card.paperCode}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="text-[10px] text-slate-400 dark:text-slate-500">Answer Sheet</div>
                            <div>{renderCellValue(card.answerSheetUrl, 'Open Sheet')}</div>
                          </td>
                        </tr>
                        {/* Row 3 */}
                        <tr>
                          <td className="px-3 py-2.5">
                            <div className="text-[10px] text-slate-400 dark:text-slate-500">Percentage</div>
                            <div className="font-semibold text-emerald-700 dark:text-emerald-400">{pct}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="text-[10px] text-slate-400 dark:text-slate-500">Time</div>
                            <div className="font-medium text-slate-900 dark:text-slate-100">{card.examTime || '09:00'}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="text-[10px] text-slate-400 dark:text-slate-500">Type (Row 3)</div>
                            <div className="font-medium text-slate-900 dark:text-slate-100">{card.examType}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="text-[10px] text-slate-400 dark:text-slate-500">Corrected Sheet</div>
                            <div>
                              {renderCellValue(card.correctedAnswerSheetUrl, 'Open Corrected')}
                            </div>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Exam Master Card?"
        description={`Delete card ${deleteTarget?.paperCode} (${deleteTarget?.subject} on ${deleteTarget?.examDate})?`}
        confirmLabel="Delete Forever"
        destructive
        busy={saving}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
