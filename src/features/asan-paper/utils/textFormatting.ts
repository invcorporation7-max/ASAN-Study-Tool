export interface TextRun {
  text: string;
  script?: 'sub' | 'sup';
}

export function parseFormattedTextRuns(input: string): TextRun[] {
  const runs: TextRun[] = [];
  let i = 0;
  let buf = '';
  const flush = () => {
    if (buf) {
      runs.push({ text: buf });
      buf = '';
    }
  };
  while (i < input.length) {
    const ch = input[i];
    if ((ch === '_' || ch === '^') && input[i + 1] === '{') {
      const close = input.indexOf('}', i + 2);
      if (close > i + 1) {
        flush();
        runs.push({
          text: input.slice(i + 2, close),
          script: ch === '_' ? 'sub' : 'sup',
        });
        i = close + 1;
        continue;
      }
    }
    buf += ch;
    i++;
  }
  flush();
  return runs;
}

export function drawFormattedLineToCanvas(
  ctx: CanvasRenderingContext2D,
  line: string,
  x: number,
  y: number,
  baseFontSize: number,
  fontCss: string,
  align: 'left' | 'center' | 'right',
  boxWidth: number
) {
  const runs = parseFormattedTextRuns(line);
  let totalW = 0;
  const widths: number[] = [];
  for (const r of runs) {
    const sz = r.script ? Math.max(8, baseFontSize * 0.72) : baseFontSize;
    ctx.font = fontCss.replace(/\d+(\.\d+)?px/, `${sz}px`);
    const w = ctx.measureText(r.text).width;
    widths.push(w);
    totalW += w;
  }
  let curX = x;
  if (align === 'center') curX = x + (boxWidth - totalW) / 2;
  else if (align === 'right') curX = x + boxWidth - totalW;

  ctx.textAlign = 'left';
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i];
    const sz = r.script ? Math.max(8, baseFontSize * 0.72) : baseFontSize;
    ctx.font = fontCss.replace(/\d+(\.\d+)?px/, `${sz}px`);
    const yOff = r.script === 'sup' ? -baseFontSize * 0.34 : r.script === 'sub' ? baseFontSize * 0.22 : 0;
    ctx.fillText(r.text, curX, y + yOff);
    curX += widths[i];
  }
}
