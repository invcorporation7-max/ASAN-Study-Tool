import { astToString, formatComplex } from '../engine/ast';
import { getGreekSymbolDef, splitGreekDisplay } from '../engine/greekSymbols';
import type { SolveResult, StepCategory } from '../engine/types';

export interface ExportWorkingOptions {
  wordProblem?: string;
  wordConversions?: Array<{ symbol: string; explanation: string }>;
  inputParams: string;
  outputParams: string;
  solveResult: SolveResult;
}

const SUB_CHARS: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  a: 'ₐ',
  e: 'ₑ',
  h: 'ₕ',
  i: 'ᵢ',
  j: 'ⱼ',
  k: 'ₖ',
  l: 'ₗ',
  m: 'ₘ',
  n: 'ₙ',
  o: 'ₒ',
  p: 'ₚ',
  r: 'ᵣ',
  s: 'ₛ',
  t: 'ₜ',
  u: 'ᵤ',
  v: 'ᵥ',
  x: 'ₓ',
};

function toSub(s: string): string {
  return s
    .split('')
    .map((c) => SUB_CHARS[c] || c)
    .join('');
}

export function formatMathSymbolPlain(symbol: string): string {
  if (symbol.includes('.')) {
    const [ctx, sym] = symbol.split('.', 2);
    return `${ctx}.${formatMathSymbolPlain(sym)}`;
  }
  const greek = splitGreekDisplay(symbol);
  if (greek && greek.isGreek) {
    return greek.sub ? `${greek.base}${toSub(greek.sub)}` : greek.base;
  }
  const uIdx = symbol.indexOf('_');
  if (uIdx > 0) {
    const base = symbol.slice(0, uIdx);
    const sub = symbol.slice(uIdx + 1);
    const gBase = getGreekSymbolDef(base);
    return `${gBase ? gBase.symbol : base}${toSub(sub)}`;
  }
  return symbol;
}

export function formatMathExprPlain(text: string): string {
  if (!text) return '';
  return text.replace(/\b([a-zA-Z][a-zA-Z0-9_.]*)\b/g, (tok) => {
    if (tok.includes('_') || splitGreekDisplay(tok)) {
      return formatMathSymbolPlain(tok);
    }
    return tok;
  });
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  const paragraphs = (text || '').split('\n');
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(' ');
    let current = '';
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (ctx.measureText(w).width <= maxWidth) {
          current = w;
        } else {
          // Hard split long equation token
          let chunk = '';
          for (const ch of w) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

const CATEGORY_STYLE: Record<StepCategory, { label: string; color: string }> = {
  setup: { label: 'Setup', color: '#94A3B8' },
  algebra: { label: 'Algebraic', color: '#34D399' },
  geometry: { label: 'Coordinate Geo', color: '#FBBF24' },
  differentiation: { label: 'Differentiation', color: '#22D3EE' },
  integration: { label: 'Integration', color: '#818CF8' },
  root: { label: 'Root Finding', color: '#38BDF8' },
  evaluation: { label: 'Evaluation', color: '#2DD4BF' },
  rk4: { label: 'RK4 Numerical ODE', color: '#A78BFA' },
  complex: { label: 'Complex Analysis', color: '#F472B6' },
};

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: string,
  stroke?: string
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }
}

export function renderSolverWorkingCanvas(
  options: ExportWorkingOptions,
  scaleFactor = 3.5
): HTMLCanvasElement {
  const WIDTH = 1200;
  const PAD = 42;
  const INNER_W = WIDTH - PAD * 2;
  const sr = options.solveResult;
  const unitSys = sr.unitSystem || 'SI';

  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = 100;
  measureCanvas.height = 100;
  const mctx = measureCanvas.getContext('2d')!;

  const renderPass = (ctx: CanvasRenderingContext2D | null): number => {
    let y = PAD;

    // 1. Header
    if (ctx) {
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('Universal Equation Solver', PAD, y + 26);

      drawRoundRect(ctx, PAD + 410, y + 4, 290, 26, 6, '#0D1320', '#1E3A5F');
      ctx.fillStyle = '#22D3EE';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillText(`WORKED SOLUTION SHEET · ${unitSys} UNITS`, PAD + 422, y + 21);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 13px "DM Sans", sans-serif';
      const ctxStr = sr.activeContextsUsed.slice(0, 6).join(', ');
      ctx.fillText(`Active Contexts: ${ctxStr || 'General'}`, PAD, y + 52);
    }
    y += 76;

    // 2. Parameters Card
    mctx.font = '500 14px "DM Sans", sans-serif';
    const wpLines = options.wordProblem?.trim()
      ? wrapText(mctx, `Question: ${options.wordProblem.trim()}`, INNER_W - 36)
      : [];
    const convText =
      options.wordConversions && options.wordConversions.length > 0
        ? options.wordConversions.map((c) => `${c.symbol}: ${c.explanation}`).join(' · ')
        : '';
    const convLines = convText ? wrapText(mctx, `Parsed: ${convText}`, INNER_W - 36) : [];
    const givenLines = wrapText(mctx, `Given: ${formatMathExprPlain(options.inputParams)}`, INNER_W - 36);
    const findLines = wrapText(mctx, `Find: ${formatMathExprPlain(options.outputParams)}`, INNER_W - 36);
    const paramH =
      26 +
      (wpLines.length + convLines.length + givenLines.length + findLines.length) * 20 +
      16;

    if (ctx) {
      drawRoundRect(ctx, PAD, y, INNER_W, paramH, 10, '#111827', '#1E293B');
      let py = y + 26;
      ctx.font = '500 14px "DM Sans", sans-serif';
      for (const l of wpLines) {
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText(l, PAD + 18, py);
        py += 20;
      }
      for (const l of convLines) {
        ctx.fillStyle = '#6EE7B7';
        ctx.fillText(l, PAD + 18, py);
        py += 20;
      }
      ctx.font = '500 14px "JetBrains Mono", monospace';
      for (const l of givenLines) {
        ctx.fillStyle = '#CBD5E1';
        ctx.fillText(l, PAD + 18, py);
        py += 20;
      }
      for (const l of findLines) {
        ctx.fillStyle = '#22D3EE';
        ctx.fillText(l, PAD + 18, py);
        py += 20;
      }
    }
    y += paramH + 20;

    // 3. Computed Results Grid
    if (sr.items.length > 0) {
      const cols = Math.min(3, Math.max(1, sr.items.length));
      const gap = 14;
      const cardW = (INNER_W - gap * (cols - 1)) / cols;
      for (let i = 0; i < sr.items.length; i += cols) {
        const rowItems = sr.items.slice(i, i + cols);
        const rowH = 128;
        rowItems.forEach((item, idx) => {
          const cx = PAD + idx * (cardW + gap);
          if (ctx) {
            drawRoundRect(ctx, cx, y, cardW, rowH, 10, '#0D1320', '#1E293B');
            ctx.fillStyle = '#22D3EE';
            ctx.font = '700 15px "JetBrains Mono", monospace';
            ctx.fillText(formatMathSymbolPlain(item.symbol), cx + 14, y + 24);

            ctx.fillStyle = '#64748B';
            ctx.font = '500 11px "DM Sans", sans-serif';
            const ctxLabel = (item.context || '').slice(0, 26);
            ctx.fillText(ctxLabel, cx + cardW - 14 - ctx.measureText(ctxLabel).width, y + 23);

            ctx.fillStyle = '#F8FAFC';
            ctx.font = '700 21px "JetBrains Mono", monospace';
            const valStr = formatMathExprPlain(item.valueText).slice(0, 26);
            ctx.fillText(valStr, cx + 14, y + 56);

            ctx.fillStyle = '#94A3B8';
            ctx.font = '400 12px "DM Sans", sans-serif';
            ctx.fillText((item.meaning || '').slice(0, 40), cx + 14, y + 80);

            const fundLine = item.fundamentalUnitExpr
              ? `${item.unitCommonName ? `${item.unitCommonName} · ` : ''}${unitSys}: ${item.fundamentalUnitExpr}`
              : item.expression
                ? formatMathExprPlain(item.expression)
                : '';
            if (fundLine) {
              ctx.fillStyle = '#64748B';
              ctx.font = '400 11px "JetBrains Mono", monospace';
              ctx.fillText(fundLine.slice(0, 44), cx + 14, y + 104);
            }
          }
        });
        y += rowH + 14;
      }
      y += 8;
    }

    // 4. Derived Symbolic Functions
    const funcEntries = Object.entries(sr.funcs || {});
    if (funcEntries.length > 0) {
      const fH = 34 + funcEntries.length * 22;
      if (ctx) {
        drawRoundRect(ctx, PAD, y, INNER_W, fH, 10, '#0D1320', '#1E293B');
        ctx.fillStyle = '#94A3B8';
        ctx.font = '600 12px "DM Sans", sans-serif';
        ctx.fillText('DERIVED SYMBOLIC FUNCTIONS', PAD + 16, y + 22);
        ctx.font = '500 13px "JetBrains Mono", monospace';
        ctx.fillStyle = '#A78BFA';
        funcEntries.forEach(([k, ast], idx) => {
          ctx.fillText(
            `${formatMathSymbolPlain(k)}(${sr.indep}) = ${formatMathExprPlain(astToString(ast))}`,
            PAD + 16,
            y + 44 + idx * 22
          );
        });
      }
      y += fH + 18;
    }

    // 5. Step-by-Step Derivation
    if (ctx) {
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`Step-by-Step Derivation (${sr.steps.length} steps)`, PAD, y + 16);
    }
    y += 30;

    for (const st of sr.steps) {
      const cat = CATEGORY_STYLE[st.category] || CATEGORY_STYLE.algebra;
      mctx.font = '500 13px "JetBrains Mono", monospace';
      const eqLines = wrapText(
        mctx,
        `${formatMathExprPlain(st.formula)}  ⇒  ${formatMathExprPlain(st.result)}`,
        INNER_W - 40
      );
      mctx.font = '400 12px "DM Sans", sans-serif';
      const expLines = wrapText(mctx, formatMathExprPlain(st.explanation), INNER_W - 40);
      const subCount = st.subSteps?.length || 0;
      const boxH = 44 + eqLines.length * 19 + expLines.length * 17 + subCount * 36 + 12;

      if (ctx) {
        drawRoundRect(ctx, PAD, y, INNER_W, boxH, 8, '#0D1320', '#1E293B');
        ctx.fillStyle = cat.color;
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.fillText(`STEP ${st.id} · ${cat.label.toUpperCase()}${st.context ? ` · ${st.context}` : ''}`, PAD + 16, y + 20);

        ctx.fillStyle = '#F8FAFC';
        ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(st.title, PAD + 16, y + 40);

        let sy = y + 60;
        ctx.fillStyle = '#67E8F9';
        ctx.font = '500 13px "JetBrains Mono", monospace';
        for (const l of eqLines) {
          ctx.fillText(l, PAD + 16, sy);
          sy += 19;
        }
        ctx.fillStyle = '#94A3B8';
        ctx.font = '400 12px "DM Sans", sans-serif';
        for (const l of expLines) {
          ctx.fillText(l, PAD + 16, sy);
          sy += 17;
        }
        if (st.subSteps && st.subSteps.length > 0) {
          st.subSteps.forEach((sub, sidx) => {
            drawRoundRect(ctx, PAD + 18, sy - 6, INNER_W - 36, 30, 5, '#090D16', '#1E293B');
            ctx.fillStyle = '#CBD5E1';
            ctx.font = '500 11px "JetBrains Mono", monospace';
            ctx.fillText(
              `${sidx + 1}. [${sub.rule}] ${formatMathExprPlain(sub.expression)}`.slice(0, 120),
              PAD + 28,
              sy + 13
            );
            sy += 36;
          });
        }
      }
      y += boxH + 10;
    }

    if (Object.keys(sr.complexExprs || {}).length > 0) {
      y += 6;
      if (ctx) {
        ctx.fillStyle = '#F472B6';
        ctx.font = '500 12px "JetBrains Mono", monospace';
        ctx.fillText(
          `Complex Mode Active · ${Object.keys(sr.complexExprs)
            .map((k) => `${k} = ${sr.items.find((i) => i.symbol === k)?.complexValue ? formatComplex(sr.items.find((i) => i.symbol === k)!.complexValue!) : ''}`)
            .join(', ')}`,
          PAD,
          y
        );
      }
      y += 22;
    }

    // 6. Footer
    y += 14;
    if (ctx) {
      ctx.fillStyle = '#64748B';
      ctx.font = '500 11px "DM Sans", sans-serif';
      ctx.fillText(
        'Universal Equation Solver · High-Resolution Worked Solution',
        PAD,
        y
      );
      const dateStr = new Date().toLocaleString();
      ctx.fillText(dateStr, WIDTH - PAD - ctx.measureText(dateStr).width, y);
    }
    return y + PAD;
  };

  const logicalHeight = Math.max(420, renderPass(null));
  const maxAllowedScale = 15800 / logicalHeight;
  const finalScale = Math.max(1.5, Math.min(scaleFactor, maxAllowedScale));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = Math.round(WIDTH * finalScale);
  outCanvas.height = Math.round(logicalHeight * finalScale);
  const ctx = outCanvas.getContext('2d')!;
  ctx.scale(finalScale, finalScale);

  // Background + outer border + 4 corner cyan reticles
  ctx.fillStyle = '#070B12';
  ctx.fillRect(0, 0, WIDTH, logicalHeight);
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(12, 12, WIDTH - 24, logicalHeight - 24);

  ctx.strokeStyle = '#22D3EE';
  ctx.lineWidth = 2;
  const arm = 14;
  // Top-left
  ctx.beginPath();
  ctx.moveTo(12, 12 + arm);
  ctx.lineTo(12, 12);
  ctx.lineTo(12 + arm, 12);
  // Top-right
  ctx.moveTo(WIDTH - 12 - arm, 12);
  ctx.lineTo(WIDTH - 12, 12);
  ctx.lineTo(WIDTH - 12, 12 + arm);
  // Bottom-left
  ctx.moveTo(12, logicalHeight - 12 - arm);
  ctx.lineTo(12, logicalHeight - 12);
  ctx.lineTo(12 + arm, logicalHeight - 12);
  // Bottom-right
  ctx.moveTo(WIDTH - 12 - arm, logicalHeight - 12);
  ctx.lineTo(WIDTH - 12, logicalHeight - 12);
  ctx.lineTo(WIDTH - 12, logicalHeight - 12 - arm);
  ctx.stroke();

  renderPass(ctx);
  return outCanvas;
}

export async function renderSolverWorkingToBlob(
  options: ExportWorkingOptions,
  scaleFactor = 3.5
): Promise<Blob> {
  const canvas = renderSolverWorkingCanvas(options, scaleFactor);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to render PNG blob.'))),
      'image/png'
    );
  });
}

export async function copySolverWorkingPngToClipboard(
  options: ExportWorkingOptions
): Promise<{ status: 'copied' | 'downloaded'; message: string }> {
  const blobPromise = renderSolverWorkingToBlob(options, 3.5);
  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })]);
      return { status: 'copied', message: 'Copied Ultra-HD PNG working to clipboard' };
    }
  } catch {
    // Fallback to download
  }
  const blob = await blobPromise;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `solver-working-hd-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { status: 'downloaded', message: 'Clipboard blocked — saved Ultra-HD PNG instead' };
}

function base64ToUint8Array(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function buildPdfFromCanvas(canvas: HTMLCanvasElement): Blob {
  const imgW = canvas.width;
  const maxSliceH = Math.max(200, Math.round(imgW * 1.4142));
  const slices: Array<{ bytes: Uint8Array; w: number; h: number }> = [];

  for (let sy = 0; sy < canvas.height; sy += maxSliceH) {
    const sh = Math.min(maxSliceH, canvas.height - sy);
    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = imgW;
    pageCanvas.height = sh;
    const pctx = pageCanvas.getContext('2d')!;
    pctx.fillStyle = '#070B12';
    pctx.fillRect(0, 0, imgW, sh);
    pctx.drawImage(canvas, 0, sy, imgW, sh, 0, 0, imgW, sh);
    const dataUrl = pageCanvas.toDataURL('image/jpeg', 0.96);
    const b64 = dataUrl.split(',')[1] || '';
    slices.push({ bytes: base64ToUint8Array(b64), w: imgW, h: sh });
  }

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const offsets: number[] = [0];

  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    offset += b.length;
  };
  const pushStr = (s: string) => pushBytes(encoder.encode(s));

  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xff, 0xff, 0xff, 0xff, 0x0a]));

  const pageIds = slices.map((_, i) => 3 + i * 3);

  offsets[1] = offset;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets[2] = offset;
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${slices.length} >>\nendobj\n`);

  const PAGE_W_PT = 595.28;
  slices.forEach((sl, i) => {
    const pageId = 3 + i * 3;
    const imgId = pageId + 1;
    const cntId = pageId + 2;
    const ptH = Math.round(((sl.h / sl.w) * PAGE_W_PT) * 100) / 100;
    const contentStream = `q\n${PAGE_W_PT} 0 0 ${ptH} 0 0 cm\n/Im0 Do\nQ\n`;

    offsets[pageId] = offset;
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W_PT} ${ptH}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${cntId} 0 R >>\nendobj\n`
    );

    offsets[imgId] = offset;
    pushStr(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${sl.w} /Height ${sl.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${sl.bytes.length} >>\nstream\n`
    );
    pushBytes(sl.bytes);
    pushStr('\nendstream\nendobj\n');

    offsets[cntId] = offset;
    pushStr(
      `${cntId} 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`
    );
  });

  const xrefOffset = offset;
  const totalObjs = 3 + slices.length * 3;
  pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
  for (let i = 1; i < totalObjs; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return new Blob([out], { type: 'application/pdf' });
}

export async function shareSolverWorkingAsPdf(
  options: ExportWorkingOptions
): Promise<{ status: 'shared' | 'preview'; pdfBlobUrl?: string; message: string }> {
  const canvas = renderSolverWorkingCanvas(options, 3.0);
  const pdfBlob = buildPdfFromCanvas(canvas);
  const pdfFile = new File([pdfBlob], `worked-solution-${Date.now()}.pdf`, {
    type: 'application/pdf',
  });

  try {
    if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [pdfFile] })) {
      await navigator.share({
        title: 'Worked Solution — Universal Equation Solver',
        files: [pdfFile],
      });
      return { status: 'shared', message: 'Shared PDF working sheet' };
    }
  } catch {
    // Fall back to direct in-app PDF share/print preview
  }

  const pdfBlobUrl = URL.createObjectURL(pdfBlob);
  return {
    status: 'preview',
    pdfBlobUrl,
    message: 'Opened direct PDF Share & Print preview',
  };
}
