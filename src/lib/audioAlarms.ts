// Web Audio API synthesizer + IndexedDB custom audio manager for exam & study alarms

let sharedAudioCtx: AudioContext | null = null;
let activeCleanupFns: (() => void)[] = [];

export type TestAlarmPresetId =
  | 'classic-bell'
  | 'dual-chime'
  | 'harmonic-gong'
  | 'triple-beep'
  | 'gentle-marimba'
  | 'custom';

export const TEST_ALARM_PRESETS: {
  id: TestAlarmPresetId;
  name: string;
  description: string;
}[] = [
  {
    id: 'classic-bell',
    name: 'Classic Exam Bell',
    description: 'Authoritative 3-note rising school & exam hall bell.',
  },
  {
    id: 'dual-chime',
    name: 'Dual Westminster Chime',
    description: 'Clean two-tone acoustic chime ideal for reading/writing transitions.',
  },
  {
    id: 'harmonic-gong',
    name: 'Harmonic Brass Gong',
    description: 'Deep resonant bell chord with sustained decay.',
  },
  {
    id: 'triple-beep',
    name: 'Triple Alert Beep',
    description: 'Crisp staccato digital alert pulses for high clarity.',
  },
  {
    id: 'gentle-marimba',
    name: 'Gentle Marimba Chord',
    description: 'Warm study-room wooden arpeggio cue.',
  },
  {
    id: 'custom',
    name: 'Custom Uploaded Audio',
    description: 'Play your own audio file and configure how many seconds it persists.',
  },
];

export interface CustomAlarmMetadata {
  name: string;
  mimeType: string;
  sizeBytes: number;
  updatedAt: string;
}

interface StoredCustomAlarmRecord extends CustomAlarmMetadata {
  userKey: string;
  blob: Blob;
}

const AUDIO_DB_NAME = 'asan_audio_db_v1';
const AUDIO_STORE_NAME = 'customAlarms';

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(AUDIO_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE_NAME)) {
        db.createObjectStore(AUDIO_STORE_NAME, { keyPath: 'userKey' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open audio storage'));
  });
}

export async function saveCustomAlarmAudio(
  userKey: string,
  file: File
): Promise<CustomAlarmMetadata> {
  const db = await openAudioDb();
  const record: StoredCustomAlarmRecord = {
    userKey: userKey || 'guest',
    name: file.name || 'custom-alarm',
    mimeType: file.type || 'audio/mpeg',
    sizeBytes: file.size || 0,
    updatedAt: new Date().toISOString(),
    blob: file,
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
    tx.objectStore(AUDIO_STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save custom audio'));
  });
  db.close();
  return {
    name: record.name,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    updatedAt: record.updatedAt,
  };
}

async function getCustomAlarmRecord(userKey: string): Promise<StoredCustomAlarmRecord | null> {
  try {
    const db = await openAudioDb();
    const res = await new Promise<StoredCustomAlarmRecord | null>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readonly');
      const req = tx.objectStore(AUDIO_STORE_NAME).get(userKey || 'guest');
      req.onsuccess = () => resolve((req.result as StoredCustomAlarmRecord | undefined) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return res;
  } catch {
    return null;
  }
}

export async function loadCustomAlarmAudioInfo(
  userKey: string
): Promise<CustomAlarmMetadata | null> {
  const rec = await getCustomAlarmRecord(userKey);
  if (!rec) return null;
  return {
    name: rec.name,
    mimeType: rec.mimeType,
    sizeBytes: rec.sizeBytes,
    updatedAt: rec.updatedAt,
  };
}

export async function clearCustomAlarmAudio(userKey: string): Promise<void> {
  try {
    const db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
      tx.objectStore(AUDIO_STORE_NAME).delete(userKey || 'guest');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore storage errors
  }
}

export function stopActiveTestAlarm(): void {
  const fns = [...activeCleanupFns];
  activeCleanupFns = [];
  for (const fn of fns) {
    try {
      fn();
    } catch {
      // ignore
    }
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  peakGain = 0.25
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.04);

  activeCleanupFns.push(() => {
    try {
      osc.stop();
      osc.disconnect();
    } catch {
      // already stopped
    }
  });
}

export function playPreStartWarningAlarm() {
  playTone(659.25, 0, 0.25, 'triangle', 0.22);
  playTone(880, 0.28, 0.35, 'triangle', 0.22);
}

export function playPhaseStartBell() {
  playTone(523.25, 0, 0.25, 'sine', 0.28);
  playTone(659.25, 0.22, 0.25, 'sine', 0.28);
  playTone(783.99, 0.44, 0.65, 'sine', 0.3);
}

export function playHourlyIntervalChime() {
  playTone(587.33, 0, 0.35, 'sine', 0.22);
  playTone(440, 0.35, 0.55, 'sine', 0.22);
}

export function playFiveMinWarningAlarm() {
  playTone(880, 0, 0.18, 'triangle', 0.25);
  playTone(880, 0.24, 0.18, 'triangle', 0.25);
  playTone(1046.5, 0.48, 0.42, 'triangle', 0.28);
}

export function playExamEndBell() {
  playTone(523.25, 0, 0.5, 'sine', 0.32);
  playTone(523.25, 0.55, 0.85, 'sine', 0.35);
}

export function playBasicTimerChime() {
  if (typeof window !== 'undefined') {
    try {
      if ((window as unknown as { __asanExamLockActive?: boolean }).__asanExamLockActive) {
        return;
      }
    } catch {
      // ignore
    }
  }
  playTone(659.25, 0, 0.22, 'sine', 0.24);
  playTone(783.99, 0.2, 0.22, 'sine', 0.24);
  playTone(1046.5, 0.4, 0.5, 'sine', 0.26);
}

export function playPresetSoundPattern(presetId: Exclude<TestAlarmPresetId, 'custom'>): number {
  if (presetId === 'dual-chime') {
    playTone(587.33, 0, 0.35, 'sine', 0.26);
    playTone(440, 0.35, 0.55, 'sine', 0.26);
    return 950;
  }
  if (presetId === 'harmonic-gong') {
    playTone(261.63, 0, 1.35, 'sine', 0.26);
    playTone(392.0, 0.02, 1.2, 'triangle', 0.16);
    playTone(523.25, 0.04, 1.1, 'sine', 0.14);
    return 1450;
  }
  if (presetId === 'triple-beep') {
    playTone(880, 0, 0.18, 'triangle', 0.26);
    playTone(880, 0.24, 0.18, 'triangle', 0.26);
    playTone(1046.5, 0.48, 0.42, 'triangle', 0.28);
    return 950;
  }
  if (presetId === 'gentle-marimba') {
    playTone(523.25, 0, 0.22, 'sine', 0.22);
    playTone(659.25, 0.16, 0.22, 'sine', 0.22);
    playTone(783.99, 0.32, 0.22, 'sine', 0.22);
    playTone(1046.5, 0.48, 0.55, 'sine', 0.24);
    return 1100;
  }
  // classic-bell
  playPhaseStartBell();
  return 1150;
}

export async function playSelectedTestAlarm(opts: {
  soundId: TestAlarmPresetId;
  userKey: string;
  customPersistSeconds?: number;
  onEnded?: () => void;
}): Promise<() => void> {
  stopActiveTestAlarm();

  if (opts.soundId === 'custom') {
    const rec = await getCustomAlarmRecord(opts.userKey);
    if (rec?.blob) {
      const objectUrl = URL.createObjectURL(rec.blob);
      const audio = new Audio(objectUrl);
      audio.loop = true;
      const persistMs =
        Math.max(1, Math.min(300, Math.round(Number(opts.customPersistSeconds) || 10))) * 1000;
      let stopped = false;
      let timerId: number | null = null;

      const cleanup = () => {
        if (stopped) return;
        stopped = true;
        if (timerId !== null) window.clearTimeout(timerId);
        audio.pause();
        audio.currentTime = 0;
        URL.revokeObjectURL(objectUrl);
        opts.onEnded?.();
      };

      activeCleanupFns.push(cleanup);
      timerId = window.setTimeout(cleanup, persistMs);
      try {
        await audio.play();
        return cleanup;
      } catch {
        cleanup();
      }
    }
  }

  const preset = opts.soundId === 'custom' ? 'classic-bell' : opts.soundId;
  const durMs = playPresetSoundPattern(preset);
  let cleaned = false;
  const endTimer = window.setTimeout(() => {
    if (!cleaned) {
      cleaned = true;
      opts.onEnded?.();
    }
  }, durMs);
  const stopPreset = () => {
    if (cleaned) return;
    cleaned = true;
    window.clearTimeout(endTimer);
    opts.onEnded?.();
  };
  activeCleanupFns.push(stopPreset);
  return stopPreset;
}

