import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bug,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  Code2,
  FilePlus2,
  FolderOpen,
  FolderPlus,
  GitBranch,
  HardDrive,
  Home,
  ImagePlus,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSuperNav } from '../context/SuperNavContext';
import { generateAlgorithmForItem } from '../lib/pdm/blockEngine';
import {
  countInlineComments,
  evaluateCompletionAutoDetect,
  extractVdtForClass,
} from '../lib/pdm/codeAnalyzer';
import { executePdmProgram } from '../lib/pdm/codeRunner';
import { analyzeProgramForMain } from '../lib/pdm/mainMethodGenerator';
import {
  createStarterQuestionItem,
  defaultFormatForLanguage,
  loadAutoDetectPrefs,
  loadPrintSpecs,
  loadWorkspaces,
  saveAutoDetectPrefs,
  savePrintSpecs,
  saveWorkspaces,
} from '../lib/pdm/pdmStorage';
import type {
  AutoDetectCompletionPrefs,
  ClassArchitecture,
  ClassUnit,
  ImportedImage,
  PDMWorkspace,
  PrintExportSpecs,
  ProgramQuestionItem,
  ProgrammingLanguage,
  StatusFieldKey,
  VariableRow,
  WorkspaceDataFile,
} from '../types/pdm';
import { BlockFlowchartStudio } from './pdm/BlockFlowchartStudio';
import { IdeOutputWindow } from './pdm/IdeOutputWindow';
import { IpoDebuggerPanel } from './pdm/IpoDebuggerPanel';
import { PdmJavaSpecGuide } from './pdm/PdmJavaSpecGuide';
import { SyntaxHighlightedCodeEditor } from './pdm/SyntaxHighlightedCodeEditor';
import { InlineAppDocsPanel } from './AppGuideModal';
import {
  useWorkspaceUtilityTools,
  WorkspaceUtilityBar,
  WorkspaceUtilityPopups,
} from './WorkspaceUtilityTools';
import { runIpoDryRunAnalysis } from '../lib/pdm/ipoDryRunTracer';
import {
  MainMethodGeneratorPanel,
  ProgressTrackerView,
  RandomInputGeneratorPanel,
  ShareExportView,
  TestCaseGeneratorPanel,
} from './pdm/PdmToolPanels';
import {
  CONTRIBUTOR_MODULES_UPDATED_EVENT,
  fetchPublicContributorModules,
  type ContributorComputerLabProblem,
  type ContributorModulesBundle,
} from '../lib/contributorModules';

type SectionId = '01' | '02' | 'debug' | '03' | '04' | '05' | '06';
type LabSubView = 'home' | 'progress' | SectionId | 'docs' | 'save' | 'share';

const VALID_SUBVIEWS: LabSubView[] = [
  'home',
  'progress',
  '01',
  '02',
  'debug',
  '03',
  '04',
  '05',
  '06',
  'docs',
  'save',
  'share',
];

function langExt(lang: ProgrammingLanguage): string {
  if (lang === 'python') return '.py';
  if (lang === 'qbasic') return '.bas';
  return '.java';
}

function langDisplayName(lang: ProgrammingLanguage): string {
  if (lang === 'python') return 'Python (.py)';
  if (lang === 'qbasic') return 'QBasic (.bas)';
  return 'Java (.java)';
}

function subViewBreadcrumbLabel(view: LabSubView): string {
  switch (view) {
    case 'home':
      return 'Projects Home';
    case 'progress':
      return 'Progress Tracker';
    case '01':
      return 'Question';
    case '02':
      return 'Program';
    case 'debug':
      return 'IPO Cycle & Dry-Run Debugger';
    case '03':
      return 'Algorithm';
    case '04':
      return 'Flowchart';
    case '05':
      return 'Variable Declaration Table';
    case '06':
      return 'Output';
    case 'docs':
      return 'Documentation · PDM v1.1 Java Guide';
    case 'save':
      return 'Share and Export / Save';
    case 'share':
      return 'Share and Export / Share';
  }
}

export const ComputerLabView: React.FC = () => {
  const { firebaseUser, dbUser } = useAuth();
  const { subViewByApp, setAppSubView } = useSuperNav();
  const userKey = dbUser?.uid || firebaseUser?.uid || 'guest';

  const [workspaces, setWorkspaces] = useState<PDMWorkspace[]>(() => loadWorkspaces(userKey));
  const [activeWsId, setActiveWsId] = useState<string>(() => loadWorkspaces(userKey)[0]?.id || '');

  const initialSub = subViewByApp['computer-lab'] as LabSubView | undefined;
  const [activeView, setActiveView] = useState<LabSubView>(() =>
    initialSub && VALID_SUBVIEWS.includes(initialSub) ? initialSub : 'home'
  );

  const [autoDetectPrefs, setAutoDetectPrefs] = useState<AutoDetectCompletionPrefs>(() =>
    loadAutoDetectPrefs(userKey)
  );
  const [printSpecs, setPrintSpecs] = useState<PrintExportSpecs>(() => loadPrintSpecs(userKey));

  const [activeClassId, setActiveClassId] = useState<string>('');
  const [skipPrefilledInput, setSkipPrefilledInput] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isGeneratingAlgo, setIsGeneratingAlgo] = useState(false);
  const [showMainGen, setShowMainGen] = useState(false);
  const [showFilesDrawer, setShowFilesDrawer] = useState(false);
  const [showTestCases, setShowTestCases] = useState(false);
  const [showRandomInput, setShowRandomInput] = useState(false);
  const [showInlineIpo, setShowInlineIpo] = useState(false);
  const [debugStepIdx, setDebugStepIdx] = useState(0);
  const [debugRunRev, setDebugRunRev] = useState(0);
  const [focusEditorLine, setFocusEditorLine] = useState<number | null>(null);
  const [newFileName, setNewFileName] = useState('data.txt');
  const [newWsName, setNewWsName] = useState('');
  const [creatingWs, setCreatingWs] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [clipboardNotice, setClipboardNotice] = useState('');
  const [dragTarget, setDragTarget] = useState<'questionImages' | 'outputImages' | null>(null);

  const savedToastTimerRef = useRef<number | null>(null);
  const utilityTools = useWorkspaceUtilityTools(300_000);

  // Sync storage when account switches or DB workspace state hydrates
  const hydratingRef = useRef(false);
  useEffect(() => {
    const applyLoaded = () => {
      hydratingRef.current = true;
      const loaded = loadWorkspaces(userKey);
      setWorkspaces(loaded);
      setActiveWsId((prev) => (loaded.some((w) => w.id === prev) ? prev : loaded[0]?.id || ''));
      setAutoDetectPrefs(loadAutoDetectPrefs(userKey));
      setPrintSpecs(loadPrintSpecs(userKey));
      queueMicrotask(() => {
        hydratingRef.current = false;
      });
    };
    applyLoaded();
    const onHydrated = () => applyLoaded();
    window.addEventListener('asan:workspace-states-hydrated', onHydrated);
    return () => window.removeEventListener('asan:workspace-states-hydrated', onHydrated);
  }, [userKey]);

  // Bidirectional SuperNav synchronization
  const superNavSub = subViewByApp['computer-lab'] as LabSubView | undefined;
  useEffect(() => {
    if (superNavSub && VALID_SUBVIEWS.includes(superNavSub) && superNavSub !== activeView) {
      setActiveView(superNavSub);
    }
  }, [superNavSub, activeView]);

  // Auto-persist workspaces
  useEffect(() => {
    if (hydratingRef.current) return;
    saveWorkspaces(userKey, workspaces);
  }, [userKey, workspaces]);

  const navigateTo = (view: LabSubView) => {
    setActiveView(view);
    setAppSubView('computer-lab', view, { triggerAction: false });
  };

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWsId) || workspaces[0],
    [workspaces, activeWsId]
  );

  const activeItem = useMemo(
    () =>
      activeWorkspace?.items.find((i) => i.id === activeWorkspace.activeItemId) ||
      activeWorkspace?.items[0],
    [activeWorkspace]
  );

  useEffect(() => {
    if (activeItem) {
      if (!activeItem.classes.some((c) => c.id === activeClassId)) {
        setActiveClassId(activeItem.classes[0]?.id || '');
      }
    }
  }, [activeItem, activeClassId]);

  const updateWorkspace = (wsId: string, updater: (ws: PDMWorkspace) => PDMWorkspace) => {
    setWorkspaces((prev) =>
      prev.map((w) =>
        w.id === wsId ? { ...updater(w), updatedAt: new Date().toISOString() } : w
      )
    );
  };

  const updateItem = (itemId: string, patch: Partial<ProgramQuestionItem>) => {
    if (!activeWorkspace) return;
    updateWorkspace(activeWorkspace.id, (ws) => ({
      ...ws,
      items: ws.items.map((it) => {
        if (it.id !== itemId) return it;
        const merged: ProgramQuestionItem = {
          ...it,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        if (autoDetectPrefs.enabled) {
          const autoStatuses = evaluateCompletionAutoDetect(merged, autoDetectPrefs);
          merged.statuses = { ...merged.statuses, ...autoStatuses };
        }
        return merged;
      }),
    }));
  };

  const handleSaveToDeviceNow = () => {
    saveWorkspaces(userKey, workspaces);
    saveAutoDetectPrefs(userKey, autoDetectPrefs);
    savePrintSpecs(userKey, printSpecs);
    setSavedToast(true);
    if (savedToastTimerRef.current) window.clearTimeout(savedToastTimerRef.current);
    savedToastTimerRef.current = window.setTimeout(() => setSavedToast(false), 1800);
  };

  const handleToggleStatus = (itemId: string, field: StatusFieldKey) => {
    if (!activeWorkspace) return;
    const found = activeWorkspace.items.find((i) => i.id === itemId);
    if (!found) return;
    const nextStatus = found.statuses[field] === 'DONE' ? 'PENDING' : 'DONE';
    updateItem(itemId, {
      statuses: { ...found.statuses, [field]: nextStatus },
    });
  };

  const [contribComputerProblems, setContribComputerProblems] = useState<ContributorComputerLabProblem[]>([]);

  useEffect(() => {
    let active = true;
    void fetchPublicContributorModules().then((bundle) => {
      if (active) setContribComputerProblems(bundle.computerProblems || []);
    });
    const onUpdated = (evt: Event) => {
      const detail = (evt as CustomEvent<ContributorModulesBundle>).detail;
      if (detail && Array.isArray(detail.computerProblems)) {
        setContribComputerProblems(detail.computerProblems);
      }
    };
    window.addEventListener(CONTRIBUTOR_MODULES_UPDATED_EVENT, onUpdated);
    return () => {
      active = false;
      window.removeEventListener(CONTRIBUTOR_MODULES_UPDATED_EVENT, onUpdated);
    };
  }, []);

  const handleImportContributedProblem = (prob: ContributorComputerLabProblem) => {
    if (!activeWorkspace) return;
    const nextSl = activeWorkspace.items.reduce((m, i) => Math.max(m, i.slNo), 0) + 1;
    const base = createStarterQuestionItem(nextSl, prob.language);
    const mappedArch: ClassArchitecture =
      prob.architecture === 'multi_separate'
        ? 'multi-class'
        : prob.architecture === 'inheritance'
          ? 'inheritance'
          : 'single';
    const firstClsId = base.classes[0].id;
    const imported: ProgramQuestionItem = {
      ...base,
      architecture: mappedArch,
      classes: [{ ...base.classes[0], name: prob.className || base.classes[0].name }],
      questionText: `${prob.title}\n\n${prob.questionText}`,
      questionNotes: [
        prob.questionNotes,
        prob.sampleInputText ? `Sample Input: ${prob.sampleInputText}` : '',
        prob.expectedOutputSummary ? `Expected Output: ${prob.expectedOutputSummary}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      programsByClass: prob.starterCode
        ? { ...base.programsByClass, [firstClsId]: prob.starterCode }
        : base.programsByClass,
      statuses: {
        ...base.statuses,
        question: 'DONE',
        ...(prob.starterCode ? { sourceCode: 'DONE' } : {}),
      },
    };
    updateWorkspace(activeWorkspace.id, (ws) => ({
      ...ws,
      activeItemId: imported.id,
      items: [...ws.items, imported],
    }));
    setActiveClassId(firstClsId);
    navigateTo('02');
  };

  const handleAddQuestion = (lang: ProgrammingLanguage) => {
    if (!activeWorkspace) return;
    const nextSl = activeWorkspace.items.reduce((m, i) => Math.max(m, i.slNo), 0) + 1;
    const starter = createStarterQuestionItem(nextSl, lang);
    updateWorkspace(activeWorkspace.id, (ws) => ({
      ...ws,
      activeItemId: starter.id,
      items: [...ws.items, starter],
    }));
    setActiveClassId(starter.classes[0].id);
    navigateTo('02');
  };

  const handleDeleteQuestion = (itemId: string) => {
    if (!activeWorkspace || activeWorkspace.items.length <= 1) return;
    const remaining = activeWorkspace.items
      .filter((i) => i.id !== itemId)
      .map((i, idx) => ({ ...i, slNo: idx + 1 }));
    updateWorkspace(activeWorkspace.id, (ws) => ({
      ...ws,
      activeItemId:
        ws.activeItemId === itemId ? remaining[0]?.id || null : ws.activeItemId,
      items: remaining,
    }));
  };

  const handleChangeItemLanguage = (itemId: string, lang: ProgrammingLanguage) => {
    updateItem(itemId, {
      language: lang,
      preferredOutputFormat: defaultFormatForLanguage(lang),
    });
  };

  const handleResetStarter = () => {
    if (!activeItem) return;
    const fresh = createStarterQuestionItem(activeItem.slNo, activeItem.language);
    const firstCls = activeItem.classes[0];
    if (!firstCls) return;
    const starterCode = fresh.programsByClass[fresh.classes[0].id] || '';
    updateItem(activeItem.id, {
      programsByClass: { ...activeItem.programsByClass, [firstCls.id]: starterCode },
    });
  };

  const handleAddClass = () => {
    if (!activeItem) return;
    const idx = activeItem.classes.length + 1;
    const newCls: ClassUnit = {
      id: `cls-${Date.now()}-${idx}`,
      name: `Helper${idx}`,
      role: activeItem.architecture === 'inheritance' ? 'subclass' : 'helper',
      ...(activeItem.architecture === 'inheritance'
        ? { extendsClassName: activeItem.classes[0]?.name }
        : {}),
    };
    const boilerplate =
      activeItem.language === 'java'
        ? `public class ${newCls.name}${newCls.extendsClassName ? ` extends ${newCls.extendsClassName}` : ''} {\n    // Class implementation\n}\n`
        : activeItem.language === 'python'
          ? `class ${newCls.name}:\n    pass\n`
          : `REM Helper module ${newCls.name}\n`;
    updateItem(activeItem.id, {
      architecture:
        activeItem.architecture === 'single' ? 'multi-class' : activeItem.architecture,
      classes: [...activeItem.classes, newCls],
      programsByClass: { ...activeItem.programsByClass, [newCls.id]: boilerplate },
      vdtByClass: { ...activeItem.vdtByClass, [newCls.id]: [] },
      algorithmsByClass: { ...activeItem.algorithmsByClass, [newCls.id]: '' },
      blocksByClass: { ...activeItem.blocksByClass, [newCls.id]: [] },
    });
    setActiveClassId(newCls.id);
  };

  const currentClass =
    activeItem?.classes.find((c) => c.id === activeClassId) || activeItem?.classes[0];
  const currentCode =
    activeItem && currentClass ? activeItem.programsByClass[currentClass.id] || '' : '';

  const mainAnalysis = useMemo(() => {
    if (!activeItem || !currentClass) {
      return {
        language: 'java' as ProgrammingLanguage,
        codeShape: 'has-main' as const,
        targetClassName: 'Main',
        constructors: [],
        methods: [],
        hasMainAlready: true,
        detectedIssues: [],
      };
    }
    return analyzeProgramForMain(currentCode, activeItem.language, currentClass.name);
  }, [activeItem, currentClass, currentCode]);

  const ipoReport = useMemo(() => {
    if (!activeItem) {
      return runIpoDryRunAnalysis({
        language: 'java',
        sources: [{ name: 'Main', code: '' }],
        entryClassName: 'Main',
        stdin: '',
      });
    }
    const sources = activeItem.classes.map((cls) => ({
      name: cls.name,
      code: activeItem.programsByClass[cls.id] || '',
    }));
    const entryCls =
      activeItem.classes.find((c) =>
        /\bpublic\s+static\s+void\s+main\b/.test(activeItem.programsByClass[c.id] || '')
      )?.name ||
      currentClass?.name ||
      'Main';
    return runIpoDryRunAnalysis({
      language: activeItem.language,
      sources,
      entryClassName: entryCls,
      stdin: skipPrefilledInput ? '' : activeItem.sampleInputText || '',
      workspaceFiles: activeItem.managedFiles || [],
    });
  }, [activeItem, currentClass, skipPrefilledInput, debugRunRev]);

  const activeDebugStep = ipoReport.steps[debugStepIdx] || null;

  const handleRunProgram = async (overrideStdin?: string, extraReplCmds?: string[]) => {
    if (!activeItem) return;
    setIsRunning(true);
    const fmt =
      activeItem.preferredOutputFormat || defaultFormatForLanguage(activeItem.language);
    const stdinToUse =
      overrideStdin !== undefined
        ? overrideStdin
        : skipPrefilledInput
          ? ''
          : activeItem.sampleInputText;

    const sources = activeItem.classes.map((cls) => ({
      name: cls.name,
      code: activeItem.programsByClass[cls.id] || '',
    }));

    const entryCls =
      activeItem.classes.find((c) =>
        /\bpublic\s+static\s+void\s+main\b/.test(activeItem.programsByClass[c.id] || '')
      )?.name ||
      currentClass?.name ||
      'Main';

    try {
      const { record, updatedFiles } = await executePdmProgram({
        language: activeItem.language,
        sources,
        entryClassName: entryCls,
        stdin: stdinToUse,
        pauseOnEof: true,
        workspaceFiles: activeItem.managedFiles || [],
        format: fmt,
        pythonMode: fmt === 'python-interactive' ? 'interactive' : 'script',
        interactiveCommands:
          extraReplCmds ?? activeItem.executedOutput?.interactiveCommands ?? [],
      });
      updateItem(activeItem.id, {
        executedOutput: record,
        managedFiles: updatedFiles,
      });
    } finally {
      setIsRunning(false);
    }
  };

  const handleSubmitInteractiveInput = (line: string, isReplCmd?: boolean) => {
    if (!activeItem) return;
    if (isReplCmd) {
      const prevCmds = activeItem.executedOutput?.interactiveCommands || [];
      const nextCmds = [...prevCmds, line];
      void handleRunProgram(skipPrefilledInput ? '' : activeItem.sampleInputText, nextCmds);
      return;
    }
    const baseInput = skipPrefilledInput
      ? activeItem.executedOutput?.stdin || ''
      : activeItem.sampleInputText;
    const appended = baseInput ? `${baseInput}\n${line}` : line;
    if (!skipPrefilledInput) {
      updateItem(activeItem.id, { sampleInputText: appended });
    }
    void handleRunProgram(appended);
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      void handleRunProgram();
    }
  };

  const appendImageFiles = (
    target: 'questionImages' | 'outputImages',
    files: File[]
  ) => {
    if (!activeItem || files.length === 0) return;
    const imageFiles = files.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;

    Promise.all(
      imageFiles.map(
        (file) =>
          new Promise<ImportedImage>((resolve) => {
            const reader = new FileReader();
            reader.onload = () =>
              resolve({
                id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                name: file.name || `screenshot-${Date.now()}.png`,
                dataUrl: String(reader.result || ''),
                addedAt: new Date().toISOString(),
              });
            reader.readAsDataURL(file);
          })
      )
    ).then((loaded) => {
      updateItem(activeItem.id, {
        [target]: [...activeItem[target], ...loaded],
      });
    });
  };

  const handlePasteEvent = (
    target: 'questionImages' | 'outputImages',
    e: React.ClipboardEvent
  ) => {
    const items = Array.from(e.clipboardData?.items || []);
    const files: File[] = [];
    for (const ci of items) {
      if (ci.type.startsWith('image/')) {
        const f = ci.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      appendImageFiles(target, files);
    }
  };

  const handlePasteFromClipboardButton = async (
    target: 'questionImages' | 'outputImages'
  ) => {
    setClipboardNotice('');
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.read !== 'function') {
        setClipboardNotice('Press Ctrl+V / Cmd+V inside this section to paste an image.');
        return;
      }
      const clipItems = await navigator.clipboard.read();
      const files: File[] = [];
      for (const item of clipItems) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          files.push(
            new File([blob], `clipboard-${Date.now()}.png`, { type: imgType })
          );
        }
      }
      if (files.length === 0) {
        setClipboardNotice('No image found on clipboard. Copy an image first or press Ctrl+V.');
        return;
      }
      appendImageFiles(target, files);
    } catch {
      setClipboardNotice('Clipboard read blocked by browser — press Ctrl+V / Cmd+V directly.');
    }
  };

  const handleAutoExtractVdt = () => {
    if (!activeItem || !currentClass) return;
    const extracted = extractVdtForClass(currentCode, activeItem.language);
    updateItem(activeItem.id, {
      vdtByClass: { ...activeItem.vdtByClass, [currentClass.id]: extracted },
    });
  };

  const handleAutoGenerateAlgoFromSection02 = async () => {
    if (!activeItem || !currentClass) return;
    setIsGeneratingAlgo(true);
    try {
      const res = await generateAlgorithmForItem(
        activeItem,
        'moderate',
        activeItem.algorithmMode,
        currentClass.id
      );
      if (activeItem.algorithmMode === 'separate') {
        updateItem(activeItem.id, {
          algorithmsByClass: {
            ...activeItem.algorithmsByClass,
            [currentClass.id]: res.algorithmText,
          },
          blocksByClass: {
            ...activeItem.blocksByClass,
            [currentClass.id]: res.blocks,
          },
          flowchartNodes: res.flowchartNodes,
        });
      } else {
        updateItem(activeItem.id, {
          sharedAlgorithm: res.algorithmText,
          sharedBlocks: res.blocks,
          flowchartNodes: res.flowchartNodes,
        });
      }
    } finally {
      setIsGeneratingAlgo(false);
    }
  };

  const handleUpdateVdtRow = (rowId: string, patch: Partial<VariableRow>) => {
    if (!activeItem || !currentClass) return;
    const rows = activeItem.vdtByClass[currentClass.id] || [];
    updateItem(activeItem.id, {
      vdtByClass: {
        ...activeItem.vdtByClass,
        [currentClass.id]: rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)),
      },
    });
  };

  const handleAddWorkspaceFile = () => {
    if (!activeItem || !newFileName.trim()) return;
    const cleanName = newFileName.trim().replace(/[^A-Za-z0-9._-]/g, '_');
    const files = activeItem.managedFiles || [];
    if (files.some((f) => f.name === cleanName)) return;
    const nf: WorkspaceDataFile = {
      id: `vfile-${Date.now()}`,
      name: cleanName,
      content: '',
      origin: 'user',
      updatedAt: new Date().toISOString(),
    };
    updateItem(activeItem.id, { managedFiles: [...files, nf] });
    setNewFileName('');
  };

  if (!activeWorkspace || !activeItem) return null;

  const minCommentsRequired = activeItem.language === 'qbasic' ? 3 : 5;
  const inlineCommentCount = countInlineComments(currentCode, activeItem.language);
  const commentRequirementSatisfied = inlineCommentCount >= minCommentsRequired;
  const lineCount = currentCode ? currentCode.split(/\r?\n/).length : 0;

  const vdtRows = currentClass ? activeItem.vdtByClass[currentClass.id] || [] : [];
  const extractedExpectedVars = extractVdtForClass(currentCode, activeItem.language);
  const vdtAllValid =
    vdtRows.length > 0 &&
    vdtRows.every(
      (r) =>
        r.name.trim() !== '' && r.dataType.trim() !== '' && r.description.trim() !== ''
    ) &&
    extractedExpectedVars.every((ev) =>
      vdtRows.some((r) => r.name.trim().toLowerCase() === ev.name.trim().toLowerCase())
    );

  const isSectionView = (
    ['01', '02', 'debug', '03', '04', '05', '06'] as LabSubView[]
  ).includes(activeView);
  const activeSecIndex = isSectionView ? (activeView as SectionId) : '01';

  const statusToggleButton = (field: StatusFieldKey, label: string) => {
    const done = activeItem.statuses[field] === 'DONE';
    return (
      <button
        key={field}
        type="button"
        onClick={() => handleToggleStatus(activeItem.id, field)}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
          done
            ? 'border-emerald-500/60 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
            : 'border-amber-500/60 bg-amber-50 text-amber-700 dark:bg-amber-950/45 dark:text-amber-300'
        }`}
      >
        {done ? <Check className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
        {label}: {done ? 'DONE' : 'PENDING'}
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-100 hover:text-blue-600 dark:hover:text-cyan-400"
          >
            <Home className="h-3.5 w-3.5" />
            PDM
          </button>
          <span className="text-slate-400">/</span>
          <select
            value={activeWorkspace.id}
            onChange={(e) => setActiveWsId(e.target.value)}
            aria-label="Select Active Workspace"
            className="rounded-md border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 px-2 py-0.5 font-medium text-slate-700 dark:text-slate-200 focus:border-blue-500 focus:outline-none max-w-[230px] truncate"
          >
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name} ({ws.items.length})
              </option>
            ))}
          </select>
          <span className="text-slate-400">/</span>
          <span className="font-semibold text-slate-900 dark:text-white truncate">
            {subViewBreadcrumbLabel(activeView)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <WorkspaceUtilityBar tools={utilityTools} compact />
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              activeView === 'home'
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-cyan-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500'
            }`}
          >
            <Home className="h-3.5 w-3.5" /> Projects Home
          </button>
          <button
            type="button"
            onClick={() => navigateTo('docs')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              activeView === 'docs'
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-cyan-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" /> PDM v1.1 Java Guide
          </button>
          <button
            type="button"
            onClick={() => setCreatingWs((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
          >
            <FolderPlus className="h-3.5 w-3.5" /> New Workspace
          </button>
          <button
            type="button"
            onClick={handleSaveToDeviceNow}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white shadow-xs"
          >
            {savedToast ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <HardDrive className="h-3.5 w-3.5" />
            )}
            {savedToast ? 'Saved to Device' : 'Save to Device'}
          </button>
        </div>
      </div>

      {/* Inline New Workspace Creator */}
      {creatingWs && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 p-3 flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            value={newWsName}
            onChange={(e) => setNewWsName(e.target.value)}
            placeholder="New workspace record title (e.g. Class 12 Pre-Board Record)"
            className="flex-1 min-w-[220px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-slate-900 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={() => {
              if (!newWsName.trim()) return;
              const q = createStarterQuestionItem(1, 'java');
              const ws: PDMWorkspace = {
                id: `ws-${Date.now()}`,
                name: newWsName.trim(),
                description: 'Custom practical workspace',
                terminalUsername: dbUser?.username || 'Student',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                activeItemId: q.id,
                items: [q],
              };
              setWorkspaces((prev) => [...prev, ws]);
              setActiveWsId(ws.id);
              setNewWsName('');
              setCreatingWs(false);
              navigateTo('progress');
            }}
            className="rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 font-semibold text-white"
          >
            Create Record
          </button>
        </div>
      )}

      {/* VIEW 0: COMPUTER LAB PROJECTS HOME */}
      {activeView === 'home' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-cyan-400">
                Computer Lab · PDM Practical Workspaces Home
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                Select a Practical Record or Open a Program
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Browse your saved practical workspaces and individual Java, Python, or QBasic programs below. Click any program card to jump directly into the Code Editor, or open the PDM v1.1 Java Guide.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => navigateTo('progress')}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <FolderOpen className="w-4 h-4" />
                Open Progress Tracker
              </button>
              <button
                type="button"
                onClick={() => handleAddQuestion('java')}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5"
              >
                <FilePlus2 className="w-4 h-4 text-emerald-500" />
                New Java Program
              </button>
              <button
                type="button"
                onClick={() => handleAddQuestion('python')}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4 text-sky-500" />
                New Python
              </button>
              <button
                type="button"
                onClick={() => navigateTo('docs')}
                className="px-3.5 py-2 rounded-xl border border-blue-200 dark:border-cyan-800 bg-blue-50 dark:bg-cyan-950/35 text-xs font-semibold text-blue-700 dark:text-cyan-300 flex items-center gap-1.5"
              >
                <BookOpen className="w-4 h-4" />
                PDM v1.1 Java Guide
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {workspaces.map((ws) => {
              const isCurrent = ws.id === activeWorkspace.id;
              const statusKeys: StatusFieldKey[] = [
                'question',
                'sourceCode',
                'algorithm',
                'flowchart',
                'vdt',
                'output',
                'comments',
              ];
              const totalCells = Math.max(1, ws.items.length * statusKeys.length);
              const doneCells = ws.items.reduce(
                (acc, it) =>
                  acc + statusKeys.filter((k) => it.statuses[k] === 'DONE').length,
                0
              );
              const pct = Math.round((doneCells / totalCells) * 100);

              return (
                <div
                  key={ws.id}
                  className={`rounded-2xl border p-4 sm:p-5 space-y-4 transition-colors ${
                    isCurrent
                      ? 'border-blue-400 dark:border-cyan-500/70 bg-white dark:bg-slate-900'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                          {ws.name}
                        </h2>
                        {isCurrent && (
                          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-cyan-400">
                            · Active Record
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {ws.description || 'Practical workspace'} · {ws.items.length} program(s) · {pct}% complete · Updated {new Date(ws.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveWsId(ws.id);
                          navigateTo('progress');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
                      >
                        Open Record
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveWsId(ws.id);
                          navigateTo('02');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-blue-500 text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Open Editor
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {ws.items.map((it) => {
                      const clsName = it.classes[0]?.name || `Program${it.slNo}`;
                      const doneCount = statusKeys.filter((k) => it.statuses[k] === 'DONE').length;
                      return (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => {
                            setActiveWsId(ws.id);
                            updateWorkspace(ws.id, (cur) => ({ ...cur, activeItemId: it.id }));
                            navigateTo('02');
                          }}
                          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-blue-500 dark:hover:border-cyan-400 p-3.5 space-y-2 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-mono text-xs font-bold text-slate-900 dark:text-white truncate">
                              {String(it.slNo).padStart(2, '0')}. {clsName}{langExt(it.language)}
                            </div>
                            <span className="text-[10px] font-mono uppercase text-blue-600 dark:text-cyan-400 shrink-0">
                              {it.language}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 min-h-[2rem]">
                            {it.questionText?.trim() || 'Untitled practical problem statement — click to open editor'}
                          </p>
                          <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                            <span>{doneCount}/7 sections DONE</span>
                            <span className="text-blue-600 dark:text-cyan-400 font-semibold">Edit Code →</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {contribComputerProblems.length > 0 && (
            <div className="rounded-2xl border border-violet-200 dark:border-violet-900/60 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Community Contributed Coding Problems ({contribComputerProblems.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any contributed problem to import it into your active PDM workspace and open the editor.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {contribComputerProblems.map((prob) => (
                  <div
                    key={prob.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 flex flex-col justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{prob.title}</div>
                        <span className="rounded bg-violet-100 dark:bg-violet-950/70 px-1.5 py-0.5 text-[10px] font-mono font-bold text-violet-700 dark:text-violet-300 uppercase shrink-0">
                          {prob.language}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {prob.className} · by @{prob.authorUsername}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                        {prob.questionText}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleImportContributedProblem(prob)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-violet-600 hover:bg-violet-700 text-white px-3 py-1.5 text-xs font-semibold"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Import &amp; Open Editor
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW: PDM v1.1 JAVA SPECIFICATION & REQUIREMENTS + APP DOCUMENTATION */}
      {activeView === 'docs' && (
        <div className="space-y-6">
          <PdmJavaSpecGuide
            onOpenProgressTracker={() => navigateTo('progress')}
            onOpenProgramEditor={() => navigateTo('02')}
            onLoadTemplateIntoEditor={(javaCode, clsName) => {
              const nextSl = activeWorkspace.items.reduce((m, i) => Math.max(m, i.slNo), 0) + 1;
              const starter = createStarterQuestionItem(nextSl, 'java');
              const firstClsId = starter.classes[0].id;
              const populated: ProgramQuestionItem = {
                ...starter,
                language: 'java',
                architecture: 'single',
                classes: [{ ...starter.classes[0], name: clsName }],
                questionText: `Practical program using ${clsName} — accepts integers into an array, computes sum and even count with validation guards.`,
                programsByClass: { ...starter.programsByClass, [firstClsId]: javaCode },
              };
              updateWorkspace(activeWorkspace.id, (ws) => ({
                ...ws,
                activeItemId: populated.id,
                items: [...ws.items, populated],
              }));
              setActiveClassId(firstClsId);
              navigateTo('02');
            }}
          />
          <InlineAppDocsPanel
            appId="computer-lab"
            onBackToHome={() => navigateTo('home')}
            onOpenEditor={() => navigateTo('02')}
            editorButtonLabel="Open Program Editor"
          />
        </div>
      )}

      {/* VIEW 1: PROGRESS TRACKER */}
      {activeView === 'progress' && (
        <ProgressTrackerView
          workspace={activeWorkspace}
          autoDetectPrefs={autoDetectPrefs}
          onChangeAutoDetectPrefs={(next) => {
            setAutoDetectPrefs(next);
            saveAutoDetectPrefs(userKey, next);
          }}
          onToggleItemStatus={handleToggleStatus}
          onChangeItemLanguage={handleChangeItemLanguage}
          onSelectQuestion={(id, openSec = '02') => {
            updateWorkspace(activeWorkspace.id, (ws) => ({ ...ws, activeItemId: id }));
            navigateTo(openSec);
          }}
          onAddQuestion={handleAddQuestion}
          onDeleteQuestion={handleDeleteQuestion}
          onOpenNewWorkspace={() => setCreatingWs((v) => !v)}
        />
      )}

      {activeView === 'progress' && contribComputerProblems.length > 0 && (
        <div className="rounded-xl border border-violet-200 dark:border-violet-900/60 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Community Contributed Coding Problems ({contribComputerProblems.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Import contributed practical statements and starter skeletons directly into your active PDM record.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {contribComputerProblems.map((prob) => (
              <div
                key={prob.id}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 flex flex-col justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{prob.title}</div>
                    <span className="rounded bg-violet-100 dark:bg-violet-950/70 px-1.5 py-0.5 text-[10px] font-mono font-bold text-violet-700 dark:text-violet-300 uppercase shrink-0">
                      {prob.language}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    {prob.className} · by @{prob.authorUsername}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-3">
                    {prob.questionText}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleImportContributedProblem(prob)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-violet-600 hover:bg-violet-700 text-white px-3 py-1.5 text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Import into PDM Workspace
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 2: SAVE & SHARE */}
      {(activeView === 'save' || activeView === 'share') && (
        <ShareExportView
          workspace={activeWorkspace}
          allWorkspaces={workspaces}
          printSpecs={printSpecs}
          creatorName={
            dbUser?.username ||
            firebaseUser?.displayName ||
            dbUser?.email ||
            'Student'
          }
          activeTab={activeView}
          onChangeTab={(tab) => {
            if (tab === 'save' || tab === 'share') {
              navigateTo(tab);
            }
          }}
          onRenameWorkspace={(name) =>
            updateWorkspace(activeWorkspace.id, (ws) => ({ ...ws, name }))
          }
          onSelectWorkspace={(wsId) => setActiveWsId(wsId)}
          onChangePrintSpecs={(next) => {
            setPrintSpecs(next);
            savePrintSpecs(userKey, next);
          }}
          onImportWorkspaces={(list) => {
            setWorkspaces(list);
            setActiveWsId(list[0]?.id || '');
          }}
          onSaveToLocalStorage={handleSaveToDeviceNow}
        />
      )}

      {/* VIEW 3: SECTIONS 01-06 */}
      {isSectionView && (
        <div className="space-y-4">
          {/* Section Micro-Breadcrumb + Entry Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => navigateTo('progress')}
                className="font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
              >
                Progress Tracker
              </button>
              <span>/</span>
              <span>Section {activeSecIndex} of 06</span>
              <span>·</span>
              <span>
                {activeSecIndex === '03' || activeSecIndex === '04'
                  ? `Configurable (${activeItem.algorithmMode === 'separate' ? 'Separate' : 'Single'})`
                  : activeItem.architecture === 'single'
                    ? 'Single shared set'
                    : 'Separate per class'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Entry:
              </span>
              <select
                value={activeItem.id}
                onChange={(e) =>
                  updateWorkspace(activeWorkspace.id, (ws) => ({
                    ...ws,
                    activeItemId: e.target.value,
                  }))
                }
                aria-label="Select Practical Entry"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 font-mono text-xs font-semibold text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              >
                {activeWorkspace.items.map((it) => {
                  const ext = langExt(it.language);
                  const clsLabel = it.classes[0]?.name || 'Program';
                  return (
                    <option key={it.id} value={it.id}>
                      {String(it.slNo).padStart(2, '0')}. {clsLabel}
                      {ext}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {/* Section Title Row + Header Toggles */}
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {subViewBreadcrumbLabel(activeSecIndex)}
              </h1>
              <div className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                {currentClass?.name || 'Program'}
                {langExt(activeItem.language)} · {langDisplayName(activeItem.language)}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeSecIndex === '01' && statusToggleButton('question', 'Question')}

              {activeSecIndex === '02' && (
                <>
                  <button
                    type="button"
                    onClick={() => navigateTo('debug')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-cyan-300 hover:border-blue-500"
                  >
                    <Bug className="h-3.5 w-3.5" />
                    IPO &amp; Dry-Run Debug
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRunProgram()}
                    disabled={isRunning}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs"
                  >
                    {isRunning ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    Run Program
                    <span className="rounded bg-emerald-700/80 px-1.5 py-0.5 font-mono text-[10px]">
                      Ctrl+Enter
                    </span>
                  </button>
                  {statusToggleButton('sourceCode', 'Source Code')}
                </>
              )}

              {activeSecIndex === 'debug' && (
                <>
                  <button
                    type="button"
                    onClick={() => navigateTo('02')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    02. Code Editor
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDebugStepIdx(0);
                      setDebugRunRev((r) => r + 1);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    <Bug className="h-3.5 w-3.5" />
                    Dry-Run Trace ({ipoReport.steps.length} steps)
                  </button>
                </>
              )}

              {(activeSecIndex === '03' || activeSecIndex === '04') && (
                <>
                  {statusToggleButton('algorithm', 'Algorithm')}
                  {statusToggleButton('flowchart', 'Flowchart')}
                </>
              )}

              {activeSecIndex === '05' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const next = {
                        ...autoDetectPrefs,
                        enabled: !autoDetectPrefs.enabled,
                        vdt: true,
                      };
                      setAutoDetectPrefs(next);
                      saveAutoDetectPrefs(userKey, next);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      autoDetectPrefs.enabled && autoDetectPrefs.vdt
                        ? 'border-blue-500/70 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-cyan-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Auto-Detect VDT: {autoDetectPrefs.enabled && autoDetectPrefs.vdt ? 'ON' : 'OFF'}
                  </button>
                  {statusToggleButton('vdt', 'VDT')}
                </>
              )}

              {activeSecIndex === '06' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const next = {
                        ...autoDetectPrefs,
                        enabled: true,
                        output: !autoDetectPrefs.output,
                      };
                      setAutoDetectPrefs(next);
                      saveAutoDetectPrefs(userKey, next);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                      autoDetectPrefs.enabled && autoDetectPrefs.output
                        ? 'border-blue-500/70 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-cyan-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Auto Output: {autoDetectPrefs.enabled && autoDetectPrefs.output ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = {
                        ...autoDetectPrefs,
                        enabled: true,
                        comments: !autoDetectPrefs.comments,
                      };
                      setAutoDetectPrefs(next);
                      saveAutoDetectPrefs(userKey, next);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                      autoDetectPrefs.enabled && autoDetectPrefs.comments
                        ? 'border-blue-500/70 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-cyan-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Auto Comments: {autoDetectPrefs.enabled && autoDetectPrefs.comments ? 'ON' : 'OFF'}
                  </button>
                  {statusToggleButton('output', 'Output')}
                  {statusToggleButton('comments', 'Comments')}
                </>
              )}
            </div>
          </div>

          {/* ============================================================== */}
          {/* SECTION 01: QUESTION                                           */}
          {/* ============================================================== */}
          {activeSecIndex === '01' && (
            <div
              className="space-y-4"
              onPaste={(e) => handlePasteEvent('questionImages', e)}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Question Images{' '}
                    <span className="font-mono font-normal text-slate-500 dark:text-slate-400">
                      ({activeItem.questionImages.length} imported)
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Upload 1 or more question images or paste screenshots directly from your clipboard. Imported images serve directly as the Question in PDF, ZIP, and Print exports.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">
                    <Upload className="h-3.5 w-3.5" /> Upload Image(s)
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) =>
                        appendImageFiles('questionImages', Array.from(e.target.files || []))
                      }
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void handlePasteFromClipboardButton('questionImages')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" /> Paste Screenshot
                  </button>
                </div>
              </div>

              {clipboardNotice && (
                <div className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/35 px-3 py-1.5 text-xs text-amber-800 dark:text-amber-200">
                  {clipboardNotice}
                </div>
              )}

              {/* Drag-drop zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragTarget('questionImages');
                }}
                onDragLeave={() => setDragTarget(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragTarget(null);
                  appendImageFiles('questionImages', Array.from(e.dataTransfer.files || []));
                }}
                className={`rounded-xl border-2 border-dashed p-6 text-center transition ${
                  dragTarget === 'questionImages'
                    ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/35'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/50'
                }`}
              >
                <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  Drag and drop image files here, click <strong>Upload Image(s)</strong>, or press{' '}
                  <kbd className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-white">
                    Ctrl+V
                  </kbd>{' '}
                  /{' '}
                  <kbd className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-white">
                    Cmd+V
                  </kbd>{' '}
                  to paste screenshots directly.
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  All imported images are embedded directly into PDF, ZIP of Images, and Print exports.
                </div>
              </div>

              {activeItem.questionImages.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {activeItem.questionImages.map((img) => (
                    <div
                      key={img.id}
                      className="relative rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 space-y-1.5"
                    >
                      <img
                        src={img.dataUrl}
                        alt={img.name}
                        className="max-h-52 w-full object-contain rounded-lg bg-slate-50 dark:bg-slate-950"
                      />
                      <div className="flex items-center justify-between gap-2 px-1 text-[11px]">
                        <span className="truncate font-mono text-slate-600 dark:text-slate-300">
                          {img.name}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateItem(activeItem.id, {
                              questionImages: activeItem.questionImages.filter(
                                (x) => x.id !== img.id
                              ),
                            })
                          }
                          className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="Remove image"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                  Problem Statement Text (optional alongside Question images)
                </label>
                <textarea
                  rows={5}
                  value={activeItem.questionText}
                  onChange={(e) => updateItem(activeItem.id, { questionText: e.target.value })}
                  placeholder="Enter the practical problem statement..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3.5 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                  Additional Notes / Constraints
                </label>
                <textarea
                  rows={2}
                  value={activeItem.questionNotes}
                  onChange={(e) => updateItem(activeItem.id, { questionNotes: e.target.value })}
                  placeholder="Optional constraints, board year, or marks breakdown..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              {/* Bottom Step Bar */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => navigateTo('progress')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Progress Tracker
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('02')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  02. Program <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 02: PROGRAM & STACKED LIVE EXECUTION CONSOLE           */}
          {/* ============================================================== */}
          {activeSecIndex === '02' && currentClass && (
            <div className="space-y-4">
              {/* Comment Requirement & Inline Auto-Tools Banner */}
              <div
                className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                  commentRequirementSatisfied
                    ? 'border-emerald-500/60 bg-emerald-50/70 dark:bg-emerald-950/30'
                    : 'border-amber-500/60 bg-amber-50/70 dark:bg-amber-950/30'
                }`}
              >
                <div className="space-y-0.5 text-xs">
                  <div
                    className={`flex items-center gap-1.5 font-bold ${
                      commentRequirementSatisfied
                        ? 'text-emerald-800 dark:text-emerald-300'
                        : 'text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {commentRequirementSatisfied ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0" />
                    )}
                    {commentRequirementSatisfied
                      ? `Comment requirement satisfied (${inlineCommentCount} of ${minCommentsRequired} minimum comments)`
                      : `Add more inline comments (${inlineCommentCount} of ${minCommentsRequired} minimum comments detected)`}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Tip: Place <code className="font-mono">/** Description */</code> Javadoc or inline comments near variables and key logic blocks so VDT &amp; Algorithm extraction can use your descriptions.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowMainGen((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500"
                  >
                    <Code2 className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
                    Auto-Generate Main
                  </button>
                  <button
                    type="button"
                    onClick={handleAutoExtractVdt}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Auto-Update VDT
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAutoGenerateAlgoFromSection02()}
                    disabled={isGeneratingAlgo}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 disabled:opacity-60"
                  >
                    {isGeneratingAlgo ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <GitBranch className="h-3.5 w-3.5 text-emerald-500" />
                    )}
                    Auto-Generate Algo &amp; Flowchart
                  </button>
                </div>
              </div>

              {(showMainGen || mainAnalysis.codeShape !== 'has-main') && (
                <MainMethodGeneratorPanel
                  analysis={mainAnalysis}
                  code={currentCode}
                  onInsertMain={(updatedCode, andRun) => {
                    updateItem(activeItem.id, {
                      programsByClass: {
                        ...activeItem.programsByClass,
                        [currentClass.id]: updatedCode,
                      },
                    });
                    if (andRun) {
                      setTimeout(() => void handleRunProgram(), 50);
                    }
                  }}
                />
              )}

              {/* Project Files, Class Rename, Language, Architecture & Reset Toolbar */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">
                      Project files:
                    </span>
                    {activeItem.classes.map((cls) => (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => setActiveClassId(cls.id)}
                        className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition ${
                          currentClass.id === cls.id
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {cls.name}
                        {langExt(activeItem.language)}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handleAddClass}
                      className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-blue-500"
                    >
                      + Class
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowFilesDrawer((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                        showFilesDrawer
                          ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-cyan-300'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                      }`}
                    >
                      <FolderOpen className="h-3.5 w-3.5 text-amber-500" />
                      Data Files ({(activeItem.managedFiles || []).length})
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={currentClass.name}
                      aria-label="Class name"
                      onChange={(e) => {
                        const nextName =
                          e.target.value.replace(/[^A-Za-z0-9_]/g, '') || 'Main';
                        updateItem(activeItem.id, {
                          classes: activeItem.classes.map((c) =>
                            c.id === currentClass.id ? { ...c, name: nextName } : c
                          ),
                        });
                      }}
                      className="w-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-800 dark:text-slate-100"
                    />
                    <select
                      value={activeItem.language}
                      aria-label="Program Language"
                      onChange={(e) =>
                        handleChangeItemLanguage(
                          activeItem.id,
                          e.target.value as ProgrammingLanguage
                        )
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      <option value="java">Java (.java)</option>
                      <option value="python">Python (.py)</option>
                      <option value="qbasic">QBasic (.bas)</option>
                    </select>
                    <select
                      value={activeItem.architecture}
                      aria-label="Class Architecture"
                      onChange={(e) =>
                        updateItem(activeItem.id, {
                          architecture: e.target.value as ClassArchitecture,
                        })
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      <option value="single">Single Class</option>
                      <option value="inheritance">Inheritance</option>
                      <option value="multi-class">Multi-Class</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleResetStarter}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                    >
                      <RotateCcw className="h-3 w-3" /> Reset Starter
                    </button>
                  </div>
                </div>

                {/* Collapsible Virtual Data Files Drawer */}
                {showFilesDrawer && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        Virtual Workspace Data Files (.txt / .dat / .csv)
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={newFileName}
                          onChange={(e) => setNewFileName(e.target.value)}
                          placeholder="students.txt"
                          className="w-36 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-xs"
                        />
                        <button
                          type="button"
                          onClick={handleAddWorkspaceFile}
                          className="inline-flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          <FilePlus2 className="h-3.5 w-3.5" /> Add File
                        </button>
                      </div>
                    </div>
                    {(activeItem.managedFiles || []).length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No files yet. Files created or read via Java FileWriter/BufferedReader, Python open(), or QBasic OPEN #1 appear here live.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {(activeItem.managedFiles || []).map((vf) => (
                          <div
                            key={vf.id}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 p-2.5 space-y-1.5"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-mono font-bold text-blue-700 dark:text-cyan-400">
                                {vf.name}{' '}
                                <span className="text-[10px] text-slate-400">
                                  ({vf.origin})
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateItem(activeItem.id, {
                                    managedFiles: (activeItem.managedFiles || []).filter(
                                      (f) => f.id !== vf.id
                                    ),
                                  })
                                }
                                className="text-rose-600 hover:underline text-[11px]"
                              >
                                Delete
                              </button>
                            </div>
                            <textarea
                              rows={3}
                              value={vf.content}
                              onChange={(e) =>
                                updateItem(activeItem.id, {
                                  managedFiles: (activeItem.managedFiles || []).map((f) =>
                                    f.id === vf.id ? { ...f, content: e.target.value } : f
                                  ),
                                })
                              }
                              className="w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 font-mono text-[11px]"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Code Editor Card with Legend-Matched Token Highlighting */}
                <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-3.5 py-2 text-xs">
                    <span className="font-mono font-bold text-slate-100">
                      {currentClass.name}
                      {langExt(activeItem.language)}
                    </span>
                    <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono text-slate-400">
                      <span>{lineCount} lines</span>
                      <span>
                        {inlineCommentCount} comments / {minCommentsRequired} min
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowInlineIpo((v) => !v)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-sans font-semibold transition ${
                          showInlineIpo
                            ? 'border-cyan-400 bg-cyan-950/60 text-cyan-300'
                            : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-cyan-500'
                        }`}
                      >
                        <Bug className="h-3 w-3" /> {showInlineIpo ? 'Hide IPO Trace' : 'Inspect IPO & Debug'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRunProgram()}
                        disabled={isRunning}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[11px] font-sans font-bold text-white"
                      >
                        <Play className="h-3 w-3" /> Run
                      </button>
                    </div>
                  </div>
                  <div className="border-b border-slate-800/80 bg-slate-900/60 px-3.5 py-1 text-[10px] font-mono text-slate-400 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-3">
                      <span>IDE Syntax Ready:</span>
                      <span className="text-sky-400">Data Types</span>
                      <span className="text-purple-400">Keywords</span>
                      <span className="text-amber-300">Methods</span>
                      <span className="text-emerald-400">Strings &amp; Numbers</span>
                      <span className="text-slate-400">Comments / Javadoc</span>
                    </div>
                    {ipoReport.outputLineNumbers.length > 0 && (
                      <span className="text-emerald-400 tabular-nums">
                        Output lines highlighted ({ipoReport.outputLineNumbers.join(', ')})
                      </span>
                    )}
                  </div>
                  <SyntaxHighlightedCodeEditor
                    code={currentCode}
                    language={activeItem.language}
                    onKeyDown={handleEditorKeyDown}
                    onChange={(next) => {
                      updateItem(activeItem.id, {
                        programsByClass: {
                          ...activeItem.programsByClass,
                          [currentClass.id]: next,
                        },
                      });
                    }}
                    activeDebugLine={showInlineIpo ? activeDebugStep?.lineNo ?? null : null}
                    errorLines={ipoReport.errorLineNumbers}
                    outputLines={ipoReport.outputLineNumbers}
                    focusLine={focusEditorLine}
                    rows={16}
                  />
                </div>

                {showInlineIpo && (
                  <IpoDebuggerPanel
                    report={ipoReport}
                    activeStepIdx={debugStepIdx}
                    onChangeStepIdx={setDebugStepIdx}
                    onRerunTrace={() => {
                      setDebugStepIdx(0);
                      setDebugRunRev((r) => r + 1);
                    }}
                    onFocusLine={(ln) => setFocusEditorLine(ln)}
                  />
                )}
              </div>

              {/* Stacked Execute Program Console Card directly below Editor (Screenshot 3) */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                      <Terminal className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                      Execute {activeItem.language === 'python' ? 'Python' : activeItem.language === 'qbasic' ? 'QBasic' : 'Java'} Program
                    </span>
                    <span className="rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-cyan-300">
                      Live-linked with Section 06 Output
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowTestCases((v) => !v)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                        showTestCases
                          ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-cyan-300'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                      }`}
                    >
                      Auto Test Cases
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRandomInput((v) => !v)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                        showRandomInput
                          ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-cyan-300'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                      }`}
                    >
                      Random Value Generator
                    </button>
                  </div>
                </div>

                {/* Program Input (stdin) */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      Program Input (stdin — separate each input value on a new line)
                    </span>
                    <span className="text-slate-400 font-mono">
                      Synced with Sample Input for {currentClass.name}
                      {langExt(activeItem.language)}
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={activeItem.sampleInputText}
                    onKeyDown={handleEditorKeyDown}
                    onChange={(e) =>
                      updateItem(activeItem.id, { sampleInputText: e.target.value })
                    }
                    placeholder="Type pre-filled console inputs separated by newlines..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                {showTestCases && (
                  <TestCaseGeneratorPanel
                    item={activeItem}
                    code={currentCode}
                    onUseStdin={(stdin, andRun) => {
                      updateItem(activeItem.id, { sampleInputText: stdin });
                      if (andRun) void handleRunProgram(stdin);
                    }}
                    onExecuteSingleTest={async (stdin) => {
                      const sources = activeItem.classes.map((cls) => ({
                        name: cls.name,
                        code: activeItem.programsByClass[cls.id] || '',
                      }));
                      const { record } = await executePdmProgram({
                        language: activeItem.language,
                        sources,
                        entryClassName: currentClass.name || 'Main',
                        stdin,
                        pauseOnEof: false,
                        workspaceFiles: activeItem.managedFiles || [],
                        format:
                          activeItem.preferredOutputFormat ||
                          defaultFormatForLanguage(activeItem.language),
                      });
                      return {
                        exitCode: record.exitCode,
                        stdout: record.stdout,
                        stderr: record.stderr,
                        durationMs: record.durationMs,
                      };
                    }}
                  />
                )}

                {showRandomInput && (
                  <RandomInputGeneratorPanel
                    onApplyInput={(text, mode) => {
                      const next =
                        mode === 'replace'
                          ? text
                          : activeItem.sampleInputText
                            ? `${activeItem.sampleInputText}\n${text}`
                            : text;
                      updateItem(activeItem.id, { sampleInputText: next });
                    }}
                  />
                )}

                <IdeOutputWindow
                  language={activeItem.language}
                  format={
                    activeItem.preferredOutputFormat ||
                    defaultFormatForLanguage(activeItem.language)
                  }
                  onChangeFormat={(fmt) =>
                    updateItem(activeItem.id, { preferredOutputFormat: fmt })
                  }
                  executedOutput={activeItem.executedOutput}
                  terminalUsername={activeWorkspace.terminalUsername || 'Student'}
                  onChangeTerminalUsername={(val) =>
                    updateWorkspace(activeWorkspace.id, (ws) => ({
                      ...ws,
                      terminalUsername: val,
                    }))
                  }
                  terminalProjectName={activeItem.terminalProjectName || 'PracticalLab'}
                  onChangeTerminalProjectName={(val) =>
                    updateItem(activeItem.id, { terminalProjectName: val })
                  }
                  skipPrefilledInput={skipPrefilledInput}
                  onToggleSkipPrefilledInput={setSkipPrefilledInput}
                  isRunning={isRunning}
                  onRunProgram={() => void handleRunProgram()}
                  onClearOutput={() => updateItem(activeItem.id, { executedOutput: null })}
                  onSubmitInteractiveInput={handleSubmitInteractiveInput}
                  onCopyToManualOutput={(txt) =>
                    updateItem(activeItem.id, { outputText: txt })
                  }
                />
              </div>

              {/* Bottom Step Bar */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => navigateTo('01')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> 01. Question
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('debug')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  02b. IPO &amp; Dry-Run Debug <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION DEBUG: IPO CYCLE & LOGICAL ERROR DRY-RUN DEBUGGER      */}
          {/* ============================================================== */}
          {activeSecIndex === 'debug' && currentClass && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div className="lg:col-span-5 space-y-2">
                  <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-3.5 py-2 text-xs">
                      <span className="font-mono font-bold text-slate-100">
                        Live Code Watch — {currentClass.name}
                        {langExt(activeItem.language)}
                      </span>
                      {activeDebugStep && (
                        <span className="font-mono text-[11px] text-cyan-400 tabular-nums">
                          Line {activeDebugStep.lineNo}
                        </span>
                      )}
                    </div>
                    <SyntaxHighlightedCodeEditor
                      code={currentCode}
                      language={activeItem.language}
                      onChange={(next) => {
                        updateItem(activeItem.id, {
                          programsByClass: {
                            ...activeItem.programsByClass,
                            [currentClass.id]: next,
                          },
                        });
                      }}
                      activeDebugLine={activeDebugStep?.lineNo ?? null}
                      errorLines={ipoReport.errorLineNumbers}
                      outputLines={ipoReport.outputLineNumbers}
                      focusLine={focusEditorLine}
                      rows={14}
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-1.5">
                    <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                      Program Input (stdin — edit to test input mismatches)
                    </label>
                    <textarea
                      rows={3}
                      value={activeItem.sampleInputText}
                      onChange={(e) =>
                        updateItem(activeItem.id, { sampleInputText: e.target.value })
                      }
                      placeholder="Type console inputs line by line..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                    />

                    {/* Stepwise Output Below Program Input */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                          <Terminal className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
                          Stepwise Output (Step {ipoReport.steps.length === 0 ? 0 : debugStepIdx + 1} of {ipoReport.steps.length})
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDebugStepIdx((idx) => Math.max(0, idx - 1))}
                            disabled={debugStepIdx <= 0}
                            className="rounded px-1.5 py-0.5 text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 disabled:opacity-40"
                          >
                            Prev
                          </button>
                          <button
                            type="button"
                            onClick={() => setDebugStepIdx((idx) => Math.min(ipoReport.steps.length - 1, idx + 1))}
                            disabled={debugStepIdx >= ipoReport.steps.length - 1}
                            className="rounded px-1.5 py-0.5 text-[10px] font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40"
                          >
                            Next Step
                          </button>
                        </div>
                      </div>

                      {/* Input Mismatch Alert if any input failed */}
                      {(() => {
                        const mismatch = ipoReport.inputs.find((i) => i.status !== 'matched');
                        if (!mismatch) return null;
                        return (
                          <div className="rounded-lg border border-rose-300 dark:border-rose-700/80 bg-rose-50/70 dark:bg-rose-950/40 p-2 text-[11px] text-rose-800 dark:text-rose-200 space-y-1">
                            <div className="flex items-center justify-between gap-1 font-bold">
                              <span className="flex items-center gap-1">
                                <AlertCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                                Input Mismatch: {mismatch.varName} ({mismatch.declaredType})
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const sIdx = ipoReport.steps.findIndex((s) => s.stepIndex === mismatch.stepIndex);
                                  if (sIdx >= 0) setDebugStepIdx(sIdx);
                                  setFocusEditorLine(mismatch.lineNo);
                                }}
                                className="text-[10px] underline font-semibold text-rose-700 dark:text-rose-300 hover:text-rose-900"
                              >
                                Jump to Step {mismatch.stepIndex + 1}
                              </button>
                            </div>
                            <p className="text-[10px] leading-tight text-rose-700 dark:text-rose-300">
                              Stdin Line {mismatch.stdinLine}, Col {mismatch.stdinCol}: got token {JSON.stringify(mismatch.rawToken || '')}. {mismatch.reason}
                            </p>
                          </div>
                        );
                      })()}

                      {/* Stepwise stdout cumulative container */}
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-950 p-2.5 font-mono text-[11px] text-slate-100 min-h-[90px] max-h-[170px] overflow-y-auto space-y-1">
                        {(() => {
                          const stepsSoFar = ipoReport.steps.slice(0, debugStepIdx + 1);
                          const outputSteps = stepsSoFar.filter((s) => s.isOutputLine && s.outputText);
                          const currentStep = ipoReport.steps[debugStepIdx];

                          if (outputSteps.length === 0 && !currentStep?.errorMessage) {
                            return (
                              <div className="text-slate-500 italic text-[10px] py-4 text-center">
                                No stdout produced up to Step {debugStepIdx + 1}. Step forward or edit stdin to trace output.
                              </div>
                            );
                          }

                          return (
                            <>
                              {outputSteps.map((s, idx) => {
                                const isCurrent = s.stepIndex === currentStep?.stepIndex;
                                return (
                                  <div
                                    key={idx}
                                    className={`flex items-start gap-1.5 leading-snug ${
                                      isCurrent ? 'text-cyan-300 font-semibold' : 'text-slate-200'
                                    }`}
                                  >
                                    <span className="text-[9.5px] text-slate-500 shrink-0">
                                      L{s.lineNo}:
                                    </span>
                                    <span className="whitespace-pre-wrap break-all">{s.outputText}</span>
                                    {isCurrent && (
                                      <span className="ml-auto text-[9px] font-sans px-1 py-0.2 rounded bg-cyan-950 text-cyan-400 border border-cyan-800 shrink-0">
                                        Active
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                              {currentStep?.errorMessage && (
                                <div className="text-rose-400 font-semibold text-[10px] border-t border-rose-900/60 pt-1">
                                  ❌ Line {currentStep.lineNo}: {currentStep.errorMessage}
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <IpoDebuggerPanel
                    report={ipoReport}
                    activeStepIdx={debugStepIdx}
                    onChangeStepIdx={setDebugStepIdx}
                    onRerunTrace={() => {
                      setDebugStepIdx(0);
                      setDebugRunRev((r) => r + 1);
                    }}
                    onFocusLine={(ln) => setFocusEditorLine(ln)}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => navigateTo('02')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> 02. Program
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('03')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  03. Algorithm <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 03 & 04: ALGORITHM & FLOWCHART STUDIO                  */}
          {/* ============================================================== */}
          {(activeSecIndex === '03' || activeSecIndex === '04') && currentClass && (
            <div className="space-y-4">
              {activeItem.classes.length > 1 && activeItem.algorithmMode === 'separate' && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-500 dark:text-slate-400">
                    Active Class:
                  </span>
                  {activeItem.classes.map((cls) => (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => setActiveClassId(cls.id)}
                      className={`rounded-lg px-2.5 py-1 font-mono text-xs font-semibold ${
                        cls.id === currentClass.id
                          ? 'bg-blue-600 text-white'
                          : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {cls.name}
                      {langExt(activeItem.language)}
                    </button>
                  ))}
                </div>
              )}

              <BlockFlowchartStudio
                item={activeItem}
                activeClassId={currentClass.id}
                onUpdateItem={(patch) => updateItem(activeItem.id, patch)}
                focusTab={activeSecIndex === '04' ? 'flowchart' : 'algorithm'}
              />

              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => navigateTo(activeSecIndex === '04' ? '03' : '02')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {activeSecIndex === '04' ? '03. Algorithm' : '02. Program'}
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo(activeSecIndex === '03' ? '04' : '05')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  {activeSecIndex === '03'
                    ? '04. Flowchart'
                    : '05. Variable Declaration Table'}{' '}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 05: VARIABLE DECLARATION TABLE                         */}
          {/* ============================================================== */}
          {activeSecIndex === '05' && currentClass && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      VDT — {currentClass.name}
                      {langExt(activeItem.language)}
                    </h2>
                    {activeItem.classes.length > 1 && (
                      <div className="flex gap-1">
                        {activeItem.classes.map((cls) => (
                          <button
                            key={cls.id}
                            type="button"
                            onClick={() => setActiveClassId(cls.id)}
                            className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                              cls.id === currentClass.id
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {cls.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Matches closest <code className="font-mono">/** ... */</code> Javadoc first, then{' '}
                    <code className="font-mono">//</code> on the same line, one above, or one below. Smart defaults apply for loop counters and standard objects.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAutoExtractVdt}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Auto-Update VDT
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const blank: VariableRow = {
                        id: `vdt-${Date.now()}`,
                        name: '',
                        dataType: 'int',
                        scope: 'Local',
                        description: '',
                      };
                      updateItem(activeItem.id, {
                        vdtByClass: {
                          ...activeItem.vdtByClass,
                          [currentClass.id]: [...vdtRows, blank],
                        },
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Variable Row
                  </button>
                </div>
              </div>

              {/* Validation Status Banner */}
              <div
                className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold ${
                  vdtAllValid
                    ? 'border-emerald-500/60 bg-emerald-50/70 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-300'
                    : 'border-amber-500/60 bg-amber-50/70 dark:bg-amber-950/35 text-amber-800 dark:text-amber-300'
                }`}
              >
                {vdtAllValid ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    All {vdtRows.length} variables are defined with name, data type, and description.
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {vdtRows.length === 0
                      ? 'No variables listed yet — click Auto-Update VDT to extract all fields, parameters, and loop variables from your code.'
                      : 'Complete all variable names, data types, and descriptions (or click Auto-Update VDT to sync missing program variables).'}
                  </>
                )}
              </div>

              {/* VDT Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      <th className="py-2.5 px-3 w-40">Variable Name</th>
                      <th className="py-2.5 px-3 w-36">Data Type</th>
                      <th className="py-2.5 px-3 w-32">Scope</th>
                      <th className="py-2.5 px-3">Description</th>
                      <th className="py-2.5 px-3 w-12 text-center">Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {vdtRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-8 text-center text-slate-500 dark:text-slate-400"
                        >
                          Click <strong>Auto-Update VDT</strong> above to detect all variables automatically.
                        </td>
                      </tr>
                    ) : (
                      vdtRows.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.name}
                              onChange={(e) =>
                                handleUpdateVdtRow(row.id, { name: e.target.value })
                              }
                              className="w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.dataType}
                              onChange={(e) =>
                                handleUpdateVdtRow(row.id, { dataType: e.target.value })
                              }
                              className="w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
                            />
                          </td>
                          <td className="p-2">
                            <select
                              value={row.scope}
                              onChange={(e) =>
                                handleUpdateVdtRow(row.id, {
                                  scope: e.target.value as VariableRow['scope'],
                                })
                              }
                              className="w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                            >
                              {(
                                ['Global', 'Field', 'Constructor', 'Method', 'Loop', 'Local'] as const
                              ).map((sc) => (
                                <option key={sc} value={sc}>
                                  {sc}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.description}
                              onChange={(e) =>
                                handleUpdateVdtRow(row.id, { description: e.target.value })
                              }
                              className="w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                            />
                          </td>
                          <td className="p-2 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                updateItem(activeItem.id, {
                                  vdtByClass: {
                                    ...activeItem.vdtByClass,
                                    [currentClass.id]: vdtRows.filter(
                                      (r) => r.id !== row.id
                                    ),
                                  },
                                })
                              }
                              aria-label="Delete variable row"
                              className="rounded p-1 text-slate-400 hover:text-rose-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Bottom Step Bar */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => navigateTo('04')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> 04. Flowchart
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('06')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  06. Output <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 06: OUTPUT, SCREENSHOTS & COMMENTS                     */}
          {/* ============================================================== */}
          {activeSecIndex === '06' && currentClass && (
            <div
              className="space-y-4"
              onPaste={(e) => handlePasteEvent('outputImages', e)}
            >
              {/* Executed IDE Output Window Card */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                      <Terminal className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                      Executed IDE Output Window ({activeItem.language === 'python' ? 'Python' : activeItem.language === 'qbasic' ? 'QBasic' : 'Java'})
                    </span>
                    <span className="rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-cyan-300">
                      Live-linked with Section 02 Program
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowTestCases((v) => !v)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                    >
                      Auto Test Cases
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRandomInput((v) => !v)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                    >
                      Random Value Generator
                    </button>
                  </div>
                </div>

                {showTestCases && (
                  <TestCaseGeneratorPanel
                    item={activeItem}
                    code={currentCode}
                    onUseStdin={(stdin, andRun) => {
                      updateItem(activeItem.id, { sampleInputText: stdin });
                      if (andRun) void handleRunProgram(stdin);
                    }}
                    onExecuteSingleTest={async (stdin) => {
                      const sources = activeItem.classes.map((cls) => ({
                        name: cls.name,
                        code: activeItem.programsByClass[cls.id] || '',
                      }));
                      const { record } = await executePdmProgram({
                        language: activeItem.language,
                        sources,
                        entryClassName: currentClass.name || 'Main',
                        stdin,
                        pauseOnEof: false,
                        workspaceFiles: activeItem.managedFiles || [],
                        format:
                          activeItem.preferredOutputFormat ||
                          defaultFormatForLanguage(activeItem.language),
                      });
                      return {
                        exitCode: record.exitCode,
                        stdout: record.stdout,
                        stderr: record.stderr,
                        durationMs: record.durationMs,
                      };
                    }}
                  />
                )}

                {showRandomInput && (
                  <RandomInputGeneratorPanel
                    onApplyInput={(text, mode) => {
                      const next =
                        mode === 'replace'
                          ? text
                          : activeItem.sampleInputText
                            ? `${activeItem.sampleInputText}\n${text}`
                            : text;
                      updateItem(activeItem.id, { sampleInputText: next });
                    }}
                  />
                )}

                <IdeOutputWindow
                  language={activeItem.language}
                  format={
                    activeItem.preferredOutputFormat ||
                    defaultFormatForLanguage(activeItem.language)
                  }
                  onChangeFormat={(fmt) =>
                    updateItem(activeItem.id, { preferredOutputFormat: fmt })
                  }
                  executedOutput={activeItem.executedOutput}
                  terminalUsername={activeWorkspace.terminalUsername || 'Student'}
                  onChangeTerminalUsername={(val) =>
                    updateWorkspace(activeWorkspace.id, (ws) => ({
                      ...ws,
                      terminalUsername: val,
                    }))
                  }
                  terminalProjectName={activeItem.terminalProjectName || 'PracticalLab'}
                  onChangeTerminalProjectName={(val) =>
                    updateItem(activeItem.id, { terminalProjectName: val })
                  }
                  skipPrefilledInput={skipPrefilledInput}
                  onToggleSkipPrefilledInput={setSkipPrefilledInput}
                  isRunning={isRunning}
                  onRunProgram={() => void handleRunProgram()}
                  onClearOutput={() => updateItem(activeItem.id, { executedOutput: null })}
                  onSubmitInteractiveInput={handleSubmitInteractiveInput}
                  onCopyToManualOutput={(txt) =>
                    updateItem(activeItem.id, { outputText: txt })
                  }
                />
              </div>

              {/* Output Screenshots & Images */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Output Screenshots &amp; Images{' '}
                      <span className="font-mono font-normal text-slate-500 dark:text-slate-400">
                        ({activeItem.outputImages.length} imported)
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Upload 1 or more output screenshots or paste copied images directly from your clipboard. Imported images can be selected independently in Print &amp; Export specifications.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">
                      <Upload className="h-3.5 w-3.5" /> Upload Image(s)
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(e) =>
                          appendImageFiles('outputImages', Array.from(e.target.files || []))
                        }
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void handlePasteFromClipboardButton('outputImages')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                    >
                      <ClipboardPaste className="h-3.5 w-3.5" /> Paste Screenshot
                    </button>
                  </div>
                </div>

                {clipboardNotice && (
                  <div className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/35 px-3 py-1.5 text-xs text-amber-800 dark:text-amber-200">
                    {clipboardNotice}
                  </div>
                )}

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragTarget('outputImages');
                  }}
                  onDragLeave={() => setDragTarget(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragTarget(null);
                    appendImageFiles('outputImages', Array.from(e.dataTransfer.files || []));
                  }}
                  className={`rounded-xl border-2 border-dashed p-5 text-center transition ${
                    dragTarget === 'outputImages'
                      ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/35'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/50'
                  }`}
                >
                  <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    Drag and drop image files here, click <strong>Upload Image(s)</strong>, or press{' '}
                    <kbd className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-white">
                      Ctrl+V
                    </kbd>{' '}
                    /{' '}
                    <kbd className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-white">
                      Cmd+V
                    </kbd>{' '}
                    to paste screenshots directly.
                  </div>
                </div>

                {activeItem.outputImages.length > 0 && (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {activeItem.outputImages.map((img) => (
                      <div
                        key={img.id}
                        className="relative rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 space-y-1.5"
                      >
                        <img
                          src={img.dataUrl}
                          alt={img.name}
                          className="max-h-48 w-full object-contain rounded-lg bg-slate-50 dark:bg-slate-950"
                        />
                        <div className="flex items-center justify-between gap-2 px-1 text-[11px]">
                          <span className="truncate font-mono text-slate-600 dark:text-slate-300">
                            {img.name}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateItem(activeItem.id, {
                                outputImages: activeItem.outputImages.filter(
                                  (x) => x.id !== img.id
                                ),
                              })
                            }
                            className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Remove screenshot"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Side-by-side Sample Input & Observed Console Output */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                    Sample Input (optional text)
                  </label>
                  <textarea
                    rows={5}
                    value={activeItem.sampleInputText}
                    onChange={(e) =>
                      updateItem(activeItem.id, { sampleInputText: e.target.value })
                    }
                    placeholder="Sample stdin values..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                    Observed Console Output (optional text)
                  </label>
                  <textarea
                    rows={5}
                    value={activeItem.outputText}
                    onChange={(e) =>
                      updateItem(activeItem.id, { outputText: e.target.value })
                    }
                    placeholder="Paste or type the console transcript..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Documentation Comments / Remarks */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                  Documentation Comments / Remarks
                </label>
                <textarea
                  rows={3}
                  value={activeItem.commentsText}
                  onChange={(e) =>
                    updateItem(activeItem.id, { commentsText: e.target.value })
                  }
                  placeholder="Edge cases checked, complexity remarks, or teacher review comments..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              {/* Bottom Step Bar */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => navigateTo('05')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> 05. Variable Declaration Table
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('progress')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  Return to Progress Tracker <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <WorkspaceUtilityPopups tools={utilityTools} scopeLabel="Computer Lab" />
    </div>
  );
};
