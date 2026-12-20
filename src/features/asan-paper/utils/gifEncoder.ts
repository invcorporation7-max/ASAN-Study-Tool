/**
 * Lightweight zero-dependency GIF89a animated encoder written in pure TypeScript.
 * Uses a 256-color diagram-optimized palette (216 web-safe 6x6x6 cube + 40 greyscale/high-contrast steps)
 * and standard GIF LZW variable-code-width compression. Works 100% offline/PWA.
 */

export interface GifFrameInput {
  canvas: HTMLCanvasElement;
  /** Delay in milliseconds */
  delayMs: number;
}

function buildPalette(): Uint8Array {
  const pal = new Uint8Array(256 * 3);
  let idx = 0;
  // 216 web-safe 6x6x6 cube (indices 0..215)
  const levels = [0, 51, 102, 153, 204, 255];
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        pal[idx++] = levels[r];
        pal[idx++] = levels[g];
        pal[idx++] = levels[b];
      }
    }
  }
  // 40 fine greyscale + crisp accent colors (indices 216..255)
  const accents: [number, number, number][] = [
    [248, 250, 252], [241, 245, 249], [226, 232, 240], [203, 213, 225],
    [148, 163, 184], [100, 116, 139], [71, 85, 105], [51, 65, 85],
    [30, 41, 59], [15, 23, 42], [29, 78, 216], [37, 99, 235],
    [59, 130, 246], [147, 197, 253], [219, 234, 254], [220, 38, 38],
    [239, 68, 68], [252, 165, 165], [5, 150, 105], [16, 185, 129],
    [110, 231, 183], [124, 58, 237], [167, 139, 250], [237, 233, 254],
    [217, 119, 6], [245, 158, 11], [254, 243, 199], [2, 132, 199],
    [186, 230, 253], [225, 29, 72], [254, 205, 211], [234, 88, 12],
    [254, 215, 170], [20, 184, 166], [204, 251, 241], [254, 249, 195],
    [245, 245, 240], [250, 248, 240], [255, 255, 245], [17, 24, 39],
  ];
  for (const [r, g, b] of accents) {
    pal[idx++] = r;
    pal[idx++] = g;
    pal[idx++] = b;
  }
  return pal;
}

function quantizeImageData(rgba: Uint8ClampedArray, pal: Uint8Array): Uint8Array {
  const count = rgba.length >> 2;
  const out = new Uint8Array(count);
  const cache = new Map<number, number>();

  for (let i = 0; i < count; i++) {
    const o = i << 2;
    const r = rgba[o];
    const g = rgba[o + 1];
    const b = rgba[o + 2];
    const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
    const cached = cache.get(key);
    if (cached !== undefined) {
      out[i] = cached;
      continue;
    }

    // Check near-exact white/black fast path
    let best = 0;
    let bestDist = Infinity;
    for (let c = 0; c < 256; c++) {
      const po = c * 3;
      const dr = r - pal[po];
      const dg = g - pal[po + 1];
      const db = b - pal[po + 2];
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        best = c;
        if (dist === 0) break;
      }
    }
    cache.set(key, best);
    out[i] = best;
  }
  return out;
}

function lzwEncode(indices: Uint8Array, minCodeSize = 8): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;

  const bytes: number[] = [];
  let bitBuf = 0;
  let bitLen = 0;

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let dict = new Map<number, number>();

  const writeBits = (code: number, size: number) => {
    bitBuf |= code << bitLen;
    bitLen += size;
    while (bitLen >= 8) {
      bytes.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitLen -= 8;
    }
  };

  const resetDict = () => {
    dict = new Map<number, number>();
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
  };

  writeBits(clearCode, codeSize);
  let prefix = indices[0];

  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const hit = dict.get(key);
    if (hit !== undefined) {
      prefix = hit;
    } else {
      writeBits(prefix, codeSize);
      if (nextCode < 4096) {
        dict.set(key, nextCode++);
        if (nextCode > 1 << codeSize && codeSize < 12) {
          codeSize++;
        }
      } else {
        writeBits(clearCode, codeSize);
        resetDict();
      }
      prefix = k;
    }
  }

  writeBits(prefix, codeSize);
  writeBits(eoiCode, codeSize);
  if (bitLen > 0) {
    bytes.push(bitBuf & 0xff);
  }
  return new Uint8Array(bytes);
}

function pushU16(out: number[], v: number) {
  out.push(v & 0xff, (v >> 8) & 0xff);
}

function pushStr(out: number[], s: string) {
  for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
}

function pushSubBlocks(out: number[], data: Uint8Array) {
  let offset = 0;
  while (offset < data.length) {
    const chunk = Math.min(255, data.length - offset);
    out.push(chunk);
    for (let i = 0; i < chunk; i++) out.push(data[offset + i]);
    offset += chunk;
  }
  out.push(0); // block terminator
}

export async function encodeAnimatedGif(
  frames: GifFrameInput[],
  width: number,
  height: number,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  if (frames.length === 0) {
    throw new Error('No frames provided for GIF encoding.');
  }
  const w = Math.max(16, Math.round(width));
  const h = Math.max(16, Math.round(height));
  const palette = buildPalette();

  const out: number[] = [];

  // Header GIF89a
  pushStr(out, 'GIF89a');

  // Logical Screen Descriptor
  pushU16(out, w);
  pushU16(out, h);
  out.push(0xf7); // GCT flag=1, color res=7, sort=0, size=7 (256 colors)
  out.push(215); // Background color index = pure white (5,5,5 in 6x6x6 cube)
  out.push(0); // Pixel aspect ratio

  // Global Color Table
  for (let i = 0; i < palette.length; i++) out.push(palette[i]);

  // NETSCAPE2.0 looping application extension (infinite loop)
  out.push(0x21, 0xff, 0x0b);
  pushStr(out, 'NETSCAPE2.0');
  out.push(0x03, 0x01);
  pushU16(out, 0); // 0 = loop forever
  out.push(0x00);

  // Reusable scratch canvas for consistent dimensions
  const scratch = document.createElement('canvas');
  scratch.width = w;
  scratch.height = h;
  const sctx = scratch.getContext('2d', { willReadFrequently: true });
  if (!sctx) throw new Error('Unable to acquire 2D canvas context for GIF encoding.');

  for (let f = 0; f < frames.length; f++) {
    const frame = frames[f];
    sctx.fillStyle = '#FFFFFF';
    sctx.fillRect(0, 0, w, h);
    sctx.drawImage(frame.canvas, 0, 0, w, h);
    const imgData = sctx.getImageData(0, 0, w, h).data;
    const indices = quantizeImageData(imgData, palette);
    const lzw = lzwEncode(indices, 8);

    // Graphic Control Extension
    // Ensure delay >= 4 cs (40ms): universal smooth playback across browsers, WhatsApp, iOS, Android & desktop viewers.
    const delayCs = Math.max(4, Math.min(600, Math.round((frame.delayMs || 80) / 10)));
    // Packed byte: bits 4..2 = disposal method 2 (restore to background), ensures clean redraw in all viewers
    out.push(0x21, 0xf9, 0x04, 0x08);
    pushU16(out, delayCs);
    out.push(0x00, 0x00);

    // Image Descriptor
    out.push(0x2c);
    pushU16(out, 0); // left
    pushU16(out, 0); // top
    pushU16(out, w);
    pushU16(out, h);
    out.push(0x00); // no local color table

    // Image Data
    out.push(0x08); // LZW min code size = 8
    pushSubBlocks(out, lzw);

    onProgress?.(Math.round(((f + 1) / frames.length) * 100));
    // Yield to UI loop so progress bar paints smoothly
    await new Promise((res) => setTimeout(res, 0));
  }

  out.push(0x3b); // Trailer
  return new Blob([new Uint8Array(out)], { type: 'image/gif' });
}

