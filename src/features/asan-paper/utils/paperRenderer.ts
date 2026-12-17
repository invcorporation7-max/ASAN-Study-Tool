import { PX_PER_CM, type PageData, type PaperTint } from '../types/board';

export const DEFAULT_RULED_SPACING = 28;
export const DEFAULT_WIDE_RULED_SPACING = 36;
export const DEFAULT_MARGIN_PX = 78;
export const DEFAULT_GRAPH_SQUARE_CM = 1;
export const DEFAULT_GRAPH_SUBDIVS = 5;
export const DEFAULT_DOT_SPACING = 24;

export interface TintPalette {
  label: string;
  bg: string;
  line: string;
  subLine: string;
  margin: string;
  dot: string;
  text: string;
  isDark: boolean;
}

export const PAPER_TINT_PALETTES: Record<PaperTint, TintPalette> = {
  'pure-white': {
    label: 'Pure White',
    bg: '#FFFFFF',
    line: '#CBD5E1',
    subLine: '#E2E8F0',
    margin: '#FCA5A5',
    dot: '#94A3B8',
    text: '#0F172A',
    isDark: false,
  },
  ivory: {
    label: 'Studio Ivory',
    bg: '#FAF8F2',
    line: '#D6D3C9',
    subLine: '#E7E4DC',
    margin: '#F87171',
    dot: '#A8A29E',
    text: '#1C1917',
    isDark: false,
  },
  'warm-cream': {
    label: 'Warm Cream',
    bg: '#FDF6E3',
    line: '#E6D8B5',
    subLine: '#EFE6CC',
    margin: '#EF4444',
    dot: '#B5A684',
    text: '#292524',
    isDark: false,
  },
  blueprint: {
    label: 'Lab Blueprint',
    bg: '#EFF6FF',
    line: '#BFDBFE',
    subLine: '#DBEAFE',
    margin: '#F87171',
    dot: '#60A5FA',
    text: '#1E3A8A',
    isDark: false,
  },
  'chalk-dark': {
    label: 'Chalk Dark',
    bg: '#1E293B',
    line: '#334155',
    subLine: '#283548',
    margin: '#EF4444',
    dot: '#64748B',
    text: '#F8FAFC',
    isDark: true,
  },
  custom: {
    label: 'Custom Color',
    bg: '#FFFFFF',
    line: '#CBD5E1',
    subLine: '#E2E8F0',
    margin: '#FCA5A5',
    dot: '#94A3B8',
    text: '#0F172A',
    isDark: false,
  },
};

function computeHexLuminance(hex: string): number {
  const m = hex.replace('#', '').trim();
  const full = m.length === 3 ? m.split('').map((c) => c + c).join('') : m.slice(0, 6);
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return 245;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function resolvePagePalette(page: PageData): TintPalette {
  const base = PAPER_TINT_PALETTES[page.tint] || PAPER_TINT_PALETTES['pure-white'];
  if (page.tint === 'custom' && page.customBgColor) {
    const isDark = computeHexLuminance(page.customBgColor) < 130;
    return {
      ...base,
      bg: page.customBgColor,
      line: page.customLineColor || (isDark ? '#475569' : '#CBD5E1'),
      subLine: isDark ? '#334155' : '#E2E8F0',
      dot: page.dotColor || (isDark ? '#94A3B8' : '#64748B'),
      text: isDark ? '#F8FAFC' : '#0F172A',
      isDark,
    };
  }
  return {
    ...base,
    line: page.customLineColor || base.line,
    dot: page.dotColor || base.dot,
  };
}

export interface PaperLatticeConfig {
  kind: PageData['template'];
  step: number;
  majorStepPx: number;
  minorStepPx: number;
  subdivs: number;
  dx: number;
  rowStep: number;
  margin: number;
  endX: number;
  endY: number;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function getPaperLatticeConfig(page: PageData): PaperLatticeConfig {
  const tpl = page.template;
  if (tpl === 'ruled' || tpl === 'wide-ruled') {
    const step = clamp(
      page.lineSpacing || (tpl === 'wide-ruled' ? DEFAULT_WIDE_RULED_SPACING : DEFAULT_RULED_SPACING),
      12,
      80
    );
    const margin = page.showMargin ? (page.marginPx ?? DEFAULT_MARGIN_PX) : 0;
    return {
      kind: tpl,
      step,
      majorStepPx: step,
      minorStepPx: step,
      subdivs: 1,
      dx: step,
      rowStep: step,
      margin,
      endX: page.width,
      endY: page.height,
    };
  }
  if (tpl === 'graph') {
    const squareCm = clamp(page.graphSquareCm ?? DEFAULT_GRAPH_SQUARE_CM, 0.25, 10);
    const subdivs = clamp(Math.round(page.graphSubdivisions ?? DEFAULT_GRAPH_SUBDIVS), 2, 20);
    const majorStepPx =
      page.graphSquareCm != null ? squareCm * PX_PER_CM : (page.lineSpacing || 28) * 2.5;
    const minorStepPx = majorStepPx / subdivs;
    const margin = page.marginPx ?? 24;
    return {
      kind: 'graph',
      step: majorStepPx,
      majorStepPx,
      minorStepPx,
      subdivs,
      dx: majorStepPx,
      rowStep: majorStepPx,
      margin,
      endX: page.width - margin,
      endY: page.height - margin,
    };
  }
  if (tpl === 'isometric') {
    const dx = clamp(page.dotDistancePx ?? page.lineSpacing ?? DEFAULT_DOT_SPACING, 12, 96);
    const rowStep = dx * (Math.sqrt(3) / 2);
    const margin = page.marginPx ?? 24;
    return {
      kind: 'isometric',
      step: dx,
      majorStepPx: dx,
      minorStepPx: dx,
      subdivs: 1,
      dx,
      rowStep,
      margin,
      endX: page.width - margin,
      endY: page.height - margin,
    };
  }
  if (tpl === 'rectangular-dots') {
    const dx = clamp(page.dotDistancePx ?? page.lineSpacing ?? DEFAULT_DOT_SPACING, 12, 96);
    const margin = page.marginPx ?? 24;
    return {
      kind: 'rectangular-dots',
      step: dx,
      majorStepPx: dx,
      minorStepPx: dx,
      subdivs: 1,
      dx,
      rowStep: dx,
      margin,
      endX: page.width - margin,
      endY: page.height - margin,
    };
  }
  return {
    kind: 'blank',
    step: 28,
    majorStepPx: 28,
    minorStepPx: 28,
    subdivs: 1,
    dx: 28,
    rowStep: 28,
    margin: page.marginPx ?? 24,
    endX: page.width,
    endY: page.height,
  };
}

export function snapPointToPaperGrid(
  px: number,
  py: number,
  page: PageData
): { x: number; y: number; snapped: boolean } {
  if (!page.magneticGrid) return { x: px, y: py, snapped: false };
  const cfg = getPaperLatticeConfig(page);

  if (cfg.kind === 'isometric') {
    const baseRow = Math.floor((py - cfg.margin) / cfg.rowStep);
    let bestX = px;
    let bestY = py;
    let bestD = Infinity;
    for (let r = baseRow - 1; r <= baseRow + 2; r++) {
      if (r < 0) continue;
      const y = cfg.margin + r * cfg.rowStep;
      if (y > cfg.endY + 1) continue;
      const shift = r % 2 === 1 ? cfg.dx / 2 : 0;
      const col = Math.round((px - cfg.margin - shift) / cfg.dx);
      if (col < 0) continue;
      const x = cfg.margin + shift + col * cfg.dx;
      if (x > cfg.endX + 1) continue;
      const d = Math.hypot(x - px, y - py);
      if (d < bestD) {
        bestD = d;
        bestX = x;
        bestY = y;
      }
    }
    return { x: bestX, y: bestY, snapped: bestD < Infinity };
  }

  if (cfg.kind === 'rectangular-dots') {
    const col = Math.max(0, Math.round((px - cfg.margin) / cfg.dx));
    const row = Math.max(0, Math.round((py - cfg.margin) / cfg.rowStep));
    const x = clamp(cfg.margin + col * cfg.dx, cfg.margin, cfg.endX);
    const y = clamp(cfg.margin + row * cfg.rowStep, cfg.margin, cfg.endY);
    return { x, y, snapped: true };
  }

  if (cfg.kind === 'graph') {
    const kx = Math.round((px - cfg.margin) / cfg.majorStepPx);
    const ky = Math.round((py - cfg.margin) / cfg.majorStepPx);
    const x = cfg.margin + kx * cfg.majorStepPx;
    const y = cfg.margin + ky * cfg.majorStepPx;
    return { x, y, snapped: true };
  }

  return { x: px, y: py, snapped: false };
}

export function renderPaperToCanvas(
  ctx: CanvasRenderingContext2D,
  page: PageData,
  pageIndex: number,
  totalPages: number,
  boardTitle: string
) {
  const palette = resolvePagePalette(page);
  const cfg = getPaperLatticeConfig(page);
  const W = page.width;
  const H = page.height;

  ctx.save();
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, W, H);

  if (cfg.kind === 'ruled' || cfg.kind === 'wide-ruled') {
    const topStart = Math.max(54, cfg.step * 2);
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = topStart; y < H - 30; y += cfg.step) {
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(W, Math.round(y) + 0.5);
    }
    ctx.stroke();

    if (page.showMargin && cfg.margin > 12) {
      ctx.strokeStyle = palette.margin;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(cfg.margin - 2, 0);
      ctx.lineTo(cfg.margin - 2, H);
      ctx.moveTo(cfg.margin + 2, 0);
      ctx.lineTo(cfg.margin + 2, H);
      ctx.stroke();
    }
  } else if (cfg.kind === 'graph') {
    const m = cfg.margin;
    const maxW = W - m;
    const maxH = H - m;
    // Minor grid
    ctx.strokeStyle = palette.subLine;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    for (let x = m; x <= maxW + 0.5; x += cfg.minorStepPx) {
      ctx.moveTo(x, m);
      ctx.lineTo(x, maxH);
    }
    for (let y = m; y <= maxH + 0.5; y += cfg.minorStepPx) {
      ctx.moveTo(m, y);
      ctx.lineTo(maxW, y);
    }
    ctx.stroke();

    // Major calibrated grid
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let x = m; x <= maxW + 0.5; x += cfg.majorStepPx) {
      ctx.moveTo(x, m);
      ctx.lineTo(x, maxH);
    }
    for (let y = m; y <= maxH + 0.5; y += cfg.majorStepPx) {
      ctx.moveTo(m, y);
      ctx.lineTo(maxW, y);
    }
    ctx.stroke();
  } else if (cfg.kind === 'isometric' || cfg.kind === 'rectangular-dots') {
    ctx.fillStyle = palette.dot;
    let r = 0;
    for (let y = cfg.margin; y <= cfg.endY + 0.5; y += cfg.rowStep) {
      const shift = cfg.kind === 'isometric' && r % 2 === 1 ? cfg.dx / 2 : 0;
      for (let x = cfg.margin + shift; x <= cfg.endX + 0.5; x += cfg.dx) {
        ctx.beginPath();
        ctx.arc(x, y, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
      r++;
    }
  } else if (cfg.kind === 'blank') {
    const bStyle = page.blankPageBorder || 'none';
    if (bStyle !== 'none') {
      const inset = clamp(page.blankBorderInset ?? 28, 8, 120);
      const bw = clamp(page.blankBorderWidth ?? 1.5, 0.5, 12);
      ctx.strokeStyle = page.blankBorderColor || '#94A3B8';
      ctx.lineWidth = bw;
      if (bStyle === 'single') {
        ctx.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
      } else if (bStyle === 'double') {
        ctx.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
        ctx.lineWidth = Math.max(0.6, bw * 0.65);
        ctx.strokeRect(inset + 5, inset + 5, W - (inset + 5) * 2, H - (inset + 5) * 2);
      } else if (bStyle === 'dashed') {
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
        ctx.setLineDash([]);
      } else if (bStyle === 'margin-box') {
        ctx.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
        ctx.beginPath();
        ctx.moveTo(inset, inset + 36);
        ctx.lineTo(W - inset, inset + 36);
        ctx.stroke();
      } else if (bStyle === 'corner-ticks') {
        const t = 18;
        ctx.beginPath();
        ctx.moveTo(inset, inset + t);
        ctx.lineTo(inset, inset);
        ctx.lineTo(inset + t, inset);
        ctx.moveTo(W - inset - t, inset);
        ctx.lineTo(W - inset, inset);
        ctx.lineTo(W - inset, inset + t);
        ctx.moveTo(inset, H - inset - t);
        ctx.lineTo(inset, H - inset);
        ctx.lineTo(inset + t, H - inset);
        ctx.moveTo(W - inset - t, H - inset);
        ctx.lineTo(W - inset, H - inset);
        ctx.lineTo(W - inset, H - inset - t);
        ctx.stroke();
      }
    }
  }

  // Header & Footer metadata overlays
  const metaColor = palette.isDark ? '#CBD5E1' : '#475569';
  ctx.fillStyle = metaColor;
  ctx.font = '500 11px "IBM Plex Mono", monospace';

  if (page.showPageNumber) {
    const fmt = page.pageNumberFormat || 'x-of-y';
    const label =
      fmt === 'x-of-y'
        ? `Page ${pageIndex + 1} / ${totalPages}`
        : fmt === 'page-x'
          ? `Page ${pageIndex + 1}`
          : `${pageIndex + 1}`;
    const pos = page.pageNumberPosition || 'bottom-right';
    const padX = 24;
    const y = pos.startsWith('top') ? 22 : H - 16;
    if (pos.endsWith('right')) {
      ctx.textAlign = 'right';
      ctx.fillText(label, W - padX, y);
    } else if (pos.endsWith('center')) {
      ctx.textAlign = 'center';
      ctx.fillText(label, W / 2, y);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(label, padX, y);
    }
  }

  if (page.showFileTitle && boardTitle) {
    const pos = page.fileTitlePosition || 'top-left';
    const y = pos.startsWith('bottom') ? H - 16 : 22;
    if (pos.endsWith('right')) {
      ctx.textAlign = 'right';
      ctx.fillText(boardTitle, W - 24, y);
    } else if (pos.endsWith('center')) {
      ctx.textAlign = 'center';
      ctx.fillText(boardTitle, W / 2, y);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(boardTitle, 24, y);
    }
  }

  ctx.restore();
}
