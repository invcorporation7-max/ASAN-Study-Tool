import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  A4_HEIGHT,
  A4_WIDTH,
  createDefaultPage,
  type ImageElement,
  type PageData,
} from '../types/board';

let workerConfigured = false;
function ensurePdfWorker() {
  if (!workerConfigured) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;
    workerConfigured = true;
  }
}

export async function processImageFile(
  file: File
): Promise<{ dataUrl: string; width: number; height: number }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxEdge = 1400;
      let w = img.naturalWidth || 800;
      let h = img.naturalHeight || 600;
      if (Math.max(w, h) > maxEdge) {
        const ratio = maxEdge / Math.max(w, h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl, width: w, height: h });
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const isPng = file.type === 'image/png' || file.type === 'image/svg+xml';
      const outUrl = isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.84);
      resolve({ dataUrl: outUrl, width: w, height: h });
    };
    img.onerror = () => reject(new Error('Invalid image file'));
    img.src = dataUrl;
  });
}

export function buildImageElementForPage(
  src: string,
  natW: number,
  natH: number,
  pageW: number,
  pageH: number,
  name?: string
): ImageElement {
  const margin = 36;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;
  const scale = Math.min(1, maxW / Math.max(1, natW), maxH / Math.max(1, natH));
  const w = Math.max(80, Math.round(natW * scale));
  const h = Math.max(60, Math.round(natH * scale));
  return {
    id: `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'image',
    x: Math.round((pageW - w) / 2),
    y: Math.round((pageH - h) / 2),
    width: w,
    height: h,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    aboveInk: false,
    lockAspectRatio: true,
    src,
    naturalWidth: natW,
    naturalHeight: natH,
    name: name || 'Inserted Image',
    borderStyle: 'none',
    borderColor: '#94A3B8',
    borderWidth: 1.5,
    borderRadius: 0,
    imagePadding: 0,
    captionPosition: 'off',
    captionText: '',
    captionHeight: 42,
    captionFontSize: 13,
    captionAlign: 'center',
    captionTextColor: '#0F172A',
    captionBgColor: '#F8FAFC',
  };
}

export async function importPdfAsPages(
  file: File,
  startPageIndex = 0
): Promise<PageData[]> {
  ensurePdfWorker();
  const buf = await file.arrayBuffer();
  const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
  const count = Math.min(25, doc.numPages);
  const pages: PageData[] = [];
  const baseName = file.name.replace(/\.pdf$/i, '');

  for (let i = 1; i <= count; i++) {
    const pdfPage = await doc.getPage(i);
    const vp = pdfPage.getViewport({ scale: 2.0 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      await pdfPage.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    }
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    const pg = createDefaultPage(startPageIndex + i - 1, 'blank', 'pure-white');
    pg.title = `${baseName} · P${i}`;
    pg.width = A4_WIDTH;
    pg.height = A4_HEIGHT;
    pg.elements = [
      buildImageElementForPage(dataUrl, canvas.width, canvas.height, pg.width, pg.height, `${baseName} p.${i}`),
    ];
    pages.push(pg);
  }
  return pages;
}

export async function importTextFileAsPages(
  file: File,
  startPageIndex = 0
): Promise<PageData[]> {
  const txt = await file.text();
  const rawLines = txt.replace(/\r\n/g, '\n').split('\n');
  const wrapped: string[] = [];
  for (const line of rawLines) {
    if (line.length <= 88) {
      wrapped.push(line);
    } else {
      for (let i = 0; i < line.length; i += 88) {
        wrapped.push(line.slice(i, i + 88));
      }
    }
  }

  const linesPerPage = 48;
  const chunks: string[][] = [];
  for (let i = 0; i < Math.max(1, wrapped.length); i += linesPerPage) {
    chunks.push(wrapped.slice(i, i + linesPerPage));
  }

  const baseName = file.name.replace(/\.[^.]+$/, '');
  return chunks.slice(0, 25).map((lines, idx) => {
    const canvas = document.createElement('canvas');
    canvas.width = A4_WIDTH * 1.5;
    canvas.height = A4_HEIGHT * 1.5;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#64748B';
    ctx.font = '600 18px "IBM Plex Mono", monospace';
    ctx.fillText(`${file.name} — Sheet ${idx + 1}`, 48, 52);
    ctx.strokeStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(48, 66);
    ctx.lineTo(canvas.width - 48, 66);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = '400 17px "IBM Plex Mono", monospace';
    lines.forEach((ln, li) => {
      ctx.fillText(ln, 48, 98 + li * 30);
    });
    const pg = createDefaultPage(startPageIndex + idx, 'blank', 'pure-white');
    pg.title = `${baseName} · P${idx + 1}`;
    pg.elements = [
      buildImageElementForPage(
        canvas.toDataURL('image/png'),
        canvas.width,
        canvas.height,
        pg.width,
        pg.height,
        file.name
      ),
    ];
    return pg;
  });
}
