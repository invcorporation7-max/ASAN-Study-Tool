import type {
  UieActionMode,
  UieArrangement,
  UieComponentItem,
  UieLanguage,
} from './asanUieRuntime';

export interface SavedUieApp {
  id: string;
  name: string;
  language: UieLanguage;
  arrangement: UieArrangement;
  gridCols: number;
  actionMode: UieActionMode;
  components: UieComponentItem[];
  customCss: string;
  domScript: string;
  userCodeByLang: Partial<Record<UieLanguage, string>>;
  timerIntervalMs: number;
  updatedAt: number;
}

const STORAGE_KEY = 'asan_uie_saved_apps_v1';

const VALID_LANGUAGES = new Set<UieLanguage>([
  'java',
  'python',
  'qbasic',
  'logic',
  'c',
  'cpp',
  'js',
]);
const VALID_ARRANGEMENTS = new Set<UieArrangement>(['vertical', 'horizontal', 'grid']);

export function makeSavedAppId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `uie-${crypto.randomUUID()}`;
  }
  return `uie-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function loadSavedUieApps(): SavedUieApp[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is SavedUieApp => Boolean(item && typeof item === 'object' && item.id && item.name && Array.isArray(item.components)))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function saveUieAppToStorage(app: SavedUieApp): SavedUieApp[] {
  const existing = loadSavedUieApps();
  const stamped: SavedUieApp = { ...app, updatedAt: Date.now() };
  const idx = existing.findIndex((x) => x.id === stamped.id);
  const next =
    idx >= 0
      ? existing.map((x, i) => (i === idx ? stamped : x))
      : [stamped, ...existing];
  next.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // storage quota or unavailable
  }
  return next;
}

export function deleteUieAppFromStorage(id: string): SavedUieApp[] {
  const next = loadSavedUieApps().filter((x) => x.id !== id);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

function escapeXmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapCdata(content: string): string {
  // Safely handle any literal `]]>` inside code/CSS/JSON
  return `<![CDATA[${content.replace(/\]\]>/g, ']]]]><![CDATA[>')}]]>`;
}

export function serializeUieAppToXml(app: SavedUieApp): string {
  const codeEntries = Object.entries(app.userCodeByLang || {}).filter(
    ([, code]) => typeof code === 'string' && code.length > 0
  );
  const codeXml = codeEntries
    .map(
      ([lang, code]) =>
        `    <code lang="${escapeXmlText(lang)}">${wrapCdata(code || '')}</code>`
    )
    .join('\n');

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<asanApp version="1.18" format="asan-uie-xml">`,
    `  <meta>`,
    `    <id>${escapeXmlText(app.id)}</id>`,
    `    <name>${escapeXmlText(app.name)}</name>`,
    `    <language>${escapeXmlText(app.language)}</language>`,
    `    <arrangement>${escapeXmlText(app.arrangement)}</arrangement>`,
    `    <gridCols>${Math.max(1, Math.min(6, Number(app.gridCols) || 2))}</gridCols>`,
    `    <actionMode>${escapeXmlText(app.actionMode)}</actionMode>`,
    `    <timerIntervalMs>${Math.max(500, Number(app.timerIntervalMs) || 2000)}</timerIntervalMs>`,
    `    <updatedAt>${app.updatedAt || Date.now()}</updatedAt>`,
    `  </meta>`,
    `  <layoutJson>${wrapCdata(JSON.stringify(app.components, null, 2))}</layoutJson>`,
    `  <customCss>${wrapCdata(app.customCss || '')}</customCss>`,
    `  <domScript>${wrapCdata(app.domScript || '')}</domScript>`,
    `  <codeFiles>`,
    codeXml,
    `  </codeFiles>`,
    `</asanApp>`,
  ]
    .filter((line) => line !== '')
    .join('\n');
}

export function parseUieAppFromXml(xmlText: string): SavedUieApp {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const parseErr = doc.querySelector('parsererror');
  if (parseErr) {
    throw new Error('Invalid XML file: could not parse syntax.');
  }

  const root = doc.querySelector('asanApp');
  if (!root) {
    throw new Error('Not a valid ASAN UIE XML file (missing <asanApp> root tag).');
  }

  const getText = (selector: string): string =>
    doc.querySelector(selector)?.textContent ?? '';

  const name = getText('meta > name').trim() || 'Imported ASAN App';
  const rawLang = getText('meta > language').trim() as UieLanguage;
  const language: UieLanguage = VALID_LANGUAGES.has(rawLang) ? rawLang : 'java';

  const rawArr = getText('meta > arrangement').trim() as UieArrangement;
  const arrangement: UieArrangement = VALID_ARRANGEMENTS.has(rawArr) ? rawArr : 'vertical';

  const gridCols = Math.max(1, Math.min(6, parseInt(getText('meta > gridCols'), 10) || 2));
  const actionMode = (getText('meta > actionMode').trim() || 'arrayStats') as UieActionMode;
  const timerIntervalMs = Math.max(
    500,
    Math.min(30000, parseInt(getText('meta > timerIntervalMs'), 10) || 2000)
  );
  const updatedAt = parseInt(getText('meta > updatedAt'), 10) || Date.now();

  const layoutRaw = getText('layoutJson').trim();
  if (!layoutRaw) {
    throw new Error('XML file is missing <layoutJson> component data.');
  }
  let components: UieComponentItem[];
  try {
    const parsed = JSON.parse(layoutRaw);
    if (!Array.isArray(parsed)) throw new Error('Layout is not an array.');
    components = parsed as UieComponentItem[];
  } catch {
    throw new Error('XML <layoutJson> could not be decoded.');
  }

  const customCss = getText('customCss');
  const domScript = getText('domScript');

  const userCodeByLang: Partial<Record<UieLanguage, string>> = {};
  const codeNodes = doc.querySelectorAll('codeFiles > code');
  codeNodes.forEach((node) => {
    const langAttr = node.getAttribute('lang')?.trim() as UieLanguage;
    if (langAttr && VALID_LANGUAGES.has(langAttr)) {
      userCodeByLang[langAttr] = node.textContent ?? '';
    }
  });

  return {
    id: makeSavedAppId(),
    name,
    language,
    arrangement,
    gridCols,
    actionMode,
    components,
    customCss,
    domScript,
    userCodeByLang,
    timerIntervalMs,
    updatedAt,
  };
}

export function downloadUieAppXml(app: SavedUieApp): void {
  const xml = serializeUieAppToXml(app);
  const slug =
    app.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'asan-app';
  const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${slug}.asan.xml`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
