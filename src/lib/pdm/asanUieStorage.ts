import {
  INITIAL_LINKS,
  type UieActionMode,
  type UieArrangement,
  type UieComponentItem,
  type UieLanguage,
  type UiePage,
  type UieVarLink,
} from './asanUieRuntime';

export interface SavedUieApp {
  id: string;
  name: string;
  packageName: string;
  version: string;
  description: string;
  language: UieLanguage;
  arrangement: UieArrangement;
  gridCols: number;
  actionMode: UieActionMode;
  components: UieComponentItem[];
  pages: UiePage[];
  activePageId: string;
  links: UieVarLink[];
  customCss: string;
  domScript: string;
  userCodeByLang: Partial<Record<UieLanguage, string>>;
  timerIntervalMs: number;
  timerEnabled?: boolean;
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

export function slugifyRoute(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `/${slug || 'page'}`;
}

export function makePackageSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 24);
  return `com.asan.${slug || 'myapp'}`;
}

export function findPackageVersionConflict(
  apps: SavedUieApp[],
  packageName: string,
  version: string,
  excludeId?: string
): SavedUieApp | null {
  const pkg = packageName.trim().toLowerCase();
  const ver = version.trim().toLowerCase();
  if (!pkg || !ver) return null;
  return (
    apps.find(
      (app) =>
        (!excludeId || app.id !== excludeId) &&
        app.packageName.trim().toLowerCase() === pkg &&
        app.version.trim().toLowerCase() === ver
    ) || null
  );
}

export function suggestNextVersion(version: string): string {
  const clean = version.trim() || '1.0.0';
  const match = clean.match(/^(.*?)(\d+)$/);
  if (match) {
    return `${match[1]}${Number(match[2]) + 1}`;
  }
  return `${clean}.1`;
}

export function cloneUieAppRecord(
  source: SavedUieApp,
  existingApps: SavedUieApp[],
  overrides?: Partial<Pick<SavedUieApp, 'name' | 'packageName' | 'version' | 'description' | 'language' | 'arrangement' | 'gridCols' | 'actionMode' | 'timerIntervalMs' | 'timerEnabled'>>
): SavedUieApp {
  const deepPages: UiePage[] = JSON.parse(JSON.stringify(source.pages || []));
  const deepLinks: UieVarLink[] = JSON.parse(JSON.stringify(source.links || []));
  const deepCode: Partial<Record<UieLanguage, string>> = JSON.parse(
    JSON.stringify(source.userCodeByLang || {})
  );
  const targetPkg = (overrides?.packageName ?? source.packageName).trim() || makePackageSlug(source.name);
  let targetVer = (overrides?.version ?? source.version).trim() || '1.0.0';
  // Only auto-bump when caller did not explicitly pick a non-conflicting version
  if (!overrides?.version) {
    let guard = 0;
    while (findPackageVersionConflict(existingApps, targetPkg, targetVer) && guard < 100) {
      targetVer = suggestNextVersion(targetVer);
      guard += 1;
    }
  }
  const activePageId =
    source.activePageId && deepPages.some((p) => p.id === source.activePageId)
      ? source.activePageId
      : deepPages[0]?.id || 'page-home';
  const activeComps = deepPages.find((p) => p.id === activePageId)?.components || [];

  return {
    ...source,
    id: makeSavedAppId(),
    name: (overrides?.name ?? `${source.name} (Copy)`).trim() || `${source.name} (Copy)`,
    packageName: targetPkg,
    version: targetVer,
    description: overrides?.description ?? source.description,
    language: overrides?.language ?? source.language,
    arrangement: overrides?.arrangement ?? source.arrangement,
    gridCols: overrides?.gridCols ?? source.gridCols,
    actionMode: overrides?.actionMode ?? source.actionMode,
    timerIntervalMs: overrides?.timerIntervalMs ?? source.timerIntervalMs,
    timerEnabled: overrides?.timerEnabled ?? source.timerEnabled,
    pages: deepPages,
    components: activeComps,
    activePageId,
    links: deepLinks,
    userCodeByLang: deepCode,
    updatedAt: Date.now(),
  };
}

function normalizeAppRecord(raw: Partial<SavedUieApp>): SavedUieApp | null {
  if (!raw || typeof raw !== 'object' || !raw.id || !raw.name) return null;
  const fallbackComponents = Array.isArray(raw.components) ? raw.components : [];
  const pages: UiePage[] =
    Array.isArray(raw.pages) && raw.pages.length > 0
      ? raw.pages
      : [
          {
            id: 'page-home',
            name: 'Home',
            route: '/home',
            components: fallbackComponents,
          },
        ];
  const activePageId =
    raw.activePageId && pages.some((p) => p.id === raw.activePageId)
      ? raw.activePageId
      : pages[0].id;
  const activeComps = pages.find((p) => p.id === activePageId)?.components || fallbackComponents;

  return {
    id: String(raw.id),
    name: String(raw.name),
    packageName: String(raw.packageName || makePackageSlug(String(raw.name))),
    version: String(raw.version || '1.0.0'),
    description: String(raw.description || ''),
    language: raw.language && VALID_LANGUAGES.has(raw.language) ? raw.language : 'java',
    arrangement:
      raw.arrangement && VALID_ARRANGEMENTS.has(raw.arrangement) ? raw.arrangement : 'vertical',
    gridCols: Math.max(1, Math.min(6, Number(raw.gridCols) || 2)),
    actionMode: (raw.actionMode || 'arrayStats') as UieActionMode,
    components: activeComps,
    pages,
    activePageId,
    links: Array.isArray(raw.links) ? raw.links : [],
    customCss: typeof raw.customCss === 'string' ? raw.customCss : '',
    domScript: typeof raw.domScript === 'string' ? raw.domScript : '',
    userCodeByLang: raw.userCodeByLang && typeof raw.userCodeByLang === 'object' ? raw.userCodeByLang : {},
    timerIntervalMs: Math.max(500, Math.min(30000, Number(raw.timerIntervalMs) || 2000)),
    timerEnabled: Boolean(raw.timerEnabled),
    updatedAt: Number(raw.updatedAt) || Date.now(),
  };
}

export function loadSavedUieApps(): SavedUieApp[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizeAppRecord(item as Partial<SavedUieApp>))
      .filter((x): x is SavedUieApp => x !== null)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function saveUieAppToStorage(app: SavedUieApp): SavedUieApp[] {
  const existing = loadSavedUieApps();
  const activeComps =
    app.pages.find((p) => p.id === app.activePageId)?.components ?? app.components;
  const stamped: SavedUieApp = {
    ...app,
    components: activeComps,
    updatedAt: Date.now(),
  };
  const idx = existing.findIndex((x) => x.id === stamped.id);
  const next =
    idx >= 0 ? existing.map((x, i) => (i === idx ? stamped : x)) : [stamped, ...existing];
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

  const activeComps =
    app.pages.find((p) => p.id === app.activePageId)?.components ?? app.components;

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<asanApp version="1.18" format="asan-uie-xml">`,
    `  <meta>`,
    `    <id>${escapeXmlText(app.id)}</id>`,
    `    <name>${escapeXmlText(app.name)}</name>`,
    `    <packageName>${escapeXmlText(app.packageName || makePackageSlug(app.name))}</packageName>`,
    `    <version>${escapeXmlText(app.version || '1.0.0')}</version>`,
    `    <description>${escapeXmlText(app.description || '')}</description>`,
    `    <language>${escapeXmlText(app.language)}</language>`,
    `    <arrangement>${escapeXmlText(app.arrangement)}</arrangement>`,
    `    <gridCols>${Math.max(1, Math.min(6, Number(app.gridCols) || 2))}</gridCols>`,
    `    <actionMode>${escapeXmlText(app.actionMode)}</actionMode>`,
    `    <activePageId>${escapeXmlText(app.activePageId || '')}</activePageId>`,
    `    <timerIntervalMs>${Math.max(500, Number(app.timerIntervalMs) || 2000)}</timerIntervalMs>`,
    `    <timerEnabled>${app.timerEnabled ? 'true' : 'false'}</timerEnabled>`,
    `    <updatedAt>${app.updatedAt || Date.now()}</updatedAt>`,
    `  </meta>`,
    `  <layoutJson>${wrapCdata(JSON.stringify(activeComps, null, 2))}</layoutJson>`,
    `  <pagesJson>${wrapCdata(JSON.stringify(app.pages || [], null, 2))}</pagesJson>`,
    `  <linksJson>${wrapCdata(JSON.stringify(app.links || [], null, 2))}</linksJson>`,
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
  const packageName = getText('meta > packageName').trim() || makePackageSlug(name);
  const version = getText('meta > version').trim() || '1.0.0';
  const description = getText('meta > description').trim();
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
  const timerEnabled = getText('meta > timerEnabled').trim() === 'true';
  const updatedAt = parseInt(getText('meta > updatedAt'), 10) || Date.now();

  let pages: UiePage[] = [];
  const pagesRaw = getText('pagesJson').trim();
  if (pagesRaw) {
    try {
      const parsedPages = JSON.parse(pagesRaw);
      if (Array.isArray(parsedPages) && parsedPages.length > 0) {
        pages = parsedPages as UiePage[];
      }
    } catch {
      // fall through to layoutJson
    }
  }

  let components: UieComponentItem[] = [];
  const layoutRaw = getText('layoutJson').trim();
  if (layoutRaw) {
    try {
      const parsed = JSON.parse(layoutRaw);
      if (Array.isArray(parsed)) components = parsed as UieComponentItem[];
    } catch {
      if (pages.length === 0) throw new Error('XML <layoutJson> could not be decoded.');
    }
  }

  if (pages.length === 0) {
    if (components.length === 0 && !layoutRaw) {
      throw new Error('XML file is missing <layoutJson> / <pagesJson> component data.');
    }
    pages = [{ id: 'page-home', name: 'Home', route: '/home', components }];
  }

  const rawActivePageId = getText('meta > activePageId').trim();
  const activePageId =
    rawActivePageId && pages.some((p) => p.id === rawActivePageId)
      ? rawActivePageId
      : pages[0].id;
  components = pages.find((p) => p.id === activePageId)?.components || components;

  let links: UieVarLink[] = [];
  const linksRaw = getText('linksJson').trim();
  if (linksRaw) {
    try {
      const parsedLinks = JSON.parse(linksRaw);
      if (Array.isArray(parsedLinks)) links = parsedLinks as UieVarLink[];
    } catch {
      links = [];
    }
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
    packageName,
    version,
    description,
    language,
    arrangement,
    gridCols,
    actionMode,
    components,
    pages,
    activePageId,
    links,
    customCss,
    domScript,
    userCodeByLang,
    timerIntervalMs,
    timerEnabled,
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

export function createStarterTemplateApp(overrides?: Partial<SavedUieApp>): SavedUieApp {
  const name = overrides?.name?.trim() || 'New ASAN App';
  const pages = overrides?.pages || [
    {
      id: 'page-home',
      name: 'Home',
      route: '/home',
      components: [
        {
          id: `c-lbl-${Date.now().toString(36)}`,
          kind: 'Label',
          name: 'headingLbl',
          label: name,
          value: name,
          placeholder: '',
          dataType: 'String',
          fontSize: 'lg',
          visible: true,
          enabled: true,
        },
      ],
    },
  ];
  const activePageId = pages[0].id;
  return {
    id: makeSavedAppId(),
    name,
    packageName: overrides?.packageName?.trim() || makePackageSlug(name),
    version: overrides?.version?.trim() || '1.0.0',
    description: overrides?.description?.trim() || '',
    language: overrides?.language || 'java',
    arrangement: overrides?.arrangement || 'vertical',
    gridCols: overrides?.gridCols || 2,
    actionMode: overrides?.actionMode || 'arrayStats',
    components: pages[0].components,
    pages,
    activePageId,
    links: overrides?.links || [],
    customCss: overrides?.customCss || '',
    domScript: overrides?.domScript || '',
    userCodeByLang: overrides?.userCodeByLang || {},
    timerIntervalMs: overrides?.timerIntervalMs || 2000,
    timerEnabled: Boolean(overrides?.timerEnabled),
    updatedAt: Date.now(),
  };
}

export { INITIAL_LINKS };
