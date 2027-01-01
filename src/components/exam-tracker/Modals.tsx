import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Crop,
  Download,
  ExternalLink,
  FileText,
  ImagePlus,
  Info,
  Plus,
  RefreshCw,
  RotateCw,
  ScanLine,
  Scissors,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ddMmYyyyToIso, isoToDdMmYyyy } from '../../lib/examLedgerSync';
import {
  resolveConceptsForChapter,
  resolveEffectiveSubjectsForBoardAndClass,
  type ContributorSyllabusPack,
} from '../../lib/contributorModules';
import { decodeExamCode, generateExamCode } from './examCode';
import { PdfCropEditorModal } from './PdfCropEditorModal';
import {
  ALL_CLASSES,
  BUILTIN_BOARDS,
  BUILTIN_CENTRES,
  BUILTIN_EXAM_PRESETS,
  BUILTIN_SUBJECTS,
  getAllSyllabusPackages,
  getFilteredChapters,
  getFullChaptersForPackageAndSubjects,
  getModulesForPackageAndSubjects,
  REMINDER_OPTIONS,
  SLOT_META,
  SYLLABUS_STANDARD_LABELS,
  TYPE_SCOPES,
  type AttachmentSlot,
  type CustomOptionsState,
  type ExamPresetCombo,
  type ExamRecord,
  type FileAttachmentRef,
  type MistakeConceptRef,
  type StatusMode,
  type StatusPhase,
  type TypeScope,
} from './types';
import {
  getFileBlobOfflineFirst,
  saveAndUploadExamMaterial,
  shareMaterialFile,
  triggerBlobDownload,
} from './vaultIdb';

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// ============================================================================
// 1. PDF SCANNER MODAL (Camera + Photo Import + Filters + jsPDF)
// ============================================================================
interface ScannedPage {
  id: string;
  dataUrl: string;
  rotation: number;
}

export const PdfScannerModal: React.FC<{
  open: boolean;
  defaultFileName: string;
  examCode: string;
  slot: AttachmentSlot;
  onClose: () => void;
  onCompiled: (ref: FileAttachmentRef) => void;
}> = ({ open, defaultFileName, examCode, slot, onClose, onCompiled }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'bw' | 'grayscale' | 'color'>('bw');
  const [fileName, setFileName] = useState(defaultFileName);
  const [pages, setPages] = useState<ScannedPage[]>([]);
  const [compiling, setCompiling] = useState(false);

  useEffect(() => {
    setFileName(defaultFileName.endsWith('.pdf') ? defaultFileName : `${defaultFileName}.pdf`);
  }, [defaultFileName]);

  useEffect(() => {
    if (!open) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setCameraActive(false);
      setPages([]);
      setCameraError(null);
    }
  }, [open]);

  if (!open) return null;

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setCameraError('Camera unavailable. Import photos from device below.');
    }
  };

  const captureFrame = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(v, 0, 0);
    setPages((prev) => [
      ...prev,
      { id: `pg-${Date.now()}-${Math.random()}`, dataUrl: canvas.toDataURL('image/jpeg', 0.92), rotation: 0 },
    ]);
  };

  const handleImportPhotos = async (files: FileList | null) => {
    if (!files) return;
    for (const f of Array.from(files)) {
      const reader = new FileReader();
      await new Promise<void>((resolve) => {
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            setPages((prev) => [
              ...prev,
              { id: `pg-${Date.now()}-${Math.random()}`, dataUrl: reader.result as string, rotation: 0 },
            ]);
          }
          resolve();
        };
        reader.readAsDataURL(f);
      });
    }
  };

  const renderFilteredImageDataUrl = (page: ScannedPage): Promise<{ dataUrl: string; w: number; h: number }> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const swap = page.rotation % 180 !== 0;
        const w = swap ? img.height : img.width;
        const h = swap ? img.width : img.height;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d')!;
        ctx.translate(w / 2, h / 2);
        ctx.rotate((page.rotation * Math.PI) / 180);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);

        if (filter !== 'color') {
          const imgData = ctx.getImageData(0, 0, w, h);
          const d = imgData.data;
          for (let i = 0; i < d.length; i += 4) {
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            const val = filter === 'bw' ? (lum > 152 ? 255 : Math.max(0, lum * 0.45)) : lum;
            d[i] = val;
            d[i + 1] = val;
            d[i + 2] = val;
          }
          ctx.putImageData(imgData, 0, 0);
        }
        resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.88), w, h });
      };
      img.src = page.dataUrl;
    });
  };

  const compilePdf = async () => {
    if (pages.length === 0) return;
    setCompiling(true);
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      for (let i = 0; i < pages.length; i++) {
        if (i > 0) doc.addPage();
        const rendered = await renderFilteredImageDataUrl(pages[i]);
        const ratio = Math.min((pageW - 24) / rendered.w, (pageH - 24) / rendered.h);
        const drawW = rendered.w * ratio;
        const drawH = rendered.h * ratio;
        doc.addImage(rendered.dataUrl, 'JPEG', (pageW - drawW) / 2, (pageH - drawH) / 2, drawW, drawH);
      }
      const blob = doc.output('blob');
      const safePdfName = fileName.trim().endsWith('.pdf') ? fileName.trim() : `${fileName.trim()}.pdf`;
      const ref = await saveAndUploadExamMaterial({
        file: blob,
        examCode,
        slot,
        originalName: safePdfName,
        source: 'scan',
      });
      onCompiled({ ...ref, fileName: safePdfName });
      onClose();
    } finally {
      setCompiling(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/65 p-3 sm:p-5">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="h-14 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-slate-100">
            <ScanLine className="w-4 h-4 text-blue-600" />
            <span>PDF Document Scanner · {SLOT_META[slot].short}</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2 justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void startCamera()}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 inline-flex items-center gap-1.5"
              >
                <Camera className="w-3.5 h-3.5" />
                {cameraActive ? 'Camera Ready' : 'Start Rear Camera'}
              </button>
              <label className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer inline-flex items-center gap-1.5">
                <ImagePlus className="w-3.5 h-3.5" />
                Import Photos
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleImportPhotos(e.target.files)}
                />
              </label>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 p-0.5">
              {(
                [
                  ['bw', 'B&W Crisp'],
                  ['grayscale', 'Grayscale'],
                  ['color', 'Original Color'],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                    filter === id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {cameraError && (
            <div className="p-2.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-200">
              {cameraError}
            </div>
          )}

          {cameraActive && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-black overflow-hidden relative">
              <video ref={videoRef} playsInline muted className="w-full max-h-64 object-contain" />
              <div className="p-2.5 bg-slate-900 flex items-center justify-center">
                <button
                  type="button"
                  onClick={captureFrame}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                >
                  Capture Page ({pages.length + 1})
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {pages.map((pg, idx) => (
              <div
                key={pg.id}
                className="rounded-lg border border-slate-200 dark:border-slate-800 p-2 bg-slate-50 dark:bg-slate-950 space-y-2"
              >
                <div className="aspect-[3/4] rounded overflow-hidden bg-white dark:bg-slate-900 flex items-center justify-center">
                  <img
                    src={pg.dataUrl}
                    alt={`Page ${idx + 1}`}
                    style={{
                      transform: `rotate(${pg.rotation}deg)`,
                      filter:
                        filter === 'bw'
                          ? 'grayscale(1) contrast(1.45)'
                          : filter === 'grayscale'
                            ? 'grayscale(1)'
                            : 'none',
                    }}
                    className="max-h-full max-w-full object-contain transition-transform"
                  />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-500">P{idx + 1}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        setPages((prev) => {
                          const next = [...prev];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          return next;
                        })
                      }
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"
                      title="Move Left"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === pages.length - 1}
                      onClick={() =>
                        setPages((prev) => {
                          const next = [...prev];
                          [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                          return next;
                        })
                      }
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"
                      title="Move Right"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPages((prev) =>
                          prev.map((p) => (p.id === pg.id ? { ...p, rotation: (p.rotation + 90) % 360 } : p))
                        )
                      }
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
                      title="Rotate 90°"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPages((prev) => prev.filter((p) => p.id !== pg.id))}
                      className="p-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="Remove Page"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {pages.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
              Capture pages with your camera or import images to compile a multi-page PDF.
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <span className="text-xs text-slate-500 shrink-0">PDF Filename:</span>
            <input
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-mono"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={pages.length === 0 || compiling}
              onClick={() => void compilePdf()}
              className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {compiling ? 'Compiling PDF...' : `Compile & Attach (${pages.length}p)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. OFFLINE FILE VIEWER MODAL
// ============================================================================
export const FileViewerModal: React.FC<{
  open: boolean;
  fileRef: FileAttachmentRef | null;
  examTitle: string;
  slotLabel: string;
  onClose: () => void;
}> = ({ open, fileRef, examTitle, slotLabel, onClose }) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [blobState, setBlobState] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);

  useEffect(() => {
    let revokedUrl: string | null = null;
    if (!open || !fileRef) {
      setObjectUrl(null);
      setBlobState(null);
      setError(null);
      setShareNote(null);
      return;
    }
    void (async () => {
      try {
        const res = await getFileBlobOfflineFirst(fileRef);
        revokedUrl = URL.createObjectURL(res.blob);
        setBlobState(res.blob);
        setObjectUrl(revokedUrl);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load file.');
      }
    })();
    return () => {
      if (revokedUrl) URL.revokeObjectURL(revokedUrl);
    };
  }, [open, fileRef]);

  if (!open || !fileRef) return null;

  const isPdf = fileRef.mimeType.includes('pdf') || fileRef.fileName.toLowerCase().endsWith('.pdf');
  const isImage = fileRef.mimeType.startsWith('image/');

  const handleShare = async () => {
    const status = await shareMaterialFile(fileRef, examTitle);
    setShareNote(
      status === 'shared'
        ? 'Shared via OS sheet'
        : status === 'downloaded'
          ? 'Downloaded & link copied'
          : 'Share cancelled'
    );
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/70 p-3 sm:p-5">
      <div className="w-full max-w-4xl h-[88vh] flex flex-col rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-mono text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {fileRef.fileName}
            </div>
            <div className="text-[11px] text-slate-500">
              {slotLabel} · {examTitle} · {formatBytes(fileRef.sizeBytes)} · Offline Vault Cached
            </div>
          </div>
          <div className="flex items-center gap-2">
            {shareNote && <span className="text-xs text-emerald-600 font-medium">{shareNote}</span>}
            <button
              type="button"
              onClick={() => void handleShare()}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share
            </button>
            <button
              type="button"
              disabled={!blobState}
              onClick={() => blobState && triggerBlobDownload(blobState, fileRef.fileName)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-slate-100 dark:bg-slate-950 overflow-auto flex items-center justify-center p-4">
          {error ? (
            <div className="text-sm text-rose-600">{error}</div>
          ) : !objectUrl ? (
            <div className="text-xs text-slate-500">Loading document from IndexedDB vault...</div>
          ) : isPdf ? (
            <iframe
              src={objectUrl}
              title={fileRef.fileName}
              className="w-full h-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
            />
          ) : isImage ? (
            <img
              src={objectUrl}
              alt={fileRef.fileName}
              className="max-w-full max-h-full rounded-lg border border-slate-200 dark:border-slate-800 object-contain"
            />
          ) : (
            <div className="max-w-md w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-3">
              <FileText className="w-10 h-10 text-blue-600 mx-auto" />
              <div className="font-mono text-sm font-semibold">{fileRef.fileName}</div>
              <p className="text-xs text-slate-500">
                Word / Office document stored offline. Use Share or Download to open in your editor.
              </p>
              <div className="flex justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1"
                >
                  <Share2 className="w-3.5 h-3.5" /> Share File
                </button>
                <button
                  type="button"
                  disabled={!blobState}
                  onClick={() => blobState && triggerBlobDownload(blobState, fileRef.fileName)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Download
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. EXAM FORM MODAL (All 8 Required Vertical Sections)
// ============================================================================
export const ExamFormModal: React.FC<{
  open: boolean;
  initialExam: ExamRecord | null;
  prefillDateDdMmYyyy?: string | null;
  prefillSubject?: string | null;
  prefillChapter?: string | null;
  existingCodes: string[];
  options: CustomOptionsState;
  contribSyllabusPacks?: ContributorSyllabusPack[];
  onUpdateOptions: (next: CustomOptionsState) => void;
  onSave: (exam: ExamRecord) => void;
  onClose: () => void;
  onOpenViewer: (ref: FileAttachmentRef, examTitle: string, slotLabel: string) => void;
  onOpenSyllabusManager?: () => void;
}> = ({
  open,
  initialExam,
  prefillDateDdMmYyyy,
  prefillSubject,
  prefillChapter,
  existingCodes,
  options,
  contribSyllabusPacks = [],
  onUpdateOptions,
  onSave,
  onClose,
  onOpenViewer,
  onOpenSyllabusManager,
}) => {
  const [name, setName] = useState('');
  const [typeBoard, setTypeBoard] = useState('ISC(SUBJECTIVE)');
  const [typeScope, setTypeScope] = useState<TypeScope>('MODULE');
  const [classes, setClasses] = useState<string[]>(['11']);
  const [subjects, setSubjects] = useState<string[]>(['Physics']);
  const [date, setDate] = useState(isoToDdMmYyyy(new Date().toISOString().slice(0, 10)));
  const [time, setTime] = useState('09:30');
  const [readingTime, setReadingTime] = useState(15);
  const [writingTime, setWritingTime] = useState(180);
  const [statusPhase, setStatusPhase] = useState<StatusPhase>('UPCOMING');
  const [statusMode, setStatusMode] = useState<StatusMode>('OFFLINE');
  const [centre, setCentre] = useState('School Examination Hall');
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState<number | null>(1440);
  const [fullMarks, setFullMarks] = useState<string>('100');
  const [marksScored, setMarksScored] = useState<string>('');
  const [syllabus, setSyllabus] = useState<string[]>([]);
  const [syllabusPackageId, setSyllabusPackageId] = useState<string>('default-std-11-12');
  const [moduleName, setModuleName] = useState<string>('');
  const [chapterWeightages, setChapterWeightages] = useState<Record<string, number>>({});
  const [mistakeChapters, setMistakeChapters] = useState<string[]>([]);
  const [mistakeConcepts, setMistakeConcepts] = useState<MistakeConceptRef[]>([]);
  const [customConceptChapter, setCustomConceptChapter] = useState('');
  const [customConceptName, setCustomConceptName] = useState('');
  const [notes, setNotes] = useState('');
  const [qp, setQp] = useState<FileAttachmentRef | null>(null);
  const [asFile, setAsFile] = useState<FileAttachmentRef | null>(null);
  const [cf, setCf] = useState<FileAttachmentRef | null>(null);
  const [ak, setAk] = useState<FileAttachmentRef | null>(null);

  const [manualCodeOverride, setManualCodeOverride] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [comboName, setComboName] = useState('');
  const [newBoard, setNewBoard] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newCentre, setNewCentre] = useState('');
  const [newChapter, setNewChapter] = useState('');
  const [newChapterSubj, setNewChapterSubj] = useState('Physics');
  const [newChapterClass, setNewChapterClass] = useState('11');
  const [shareFeedbackSlot, setShareFeedbackSlot] = useState<string | null>(null);
  const [scannerSlot, setScannerSlot] = useState<AttachmentSlot | null>(null);
  const [cropSlot, setCropSlot] = useState<{ slot: AttachmentSlot; file: Blob } | null>(null);
  const [uploadingSlot, setUploadingSlot] = useState<AttachmentSlot | null>(null);
  const [showAllSubjects, setShowAllSubjects] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialExam) {
      setName(initialExam.name);
      setTypeBoard(initialExam.typeBoard);
      setTypeScope(initialExam.typeScope);
      setClasses(initialExam.class);
      setSubjects(initialExam.subject);
      setDate(initialExam.date);
      setTime(initialExam.time);
      setReadingTime(initialExam.readingTime);
      setWritingTime(initialExam.writingTime);
      setStatusPhase(initialExam.statusPhase);
      setStatusMode(initialExam.statusMode);
      setCentre(initialExam.centre);
      setReminderMinutesBefore(initialExam.reminderMinutesBefore);
      setFullMarks(initialExam.fullMarks !== null ? String(initialExam.fullMarks) : '');
      setMarksScored(initialExam.marksScored !== null ? String(initialExam.marksScored) : '');
      setSyllabus(initialExam.syllabus || []);
      setSyllabusPackageId(initialExam.syllabusPackageId || 'default-std-11-12');
      setModuleName(initialExam.moduleName || '');
      setChapterWeightages(initialExam.chapterWeightages || options.chapterWeightages || {});
      setMistakeChapters(initialExam.mistakeChapters || []);
      setMistakeConcepts(initialExam.mistakeConcepts || []);
      setCustomConceptChapter(initialExam.syllabus?.[0] || '');
      setCustomConceptName('');
      setNotes(initialExam.notes || '');
      setQp(initialExam.qp);
      setAsFile(initialExam.as);
      setCf(initialExam.cf);
      setAk(initialExam.ak);
      setManualCodeOverride(true);
      setManualCode(initialExam.code);
    } else {
      setName(prefillChapter ? `${prefillChapter} Mastery Drill` : '');
      setTypeBoard('ISC(SUBJECTIVE)');
      setTypeScope(prefillChapter ? 'CHAPTER' : 'MODULE');
      setClasses(['11']);
      setSubjects(prefillSubject ? [prefillSubject] : ['Physics']);
      setDate(prefillDateDdMmYyyy || isoToDdMmYyyy(new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10)));
      setTime('09:30');
      setReadingTime(15);
      setWritingTime(prefillChapter ? 60 : 180);
      setStatusPhase('UPCOMING');
      setStatusMode(prefillChapter ? 'SELF_ASSESSMENT' : 'ONLINE');
      setCentre(prefillChapter ? 'Home Study Desk' : 'Online Proctored Portal');
      setReminderMinutesBefore(1440);
      setFullMarks('100');
      setMarksScored('');
      setSyllabus(prefillChapter ? [prefillChapter] : []);
      setSyllabusPackageId('default-std-11-12');
      setModuleName('');
      setChapterWeightages(options.chapterWeightages || {});
      setMistakeChapters([]);
      setMistakeConcepts([]);
      setCustomConceptChapter(prefillChapter || '');
      setCustomConceptName('');
      setNotes('');
      setQp(null);
      setAsFile(null);
      setCf(null);
      setAk(null);
      setManualCodeOverride(false);
      setManualCode('');
    }
  }, [open, initialExam, prefillDateDdMmYyyy, prefillSubject, prefillChapter, options.chapterWeightages]);

  const generatedCode = useMemo(
    () =>
      generateExamCode({
        typeBoard,
        typeScope,
        classes,
        subjects,
        date,
        time,
        writingTime,
        statusMode,
        syllabusCount: syllabus.length,
        existingCodes: existingCodes.filter((c) => c !== initialExam?.code),
      }),
    [typeBoard, typeScope, classes, subjects, date, time, writingTime, statusMode, syllabus.length, existingCodes, initialExam]
  );

  const effectiveCode = manualCodeOverride && manualCode.trim() ? manualCode.trim().toUpperCase().slice(0, 16) : generatedCode;
  const decoded = useMemo(() => decodeExamCode(effectiveCode), [effectiveCode]);

  const allBoards = useMemo(
    () => Array.from(new Set([...BUILTIN_BOARDS, ...(options.customBoards || [])])),
    [options.customBoards]
  );
  const allSubjects = useMemo(
    () =>
      Array.from(
        new Set([
          ...BUILTIN_SUBJECTS,
          ...(options.customSubjects || []),
          ...contribSyllabusPacks.flatMap((p) => (Array.isArray(p.subjectsList) ? p.subjectsList : [])),
        ])
      ),
    [options.customSubjects, contribSyllabusPacks]
  );
  const boardClassSubjects = useMemo(
    () =>
      resolveEffectiveSubjectsForBoardAndClass(
        typeBoard,
        classes,
        contribSyllabusPacks,
        options.customSubjects
      ),
    [typeBoard, classes, contribSyllabusPacks, options.customSubjects]
  );
  const displayedSubjects = useMemo(
    () =>
      showAllSubjects
        ? Array.from(new Set([...boardClassSubjects, ...allSubjects, ...subjects]))
        : Array.from(new Set([...boardClassSubjects, ...subjects])),
    [showAllSubjects, boardClassSubjects, allSubjects, subjects]
  );
  const allCentres = useMemo(
    () => Array.from(new Set([...BUILTIN_CENTRES, ...(options.customCentres || [])])),
    [options.customCentres]
  );

  const filteredChapters = useMemo(
    () => getFilteredChapters(subjects, classes, options.syllabusCatalog, typeBoard, contribSyllabusPacks),
    [subjects, classes, options.syllabusCatalog, typeBoard, contribSyllabusPacks]
  );

  if (!open) return null;

  const toggleArr = (arr: string[], val: string) =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  const applyPreset = (preset: ExamPresetCombo) => {
    setTypeBoard(preset.typeBoard);
    setTypeScope(preset.typeScope);
    setClasses([...preset.classes]);
    setSubjects([...preset.subjects]);
    setReadingTime(preset.readingTime);
    setWritingTime(preset.writingTime);
    setStatusMode(preset.statusMode);
    if (preset.centre) setCentre(preset.centre);
    if (preset.fullMarks !== undefined && preset.fullMarks !== null) {
      setFullMarks(String(preset.fullMarks));
    }
    if (!name.trim()) setName(`${preset.label} Mock`);
    setManualCodeOverride(false);
  };

  const slotSetter = (slot: AttachmentSlot, val: FileAttachmentRef | null) => {
    if (slot === 'qp') setQp(val);
    else if (slot === 'as') setAsFile(val);
    else if (slot === 'cf') setCf(val);
    else setAk(val);
  };

  const getSlotVal = (slot: AttachmentSlot) =>
    slot === 'qp' ? qp : slot === 'as' ? asFile : slot === 'cf' ? cf : ak;

  const handleSlotUpload = async (slot: AttachmentSlot, file: File | null) => {
    if (!file) return;
    setUploadingSlot(slot);
    try {
      const ref = await saveAndUploadExamMaterial({
        file,
        examCode: effectiveCode,
        slot,
        originalName: file.name,
        source: 'upload',
      });
      slotSetter(slot, ref);
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const fm = fullMarks.trim() === '' ? null : Number(fullMarks);
    const ms = marksScored.trim() === '' ? null : Number(marksScored);
    const cleanedWeightages: Record<string, number> = {};
    for (const [ch, val] of Object.entries(chapterWeightages)) {
      const n = Number(val);
      if (ch.trim() && Number.isFinite(n) && n > 0) {
        cleanedWeightages[ch] = Math.round(n * 10) / 10;
      }
    }
    if (Object.keys(cleanedWeightages).length > 0) {
      onUpdateOptions({
        ...options,
        chapterWeightages: {
          ...(options.chapterWeightages || {}),
          ...cleanedWeightages,
        },
      });
    }
    const allPkgs = getAllSyllabusPackages(options.customSyllabusPackages);
    const activePkg = allPkgs.find((p) => p.id === syllabusPackageId) || allPkgs[0];
    let resolvedSyllabus = syllabus;
    if (typeScope === 'FULL_SYLLABUS' && syllabus.length === 0) {
      resolvedSyllabus = getFullChaptersForPackageAndSubjects(activePkg, subjects);
    }
    onSave({
      id: initialExam?.id || `exam-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name:
        name.trim() ||
        (typeScope === 'MODULE' && moduleName.trim()
          ? `${activePkg?.label || typeBoard} · ${moduleName.trim()}`
          : typeScope === 'FULL_SYLLABUS'
            ? `${activePkg?.label || typeBoard} Full Syllabus (${subjects.join('/') || 'All'})`
            : `${typeBoard} ${subjects.join('/') || 'General'}`),
      class: classes.length ? classes : ['11'],
      typeBoard,
      typeScope,
      type: `${typeBoard} ${typeScope}`,
      code: effectiveCode,
      subject: subjects.length ? subjects : ['Physics'],
      date,
      time,
      readingTime: Number(readingTime) || 0,
      writingTime: Number(writingTime) || 0,
      statusPhase,
      statusMode,
      status: `${statusPhase} ${statusMode}`,
      centre,
      fullMarks: fm !== null && Number.isFinite(fm) ? fm : null,
      marksScored: ms !== null && Number.isFinite(ms) ? ms : null,
      syllabus: resolvedSyllabus,
      syllabusPackageId: activePkg?.id,
      syllabusPackageLabel: activePkg?.label,
      ...(typeScope === 'MODULE' && moduleName.trim() ? { moduleName: moduleName.trim() } : {}),
      ...(Object.keys(cleanedWeightages).length > 0 ? { chapterWeightages: cleanedWeightages } : {}),
      ...(mistakeChapters.length > 0 ? { mistakeChapters } : {}),
      ...(mistakeConcepts.length > 0 ? { mistakeConcepts } : {}),
      qp,
      as: asFile,
      cf,
      ak,
      reminderMinutesBefore,
      notes,
    });
  };

  const livePct =
    fullMarks && marksScored !== '' && Number(fullMarks) > 0
      ? ((Number(marksScored) / Number(fullMarks)) * 100).toFixed(1)
      : null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/65 p-2 sm:p-5">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        <div className="h-14 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
            {initialExam ? `Edit Exam · ${initialExam.code}` : 'Create New Exam Record'}
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* 1. Quick Setup Combinations Bar */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                1. Quick Setup Combinations
              </h3>
              <div className="flex items-center gap-1.5">
                <input
                  value={comboName}
                  onChange={(e) => setComboName(e.target.value)}
                  placeholder="Save current as combo..."
                  className="px-2 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-transparent w-44"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!comboName.trim()) return;
                    const created: ExamPresetCombo = {
                      id: `combo-${Date.now()}`,
                      label: comboName.trim(),
                      typeBoard,
                      typeScope,
                      classes,
                      subjects,
                      readingTime,
                      writingTime,
                      statusMode,
                      centre,
                      fullMarks: fullMarks ? Number(fullMarks) : null,
                      custom: true,
                    };
                    onUpdateOptions({
                      ...options,
                      customPresets: [...(options.customPresets || []), created],
                    });
                    setComboName('');
                  }}
                  className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  Save Combo
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[...BUILTIN_EXAM_PRESETS, ...(options.customPresets || [])].map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </section>

          {/* 2. Exam Name + Auto-Generated <=16-Char Code */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                2. Exam Name *
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. ISC Term-2 Mechanics & Bonding Module"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Deterministic Exam Code (&le;16 chars)
                </label>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setManualCodeOverride(false);
                      setManualCode('');
                    }}
                    className="text-blue-600 hover:underline inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" /> Regenerate
                  </button>
                  <label className="inline-flex items-center gap-1 cursor-pointer text-slate-500">
                    <input
                      type="checkbox"
                      checked={manualCodeOverride}
                      onChange={(e) => {
                        setManualCodeOverride(e.target.checked);
                        if (e.target.checked && !manualCode) setManualCode(generatedCode);
                      }}
                    />
                    Override
                  </label>
                </div>
              </div>
              <input
                value={effectiveCode}
                readOnly={!manualCodeOverride}
                maxLength={16}
                onChange={(e) => setManualCode(e.target.value.toUpperCase().slice(0, 16))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm font-semibold text-blue-600 dark:text-blue-400"
              />
              <div className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
                <Info className="w-3 h-3 shrink-0" />
                <span>
                  {decoded.board} · {decoded.scope} · {decoded.classes} · {decoded.subjects.join(', ') || 'Gen'} · {decoded.mode}
                </span>
              </div>
            </div>
          </section>

          {/* 3. Type (Board & Scope) & Classes */}
          <section className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              3. Type, Board & Classes (3–12)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Board / Exam Type</label>
                <div className="flex gap-2">
                  <select
                    value={typeBoard}
                    onChange={(e) => {
                      const nextBoard = e.target.value;
                      setTypeBoard(nextBoard);
                      if (!initialExam) {
                        const allowed = resolveEffectiveSubjectsForBoardAndClass(
                          nextBoard,
                          classes,
                          contribSyllabusPacks,
                          options.customSubjects
                        );
                        if (allowed.length > 0) {
                          setSubjects((prev) => {
                            const kept = prev.filter((s) => allowed.includes(s));
                            return kept.length > 0 ? kept : [allowed[0]];
                          });
                        }
                      }
                    }}
                    className="flex-1 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    {allBoards.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mt-1.5 flex gap-1.5">
                  <input
                    value={newBoard}
                    onChange={(e) => setNewBoard(e.target.value)}
                    placeholder="+ Add Custom Board"
                    className="flex-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newBoard.trim()) return;
                      const b = newBoard.trim();
                      onUpdateOptions({
                        ...options,
                        customBoards: Array.from(new Set([...(options.customBoards || []), b])),
                      });
                      setTypeBoard(b);
                      setNewBoard('');
                    }}
                    className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800"
                  >
                    Add
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Syllabus Scope</label>
                <div className="flex flex-wrap gap-1.5">
                  {TYPE_SCOPES.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setTypeScope(sc.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                        typeScope === sc.id
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Syllabus Package & Module Name controls */}
            {(() => {
              const allPkgs = getAllSyllabusPackages(options.customSyllabusPackages);
              const selectedPkg = allPkgs.find((p) => p.id === syllabusPackageId) || allPkgs[0];
              const availableModules = getModulesForPackageAndSubjects(selectedPkg, subjects);
              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-xs text-slate-500">
                        Syllabus Package ({selectedPkg?.isDefault ? 'Default' : SYLLABUS_STANDARD_LABELS[selectedPkg?.standard || 'DEFAULT']})
                      </label>
                      {onOpenSyllabusManager && (
                        <button
                          type="button"
                          onClick={onOpenSyllabusManager}
                          className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                        >
                          Manage Custom Packages
                        </button>
                      )}
                    </div>
                    <select
                      value={selectedPkg?.id || 'default-std-11-12'}
                      onChange={(e) => {
                        setSyllabusPackageId(e.target.value);
                        setModuleName('');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    >
                      <optgroup label="Default Package">
                        {allPkgs
                          .filter((p) => p.isDefault)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label} [Default]
                            </option>
                          ))}
                      </optgroup>
                      <optgroup label="Standard-Specific (JEE Main, JEE ADV, ISC, CBSE)">
                        {allPkgs
                          .filter((p) => !p.isDefault && !p.id.startsWith('custom-pkg-'))
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label} ({SYLLABUS_STANDARD_LABELS[p.standard]})
                            </option>
                          ))}
                      </optgroup>
                      {allPkgs.some((p) => p.id.startsWith('custom-pkg-')) && (
                        <optgroup label="My Custom User Syllabi">
                          {allPkgs
                            .filter((p) => p.id.startsWith('custom-pkg-'))
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label} (Custom · Cl {p.classLevels.join('+')})
                              </option>
                            ))}
                        </optgroup>
                      )}
                    </select>
                  </div>

                  {typeScope === 'MODULE' && (
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">
                        Module Name (required for Module test)
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          required
                          list="asan-module-name-options"
                          value={moduleName}
                          onChange={(e) => {
                            const val = e.target.value;
                            setModuleName(val);
                            const match = availableModules.find(
                              (m) => m.moduleName.toLowerCase() === val.trim().toLowerCase()
                            );
                            if (match && match.chapters.length > 0) {
                              setSyllabus(match.chapters);
                            }
                          }}
                          placeholder="Select or type module name (e.g. Algebra)"
                          className="flex-1 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <datalist id="asan-module-name-options">
                          {availableModules.map((m) => (
                            <option key={`${m.subject}-${m.moduleName}`} value={m.moduleName}>
                              {m.subject} ({m.chapters.length} chapters)
                            </option>
                          ))}
                        </datalist>
                      </div>
                    </div>
                  )}

                  {typeScope === 'FULL_SYLLABUS' && (
                    <div className="flex items-center px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                      Full Syllabus test only requires Subject &amp; Syllabus Package ({selectedPkg?.label}). Chapters auto-include on save.
                    </div>
                  )}
                </div>
              );
            })()}

            <div>
              <div className="flex items-center justify-between flex-wrap gap-2 mb-1.5">
                <label className="text-xs text-slate-500">Classes</label>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ['11 + 12', ['11', '12']],
                      ['9 + 10', ['9', '10']],
                      ['6–8', ['6', '7', '8']],
                      ['3–5', ['3', '4', '5']],
                    ] as [string, string[]][]
                  ).map(([lbl, vals]) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setClasses(vals)}
                      className="px-2 py-0.5 rounded text-[11px] font-medium border border-slate-200 dark:border-slate-700 hover:border-blue-500"
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ALL_CLASSES.map((c) => {
                  const active = classes.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setClasses((prev) => toggleArr(prev, c))}
                      className={`w-9 py-1 rounded-md text-xs font-mono font-medium border ${
                        active
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 4. Subjects */}
          <section className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">4. Subjects</h3>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {typeBoard} · Cl {classes.join(', ') || '11'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAllSubjects((v) => !v)}
                  className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                >
                  {showAllSubjects ? 'Filter to Board Syllabus' : 'Show All Subjects'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['PCM', ['Physics', 'Chemistry', 'Mathematics']],
                    ['PCB', ['Physics', 'Chemistry', 'Biology']],
                    ['PCMB', ['Physics', 'Chemistry', 'Mathematics', 'Biology']],
                    ['PC', ['Physics', 'Chemistry']],
                    ['Sci + Math', ['Science', 'Mathematics']],
                    ['Core 3', ['English', 'Mathematics', 'Science']],
                  ] as [string, string[]][]
                ).map(([lbl, vals]) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => setSubjects(vals)}
                    className="px-2 py-0.5 rounded text-[11px] font-medium border border-slate-200 dark:border-slate-700 hover:border-blue-500"
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {displayedSubjects.map((s) => {
                const active = subjects.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSubjects((prev) => toggleArr(prev, s))}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-1.5 max-w-xs pt-1">
              <input
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                placeholder="+ Add Custom Subject"
                className="flex-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSubject.trim()) return;
                  const s = newSubject.trim();
                  onUpdateOptions({
                    ...options,
                    customSubjects: Array.from(new Set([...(options.customSubjects || []), s])),
                  });
                  setSubjects((prev) => (prev.includes(s) ? prev : [...prev, s]));
                  setNewSubject('');
                }}
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800"
              >
                Add
              </button>
            </div>
          </section>

          {/* 5. Schedule, Timing, Status & Centre */}
          <section className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                5. Schedule, Timing, Status & Centre
              </h3>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['Board 15+180m', 15, 180],
                    ['JEE 10+180m', 10, 180],
                    ['NEET 15+200m', 15, 200],
                    ['Unit 10+90m', 10, 90],
                    ['Sprint 5+45m', 5, 45],
                  ] as [string, number, number][]
                ).map(([lbl, r, w]) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => {
                      setReadingTime(r);
                      setWritingTime(w);
                    }}
                    className="px-2 py-0.5 rounded text-[11px] font-mono border border-slate-200 dark:border-slate-700 hover:border-blue-500"
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Exam Date</label>
                <input
                  type="date"
                  value={ddMmYyyyToIso(date) || ''}
                  onChange={(e) => setDate(isoToDdMmYyyy(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Start Time</label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Reading Time (m)</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={readingTime}
                  onChange={(e) => setReadingTime(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Writing Time (m)</label>
                <input
                  type="number"
                  min={5}
                  max={600}
                  value={writingTime}
                  onChange={(e) => setWritingTime(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Status Phase</label>
                <select
                  value={statusPhase}
                  onChange={(e) => setStatusPhase(e.target.value as StatusPhase)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="UPCOMING">UPCOMING</option>
                  <option value="DONE">DONE</option>
                  <option value="MISSED">MISSED</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Delivery Mode</label>
                <select
                  value={statusMode}
                  onChange={(e) => setStatusMode(e.target.value as StatusMode)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="ONLINE">ONLINE</option>
                  <option value="OFFLINE">OFFLINE</option>
                  <option value="SELF_ASSESSMENT">SELF_ASSESSMENT</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Reminder</label>
                <select
                  value={reminderMinutesBefore === null ? '' : String(reminderMinutesBefore)}
                  onChange={(e) =>
                    setReminderMinutesBefore(e.target.value === '' ? null : Number(e.target.value))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  {REMINDER_OPTIONS.map((opt) => (
                    <option key={String(opt.value)} value={opt.value === null ? '' : String(opt.value)}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Examination Centre</label>
                <select
                  value={centre}
                  onChange={(e) => setCentre(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  {allCentres.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <div className="mt-1 flex gap-1">
                  <input
                    value={newCentre}
                    onChange={(e) => setNewCentre(e.target.value)}
                    placeholder="+ Custom Centre"
                    className="flex-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newCentre.trim()) return;
                      const c = newCentre.trim();
                      onUpdateOptions({
                        ...options,
                        customCentres: Array.from(new Set([...(options.customCentres || []), c])),
                      });
                      setCentre(c);
                      setNewCentre('');
                    }}
                    className="px-2 py-1 rounded text-[11px] bg-slate-100 dark:bg-slate-800"
                  >
                    Add
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Full Marks</label>
                <input
                  type="number"
                  min={1}
                  value={fullMarks}
                  onChange={(e) => setFullMarks(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Marks Scored {livePct ? `(${livePct}%)` : '(optional)'}
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={marksScored}
                  onChange={(e) => setMarksScored(e.target.value)}
                  placeholder="Enter after evaluation"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-mono"
                />
              </div>
            </div>
          </section>

          {/* 6. Syllabus Chapters */}
          <section className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                6. Syllabus Chapters ({syllabus.length} selected)
              </h3>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSyllabus(filteredChapters.map((c) => c.chapter))}
                  className="text-blue-600 hover:underline"
                >
                  Select All
                </button>
                <button type="button" onClick={() => setSyllabus([])} className="text-slate-500 hover:underline">
                  Clear
                </button>
              </div>
            </div>
            <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              {filteredChapters.map((item) => {
                const checked = syllabus.includes(item.chapter);
                const wt = chapterWeightages[item.chapter] ?? '';
                return (
                  <div
                    key={`${item.subject}-${item.classLevel}-${item.chapter}`}
                    className="flex items-center gap-2 text-xs px-2 py-1 rounded hover:bg-white dark:hover:bg-slate-900"
                  >
                    <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setSyllabus((prev) => toggleArr(prev, item.chapter))}
                      />
                      <span className="truncate flex-1">{item.chapter}</span>
                    </label>
                    {checked && (
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        value={wt}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setChapterWeightages((prev) => {
                            const next = { ...prev };
                            if (raw === '') delete next[item.chapter];
                            else next[item.chapter] = Number(raw);
                            return next;
                          });
                        }}
                        placeholder="Wt%"
                        title="Chapter weightage (%)"
                        className="w-14 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono tabular-nums text-right"
                      />
                    )}
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      {item.subject.slice(0, 3)}·{item.classLevel}
                    </span>
                  </div>
                );
              })}
              {filteredChapters.length === 0 && (
                <div className="col-span-full text-xs text-slate-400 py-2 text-center">
                  Select a subject & class or add a custom chapter below.
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <select
                value={newChapterSubj}
                onChange={(e) => setNewChapterSubj(e.target.value)}
                className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                {(subjects.length ? subjects : allSubjects).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={newChapterClass}
                onChange={(e) => setNewChapterClass(e.target.value)}
                className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
              >
                {(classes.length ? classes : ALL_CLASSES).map((c) => (
                  <option key={c} value={c}>
                    Cl {c}
                  </option>
                ))}
              </select>
              <input
                value={newChapter}
                onChange={(e) => setNewChapter(e.target.value)}
                placeholder="+ Add Custom Chapter"
                className="flex-1 min-w-[160px] px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newChapter.trim()) return;
                  const ch = newChapter.trim();
                  const key = `${newChapterSubj}::${newChapterClass}`;
                  const existing = options.syllabusCatalog[key] || [];
                  onUpdateOptions({
                    ...options,
                    syllabusCatalog: {
                      ...options.syllabusCatalog,
                      [key]: existing.includes(ch) ? existing : [...existing, ch],
                    },
                  });
                  setSyllabus((prev) => (prev.includes(ch) ? prev : [...prev, ch]));
                  setNewChapter('');
                }}
                className="px-2.5 py-1 rounded text-xs font-medium bg-slate-100 dark:bg-slate-800 inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Add Chapter
              </button>
            </div>
          </section>

          {/* 6B. Mistake Chapters & Concepts */}
          <section className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                6B. Mistake Analysis · Chapters &amp; Concepts ({mistakeChapters.length} ch · {mistakeConcepts.length} concept)
              </h3>
              <span className="text-[11px] text-slate-400">
                Feeds Exam Analytics &amp; StudyPulse priorities
              </span>
            </div>
            {(syllabus.length > 0 || filteredChapters.length > 0) && (
              <div className="space-y-2">
                <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Chapters where mistakes were made:
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {Array.from(new Set([...syllabus, ...mistakeChapters, ...filteredChapters.slice(0, 20).map((f) => f.chapter)])).map((ch) => {
                    const active = mistakeChapters.includes(ch);
                    return (
                      <button
                        key={`mk-${ch}`}
                        type="button"
                        onClick={() => setMistakeChapters((prev) => toggleArr(prev, ch))}
                        className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {active ? '✕ ' : '+ '}
                        {ch}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Contributor concepts for selected syllabus/mistake chapters */}
            {(() => {
              const candidateChapters = Array.from(new Set([...mistakeChapters, ...syllabus]));
              const grouped = candidateChapters
                .map((ch) => ({
                  chapter: ch,
                  concepts: resolveConceptsForChapter(ch, subjects[0], contribSyllabusPacks),
                }))
                .filter((g) => g.concepts.length > 0);
              if (grouped.length === 0) return null;
              return (
                <div className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-2.5">
                  <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Contributor concepts (tap to mark mistake concept):
                  </div>
                  {grouped.map((g) => (
                    <div key={`cg-${g.chapter}`} className="space-y-1">
                      <div className="text-[11px] font-medium text-slate-500">{g.chapter}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {g.concepts.map((concept) => {
                          const exists = mistakeConcepts.some(
                            (mc) =>
                              mc.chapter.toLowerCase() === g.chapter.toLowerCase() &&
                              mc.concept.toLowerCase() === concept.toLowerCase()
                          );
                          return (
                            <button
                              key={`cc-${g.chapter}-${concept}`}
                              type="button"
                              onClick={() => {
                                setMistakeConcepts((prev) =>
                                  exists
                                    ? prev.filter(
                                        (mc) =>
                                          !(
                                            mc.chapter.toLowerCase() === g.chapter.toLowerCase() &&
                                            mc.concept.toLowerCase() === concept.toLowerCase()
                                          )
                                      )
                                    : [...prev, { chapter: g.chapter, concept, isCustom: false }]
                                );
                                if (!exists && !mistakeChapters.includes(g.chapter)) {
                                  setMistakeChapters((prev) => [...prev, g.chapter]);
                                }
                              }}
                              className={`rounded border px-2 py-0.5 text-[11px] transition-colors ${
                                exists
                                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 font-semibold'
                                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900'
                              }`}
                            >
                              {exists ? '✓ ' : '+ '}
                              {concept}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}

            {/* Custom Concept Entry (asks for Chapter Name under which it lies) */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center">
              <input
                list="exam-form-chapter-options"
                value={customConceptChapter}
                onChange={(e) => setCustomConceptChapter(e.target.value)}
                placeholder="Chapter name for custom concept"
                className="sm:col-span-5 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
              />
              <datalist id="exam-form-chapter-options">
                {Array.from(new Set([...syllabus, ...mistakeChapters, ...filteredChapters.map((f) => f.chapter)])).map((ch) => (
                  <option key={`dopt-${ch}`} value={ch} />
                ))}
              </datalist>
              <input
                value={customConceptName}
                onChange={(e) => setCustomConceptName(e.target.value)}
                placeholder="Custom concept (e.g. River-boat drift)"
                className="sm:col-span-5 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  const ch = customConceptChapter.trim();
                  const co = customConceptName.trim();
                  if (!ch || !co) return;
                  const dup = mistakeConcepts.some(
                    (m) => m.chapter.toLowerCase() === ch.toLowerCase() && m.concept.toLowerCase() === co.toLowerCase()
                  );
                  if (!dup) {
                    setMistakeConcepts((prev) => [...prev, { chapter: ch, concept: co, isCustom: true }]);
                  }
                  if (!mistakeChapters.includes(ch)) {
                    setMistakeChapters((prev) => [...prev, ch]);
                  }
                  setCustomConceptName('');
                }}
                className="sm:col-span-2 px-2.5 py-1.5 rounded text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3 h-3" /> Add
              </button>
            </div>

            {mistakeConcepts.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {mistakeConcepts.map((mc, idx) => (
                  <button
                    key={`mc-sel-${mc.chapter}-${mc.concept}-${idx}`}
                    type="button"
                    onClick={() =>
                      setMistakeConcepts((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="inline-flex items-center gap-1 rounded border border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/40 px-2 py-0.5 text-[11px] text-rose-800 dark:text-rose-200"
                    title="Click to remove"
                  >
                    <span className="font-semibold">{mc.concept}</span>
                    <span className="opacity-70">({mc.chapter})</span>
                    {mc.isCustom && <span className="opacity-60">· custom</span>}
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* 7. Papers & Attachments (2x2 Grid for QP, AS, CF, AK) */}
          <section className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              7. Papers & Attachments (Offline IndexedDB + Cloud)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['qp', 'as', 'cf', 'ak'] as AttachmentSlot[]).map((slot) => {
                const ref = getSlotVal(slot);
                const meta = SLOT_META[slot];
                const defaultName = `${effectiveCode}-${meta.token}.pdf`;
                return (
                  <div
                    key={slot}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {meta.short} · {meta.label}
                      </span>
                      {ref && <span className="text-[11px] font-mono text-slate-500">{formatBytes(ref.sizeBytes)}</span>}
                    </div>
                    <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400 truncate">
                      {ref ? ref.fileName : `Default: ${defaultName}`}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <label className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-white dark:hover:bg-slate-900 cursor-pointer inline-flex items-center gap-1">
                        <Upload className="w-3 h-3" />
                        {uploadingSlot === slot ? 'Saving...' : ref ? 'Replace' : 'Upload'}
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,image/*"
                          className="hidden"
                          onChange={(e) => void handleSlotUpload(slot, e.target.files?.[0] || null)}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setScannerSlot(slot)}
                        className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-white dark:hover:bg-slate-900 inline-flex items-center gap-1"
                      >
                        <Camera className="w-3 h-3" /> Scan PDF
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (ref) {
                            try {
                              const loaded = await getFileBlobOfflineFirst(ref);
                              setCropSlot({ slot, file: loaded.blob });
                            } catch {
                              // ignore
                            }
                          } else {
                            const inp = document.createElement('input');
                            inp.type = 'file';
                            inp.accept = '.pdf';
                            inp.onchange = async () => {
                              const f = inp.files?.[0];
                              if (f) setCropSlot({ slot, file: f });
                            };
                            inp.click();
                          }
                        }}
                        className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-white dark:hover:bg-slate-900 inline-flex items-center gap-1 text-blue-600 dark:text-blue-400"
                      >
                        <Scissors className="w-3 h-3" /> Crop PDF
                      </button>
                      {ref && (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenViewer(ref, name || effectiveCode, meta.label)}
                            className="px-2 py-1 rounded-md text-xs font-medium text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await shareMaterialFile(ref, name || effectiveCode);
                              setShareFeedbackSlot(slot);
                              setTimeout(() => setShareFeedbackSlot(null), 2000);
                            }}
                            className="px-2 py-1 rounded-md text-xs font-medium text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 inline-flex items-center gap-1"
                          >
                            {shareFeedbackSlot === slot ? (
                              <>
                                <Check className="w-3 h-3" /> Shared
                              </>
                            ) : (
                              'Share'
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => slotSetter(slot, null)}
                            className="px-2 py-1 rounded-md text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 8. Mistake Log / Preparation Notes */}
          <section className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              8. Mistake Log / Preparation Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Document formulas missed, silly errors, timing strategy, or revision targets..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
            />
          </section>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50 dark:bg-slate-950 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700"
          >
            Save Exam Record
          </button>
        </div>
      </form>

      {scannerSlot && (
        <PdfScannerModal
          open={Boolean(scannerSlot)}
          slot={scannerSlot}
          examCode={effectiveCode}
          defaultFileName={`${effectiveCode}-${SLOT_META[scannerSlot].token}.pdf`}
          onClose={() => setScannerSlot(null)}
          onCompiled={(ref) => slotSetter(scannerSlot, ref)}
        />
      )}

      {cropSlot && (
        <PdfCropEditorModal
          open={Boolean(cropSlot)}
          slot={cropSlot.slot}
          initialFile={cropSlot.file}
          examCode={effectiveCode}
          onClose={() => setCropSlot(null)}
          onCompiled={(ref) => slotSetter(cropSlot.slot, ref)}
        />
      )}
    </div>
  );
};
