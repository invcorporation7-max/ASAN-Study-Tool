import type { WritingBoxState } from '../types/board';

export function clampWritingBox(
  box: WritingBoxState,
  pageW: number,
  pageH: number
): WritingBoxState {
  const width = Math.max(120, Math.min(pageW, box.width));
  const height = Math.max(90, Math.min(pageH, box.height));
  const x = Math.max(0, Math.min(pageW - width, box.x));
  const y = Math.max(0, Math.min(pageH - height, box.y));
  return { ...box, x, y, width, height };
}

export function applyBoxZoom(
  box: WritingBoxState,
  factor: number,
  pageW: number,
  pageH: number
): WritingBoxState {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const nextW = Math.max(120, Math.min(pageW, box.width * factor));
  const aspect = box.height / Math.max(1, box.width);
  let nextH = nextW * aspect;
  if (nextH < 90) nextH = 90;
  if (nextH > pageH) {
    nextH = pageH;
  }
  return clampWritingBox(
    {
      ...box,
      x: cx - nextW / 2,
      y: cy - nextH / 2,
      width: nextW,
      height: nextH,
    },
    pageW,
    pageH
  );
}

export function fitBoxToPhoneAspect(
  box: WritingBoxState,
  phoneAspect: number,
  pageW: number,
  pageH: number
): WritingBoxState {
  if (!Number.isFinite(phoneAspect) || phoneAspect <= 0.2 || phoneAspect >= 5) {
    return clampWritingBox(box, pageW, pageH);
  }
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  let w = box.width;
  let h = w / phoneAspect;
  if (h > pageH) {
    h = pageH;
    w = h * phoneAspect;
  }
  if (w > pageW) {
    w = pageW;
    h = w / phoneAspect;
  }
  return clampWritingBox(
    {
      ...box,
      x: cx - w / 2,
      y: cy - h / 2,
      width: w,
      height: h,
    },
    pageW,
    pageH
  );
}
