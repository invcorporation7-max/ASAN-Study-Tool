import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Crop,
  Download,
  FileText,
  RotateCw,
  Scissors,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { saveAndUploadExamMaterial } from './vaultIdb';
import { SLOT_META, type AttachmentSlot, type FileAttachmentRef } from './types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface CroppedPageItem {
  id: string;
  dataUrl: string;
  pageNumber: number;
}

export const PdfCropEditorModal: React.FC<{
  open: boolean;
  examCode: string;
  slot: AttachmentSlot;
  initialFile?: File | Blob | null;
  onClose: () => void;
  onCompiled: (ref: FileAttachmentRef) => void;
}> = ({ open, examCode, slot, initialFile, onClose, onCompiled }) => {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageDataUrl, setPageDataUrl] = useState<string | null>(null);
  const [cropMode, setCropMode] = useState<'rect' | 'lasso'>('rect');

  // Rect crop box (normalized 0..1)
  const [rectBox, setRectBox] = useState({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
  // Lasso points
  const [lassoPoints, setLassoPoints] = useState<{ x: number; y: number }[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);

  const [croppedPages, setCroppedPages] = useState<CroppedPageItem[]>([]);
  const [fileName, setFileName] = useState(`${examCode}-${SLOT_META[slot].token}-cropped.pdf`);
  const [processing, setProcessing] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!open || !initialFile) return;
    let active = true;
    void (async () => {
      try {
        const buf = await initialFile.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: buf });
        const doc = await loadingTask.promise;
        if (!active) return;
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        setCurrentPage(1);
      } catch {
        // fallback if not a valid PDF binary
      }
    })();
    return () => {
      active = false;
    };
  }, [open, initialFile]);

  useEffect(() => {
    if (!pdfDoc) return;
    let active = true;
    void (async () => {
      const page = await pdfDoc.getPage(currentPage);
      const viewport = page.getViewport({ scale: 1.5 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      if (!active) return;
      setPageDataUrl(canvas.toDataURL('image/jpeg', 0.92));
    })();
    return () => {
      active = false;
    };
  }, [pdfDoc, currentPage]);

  if (!open) return null;

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    if (cropMode === 'lasso') {
      setIsDrawing(true);
      setLassoPoints([{ x, y }]);
    } else {
      setIsDrawing(true);
      setRectBox({ x, y, w: 0.01, h: 0.01 });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDrawing) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    if (cropMode === 'lasso') {
      setLassoPoints((prev) => [...prev, { x, y }]);
    } else {
      setRectBox((prev) => ({
        x: Math.min(prev.x, x),
        y: Math.min(prev.y, y),
        w: Math.abs(x - prev.x),
        h: Math.abs(y - prev.y),
      }));
    }
  };

  const handleMouseUp = () => {
    setIsDrawing(false);
  };

  const applyCropToCurrentPage = () => {
    if (!pageDataUrl) return;
    const img = new Image();
    img.onload = () => {
      const iw = img.width;
      const ih = img.height;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (cropMode === 'rect' || lassoPoints.length < 3) {
        const cx = Math.floor(rectBox.x * iw);
        const cy = Math.floor(rectBox.y * ih);
        const cw = Math.max(40, Math.floor(rectBox.w * iw));
        const ch = Math.max(40, Math.floor(rectBox.h * ih));
        canvas.width = cw;
        canvas.height = ch;
        ctx.drawImage(img, cx, cy, cw, ch, 0, 0, cw, ch);
      } else {
        // Freehand Lasso / Polygon Mask
        canvas.width = iw;
        canvas.height = ih;
        ctx.save();
        ctx.beginPath();
        lassoPoints.forEach((pt, idx) => {
          const px = pt.x * iw;
          const py = pt.y * ih;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, 0, 0);
        ctx.restore();
      }

      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      setCroppedPages((prev) => [
        ...prev,
        { id: `crop-${Date.now()}-${Math.random()}`, dataUrl, pageNumber: currentPage },
      ]);
      setLassoPoints([]);
    };
    img.src = pageDataUrl;
  };

  const compileAndSavePdf = async () => {
    if (croppedPages.length === 0) return;
    setProcessing(true);
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();

      for (let i = 0; i < croppedPages.length; i++) {
        if (i > 0) doc.addPage();
        const cp = croppedPages[i];
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            const ratio = Math.min((pageW - 24) / img.width, (pageH - 24) / img.height);
            const dw = img.width * ratio;
            const dh = img.height * ratio;
            doc.addImage(cp.dataUrl, 'JPEG', (pageW - dw) / 2, (pageH - dh) / 2, dw, dh);
            resolve();
          };
          img.src = cp.dataUrl;
        });
      }

      const blob = doc.output('blob');
      const safeName = fileName.trim().endsWith('.pdf') ? fileName.trim() : `${fileName.trim()}.pdf`;
      const ref = await saveAndUploadExamMaterial({
        file: blob,
        examCode,
        slot,
        originalName: safeName,
        source: 'scan',
      });
      onCompiled({ ...ref, fileName: safeName });
      onClose();
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/70 p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 h-14 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-slate-100">
            <Scissors className="w-4 h-4 text-blue-600" />
            <span>PDF Rectangular &amp; Freehand Lasso Crop Studio · {SLOT_META[slot].short}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Canvas Cropper */}
          <div className="lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
                <span>
                  Page {currentPage} of {totalPages || 1}
                </span>
                <div className="flex items-center gap-1 ml-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="p-1 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-30"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-30"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setCropMode('rect')}
                  className={`px-2.5 py-1 rounded font-medium ${
                    cropMode === 'rect' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Rect Crop
                </button>
                <button
                  type="button"
                  onClick={() => setCropMode('lasso')}
                  className={`px-2.5 py-1 rounded font-medium ${
                    cropMode === 'lasso' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Freehand Lasso
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-2 overflow-auto flex items-center justify-center relative select-none">
              {pageDataUrl ? (
                <div className="relative inline-block cursor-crosshair">
                  <img src={pageDataUrl} alt="PDF Page" className="max-h-[500px] object-contain block" />
                  <div
                    className="absolute inset-0"
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                  >
                    {cropMode === 'rect' ? (
                      <div
                        className="absolute border-2 border-blue-500 bg-blue-500/20 pointer-events-none"
                        style={{
                          left: `${rectBox.x * 100}%`,
                          top: `${rectBox.y * 100}%`,
                          width: `${rectBox.w * 100}%`,
                          height: `${rectBox.h * 100}%`,
                        }}
                      />
                    ) : (
                      <svg className="absolute inset-0 w-full h-full pointer-events-none">
                        <polyline
                          fill="rgba(59, 130, 246, 0.25)"
                          stroke="#3b82f6"
                          strokeWidth="2"
                          points={lassoPoints.map((p) => `${p.x * 100}%,${p.y * 100}%`).join(' ')}
                        />
                      </svg>
                    )}
                  </div>
                </div>
              ) : (
                <div className="py-24 text-xs text-slate-400 font-mono">Rendering PDF page...</div>
              )}
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={applyCropToCurrentPage}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Crop className="w-4 h-4" /> Add Current Crop to PDF Queue ({croppedPages.length})
              </button>
            </div>
          </div>

          {/* Right Queue & Export */}
          <div className="lg:col-span-4 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Cropped Pages Queue ({croppedPages.length})
              </h4>
              <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                {croppedPages.map((cp, idx) => (
                  <div
                    key={cp.id}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-12 h-16 rounded bg-white dark:bg-slate-900 border overflow-hidden flex items-center justify-center shrink-0">
                        <img src={cp.dataUrl} alt={`Crop ${idx + 1}`} className="max-h-full max-w-full object-contain" />
                      </div>
                      <div className="text-xs">
                        <div className="font-mono font-semibold">Page {idx + 1}</div>
                        <div className="text-[10px] text-slate-500">Source P{cp.pageNumber}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCroppedPages((prev) => prev.filter((p) => p.id !== cp.id))}
                      className="p-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {croppedPages.length === 0 && (
                  <div className="py-12 text-center text-xs text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
                    Select rectangular or lasso crop on pages and add to queue.
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Cropped PDF Filename</label>
                <input
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-mono"
                />
              </div>
              <button
                type="button"
                disabled={croppedPages.length === 0 || processing}
                onClick={() => void compileAndSavePdf()}
                className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {processing ? 'Saving to Vault & Master Folder...' : `Save Cropped PDF (${croppedPages.length} pages)`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
