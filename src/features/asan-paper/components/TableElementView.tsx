import React, { useState } from 'react';
import type { TableElement } from '../types/board';
import {
  computeColumnSummary,
  evaluateTableCellDisplay,
  hexWithOpacity,
} from '../utils/tableFormulaEngine';

interface Props {
  element: TableElement;
  selectedCell?: { row: number; col: number } | null;
  onSelectCell?: (row: number, col: number) => void;
  onEditCell?: (row: number, col: number, value: string) => void;
}

export const TableElementView: React.FC<Props> = ({
  element,
  selectedCell,
  onSelectCell,
  onEditCell,
}) => {
  const [editing, setEditing] = useState<{ row: number; col: number } | null>(null);
  const [draft, setDraft] = useState('');

  const rows = element.rows || [];
  const colCount = Math.max(1, ...rows.map((r) => r.length));
  const enableFormulas = element.enableFormulas !== false;
  const pad = element.cellPadding ?? 6;
  const bw = element.borderWidth ?? 1;

  return (
    <div className="w-full h-full overflow-hidden rounded-md bg-white flex flex-col">
      {element.title && (
        <div
          className="px-2 py-1 text-[11px] font-semibold truncate border-b"
          style={{ borderColor: element.borderColor, color: element.textColor }}
        >
          {element.title}
        </div>
      )}
      <div className="flex-1 overflow-auto">
        <table className="w-full h-full border-collapse table-fixed">
          <tbody>
            {rows.map((row, r) => {
              const isHdr = element.hasHeader && r === 0;
              return (
                <tr key={r}>
                  {Array.from({ length: colCount }).map((_, c) => {
                    const cs = element.cellStyles?.[`${r},${c}`];
                    const defaultBg = isHdr
                      ? element.headerBg
                      : element.striped && r % 2 === 1
                        ? '#F8FAFC'
                        : element.bodyBg;
                    const bg = cs?.bgColor
                      ? hexWithOpacity(cs.bgColor, cs.bgOpacity ?? 1)
                      : defaultBg;
                    const fg = cs?.textColor || (isHdr ? element.headerTextColor : element.textColor);
                    const align = cs?.align || element.cellAlign || 'left';
                    const isSel = selectedCell?.row === r && selectedCell?.col === c;
                    const isEditing = editing?.row === r && editing?.col === c;
                    const displayVal = evaluateTableCellDisplay(rows, r, c, enableFormulas);

                    return (
                      <td
                        key={c}
                        onPointerDown={(e) => {
                          if (onSelectCell) {
                            e.stopPropagation();
                            onSelectCell(r, c);
                          }
                        }}
                        onDoubleClick={(e) => {
                          if (!onEditCell) return;
                          e.stopPropagation();
                          setEditing({ row: r, col: c });
                          setDraft(rows[r]?.[c] ?? '');
                        }}
                        style={{
                          backgroundColor: bg,
                          color: fg,
                          border: `${bw}px solid ${element.borderColor}`,
                          padding: `${pad}px`,
                          fontSize: element.fontSize || 13,
                          fontWeight: cs?.bold || isHdr ? 600 : 400,
                          fontStyle: cs?.italic ? 'italic' : 'normal',
                          textAlign: align,
                          outline: isSel ? '2px solid #1D4ED8' : undefined,
                          outlineOffset: -2,
                        }}
                        className="align-middle truncate"
                      >
                        {isEditing ? (
                          <input
                            autoFocus
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            onBlur={() => {
                              onEditCell?.(r, c, draft);
                              setEditing(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                onEditCell?.(r, c, draft);
                                setEditing(null);
                              } else if (e.key === 'Escape') {
                                setEditing(null);
                              }
                            }}
                            className="w-full bg-white text-slate-900 px-1 py-0.5 rounded border border-blue-500 text-xs outline-none"
                          />
                        ) : (
                          displayVal
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {element.showSummaryRow !== 'none' && (
              <tr style={{ backgroundColor: '#EFF6FF' }}>
                {Array.from({ length: colCount }).map((_, c) => (
                  <td
                    key={c}
                    style={{
                      border: `${bw}px solid ${element.borderColor}`,
                      padding: `${pad}px`,
                      fontSize: Math.max(10, (element.fontSize || 13) - 1),
                      fontWeight: 700,
                      color: '#1D4ED8',
                      textAlign: element.cellAlign || 'left',
                    }}
                    className="asan-font-mono truncate"
                  >
                    {c === 0
                      ? element.showSummaryRow === 'sum'
                        ? 'Σ Sum'
                        : 'x̄ Mean'
                      : computeColumnSummary(
                          rows,
                          c,
                          element.showSummaryRow === 'sum' ? 'sum' : 'mean',
                          element.hasHeader,
                          enableFormulas
                        )}
                  </td>
                ))}
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export function drawTableToCanvas(ctx: CanvasRenderingContext2D, el: TableElement) {
  const rows = el.rows || [];
  const colCount = Math.max(1, ...rows.map((r) => r.length));
  const hasSum = el.showSummaryRow !== 'none';
  const totalRows = rows.length + (hasSum ? 1 : 0);
  const titleH = el.title ? 24 : 0;
  const W = el.width;
  const H = el.height;
  const rowH = (H - titleH) / Math.max(1, totalRows);
  const colW = W / colCount;
  const enableFormulas = el.enableFormulas !== false;

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  if (el.title) {
    ctx.fillStyle = el.textColor || '#0F172A';
    ctx.font = '600 11px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(el.title, 8, 16);
  }

  for (let r = 0; r < rows.length; r++) {
    const isHdr = el.hasHeader && r === 0;
    const y = titleH + r * rowH;
    for (let c = 0; c < colCount; c++) {
      const x = c * colW;
      const cs = el.cellStyles?.[`${r},${c}`];
      const defaultBg = isHdr
        ? el.headerBg
        : el.striped && r % 2 === 1
          ? '#F8FAFC'
          : el.bodyBg;
      ctx.fillStyle = cs?.bgColor ? hexWithOpacity(cs.bgColor, cs.bgOpacity ?? 1) : defaultBg;
      ctx.fillRect(x, y, colW, rowH);
      ctx.strokeStyle = el.borderColor || '#CBD5E1';
      ctx.lineWidth = el.borderWidth || 1;
      ctx.strokeRect(x, y, colW, rowH);

      const txt = evaluateTableCellDisplay(rows, r, c, enableFormulas);
      ctx.fillStyle = cs?.textColor || (isHdr ? el.headerTextColor : el.textColor);
      ctx.font = `${cs?.bold || isHdr ? 600 : 400} ${el.fontSize || 13}px "DM Sans", sans-serif`;
      ctx.textAlign = cs?.align || el.cellAlign || 'left';
      const tx =
        ctx.textAlign === 'center' ? x + colW / 2 : ctx.textAlign === 'right' ? x + colW - 6 : x + 6;
      ctx.fillText(txt, tx, y + rowH / 2 + 4, colW - 12);
    }
  }

  if (hasSum) {
    const y = titleH + rows.length * rowH;
    for (let c = 0; c < colCount; c++) {
      const x = c * colW;
      ctx.fillStyle = '#EFF6FF';
      ctx.fillRect(x, y, colW, rowH);
      ctx.strokeStyle = el.borderColor || '#CBD5E1';
      ctx.strokeRect(x, y, colW, rowH);
      const txt =
        c === 0
          ? el.showSummaryRow === 'sum'
            ? 'Σ Sum'
            : 'x̄ Mean'
          : computeColumnSummary(
              rows,
              c,
              el.showSummaryRow === 'sum' ? 'sum' : 'mean',
              el.hasHeader,
              enableFormulas
            );
      ctx.fillStyle = '#1D4ED8';
      ctx.font = `700 ${Math.max(10, (el.fontSize || 13) - 1)}px "IBM Plex Mono", monospace`;
      ctx.textAlign = el.cellAlign || 'left';
      const tx =
        ctx.textAlign === 'center' ? x + colW / 2 : ctx.textAlign === 'right' ? x + colW - 6 : x + 6;
      ctx.fillText(txt, tx, y + rowH / 2 + 4, colW - 12);
    }
  }
  ctx.restore();
}
