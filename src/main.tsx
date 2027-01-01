import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

declare const __APP_BUILD_ID__: string;

interface AppVersionPayload {
  buildId?: string;
  version?: string;
  builtAt?: string;
}

const CLIENT_BUILD_ID =
  typeof __APP_BUILD_ID__ !== 'undefined' ? String(__APP_BUILD_ID__) : '';
const RELOAD_GUARD_KEY = 'asan_update_reload_for';
const RELOAD_COOLDOWN_KEY = 'asan_last_update_reload_at';
const RELOAD_COOLDOWN_MS = 90_000;
const UPDATE_PARAM = '_asan_v';

function cleanTemporaryUpdateParam(): void {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has(UPDATE_PARAM)) {
      url.searchParams.delete(UPDATE_PARAM);
      const next = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState({}, document.title, next || '/');
    }
  } catch {
    // ignore URL errors
  }
}

async function fetchLatestBuildInfo(timeoutMs = 1500): Promise<AppVersionPayload | null> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return null;
  }
  const endpoints = ['/version.json', '/api/app-version'];
  for (const endpoint of endpoints) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${endpoint}?_cb=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          Pragma: 'no-cache',
        },
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      if (!res.ok) continue;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json') && !endpoint.endsWith('.json')) continue;
      const data = (await res.json()) as AppVersionPayload;
      if (data && typeof data.buildId === 'string' && data.buildId.trim()) {
        return data;
      }
    } catch {
      window.clearTimeout(timer);
    }
  }
  return null;
}

export async function purgeCachesAndReloadToLatest(targetBuildId?: string): Promise<void> {
  try {
    if (targetBuildId) {
      sessionStorage.setItem(RELOAD_GUARD_KEY, targetBuildId);
    }
    sessionStorage.setItem(RELOAD_COOLDOWN_KEY, String(Date.now()));
  } catch {
    // ignore sessionStorage errors
  }

  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs.map(async (reg) => {
          if (reg.waiting) {
            reg.waiting.postMessage({type: 'SKIP_WAITING'});
          }
          await reg.unregister().catch(() => false);
        })
      );
    }
  } catch {
    // ignore SW unregister errors
  }

  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
    }
  } catch {
    // ignore Cache Storage errors
  }

  const nextUrl = new URL(window.location.href);
  nextUrl.searchParams.set(UPDATE_PARAM, targetBuildId || String(Date.now()));
  window.location.replace(nextUrl.toString());
}

function renderUpdatingSplash(versionLabel?: string): void {
  const root = document.getElementById('root');
  if (!root) return;
  root.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className =
    'flex min-h-dvh w-full flex-col items-center justify-center bg-slate-50 px-6 text-center text-slate-800 dark:bg-slate-950 dark:text-slate-100';
  const title = document.createElement('div');
  title.className = 'text-base font-semibold tracking-tight';
  title.textContent = versionLabel
    ? `Loading latest ASAN-Study_tool (${versionLabel})...`
    : 'Loading latest ASAN-Study_tool update...';
  const sub = document.createElement('div');
  sub.className = 'mt-1.5 text-xs text-slate-500 dark:text-slate-400';
  sub.textContent = 'Refreshing cached assets so you always open the newest release.';
  wrap.appendChild(title);
  wrap.appendChild(sub);
  root.appendChild(wrap);
}

async function cleanupDevServiceWorkersSilently(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
    }
  } catch {
    // ignore cleanup errors
  }
}

async function ensureLatestVersionBeforeLoad(): Promise<boolean> {
  cleanTemporaryUpdateParam();

  const isProdBuild =
    Boolean(CLIENT_BUILD_ID) && CLIENT_BUILD_ID !== 'dev-session';

  // Never reload in dev mode; silently clear any leftover SW registrations from prior builds.
  if (!isProdBuild) {
    void cleanupDevServiceWorkersSilently();
    return false;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }

  // Hard anti-loop guard: never perform more than 1 automatic reload within 90 seconds.
  try {
    const lastReloadAt = Number(sessionStorage.getItem(RELOAD_COOLDOWN_KEY) || '0');
    if (Number.isFinite(lastReloadAt) && lastReloadAt > 0 && Date.now() - lastReloadAt < RELOAD_COOLDOWN_MS) {
      return false;
    }
  } catch {
    // ignore sessionStorage errors
  }

  const swWaitingPromise = (async (): Promise<ServiceWorker | null> => {
    if (!('serviceWorker' in navigator)) return null;
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) return null;
      await Promise.race([
        reg.update().catch(() => undefined),
        new Promise<void>((resolve) => window.setTimeout(resolve, 1000)),
      ]);
      return reg.waiting || null;
    } catch {
      return null;
    }
  })();

  const [latestInfo, waitingSw] = await Promise.all([
    fetchLatestBuildInfo(1200),
    swWaitingPromise,
  ]);

  const serverBuildId = latestInfo?.buildId?.trim() || '';
  const hasNewerServerBuild =
    Boolean(serverBuildId) && serverBuildId !== CLIENT_BUILD_ID;
  const candidateTargetId =
    serverBuildId || (waitingSw?.scriptURL ? `sw:${waitingSw.scriptURL}` : '');

  let alreadyReloadedForBuild = false;
  try {
    const storedGuard = sessionStorage.getItem(RELOAD_GUARD_KEY) || '';
    alreadyReloadedForBuild =
      Boolean(storedGuard) &&
      (storedGuard === serverBuildId || storedGuard === candidateTargetId);
  } catch {
    alreadyReloadedForBuild = false;
  }

  if ((hasNewerServerBuild || waitingSw) && !alreadyReloadedForBuild) {
    const targetId = candidateTargetId || `sw-${Date.now().toString(36)}`;
    renderUpdatingSplash(latestInfo?.version);
    if (waitingSw) {
      try {
        waitingSw.postMessage({type: 'SKIP_WAITING'});
      } catch {
        // ignore postMessage errors
      }
    }
    await purgeCachesAndReloadToLatest(targetId);
    return true;
  }

  try {
    if (serverBuildId && serverBuildId === CLIENT_BUILD_ID) {
      sessionStorage.removeItem(RELOAD_GUARD_KEY);
    }
  } catch {
    // ignore
  }

  return false;
}

function setupRuntimeUpdateWatcher(): void {
  const isProdBuild =
    Boolean(CLIENT_BUILD_ID) && CLIENT_BUILD_ID !== 'dev-session';

  if (!isProdBuild) {
    return;
  }

  const notifyUpdate = (buildId: string, version: string) => {
    window.dispatchEvent(
      new CustomEvent('asan:update-available', {
        detail: { buildId, version },
      })
    );
  };

  const checkRuntimeUpdate = async () => {
    const latest = await fetchLatestBuildInfo(2500);
    if (latest?.buildId && latest.buildId !== CLIENT_BUILD_ID) {
      notifyUpdate(latest.buildId, latest.version || 'latest');
    }
  };

  registerSW({
    immediate: true,
    onNeedRefresh() {
      notifyUpdate(`sw-${Date.now().toString(36)}`, 'latest');
    },
    onNeedReload() {
      notifyUpdate(`sw-${Date.now().toString(36)}`, 'latest');
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      window.setInterval(() => {
        registration.update().catch(() => undefined);
      }, 5 * 60 * 1000);
    },
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkRuntimeUpdate();
    }
  });

  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void checkRuntimeUpdate();
    }
  }, 5 * 60 * 1000);
}

void (async () => {
  const redirectingToLatest = await ensureLatestVersionBeforeLoad();
  if (redirectingToLatest) {
    return;
  }
  const uieRoomParam = (() => {
    try {
      const code = (new URLSearchParams(window.location.search).get('uieRoom') || '')
        .trim()
        .toUpperCase();
      return /^[A-Z0-9]{6}$/.test(code) ? code : '';
    } catch {
      return '';
    }
  })();

  if (uieRoomParam) {
    const { AsanUieMobileRunner } = await import('./components/pdm/AsanUieMobileRunner');
    createRoot(document.getElementById('root')!).render(
      <AsanUieMobileRunner roomCode={uieRoomParam} />
    );
    return;
  }

  createRoot(document.getElementById('root')!).render(<App />);
  setupRuntimeUpdateWatcher();
})();
