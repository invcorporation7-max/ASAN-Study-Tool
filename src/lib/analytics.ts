import { apiUrl, isExpressBackendAvailable } from './api';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __asanGa4Id?: string;
  }
}

type PendingGa4Action =
  | { kind: 'page_view'; section: string; title?: string }
  | { kind: 'event'; eventName: string; params?: Record<string, string | number | boolean> };

const pendingQueue: PendingGa4Action[] = [];
const MAX_QUEUE_LEN = 30;

let initializedMeasurementId: string | null =
  typeof window !== 'undefined' &&
  typeof window.__asanGa4Id === 'string' &&
  /^G-[A-Z0-9]+$/i.test(window.__asanGa4Id)
    ? window.__asanGa4Id.trim().toUpperCase()
    : null;
let initPromise: Promise<string | null> | null = null;
let sentEventsCount = 0;
let lastSentAt: string | null = null;
let lastMeasurementSource: 'ssr' | 'api' | 'env' | 'none' = initializedMeasurementId ? 'ssr' : 'none';

function ensureGtagStub(): void {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) {
    // Google's gtag.js requires Arguments objects pushed to dataLayer (never plain arrays)
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments);
    };
  }
}

let scriptLoadState: 'pending' | 'loaded' | 'blocked' = 'pending';

function attachGtagScriptListeners(script: HTMLScriptElement): void {
  if (script.dataset.asanListenersAttached === '1') return;
  script.dataset.asanListenersAttached = '1';
  script.addEventListener('load', () => {
    scriptLoadState = 'loaded';
  });
  script.addEventListener('error', () => {
    scriptLoadState = 'blocked';
  });
}

function dispatchPageView(section: string, title?: string): void {
  if (typeof window === 'undefined') return;
  ensureGtagStub();
  try {
    window.gtag?.('event', 'page_view', {
      ...(initializedMeasurementId ? { send_to: initializedMeasurementId } : {}),
      page_title: title || `ASAN-Study_tool — ${section}`,
      page_path: `/${section}`,
      page_location: `${window.location.origin}/${section}`,
      transport_type: 'beacon',
    });
    sentEventsCount += 1;
    lastSentAt = new Date().toISOString();
  } catch {
    // ignore
  }
}

function dispatchEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined') return;
  ensureGtagStub();
  try {
    window.gtag?.('event', eventName, {
      ...(initializedMeasurementId ? { send_to: initializedMeasurementId } : {}),
      transport_type: 'beacon',
      ...(params || {}),
    });
    sentEventsCount += 1;
    lastSentAt = new Date().toISOString();
  } catch {
    // ignore
  }
}

function flushQueue(): void {
  if (!initializedMeasurementId || pendingQueue.length === 0) return;
  const items = pendingQueue.splice(0, pendingQueue.length);
  for (const item of items) {
    if (item.kind === 'page_view') {
      dispatchPageView(item.section, item.title);
    } else {
      dispatchEvent(item.eventName, item.params);
    }
  }
}

function injectGtagScript(measurementId: string, source: 'ssr' | 'api' | 'env'): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const cleanId = measurementId.trim().toUpperCase();
  if (!/^G-[A-Z0-9]+$/i.test(cleanId)) return;

  ensureGtagStub();

  const alreadyConfiguredBySsr = window.__asanGa4Id?.toUpperCase() === cleanId;
  const existingScript =
    (document.querySelector(`script[data-ga4="${cleanId}"]`) as HTMLScriptElement | null) ||
    (document.querySelector('script[src*="googletagmanager.com/gtag/js"]') as HTMLScriptElement | null);

  if (!existingScript) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanId)}`;
    script.setAttribute('data-ga4', cleanId);
    attachGtagScriptListeners(script);
    document.head.appendChild(script);
  } else {
    attachGtagScriptListeners(existingScript);
    if ((window as unknown as { google_tag_manager?: Record<string, unknown> }).google_tag_manager) {
      scriptLoadState = 'loaded';
    }
  }

  if (!alreadyConfiguredBySsr && initializedMeasurementId !== cleanId && window.gtag) {
    window.gtag('js', new Date());
    window.gtag('config', cleanId, {
      send_page_view: false,
      transport_type: 'beacon',
      cookie_flags: 'SameSite=None;Secure',
    });
    window.__asanGa4Id = cleanId;
  }

  initializedMeasurementId = cleanId;
  lastMeasurementSource = source;
  flushQueue();
}

export async function initGoogleAnalytics(): Promise<string | null> {
  if (initializedMeasurementId) {
    injectGtagScript(initializedMeasurementId, lastMeasurementSource === 'none' ? 'ssr' : lastMeasurementSource);
    return initializedMeasurementId;
  }
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (
      typeof window !== 'undefined' &&
      typeof window.__asanGa4Id === 'string' &&
      /^G-[A-Z0-9]+$/i.test(window.__asanGa4Id)
    ) {
      injectGtagScript(window.__asanGa4Id, 'ssr');
      return initializedMeasurementId;
    }

    // Immediate build-time fallback if VITE_GA_MEASUREMENT_ID is present so zero early events stall
    const buildId = (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim();
    if (buildId && /^G-[A-Z0-9]+$/i.test(buildId)) {
      injectGtagScript(buildId, 'env');
      return initializedMeasurementId;
    }

    try {
      const hasBackend = await isExpressBackendAvailable();
      if (hasBackend) {
        const res = await fetch(apiUrl('/api/analytics/config'));
        if (res.ok) {
          const data = (await res.json().catch(() => null)) as { measurementId?: string } | null;
          const serverId = data?.measurementId?.trim();
          if (serverId && /^G-[A-Z0-9]+$/i.test(serverId)) {
            injectGtagScript(serverId, 'api');
            return initializedMeasurementId;
          }
        }
      }
    } catch {
      // ignore GA4 config probe failure
    }

    return null;
  })();

  return initPromise;
}

export function trackGa4PageView(section: string, title?: string): void {
  if (typeof window === 'undefined') return;
  if (!initializedMeasurementId) {
    if (pendingQueue.length < MAX_QUEUE_LEN) {
      pendingQueue.push({ kind: 'page_view', section, title });
    }
    void initGoogleAnalytics();
    return;
  }
  dispatchPageView(section, title);
}

export function trackGa4Event(
  eventName: string,
  params?: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined') return;
  if (!initializedMeasurementId) {
    if (pendingQueue.length < MAX_QUEUE_LEN) {
      pendingQueue.push({ kind: 'event', eventName, params });
    }
    void initGoogleAnalytics();
    return;
  }
  dispatchEvent(eventName, params);
}

export async function sendGa4DiagnosticPing(): Promise<{
  ok: boolean;
  measurementId: string | null;
  message: string;
}> {
  const id = await initGoogleAnalytics();
  if (!id) {
    return {
      ok: false,
      measurementId: null,
      message:
        'No GA4 Measurement ID (G-XXXXXXXXXX) found. Set GA4_MEASUREMENT_ID or VITE_GA_MEASUREMENT_ID in Render env.',
    };
  }
  if (scriptLoadState === 'blocked') {
    return {
      ok: false,
      measurementId: id,
      message: `Browser blocked loading googletagmanager.com/gtag/js for ${id} (ad blocker or strict tracking prevention active). Disable blocker or test in an incognito window.`,
    };
  }
  dispatchPageView('ga4-diagnostic', 'ASAN-Study_tool — GA4 Diagnostic Ping');
  dispatchEvent('asan_ga4_diagnostic_ping', {
    source: lastMeasurementSource,
    origin: typeof window !== 'undefined' ? window.location.origin : '',
  });
  return {
    ok: true,
    measurementId: id,
    message: `Dispatched test page_view & diagnostic ping to ${id}. Click Refresh in ~15–30s to see Live Right Now, or allow up to 24h for standard daily charts on new properties.`,
  };
}

export function getGa4ClientStatus() {
  const scriptPresent =
    typeof document !== 'undefined' &&
    Boolean(document.querySelector('script[src*="googletagmanager.com/gtag/js"]'));
  const gtmRuntimeLoaded =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { google_tag_manager?: Record<string, unknown> }).google_tag_manager);
  if (gtmRuntimeLoaded) scriptLoadState = 'loaded';
  const dataLayerCount =
    typeof window !== 'undefined' && Array.isArray(window.dataLayer) ? window.dataLayer.length : 0;
  return {
    measurementId: initializedMeasurementId,
    source: lastMeasurementSource,
    scriptPresent,
    scriptLoadState: gtmRuntimeLoaded ? ('loaded' as const) : scriptLoadState,
    gtagReady: typeof window !== 'undefined' && typeof window.gtag === 'function',
    dataLayerCount,
    sentEventsCount,
    queuedEventsCount: pendingQueue.length,
    lastSentAt,
  };
}
