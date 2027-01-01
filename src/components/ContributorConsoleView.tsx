import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Beaker,
  CalendarClock,
  ChevronRight,
  Code2,
  Download,
  FileImage,
  FileText,
  FlaskConical,
  Folder,
  FolderPlus,
  FolderUp,
  HelpCircle,
  LayoutDashboard,
  Microscope,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sigma,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ObservationArrowDiagram, ObservationArrowEditor } from './ObservationArrowBuilder';
import { useSuperNav } from '../context/SuperNavContext';
import {
  apiFetch,
  apiPublicFetch,
  downloadContributorFile,
  uploadContributorFileBinary,
} from '../lib/api';
import {
  BOARD_EXAM_PRESETS,
  BUILTIN_BOARD_SUBJECT_TEMPLATES,
  CHEM_INPUT_OPTIONS,
  EMPTY_CONTRIBUTOR_MODULES_BUNDLE,
  deleteContributorModuleItem,
  evaluateChemObservationRules,
  fetchPublicContributorModules,
  formatChemInputLabel,
  normalizeBoardExamKey,
  resolveEffectiveSubjectsForBoardAndClass,
  saveContributorModuleItem,
  type ChemMediumRequirement,
  type ChemObservationRule,
  type ChemOperationFunction,
  type ChemThermalEffect,
  type ComputerTestCase,
  type ContributorChemPractical,
  type ContributorComputerLabProblem,
  type ContributorModuleKind,
  type ContributorModuleSectionId,
  type ContributorModulesBundle,
  type ContributorPhysicsExperiment,
  type ContributorPracticePrompt,
  type ContributorQuestionBankItem,
  type ContributorSyllabusPack,
  type PhysicsApparatusTarget,
  type PhysicsExpectedReading,
} from '../lib/contributorModules';
import { resolveImmutableUserUid } from '../lib/masterFolderLayout';
import type {
  ContributorFileItem,
  ContributorFolderItem,
  FormulaEquationItem,
  FormulaSymbolDef,
} from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { INITIAL_SYLLABUS_CATALOG } from './exam-tracker/types';

const SECTION_IDS: readonly ContributorModuleSectionId[] = [
  'hub',
  'calculator-equations',
  'exam-syllabus',
  'chapter-concepts',
  'study-notes',
  'chem-observations',
  'chem-practicals',
  'physics-lab',
  'computer-lab',
  'practice-prompts',
  'questions-base',
];

function isValidSection(val: string | undefined): val is ContributorModuleSectionId {
  return Boolean(val && (SECTION_IDS as readonly string[]).includes(val));
}

function classifyFileKind(fileName: string, mimeType: string): 'pdf' | 'word' | 'image' | 'other' {
  const lowerName = fileName.toLowerCase();
  const lowerMime = (mimeType || '').toLowerCase();
  if (lowerMime.includes('pdf') || lowerName.endsWith('.pdf')) return 'pdf';
  if (
    lowerMime.includes('word') ||
    lowerMime.includes('msword') ||
    lowerMime.includes('wordprocessingml') ||
    lowerName.endsWith('.doc') ||
    lowerName.endsWith('.docx')
  ) {
    return 'word';
  }
  if (
    lowerMime.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|svg|bmp)$/i.test(lowerName)
  ) {
    return 'image';
  }
  return 'other';
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const PHYSICS_APPARATUS_LABELS: Record<PhysicsApparatusTarget, { name: string; defaultParam: string; defaultVal: number }> = {
  vernier: { name: 'Vernier Callipers', defaultParam: 'Specimen Width / Diameter (mm)', defaultVal: 12.4 },
  screw_gauge: { name: 'Screw Gauge (Micrometer)', defaultParam: 'Wire Thickness (mm)', defaultVal: 2.34 },
  spherometer: { name: 'Spherometer', defaultParam: 'Sagitta / Lens Curvature (mm)', defaultVal: 2.8 },
  pendulum: { name: 'Simple Pendulum', defaultParam: 'Effective Length L (m)', defaultVal: 1.25 },
  hookes_law: { name: "Hooke's Law Apparatus", defaultParam: 'Spring Constant k (N/m)', defaultVal: 35 },
  stokes_law: { name: "Stokes' Law & Viscosity", defaultParam: 'Steel Ball Radius r (mm)', defaultVal: 3.0 },
  resonance_tube: { name: 'Acoustic Resonance Tube', defaultParam: 'Tuning Fork Frequency (Hz)', defaultVal: 512 },
};

export const ContributorConsoleView: React.FC = () => {
  const {
    dbUser,
    isApprovedContributor,
    isRealApprovedContributor,
    isDevAccount,
    refreshProfile,
    error: authError,
  } = useAuth();
  const contributorUidKey = dbUser ? resolveImmutableUserUid(dbUser) : 'UID';

  const { subViewByApp, setAppSubView } = useSuperNav();
  const superContribSub = subViewByApp['contributor-console'];
  const [activeSection, setActiveSection] = useState<ContributorModuleSectionId>(() =>
    isValidSection(superContribSub) ? superContribSub : 'hub'
  );

  useEffect(() => {
    if (isValidSection(superContribSub)) {
      setActiveSection(superContribSub);
    }
  }, [superContribSub]);

  const navigateSection = (sec: ContributorModuleSectionId) => {
    setActiveSection(sec);
    setAppSubView('contributor-console', sec, { triggerAction: false });
    setError(null);
    setNotice(null);
  };

  // --- Shared Workspace Alerts ---
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);

  // --- Modular Bundles + Formulas ---
  const [modulesBundle, setModulesBundle] = useState<ContributorModulesBundle>(EMPTY_CONTRIBUTOR_MODULES_BUNDLE);
  const [formulas, setFormulas] = useState<FormulaEquationItem[]>([]);
  const [loadingModules, setLoadingModules] = useState(true);

  const loadAllModulesAndFormulas = useCallback(async () => {
    setLoadingModules(true);
    try {
      const [bundle, formulaList] = await Promise.all([
        fetchPublicContributorModules(),
        apiPublicFetch<FormulaEquationItem[]>('/api/formulas').catch(() => [] as FormulaEquationItem[]),
      ]);
      setModulesBundle(bundle);
      setFormulas(Array.isArray(formulaList) ? formulaList : []);
    } finally {
      setLoadingModules(false);
    }
  }, []);

  useEffect(() => {
    void loadAllModulesAndFormulas();
  }, [loadAllModulesAndFormulas]);

  // --- Study Material Notes (Original Nested Folder & AES-256-GCM Manager) ---
  const [folders, setFolders] = useState<ContributorFolderItem[]>([]);
  const [files, setFiles] = useState<ContributorFileItem[]>([]);
  const [sandboxMode, setSandboxMode] = useState(false);
  const [currentFolderId, setCurrentFolderId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'all' | 'pdf' | 'word' | 'image' | 'other'>('all');
  const [requestNote, setRequestNote] = useState('');
  const [requestingContributor, setRequestingContributor] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'folder' | 'file';
    id: number;
    label: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute('webkitdirectory', '');
      folderInputRef.current.setAttribute('directory', '');
    }
  }, [activeSection]);

  const SANDBOX_STORAGE_KEY = 'asan_dev_contrib_sandbox_v1';

  const readSandboxData = useCallback((): {
    folders: ContributorFolderItem[];
    files: ContributorFileItem[];
  } => {
    try {
      const raw = sessionStorage.getItem(SANDBOX_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          folders?: ContributorFolderItem[];
          files?: ContributorFileItem[];
        };
        if (Array.isArray(parsed.folders) && Array.isArray(parsed.files)) {
          return { folders: parsed.folders, files: parsed.files };
        }
      }
    } catch {
      // ignore
    }
    const now = new Date().toISOString();
    const initial = {
      folders: [
        {
          id: 1001,
          userId: dbUser?.id || 1,
          username: dbUser?.username || 'developer_test',
          name: 'Physics Notes (Sample)',
          parentId: null,
          path: 'Physics Notes (Sample)',
          driveFolderId: '',
          masterDriveFolderId: '',
          createdAt: now,
        },
      ],
      files: [
        {
          id: 2001,
          userId: dbUser?.id || 1,
          username: dbUser?.username || 'developer_test',
          folderId: 1001,
          folderPath: 'Physics Notes (Sample)',
          fileName: 'Mechanics_Kinematics_Summary.pdf',
          storedFileName: 'sandbox-mechanics-summary.pdf',
          mimeType: 'application/pdf',
          fileSizeBytes: 245760,
          driveFileId: '',
          driveWebLink: '',
          masterDriveFileId: '',
          masterDriveWebLink: '',
          createdAt: now,
        },
      ],
    };
    try {
      sessionStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(initial));
    } catch {
      // ignore
    }
    return initial;
  }, [dbUser?.id, dbUser?.username]);

  const writeSandboxData = useCallback(
    (nextFolders: ContributorFolderItem[], nextFiles: ContributorFileItem[]) => {
      try {
        sessionStorage.setItem(
          SANDBOX_STORAGE_KEY,
          JSON.stringify({ folders: nextFolders, files: nextFiles })
        );
      } catch {
        // ignore
      }
    },
    []
  );

  const loadWorkspace = useCallback(async () => {
    if (!isApprovedContributor) {
      setLoading(false);
      return;
    }
    if (isDevAccount && !isRealApprovedContributor) {
      const sb = readSandboxData();
      setSandboxMode(true);
      setFolders(sb.folders);
      setFiles(sb.files);
      setError(null);
      setLoading(false);
      return;
    }
    setSandboxMode(false);
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{
        folders: ContributorFolderItem[];
        files: ContributorFileItem[];
      }>('/api/contributor-console');
      setFolders(data.folders || []);
      setFiles(data.files || []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load Contributors Console';
      if (isDevAccount && /403|contributor|forbidden|approved/i.test(msg)) {
        const sb = readSandboxData();
        setSandboxMode(true);
        setFolders(sb.folders);
        setFiles(sb.files);
        setError(null);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, [isApprovedContributor, isDevAccount, isRealApprovedContributor, readSandboxData]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const currentFolder = useMemo(
    () => folders.find((f) => f.id === currentFolderId) || null,
    [folders, currentFolderId]
  );

  const breadcrumbs = useMemo(() => {
    const chain: ContributorFolderItem[] = [];
    let cursor = currentFolder;
    const seen = new Set<number>();
    while (cursor && !seen.has(cursor.id)) {
      seen.add(cursor.id);
      chain.unshift(cursor);
      const pid = cursor.parentId;
      cursor = pid ? folders.find((f) => f.id === pid) || null : null;
    }
    return chain;
  }, [currentFolder, folders]);

  const childFolders = useMemo(
    () => folders.filter((f) => (f.parentId ?? null) === currentFolderId),
    [folders, currentFolderId]
  );

  const childFiles = useMemo(() => {
    const inCurrent = files.filter((f) => (f.folderId ?? null) === currentFolderId);
    if (typeFilter === 'all') return inCurrent;
    return inCurrent.filter((f) => classifyFileKind(f.fileName, f.mimeType) === typeFilter);
  }, [files, currentFolderId, typeFilter]);

  const ensureFolderPathInDb = useCallback(
    async (
      segments: string[],
      localFolderCache: Map<string, ContributorFolderItem>,
      baseFolder: ContributorFolderItem | null
    ): Promise<ContributorFolderItem | null> => {
      let parent: ContributorFolderItem | null = baseFolder;
      for (const rawSeg of segments) {
        const seg = rawSeg.trim();
        if (!seg) continue;
        const fullPath = parent ? `${parent.path}/${seg}` : seg;
        const cached = localFolderCache.get(fullPath.toLowerCase());
        if (cached) {
          parent = cached;
          continue;
        }
        if (sandboxMode) {
          const created: ContributorFolderItem = {
            id: Date.now() + Math.floor(Math.random() * 10000),
            userId: dbUser?.id || 1,
            username: dbUser?.username || 'developer_test',
            name: seg,
            parentId: parent?.id ?? null,
            path: fullPath,
            driveFolderId: '',
            masterDriveFolderId: '',
            createdAt: new Date().toISOString(),
          };
          localFolderCache.set(fullPath.toLowerCase(), created);
          parent = created;
          continue;
        }
        const created = await apiFetch<ContributorFolderItem>('/api/contributor-console/folders', {
          method: 'POST',
          body: JSON.stringify({
            name: seg,
            parentId: parent?.id ?? null,
            path: fullPath,
          }),
        });
        localFolderCache.set(fullPath.toLowerCase(), created);
        parent = created;
      }
      return parent;
    },
    [dbUser?.id, dbUser?.username, sandboxMode]
  );

  const handleCreateSubfolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    setCreatingFolder(true);
    setError(null);
    setNotice(null);
    try {
      const folderPath = currentFolder ? `${currentFolder.path}/${trimmed}` : trimmed;
      if (sandboxMode) {
        const created: ContributorFolderItem = {
          id: Date.now() + Math.floor(Math.random() * 1000),
          userId: dbUser?.id || 1,
          username: dbUser?.username || 'developer_test',
          name: trimmed,
          parentId: currentFolderId,
          path: folderPath,
          driveFolderId: '',
          masterDriveFolderId: '',
          createdAt: new Date().toISOString(),
        };
        const nextFolders = [...folders, created];
        setFolders(nextFolders);
        writeSandboxData(nextFolders, files);
        setNewFolderName('');
        setNotice(`Sandbox subfolder "${trimmed}" created.`);
        return;
      }
      await apiFetch<ContributorFolderItem>('/api/contributor-console/folders', {
        method: 'POST',
        body: JSON.stringify({
          name: trimmed,
          parentId: currentFolderId,
          path: folderPath,
        }),
      });
      setNewFolderName('');
      setNotice(`Subfolder "${trimmed}" created.`);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create subfolder');
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const selected = Array.from(fileList);
    setError(null);
    setNotice(null);
    setBusyMessage(`Uploading ${selected.length} file(s)...`);

    try {
      const folderCache = new Map<string, ContributorFolderItem>();
      folders.forEach((f) => folderCache.set(f.path.toLowerCase(), f));

      if (sandboxMode) {
        const addedFolders: ContributorFolderItem[] = [];
        const addedFiles: ContributorFileItem[] = [];
        const knownIds = new Set(folders.map((f) => f.id));
        for (const file of selected) {
          const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || '';
          let targetFolder = currentFolder;
          if (rel && rel.includes('/')) {
            const parts = rel.split('/').filter(Boolean);
            parts.pop();
            if (parts.length > 0) {
              targetFolder = await ensureFolderPathInDb(parts, folderCache, currentFolder);
              for (const cached of folderCache.values()) {
                if (!knownIds.has(cached.id)) {
                  knownIds.add(cached.id);
                  addedFolders.push(cached);
                }
              }
            }
          }
          addedFiles.push({
            id: Date.now() + Math.floor(Math.random() * 100000),
            userId: dbUser?.id || 1,
            username: dbUser?.username || 'developer_test',
            folderId: targetFolder?.id ?? null,
            folderPath: targetFolder?.path || '',
            fileName: file.name,
            storedFileName: `sandbox-${file.name}`,
            mimeType: file.type || 'application/octet-stream',
            fileSizeBytes: file.size,
            driveFileId: '',
            driveWebLink: '',
            masterDriveFileId: '',
            masterDriveWebLink: '',
            createdAt: new Date().toISOString(),
          });
        }
        const nextFolders = [...folders, ...addedFolders];
        const nextFiles = [...files, ...addedFiles];
        setFolders(nextFolders);
        setFiles(nextFiles);
        writeSandboxData(nextFolders, nextFiles);
        setNotice(
          `Uploaded ${addedFiles.length} test file(s) into "${currentFolder?.path || 'Contributions Root'}" (Sandbox Mode).`
        );
        return;
      }

      let uploadedCount = 0;
      for (const file of selected) {
        const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || '';
        let targetFolder = currentFolder;
        if (rel && rel.includes('/')) {
          const parts = rel.split('/').filter(Boolean);
          parts.pop();
          if (parts.length > 0) {
            targetFolder = await ensureFolderPathInDb(parts, folderCache, currentFolder);
          }
        }
        await uploadContributorFileBinary(file, {
          folderId: targetFolder?.id ?? null,
          folderPath: targetFolder?.path || '',
        });
        uploadedCount += 1;
        setBusyMessage(`Uploaded ${uploadedCount} / ${selected.length} file(s)...`);
      }

      setNotice(
        `Uploaded ${uploadedCount} file(s) encrypted with AES-256-GCM into "${currentFolder?.path || 'Contributions Root'}".`
      );
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File upload failed');
    } finally {
      setBusyMessage(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (folderInputRef.current) folderInputRef.current.value = '';
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    setError(null);
    try {
      if (sandboxMode) {
        if (confirmDelete.kind === 'folder') {
          const target = folders.find((f) => f.id === confirmDelete.id);
          const prefix = target ? `${target.path}/` : '';
          const removedFolderIds = new Set(
            folders
              .filter(
                (f) =>
                  f.id === confirmDelete.id ||
                  (prefix && f.path.startsWith(prefix))
              )
              .map((f) => f.id)
          );
          const nextFolders = folders.filter((f) => !removedFolderIds.has(f.id));
          const nextFiles = files.filter((f) => f.folderId == null || !removedFolderIds.has(f.folderId));
          setFolders(nextFolders);
          setFiles(nextFiles);
          writeSandboxData(nextFolders, nextFiles);
          if (currentFolderId && removedFolderIds.has(currentFolderId)) {
            setCurrentFolderId(null);
          }
        } else {
          const nextFiles = files.filter((f) => f.id !== confirmDelete.id);
          setFiles(nextFiles);
          writeSandboxData(folders, nextFiles);
        }
        setNotice(`Deleted sandbox ${confirmDelete.kind} "${confirmDelete.label}".`);
        setConfirmDelete(null);
        return;
      }
      if (confirmDelete.kind === 'folder') {
        await apiFetch(`/api/contributor-console/folders/${confirmDelete.id}`, {
          method: 'DELETE',
        });
        if (currentFolderId === confirmDelete.id) {
          setCurrentFolderId(null);
        }
      } else {
        await apiFetch(`/api/contributor-console/files/${confirmDelete.id}`, {
          method: 'DELETE',
        });
      }
      setNotice(`Deleted ${confirmDelete.kind} "${confirmDelete.label}".`);
      setConfirmDelete(null);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleRequestAdminContributor = async () => {
    setRequestingContributor(true);
    setError(null);
    try {
      await apiFetch('/api/contributor/request', {
        method: 'POST',
        body: JSON.stringify({ message: requestNote.trim() }),
      });
      await refreshProfile();
      setNotice(
        'Contributor request sent! Admin / Super received your request via internal Tool Mail and Notification.'
      );
      setRequestNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send contributor request');
    } finally {
      setRequestingContributor(false);
    }
  };

  // --- Module 1: Calculator Equations Form State ---
  const [eqTitle, setEqTitle] = useState('');
  const [eqSubject, setEqSubject] = useState('Physics — Mechanics');
  const [eqCaseName, setEqCaseName] = useState('General');
  const [eqExpression, setEqExpression] = useState('');
  const [eqDescription, setEqDescription] = useState('');
  const [eqSymbols, setEqSymbols] = useState<FormulaSymbolDef[]>([
    { symbol: 'F', meaning: 'Force', unit: 'N' },
  ]);
  const [savingEq, setSavingEq] = useState(false);

  const handleCreateEquation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eqTitle.trim() || !eqExpression.trim()) {
      setError('Equation title and mathematical expression are required.');
      return;
    }
    setSavingEq(true);
    setError(null);
    setNotice(null);
    try {
      const cleanSymbols = eqSymbols.filter((s) => s.symbol.trim() && s.meaning.trim());
      await apiFetch<FormulaEquationItem>('/api/formulas', {
        method: 'POST',
        body: JSON.stringify({
          title: eqTitle.trim(),
          subject: eqSubject.trim() || 'General',
          caseName: eqCaseName.trim() || 'General',
          expression: eqExpression.trim(),
          description: eqDescription.trim(),
          symbols: cleanSymbols,
        }),
      });
      setEqTitle('');
      setEqExpression('');
      setEqDescription('');
      setNotice('Equation added to Formula & Specialized Calculators library.');
      window.dispatchEvent(new CustomEvent('asan-formulas-updated'));
      await loadAllModulesAndFormulas();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save equation');
    } finally {
      setSavingEq(false);
    }
  };

  const handleDeleteEquation = async (id: number) => {
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/formulas/${id}`, { method: 'DELETE' });
      setNotice('Equation removed.');
      window.dispatchEvent(new CustomEvent('asan-formulas-updated'));
      await loadAllModulesAndFormulas();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete equation');
    }
  };

  // --- Module 2: Exam Tracker Syllabus & Subject-List Packs State ---
  const [editingSylId, setEditingSylId] = useState<string | null>(null);
  const [sylEntryKind, setSylEntryKind] = useState<'chapters' | 'subject-list'>('chapters');
  const [sylBaseCatalogKey, setSylBaseCatalogKey] = useState<string | null>(null);
  const [sylMode, setSylMode] = useState<'replace' | 'append'>('replace');
  const [sylClassFilter, setSylClassFilter] = useState<'All' | '11' | '12' | 'other'>('All');
  const [sylTitle, setSylTitle] = useState('');
  const [sylBoard, setSylBoard] = useState<string>('CBSE(SUBJECTIVE)');
  const [sylSubject, setSylSubject] = useState('Physics');
  const [sylClass, setSylClass] = useState('11');
  const [sylChaptersRaw, setSylChaptersRaw] = useState('');
  const [sylSubjectsRaw, setSylSubjectsRaw] = useState('Physics\nChemistry\nMathematics');
  const [savingSyl, setSavingSyl] = useState(false);

  const startEditSyllabusPack = (pack: ContributorSyllabusPack) => {
    const kind = pack.entryKind === 'subject-list' ? 'subject-list' : 'chapters';
    setEditingSylId(pack.id);
    setSylEntryKind(kind);
    setSylBaseCatalogKey(pack.baseCatalogKey || null);
    setSylMode(pack.mode === 'append' ? 'append' : 'replace');
    setSylTitle(pack.title);
    setSylBoard(pack.boardOrExam || 'CBSE(SUBJECTIVE)');
    setSylSubject(pack.subject);
    setSylClass(pack.classLevel);
    if (kind === 'subject-list') {
      setSylSubjectsRaw((pack.subjectsList || []).join('\n'));
    } else {
      setSylChaptersRaw(pack.chapters.join('\n'));
    }
    setError(null);
    setNotice(
      kind === 'subject-list'
        ? `Editing subject list "${pack.title}". Modify subjects below and save changes.`
        : `Editing "${pack.title}". Modify chapters below and save changes.`
    );
  };

  const startEditBoardSubjectsTemplate = (tpl: {
    id: string;
    boardOrExam: string;
    classLevels: string[];
    subjects: string[];
    overridePack?: ContributorSyllabusPack | null;
  }) => {
    if (tpl.overridePack) {
      startEditSyllabusPack(tpl.overridePack);
      return;
    }
    const clsLabel = tpl.classLevels.join(', ');
    setEditingSylId(`subjlist-${tpl.id}`);
    setSylEntryKind('subject-list');
    setSylBaseCatalogKey(tpl.id);
    setSylMode('replace');
    setSylTitle(`${tpl.boardOrExam} · Class ${clsLabel} Subjects`);
    setSylBoard(tpl.boardOrExam);
    setSylSubject('All Subjects');
    setSylClass(clsLabel);
    setSylSubjectsRaw(tpl.subjects.join('\n'));
    setError(null);
    setNotice(`Loaded ${tpl.boardOrExam} (Class ${clsLabel}) subjects list for editing.`);
  };

  const startEditBuiltinSyllabus = (catalogKey: string, currentChapters: string[]) => {
    const [subject = 'Physics', classLevel = '11'] = catalogKey.split('::');
    const existing = modulesBundle.syllabusPacks.find(
      (p) =>
        p.entryKind !== 'subject-list' &&
        p.entryKind !== 'chapter-concepts' &&
        (p.baseCatalogKey === catalogKey ||
          p.id === `builtin-${catalogKey}` ||
          (p.subject === subject && p.classLevel === classLevel && p.mode !== 'append'))
    );
    if (existing) {
      startEditSyllabusPack(existing);
      return;
    }
    setEditingSylId(`builtin-${catalogKey}`);
    setSylEntryKind('chapters');
    setSylBaseCatalogKey(catalogKey);
    setSylMode('replace');
    setSylTitle(`${subject} Class ${classLevel} Syllabus`);
    setSylBoard('CBSE(SUBJECTIVE)');
    setSylSubject(subject);
    setSylClass(classLevel);
    setSylChaptersRaw(currentChapters.join('\n'));
    setError(null);
    setNotice(`Loaded pre-made Class ${classLevel} ${subject} chapters for editing.`);
  };

  const cancelEditSyllabus = () => {
    setEditingSylId(null);
    setSylEntryKind('chapters');
    setSylBaseCatalogKey(null);
    setSylMode('replace');
    setSylTitle('');
    setSylBoard('CBSE(SUBJECTIVE)');
    setSylSubject('Physics');
    setSylClass('11');
    setSylChaptersRaw('');
    setSylSubjectsRaw('Physics\nChemistry\nMathematics');
    setError(null);
    setNotice(null);
  };

  const boardSubjectTemplatesPreview = useMemo(() => {
    return BUILTIN_BOARD_SUBJECT_TEMPLATES.map((tpl) => {
      const targetKey = normalizeBoardExamKey(tpl.boardOrExam);
      const overridePack = modulesBundle.syllabusPacks.find(
        (p) =>
          p.entryKind === 'subject-list' &&
          p.mode !== 'append' &&
          (p.baseCatalogKey === tpl.id ||
            p.id === `subjlist-${tpl.id}` ||
            (normalizeBoardExamKey(p.boardOrExam) === targetKey &&
              tpl.classLevels.some((c) => p.classLevel.split(/[,\s/]+/).includes(c))))
      );
      const effectiveSubjects = overridePack?.subjectsList?.length
        ? overridePack.subjectsList
        : resolveEffectiveSubjectsForBoardAndClass(
            tpl.boardOrExam,
            tpl.classLevels,
            modulesBundle.syllabusPacks
          );
      return {
        ...tpl,
        subjects: effectiveSubjects,
        isCustomized: Boolean(overridePack),
        overridePack: overridePack || null,
      };
    });
  }, [modulesBundle.syllabusPacks]);

  const builtinSyllabiPreview = useMemo(() => {
    const entries = Object.entries(INITIAL_SYLLABUS_CATALOG).map(([catalogKey, baseChapters]) => {
      const [subject = '', classLevel = ''] = catalogKey.split('::');
      const replacePack = modulesBundle.syllabusPacks.find(
        (p) =>
          p.entryKind !== 'subject-list' &&
          p.entryKind !== 'chapter-concepts' &&
          p.mode !== 'append' &&
          (p.baseCatalogKey === catalogKey ||
            p.id === `builtin-${catalogKey}` ||
            (p.subject === subject && p.classLevel === classLevel))
      );
      let effective = replacePack ? [...replacePack.chapters] : [...baseChapters];
      const seen = new Set(effective.map((c) => c.trim().toLowerCase()));
      const appendPacks = modulesBundle.syllabusPacks.filter(
        (p) =>
          p.entryKind !== 'subject-list' &&
          p.entryKind !== 'chapter-concepts' &&
          p.mode === 'append' &&
          p.subject === subject &&
          p.classLevel === classLevel
      );
      for (const ap of appendPacks) {
        for (const ch of ap.chapters) {
          const clean = ch.trim();
          if (clean && !seen.has(clean.toLowerCase())) {
            seen.add(clean.toLowerCase());
            effective.push(clean);
          }
        }
      }
      return {
        catalogKey,
        subject,
        classLevel,
        chapters: effective,
        isCustomized: Boolean(replacePack || appendPacks.length > 0),
        overridePack: replacePack || null,
      };
    });

    entries.sort((a, b) => {
      const rank = (cls: string) => (cls === '11' ? 0 : cls === '12' ? 1 : 2);
      const rDiff = rank(a.classLevel) - rank(b.classLevel);
      if (rDiff !== 0) return rDiff;
      const nDiff = Number(b.classLevel) - Number(a.classLevel);
      if (Number.isFinite(nDiff) && nDiff !== 0) return nDiff;
      return a.subject.localeCompare(b.subject);
    });

    return entries.filter((item) => {
      if (sylClassFilter === '11') return item.classLevel === '11';
      if (sylClassFilter === '12') return item.classLevel === '12';
      if (sylClassFilter === 'other') return item.classLevel !== '11' && item.classLevel !== '12';
      return true;
    });
  }, [modulesBundle.syllabusPacks, sylClassFilter]);

  const handleSaveSyllabusPack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sylEntryKind === 'subject-list') {
      const subjectsList = sylSubjectsRaw
        .split(/[\r\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (!sylTitle.trim() || !sylBoard.trim() || subjectsList.length === 0) {
        setError('Subject list requires a title, exam board/type, and at least one subject.');
        return;
      }
      setSavingSyl(true);
      setError(null);
      setNotice(null);
      const wasEditing = Boolean(editingSylId);
      try {
        const pack: ContributorSyllabusPack = {
          id: editingSylId || `subjlist-${Date.now()}`,
          title: sylTitle.trim(),
          boardOrExam: sylBoard.trim(),
          subject: subjectsList[0] || 'All Subjects',
          classLevel: sylClass.trim() || '11',
          chapters: [],
          entryKind: 'subject-list',
          subjectsList,
          mode: sylMode,
          ...(sylBaseCatalogKey ? { baseCatalogKey: sylBaseCatalogKey } : {}),
          authorId: dbUser?.id,
          authorUsername: dbUser?.username || 'contributor',
          createdAt: new Date().toISOString(),
        };
        const updated = await saveContributorModuleItem('syllabusPacks', pack);
        setModulesBundle(updated);
        setEditingSylId(null);
        setSylBaseCatalogKey(null);
        setSylMode('replace');
        setSylTitle('');
        setNotice(
          wasEditing
            ? `Updated subject list "${pack.title}" (${subjectsList.length} subjects).`
            : `Published subject list "${pack.title}" (${subjectsList.length} subjects) to ExamTracker.`
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to save subject list pack');
      } finally {
        setSavingSyl(false);
      }
      return;
    }

    const chapters = sylChaptersRaw
      .split(/\r?\n/)
      .map((c) => c.trim())
      .filter(Boolean);
    if (!sylTitle.trim() || !sylSubject.trim() || chapters.length === 0) {
      setError('Syllabus Pack requires a title, subject, and at least one chapter.');
      return;
    }
    setSavingSyl(true);
    setError(null);
    setNotice(null);
    const wasEditing = Boolean(editingSylId);
    try {
      const pack: ContributorSyllabusPack = {
        id: editingSylId || `syl-${Date.now()}`,
        title: sylTitle.trim(),
        boardOrExam: sylBoard.trim() || 'CBSE(SUBJECTIVE)',
        subject: sylSubject.trim(),
        classLevel: sylClass.trim() || '11',
        chapters,
        entryKind: 'chapters',
        mode: sylMode,
        ...(sylBaseCatalogKey ? { baseCatalogKey: sylBaseCatalogKey } : {}),
        authorId: dbUser?.id,
        authorUsername: dbUser?.username || 'contributor',
        createdAt: new Date().toISOString(),
      };
      const updated = await saveContributorModuleItem('syllabusPacks', pack);
      setModulesBundle(updated);
      setEditingSylId(null);
      setSylBaseCatalogKey(null);
      setSylMode('replace');
      setSylTitle('');
      setSylChaptersRaw('');
      setNotice(
        wasEditing
          ? `Updated syllabus pack "${pack.title}" (${chapters.length} chapters).`
          : `Syllabus pack "${pack.title}" published to ExamLedger (${chapters.length} chapters).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save syllabus pack');
    } finally {
      setSavingSyl(false);
    }
  };

  // --- Module 2B: Chapter Concepts Packs State ---
  const [editingConceptPackId, setEditingConceptPackId] = useState<string | null>(null);
  const [conceptPackTitle, setConceptPackTitle] = useState('');
  const [conceptPackBoard, setConceptPackBoard] = useState<string>('CBSE(SUBJECTIVE)');
  const [conceptPackSubject, setConceptPackSubject] = useState('Physics');
  const [conceptPackClass, setConceptPackClass] = useState('11');
  const [conceptPackChapter, setConceptPackChapter] = useState('');
  const [conceptPackConceptsRaw, setConceptPackConceptsRaw] = useState('');
  const [savingConceptPack, setSavingConceptPack] = useState(false);

  const chapterConceptPacks = useMemo(
    () => modulesBundle.syllabusPacks.filter((p) => p.entryKind === 'chapter-concepts'),
    [modulesBundle.syllabusPacks]
  );
  const syllabusAndSubjectPacks = useMemo(
    () => modulesBundle.syllabusPacks.filter((p) => p.entryKind !== 'chapter-concepts'),
    [modulesBundle.syllabusPacks]
  );

  const handleSaveConceptPack = async (e: React.FormEvent) => {
    e.preventDefault();
    const chapter = conceptPackChapter.trim();
    const concepts = conceptPackConceptsRaw
      .split(/[\r\n,]+/)
      .map((c) => c.trim())
      .filter(Boolean);
    if (!chapter || concepts.length === 0) {
      setError('Enter a chapter name and at least one concept.');
      return;
    }
    const title = conceptPackTitle.trim() || `${conceptPackSubject.trim() || 'General'} · ${chapter} Concepts`;
    setSavingConceptPack(true);
    setError(null);
    setNotice(null);
    const wasEditing = Boolean(editingConceptPackId);
    try {
      const pack: ContributorSyllabusPack = {
        id: editingConceptPackId || `concepts-${Date.now()}`,
        title,
        boardOrExam: conceptPackBoard.trim() || 'CBSE(SUBJECTIVE)',
        subject: conceptPackSubject.trim() || 'Physics',
        classLevel: conceptPackClass.trim() || '11',
        chapters: [chapter],
        entryKind: 'chapter-concepts',
        conceptEntries: [{ chapter, concepts }],
        mode: 'replace',
        authorId: dbUser?.id,
        authorUsername: dbUser?.username || 'contributor',
        createdAt: new Date().toISOString(),
      };
      const updated = await saveContributorModuleItem('syllabusPacks', pack);
      setModulesBundle(updated);
      setEditingConceptPackId(null);
      setConceptPackTitle('');
      setConceptPackChapter('');
      setConceptPackConceptsRaw('');
      setNotice(
        wasEditing
          ? `Updated concept list for "${chapter}" (${concepts.length} concepts).`
          : `Published ${concepts.length} concept(s) under "${chapter}" to ExamTracker & StudyPulse.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save chapter concepts pack');
    } finally {
      setSavingConceptPack(false);
    }
  };

  const startEditConceptPack = (pack: ContributorSyllabusPack) => {
    const first = pack.conceptEntries?.[0];
    setEditingConceptPackId(pack.id);
    setConceptPackTitle(pack.title);
    setConceptPackBoard(pack.boardOrExam || 'CBSE(SUBJECTIVE)');
    setConceptPackSubject(pack.subject || 'Physics');
    setConceptPackClass(pack.classLevel || '11');
    setConceptPackChapter(first?.chapter || pack.chapters[0] || '');
    setConceptPackConceptsRaw((first?.concepts || []).join('\n'));
    setError(null);
    setNotice(`Editing concepts for "${first?.chapter || pack.title}".`);
  };

  // --- Module 4: Chemistry Lab Observation Tables State ---
  const [chemTitle, setChemTitle] = useState('');
  const [chemInputA, setChemInputA] = useState('cuso4');
  const [chemInputB, setChemInputB] = useState('nh4oh');
  const [chemOp, setChemOp] = useState<ChemOperationFunction>('mix');
  const [chemMedium, setChemMedium] = useState<ChemMediumRequirement>('aqueous');
  const [chemLiquidColor, setChemLiquidColor] = useState('#1e3a8a');
  const [chemPpt, setChemPpt] = useState('');
  const [chemPptColor, setChemPptColor] = useState('#93c5fd');
  const [chemGas, setChemGas] = useState('');
  const [chemThermal, setChemThermal] = useState<ChemThermalEffect>('none');
  const [chemEquation, setChemEquation] = useState('');
  const [chemObsLog, setChemObsLog] = useState('');
  const [chemPriority, setChemPriority] = useState(20);
  const [chemHeatNeeded, setChemHeatNeeded] = useState(false);
  const [chemWaterNeeded, setChemWaterNeeded] = useState(true);
  const [chemOutputName, setChemOutputName] = useState('');
  const [chemResidueColor, setChemResidueColor] = useState('#e2e8f0');
  const [chemGasColor, setChemGasColor] = useState('#cbd5e1');
  const [chemIsPptFormed, setChemIsPptFormed] = useState(false);
  const [chemIsGasEvolved, setChemIsGasEvolved] = useState(false);
  const [chemIsBubbleShow, setChemIsBubbleShow] = useState(false);
  const [savingChem, setSavingChem] = useState(false);

  // Live Rule Tester
  const [testInputA, setTestInputA] = useState('cuso4');
  const [testInputB, setTestInputB] = useState('nh4oh');
  const [testWater, setTestWater] = useState(true);
  const [testHeat, setTestHeat] = useState(false);

  const groupedChemOptions = useMemo(() => {
    const groups = new Map<string, typeof CHEM_INPUT_OPTIONS>();
    CHEM_INPUT_OPTIONS.forEach((opt) => {
      const list = groups.get(opt.group) || [];
      list.push(opt);
      groups.set(opt.group, list);
    });
    return Array.from(groups.entries());
  }, []);

  const liveChemPreview = useMemo(() => {
    const reagents: string[] = [];
    let indicator: string | null = null;
    if (testInputB !== 'none' && testInputB !== 'any' && testInputB !== 'water') {
      if (['phenolphthalein', 'methyl_orange', 'blue_litmus', 'red_litmus'].includes(testInputB)) {
        indicator = testInputB;
      } else {
        reagents.push(testInputB);
      }
    }
    return evaluateChemObservationRules(modulesBundle.chemRules, {
      saltId: testInputA,
      waterMl: testWater ? 10 : 0,
      reagents,
      indicator,
      isHeating: testHeat,
    });
  }, [modulesBundle.chemRules, testHeat, testInputA, testInputB, testWater]);

  const handleSaveChemRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chemTitle.trim() || !chemInputA) {
      setError('Rule title and Input A are required.');
      return;
    }
    setSavingChem(true);
    setError(null);
    setNotice(null);
    try {
      const rule: ChemObservationRule = {
        id: `chem-${Date.now()}`,
        title: chemTitle.trim(),
        inputA: chemInputA,
        inputB: chemInputB,
        operationFunction: chemOp,
        mediumRequirement: chemMedium,
        outputEffect: {
          liquidColor: chemLiquidColor || '#38bdf8',
          precipitate: chemPpt.trim(),
          precipitateColor: chemPptColor || '#ffffff',
          gas: chemGas.trim(),
          thermalEffect: chemThermal,
          chemicalEquation: chemEquation.trim(),
          observationLog:
            chemObsLog.trim() ||
            `${chemTitle.trim()}: ${formatChemInputLabel(chemInputA)} + ${formatChemInputLabel(chemInputB)}`,
          heatNeeded: chemHeatNeeded,
          waterNeeded: chemWaterNeeded,
          outputName: chemOutputName.trim() || chemTitle.trim(),
          outputColor: chemLiquidColor || '#38bdf8',
          isPptFormed: chemIsPptFormed || Boolean(chemPpt.trim()),
          isGasEvolved: chemIsGasEvolved || Boolean(chemGas.trim()),
          colorOfResidue: chemResidueColor || '#e2e8f0',
          colorOfLiquid: chemLiquidColor || '#38bdf8',
          colorOfGasEvolved: chemGasColor || '#cbd5e1',
          isBubbleShow: chemIsBubbleShow,
        },
        priority: Math.max(0, Math.min(100, Number(chemPriority) || 20)),
        authorId: dbUser?.id,
        authorUsername: dbUser?.username || 'contributor',
        createdAt: new Date().toISOString(),
      };
      const updated = await saveContributorModuleItem('chemRules', rule);
      setModulesBundle(updated);
      setChemTitle('');
      setChemPpt('');
      setChemGas('');
      setChemEquation('');
      setChemObsLog('');
      setNotice(`Observation rule "${rule.title}" synced to Virtual Chemistry Lab.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save Chemistry rule');
    } finally {
      setSavingChem(false);
    }
  };

  // --- Module 5: Physics Lab Practicals State ---
  const [physTitle, setPhysTitle] = useState('');
  const [physApparatus, setPhysApparatus] = useState<PhysicsApparatusTarget>('vernier');
  const [physAim, setPhysAim] = useState('');
  const [physMarks, setPhysMarks] = useState<number>(8);
  const [physStepsRaw, setPhysStepsRaw] = useState('');
  const [physParamLabel, setPhysParamLabel] = useState(PHYSICS_APPARATUS_LABELS.vernier.defaultParam);
  const [physParamVal, setPhysParamVal] = useState<number>(PHYSICS_APPARATUS_LABELS.vernier.defaultVal);
  const [physZeroError, setPhysZeroError] = useState<string>('');
  const [physFormula, setPhysFormula] = useState('');
  const [physObsNote, setPhysObsNote] = useState('');
  const [physReadings, setPhysReadings] = useState<PhysicsExpectedReading[]>([
    { label: 'Mean Diameter / Reading', value: 12.4, unit: 'mm' },
  ]);
  const [savingPhys, setSavingPhys] = useState(false);

  const handleSavePhysicsExp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!physTitle.trim() || !physAim.trim()) {
      setError('Physics practical title and aim are required.');
      return;
    }
    setSavingPhys(true);
    setError(null);
    setNotice(null);
    try {
      const zeParsed = physZeroError.trim() !== '' ? Number(physZeroError) : undefined;
      const steps = physStepsRaw
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      const expectedReadings = physReadings.filter((r) => r.label.trim() && Number.isFinite(r.value));
      const exp: ContributorPhysicsExperiment = {
        id: `phys-${Date.now()}`,
        title: physTitle.trim(),
        apparatusId: physApparatus,
        aim: physAim.trim(),
        marks: Math.max(1, Math.min(100, Math.round(Number(physMarks) || 8))),
        ...(steps.length > 0 ? { steps } : {}),
        specimenParamLabel: physParamLabel.trim() || PHYSICS_APPARATUS_LABELS[physApparatus].defaultParam,
        specimenValue: Number.isFinite(physParamVal) ? physParamVal : 1,
        ...(zeParsed !== undefined && Number.isFinite(zeParsed) ? { zeroErrorMm: zeParsed } : {}),
        formulaHint: physFormula.trim(),
        expectedObservationNote: physObsNote.trim(),
        ...(expectedReadings.length > 0 ? { expectedReadings } : {}),
        authorId: dbUser?.id,
        authorUsername: dbUser?.username || 'contributor',
        createdAt: new Date().toISOString(),
      };
      const updated = await saveContributorModuleItem('physicsExps', exp);
      setModulesBundle(updated);
      setPhysTitle('');
      setPhysAim('');
      setPhysStepsRaw('');
      setPhysFormula('');
      setPhysObsNote('');
      setPhysZeroError('');
      setNotice(`Physics practical "${exp.title}" synced to Virtual Physics Lab & Exam Mode.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save Physics practical');
    } finally {
      setSavingPhys(false);
    }
  };

  // --- Module 6: Computer Lab Problems State ---
  const [compTitle, setCompTitle] = useState('');
  const [compClassName, setCompClassName] = useState('PrimeCheck');
  const [compLang, setCompLang] = useState<'java' | 'python' | 'qbasic'>('java');
  const [compArch, setCompArch] = useState<'single' | 'multi_separate' | 'inheritance' | 'method_helper'>('single');
  const [compMarks, setCompMarks] = useState<number>(15);
  const [compQText, setCompQText] = useState('');
  const [compNotes, setCompNotes] = useState('');
  const [compCode, setCompCode] = useState('');
  const [compSampleIn, setCompSampleIn] = useState('');
  const [compExpOut, setCompExpOut] = useState('');
  const [compTestCases, setCompTestCases] = useState<ComputerTestCase[]>([
    { label: 'Test Case 1', input: '', expectedOutput: '' },
    { label: 'Test Case 2', input: '', expectedOutput: '' },
    { label: 'Test Case 3', input: '', expectedOutput: '' },
  ]);
  const [savingComp, setSavingComp] = useState(false);

  const handleSaveComputerProblem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compTitle.trim() || !compQText.trim()) {
      setError('Problem title and question statement are required.');
      return;
    }
    setSavingComp(true);
    setError(null);
    setNotice(null);
    try {
      const cleanCases = compTestCases
        .map((tc, i) => ({
          label: tc.label.trim() || `Test Case ${i + 1}`,
          input: tc.input.trim(),
          expectedOutput: tc.expectedOutput.trim(),
        }))
        .filter((tc) => tc.input !== '' || tc.expectedOutput !== '');
      const prob: ContributorComputerLabProblem = {
        id: `comp-${Date.now()}`,
        title: compTitle.trim(),
        className: compClassName.trim() || 'ProgramUnit',
        language: compLang,
        architecture: compArch,
        marks: Math.max(1, Math.min(100, Math.round(Number(compMarks) || 15))),
        questionText: compQText.trim(),
        questionNotes: compNotes.trim(),
        starterCode: compCode.trim(),
        sampleInputText: compSampleIn.trim(),
        expectedOutputSummary: compExpOut.trim(),
        ...(cleanCases.length > 0 ? { testCases: cleanCases } : {}),
        authorId: dbUser?.id,
        authorUsername: dbUser?.username || 'contributor',
        createdAt: new Date().toISOString(),
      };
      const updated = await saveContributorModuleItem('computerProblems', prob);
      setModulesBundle(updated);
      setCompTitle('');
      setCompQText('');
      setCompNotes('');
      setCompCode('');
      setCompSampleIn('');
      setCompExpOut('');
      setCompTestCases([
        { label: 'Test Case 1', input: '', expectedOutput: '' },
        { label: 'Test Case 2', input: '', expectedOutput: '' },
        { label: 'Test Case 3', input: '', expectedOutput: '' },
      ]);
      setNotice(`Computer Lab problem "${prob.title}" synced to Computer Lab IDE & Exam Pool.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save Computer Lab problem');
    } finally {
      setSavingComp(false);
    }
  };

  // --- Module 8: Chemistry Exam Practicals (Titration & Salt Analysis) ---
  const [cpTitle, setCpTitle] = useState('');
  const [cpKind, setCpKind] = useState<ContributorChemPractical['kind']>('titration');
  const [cpMarks, setCpMarks] = useState<number>(10);
  const [cpAim, setCpAim] = useState('');
  const [cpStepsRaw, setCpStepsRaw] = useState('');
  const [cpTitreMl, setCpTitreMl] = useState<string>('23.5');
  const [cpSaltId, setCpSaltId] = useState<string>('c10');
  const [cpRadicals, setCpRadicals] = useState<string>('Cu²⁺, SO₄²⁻');
  const [cpReadings, setCpReadings] = useState<PhysicsExpectedReading[]>([
    { label: 'Concordant Titre Volume', value: 23.5, unit: 'mL' },
    { label: 'Molarity of Unknown', value: 0.05, unit: 'M' },
  ]);
  const [savingCp, setSavingCp] = useState(false);

  const handleSaveChemPractical = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cpTitle.trim() || !cpAim.trim()) {
      setError('Chemistry exam practical requires a title and aim.');
      return;
    }
    setSavingCp(true);
    setError(null);
    setNotice(null);
    try {
      const steps = cpStepsRaw
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      const readings = cpReadings.filter((r) => r.label.trim() && Number.isFinite(r.value));
      const titreVal = cpKind === 'titration' && cpTitreMl.trim() !== '' ? Number(cpTitreMl) : undefined;
      const item: ContributorChemPractical = {
        id: `cprac-${Date.now()}`,
        title: cpTitle.trim(),
        kind: cpKind,
        marks: Math.max(1, Math.min(100, Math.round(Number(cpMarks) || 10))),
        aim: cpAim.trim(),
        steps,
        ...(titreVal !== undefined && Number.isFinite(titreVal) ? { concordantTitreMl: titreVal } : {}),
        ...(cpKind === 'salt_analysis' && cpSaltId ? { expectedSaltId: cpSaltId } : {}),
        ...(cpKind === 'salt_analysis' && cpRadicals.trim() ? { expectedRadicals: cpRadicals.trim() } : {}),
        expectedReadings: readings,
        authorId: dbUser?.id,
        authorUsername: dbUser?.username || 'contributor',
        createdAt: new Date().toISOString(),
      };
      const updated = await saveContributorModuleItem('chemPracticals', item);
      setModulesBundle(updated);
      setCpTitle('');
      setCpAim('');
      setCpStepsRaw('');
      setNotice(`Chemistry Exam Practical "${item.title}" published for Chemistry Exam Mode.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save Chemistry exam practical');
    } finally {
      setSavingCp(false);
    }
  };

  // --- Module 9: Lab Practice Mode Objective Prompts ---
  const [ppLab, setPpLab] = useState<ContributorPracticePrompt['lab']>('physics');
  const [ppType, setPpType] = useState<ContributorPracticePrompt['promptType']>('numeric');
  const [ppTopic, setPpTopic] = useState('');
  const [ppMarks, setPpMarks] = useState<number>(2);
  const [ppQuestion, setPpQuestion] = useState('');
  const [ppApparatus, setPpApparatus] = useState<PhysicsApparatusTarget>('vernier');
  const [ppSpecVal, setPpSpecVal] = useState<string>('14.6');
  const [ppZeroErr, setPpZeroErr] = useState<string>('0');
  const [ppOptionsRaw, setPpOptionsRaw] = useState('');
  const [ppCorrect, setPpCorrect] = useState('');
  const [ppTolPct, setPpTolPct] = useState<number>(2);
  const [ppExplanation, setPpExplanation] = useState('');
  const [savingPp, setSavingPp] = useState(false);

  const handleSavePracticePrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ppQuestion.trim() || !ppCorrect.trim()) {
      setError('Practice prompt requires a question and correct answer.');
      return;
    }
    setSavingPp(true);
    setError(null);
    setNotice(null);
    try {
      const options =
        ppType === 'mcq'
          ? ppOptionsRaw
              .split(/\r?\n/)
              .map((o) => o.trim())
              .filter(Boolean)
          : [];
      const specNum = ppLab === 'physics' && ppSpecVal.trim() !== '' ? Number(ppSpecVal) : undefined;
      const zeNum = ppLab === 'physics' && ppZeroErr.trim() !== '' ? Number(ppZeroErr) : undefined;
      const prompt: ContributorPracticePrompt = {
        id: `ppr-${Date.now()}`,
        lab: ppLab,
        promptType: ppType,
        topic: ppTopic.trim() || 'Reading & Objective Drill',
        marks: Math.max(1, Math.min(20, Math.round(Number(ppMarks) || 2))),
        questionText: ppQuestion.trim(),
        ...(ppLab === 'physics' ? { apparatusId: ppApparatus } : {}),
        ...(specNum !== undefined && Number.isFinite(specNum) ? { specimenValue: specNum } : {}),
        ...(zeNum !== undefined && Number.isFinite(zeNum) ? { zeroErrorMm: zeNum } : {}),
        ...(options.length > 0 ? { options } : {}),
        correctAnswer: ppCorrect.trim(),
        ...(ppType === 'numeric' ? { tolerancePct: Math.max(0, Math.min(25, Number(ppTolPct) || 2)) } : {}),
        explanation: ppExplanation.trim(),
        authorId: dbUser?.id,
        authorUsername: dbUser?.username || 'contributor',
        createdAt: new Date().toISOString(),
      };
      const updated = await saveContributorModuleItem('practicePrompts', prompt);
      setModulesBundle(updated);
      setPpTopic('');
      setPpQuestion('');
      setPpOptionsRaw('');
      setPpCorrect('');
      setPpExplanation('');
      setNotice(`Practice Mode prompt saved for ${ppLab.toUpperCase()} Lab.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save practice prompt');
    } finally {
      setSavingPp(false);
    }
  };

  // --- Module 7: Questions Base (One Question At A Time · Under Development) ---
  const [qbCategory, setQbCategory] = useState<ContributorQuestionBankItem['labCategory']>('Chemistry Lab');
  const [qbDiff, setQbDiff] = useState<ContributorQuestionBankItem['difficulty']>('Medium');
  const [qbMarks, setQbMarks] = useState<number>(5);
  const [qbTopic, setQbTopic] = useState('');
  const [qbText, setQbText] = useState('');
  const [qbKey, setQbKey] = useState('');
  const [savingQb, setSavingQb] = useState(false);

  const handleSaveSingleQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qbText.trim()) {
      setError('Enter the question statement before submitting.');
      return;
    }
    setSavingQb(true);
    setError(null);
    setNotice(null);
    try {
      const item: ContributorQuestionBankItem = {
        id: `qb-${Date.now()}`,
        labCategory: qbCategory,
        difficulty: qbDiff,
        marks: Math.max(1, Math.min(100, Number(qbMarks) || 5)),
        topicTag: qbTopic.trim() || 'Lab Practice',
        questionText: qbText.trim(),
        markingKeyOrAnswer: qbKey.trim(),
        authorId: dbUser?.id,
        authorUsername: dbUser?.username || 'contributor',
        createdAt: new Date().toISOString(),
      };
      const updated = await saveContributorModuleItem('questionBank', item);
      setModulesBundle(updated);
      setQbTopic('');
      setQbText('');
      setQbKey('');
      setNotice('Single question saved to Questions Base staging bank (vNext preview).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save question');
    } finally {
      setSavingQb(false);
    }
  };

  const handleDeleteModuleEntry = async (
    kind: ContributorModuleKind,
    id: string,
    label: string
  ) => {
    setError(null);
    setNotice(null);
    try {
      const updated = await deleteContributorModuleItem(kind, id);
      setModulesBundle(updated);
      setNotice(`Deleted "${label}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete item');
    }
  };

  const canDeleteAuthorEntry = (authorId?: number) => {
    if (dbUser?.role === 'admin' || dbUser?.role === 'super') return true;
    if (authorId === undefined || authorId === 0) return false;
    return dbUser?.id === authorId;
  };

  if (!isApprovedContributor) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 asan-card-hover">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400">
              <FolderUp className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Contributors&apos; Console
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Requires an approved Contributor Tag to author equations, syllabus packs, lab observation tables, practicals, and study material folders.
              </p>
            </div>
          </div>

          {dbUser?.contributorRequested ? (
            <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 p-4 text-sm text-amber-800 dark:text-amber-300">
              Your Contributor Tag request is pending Admin / Super review. You will receive Tool Mail and a red contributor glow badge once approved.
            </div>
          ) : (
            <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Request Admin for Contributor Tag (sends Tool Mail to Admin &amp; Super)
              </label>
              <textarea
                rows={3}
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                placeholder="Briefly mention the equations, syllabus packs, lab modules, or notes you plan to contribute..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleRequestAdminContributor}
                disabled={requestingContributor}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {requestingContributor ? 'Sending Request...' : 'Request Admin for Contributor Tag'}
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              {notice}
            </div>
          )}
        </div>
      </div>
    );
  }

  const HUB_CARDS: {
    id: ContributorModuleSectionId;
    title: string;
    targetApp: string;
    description: string;
    countLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
    badge?: string;
  }[] = [
    {
      id: 'calculator-equations',
      title: 'Calculator Equations',
      targetApp: 'Specialized & Formula Calculators',
      description: 'Define algebraic, physics, or chemistry formulas with typed symbols and units.',
      countLabel: `${formulas.length} Equation(s)`,
      icon: Sigma,
      accent: 'text-blue-600 dark:text-cyan-400 bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-900/60',
    },
    {
      id: 'exam-syllabus',
      title: 'Exam Syllabus Packs',
      targetApp: 'ExamLedger Tracker',
      description: 'Publish structured board/exam chapter lists synced directly into ExamLedger.',
      countLabel: `${syllabusAndSubjectPacks.length} Pack(s)`,
      icon: CalendarClock,
      accent: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-900/60',
    },
    {
      id: 'chapter-concepts',
      title: 'Chapter Concepts',
      targetApp: 'Exam Tracker & StudyPulse',
      description: 'Define sub-chapter concepts so mistake tracking and StudyPulse pinpoint exact weak areas.',
      countLabel: `${chapterConceptPacks.length} Set(s)`,
      icon: Sparkles,
      accent: 'text-fuchsia-600 dark:text-fuchsia-400 bg-fuchsia-50 dark:bg-fuchsia-950/50 border-fuchsia-200 dark:border-fuchsia-900/60',
    },
    {
      id: 'study-notes',
      title: 'Study Material Notes',
      targetApp: 'Master Resource Pool',
      description: 'Upload PDFs, Word docs, images, and full folders with AES-256-GCM encryption.',
      countLabel: `${folders.length} Folders · ${files.length} Files`,
      icon: FolderUp,
      accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900/60',
    },
    {
      id: 'chem-observations',
      title: 'Chemistry Observation Tables',
      targetApp: 'Virtual Chemistry Lab',
      description: 'Objective Input A + Input B + Operation -> Output Effect rules for wet & dry tests.',
      countLabel: `${modulesBundle.chemRules.length} Rule(s)`,
      icon: FlaskConical,
      accent: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50 border-cyan-200 dark:border-cyan-900/60',
    },
    {
      id: 'chem-practicals',
      title: 'Chemistry Exam Practicals',
      targetApp: 'Chemistry Exam Mode',
      description: 'Author compulsory Titration & Salt Analysis exam questions with target titre & answer keys.',
      countLabel: `${modulesBundle.chemPracticals.length} Paper(s)`,
      icon: Beaker,
      accent: 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-900/60',
    },
    {
      id: 'physics-lab',
      title: 'Physics Lab Practicals',
      targetApp: 'Virtual Physics Lab',
      description: 'Publish apparatus specs, QP steps, zero-error cases & ±2% answer keys for Exam Mode.',
      countLabel: `${modulesBundle.physicsExps.length} Practical(s)`,
      icon: Microscope,
      accent: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900/60',
    },
    {
      id: 'computer-lab',
      title: 'Computer Lab Problems',
      targetApp: 'Computer Lab',
      description: 'Author ISC coding problems with 3–5 automated test cases for Exam & Learning modes.',
      countLabel: `${modulesBundle.computerProblems.length} Problem(s)`,
      icon: Code2,
      accent: 'text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/50 border-violet-200 dark:border-violet-900/60',
    },
    {
      id: 'practice-prompts',
      title: 'Lab Practice Prompts',
      targetApp: 'Practice Mode (All Labs)',
      description: 'Add objective prompts (e.g., find Vernier MSR, titration endpoint, code trace) for Practice Mode.',
      countLabel: `${modulesBundle.practicePrompts.length} Prompt(s)`,
      icon: Sparkles,
      accent: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-900/60',
    },
    {
      id: 'questions-base',
      title: 'Questions Base',
      targetApp: 'Lab Practice Staging',
      description: 'Add one lab practice question at a time for future question paper workflows.',
      countLabel: `${modulesBundle.questionBank.length} Question(s)`,
      icon: HelpCircle,
      accent: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-900/60',
      badge: 'Staging Bank',
    },
  ];

  const inputCls =
    'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none';

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="asan-tool-top-card rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 asan-card-hover">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                Contributors&apos; Console · Modular Hub
              </h2>
              <span className="rounded border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/50 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:text-red-300">
                @{dbUser?.username || 'contributor'}
              </span>
              <span className="rounded border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                v1.13 Studio
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Contribute equations, ExamLedger syllabus packs, encrypted Study Notes, Chemistry observation rules, Physics practicals, Computer Lab problems, and Questions Base entries.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeSection !== 'hub' && (
              <button
                type="button"
                onClick={() => navigateSection('hub')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                All Hub Cards
              </button>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              UID: {contributorUidKey}
            </span>
            <button
              type="button"
              onClick={() => {
                void loadWorkspace();
                void loadAllModulesAndFormulas();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingModules ? 'animate-spin' : ''}`} />
              Sync
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 dark:border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => navigateSection('hub')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              activeSection === 'hub'
                ? 'bg-slate-900 dark:bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            Hub
          </button>
          {HUB_CARDS.map((card) => {
            const Icon = card.icon;
            const isActive = activeSection === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => navigateSection(card.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'bg-slate-900 dark:bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {card.title}
              </button>
            );
          })}
        </div>

        {sandboxMode && (
          <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-200">
            Sandbox Contributor Workspace active — file folder operations in Study Notes are isolated in browser session storage for testing.
          </div>
        )}
        {busyMessage && (
          <div className="rounded-lg border border-blue-200 dark:border-blue-800/70 bg-blue-50 dark:bg-blue-950/40 px-3.5 py-2 text-xs font-medium text-blue-700 dark:text-blue-300">
            {busyMessage}
          </div>
        )}
        {(error || authError) && (
          <div className="rounded-lg border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 px-3.5 py-2 text-xs text-red-700 dark:text-red-300">
            {error || authError}
          </div>
        )}
        {notice && (
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            {notice}
          </div>
        )}
      </div>

      {/* SECTION 0: 7-CARD HUB OVERVIEW */}
      {activeSection === 'hub' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {HUB_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => navigateSection(card.id)}
                className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 hover:border-blue-400 dark:hover:border-blue-600 transition-all asan-card-hover flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${card.accent}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                        {card.countLabel}
                      </span>
                      {card.badge && (
                        <span className="rounded-md border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                          {card.badge}
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-cyan-400 transition-colors">
                      {card.title}
                    </h3>
                    <div className="text-[11px] font-medium text-blue-600 dark:text-cyan-400 mt-0.5">
                      Syncs with {card.targetApp}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                      {card.description}
                    </p>
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>Open Contributor Module</span>
                  <ChevronRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* SECTION 1: CALCULATOR EQUATIONS */}
      {activeSection === 'calculator-equations' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateEquation}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
          >
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Add Equation to Specialized &amp; Formula Calculators
            </h3>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Equation Title</label>
              <input
                type="text"
                value={eqTitle}
                onChange={(e) => setEqTitle(e.target.value)}
                placeholder="e.g. Newton's Law of Gravitation"
                className={inputCls}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Subject</label>
                <input
                  type="text"
                  value={eqSubject}
                  onChange={(e) => setEqSubject(e.target.value)}
                  placeholder="Physics / Calculus / Algebra"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Topic / Case</label>
                <input
                  type="text"
                  value={eqCaseName}
                  onChange={(e) => setEqCaseName(e.target.value)}
                  placeholder="General"
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Expression</label>
              <input
                type="text"
                value={eqExpression}
                onChange={(e) => setEqExpression(e.target.value)}
                placeholder="e.g. F = G * m1 * m2 / r^2"
                className={`${inputCls} font-mono`}
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Notes / Applicability</label>
              <textarea
                rows={2}
                value={eqDescription}
                onChange={(e) => setEqDescription(e.target.value)}
                placeholder="Concise description of assumptions and applicability..."
                className={inputCls}
              />
            </div>
            <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Variables &amp; Units</span>
                <button
                  type="button"
                  onClick={() => setEqSymbols((p) => [...p, { symbol: '', meaning: '', unit: '' }])}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Plus className="h-3 w-3" /> Symbol
                </button>
              </div>
              {eqSymbols.map((sym, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    type="text"
                    value={sym.symbol}
                    onChange={(e) =>
                      setEqSymbols((prev) => prev.map((it, i) => (i === idx ? { ...it, symbol: e.target.value } : it)))
                    }
                    placeholder="Sym"
                    className={`${inputCls} col-span-3 font-mono`}
                  />
                  <input
                    type="text"
                    value={sym.meaning}
                    onChange={(e) =>
                      setEqSymbols((prev) => prev.map((it, i) => (i === idx ? { ...it, meaning: e.target.value } : it)))
                    }
                    placeholder="Meaning"
                    className={`${inputCls} col-span-5`}
                  />
                  <input
                    type="text"
                    value={sym.unit || ''}
                    onChange={(e) =>
                      setEqSymbols((prev) => prev.map((it, i) => (i === idx ? { ...it, unit: e.target.value } : it)))
                    }
                    placeholder="Unit"
                    className={`${inputCls} col-span-3`}
                  />
                  <button
                    type="button"
                    onClick={() => setEqSymbols((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 flex justify-center text-slate-400 hover:text-red-500"
                    title="Remove symbol"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="submit"
              disabled={savingEq}
              className="w-full rounded-lg bg-blue-600 hover:bg-blue-700 text-white py-2 text-xs font-bold disabled:opacity-60"
            >
              {savingEq ? 'Publishing Equation...' : 'Publish Equation'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Published Equations ({formulas.length})
            </h3>
            <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
              {formulas.length === 0 ? (
                <div className="text-xs text-slate-500 py-8 text-center">No equations saved yet.</div>
              ) : (
                formulas.map((f) => (
                  <div
                    key={f.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{f.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {f.subject} {f.caseName ? `· ${f.caseName}` : ''} · by @{f.authorUsername}
                        </div>
                      </div>
                      {canDeleteAuthorEntry(f.authorId) && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteEquation(f.id)}
                          className="rounded p-1 text-slate-400 hover:text-red-600"
                          title="Delete equation"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="font-mono text-xs rounded bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-blue-700 dark:text-cyan-300 border border-slate-200/70 dark:border-slate-800">
                      {f.expression}
                    </div>
                    {f.description && (
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">{f.description}</div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: EXAM TRACKER SYLLABUS & SUBJECT LIST PACKS */}
      {activeSection === 'exam-syllabus' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveSyllabusPack}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5 lg:sticky lg:top-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                {editingSylId
                  ? sylEntryKind === 'subject-list'
                    ? 'Edit Exam Subject List'
                    : 'Edit ExamLedger Syllabus Pack'
                  : sylEntryKind === 'subject-list'
                    ? 'Publish Board & Class Subjects List'
                    : 'Publish ExamLedger Syllabus Pack'}
              </h3>
              {editingSylId && (
                <button
                  type="button"
                  onClick={cancelEditSyllabus}
                  className="rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSylEntryKind('chapters')}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                  sylEntryKind === 'chapters'
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200'
                    : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                Chapters Pack
              </button>
              <button
                type="button"
                onClick={() => setSylEntryKind('subject-list')}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                  sylEntryKind === 'subject-list'
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200'
                    : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                Subjects List (Exam &amp; Class)
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {sylEntryKind === 'subject-list'
                ? 'Configure class- and exam-specific subjects (e.g., JEE -> PCM, NEET -> PCMB, ISC / CBSE / ICSE). ExamTracker auto-filters subject pickers by your rules.'
                : 'Publish board-specific chapter lists or click Edit Chapters on pre-made syllabi to update ExamTracker dropdowns.'}
            </p>
            {sylBaseCatalogKey && (
              <div className="rounded-lg border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/70 dark:bg-indigo-950/40 px-3 py-2 text-[11px] text-indigo-800 dark:text-indigo-200">
                Editing built-in preset: <strong>{sylBaseCatalogKey.replace('::', ' · Class ')}</strong>
              </div>
            )}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {sylEntryKind === 'subject-list' ? 'Subject Rule Title' : 'Pack Title'}
              </label>
              <input
                type="text"
                value={sylTitle}
                onChange={(e) => setSylTitle(e.target.value)}
                placeholder={
                  sylEntryKind === 'subject-list'
                    ? 'e.g. JEE Main PCM Subject List (Cl 11–12)'
                    : 'e.g. ISC Class 11 Physics Complete Pack'
                }
                className={inputCls}
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className={sylEntryKind === 'subject-list' ? 'sm:col-span-2' : ''}>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Board / Exam Type
                </label>
                <input
                  type="text"
                  list="contrib-board-presets"
                  value={sylBoard}
                  onChange={(e) => setSylBoard(e.target.value)}
                  className={inputCls}
                  required
                />
                <datalist id="contrib-board-presets">
                  {BOARD_EXAM_PRESETS.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </div>
              {sylEntryKind === 'chapters' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Subject</label>
                  <input
                    type="text"
                    value={sylSubject}
                    onChange={(e) => setSylSubject(e.target.value)}
                    placeholder="Physics"
                    className={inputCls}
                    required
                  />
                </div>
              )}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Class / Tier
                </label>
                <input
                  type="text"
                  value={sylClass}
                  onChange={(e) => setSylClass(e.target.value)}
                  placeholder="11 or 11, 12 or All"
                  className={inputCls}
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Update Mode</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSylMode('replace')}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                    sylMode === 'replace'
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200'
                      : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {sylEntryKind === 'subject-list' ? 'Replace Subject List' : 'Replace Chapter List'}
                </button>
                <button
                  type="button"
                  onClick={() => setSylMode('append')}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                    sylMode === 'append'
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200'
                      : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  Append to Existing
                </button>
              </div>
            </div>
            {sylEntryKind === 'subject-list' ? (
              <div className="space-y-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Subjects Allowed (one per line)
                </label>
                <textarea
                  rows={6}
                  value={sylSubjectsRaw}
                  onChange={(e) => setSylSubjectsRaw(e.target.value)}
                  placeholder={'Physics\nChemistry\nMathematics\nBiology'}
                  className={inputCls}
                  required
                />
                <div className="flex flex-wrap gap-1.5">
                  {(['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English', 'Computer Science', 'Economics', 'Science'] as const).map((subj) => {
                    const currentLines = sylSubjectsRaw.split(/[\r\n,]+/).map((s) => s.trim()).filter(Boolean);
                    const has = currentLines.some((s) => s.toLowerCase() === subj.toLowerCase());
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => {
                          const next = has
                            ? currentLines.filter((s) => s.toLowerCase() !== subj.toLowerCase())
                            : [...currentLines, subj];
                          setSylSubjectsRaw(next.join('\n'));
                        }}
                        className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                          has
                            ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {has ? '✓ ' : '+ '}
                        {subj}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Chapters / Units (one per line)
                </label>
                <textarea
                  rows={8}
                  value={sylChaptersRaw}
                  onChange={(e) => setSylChaptersRaw(e.target.value)}
                  placeholder={'Units & Dimensions\nKinematics 1D & 2D\nLaws of Motion\nWork, Energy & Power'}
                  className={inputCls}
                  required
                />
              </div>
            )}
            <button
              type="submit"
              disabled={savingSyl}
              className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white py-2 text-xs font-bold disabled:opacity-60"
            >
              {savingSyl
                ? editingSylId
                  ? 'Saving Changes...'
                  : 'Publishing...'
                : editingSylId
                  ? sylEntryKind === 'subject-list'
                    ? 'Save Subject List Changes'
                    : 'Save Syllabus Changes'
                  : sylEntryKind === 'subject-list'
                    ? 'Publish Subject List to ExamTracker'
                    : 'Publish Syllabus Pack'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Class &amp; Exam-Type Specific Subject Lists
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Controls which subjects appear for each exam paper &amp; class (e.g., JEE → PCM, NEET → PCMB, ISC / CBSE / ICSE).
                </p>
              </div>
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {boardSubjectTemplatesPreview.map((tpl) => (
                  <div
                    key={tpl.id}
                    className={`rounded-lg border p-3 space-y-2 ${
                      tpl.overridePack && editingSylId === tpl.overridePack.id
                        ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {tpl.boardOrExam}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          Classes: {tpl.classLevels.join(', ')}
                        </span>
                        {tpl.isCustomized && (
                          <span className="rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                            Customized
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => startEditBoardSubjectsTemplate(tpl)}
                        className="inline-flex items-center gap-1 rounded-md border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/60"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit Subjects
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {tpl.subjects.map((subj) => (
                        <span
                          key={`${tpl.id}-${subj}`}
                          className="rounded bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/70 px-2 py-0.5 text-[11px] text-slate-700 dark:text-slate-300"
                        >
                          {subj}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    Pre-Made App Syllabi (Class 11, Class 12 &amp; Others)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Edit built-in app chapter lists directly. Changes apply immediately in ExamLedger.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'All', label: 'All' },
                      { id: '11', label: 'Class 11' },
                      { id: '12', label: 'Class 12' },
                      { id: 'other', label: 'Classes 3–10' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSylClassFilter(f.id)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                        sylClassFilter === f.id
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {builtinSyllabiPreview.map((entry) => (
                  <div
                    key={entry.catalogKey}
                    className={`rounded-lg border p-3 space-y-2 transition-colors ${
                      sylBaseCatalogKey === entry.catalogKey ||
                      (editingSylId && entry.overridePack && editingSylId === entry.overridePack.id)
                        ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {entry.subject} · Class {entry.classLevel}
                        </span>
                        <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                          {entry.chapters.length} chapters
                        </span>
                        {entry.isCustomized && (
                          <span className="rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                            Customized
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => startEditBuiltinSyllabus(entry.catalogKey, entry.chapters)}
                        className="inline-flex items-center gap-1 rounded-md border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/60"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit Chapters
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {entry.chapters.map((ch, idx) => (
                        <span
                          key={`${entry.catalogKey}-${ch}-${idx}`}
                          className="rounded bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/70 px-2 py-0.5 text-[11px] text-slate-700 dark:text-slate-300"
                        >
                          {ch}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Published Syllabus &amp; Subject Packs ({syllabusAndSubjectPacks.length})
              </h3>
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {syllabusAndSubjectPacks.length === 0 ? (
                  <div className="text-xs text-slate-500 py-6 text-center">No syllabus packs published yet.</div>
                ) : (
                  syllabusAndSubjectPacks.map((pack) => (
                    <div
                      key={pack.id}
                      className={`rounded-lg border p-3.5 space-y-2 ${
                        editingSylId === pack.id
                          ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{pack.title}</span>
                            <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                              {pack.entryKind === 'subject-list' ? 'Subject List' : 'Chapters'} · {pack.mode === 'append' ? 'Append' : 'Replace'}
                            </span>
                            {pack.baseCatalogKey && (
                              <span className="rounded bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/70 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-200">
                                Built-in Edit
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {pack.boardOrExam} · {pack.entryKind === 'subject-list' ? `${(pack.subjectsList || []).length} subjects` : pack.subject} · Class {pack.classLevel} · by @{pack.authorUsername}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEditSyllabusPack(pack)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Edit pack"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                          {canDeleteAuthorEntry(pack.authorId) && (
                            <button
                              type="button"
                              onClick={() => {
                                if (editingSylId === pack.id) cancelEditSyllabus();
                                void handleDeleteModuleEntry('syllabusPacks', pack.id, pack.title);
                              }}
                              className="rounded p-1 text-slate-400 hover:text-red-600"
                              title="Delete pack"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(pack.entryKind === 'subject-list' ? pack.subjectsList || [] : pack.chapters).map((item, idx) => (
                          <span
                            key={`${item}-${idx}`}
                            className="rounded bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200/70 dark:border-indigo-900/60 px-2 py-0.5 text-[11px] text-indigo-800 dark:text-indigo-200"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2B: CHAPTER CONCEPTS FOR EXAM TRACKER & STUDYPULSE */}
      {activeSection === 'chapter-concepts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveConceptPack}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5 lg:sticky lg:top-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                {editingConceptPackId ? 'Edit Chapter Concepts' : 'Add Chapter Concepts'}
              </h3>
              {editingConceptPackId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingConceptPackId(null);
                    setConceptPackTitle('');
                    setConceptPackChapter('');
                    setConceptPackConceptsRaw('');
                  }}
                  className="rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Map granular concepts under each chapter. Students can pick these concepts when logging mistake areas in Exam Tracker, and StudyPulse boosts priority for weak concepts.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Board / Exam Type
                </label>
                <input
                  type="text"
                  list="contrib-board-presets-concepts"
                  value={conceptPackBoard}
                  onChange={(e) => setConceptPackBoard(e.target.value)}
                  className={inputCls}
                  required
                />
                <datalist id="contrib-board-presets-concepts">
                  {BOARD_EXAM_PRESETS.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Class
                </label>
                <input
                  type="text"
                  value={conceptPackClass}
                  onChange={(e) => setConceptPackClass(e.target.value)}
                  placeholder="11"
                  className={inputCls}
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  value={conceptPackSubject}
                  onChange={(e) => setConceptPackSubject(e.target.value)}
                  placeholder="Physics"
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Chapter Name
                </label>
                <input
                  type="text"
                  value={conceptPackChapter}
                  onChange={(e) => setConceptPackChapter(e.target.value)}
                  placeholder="e.g. Kinematics"
                  className={inputCls}
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Optional Set Title
              </label>
              <input
                type="text"
                value={conceptPackTitle}
                onChange={(e) => setConceptPackTitle(e.target.value)}
                placeholder="Defaults to Subject · Chapter Concepts"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Concepts in This Chapter (one per line or comma-separated)
              </label>
              <textarea
                rows={7}
                value={conceptPackConceptsRaw}
                onChange={(e) => setConceptPackConceptsRaw(e.target.value)}
                placeholder={'Relative Motion\nProjectile on Inclined Plane\nRiver-Boat Problem\nCalculus-based Kinematics'}
                className={inputCls}
                required
              />
            </div>
            <button
              type="submit"
              disabled={savingConceptPack}
              className="w-full rounded-lg bg-fuchsia-600 hover:bg-fuchsia-700 text-white py-2 text-xs font-bold disabled:opacity-60"
            >
              {savingConceptPack
                ? editingConceptPackId
                  ? 'Saving Changes...'
                  : 'Publishing...'
                : editingConceptPackId
                  ? 'Save Concept Changes'
                  : 'Publish Chapter Concepts'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Published Chapter Concept Sets ({chapterConceptPacks.length})
            </h3>
            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
              {chapterConceptPacks.length === 0 ? (
                <div className="text-xs text-slate-500 py-8 text-center">
                  No chapter concept sets published yet. Add one on the left to power granular mistake tracking.
                </div>
              ) : (
                chapterConceptPacks.map((pack) => (
                  <div
                    key={pack.id}
                    className={`rounded-lg border p-3.5 space-y-2 ${
                      editingConceptPackId === pack.id
                        ? 'border-fuchsia-500 bg-fuchsia-50/40 dark:bg-fuchsia-950/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {pack.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {pack.boardOrExam} · {pack.subject} · Class {pack.classLevel} · by @{pack.authorUsername}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditConceptPack(pack)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="h-3 w-3" />
                          Edit
                        </button>
                        {canDeleteAuthorEntry(pack.authorId) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (editingConceptPackId === pack.id) {
                                setEditingConceptPackId(null);
                              }
                              void handleDeleteModuleEntry('syllabusPacks', pack.id, pack.title);
                            }}
                            className="rounded p-1 text-slate-400 hover:text-red-600"
                            title="Delete concept set"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      {(pack.conceptEntries || []).map((ce, cIdx) => (
                        <div key={`${pack.id}-${ce.chapter}-${cIdx}`} className="text-[11px] space-y-1">
                          <div className="font-semibold text-slate-800 dark:text-slate-200">{ce.chapter}</div>
                          <div className="text-slate-600 dark:text-slate-400 leading-relaxed">
                            {ce.concepts.join(' · ')}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: STUDY MATERIAL NOTES (EXISTING ENCRYPTED FOLDER MANAGER) */}
      {activeSection === 'study-notes' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 asan-card-hover">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <nav className="flex flex-wrap items-center gap-1 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setCurrentFolderId(null)}
                  className={`rounded px-2 py-1 ${
                    currentFolderId === null
                      ? 'bg-slate-900 dark:bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Contributions Root ({dbUser?.username})
                </button>
                {breadcrumbs.map((bc) => (
                  <React.Fragment key={bc.id}>
                    <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                    <button
                      type="button"
                      onClick={() => setCurrentFolderId(bc.id)}
                      className={`rounded px-2 py-1 ${
                        currentFolderId === bc.id
                          ? 'bg-slate-900 dark:bg-blue-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {bc.name}
                    </button>
                  </React.Fragment>
                ))}
              </nav>

              <div className="flex flex-wrap items-center gap-1 border border-slate-200 dark:border-slate-700 rounded-lg p-0.5 text-xs">
                {(
                  [
                    ['all', 'All'],
                    ['pdf', 'PDFs'],
                    ['word', 'Word Docs'],
                    ['image', 'Images'],
                    ['other', 'Other'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTypeFilter(k)}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      typeFilter === k
                        ? 'bg-slate-900 dark:bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <form onSubmit={handleCreateSubfolder} className="lg:col-span-6 flex gap-2">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder={`New subfolder inside "${currentFolder?.name || 'Root'}"...`}
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={creatingFolder || !newFolderName.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
                >
                  <FolderPlus className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  Create Subfolder
                </button>
              </form>

              <div className="lg:col-span-6 flex flex-wrap items-center justify-end gap-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*"
                  onChange={(e) => void handleUploadFiles(e.target.files)}
                  className="hidden"
                />
                <input
                  ref={folderInputRef}
                  type="file"
                  multiple
                  onChange={(e) => void handleUploadFiles(e.target.files)}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={Boolean(busyMessage)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60"
                >
                  <Upload className="h-4 w-4" />
                  Upload PDFs / Docs / Images
                </button>
                <button
                  type="button"
                  onClick={() => folderInputRef.current?.click()}
                  disabled={Boolean(busyMessage)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  <FolderUp className="h-4 w-4" />
                  Upload Whole Folder
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 asan-card-hover">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Subfolders ({childFolders.length})
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Total folders: {folders.length} · Total files: {files.length}
              </span>
            </div>

            {loading ? (
              <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Loading contributor directory...
              </div>
            ) : childFolders.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                No subfolders inside this directory yet. Create one above or upload a whole folder!
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {childFolders.map((folder) => (
                  <div
                    key={folder.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-3 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-blue-50/30 dark:hover:bg-blue-950/20 transition-colors asan-card-hover"
                  >
                    <button
                      type="button"
                      onClick={() => setCurrentFolderId(folder.id)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <Folder className="h-5 w-5 text-amber-500 shrink-0" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {folder.name}
                        </div>
                        <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {folder.path}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({ kind: 'folder', id: folder.id, label: folder.name })
                      }
                      className="rounded p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400"
                      title="Delete folder"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Files in {currentFolder ? `"${currentFolder.name}"` : 'Contributions Root'} ({childFiles.length})
              </h3>

              {childFiles.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No files matching this filter in the current folder. Upload PDFs, Word documents (.doc/.docx), or images above.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                        <th className="py-2 pr-3 font-semibold">File</th>
                        <th className="py-2 pr-3 font-semibold">Type</th>
                        <th className="py-2 pr-3 font-semibold">Size</th>
                        <th className="py-2 pr-3 font-semibold">Master Pool Status</th>
                        <th className="py-2 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {childFiles.map((f) => {
                        const kind = classifyFileKind(f.fileName, f.mimeType);
                        return (
                          <tr key={f.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                            <td className="py-2.5 pr-3">
                              <div className="flex items-center gap-2">
                                {kind === 'image' ? (
                                  <FileImage className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                ) : (
                                  <FileText
                                    className={`h-4 w-4 shrink-0 ${
                                      kind === 'pdf'
                                        ? 'text-red-600 dark:text-red-400'
                                        : kind === 'word'
                                          ? 'text-blue-600 dark:text-blue-400'
                                          : 'text-slate-500 dark:text-slate-400'
                                    }`}
                                  />
                                )}
                                <span className="font-medium text-slate-900 dark:text-slate-100">{f.fileName}</span>
                              </div>
                            </td>
                            <td className="py-2.5 pr-3 uppercase text-slate-500 dark:text-slate-400">{kind}</td>
                            <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300 tabular-nums">
                              {formatBytes(f.fileSizeBytes)}
                            </td>
                            <td className="py-2.5 pr-3">
                              <span
                                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium ${
                                  f.masterDriveFileId
                                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                                }`}
                              >
                                {f.masterDriveFileId ? 'Encrypted · Master Synced' : 'Encrypted · In ASAN Pool'}
                              </span>
                            </td>
                            <td className="py-2.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (sandboxMode) {
                                      const blob = new Blob(
                                        [`Sandbox preview file: ${f.fileName}\nFolder: ${f.folderPath || 'Root'}\nSize: ${f.fileSizeBytes} bytes`],
                                        { type: 'text/plain;charset=utf-8' }
                                      );
                                      const url = URL.createObjectURL(blob);
                                      const a = document.createElement('a');
                                      a.href = url;
                                      a.download = f.fileName;
                                      a.click();
                                      URL.revokeObjectURL(url);
                                      return;
                                    }
                                    void downloadContributorFile(f.id, f.fileName);
                                  }}
                                  className="rounded border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  title="Download file"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDelete({ kind: 'file', id: f.id, label: f.fileName })
                                  }
                                  className="rounded border border-slate-200 dark:border-slate-700 p-1.5 text-slate-400 hover:border-red-200 dark:hover:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400"
                                  title="Delete file"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: CHEMISTRY LAB OBSERVATION TABLES (OBJECTIVE INPUT A + INPUT B + FUNCTION -> OUTPUT) */}
      {activeSection === 'chem-observations' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveChemRule}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
          >
            <div className="flex items-center gap-2">
              <Beaker className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Objective Observation Rule Builder
              </h3>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Define exact deterministic outputs when Input A + Input B undergo an operation in the Virtual Chemistry Lab.
            </p>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Rule Title</label>
              <input
                type="text"
                value={chemTitle}
                onChange={(e) => setChemTitle(e.target.value)}
                placeholder="e.g. Tetraamminecopper(II) Deep Blue Complex"
                className={inputCls}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Input A (Primary Sample / Acid)</label>
                <select value={chemInputA} onChange={(e) => setChemInputA(e.target.value)} className={inputCls}>
                  {groupedChemOptions.map(([grp, opts]) => (
                    <optgroup key={grp} label={grp}>
                      {opts.map((o) => (
                        <option key={o.id} value={o.id}>{o.label}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Input B (Reagent / Indicator)</label>
                <select value={chemInputB} onChange={(e) => setChemInputB(e.target.value)} className={inputCls}>
                  {groupedChemOptions.map(([grp, opts]) => (
                    <optgroup key={grp} label={grp}>
                      {opts.map((o) => (
                        <option key={o.id} value={o.id}>{o.label}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Operation Function</label>
                <select
                  value={chemOp}
                  onChange={(e) => setChemOp(e.target.value as ChemOperationFunction)}
                  className={inputCls}
                >
                  <option value="mix">Mix (Room Temp)</option>
                  <option value="heat">Dry / Direct Heat</option>
                  <option value="mix_and_heat">Mix + Heat</option>
                  <option value="dilute">Dilute with H₂O</option>
                  <option value="indicator_test">Indicator Test</option>
                  <option value="titrate">Titrate</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Medium</label>
                <select
                  value={chemMedium}
                  onChange={(e) => setChemMedium(e.target.value as ChemMediumRequirement)}
                  className={inputCls}
                >
                  <option value="any">Any Medium</option>
                  <option value="aqueous">Aqueous Only</option>
                  <option value="dry">Dry Solid Only</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Priority (0–100)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={chemPriority}
                  onChange={(e) => setChemPriority(Number(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3 space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wide text-cyan-700 dark:text-cyan-400">
                Visual Observation Arrow Builder (Input → Conditions → Output)
              </div>
              <ObservationArrowEditor
                showInputField={false}
                value={{
                  id: 'preview',
                  inputLabel: `${formatChemInputLabel(chemInputA)}${chemInputB !== 'none' ? ` + ${formatChemInputLabel(chemInputB)}` : ''}`,
                  heatNeeded: chemHeatNeeded,
                  waterNeeded: chemWaterNeeded,
                  outputName: chemOutputName,
                  outputColor: chemLiquidColor || '#38bdf8',
                  isPptFormed: chemIsPptFormed,
                  isGasEvolved: chemIsGasEvolved,
                  colorOfResidue: chemResidueColor || '#e2e8f0',
                  colorOfLiquid: chemLiquidColor || '#38bdf8',
                  colorOfGasEvolved: chemGasColor || '#cbd5e1',
                  isBubbleShow: chemIsBubbleShow,
                }}
                onChange={(next) => {
                  setChemHeatNeeded(next.heatNeeded);
                  setChemWaterNeeded(next.waterNeeded);
                  setChemOutputName(next.outputName);
                  setChemLiquidColor(next.colorOfLiquid || next.outputColor);
                  setChemResidueColor(next.colorOfResidue);
                  setChemGasColor(next.colorOfGasEvolved);
                  setChemIsPptFormed(next.isPptFormed);
                  setChemIsGasEvolved(next.isGasEvolved);
                  setChemIsBubbleShow(next.isBubbleShow);
                }}
              />
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">Solution Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={chemLiquidColor.startsWith('#') ? chemLiquidColor : '#1e3a8a'}
                      onChange={(e) => setChemLiquidColor(e.target.value)}
                      className="h-8 w-10 rounded cursor-pointer border border-slate-300 dark:border-slate-700"
                    />
                    <input
                      type="text"
                      value={chemLiquidColor}
                      onChange={(e) => setChemLiquidColor(e.target.value)}
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">Precipitate Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={chemPptColor.startsWith('#') ? chemPptColor : '#ffffff'}
                      onChange={(e) => setChemPptColor(e.target.value)}
                      className="h-8 w-10 rounded cursor-pointer border border-slate-300 dark:border-slate-700"
                    />
                    <input
                      type="text"
                      value={chemPptColor}
                      onChange={(e) => setChemPptColor(e.target.value)}
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">Precipitate Formed</label>
                  <input
                    type="text"
                    value={chemPpt}
                    onChange={(e) => setChemPpt(e.target.value)}
                    placeholder="e.g. Pale Blue Cu(OH)2 -> Deep Blue"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">Gas Evolved</label>
                  <input
                    type="text"
                    value={chemGas}
                    onChange={(e) => setChemGas(e.target.value)}
                    placeholder="e.g. NH3 / CO2 / H2S"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">Thermal Effect</label>
                  <select
                    value={chemThermal}
                    onChange={(e) => setChemThermal(e.target.value as ChemThermalEffect)}
                    className={inputCls}
                  >
                    <option value="none">None / Neutral</option>
                    <option value="exothermic">Exothermic (Heats Up)</option>
                    <option value="endothermic">Endothermic (Cools)</option>
                    <option value="sublimation">Sublimation</option>
                    <option value="boil_fumes">Dense Boiling Fumes</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">Balanced Equation</label>
                  <input
                    type="text"
                    value={chemEquation}
                    onChange={(e) => setChemEquation(e.target.value)}
                    placeholder="Cu²⁺ + 4NH₃ → [Cu(NH₃)₄]²⁺"
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">Observation Log Text</label>
                <textarea
                  rows={2}
                  value={chemObsLog}
                  onChange={(e) => setChemObsLog(e.target.value)}
                  placeholder="Describe visible precipitate solubility, odor, and confirmation inference..."
                  className={inputCls}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingChem}
              className="w-full rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white py-2 text-xs font-bold disabled:opacity-60"
            >
              {savingChem ? 'Saving Observation Rule...' : 'Save Observation Table Rule'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {/* Live Rule Evaluation Sandbox */}
            <div className="rounded-xl border border-cyan-200 dark:border-cyan-900/60 bg-cyan-50/40 dark:bg-cyan-950/20 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                  Live Observation Engine Simulator
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Verifies rule matching priority used in Chemistry Lab
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                <select value={testInputA} onChange={(e) => setTestInputA(e.target.value)} className={inputCls}>
                  {CHEM_INPUT_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>{o.label}</option>
                  ))}
                </select>
                <select value={testInputB} onChange={(e) => setTestInputB(e.target.value)} className={inputCls}>
                  {CHEM_INPUT_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>{o.label}</option>
                  ))}
                </select>
                <label className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 cursor-pointer">
                  <input type="checkbox" checked={testWater} onChange={(e) => setTestWater(e.target.checked)} />
                  <span>Aqueous (H₂O)</span>
                </label>
                <label className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 cursor-pointer">
                  <input type="checkbox" checked={testHeat} onChange={(e) => setTestHeat(e.target.checked)} />
                  <span>Bunsen Heat</span>
                </label>
              </div>
              {liveChemPreview.matchedRule ? (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      Matched Rule: {liveChemPreview.matchedRule.title}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">
                      {liveChemPreview.observations[0]}
                    </div>
                  </div>
                  <div
                    className="h-9 w-9 rounded-lg border border-slate-300 dark:border-slate-700 shrink-0"
                    style={{ backgroundColor: liveChemPreview.matchedRule.outputEffect.liquidColor }}
                    title="Output Solution Color"
                  />
                </div>
              ) : (
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  No custom contributor rule matched this test combination (Chemistry Lab falls back to built-in reactions).
                </div>
              )}
            </div>

            {/* Saved Observation Rules Table */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Chemistry Observation Rules ({modulesBundle.chemRules.length})
              </h3>
              <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
                {modulesBundle.chemRules.length === 0 ? (
                  <div className="text-xs text-slate-500 py-8 text-center">No observation rules contributed yet.</div>
                ) : (
                  modulesBundle.chemRules.map((rule) => (
                    <div
                      key={rule.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-4 w-4 rounded border border-slate-300 dark:border-slate-700 shrink-0"
                            style={{ backgroundColor: rule.outputEffect.liquidColor }}
                          />
                          <div>
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{rule.title}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {formatChemInputLabel(rule.inputA)} + {formatChemInputLabel(rule.inputB)} ·{' '}
                              <span className="uppercase">{rule.operationFunction}</span> · {rule.mediumRequirement} · by @{rule.authorUsername}
                            </div>
                          </div>
                        </div>
                        {canDeleteAuthorEntry(rule.authorId) && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteModuleEntry('chemRules', rule.id, rule.title)}
                            className="rounded p-1 text-slate-400 hover:text-red-600"
                            title="Delete rule"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <ObservationArrowDiagram
                        compact
                        data={{
                          id: rule.id,
                          inputLabel: `${formatChemInputLabel(rule.inputA)}${rule.inputB && rule.inputB !== 'none' ? ` + ${formatChemInputLabel(rule.inputB)}` : ''}`,
                          heatNeeded: Boolean(rule.outputEffect.heatNeeded ?? (rule.operationFunction === 'heat' || rule.operationFunction === 'mix_and_heat')),
                          waterNeeded: Boolean(rule.outputEffect.waterNeeded ?? (rule.mediumRequirement === 'aqueous' || rule.operationFunction === 'dilute')),
                          outputName: rule.outputEffect.outputName || rule.outputEffect.precipitate || rule.title,
                          outputColor: rule.outputEffect.outputColor || rule.outputEffect.liquidColor || '#38bdf8',
                          isPptFormed: Boolean(rule.outputEffect.isPptFormed ?? rule.outputEffect.precipitate),
                          isGasEvolved: Boolean(rule.outputEffect.isGasEvolved ?? rule.outputEffect.gas),
                          colorOfResidue: rule.outputEffect.colorOfResidue || rule.outputEffect.precipitateColor || '#e2e8f0',
                          colorOfLiquid: rule.outputEffect.colorOfLiquid || rule.outputEffect.liquidColor || '#38bdf8',
                          colorOfGasEvolved: rule.outputEffect.colorOfGasEvolved || '#cbd5e1',
                          isBubbleShow: Boolean(rule.outputEffect.isBubbleShow),
                        }}
                      />
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                        <div>Ppt: {rule.outputEffect.precipitate || 'None'}</div>
                        <div>Gas: {rule.outputEffect.gas || 'None'}</div>
                        <div>Thermal: {rule.outputEffect.thermalEffect}</div>
                      </div>
                      {rule.outputEffect.chemicalEquation && (
                        <div className="font-mono text-[11px] text-cyan-700 dark:text-cyan-300 bg-cyan-50/70 dark:bg-cyan-950/30 px-2 py-1 rounded">
                          {rule.outputEffect.chemicalEquation}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4B: CHEMISTRY EXAM PRACTICALS */}
      {activeSection === 'chem-practicals' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveChemPractical}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Add Chemistry Exam Practical (Titration / Salt Analysis)
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Practical Kind</label>
                <select
                  value={cpKind}
                  onChange={(e) => setCpKind(e.target.value as ContributorChemPractical['kind'])}
                  className={inputCls}
                >
                  <option value="titration">Volumetric Titration</option>
                  <option value="salt_analysis">Qualitative Salt Analysis</option>
                  <option value="general">General Chemistry Practical</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Marks</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={cpMarks}
                  onChange={(e) => setCpMarks(Number(e.target.value) || 10)}
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Practical Title</label>
              <input
                type="text"
                value={cpTitle}
                onChange={(e) => setCpTitle(e.target.value)}
                placeholder="e.g. KMnO₄ vs Oxalic Acid Redox Titration"
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Aim / Question Stem</label>
              <textarea
                rows={2}
                value={cpAim}
                onChange={(e) => setCpAim(e.target.value)}
                placeholder="Determine the strength of KMnO₄ solution by titrating against 0.05 M oxalic acid..."
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Question Paper Sub-Steps (one per line)
              </label>
              <textarea
                rows={3}
                value={cpStepsRaw}
                onChange={(e) => setCpStepsRaw(e.target.value)}
                placeholder={'Pipette out 20 mL of standard solution.\nTitrate until two consecutive concordant readings are obtained.\nCalculate molarity and percentage purity.'}
                className={inputCls}
              />
            </div>
            {cpKind === 'titration' && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Target Concordant Titre Volume (mL)
                </label>
                <input
                  type="number"
                  step="0.05"
                  value={cpTitreMl}
                  onChange={(e) => setCpTitreMl(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
            )}
            {cpKind === 'salt_analysis' && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Sample ID</label>
                  <select value={cpSaltId} onChange={(e) => setCpSaltId(e.target.value)} className={inputCls}>
                    <option value="c10">Unknown Salt C-10</option>
                    <option value="c11">Unknown Salt C-11</option>
                    <option value="c12">Unknown Salt C-12</option>
                    <option value="c13">Unknown Salt C-13</option>
                    <option value="cuso4">Copper Sulfate</option>
                    <option value="feso4">Iron(II) Sulfate</option>
                    <option value="pbno32">Lead(II) Nitrate</option>
                    <option value="znso4">Zinc Sulfate</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Expected Radicals</label>
                  <input
                    type="text"
                    value={cpRadicals}
                    onChange={(e) => setCpRadicals(e.target.value)}
                    placeholder="Cu²⁺, SO₄²⁻"
                    className={inputCls}
                  />
                </div>
              </div>
            )}

            <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Answer Key Expected Values (±2% Graded)
                </span>
                <button
                  type="button"
                  onClick={() => setCpReadings((p) => [...p, { label: '', value: 0, unit: '' }])}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Plus className="h-3 w-3" /> Add Key
                </button>
              </div>
              {cpReadings.map((rk, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    type="text"
                    value={rk.label}
                    onChange={(e) =>
                      setCpReadings((prev) => prev.map((it, i) => (i === idx ? { ...it, label: e.target.value } : it)))
                    }
                    placeholder="Label"
                    className={`${inputCls} col-span-5`}
                  />
                  <input
                    type="number"
                    step="any"
                    value={rk.value}
                    onChange={(e) =>
                      setCpReadings((prev) => prev.map((it, i) => (i === idx ? { ...it, value: Number(e.target.value) || 0 } : it)))
                    }
                    placeholder="Value"
                    className={`${inputCls} col-span-4 font-mono`}
                  />
                  <input
                    type="text"
                    value={rk.unit}
                    onChange={(e) =>
                      setCpReadings((prev) => prev.map((it, i) => (i === idx ? { ...it, unit: e.target.value } : it)))
                    }
                    placeholder="Unit"
                    className={`${inputCls} col-span-2 font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setCpReadings((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 flex justify-center text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={savingCp}
              className="w-full rounded-lg bg-teal-600 hover:bg-teal-700 text-white py-2 text-xs font-bold disabled:opacity-60"
            >
              {savingCp ? 'Saving Chemistry Practical...' : 'Publish Chemistry Exam Practical'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Published Chemistry Exam Practicals ({modulesBundle.chemPracticals.length})
            </h3>
            <div className="space-y-2.5 max-h-[580px] overflow-y-auto pr-1">
              {modulesBundle.chemPracticals.length === 0 ? (
                <div className="text-xs text-slate-500 py-8 text-center">No Chemistry exam practicals published yet.</div>
              ) : (
                modulesBundle.chemPracticals.map((cp) => (
                  <div key={cp.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{cp.title}</div>
                        <div className="text-[11px] font-mono text-teal-700 dark:text-teal-300">
                          {cp.kind.toUpperCase()} · [{cp.marks} marks] · by @{cp.authorUsername}
                        </div>
                      </div>
                      {canDeleteAuthorEntry(cp.authorId) && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteModuleEntry('chemPracticals', cp.id, cp.title)}
                          className="rounded p-1 text-slate-400 hover:text-red-600"
                          title="Delete practical"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">{cp.aim}</div>
                    <div className="flex flex-wrap gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {cp.concordantTitreMl !== undefined && <span>Concordant Titre: {cp.concordantTitreMl} mL</span>}
                      {cp.expectedRadicals && <span>Radicals: {cp.expectedRadicals}</span>}
                      {cp.expectedReadings.map((r, i) => (
                        <span key={i}>Key: {r.label} = {r.value} {r.unit}</span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 5: PHYSICS LAB PRACTICALS */}
      {activeSection === 'physics-lab' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSavePhysicsExp}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Add Physics Lab Practical Spec
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Apparatus</label>
                <select
                  value={physApparatus}
                  onChange={(e) => {
                    const target = e.target.value as PhysicsApparatusTarget;
                    setPhysApparatus(target);
                    setPhysParamLabel(PHYSICS_APPARATUS_LABELS[target].defaultParam);
                    setPhysParamVal(PHYSICS_APPARATUS_LABELS[target].defaultVal);
                  }}
                  className={inputCls}
                >
                  {Object.entries(PHYSICS_APPARATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Marks</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={physMarks}
                  onChange={(e) => setPhysMarks(Number(e.target.value) || 8)}
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Practical Title</label>
              <input
                type="text"
                value={physTitle}
                onChange={(e) => setPhysTitle(e.target.value)}
                placeholder="e.g. Steel Ball Diameter with Positive Zero Error"
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Aim</label>
              <textarea
                rows={2}
                value={physAim}
                onChange={(e) => setPhysAim(e.target.value)}
                placeholder="Determine the true diameter and correct for instrument zero error..."
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Question Paper Sub-Steps (one per line)
              </label>
              <textarea
                rows={3}
                value={physStepsRaw}
                onChange={(e) => setPhysStepsRaw(e.target.value)}
                placeholder={'Find least count & zero error of the instrument.\nTabulate MSR, VSD, and total reading for 3 trials.\nCompute corrected mean diameter.'}
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Parameter Label</label>
                <input
                  type="text"
                  value={physParamLabel}
                  onChange={(e) => setPhysParamLabel(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Specimen Value</label>
                <input
                  type="number"
                  step="any"
                  value={physParamVal}
                  onChange={(e) => setPhysParamVal(Number(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Zero Error (mm, optional)</label>
                <input
                  type="number"
                  step="any"
                  value={physZeroError}
                  onChange={(e) => setPhysZeroError(e.target.value)}
                  placeholder="e.g. 0.04 or -0.02"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Formula Hint</label>
                <input
                  type="text"
                  value={physFormula}
                  onChange={(e) => setPhysFormula(e.target.value)}
                  placeholder="D = MSR + (VSD × LC) - ZE"
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>
            <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Answer Key Readings (±2% Exam Grader)
                </span>
                <button
                  type="button"
                  onClick={() => setPhysReadings((p) => [...p, { label: '', value: 0, unit: 'mm' }])}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Plus className="h-3 w-3" /> Add Key
                </button>
              </div>
              {physReadings.map((rk, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    type="text"
                    value={rk.label}
                    onChange={(e) =>
                      setPhysReadings((prev) => prev.map((it, i) => (i === idx ? { ...it, label: e.target.value } : it)))
                    }
                    placeholder="Metric"
                    className={`${inputCls} col-span-5`}
                  />
                  <input
                    type="number"
                    step="any"
                    value={rk.value}
                    onChange={(e) =>
                      setPhysReadings((prev) => prev.map((it, i) => (i === idx ? { ...it, value: Number(e.target.value) || 0 } : it)))
                    }
                    placeholder="Value"
                    className={`${inputCls} col-span-4 font-mono`}
                  />
                  <input
                    type="text"
                    value={rk.unit}
                    onChange={(e) =>
                      setPhysReadings((prev) => prev.map((it, i) => (i === idx ? { ...it, unit: e.target.value } : it)))
                    }
                    placeholder="Unit"
                    className={`${inputCls} col-span-2 font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setPhysReadings((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 flex justify-center text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Expected Observation Note</label>
              <textarea
                rows={2}
                value={physObsNote}
                onChange={(e) => setPhysObsNote(e.target.value)}
                placeholder="State coincidence expectation or precaution..."
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              disabled={savingPhys}
              className="w-full rounded-lg bg-amber-600 hover:bg-amber-700 text-white py-2 text-xs font-bold disabled:opacity-60"
            >
              {savingPhys ? 'Publishing Practical...' : 'Publish Physics Practical'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Published Physics Practicals ({modulesBundle.physicsExps.length})
            </h3>
            <div className="space-y-2.5 max-h-[640px] overflow-y-auto pr-1">
              {modulesBundle.physicsExps.length === 0 ? (
                <div className="text-xs text-slate-500 py-8 text-center">No Physics practicals published yet.</div>
              ) : (
                modulesBundle.physicsExps.map((exp) => (
                  <div
                    key={exp.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{exp.title}</div>
                        <div className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                          {PHYSICS_APPARATUS_LABELS[exp.apparatusId]?.name || exp.apparatusId} · [{exp.marks || 8}m] · by @{exp.authorUsername}
                        </div>
                      </div>
                      {canDeleteAuthorEntry(exp.authorId) && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteModuleEntry('physicsExps', exp.id, exp.title)}
                          className="rounded p-1 text-slate-400 hover:text-red-600"
                          title="Delete practical"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">{exp.aim}</div>
                    <div className="flex flex-wrap gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      <span>{exp.specimenParamLabel}: {exp.specimenValue}</span>
                      {exp.zeroErrorMm !== undefined && <span>· ZE: {exp.zeroErrorMm} mm</span>}
                      {exp.formulaHint && <span>· {exp.formulaHint}</span>}
                      {exp.expectedReadings?.map((r, i) => (
                        <span key={i}>· Key {r.label}: {r.value}{r.unit}</span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 6: COMPUTER LAB PROBLEMS */}
      {activeSection === 'computer-lab' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveComputerProblem}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Add Computer Lab Problem (Workspace &amp; ISC Exam Pool)
            </h3>
            <div className="grid grid-cols-4 gap-2">
              <div className="col-span-3">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Problem Title</label>
                <input
                  type="text"
                  value={compTitle}
                  onChange={(e) => setCompTitle(e.target.value)}
                  placeholder="e.g. Disarium Number Verification"
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Marks</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={compMarks}
                  onChange={(e) => setCompMarks(Number(e.target.value) || 15)}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Class / Unit</label>
                <input
                  type="text"
                  value={compClassName}
                  onChange={(e) => setCompClassName(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Language</label>
                <select
                  value={compLang}
                  onChange={(e) => setCompLang(e.target.value as 'java' | 'python' | 'qbasic')}
                  className={inputCls}
                >
                  <option value="java">Java</option>
                  <option value="python">Python</option>
                  <option value="qbasic">QBasic</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Architecture</label>
                <select
                  value={compArch}
                  onChange={(e) =>
                    setCompArch(
                      e.target.value as 'single' | 'multi_separate' | 'inheritance' | 'method_helper'
                    )
                  }
                  className={inputCls}
                >
                  <option value="single">Single Class</option>
                  <option value="multi_separate">Multi-Class</option>
                  <option value="inheritance">Inheritance</option>
                  <option value="method_helper">Method Helper</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Problem Statement</label>
              <textarea
                rows={3}
                value={compQText}
                onChange={(e) => setCompQText(e.target.value)}
                placeholder="Write a program to accept a number and verify..."
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Starter / Reference Code</label>
              <textarea
                rows={3}
                value={compCode}
                onChange={(e) => setCompCode(e.target.value)}
                placeholder="public class Disarium { ... }"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Sample Input</label>
                <input
                  type="text"
                  value={compSampleIn}
                  onChange={(e) => setCompSampleIn(e.target.value)}
                  placeholder="135"
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Expected Output</label>
                <input
                  type="text"
                  value={compExpOut}
                  onChange={(e) => setCompExpOut(e.target.value)}
                  placeholder="135 is a Disarium Number"
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Exam Mode Test Cases (3–5 Automated Cases)
                </span>
                {compTestCases.length < 5 && (
                  <button
                    type="button"
                    onClick={() =>
                      setCompTestCases((p) => [
                        ...p,
                        { label: `Test Case ${p.length + 1}`, input: '', expectedOutput: '' },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <Plus className="h-3 w-3" /> Add Case
                  </button>
                )}
              </div>
              {compTestCases.map((tc, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    type="text"
                    value={tc.label}
                    onChange={(e) =>
                      setCompTestCases((prev) => prev.map((it, i) => (i === idx ? { ...it, label: e.target.value } : it)))
                    }
                    placeholder="Label"
                    className={`${inputCls} col-span-3`}
                  />
                  <input
                    type="text"
                    value={tc.input}
                    onChange={(e) =>
                      setCompTestCases((prev) => prev.map((it, i) => (i === idx ? { ...it, input: e.target.value } : it)))
                    }
                    placeholder="stdin"
                    className={`${inputCls} col-span-4 font-mono`}
                  />
                  <input
                    type="text"
                    value={tc.expectedOutput}
                    onChange={(e) =>
                      setCompTestCases((prev) =>
                        prev.map((it, i) => (i === idx ? { ...it, expectedOutput: e.target.value } : it))
                      )
                    }
                    placeholder="Expected out"
                    className={`${inputCls} col-span-4 font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setCompTestCases((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 flex justify-center text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={savingComp}
              className="w-full rounded-lg bg-violet-600 hover:bg-violet-700 text-white py-2 text-xs font-bold disabled:opacity-60"
            >
              {savingComp ? 'Publishing Problem...' : 'Publish Computer Lab Problem'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Published Computer Lab Problems ({modulesBundle.computerProblems.length})
            </h3>
            <div className="space-y-2.5 max-h-[640px] overflow-y-auto pr-1">
              {modulesBundle.computerProblems.length === 0 ? (
                <div className="text-xs text-slate-500 py-8 text-center">No Computer Lab problems published yet.</div>
              ) : (
                modulesBundle.computerProblems.map((prob) => (
                  <div
                    key={prob.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{prob.title}</div>
                        <div className="text-[11px] text-violet-700 dark:text-violet-300 font-mono">
                          {prob.language.toUpperCase()} · {prob.className} · [{prob.marks || 15}m] · {(prob.testCases?.length || 0)} cases · by @{prob.authorUsername}
                        </div>
                      </div>
                      {canDeleteAuthorEntry(prob.authorId) && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteModuleEntry('computerProblems', prob.id, prob.title)}
                          className="rounded p-1 text-slate-400 hover:text-red-600"
                          title="Delete problem"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">{prob.questionText}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 6B: PRACTICE MODE OBJECTIVE PROMPTS */}
      {activeSection === 'practice-prompts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSavePracticePrompt}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Add Practice Mode Objective Prompt
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Lab</label>
                <select
                  value={ppLab}
                  onChange={(e) => setPpLab(e.target.value as ContributorPracticePrompt['lab'])}
                  className={inputCls}
                >
                  <option value="physics">Physics Lab</option>
                  <option value="chemistry">Chemistry Lab</option>
                  <option value="computer">Computer Lab</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Answer Type</label>
                <select
                  value={ppType}
                  onChange={(e) => setPpType(e.target.value as ContributorPracticePrompt['promptType'])}
                  className={inputCls}
                >
                  <option value="numeric">Numeric Reading</option>
                  <option value="mcq">Multiple Choice</option>
                  <option value="text">Short Text</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Marks</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={ppMarks}
                  onChange={(e) => setPpMarks(Number(e.target.value) || 2)}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Topic</label>
              <input
                type="text"
                value={ppTopic}
                onChange={(e) => setPpTopic(e.target.value)}
                placeholder="e.g. Vernier Callipers MSR Reading"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Prompt Question</label>
              <textarea
                rows={3}
                value={ppQuestion}
                onChange={(e) => setPpQuestion(e.target.value)}
                placeholder="Find the Main Scale Reading (MSR in mm) of the Vernier Callipers for the loaded specimen."
                className={inputCls}
                required
              />
            </div>

            {ppLab === 'physics' && (
              <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2.5">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">Apparatus</label>
                  <select
                    value={ppApparatus}
                    onChange={(e) => setPpApparatus(e.target.value as PhysicsApparatusTarget)}
                    className={inputCls}
                  >
                    {Object.entries(PHYSICS_APPARATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">Specimen Val</label>
                  <input
                    type="number"
                    step="any"
                    value={ppSpecVal}
                    onChange={(e) => setPpSpecVal(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">Zero Err (mm)</label>
                  <input
                    type="number"
                    step="any"
                    value={ppZeroErr}
                    onChange={(e) => setPpZeroErr(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>
            )}

            {ppType === 'mcq' && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Options (one per line)
                </label>
                <textarea
                  rows={3}
                  value={ppOptionsRaw}
                  onChange={(e) => setPpOptionsRaw(e.target.value)}
                  placeholder={'14.0 mm\n14.6 mm\n15.2 mm\n13.8 mm'}
                  className={inputCls}
                />
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div className={ppType === 'numeric' ? 'col-span-2' : 'col-span-3'}>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Correct Answer</label>
                <input
                  type="text"
                  value={ppCorrect}
                  onChange={(e) => setPpCorrect(e.target.value)}
                  placeholder={ppType === 'numeric' ? 'e.g. 14' : 'Exact option or key'}
                  className={`${inputCls} font-mono`}
                  required
                />
              </div>
              {ppType === 'numeric' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Tol %</label>
                  <input
                    type="number"
                    min={0}
                    max={25}
                    step="0.5"
                    value={ppTolPct}
                    onChange={(e) => setPpTolPct(Number(e.target.value) || 0)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Step Explanation</label>
              <textarea
                rows={2}
                value={ppExplanation}
                onChange={(e) => setPpExplanation(e.target.value)}
                placeholder="Explain how the scale division or value is derived..."
                className={inputCls}
              />
            </div>

            <button
              type="submit"
              disabled={savingPp}
              className="w-full rounded-lg bg-sky-600 hover:bg-sky-700 text-white py-2 text-xs font-bold disabled:opacity-60"
            >
              {savingPp ? 'Publishing Prompt...' : 'Publish Practice Prompt'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Published Practice Prompts ({modulesBundle.practicePrompts.length})
            </h3>
            <div className="space-y-2.5 max-h-[640px] overflow-y-auto pr-1">
              {modulesBundle.practicePrompts.length === 0 ? (
                <div className="text-xs text-slate-500 py-8 text-center">No practice prompts published yet.</div>
              ) : (
                modulesBundle.practicePrompts.map((p) => (
                  <div key={p.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="rounded bg-sky-50 dark:bg-sky-950/60 px-2 py-0.5 font-bold uppercase text-sky-700 dark:text-sky-300">
                          {p.lab}
                        </span>
                        <span className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-slate-700 dark:text-slate-300">
                          {p.promptType} · {p.marks}m
                        </span>
                        <span className="text-slate-500">{p.topic} · by @{p.authorUsername}</span>
                      </div>
                      {canDeleteAuthorEntry(p.authorId) && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteModuleEntry('practicePrompts', p.id, p.topic)}
                          className="rounded p-1 text-slate-400 hover:text-red-600"
                          title="Delete prompt"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100">{p.questionText}</div>
                    <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                      Answer Key: {p.correctAnswer} {p.tolerancePct !== undefined ? `(±${p.tolerancePct}%)` : ''}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 7: QUESTIONS BASE (ONE QUESTION AT A TIME · UNDER DEVELOPMENT) */}
      {activeSection === 'questions-base' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                Questions Base — Under Development (Not part of v1.13)
              </div>
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                First-stage single-question collector for upcoming lab practice paper tools in a future release. Enter one question at a time; automated question paper assembly is deferred from v1.13.
              </p>
            </div>
            <span className="rounded-md border border-amber-400/70 dark:border-amber-700 bg-white/70 dark:bg-amber-950 px-2.5 py-1 text-[11px] font-bold text-amber-900 dark:text-amber-200">
              Staging Bank Only · vNext
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleSaveSingleQuestion}
              className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
            >
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Add Single Lab Practice Question
              </h3>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Lab Category</label>
                  <select
                    value={qbCategory}
                    onChange={(e) =>
                      setQbCategory(e.target.value as ContributorQuestionBankItem['labCategory'])
                    }
                    className={inputCls}
                  >
                    <option value="Chemistry Lab">Chemistry Lab</option>
                    <option value="Physics Lab">Physics Lab</option>
                    <option value="Computer Lab">Computer Lab</option>
                    <option value="Practical Viva">Practical Viva</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Difficulty</label>
                  <select
                    value={qbDiff}
                    onChange={(e) =>
                      setQbDiff(e.target.value as ContributorQuestionBankItem['difficulty'])
                    }
                    className={inputCls}
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Marks</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={qbMarks}
                    onChange={(e) => setQbMarks(Number(e.target.value) || 1)}
                    className={inputCls}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Topic Tag</label>
                <input
                  type="text"
                  value={qbTopic}
                  onChange={(e) => setQbTopic(e.target.value)}
                  placeholder="e.g. Salt Analysis — Cation Group IV"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Single Question Text
                </label>
                <textarea
                  rows={4}
                  value={qbText}
                  onChange={(e) => setQbText(e.target.value)}
                  placeholder="Enter one complete lab question at a time..."
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Marking Key / Reference Answer (Optional)
                </label>
                <textarea
                  rows={2}
                  value={qbKey}
                  onChange={(e) => setQbKey(e.target.value)}
                  placeholder="Expected steps, inference, or key marks..."
                  className={inputCls}
                />
              </div>
              <button
                type="submit"
                disabled={savingQb}
                className="w-full rounded-lg bg-rose-600 hover:bg-rose-700 text-white py-2 text-xs font-bold disabled:opacity-60"
              >
                {savingQb ? 'Saving Question...' : 'Save Single Question'}
              </button>
            </form>

            <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Collected Questions Base ({modulesBundle.questionBank.length})
              </h3>
              <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                {modulesBundle.questionBank.length === 0 ? (
                  <div className="text-xs text-slate-500 py-8 text-center">No individual questions collected yet.</div>
                ) : (
                  modulesBundle.questionBank.map((q) => (
                    <div
                      key={q.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="rounded bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 font-semibold text-rose-700 dark:text-rose-300">
                            {q.labCategory}
                          </span>
                          <span className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-medium text-slate-700 dark:text-slate-300">
                            {q.difficulty} · {q.marks}m
                          </span>
                          <span className="text-slate-500">{q.topicTag} · by @{q.authorUsername}</span>
                        </div>
                        {canDeleteAuthorEntry(q.authorId) && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteModuleEntry('questionBank', q.id, q.topicTag)}
                            className="rounded p-1 text-slate-400 hover:text-red-600"
                            title="Delete question"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
                        {q.questionText}
                      </div>
                      {q.markingKeyOrAnswer && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-1">
                          Key: {q.markingKeyOrAnswer}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={`Delete ${confirmDelete?.kind === 'folder' ? 'Subfolder' : 'File'}?`}
        description={
          confirmDelete?.kind === 'folder'
            ? `Delete "${confirmDelete.label}" and all files inside it from Contributors Console?`
            : `Delete "${confirmDelete?.label}" from Contributors Console?`
        }
        confirmLabel="Delete"
        destructive
        onConfirm={() => void executeDelete()}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};
