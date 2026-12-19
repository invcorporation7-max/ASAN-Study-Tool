import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import { clearAccessToken, getAccessToken } from './firebase';
import { ensureAppDriveFolder } from './api';
import {
  computeMarksSheetAnalytics,
  getEffectiveColumnOptions,
  normalizeColumnType,
  type MarksSheet,
  type MySchedulesPayload,
  type ScheduleColumn,
  type ScheduleTable,
  type WorkbookSyncMeta,
} from '../types/mySchedules';

const WORKBOOK_NAME = 'ASAN - My Schedules & Marks Database';

function sanitizeSheetTitle(raw: string, fallback: string, used: Set<string>): string {
  // Google Sheets forbids: : \ / ? * [ ] and max length is 100 chars
  let clean = raw.replace(/[:\\/?*[\]]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) clean = fallback;
  clean = clean.slice(0, 90);
  let candidate = clean;
  let i = 2;
  while (used.has(candidate.toLowerCase())) {
    candidate = `${clean.slice(0, 84)} (${i++})`;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

function colIndexToLetter(index: number): string {
  let col = '';
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
}

function rgb(hex: string): { red: number; green: number; blue: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return {
    red: ((num >> 16) & 255) / 255,
    green: ((num >> 8) & 255) / 255,
    blue: (num & 255) / 255,
  };
}

function requireToken(): string {
  const token = getAccessToken();
  if (!token) {
    throw new Error('Connect Google Sheets first to sync this workbook.');
  }
  return token;
}

async function gsFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = requireToken();
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (res.status === 401) {
    clearAccessToken();
    throw new Error('Google Sheets session expired. Click "Connect Google Sheets" to re-authorize.');
  }
  return res;
}

async function findOrCreateWorkbook(
  existingId?: string | null
): Promise<{ spreadsheetId: string; spreadsheetUrl: string; isNew: boolean }> {
  const folder = await ensureAppDriveFolder();
  let spreadsheetId = existingId || '';
  let spreadsheetUrl = spreadsheetId ? `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit` : '';

  if (spreadsheetId) {
    const check = await gsFetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(spreadsheetId)}?fields=id,trashed,name,webViewLink`
    );
    if (check.ok) {
      const meta = (await check.json()) as { trashed?: boolean; webViewLink?: string };
      if (!meta.trashed) {
        return {
          spreadsheetId,
          spreadsheetUrl: meta.webViewLink || spreadsheetUrl,
          isNew: false,
        };
      }
    }
    spreadsheetId = '';
  }

  // Look for existing workbook by exact name inside ASAN-user-content
  const q = encodeURIComponent(
    `'${folder.id}' in parents and mimeType='application/vnd.google-apps.spreadsheet' and name='${WORKBOOK_NAME}' and trashed=false`
  );
  const searchRes = await gsFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,webViewLink)&pageSize=1`
  );
  if (searchRes.ok) {
    const found = (await searchRes.json()) as { files?: Array<{ id: string; webViewLink?: string }> };
    if (found.files?.[0]?.id) {
      const id = found.files[0].id;
      return {
        spreadsheetId: id,
        spreadsheetUrl: found.files[0].webViewLink || `https://docs.google.com/spreadsheets/d/${id}/edit`,
        isNew: false,
      };
    }
  }

  // Create new Google Sheets file inside ASAN-user-content
  const createRes = await gsFetch('https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: WORKBOOK_NAME,
      mimeType: 'application/vnd.google-apps.spreadsheet',
      parents: [folder.id],
    }),
  });
  if (!createRes.ok) {
    const err = await createRes.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Could not create Google Sheets workbook.');
  }
  const created = (await createRes.json()) as { id: string; webViewLink?: string };
  return {
    spreadsheetId: created.id,
    spreadsheetUrl: created.webViewLink || `https://docs.google.com/spreadsheets/d/${created.id}/edit`,
    isNew: true,
  };
}

interface BuiltMarksTab {
  title: string;
  values: (string | number)[][];
  formatRequests: (sheetId: number) => Record<string, unknown>[];
}

function buildMarksSheetTab(sheet: MarksSheet, tabTitle: string): BuiltMarksTab {
  const analytics = computeMarksSheetAnalytics(sheet);
  const isPaired = sheet.displayMode === 'paired';
  const values: (string | number)[][] = [];
  const cols = sheet.columns;

  // Row 1: Title banner + Assessment group headers
  const row1: (string | number)[] = [sheet.title.toUpperCase()];
  for (const col of cols) {
    row1.push(col.name);
    if (isPaired) row1.push('');
  }
  row1.push('Total');
  if (isPaired) row1.push('');
  row1.push('Percentage');
  values.push(row1);

  // Row 2: Sub-headers
  const row2: (string | number)[] = [isPaired ? 'Subject' : 'Subject (Default Max)'];
  for (const col of cols) {
    if (isPaired) {
      row2.push('Obt');
      row2.push('Max');
    } else {
      row2.push(`/${col.defaultMax}`);
    }
  }
  if (isPaired) {
    row2.push('Obt');
    row2.push('Max');
  } else {
    row2.push('Sum');
  }
  row2.push('%');
  values.push(row2);

  const firstDataRow = 3; // 1-indexed in Sheets
  const coreRows = sheet.rows.filter((r) => !r.excludeFromCore);
  const standaloneRows = sheet.rows.filter((r) => r.excludeFromCore);

  // Core Subject Rows with live Sheets formulas
  coreRows.forEach((row, idx) => {
    const rNum = firstDataRow + idx;
    const out: (string | number)[] = [row.subject];
    const obtRefs: string[] = [];
    const maxRefs: string[] = [];
    let cIdx = 1;

    for (const col of cols) {
      const cell = row.cells[col.id];
      const val =
        !cell || cell.kind === 'na'
          ? ''
          : cell.kind === 'absent'
          ? 'AB'
          : cell.obtained ?? '';
      const mx = cell?.max ?? col.defaultMax;

      if (isPaired) {
        out.push(val);
        out.push(mx);
        if (col.includeInTotal) {
          obtRefs.push(`${colIndexToLetter(cIdx)}${rNum}`);
          maxRefs.push(`${colIndexToLetter(cIdx + 1)}${rNum}`);
        }
        cIdx += 2;
      } else {
        out.push(val);
        if (col.includeInTotal) {
          obtRefs.push(`${colIndexToLetter(cIdx)}${rNum}`);
        }
        cIdx += 1;
      }
    }

    const totalObtCol = cIdx;
    if (isPaired) {
      const obtExpr = obtRefs.length > 0 ? obtRefs.join('+') : '0';
      const maxExpr = maxRefs.length > 0 ? maxRefs.join('+') : '0';
      out.push(`=SUM(${obtExpr})`);
      out.push(`=SUM(${maxExpr})`);
      const obtLetter = colIndexToLetter(totalObtCol);
      const maxLetter = colIndexToLetter(totalObtCol + 1);
      out.push(`=IFERROR((${obtLetter}${rNum}/${maxLetter}${rNum})*100,0)`);
    } else {
      const sumExpr = obtRefs.length > 0 ? obtRefs.join('+') : '0';
      const stat = analytics.rowStats.find((rs) => rs.row.id === row.id);
      const rowTotalMax = stat?.totalMax || 100;
      out.push(`=SUM(${sumExpr})`);
      const obtLetter = colIndexToLetter(totalObtCol);
      out.push(`=IFERROR((${obtLetter}${rNum}/${rowTotalMax})*100,0)`);
    }

    values.push(out);
  });

  const lastCoreRow = firstDataRow + Math.max(0, coreRows.length - 1);
  const totalColCount = row1.length;

  // Footer Row: Total
  const totalRow: (string | number)[] = ['Total'];
  for (let c = 1; c < totalColCount - 1; c++) {
    const letter = colIndexToLetter(c);
    totalRow.push(coreRows.length > 0 ? `=SUM(${letter}${firstDataRow}:${letter}${lastCoreRow})` : 0);
  }
  const pctTotalLetter = colIndexToLetter(totalColCount - 2);
  totalRow.push(coreRows.length > 0 ? `=${pctTotalLetter}${lastCoreRow + 1}` : 0);
  values.push(totalRow);

  // Footer Row: Average
  const avgRow: (string | number)[] = ['Average'];
  for (let c = 1; c < totalColCount - 1; c++) {
    const letter = colIndexToLetter(c);
    avgRow.push(coreRows.length > 0 ? `=IFERROR(AVERAGE(${letter}${firstDataRow}:${letter}${lastCoreRow}),0)` : 0);
  }
  const pctColLetter = colIndexToLetter(totalColCount - 1);
  avgRow.push(coreRows.length > 0 ? `=IFERROR(AVERAGE(${pctColLetter}${firstDataRow}:${pctColLetter}${lastCoreRow}),0)` : 0);
  values.push(avgRow);

  // Footer Row: Percentage
  const totalRowNum = lastCoreRow + 1;
  const pctRow: (string | number)[] = ['Percentage'];
  if (isPaired) {
    for (let c = 1; c < totalColCount - 1; c += 2) {
      const obtL = colIndexToLetter(c);
      const maxL = colIndexToLetter(c + 1);
      pctRow.push(`=IFERROR((${obtL}${totalRowNum}/${maxL}${totalRowNum})*100,0)`);
      pctRow.push(100);
    }
    pctRow.push('-');
  } else {
    cols.forEach((col, i) => {
      const obtL = colIndexToLetter(1 + i);
      const denom = (col.defaultMax || 100) * Math.max(1, coreRows.length);
      pctRow.push(`=IFERROR((${obtL}${totalRowNum}/${denom})*100,0)`);
    });
    pctRow.push('-');
    pctRow.push('-');
  }
  values.push(pctRow);

  // Standalone rows (e.g. General Knowledge)
  standaloneRows.forEach((sr) => {
    const out: (string | number)[] = [sr.subject];
    const firstCol = cols[0];
    if (firstCol) {
      const cell = sr.cells[firstCol.id];
      out.push(cell?.obtained ?? '');
    }
    if (sr.directPct !== null && sr.directPct !== undefined) {
      out.push(sr.directPct);
      out.push(sr.standaloneLabel || '< Percentage');
    }
    while (out.length < totalColCount) out.push('');
    values.push(out);
  });

  const formatRequests = (sheetId: number): Record<string, unknown>[] => {
    const reqs: Record<string, unknown>[] = [];
    const totalRowsCount = values.length;

    // Header row 1 & 2 violet styling (matching screenshot)
    reqs.push({
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: 2, startColumnIndex: 0, endColumnIndex: totalColCount },
        cell: {
          userEnteredFormat: {
            backgroundColor: rgb('#3b208f'),
            textFormat: { foregroundColor: rgb('#ffffff'), bold: true, fontSize: 10 },
            horizontalAlignment: 'CENTER',
            verticalAlignment: 'MIDDLE',
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)',
      },
    });

    // Title cell A1 black badge
    reqs.push({
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 1 },
        cell: {
          userEnteredFormat: {
            backgroundColor: rgb('#09090b'),
            textFormat: { foregroundColor: rgb('#ffffff'), bold: true, italic: true, fontSize: 10 },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    });

    // Merge assessment headers in row 1 when paired
    if (isPaired) {
      for (let i = 0; i <= cols.length; i++) {
        const startC = 1 + i * 2;
        reqs.push({
          mergeCells: {
            range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: startC, endColumnIndex: startC + 2 },
            mergeType: 'MERGE_ALL',
          },
        });
      }
    }

    // Subject column violet
    if (totalRowsCount > 2) {
      reqs.push({
        repeatCell: {
          range: { sheetId, startRowIndex: 2, endRowIndex: totalRowsCount, startColumnIndex: 0, endColumnIndex: 1 },
          cell: {
            userEnteredFormat: {
              backgroundColor: rgb('#432494'),
              textFormat: { foregroundColor: rgb('#ffffff'), bold: true },
              horizontalAlignment: 'LEFT',
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)',
        },
      });
    }

    // Max sub-columns dark tint when paired
    if (isPaired && coreRows.length > 0) {
      for (let i = 0; i <= cols.length; i++) {
        const maxColIdx = 2 + i * 2;
        reqs.push({
          repeatCell: {
            range: { sheetId, startRowIndex: 2, endRowIndex: 2 + coreRows.length, startColumnIndex: maxColIdx, endColumnIndex: maxColIdx + 1 },
            cell: {
              userEnteredFormat: {
                backgroundColor: i === cols.length ? rgb('#d97706') : rgb('#111827'),
                textFormat: { foregroundColor: rgb('#f8fafc'), bold: true },
                horizontalAlignment: 'CENTER',
              },
            },
            fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)',
          },
        });
      }
    }

    // Total & Percentage columns maroon highlight
    const maroonStart = isPaired ? totalColCount - 3 : totalColCount - 2;
    if (coreRows.length > 0) {
      reqs.push({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: 2,
            endRowIndex: 2 + coreRows.length,
            startColumnIndex: maroonStart,
            endColumnIndex: maroonStart + 1,
          },
          cell: {
            userEnteredFormat: {
              backgroundColor: rgb('#6d0f33'),
              textFormat: { foregroundColor: rgb('#ffffff'), bold: true },
              horizontalAlignment: 'CENTER',
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)',
        },
      });
      reqs.push({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: 2,
            endRowIndex: 2 + coreRows.length,
            startColumnIndex: totalColCount - 1,
            endColumnIndex: totalColCount,
          },
          cell: {
            userEnteredFormat: {
              backgroundColor: rgb('#6d0f33'),
              textFormat: { foregroundColor: rgb('#ffffff'), bold: true },
              horizontalAlignment: 'CENTER',
              numberFormat: { type: 'NUMBER', pattern: '0.0' },
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,numberFormat)',
        },
      });
    }

    // Footer rows teal (Total, Average, Percentage)
    const footerStart = 2 + coreRows.length;
    reqs.push({
      repeatCell: {
        range: { sheetId, startRowIndex: footerStart, endRowIndex: footerStart + 3, startColumnIndex: 0, endColumnIndex: totalColCount },
        cell: {
          userEnteredFormat: {
            backgroundColor: rgb('#0f4c5c'),
            textFormat: { foregroundColor: rgb('#e2e8f0'), bold: true },
            horizontalAlignment: 'CENTER',
            numberFormat: { type: 'NUMBER', pattern: '0.0' },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,numberFormat)',
      },
    });

    // Magenta highlight on overall Average % cell
    reqs.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: footerStart + 1,
          endRowIndex: footerStart + 2,
          startColumnIndex: totalColCount - 1,
          endColumnIndex: totalColCount,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: rgb('#86198f'),
            textFormat: { foregroundColor: rgb('#fdf4ff'), bold: true, fontSize: 11 },
            numberFormat: { type: 'NUMBER', pattern: '0.0' },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat,numberFormat)',
      },
    });

    // Freeze headers & subject col
    reqs.push({
      updateSheetProperties: {
        properties: { sheetId, gridProperties: { frozenRowCount: 2, frozenColumnCount: 1 } },
        fields: 'gridProperties.frozenRowCount,gridProperties.frozenColumnCount',
      },
    });

    return reqs;
  };

  return { title: tabTitle, values, formatRequests };
}

function buildScheduleTableFormatRequests(
  sheetId: number,
  table: ScheduleTable
): Record<string, unknown>[] {
  const reqs: Record<string, unknown>[] = [];
  const colCount = Math.max(1, table.columns.length);
  const rowCount = table.rows.length;

  // Header styling
  reqs.push({
    repeatCell: {
      range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: colCount },
      cell: {
        userEnteredFormat: {
          backgroundColor: rgb('#1e3a8a'),
          textFormat: { foregroundColor: rgb('#ffffff'), bold: true, fontSize: 10 },
          horizontalAlignment: 'CENTER',
          verticalAlignment: 'MIDDLE',
        },
      },
      fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)',
    },
  });

  // Column data validation & number format
  table.columns.forEach((col: ScheduleColumn, cIdx: number) => {
    const eff = normalizeColumnType(col.type);
    const dataRange = {
      sheetId,
      startRowIndex: 1,
      endRowIndex: Math.max(50, rowCount + 25),
      startColumnIndex: cIdx,
      endColumnIndex: cIdx + 1,
    };
    if (eff === 'singleSelect') {
      const opts = getEffectiveColumnOptions(col);
      reqs.push({
        setDataValidation: {
          range: dataRange,
          rule: {
            condition: {
              type: 'ONE_OF_LIST',
              values: opts.map((o) => ({ userEnteredValue: o })),
            },
            showCustomUi: true,
            strict: false,
          },
        },
      });
    } else if (eff === 'integer') {
      reqs.push({
        repeatCell: {
          range: dataRange,
          cell: { userEnteredFormat: { numberFormat: { type: 'NUMBER', pattern: '0' } } },
          fields: 'userEnteredFormat.numberFormat',
        },
      });
    } else if (eff === 'float') {
      reqs.push({
        repeatCell: {
          range: dataRange,
          cell: { userEnteredFormat: { numberFormat: { type: 'NUMBER', pattern: '0.00' } } },
          fields: 'userEnteredFormat.numberFormat',
        },
      });
    }
  });

  // Freeze header row
  reqs.push({
    updateSheetProperties: {
      properties: { sheetId, gridProperties: { frozenRowCount: 1 } },
      fields: 'gridProperties.frozenRowCount',
    },
  });

  return reqs;
}

export async function pushWorkbookToGoogleSheets(
  payload: MySchedulesPayload
): Promise<WorkbookSyncMeta> {
  const { spreadsheetId, spreadsheetUrl } = await findOrCreateWorkbook(payload.workbook?.spreadsheetId);

  const usedTitles = new Set<string>();
  const summaryTitle = sanitizeSheetTitle('Summary', 'Summary', usedTitles);
  const tableTabs = payload.tables.map((t, idx) => ({
    table: t,
    title: sanitizeSheetTitle(t.title, `Table ${idx + 1}`, usedTitles),
  }));
  const marksTabs = payload.marksSheets.map((ms, idx) =>
    buildMarksSheetTab(ms, sanitizeSheetTitle(`Marks - ${ms.title}`, `Marks ${idx + 1}`, usedTitles))
  );
  const metaJsonTitle = sanitizeSheetTitle('_ASAN_META', '_ASAN_META', usedTitles);

  const desiredTitles = [
    summaryTitle,
    ...tableTabs.map((t) => t.title),
    ...marksTabs.map((m) => m.title),
    metaJsonTitle,
  ];

  // Fetch existing sheets in workbook
  const metaRes = await gsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets(properties(sheetId,title))`
  );
  const metaData = (await metaRes.json()) as {
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };
  const existingSheets = metaData.sheets || [];
  const existingByTitle = new Map<string, number>();
  for (const s of existingSheets) {
    if (s.properties?.title !== undefined && s.properties?.sheetId !== undefined) {
      existingByTitle.set(s.properties.title, s.properties.sheetId);
    }
  }

  // Add any missing sheets
  const addReqs: Record<string, unknown>[] = [];
  for (const title of desiredTitles) {
    if (!existingByTitle.has(title)) {
      addReqs.push({
        addSheet: {
          properties: {
            title,
            hidden: title === metaJsonTitle,
          },
        },
      });
    }
  }
  if (addReqs.length > 0) {
    const addRes = await gsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests: addReqs }),
      }
    );
    if (!addRes.ok) {
      const err = await addRes.json().catch(() => ({}));
      throw new Error(err?.error?.message || 'Failed to add workbook tabs.');
    }
  }

  // Re-fetch sheetIds
  const refreshedRes = await gsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets(properties(sheetId,title))`
  );
  const refreshed = (await refreshedRes.json()) as {
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };
  const sheetIdMap = new Map<string, number>();
  for (const s of refreshed.sheets || []) {
    if (s.properties?.title && s.properties?.sheetId !== undefined) {
      sheetIdMap.set(s.properties.title, s.properties.sheetId);
    }
  }

  // Remove old default Sheet1 if not in desired list
  const deleteReqs: Record<string, unknown>[] = [];
  for (const [title, id] of sheetIdMap.entries()) {
    if (title === 'Sheet1' && !desiredTitles.includes('Sheet1') && sheetIdMap.size > 1) {
      deleteReqs.push({ deleteSheet: { sheetId: id } });
    }
  }

  // Build Summary tab rows
  const summaryValues: (string | number)[][] = [
    ['ASAN-Study_tool · My Schedules & Marks Workbook', '', '', ''],
    ['Synced At', new Date().toLocaleString(), 'Total Tabs', desiredTitles.length - 1],
    ['', '', '', ''],
    ['SCHEDULE DATABASES', 'Category', 'Columns', 'Rows'],
    ...tableTabs.map((t) => [t.table.title, t.table.category, t.table.columns.length, t.table.rows.length]),
    ['', '', '', ''],
    ['MARKS & PERCENTAGE SHEETS', 'Mode', 'Core Subjects', 'Overall %'],
    ...payload.marksSheets.map((ms) => {
      const a = computeMarksSheetAnalytics(ms);
      return [ms.title, `${ms.displayMode} / ${ms.calcMethod}`, a.coreRows.length, Number(a.effectiveHeadlinePct.toFixed(2))];
    }),
  ];

  // Clear all desired sheets first
  await gsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchClear`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ranges: desiredTitles.map((t) => `'${t.replace(/'/g, "''")}'!A1:Z500`),
      }),
    }
  );

  // Prepare batch values update
  const chunkedMeta = JSON.stringify({
    tables: payload.tables,
    marksSheets: payload.marksSheets,
    activeMarksSheetId: payload.activeMarksSheetId,
  });
  const metaChunks: (string | number)[][] = [['JSON_SNAPSHOT_DO_NOT_EDIT']];
  for (let i = 0; i < chunkedMeta.length; i += 40000) {
    metaChunks.push([chunkedMeta.slice(i, i + 40000)]);
  }

  const dataBatch: Array<{ range: string; values: (string | number)[][] }> = [
    { range: `'${summaryTitle.replace(/'/g, "''")}'!A1`, values: summaryValues },
    ...tableTabs.map(({ table, title }) => ({
      range: `'${title.replace(/'/g, "''")}'!A1`,
      values: [
        table.columns.map((c) => c.label),
        ...table.rows.map((r) => table.columns.map((c) => r.cells[c.key] ?? '')),
      ],
    })),
    ...marksTabs.map((m) => ({
      range: `'${m.title.replace(/'/g, "''")}'!A1`,
      values: m.values,
    })),
    { range: `'${metaJsonTitle.replace(/'/g, "''")}'!A1`, values: metaChunks },
  ];

  const writeRes = await gsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: dataBatch,
      }),
    }
  );
  if (!writeRes.ok) {
    const err = await writeRes.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Failed to write workbook data to Google Sheets.');
  }

  // Apply formatting & validation rules
  const formatReqs: Record<string, unknown>[] = [...deleteReqs];
  const summaryId = sheetIdMap.get(summaryTitle);
  if (summaryId !== undefined) {
    formatReqs.push({
      repeatCell: {
        range: { sheetId: summaryId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 4 },
        cell: {
          userEnteredFormat: {
            backgroundColor: rgb('#1e293b'),
            textFormat: { foregroundColor: rgb('#ffffff'), bold: true, fontSize: 12 },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    });
  }
  for (const { table, title } of tableTabs) {
    const sid = sheetIdMap.get(title);
    if (sid !== undefined) formatReqs.push(...buildScheduleTableFormatRequests(sid, table));
  }
  for (const m of marksTabs) {
    const sid = sheetIdMap.get(m.title);
    if (sid !== undefined) formatReqs.push(...m.formatRequests(sid));
  }
  if (formatReqs.length > 0) {
    await gsFetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests: formatReqs }),
    }).catch(() => {});
  }

  return {
    spreadsheetId,
    spreadsheetUrl,
    spreadsheetName: WORKBOOK_NAME,
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function pullWorkbookFromGoogleSheets(
  spreadsheetId: string,
  fallbackPayload: MySchedulesPayload
): Promise<Partial<MySchedulesPayload>> {
  // First try reading table tabs directly so direct edits in Google Sheets are reflected
  const metaRes = await gsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets(properties(title))`
  );
  if (!metaRes.ok) {
    const err = await metaRes.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Unable to read Google Sheets workbook.');
  }
  const meta = (await metaRes.json()) as { sheets?: Array<{ properties?: { title?: string } }> };
  const tabTitles = (meta.sheets || []).map((s) => s.properties?.title || '').filter(Boolean);

  // Pull hidden _ASAN_META snapshot for full marks schemas if present
  let baseTables = fallbackPayload.tables;
  let baseMarks = fallbackPayload.marksSheets;
  if (tabTitles.includes('_ASAN_META')) {
    const snapRes = await gsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent('_ASAN_META!A2:A20')}`
    );
    if (snapRes.ok) {
      const snap = (await snapRes.json()) as { values?: string[][] };
      const rawJson = (snap.values || []).map((r) => r[0] || '').join('');
      if (rawJson) {
        try {
          const parsed = JSON.parse(rawJson) as Partial<MySchedulesPayload>;
          if (Array.isArray(parsed.tables) && parsed.tables.length > 0) baseTables = parsed.tables;
          if (Array.isArray(parsed.marksSheets) && parsed.marksSheets.length > 0) baseMarks = parsed.marksSheets;
        } catch {
          // ignore corrupt metadata
        }
      }
    }
  }

  // Merge live edits from Schedule Table tabs
  const updatedTables: ScheduleTable[] = [];
  for (const tbl of baseTables) {
    const cleanMatch = tabTitles.find(
      (t) => t.toLowerCase() === tbl.title.replace(/[:\\/?*[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90).toLowerCase()
    );
    if (!cleanMatch) {
      updatedTables.push(tbl);
      continue;
    }
    const valRes = await gsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`'${cleanMatch.replace(/'/g, "''")}'!A1:Z300`)}`
    );
    if (!valRes.ok) {
      updatedTables.push(tbl);
      continue;
    }
    const valData = (await valRes.json()) as { values?: string[][] };
    const rows = valData.values || [];
    if (rows.length === 0) {
      updatedTables.push(tbl);
      continue;
    }
    const headers = rows[0].map((h) => String(h || '').trim());
    const nextCols: ScheduleColumn[] = headers.map((h, i) => {
      const existing = tbl.columns.find((c) => c.label.toLowerCase() === h.toLowerCase()) || tbl.columns[i];
      if (existing) return { ...existing, label: h || existing.label };
      return {
        key: h.toLowerCase().replace(/[^a-z0-9]+/g, '_') || `col_${i + 1}`,
        label: h || `Column ${i + 1}`,
        type: 'text',
      };
    });
    const nextRows = rows
      .slice(1)
      .filter((r) => r.some((cell) => String(cell ?? '').trim() !== ''))
      .map((r, rIdx) => {
        const cells: Record<string, string> = {};
        nextCols.forEach((c, cIdx) => {
          cells[c.key] = String(r[cIdx] ?? '').trim();
        });
        return {
          id: tbl.rows[rIdx]?.id || `row_${Date.now().toString(36)}_${rIdx}`,
          cells,
        };
      });
    updatedTables.push({ ...tbl, columns: nextCols, rows: nextRows });
  }

  return {
    tables: updatedTables,
    marksSheets: baseMarks,
    workbook: fallbackPayload.workbook
      ? { ...fallbackPayload.workbook, lastPulledAt: new Date().toISOString() }
      : null,
  };
}

export async function exportGoogleSheetBlob(
  spreadsheetId: string,
  mimeType: 'application/pdf' | 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
): Promise<Blob> {
  const res = await gsFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(spreadsheetId)}/export?mimeType=${encodeURIComponent(mimeType)}`
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Failed to export Google Sheet.');
  }
  return res.blob();
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Offline / styled multi-page PDF generator for the entire workbook
export function generateWorkbookPdfBlob(payload: MySchedulesPayload): Blob {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 36;

  // Cover Header
  doc.setFillColor(30, 58, 138);
  doc.rect(0, 0, pageW, 68, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('My Schedules · Academic Event & Marks Workbook', margin, 36);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Exported ${new Date().toLocaleString()} · ${payload.tables.length} Schedule Tables · ${payload.marksSheets.length} Marks Sheets`, margin, 54);

  let y = 92;

  // Schedule Tables
  payload.tables.forEach((tbl) => {
    if (y > pageH - 120) {
      doc.addPage();
      y = margin;
    }
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text(tbl.title, margin, y);
    y += 14;

    const cols = tbl.columns;
    const usableW = pageW - margin * 2;
    const colW = usableW / Math.max(1, cols.length);

    // Header row
    doc.setFillColor(59, 32, 143);
    doc.rect(margin, y, usableW, 20, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    cols.forEach((c, i) => {
      doc.text(c.label.slice(0, 22), margin + i * colW + 4, y + 13);
    });
    y += 20;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    tbl.rows.forEach((row, rIdx) => {
      if (y > pageH - 40) {
        doc.addPage();
        y = margin;
      }
      if (rIdx % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, usableW, 18, 'F');
      }
      doc.setTextColor(30, 41, 59);
      cols.forEach((c, i) => {
        const txt = String(row.cells[c.key] || '').slice(0, 28);
        doc.text(txt, margin + i * colW + 4, y + 12);
      });
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 18, margin + usableW, y + 18);
      y += 18;
    });
    y += 22;
  });

  // Marks Sheets (each starts cleanly on a new page)
  payload.marksSheets.forEach((sheet) => {
    doc.addPage();
    const analytics = computeMarksSheetAnalytics(sheet);
    const usableW = pageW - margin * 2;
    let sy = margin;

    doc.setFillColor(59, 32, 143);
    doc.rect(margin, sy, usableW, 42, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(`${sheet.title}  —  ${sheet.calcMethod.toUpperCase()} · ${sheet.displayMode.toUpperCase()}`, margin + 12, sy + 20);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `Headline: ${analytics.effectiveHeadlinePct.toFixed(2)}%   |   Raw: ${analytics.overallRawPct.toFixed(2)}%   |   Best of ${analytics.effectiveBestN}: ${analytics.bestOfNPct.toFixed(2)}%   |   Weighted: ${analytics.overallWeightedPct.toFixed(2)}%`,
      margin + 12,
      sy + 35
    );
    sy += 56;

    const headers = ['Subject', ...sheet.columns.map((c) => `${c.name} (/${c.defaultMax})`), 'Total', '%'];
    const colW = usableW / headers.length;
    doc.setFillColor(67, 36, 148);
    doc.rect(margin, sy, usableW, 22, 'F');
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    headers.forEach((h, i) => doc.text(h.slice(0, 20), margin + i * colW + 4, sy + 14));
    sy += 22;

    doc.setFontSize(8.5);
    analytics.rowStats.forEach((rs, idx) => {
      if (sy > pageH - 60) {
        doc.addPage();
        sy = margin;
      }
      doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
      doc.rect(margin, sy, usableW, 19, 'F');
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.text(rs.row.subject.slice(0, 24), margin + 4, sy + 13);
      doc.setFont('helvetica', 'normal');
      sheet.columns.forEach((c, ci) => {
        const cell = rs.row.cells[c.id];
        const label =
          !cell || cell.kind === 'na'
            ? '-'
            : cell.kind === 'absent'
            ? 'AB'
            : `${cell.obtained ?? '-'} / ${cell.max ?? c.defaultMax}`;
        doc.text(label, margin + (ci + 1) * colW + 4, sy + 13);
      });
      doc.text(
        rs.row.excludeFromCore ? 'Standalone' : `${rs.totalObtained} / ${rs.totalMax}`,
        margin + (sheet.columns.length + 1) * colW + 4,
        sy + 13
      );
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(109, 15, 51);
      doc.text(rs.effectivePct !== null ? `${rs.effectivePct.toFixed(1)}%` : '-', margin + (sheet.columns.length + 2) * colW + 4, sy + 13);
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, sy + 19, margin + usableW, sy + 19);
      sy += 19;
    });

    // Teal footer Total & Average rows
    const footers = [
      {
        label: 'Total',
        vals: analytics.colStats.map((cs) => `${cs.totalObt}/${cs.totalMax}`),
        total: `${analytics.grandTotalObt}/${analytics.grandTotalMax}`,
        pct: `${analytics.overallRawPct.toFixed(1)}%`,
      },
      {
        label: 'Average',
        vals: analytics.colStats.map((cs) => `${cs.avgObt.toFixed(2)}/${cs.avgMax.toFixed(1)}`),
        total: `${analytics.avgRowTotalObt.toFixed(1)}/${analytics.avgRowTotalMax.toFixed(1)}`,
        pct: `${analytics.overallAvgPct.toFixed(1)}%`,
      },
      {
        label: 'Percentage',
        vals: analytics.colStats.map((cs) => (cs.colPct !== null ? `${cs.colPct.toFixed(2)}%` : '-')),
        total: '-',
        pct: '-',
      },
    ];
    footers.forEach((f) => {
      doc.setFillColor(15, 76, 92);
      doc.rect(margin, sy, usableW, 19, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.text(f.label, margin + 4, sy + 13);
      f.vals.forEach((v, i) => doc.text(v, margin + (i + 1) * colW + 4, sy + 13));
      doc.text(f.total, margin + (sheet.columns.length + 1) * colW + 4, sy + 13);
      doc.text(f.pct, margin + (sheet.columns.length + 2) * colW + 4, sy + 13);
      sy += 19;
    });
  });

  return doc.output('blob');
}

export async function downloadWorkbookZip(payload: MySchedulesPayload): Promise<void> {
  const zip = new JSZip();
  const esc = (s: unknown) => `"${String(s ?? '').replace(/"/g, '""')}"`;

  for (const tbl of payload.tables) {
    const header = tbl.columns.map((c) => esc(c.label)).join(',');
    const lines = tbl.rows.map((r) => tbl.columns.map((c) => esc(r.cells[c.key] ?? '')).join(','));
    const safeName = tbl.title.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    zip.file(`tables/${safeName}.csv`, [header, ...lines].join('\n'));
  }

  for (const ms of payload.marksSheets) {
    const a = computeMarksSheetAnalytics(ms);
    const header = ['Subject', ...ms.columns.flatMap((c) => [`${c.name} (Obt)`, `${c.name} (Max)`]), 'Total Obt', 'Total Max', 'Percentage %'].map(esc).join(',');
    const lines = a.rowStats.map((rs) =>
      [
        rs.row.subject,
        ...ms.columns.flatMap((c) => {
          const cell = rs.row.cells[c.id];
          return [cell?.kind === 'absent' ? 'AB' : cell?.obtained ?? '', cell?.max ?? c.defaultMax];
        }),
        rs.totalObtained,
        rs.totalMax,
        rs.effectivePct !== null ? rs.effectivePct.toFixed(2) : '',
      ]
        .map(esc)
        .join(',')
    );
    const safeName = ms.title.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    zip.file(`marks/${safeName}.csv`, [header, ...lines].join('\n'));
  }

  zip.file('workbook_backup.json', JSON.stringify(payload, null, 2));
  const blob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(blob, 'asan_my_schedules_workbook.zip');
}

export async function sharePdfBlob(
  blob: Blob,
  filename: string,
  title: string,
  shareUrl?: string
): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], filename, { type: 'application/pdf' });
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
    share?: (data: ShareData) => Promise<void>;
  };
  if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
    try {
      await nav.share({
        title,
        text: shareUrl ? `${title}\n${shareUrl}` : title,
        files: [file],
      });
      return 'shared';
    } catch {
      // user cancelled or browser rejected file share — fall back to download
    }
  }
  triggerBlobDownload(blob, filename);
  return 'downloaded';
}
