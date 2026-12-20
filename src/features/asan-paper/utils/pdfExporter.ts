import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { jsPDF } from 'jspdf';
import type {
  BoardDocument,
  BoardElement,
  ConnectorElement,
  CurvePathElement,
  DiagramFrameElement,
  GraphElement,
  ImageElement,
  PageData,
  ShapeElement,
  TableElement,
  TextElement,
} from '../types/board';
import { renderPaperToCanvas } from './paperRenderer';
import { formatGravity } from './gravity';
import { drawStroke } from './inkRenderer';
import { drawFormattedLineToCanvas } from './textFormatting';
import { drawCurvePathToCanvas } from './curvePathEngine';
import { drawGraph3DToCanvas } from './graph3DEngine';
import { getPortWorldPos } from './connectorPorts';
import { getConnectorWireGeometry } from './wireRouter';
import { computeGravityVectors } from './mechanicsPhysics';
import { DiagramSvgRenderer } from '../components/DiagramSvgRenderer';
import { TableElementView, drawTableToCanvas } from '../components/TableElementView';
import { drawGraph2DToCanvas } from '../components/GraphElementView';

function loadImageAsync(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderShapeToCanvas(ctx: CanvasRenderingContext2D, el: ShapeElement) {
  const markup = ReactDOMServer.renderToStaticMarkup(
    React.createElement(DiagramSvgRenderer, { element: el, forExport: true })
  );
  const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  const img = await loadImageAsync(svgUrl);
  if (img) {
    ctx.drawImage(img, 0, 0, el.width, el.height);
  }

  // Labels & dimensions are already rendered crisply inside DiagramSvgRenderer SVG markup.
  // Only avoid double-drawing text labels here so exported PNG/PDF/GIF match the live canvas.
  if (el.showDimensions && Array.isArray(el.dimensions)) {
    const visibleDims = el.dimensions.filter((d) => d.visible);
    if (visibleDims.length > 0) {
      const text = visibleDims.map((d) => `${d.symbol}=${d.value}${d.unit}`).join(' · ');
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1D4ED8';
      ctx.fillText(text, el.width / 2, el.height - 4);
    }
  }
}

async function renderImageToCanvas(ctx: CanvasRenderingContext2D, el: ImageElement) {
  const img = await loadImageAsync(el.src);
  if (!img) return;
  const W = el.width;
  const H = el.height;
  const bStyle = el.borderStyle || 'none';
  const bWidth = bStyle === 'none' ? 0 : el.borderWidth || 1.5;
  const pad = el.imagePadding || 0;
  const capPos = el.captionPosition || 'off';
  const capH = capPos === 'off' ? 0 : el.captionHeight ?? 42;

  ctx.save();
  if (pad > 0) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
  }

  const innerX = bWidth + pad;
  const innerW = Math.max(4, W - (bWidth + pad) * 2);
  const innerTop = bWidth + pad + (capPos === 'above' ? capH : 0);
  const innerH = Math.max(4, H - (bWidth + pad) * 2 - capH);

  const crop = el.crop;
  const sx = crop ? crop.x * img.naturalWidth : 0;
  const sy = crop ? crop.y * img.naturalHeight : 0;
  const sw = crop ? Math.max(1, crop.width * img.naturalWidth) : img.naturalWidth;
  const sh = crop ? Math.max(1, crop.height * img.naturalHeight) : img.naturalHeight;

  ctx.drawImage(img, sx, sy, sw, sh, innerX, innerTop, innerW, innerH);

  if (capPos !== 'off') {
    const capY = capPos === 'above' ? bWidth + pad : innerTop + innerH;
    ctx.fillStyle = el.captionBgColor || '#F8FAFC';
    ctx.fillRect(innerX, capY, innerW, capH);
    if (el.captionText) {
      ctx.fillStyle = el.captionTextColor || '#0F172A';
      ctx.font = `500 ${el.captionFontSize || 13}px "DM Sans", sans-serif`;
      ctx.textAlign = el.captionAlign || 'center';
      const tx =
        ctx.textAlign === 'center'
          ? innerX + innerW / 2
          : ctx.textAlign === 'right'
            ? innerX + innerW - 8
            : innerX + 8;
      ctx.fillText(el.captionText, tx, capY + capH / 2 + 4, innerW - 16);
    }
  }

  if (bStyle !== 'none' && bWidth > 0) {
    ctx.strokeStyle = el.borderColor || '#94A3B8';
    ctx.lineWidth = bWidth;
    if (bStyle === 'dashed') ctx.setLineDash([7, 4]);
    else if (bStyle === 'dotted') ctx.setLineDash([2, 3]);
    ctx.strokeRect(bWidth / 2, bWidth / 2, W - bWidth, H - bWidth);
  }
  ctx.restore();
}

function renderTextToCanvas(ctx: CanvasRenderingContext2D, el: TextElement) {
  ctx.save();
  if (el.backgroundColor && el.backgroundColor !== 'transparent') {
    ctx.fillStyle = el.backgroundColor;
    ctx.fillRect(0, 0, el.width, el.height);
  }
  const family =
    el.fontFamily === 'mono'
      ? '"IBM Plex Mono", monospace'
      : el.fontFamily === 'serif'
        ? 'Georgia, serif'
        : '"DM Sans", sans-serif';
  const weight = el.bold ? '700' : '400';
  const style = el.italic ? 'italic' : 'normal';
  const fontCss = `${style} ${weight} ${el.fontSize || 16}px ${family}`;
  ctx.fillStyle = el.color || '#0F172A';

  const lines = (el.content || '').split('\n');
  const lineH = (el.fontSize || 16) * 1.35;
  for (let i = 0; i < lines.length; i++) {
    const y = 8 + (el.fontSize || 16) + i * lineH;
    drawFormattedLineToCanvas(
      ctx,
      lines[i],
      8,
      y,
      el.fontSize || 16,
      fontCss,
      el.align || 'left',
      Math.max(10, el.width - 16)
    );
  }
  ctx.restore();
}

function drawConnectorToCanvas(ctx: CanvasRenderingContext2D, conn: ConnectorElement, elements: BoardElement[]) {
  if (conn.visible === false) return;
  const fromEl = conn.fromElementId ? elements.find((e) => e.id === conn.fromElementId) : undefined;
  const toEl = conn.toElementId ? elements.find((e) => e.id === conn.toElementId) : undefined;
  const p1 = fromEl ? getPortWorldPos(fromEl, conn.fromPortId) : { x: conn.fromX, y: conn.fromY };
  const p2 = toEl ? getPortWorldPos(toEl, conn.toPortId) : { x: conn.toX, y: conn.toY };

  ctx.save();
  ctx.globalAlpha = conn.opacity ?? 1;
  ctx.strokeStyle = conn.strokeColor || '#0F172A';
  ctx.lineWidth = conn.strokeWidth || 2.1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (conn.dashed) ctx.setLineDash([7, 5]);

  let labelX = (p1.x + p2.x) / 2;
  let labelY = (p1.y + p2.y) / 2 - 6;

  if (conn.connectorKind === 'spring') {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / dist;
    const uy = dy / dist;
    const nx = -uy;
    const ny = ux;
    const lead = Math.min(14, dist * 0.14);
    const coils = 10;
    const amp = Math.max(4, Math.min(11, (conn.stiffness ? 9 : 7)));
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p1.x + ux * lead, p1.y + uy * lead);
    const body = Math.max(1, dist - lead * 2);
    for (let i = 1; i <= coils * 2; i++) {
      const f = i / (coils * 2);
      const s = lead + f * body;
      const off = i % 2 === 1 ? amp : -amp;
      ctx.lineTo(p1.x + ux * s + nx * off, p1.y + uy * s + ny * off);
    }
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  } else if (conn.connectorKind === 'string') {
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const rest = conn.naturalLength ?? dist;
    const slack = conn.allowSlack && dist < rest - 2 ? Math.min(48, (rest - dist) * 0.55) : 0;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    if (slack > 1) {
      ctx.quadraticCurveTo((p1.x + p2.x) / 2, (p1.y + p2.y) / 2 + slack, p2.x, p2.y);
      labelY = (p1.y + p2.y) / 2 + slack * 0.5 - 6;
    } else {
      ctx.lineTo(p2.x, p2.y);
    }
    ctx.stroke();
  } else if (conn.connectorKind === 'tube') {
    const geom = (conn.routeStyle === 'ortho' || conn.orthogonal)
      ? getConnectorWireGeometry(conn, elements)
      : null;
    const pts = geom ? geom.points : [p1, p2];
    if (geom) {
      labelX = geom.mid.x;
      labelY = geom.mid.y - 8;
    }
    const baseW = conn.strokeWidth || 2.4;
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.strokeStyle = conn.strokeColor || '#334155';
    ctx.lineWidth = baseW + 3.4;
    ctx.stroke();

    ctx.beginPath();
    pts.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = Math.max(1.6, baseW * 0.9);
    ctx.stroke();
  } else if (conn.routeStyle === 'ortho' || conn.orthogonal) {
    const geom = getConnectorWireGeometry(conn, elements);
    ctx.beginPath();
    geom.points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
    labelX = geom.mid.x;
    labelY = geom.mid.y - 6;
  } else {
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }

  if (conn.arrowEnd) {
    const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    ctx.fillStyle = conn.strokeColor || '#0F172A';
    ctx.beginPath();
    ctx.moveTo(p2.x, p2.y);
    ctx.lineTo(p2.x - 10 * Math.cos(angle - 0.4), p2.y - 10 * Math.sin(angle - 0.4));
    ctx.lineTo(p2.x - 10 * Math.cos(angle + 0.4), p2.y - 10 * Math.sin(angle + 0.4));
    ctx.closePath();
    ctx.fill();
  }

  if (conn.label) {
    ctx.font = '700 10px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeText(conn.label, labelX, labelY);
    ctx.fillStyle = '#0F172A';
    ctx.fillText(conn.label, labelX, labelY);
  }
  ctx.restore();
}

async function renderDiagramFrameToCanvas(ctx: CanvasRenderingContext2D, frame: DiagramFrameElement) {
  const W = frame.width;
  const H = frame.height;
  const radius = Math.min(20, Math.max(0, frame.borderRadius ?? 12));
  const headerH = frame.showHeader !== false ? 30 : 0;

  ctx.save();
  // Rounded clip path
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.lineTo(W - radius, 0);
  ctx.quadraticCurveTo(W, 0, W, radius);
  ctx.lineTo(W, H - radius);
  ctx.quadraticCurveTo(W, H, W - radius, H);
  ctx.lineTo(radius, H);
  ctx.quadraticCurveTo(0, H, 0, H - radius);
  ctx.lineTo(0, radius);
  ctx.quadraticCurveTo(0, 0, radius, 0);
  ctx.closePath();
  ctx.save();
  ctx.clip();

  // Fill background
  ctx.fillStyle = frame.backgroundColor || '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Dot grid
  if (frame.showGrid !== false) {
    ctx.fillStyle = '#CBD5E1';
    for (let gx = 10; gx < W; gx += 20) {
      for (let gy = headerH + 10; gy < H; gy += 20) {
        ctx.beginPath();
        ctx.arc(gx, gy, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Header strip
  if (headerH > 0) {
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, W, headerH);
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, headerH);
    ctx.lineTo(W, headerH);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 11px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(frame.title || 'Drawing', 12, 19);

    if (frame.showGravityBadge !== false) {
      ctx.fillStyle = '#4338CA';
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`g = ${formatGravity(frame.gravity ?? 9.81)}`, W - 12, 19);
    }
  }

  // Scale children cleanly into viewport
  const cw = Math.max(120, frame.canvasWidth || 600);
  const ch = Math.max(100, frame.canvasHeight || 400);
  const innerW = Math.max(40, W);
  const innerH = Math.max(40, H - headerH);
  const scale = Math.min(innerW / cw, innerH / ch);
  const ox = (innerW - cw * scale) / 2;
  const oy = headerH + (innerH - ch * scale) / 2;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  const children = frame.children || [];
  for (const child of children) {
    if (child.type !== 'connector') {
      await renderSingleElement(ctx, child);
    }
  }
  for (const child of children) {
    if (child.type === 'connector') {
      drawConnectorToCanvas(ctx, child, children);
    }
  }
  const gVecs = computeGravityVectors(children, frame.gravity ?? 9.81);
  for (const gv of gVecs) {
    if (gv.arrowLen <= 0) continue;
    const yEnd = gv.bottomY + gv.arrowLen;
    ctx.save();
    ctx.strokeStyle = '#DC2626';
    ctx.fillStyle = '#DC2626';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gv.cx, gv.bottomY);
    ctx.lineTo(gv.cx, yEnd);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gv.cx, yEnd + 6);
    ctx.lineTo(gv.cx - 4.5, yEnd - 2);
    ctx.lineTo(gv.cx + 4.5, yEnd - 2);
    ctx.closePath();
    ctx.fill();
    ctx.font = '700 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.strokeText(`mg=${gv.weightN.toFixed(1)}N`, gv.cx + 8, yEnd - 2);
    ctx.fillStyle = '#B91C1C';
    ctx.fillText(`mg=${gv.weightN.toFixed(1)}N`, gv.cx + 8, yEnd - 2);
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();

  // Outer enclosure border
  ctx.strokeStyle = frame.borderColor || (frame.frameKind === 'circuit' ? '#F59E0B' : frame.frameKind === 'chemistry' ? '#0D9488' : '#3B82F6');
  ctx.lineWidth = frame.borderWidth ?? 1.5;
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.lineTo(W - radius, 0);
  ctx.quadraticCurveTo(W, 0, W, radius);
  ctx.lineTo(W, H - radius);
  ctx.quadraticCurveTo(W, H, W - radius, H);
  ctx.lineTo(radius, H);
  ctx.quadraticCurveTo(0, H, 0, H - radius);
  ctx.lineTo(0, radius);
  ctx.quadraticCurveTo(0, 0, radius, 0);
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
}

async function renderSingleElement(ctx: CanvasRenderingContext2D, el: BoardElement) {
  if (el.visible === false || el.type === 'connector') return;
  ctx.save();
  ctx.globalAlpha = el.opacity ?? 1;
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  ctx.translate(cx, cy);
  if (el.rotation) ctx.rotate((el.rotation * Math.PI) / 180);
  ctx.translate(-el.width / 2, -el.height / 2);

  if (el.type === 'shape') {
    await renderShapeToCanvas(ctx, el);
  } else if (el.type === 'diagram-frame') {
    await renderDiagramFrameToCanvas(ctx, el);
  } else if (el.type === 'table') {
    void TableElementView;
    drawTableToCanvas(ctx, el as TableElement);
  } else if (el.type === 'graph') {
    const g = el as GraphElement;
    if (g.graphType === 'surface3d' || g.graphType === 'parametric3d' || g.graphType === 'scatter3d') {
      drawGraph3DToCanvas(ctx, g);
    } else {
      drawGraph2DToCanvas(ctx, g);
    }
  } else if (el.type === 'image') {
    await renderImageToCanvas(ctx, el);
  } else if (el.type === 'text') {
    renderTextToCanvas(ctx, el);
  } else if (el.type === 'curve-path') {
    drawCurvePathToCanvas(ctx, el as CurvePathElement);
  }

  ctx.restore();
}

export async function renderPageToOffscreenCanvas(
  page: PageData,
  pageIndex: number,
  totalPages: number,
  boardTitle: string,
  scale = 2.0
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(page.width * scale);
  canvas.height = Math.round(page.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.save();
  ctx.scale(scale, scale);

  // Layer 1: Paper background
  renderPaperToCanvas(ctx, page, pageIndex, totalPages, boardTitle);

  // Layer 2: Under-ink elements
  const underInk = page.elements.filter((e) => e.aboveInk !== true && e.type !== 'connector');
  for (const el of underInk) {
    await renderSingleElement(ctx, el);
  }

  // Layer 2.5: Connectors
  for (const el of page.elements) {
    if (el.type === 'connector') {
      drawConnectorToCanvas(ctx, el, page.elements);
    }
  }

  // Layer 3: Ink Strokes
  for (const stroke of page.strokes) {
    drawStroke(ctx, stroke);
  }

  // Layer 4: Over-ink elements
  const overInk = page.elements.filter((e) => e.aboveInk === true && e.type !== 'connector');
  for (const el of overInk) {
    await renderSingleElement(ctx, el);
  }

  ctx.restore();
  return canvas;
}

export async function buildBoardPdfBlob(
  board: BoardDocument,
  singleContinuous = false
): Promise<Blob> {
  const pages = board.pages;
  if (singleContinuous) {
    const gap = 16;
    const maxW = Math.max(...pages.map((p) => p.width), 794);
    const totalH = pages.reduce((acc, p) => acc + p.height, 0) + gap * Math.max(0, pages.length - 1);
    const doc = new jsPDF({
      orientation: maxW > totalH ? 'l' : 'p',
      unit: 'px',
      format: [maxW, totalH],
      hotfixes: ['px_scaling'],
    });
    let yOff = 0;
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      const canvas = await renderPageToOffscreenCanvas(p, i, pages.length, board.title, 1.8);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
      const xOff = (maxW - p.width) / 2;
      doc.addImage(dataUrl, 'JPEG', xOff, yOff, p.width, p.height);
      yOff += p.height + gap;
    }
    return doc.output('blob');
  }

  const p0 = pages[0];
  const doc = new jsPDF({
    orientation: p0.width > p0.height ? 'l' : 'p',
    unit: 'px',
    format: [p0.width, p0.height],
    hotfixes: ['px_scaling'],
  });

  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    if (i > 0) {
      doc.addPage([p.width, p.height], p.width > p.height ? 'l' : 'p');
    }
    const canvas = await renderPageToOffscreenCanvas(p, i, pages.length, board.title, 2.0);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    doc.addImage(dataUrl, 'JPEG', 0, 0, p.width, p.height);
  }

  return doc.output('blob');
}

function safeFileSlug(title: string): string {
  return (
    (title || 'asan-paper-notebook')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'asan-paper'
  );
}

export async function exportBoardToPdf(board: BoardDocument) {
  const blob = await buildBoardPdfBlob(board, false);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeFileSlug(board.title)}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function exportBoardToSingleContinuousPdf(board: BoardDocument) {
  const blob = await buildBoardPdfBlob(board, true);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeFileSlug(board.title)}-continuous.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function exportPageToPng(
  page: PageData,
  pageIndex: number,
  totalPages: number,
  boardTitle: string
) {
  const canvas = await renderPageToOffscreenCanvas(page, pageIndex, totalPages, boardTitle, 2.5);
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeFileSlug(boardTitle)}-page-${pageIndex + 1}.png`;
  a.click();
}

export async function triggerDirectPrint(board: BoardDocument) {
  const container = document.createElement('div');
  container.className = 'asan-print-only-container';

  for (let i = 0; i < board.pages.length; i++) {
    const p = board.pages[i];
    const canvas = await renderPageToOffscreenCanvas(p, i, board.pages.length, board.title, 2.0);
    const sheet = document.createElement('div');
    sheet.className = 'asan-print-sheet';
    const img = document.createElement('img');
    img.src = canvas.toDataURL('image/jpeg', 0.94);
    img.style.width = `${p.width}px`;
    img.style.height = `${p.height}px`;
    img.style.maxWidth = '100%';
    img.style.objectFit = 'contain';
    sheet.appendChild(img);
    container.appendChild(sheet);
  }

  document.body.classList.add('asan-print-active');
  document.body.appendChild(container);

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.body.classList.remove('asan-print-active');
    container.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.setTimeout(() => {
    window.print();
    window.setTimeout(cleanup, 1200);
  }, 60);
}
