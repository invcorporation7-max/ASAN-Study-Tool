import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CalendarClock,
  ClipboardCheck,
  Flag,
  Gauge,
  Lock,
  Maximize2,
  Monitor,
  Pause,
  PictureInPicture2,
  Pin,
  PinOff,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Square,
  Timer,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { BasicTimerInAppPopup, useBasicTimerPopout } from './BasicTimerPopout';
import { useAuth } from '../context/AuthContext';
import { useSuperNav } from '../context/SuperNavContext';
import { apiFetch, apiPublicFetch } from '../lib/api';
import { isGlobalExamLockActive } from '../lib/examLock';
import {
  WORKSPACE_STATES_HYDRATED_EVENT,
  getHydratedWorkspaceState,
  saveWorkspaceStateToDb,
} from '../lib/workspaceStateSync';
import {
  guestCreateCountdown,
  guestCreateStudyLog,
  guestDeleteCountdown,
  guestDeleteExam,
} from '../lib/guestStore';
import {
  CountdownPinState,
  STOPWATCH_PREFS_UPDATED_EVENT,
  StopwatchPrefs,
  formatLeastCountLabel,
  getCountdownRemaining,
  getEffectiveStopwatchLeastCountUs,
  isCountdownPinned,
  loadCountdownPins,
  loadStopwatchPrefs,
  quantizeUsToLeastCount,
  toggleCountdownPin,
} from '../lib/workspacePrefs';
import {
  type CustomAlarmMetadata,
  TEST_ALARM_PRESETS,
  type TestAlarmPresetId,
  clearCustomAlarmAudio,
  loadCustomAlarmAudioInfo,
  playBasicTimerChime,
  playExamEndBell,
  playFiveMinWarningAlarm,
  playHourlyIntervalChime,
  playPhaseStartBell,
  playPreStartWarningAlarm,
  playSelectedTestAlarm,
  saveCustomAlarmAudio,
  stopActiveTestAlarm,
} from '../lib/audioAlarms';
import {
  EXAM_LEDGER_TIMER_ARMED_EVENT,
  EXAM_LEDGER_UPDATED_EVENT,
  buildTimerPresetFromSyncedExam,
  consumeArmedOnlineExamTimer,
  ddMmYyyyToIso,
  deleteSyncedExamRecord,
  fetchCanonicalLedgerExams,
  isoToDdMmYyyy,
  mapTimerExamTypeToBoard,
  readCachedExamLedgerRecords,
  upsertSyncedExamRecord,
  type ArmedOnlineExamTimerPreset,
  type SyncedExamLedgerItem,
} from '../lib/examLedgerSync';
import type {
  ExamCountdownItem,
  ExamScheduleItem,
  PointRewardsConfig,
  StudyLogItem,
} from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { generateExamCode } from './exam-tracker/examCode';
import type { ExamRecord } from './exam-tracker/types';
import { idbDeleteExam, idbSaveExam } from './exam-tracker/vaultIdb';

interface TimersViewProps {
  exams: ExamScheduleItem[];
  countdowns: ExamCountdownItem[];
  studyLogs: StudyLogItem[];
  onRefresh: () => Promise<void>;
}

const EXAM_TYPES = [
  'JEE Main',
  'JEE ADV',
  'ISC',
  'CBSE',
  'NEET UG',
  'CUET',
  'Other',
] as const;

type TimerTab = 'test' | 'countdowns' | 'basic' | 'stopwatch' | 'study-logger';

const EXAM_PERSIST_KEY = 'asan_persist_exam_v1';
const BASIC_PERSIST_KEY = 'asan_persist_basic_v1';
const SW_PERSIST_KEY = 'asan_persist_sw_v1';
const STUDY_PUNCH_KEY = 'asan_study_punch_in_v1';

interface ActiveExamSession {
  id?: number;
  subject: string;
  paperName: string;
  examLabel: string;
  readingSec: number;
  writingSec: number;
  seatingTimestampMs: number | null;
  alarmEnabled: boolean;
  hourlyAlarm: boolean;
  phase: 'waiting_seating' | 'reading' | 'writing' | 'finished';
  phaseStartMs: number;
  pausedRemainingSec: number | null;
  isPaused: boolean;
  firedCheckpoints: Set<string>;
}

function formatHMS(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatMicrosecondStopwatch(totalUs: number): {
  hms: string;
  ms: string;
  us: string;
} {
  const safeUs = Math.max(0, Math.floor(totalUs));
  const totalSeconds = Math.floor(safeUs / 1_000_000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const remUs = safeUs % 1_000_000;
  const ms = Math.floor(remUs / 1000);
  const us = remUs % 1000;

  return {
    hms: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`,
    ms: String(ms).padStart(3, '0'),
    us: String(us).padStart(3, '0'),
  };
}

function useScreenWakeLock(shouldHold: boolean) {
  const [isActive, setIsActive] = useState(false);
  const sentinelRef = useRef<{ release: () => Promise<void> } | null>(null);
  const supported =
    typeof navigator !== 'undefined' &&
    'wakeLock' in navigator &&
    typeof (navigator as unknown as { wakeLock?: { request?: unknown } }).wakeLock?.request ===
      'function';

  useEffect(() => {
    let cancelled = false;

    const releaseCurrent = async () => {
      const s = sentinelRef.current;
      sentinelRef.current = null;
      if (s) {
        try {
          await s.release();
        } catch {
          // ignore release errors
        }
      }
      if (!cancelled) setIsActive(false);
    };

    const requestCurrent = async () => {
      if (!shouldHold || !supported || document.visibilityState !== 'visible') return;
      if (sentinelRef.current) return;
      try {
        const nav = navigator as unknown as {
          wakeLock: {
            request: (type: 'screen') => Promise<{
              release: () => Promise<void>;
              addEventListener?: (evt: string, cb: () => void) => void;
            }>;
          };
        };
        const sentinel = await nav.wakeLock.request('screen');
        if (cancelled) {
          sentinel.release().catch(() => {});
          return;
        }
        sentinelRef.current = sentinel;
        sentinel.addEventListener?.('release', () => {
          sentinelRef.current = null;
          if (!cancelled) setIsActive(false);
        });
        setIsActive(true);
      } catch {
        if (!cancelled) setIsActive(false);
      }
    };

    if (shouldHold) {
      void requestCurrent();
    } else {
      void releaseCurrent();
    }

    const onVisChange = () => {
      if (shouldHold && document.visibilityState === 'visible') {
        void requestCurrent();
      }
    };
    document.addEventListener('visibilitychange', onVisChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisChange);
      void releaseCurrent();
    };
  }, [shouldHold, supported]);

  return { isActive, supported };
}

function testAlarmPrefKey(userKey: string): string {
  return `asan_test_alarm_prefs_v1_${userKey || 'guest'}`;
}

export const TimersView: React.FC<TimersViewProps> = ({
  exams,
  countdowns,
  studyLogs,
  onRefresh,
}) => {
  const { dbUser, isGuest, isEffectiveProOrAdmin, refreshProfile } = useAuth();
  const { subViewByApp, setAppSubView } = useSuperNav();
  const [activeTab, setActiveTab] = useState<TimerTab>(() => {
    const sv = subViewByApp.timers;
    return sv === 'countdowns' || sv === 'basic' || sv === 'stopwatch' || sv === 'study-logger'
      ? sv
      : 'test';
  });
  const superTimersSub = subViewByApp.timers;
  useEffect(() => {
    if (
      superTimersSub === 'test' ||
      superTimersSub === 'countdowns' ||
      superTimersSub === 'basic' ||
      superTimersSub === 'stopwatch' ||
      superTimersSub === 'study-logger'
    ) {
      setActiveTab(superTimersSub);
    }
  }, [superTimersSub]);
  const [examTimer30MinPts, setExamTimer30MinPts] = useState(10);

  // --- EXAM COUNTDOWNS STATE ---
  const userKey = isGuest ? 'guest' : dbUser?.uid || String(dbUser?.id || 'user');
  const [pinState, setPinState] = useState<CountdownPinState>(() => loadCountdownPins(userKey));
  const [countdownNowMs, setCountdownNowMs] = useState(() => Date.now());
  const [cdTitle, setCdTitle] = useState('');
  const [cdCategory, setCdCategory] = useState('');
  const [cdDate, setCdDate] = useState('');
  const [cdTime, setCdTime] = useState('');
  const [cdBusy, setCdBusy] = useState(false);
  const [cdFeedback, setCdFeedback] = useState<string | null>(null);

  useEffect(() => {
    setPinState(loadCountdownPins(userKey));
  }, [userKey]);

  useEffect(() => {
    if (activeTab !== 'countdowns') return;
    const id = window.setInterval(() => setCountdownNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeTab]);

  useEffect(() => {
    apiPublicFetch<PointRewardsConfig>('/api/point-rewards')
      .then((r) => {
        if (typeof r?.examTimer30Min === 'number') setExamTimer30MinPts(r.examTimer30Min);
      })
      .catch(() => {});
  }, []);

  // --- TEST TIMER FORM STATE ---
  const [subject, setSubject] = useState('Physics');
  const [paperName, setPaperName] = useState('');
  const [examType, setExamType] = useState<(typeof EXAM_TYPES)[number]>('JEE Main');
  const [customExamType, setCustomExamType] = useState('');
  const [readingMinutes, setReadingMinutes] = useState<number>(15);
  const [writingMinutes, setWritingMinutes] = useState<number>(180);
  const [seatingTime, setSeatingTime] = useState<string>('');
  const [alarmEnabled, setAlarmEnabled] = useState(true);
  const [hourlyAlarm, setHourlyAlarm] = useState(true);
  const [examWakeLock, setExamWakeLock] = useState(true);
  const [testAlarmSound, setTestAlarmSound] = useState<TestAlarmPresetId>(() => {
    try {
      const raw = localStorage.getItem(testAlarmPrefKey(userKey));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.soundId) return parsed.soundId as TestAlarmPresetId;
      }
    } catch {
      // ignore
    }
    return 'classic-bell';
  });
  const [customAlarmPersistSec, setCustomAlarmPersistSec] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(testAlarmPrefKey(userKey));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.customPersistSec === 'number') {
          return Math.max(1, Math.min(300, Math.round(parsed.customPersistSec)));
        }
      }
    } catch {
      // ignore
    }
    return 10;
  });
  const [customAlarmMeta, setCustomAlarmMeta] = useState<CustomAlarmMetadata | null>(null);
  const [alarmUploadStatus, setAlarmUploadStatus] = useState<string | null>(null);
  const [testSoundPlaying, setTestSoundPlaying] = useState(false);
  const [examLogBanner, setExamLogBanner] = useState<string | null>(null);
  const [deleteExamTarget, setDeleteExamTarget] = useState<ExamScheduleItem | null>(null);
  const [deleteLedgerTarget, setDeleteLedgerTarget] = useState<SyncedExamLedgerItem | null>(null);
  const [armedLedgerExamId, setArmedLedgerExamId] = useState<string | null>(null);
  const [ledgerExamQueue, setLedgerExamQueue] = useState<SyncedExamLedgerItem[]>(() =>
    readCachedExamLedgerRecords()
  );
  const [armedBanner, setArmedBanner] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    try {
      const raw = localStorage.getItem(testAlarmPrefKey(userKey));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.soundId) setTestAlarmSound(parsed.soundId as TestAlarmPresetId);
        if (typeof parsed?.customPersistSec === 'number') {
          setCustomAlarmPersistSec(Math.max(1, Math.min(300, Math.round(parsed.customPersistSec))));
        }
        if (typeof parsed?.wakeLock === 'boolean') {
          setExamWakeLock(parsed.wakeLock);
        }
      }
    } catch {
      // ignore
    }
    void loadCustomAlarmAudioInfo(userKey).then((meta) => {
      if (active) setCustomAlarmMeta(meta);
    });
    return () => {
      active = false;
    };
  }, [userKey]);

  useEffect(() => {
    const prefs = {
      soundId: testAlarmSound,
      customPersistSec: customAlarmPersistSec,
      wakeLock: examWakeLock,
    };
    try {
      localStorage.setItem(testAlarmPrefKey(userKey), JSON.stringify(prefs));
    } catch {
      // ignore
    }
    saveWorkspaceStateToDb(userKey, 'timer_alarm_prefs', prefs, { isGuest });
  }, [userKey, isGuest, testAlarmSound, customAlarmPersistSec, examWakeLock]);

  useEffect(() => {
    const onHydrated = () => {
      const dbAlarm = getHydratedWorkspaceState<{
        soundId?: TestAlarmPresetId;
        customPersistSec?: number;
        wakeLock?: boolean;
      }>(userKey, 'timer_alarm_prefs');
      if (dbAlarm) {
        if (dbAlarm.soundId) setTestAlarmSound(dbAlarm.soundId);
        if (typeof dbAlarm.customPersistSec === 'number') {
          setCustomAlarmPersistSec(Math.max(1, Math.min(300, Math.round(dbAlarm.customPersistSec))));
        }
        if (typeof dbAlarm.wakeLock === 'boolean') setExamWakeLock(dbAlarm.wakeLock);
      }

      const dbExam = getHydratedWorkspaceState<Record<string, unknown>>(userKey, 'timer_active_exam');
      if (dbExam && dbExam.subject) {
        setActiveExam({
          ...(dbExam as unknown as ActiveExamSession),
          firedCheckpoints: new Set(
            Array.isArray(dbExam.firedCheckpoints) ? (dbExam.firedCheckpoints as string[]) : []
          ),
        });
      }

      const dbBasic = getHydratedWorkspaceState<{
        label?: string;
        hours?: number;
        minutes?: number;
        seconds?: number;
        wakeLock?: boolean;
        running?: boolean;
        targetEndMs?: number | null;
        remainingSec?: number;
      }>(userKey, 'timer_basic');
      if (dbBasic) {
        if (typeof dbBasic.label === 'string') setBasicLabel(dbBasic.label);
        if (typeof dbBasic.hours === 'number') setBasicHours(Math.max(0, Math.min(99, Math.floor(dbBasic.hours))));
        if (typeof dbBasic.minutes === 'number') setBasicMinutes(Math.max(0, Math.min(59, Math.floor(dbBasic.minutes))));
        if (typeof dbBasic.seconds === 'number') setBasicSeconds(Math.max(0, Math.min(59, Math.floor(dbBasic.seconds))));
        if (typeof dbBasic.wakeLock === 'boolean') setBasicWakeLock(dbBasic.wakeLock);
        if (typeof dbBasic.targetEndMs === 'number' || dbBasic.targetEndMs === null) {
          setBasicTargetEndMs(dbBasic.targetEndMs ?? null);
        }
        if (dbBasic.running && dbBasic.targetEndMs && dbBasic.targetEndMs > Date.now()) {
          setBasicRunning(true);
          setBasicRemainingSec(Math.max(0, Math.ceil((dbBasic.targetEndMs - Date.now()) / 1000)));
        } else if (typeof dbBasic.remainingSec === 'number') {
          setBasicRunning(false);
          setBasicRemainingSec(dbBasic.remainingSec);
        }
      }

      const dbSw = getHydratedWorkspaceState<{
        running?: boolean;
        startWallMs?: number;
        accumulatedUs?: number;
        laps?: { index: number; totalUs: number; splitUs: number }[];
      }>(userKey, 'timer_stopwatch');
      if (dbSw && typeof dbSw === 'object') {
        const acc = typeof dbSw.accumulatedUs === 'number' ? dbSw.accumulatedUs : 0;
        const startWall = typeof dbSw.startWallMs === 'number' ? dbSw.startWallMs : Date.now();
        const isRun = Boolean(dbSw.running);
        swStartWallMsRef.current = startWall;
        swAccumulatedUsRef.current = isRun ? acc + Math.max(0, (Date.now() - startWall) * 1000) : acc;
        setSwElapsedUs(swAccumulatedUsRef.current);
        setSwRunning(isRun);
        if (Array.isArray(dbSw.laps)) setLaps(dbSw.laps);
      }

      const dbPunch = getHydratedWorkspaceState<string | number>(userKey, 'timer_study_punch');
      if (dbPunch !== null && dbPunch !== undefined && dbPunch !== '') {
        const num = Number(dbPunch);
        if (Number.isFinite(num) && num > 0) setPunchInMs(num);
      }
    };
    window.addEventListener(WORKSPACE_STATES_HYDRATED_EVENT, onHydrated);
    return () => window.removeEventListener(WORKSPACE_STATES_HYDRATED_EVENT, onHydrated);
  }, [userKey]);

  useEffect(() => () => stopActiveTestAlarm(), []);

  // Fullscreen Lock State
  const examConsoleRef = useRef<HTMLDivElement | null>(null);
  const manualEndOrPauseRef = useRef(false);
  const [fullscreenWarningOpen, setFullscreenWarningOpen] = useState(false);

  // Active exam runner state (hydrated from localStorage for persistence across closes)
  const [activeExam, setActiveExam] = useState<ActiveExamSession | null>(() => {
    try {
      const raw = localStorage.getItem(EXAM_PERSIST_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.subject) return null;
      return {
        ...parsed,
        firedCheckpoints: new Set(Array.isArray(parsed.firedCheckpoints) ? parsed.firedCheckpoints : []),
      };
    } catch {
      return null;
    }
  });
  const [examDisplaySec, setExamDisplaySec] = useState<number>(0);

  // --- BASIC TIMER STATE (wall-clock persisted with Hours : Minutes : Seconds + Wake Lock) ---
  const initialBasicParsed = useMemo(() => {
    try {
      const raw = localStorage.getItem(BASIC_PERSIST_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const [basicLabel, setBasicLabel] = useState<string>(
    () => initialBasicParsed?.label || 'Deep Study Block'
  );
  const [basicHours, setBasicHours] = useState<number>(() => {
    if (typeof initialBasicParsed?.hours === 'number') {
      return Math.max(0, Math.min(99, Math.floor(initialBasicParsed.hours)));
    }
    const mins = typeof initialBasicParsed?.minutes === 'number' ? initialBasicParsed.minutes : 25;
    return Math.floor(mins / 60);
  });
  const [basicMinutes, setBasicMinutes] = useState<number>(() => {
    if (typeof initialBasicParsed?.hours === 'number') {
      return Math.max(0, Math.min(59, Math.floor(initialBasicParsed?.minutes ?? 25)));
    }
    const mins = typeof initialBasicParsed?.minutes === 'number' ? initialBasicParsed.minutes : 25;
    return mins % 60;
  });
  const [basicSeconds, setBasicSeconds] = useState<number>(() =>
    typeof initialBasicParsed?.seconds === 'number'
      ? Math.max(0, Math.min(59, Math.floor(initialBasicParsed.seconds)))
      : 0
  );
  const [basicWakeLock, setBasicWakeLock] = useState<boolean>(() =>
    typeof initialBasicParsed?.wakeLock === 'boolean' ? initialBasicParsed.wakeLock : true
  );
  const basicConfiguredTotalSec = Math.max(
    1,
    basicHours * 3600 + basicMinutes * 60 + basicSeconds
  );
  const [basicTargetEndMs, setBasicTargetEndMs] = useState<number | null>(
    () => initialBasicParsed?.targetEndMs ?? null
  );
  const [basicRunning, setBasicRunning] = useState<boolean>(() =>
    Boolean(
      initialBasicParsed?.running &&
        initialBasicParsed?.targetEndMs &&
        initialBasicParsed.targetEndMs > Date.now()
    )
  );
  const [basicRemainingSec, setBasicRemainingSec] = useState<number>(() => {
    if (!initialBasicParsed) return 25 * 60;
    if (initialBasicParsed.running && initialBasicParsed.targetEndMs) {
      return Math.max(0, Math.ceil((initialBasicParsed.targetEndMs - Date.now()) / 1000));
    }
    return typeof initialBasicParsed.remainingSec === 'number'
      ? initialBasicParsed.remainingSec
      : 25 * 60;
  });

  const handleToggleBasicTimer = useCallback(() => {
    if (basicRunning) {
      setBasicRunning(false);
      setBasicTargetEndMs(null);
    } else {
      const sec = basicRemainingSec > 0 ? basicRemainingSec : basicConfiguredTotalSec;
      setBasicRemainingSec(sec);
      setBasicTargetEndMs(Date.now() + sec * 1000);
      setBasicRunning(true);
    }
  }, [basicRunning, basicRemainingSec, basicConfiguredTotalSec]);

  const handleResetBasicTimer = useCallback(() => {
    setBasicRunning(false);
    setBasicTargetEndMs(null);
    setBasicRemainingSec(basicConfiguredTotalSec);
  }, [basicConfiguredTotalSec]);

  const handleSelectBasicPreset = useCallback(
    (preset: { label: string; h: number; m: number; s: number }) => {
      setBasicRunning(false);
      setBasicTargetEndMs(null);
      setBasicLabel(preset.label);
      setBasicHours(preset.h);
      setBasicMinutes(preset.m);
      setBasicSeconds(preset.s);
      setBasicRemainingSec(preset.h * 3600 + preset.m * 60 + preset.s);
    },
    []
  );

  const basicPopout = useBasicTimerPopout({
    label: basicLabel,
    remainingSec: basicRemainingSec,
    totalSec: basicConfiguredTotalSec,
    running: basicRunning,
    formatHMS,
    onToggle: handleToggleBasicTimer,
    onReset: handleResetBasicTimer,
  });

  // --- MICROSECOND STOPWATCH STATE (wall-clock persisted + Least Count calibrated + Wake Lock) ---
  const [stopwatchPrefs, setStopwatchPrefs] = useState<StopwatchPrefs>(() =>
    loadStopwatchPrefs(userKey)
  );
  const [swWakeLock, setSwWakeLock] = useState(true);

  useEffect(() => {
    setStopwatchPrefs(loadStopwatchPrefs(userKey));
    const onSwPrefsUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ userKey?: string; prefs?: StopwatchPrefs }>).detail;
      if (detail?.prefs) {
        setStopwatchPrefs(detail.prefs);
      } else {
        setStopwatchPrefs(loadStopwatchPrefs(userKey));
      }
    };
    window.addEventListener(STOPWATCH_PREFS_UPDATED_EVENT, onSwPrefsUpdated);
    return () => window.removeEventListener(STOPWATCH_PREFS_UPDATED_EVENT, onSwPrefsUpdated);
  }, [userKey]);

  const initialSw = useMemo(() => {
    try {
      const raw = localStorage.getItem(SW_PERSIST_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as {
        running: boolean;
        startWallMs: number;
        accumulatedUs: number;
        laps: { index: number; totalUs: number; splitUs: number }[];
      };
    } catch {
      return null;
    }
  }, []);

  const [swRunning, setSwRunning] = useState<boolean>(() => Boolean(initialSw?.running));
  const [swElapsedUs, setSwElapsedUs] = useState<number>(() => {
    if (!initialSw) return 0;
    if (initialSw.running && initialSw.startWallMs) {
      return initialSw.accumulatedUs + Math.max(0, (Date.now() - initialSw.startWallMs) * 1000);
    }
    return initialSw.accumulatedUs || 0;
  });
  const [laps, setLaps] = useState<{ index: number; totalUs: number; splitUs: number }[]>(
    () => initialSw?.laps || []
  );
  const swStartWallMsRef = useRef<number>(initialSw?.startWallMs || Date.now());
  const swStartPerfRef = useRef<number>(performance.now());
  const swAccumulatedUsRef = useRef<number>(
    initialSw?.running && initialSw.startWallMs
      ? initialSw.accumulatedUs + Math.max(0, (Date.now() - initialSw.startWallMs) * 1000)
      : initialSw?.accumulatedUs || 0
  );
  const swRafRef = useRef<number | null>(null);

  const isExamWakeActive = Boolean(
    examWakeLock &&
      activeExam &&
      !activeExam.isPaused &&
      (activeExam.phase === 'waiting_seating' ||
        activeExam.phase === 'reading' ||
        activeExam.phase === 'writing')
  );
  const shouldKeepWakeLock =
    isExamWakeActive || (basicWakeLock && basicRunning) || (swWakeLock && swRunning);
  const { isActive: wakeLockActive, supported: wakeLockSupported } =
    useScreenWakeLock(shouldKeepWakeLock);

  // --- PRO STUDY TIME LOGGER STATE (In/Out + -2.5% deduction + Optional Sleep) ---
  const [punchInMs, setPunchInMs] = useState<number | null>(() => {
    try {
      const v = localStorage.getItem(STUDY_PUNCH_KEY);
      return v ? Number(v) : null;
    } catch {
      return null;
    }
  });
  const [loggerLabel, setLoggerLabel] = useState('Daily Focused Study Block');
  const [manualInTime, setManualInTime] = useState('');
  const [manualOutTime, setManualOutTime] = useState('');
  const [sleepMinutesInput, setSleepMinutesInput] = useState('0');
  const [loggerBusy, setLoggerBusy] = useState(false);
  const [loggerMsg, setLoggerMsg] = useState<string | null>(null);

  // Compute upcoming alarm checkpoints preview for the user
  const checkpointPreview = useMemo(() => {
    const items: string[] = [];
    if (seatingTime) {
      items.push('5 min before exam start: Pre-start warning chime');
    }
    if (readingMinutes > 0) {
      items.push('00:00 Reading Start: Phase start bell');
      const readingHours = Math.floor((readingMinutes - 1) / 60);
      for (let h = 1; h <= readingHours; h++) {
        items.push(`Reading +${h}h 00m: Hourly interval chime`);
      }
      items.push(`+${readingMinutes}m Reading End / Writing Start: Phase start bell`);
    } else {
      items.push('00:00 Writing Start: Phase start bell');
    }
    const writingHours = Math.floor((writingMinutes - 1) / 60);
    for (let h = 1; h <= writingHours; h++) {
      items.push(`Writing +${h}h 00m: Hourly interval chime`);
    }
    if (writingMinutes > 5) {
      items.push(`5 min before writing ends: Urgent warning alarm`);
    }
    items.push('Writing End: Final conclusion double bell');
    return items;
  }, [seatingTime, readingMinutes, writingMinutes]);

  // Persist activeExam to localStorage + DB on every transition
  useEffect(() => {
    try {
      if (!activeExam) {
        localStorage.removeItem(EXAM_PERSIST_KEY);
        saveWorkspaceStateToDb(userKey, 'timer_active_exam', null, { isGuest });
      } else {
        const serializedObj = {
          ...activeExam,
          firedCheckpoints: Array.from(activeExam.firedCheckpoints),
        };
        localStorage.setItem(EXAM_PERSIST_KEY, JSON.stringify(serializedObj));
        saveWorkspaceStateToDb(userKey, 'timer_active_exam', serializedObj, { isGuest });
      }
    } catch {
      // ignore storage errors
    }
  }, [activeExam, userKey, isGuest]);

  const enterExamFullscreen = useCallback(() => {
    const el = examConsoleRef.current;
    if (el && typeof el.requestFullscreen === 'function' && !document.fullscreenElement) {
      el.requestFullscreen().catch(() => {});
    }
  }, []);

  // Fullscreen exit monitor: pauses active reading/writing exam and warns user
  useEffect(() => {
    const onFsChange = () => {
      if (document.fullscreenElement) {
        setFullscreenWarningOpen(false);
        return;
      }
      if (manualEndOrPauseRef.current) {
        manualEndOrPauseRef.current = false;
        return;
      }
      setActiveExam((prev) => {
        if (
          !prev ||
          prev.isPaused ||
          (prev.phase !== 'reading' && prev.phase !== 'writing')
        ) {
          return prev;
        }
        const elapsedSec = Math.floor((Date.now() - prev.phaseStartMs) / 1000);
        const totalPhaseSec = prev.phase === 'reading' ? prev.readingSec : prev.writingSec;
        const remaining = Math.max(0, totalPhaseSec - elapsedSec);
        playPreStartWarningAlarm();
        setFullscreenWarningOpen(true);
        setExamLogBanner('Fullscreen exited — Exam Timer automatically paused!');
        return {
          ...prev,
          isPaused: true,
          pausedRemainingSec: remaining,
        };
      });
    };

    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const triggerExamAlarmCue = useCallback(
    (fallbackFn: () => void) => {
      if (isGlobalExamLockActive()) return;
      if (testAlarmSound === 'classic-bell') {
        fallbackFn();
      } else {
        void playSelectedTestAlarm({
          soundId: testAlarmSound,
          userKey,
          customPersistSeconds: customAlarmPersistSec,
        });
      }
    },
    [testAlarmSound, userKey, customAlarmPersistSec]
  );

  // --- TEST TIMER ENGINE ---
  useEffect(() => {
    if (!activeExam) {
      setExamDisplaySec(0);
      return;
    }
    if (activeExam.isPaused) {
      setExamDisplaySec(activeExam.pausedRemainingSec ?? 0);
      return;
    }
    if (activeExam.phase === 'finished') {
      setExamDisplaySec(0);
      return;
    }

    const interval = window.setInterval(() => {
      const now = Date.now();
      const fired = activeExam.firedCheckpoints;
      const fire = (key: string, msg: string, soundFn: () => void) => {
        if (!fired.has(key)) {
          fired.add(key);
          setExamLogBanner(msg);
          if (activeExam.alarmEnabled) triggerExamAlarmCue(soundFn);
        }
      };

      if (activeExam.phase === 'waiting_seating' && activeExam.seatingTimestampMs) {
        const diffSec = Math.ceil((activeExam.seatingTimestampMs - now) / 1000);
        if (diffSec <= 300 && diffSec > 0) {
          fire(
            'pre-start-5m',
            'Warning: 5 minutes remaining before exam begins.',
            playPreStartWarningAlarm
          );
        }
        if (diffSec <= 0) {
          if (activeExam.readingSec > 0) {
            fire(
              'reading-start',
              'Reading Time Started — Review your question paper.',
              playPhaseStartBell
            );
            setActiveExam((prev) =>
              prev
                ? {
                    ...prev,
                    phase: 'reading',
                    phaseStartMs: now,
                  }
                : null
            );
          } else {
            fire(
              'writing-start',
              'Writing Time Started — Begin answering.',
              playPhaseStartBell
            );
            setActiveExam((prev) =>
              prev
                ? {
                    ...prev,
                    phase: 'writing',
                    phaseStartMs: now,
                  }
                : null
            );
          }
          return;
        }
        setExamDisplaySec(diffSec);
        return;
      }

      if (activeExam.phase === 'reading') {
        const elapsedSec = Math.floor((now - activeExam.phaseStartMs) / 1000);
        const remaining = activeExam.readingSec - elapsedSec;

        if (activeExam.hourlyAlarm && elapsedSec > 0) {
          const hourIndex = Math.floor(elapsedSec / 3600);
          if (hourIndex >= 1 && elapsedSec < activeExam.readingSec) {
            fire(
              `read-hr-${hourIndex}`,
              `Reading Time: ${hourIndex} hour elapsed.`,
              playHourlyIntervalChime
            );
          }
        }

        if (remaining <= 0) {
          fire(
            'writing-start',
            'Reading Time Ended · Writing Time Started!',
            playPhaseStartBell
          );
          setActiveExam((prev) =>
            prev
              ? {
                  ...prev,
                  phase: 'writing',
                  phaseStartMs: now,
                }
              : null
          );
          return;
        }
        setExamDisplaySec(remaining);
        return;
      }

      if (activeExam.phase === 'writing') {
        const elapsedSec = Math.floor((now - activeExam.phaseStartMs) / 1000);
        const remaining = activeExam.writingSec - elapsedSec;

        if (activeExam.hourlyAlarm && elapsedSec > 0) {
          const hourIndex = Math.floor(elapsedSec / 3600);
          if (hourIndex >= 1 && elapsedSec < activeExam.writingSec) {
            fire(
              `write-hr-${hourIndex}`,
              `Writing Time: ${hourIndex} hour elapsed.`,
              playHourlyIntervalChime
            );
          }
        }

        if (remaining <= 300 && remaining > 0 && activeExam.writingSec > 300) {
          fire(
            'write-5m-warn',
            'Warning: 5 minutes remaining before writing ends!',
            playFiveMinWarningAlarm
          );
        }

        if (remaining <= 0) {
          fire('exam-end', 'Exam Concluded — Pens Down!', playExamEndBell);
          setExamDisplaySec(0);
          setActiveExam((prev) => (prev ? { ...prev, phase: 'finished' } : null));
          const durationSeconds = activeExam.readingSec + activeExam.writingSec;
          const label = `${activeExam.examLabel}: ${activeExam.subject}`;
          if (isGuest) {
            guestCreateStudyLog({ mode: 'test_timer', label, durationSeconds });
            onRefresh();
          } else {
            apiFetch<{ log: StudyLogItem; pointsAwarded?: number }>('/api/study-logs', {
              method: 'POST',
              body: JSON.stringify({
                mode: 'test_timer',
                label,
                durationSeconds,
              }),
            }).then(async (res) => {
              if (res?.pointsAwarded && res.pointsAwarded > 0) {
                setExamLogBanner(
                  `Exam Concluded — +${res.pointsAwarded} points awarded (+${examTimer30MinPts} pts per 30 mins of exam timer)!`
                );
              }
              await Promise.all([onRefresh(), refreshProfile()]);
            });
          }
          return;
        }

        setExamDisplaySec(remaining);
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [activeExam, examTimer30MinPts, isGuest, onRefresh, refreshProfile, triggerExamAlarmCue]);

  const startExamSession = (params: {
    id?: number;
    subject: string;
    paperName: string;
    examLabel: string;
    readingMin: number;
    writingMin: number;
    seatingIso: string;
    alarm: boolean;
    hourly: boolean;
    immediate: boolean;
  }) => {
    const now = Date.now();
    const seatingMs =
      !params.immediate && params.seatingIso
        ? new Date(params.seatingIso).getTime()
        : null;
    const isFutureSeating = seatingMs !== null && seatingMs > now;

    const initialPhase: ActiveExamSession['phase'] = isFutureSeating
      ? 'waiting_seating'
      : params.readingMin > 0
        ? 'reading'
        : 'writing';

    if (params.alarm && !isFutureSeating) {
      triggerExamAlarmCue(playPhaseStartBell);
    }

    setExamLogBanner(
      isFutureSeating
        ? `Scheduled for seating at ${params.seatingIso.replace('T', ' ')}`
        : params.readingMin > 0
          ? 'Reading Time Started.'
          : 'Writing Time Started.'
    );

    setActiveExam({
      id: params.id,
      subject: params.subject,
      paperName: params.paperName,
      examLabel: params.examLabel,
      readingSec: params.readingMin * 60,
      writingSec: params.writingMin * 60,
      seatingTimestampMs: isFutureSeating ? seatingMs : null,
      alarmEnabled: params.alarm,
      hourlyAlarm: params.hourly,
      phase: initialPhase,
      phaseStartMs: now,
      pausedRemainingSec: null,
      isPaused: false,
      firedCheckpoints: new Set(),
    });

    if (!isFutureSeating) {
      setTimeout(() => enterExamFullscreen(), 50);
    }
  };

  const handleScheduleOrStartExam = async (mode: 'start_now' | 'schedule') => {
    const resolvedLabel =
      examType === 'Other' ? customExamType.trim() || 'Other Exam' : examType;
    const cleanSubject = subject.trim() || 'General';
    const cleanPaper = paperName.trim() || `${cleanSubject} ${resolvedLabel}`;

    const nowDate = new Date();
    const fallbackIso = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(nowDate.getDate()).padStart(2, '0')}`;
    const fallbackTime = `${String(nowDate.getHours()).padStart(2, '0')}:${String(
      nowDate.getMinutes()
    ).padStart(2, '0')}`;

    const seatIsoDate = seatingTime && seatingTime.includes('T') ? seatingTime.slice(0, 10) : fallbackIso;
    const seatTime = seatingTime && seatingTime.includes('T') ? seatingTime.slice(11, 16) : fallbackTime;
    const formattedDate = isoToDdMmYyyy(seatIsoDate) || isoToDdMmYyyy(fallbackIso);

    const existingLedger = armedLedgerExamId
      ? ledgerExamQueue.find((item) => item.id === armedLedgerExamId)
      : undefined;

    const typeBoard = existingLedger?.typeBoard || mapTimerExamTypeToBoard(examType, customExamType);
    const subjectList = cleanSubject
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const finalSubjects = subjectList.length > 0 ? subjectList : ['General'];

    const examId = existingLedger?.id || `ex-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const code =
      existingLedger?.code ||
      generateExamCode({
        typeBoard,
        typeScope: 'MODULE',
        classes: existingLedger?.class || ['11'],
        subjects: finalSubjects,
        date: formattedDate,
        time: seatTime || '09:00',
        writingTime: Math.max(1, Number(writingMinutes || 180)),
        statusMode: 'ONLINE',
        syllabusCount: (existingLedger?.syllabus || []).length || 1,
        existingCodes: ledgerExamQueue.map((item) => item.code),
      });

    const syncedRecord = await upsertSyncedExamRecord({
      ...(existingLedger || {}),
      id: examId,
      name: cleanPaper,
      code,
      class: existingLedger?.class || ['11'],
      typeBoard,
      typeScope: existingLedger?.typeScope || 'MODULE',
      subject: finalSubjects,
      date: formattedDate,
      time: seatTime || '09:00',
      readingTime: Math.max(0, Number(readingMinutes || 0)),
      writingTime: Math.max(1, Number(writingMinutes || 1)),
      statusPhase: existingLedger?.statusPhase === 'DONE' ? 'UPCOMING' : existingLedger?.statusPhase || 'UPCOMING',
      statusMode: 'ONLINE',
      centre: existingLedger?.centre || 'Online Proctored Portal',
      fullMarks: existingLedger?.fullMarks ?? null,
      marksScored: existingLedger?.marksScored ?? null,
      syllabus: existingLedger?.syllabus || [],
      reminderMinutesBefore: existingLedger?.reminderMinutesBefore ?? 60,
      notes: existingLedger?.notes || '',
    });

    await idbSaveExam(syncedRecord as unknown as ExamRecord);
    setArmedLedgerExamId(syncedRecord.id);

    startExamSession({
      subject: cleanSubject,
      paperName: cleanPaper,
      examLabel: resolvedLabel,
      readingMin: syncedRecord.readingTime,
      writingMin: syncedRecord.writingTime,
      seatingIso: seatingTime,
      alarm: alarmEnabled,
      hourly: hourlyAlarm,
      immediate: mode === 'start_now',
    });
  };

  const handleConfirmDeleteExam = async () => {
    if (deleteLedgerTarget) {
      await deleteSyncedExamRecord(deleteLedgerTarget.id);
      await idbDeleteExam(deleteLedgerTarget.id);
      if (armedLedgerExamId === deleteLedgerTarget.id) {
        setArmedLedgerExamId(null);
      }
      setDeleteLedgerTarget(null);
      return;
    }
    if (!deleteExamTarget) return;
    if (isGuest) {
      guestDeleteExam(deleteExamTarget.id);
    } else {
      await apiFetch(`/api/exams/${deleteExamTarget.id}`, { method: 'DELETE' });
    }
    setDeleteExamTarget(null);
    await onRefresh();
  };

  const resolveTimerExamType = useCallback(
    (rawType: string, rawCustom: string): { examType: (typeof EXAM_TYPES)[number]; custom: string } => {
      const normalized = String(rawType || '').trim();
      if (normalized === 'JEE Advanced') {
        return { examType: 'JEE ADV', custom: '' };
      }
      const exact = EXAM_TYPES.find((t) => t.toLowerCase() === normalized.toLowerCase());
      if (exact && exact !== 'Other') {
        return { examType: exact, custom: '' };
      }
      return {
        examType: 'Other',
        custom: rawCustom.trim() || normalized || 'Mock Exam',
      };
    },
    []
  );

  const applyArmedPreset = useCallback(
    (preset: ArmedOnlineExamTimerPreset) => {
      const mapped = resolveTimerExamType(preset.examType, preset.customExamType);
      setArmedLedgerExamId(preset.examId || null);
      setSubject(preset.subject || 'General');
      setPaperName(preset.paperName || '');
      setExamType(mapped.examType);
      setCustomExamType(mapped.custom);
      setReadingMinutes(Math.max(0, Number(preset.readingMinutes || 15)));
      setWritingMinutes(Math.max(1, Number(preset.writingMinutes || 180)));
      setSeatingTime(preset.seatingTime || '');
      setActiveTab('test');
      setArmedBanner(
        `Prepared Online Exam Timer for "${preset.paperName}" (${preset.readingMinutes}m read + ${preset.writingMinutes}m write${
          preset.seatingTime ? ` · Seating ${preset.seatingTime.replace('T', ' ')}` : ''
        }). Kept ready to launch.`
      );
      if (preset.autoStart) {
        const resolvedLabel =
          mapped.examType === 'Other' ? mapped.custom || 'Other Exam' : mapped.examType;
        startExamSession({
          subject: preset.subject || 'General',
          paperName: preset.paperName || '',
          examLabel: resolvedLabel,
          readingMin: Math.max(0, Number(preset.readingMinutes || 15)),
          writingMin: Math.max(1, Number(preset.writingMinutes || 180)),
          seatingIso: '',
          alarm: alarmEnabled,
          hourly: hourlyAlarm,
          immediate: true,
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [alarmEnabled, hourlyAlarm, resolveTimerExamType]
  );

  useEffect(() => {
    const initial = consumeArmedOnlineExamTimer();
    if (initial) {
      applyArmedPreset(initial);
    }
    const onArmed = (e: Event) => {
      const detail = (e as CustomEvent<ArmedOnlineExamTimerPreset>).detail;
      if (detail) {
        consumeArmedOnlineExamTimer();
        applyArmedPreset(detail);
      }
    };
    const syncQueue = () => setLedgerExamQueue(readCachedExamLedgerRecords());
    window.addEventListener(EXAM_LEDGER_TIMER_ARMED_EVENT, onArmed);
    window.addEventListener(EXAM_LEDGER_UPDATED_EVENT, syncQueue);
    void fetchCanonicalLedgerExams().then((fresh) => {
      if (fresh) setLedgerExamQueue(fresh);
    });
    return () => {
      window.removeEventListener(EXAM_LEDGER_TIMER_ARMED_EVENT, onArmed);
      window.removeEventListener(EXAM_LEDGER_UPDATED_EVENT, syncQueue);
    };
  }, [applyArmedPreset]);

  // --- BASIC TIMER ENGINE (wall-clock persisted) ---
  useEffect(() => {
    const basicPayload = {
      label: basicLabel,
      hours: basicHours,
      minutes: basicMinutes,
      seconds: basicSeconds,
      wakeLock: basicWakeLock,
      running: basicRunning,
      targetEndMs: basicTargetEndMs,
      remainingSec: basicRemainingSec,
    };
    try {
      localStorage.setItem(BASIC_PERSIST_KEY, JSON.stringify(basicPayload));
    } catch {
      // ignore
    }
    saveWorkspaceStateToDb(userKey, 'timer_basic', basicPayload, { isGuest });
  }, [
    basicLabel,
    basicHours,
    basicMinutes,
    basicSeconds,
    basicWakeLock,
    basicRunning,
    basicTargetEndMs,
    basicRemainingSec,
    userKey,
    isGuest,
  ]);

  useEffect(() => {
    if (!basicRunning || !basicTargetEndMs) return;
    const id = window.setInterval(() => {
      const rem = Math.ceil((basicTargetEndMs - Date.now()) / 1000);
      if (rem <= 0) {
        setBasicRunning(false);
        setBasicTargetEndMs(null);
        setBasicRemainingSec(0);
        if (!isGlobalExamLockActive()) {
          playBasicTimerChime();
        }
        const payload = {
          mode: 'basic_timer',
          label: basicLabel || 'Study Timer',
          durationSeconds: basicConfiguredTotalSec,
        };
        if (isGuest) {
          guestCreateStudyLog(payload);
          onRefresh();
        } else {
          apiFetch('/api/study-logs', {
            method: 'POST',
            body: JSON.stringify(payload),
          }).then(() => onRefresh());
        }
      } else {
        setBasicRemainingSec(rem);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [basicRunning, basicTargetEndMs, basicLabel, basicConfiguredTotalSec, isGuest, onRefresh]);

  // --- MICROSECOND STOPWATCH ENGINE (wall-clock persisted) ---
  useEffect(() => {
    const swPayload = {
      running: swRunning,
      startWallMs: swStartWallMsRef.current,
      accumulatedUs: swAccumulatedUsRef.current,
      laps,
    };
    try {
      localStorage.setItem(SW_PERSIST_KEY, JSON.stringify(swPayload));
    } catch {
      // ignore
    }
    saveWorkspaceStateToDb(userKey, 'timer_stopwatch', swPayload, { isGuest });
  }, [swRunning, laps, userKey, isGuest]);

  useEffect(() => {
    if (!swRunning) {
      if (swRafRef.current) cancelAnimationFrame(swRafRef.current);
      return;
    }
    swStartPerfRef.current = performance.now();
    const baseUs = swAccumulatedUsRef.current;

    const tick = () => {
      const nowPerf = performance.now();
      const deltaUs = (nowPerf - swStartPerfRef.current) * 1000;
      setSwElapsedUs(baseUs + deltaUs);
      swRafRef.current = requestAnimationFrame(tick);
    };
    swRafRef.current = requestAnimationFrame(tick);

    return () => {
      if (swRafRef.current) cancelAnimationFrame(swRafRef.current);
    };
  }, [swRunning]);

  const handleSwToggle = () => {
    if (swRunning) {
      const nowPerf = performance.now();
      const total = swAccumulatedUsRef.current + (nowPerf - swStartPerfRef.current) * 1000;
      swAccumulatedUsRef.current = total;
      setSwElapsedUs(total);
      setSwRunning(false);
    } else {
      swStartWallMsRef.current = Date.now();
      swStartPerfRef.current = performance.now();
      setSwRunning(true);
    }
  };

  const handleSwReset = () => {
    setSwRunning(false);
    swAccumulatedUsRef.current = 0;
    setSwElapsedUs(0);
    setLaps([]);
    try {
      localStorage.removeItem(SW_PERSIST_KEY);
    } catch {
      // ignore
    }
    saveWorkspaceStateToDb(userKey, 'timer_stopwatch', null, { isGuest });
  };

  const handleSwLap = () => {
    const rawUs = swRunning
      ? swAccumulatedUsRef.current + (performance.now() - swStartPerfRef.current) * 1000
      : swElapsedUs;
    const currentUs = quantizeUsToLeastCount(rawUs, getEffectiveStopwatchLeastCountUs(stopwatchPrefs));
    const prevTotal = laps[0]?.totalUs ?? 0;
    setLaps((prev) => [
      {
        index: prev.length + 1,
        totalUs: currentUs,
        splitUs: Math.max(0, currentUs - prevTotal),
      },
      ...prev,
    ]);
  };

  const handleSaveStopwatchSession = async () => {
    const secs = Math.round(swElapsedUs / 1_000_000);
    if (secs <= 0) return;
    const payload = {
      mode: 'stopwatch',
      label: `Stopwatch (${laps.length} laps)`,
      durationSeconds: secs,
    };
    if (isGuest) {
      guestCreateStudyLog(payload);
    } else {
      await apiFetch('/api/study-logs', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    await onRefresh();
  };

  // --- PRO STUDY TIME LOGGER HANDLERS ---
  const handlePunchIn = () => {
    const now = Date.now();
    setPunchInMs(now);
    setLoggerMsg(`Punched IN at ${new Date(now).toLocaleTimeString()} (persists across page closes).`);
    try {
      localStorage.setItem(STUDY_PUNCH_KEY, String(now));
    } catch {
      // ignore
    }
    saveWorkspaceStateToDb(userKey, 'timer_study_punch', String(now), { isGuest });
  };

  const computeAndLogStudyHours = async (inMs: number, outMs: number) => {
    if (!Number.isFinite(inMs) || !Number.isFinite(outMs) || outMs <= inMs) {
      setLoggerMsg('Out time must be after In time.');
      return;
    }
    const grossMin = (outMs - inMs) / 60000;
    const sleepMin = Math.max(0, Number(sleepMinutesInput) || 0);
    const activeBeforeDeductionMin = Math.max(0, grossMin - sleepMin);
    const netStudyMin = activeBeforeDeductionMin * 0.975; // Total - 2.5%
    const netSeconds = Math.max(1, Math.round(netStudyMin * 60));

    setLoggerBusy(true);
    try {
      await apiFetch('/api/study-logs', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'study_logger',
          label: `${loggerLabel.trim() || 'Study Session'} (Gross ${grossMin.toFixed(
            0
          )}m, Sleep ${sleepMin}m, -2.5% = ${netStudyMin.toFixed(1)}m)`,
          durationSeconds: netSeconds,
        }),
      });
      setPunchInMs(null);
      try {
        localStorage.removeItem(STUDY_PUNCH_KEY);
      } catch {
        // ignore
      }
      saveWorkspaceStateToDb(userKey, 'timer_study_punch', null, { isGuest });
      setManualInTime('');
      setManualOutTime('');
      setLoggerMsg(
        `Logged ${netStudyMin.toFixed(1)} net study mins (${(netStudyMin / 60).toFixed(
          2
        )} hrs) after ${sleepMin}m sleep & 2.5% deduction.`
      );
      await onRefresh();
    } catch (err) {
      setLoggerMsg(err instanceof Error ? err.message : 'Failed to log study hours');
    } finally {
      setLoggerBusy(false);
    }
  };

  const swEffectiveLeastCountUs = getEffectiveStopwatchLeastCountUs(stopwatchPrefs);
  const swQuantizedElapsedUs = quantizeUsToLeastCount(
    swElapsedUs,
    swEffectiveLeastCountUs
  );
  const swFormatted = formatMicrosecondStopwatch(swQuantizedElapsedUs);

  const handleCreateCustomCountdown = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cdTitle.trim() || !cdDate) return;
    setCdBusy(true);
    setCdFeedback(null);
    try {
      if (isGuest) {
        const created = guestCreateCountdown({
          title: cdTitle.trim(),
          category: cdCategory.trim() || 'Personal Exam',
          targetDate: cdDate,
          targetTime: cdTime.trim(),
        });
        setPinState(toggleCountdownPin(userKey, created, false));
      } else {
        const created = await apiFetch<ExamCountdownItem>('/api/countdowns', {
          method: 'POST',
          body: JSON.stringify({
            title: cdTitle.trim(),
            category: cdCategory.trim() || 'Personal Exam',
            targetDate: cdDate,
            targetTime: cdTime.trim(),
          }),
        });
        setPinState(toggleCountdownPin(userKey, created, false));
      }
      setCdTitle('');
      setCdCategory('');
      setCdDate('');
      setCdTime('');
      setCdFeedback('Custom countdown saved and pinned to your Dashboard.');
      await onRefresh();
    } catch (err) {
      setCdFeedback(err instanceof Error ? err.message : 'Unable to create countdown');
    } finally {
      setCdBusy(false);
    }
  };

  const handleDeleteCustomCountdown = async (item: ExamCountdownItem) => {
    setCdFeedback(null);
    try {
      if (isGuest || item.id < 0) {
        guestDeleteCountdown(item.id);
      } else {
        await apiFetch(`/api/countdowns/${item.id}`, { method: 'DELETE' });
      }
      await onRefresh();
    } catch (err) {
      setCdFeedback(err instanceof Error ? err.message : 'Unable to delete countdown');
    }
  };

  const adminCountdowns = useMemo(
    () => countdowns.filter((c) => c.scope === 'admin'),
    [countdowns]
  );
  const customCountdowns = useMemo(
    () => countdowns.filter((c) => c.scope !== 'admin'),
    [countdowns]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Timers &amp; Exam Countdowns
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Specialized exam timers with audio checkpoints, official &amp; custom exam countdowns, study timers, and microsecond stopwatch.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 w-fit">
          {(
            [
              { id: 'test', label: 'Test Timers' },
              { id: 'countdowns', label: 'Exam Countdowns' },
              { id: 'basic', label: 'Basic Timers' },
              { id: 'stopwatch', label: 'Stopwatch (µs)' },
              { id: 'study-logger', label: 'Study Time Logger (Pro)' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setAppSubView('timers', t.id, { triggerAction: false });
              }}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB: EXAM COUNTDOWNS */}
      {activeTab === 'countdowns' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="asan-card-hover lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 h-fit">
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <Timer className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Create Custom Exam Countdown
              </h2>
            </div>

            <form onSubmit={handleCreateCustomCountdown} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Exam / Milestone Name
                </label>
                <input
                  type="text"
                  required
                  value={cdTitle}
                  onChange={(e) => setCdTitle(e.target.value)}
                  placeholder="e.g., Physics Pre-Board or JEE Mock Target"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Category (Optional)
                </label>
                <input
                  type="text"
                  value={cdCategory}
                  onChange={(e) => setCdCategory(e.target.value)}
                  placeholder="e.g., Board Exam, Mock Test, Viva"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Target Date
                  </label>
                  <input
                    type="date"
                    required
                    value={cdDate}
                    onChange={(e) => setCdDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Time (Optional)
                  </label>
                  <input
                    type="time"
                    value={cdTime}
                    onChange={(e) => setCdTime(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {cdFeedback && (
                <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 px-3 py-2 text-xs text-blue-800 dark:text-blue-200">
                  {cdFeedback}
                </div>
              )}

              <button
                type="submit"
                disabled={cdBusy}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {cdBusy ? 'Saving...' : 'Create & Pin Countdown'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-6">
            {/* Top-Level Admin Exams */}
            <div className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Top-Level Upcoming Exams (Admin Curated)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pin or unpin major national and board exam countdowns directly to your Dashboard.
                </p>
              </div>

              {adminCountdowns.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No top-level exams published by Admin yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {adminCountdowns.map((item) => {
                    const rem = getCountdownRemaining(item, countdownNowMs);
                    const pinned = isCountdownPinned(item, pinState);
                    return (
                      <div
                        key={item.id}
                        className="asan-card-hover flex flex-col gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                            {item.category}
                          </div>
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {item.title}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {item.targetDate}
                            {item.targetTime ? ` at ${item.targetTime}` : ''}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                          <div className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                            {rem.expired
                              ? 'Reached'
                              : `${rem.days}d ${String(rem.hours).padStart(2, '0')}h ${String(
                                  rem.minutes
                                ).padStart(2, '0')}m ${String(rem.seconds).padStart(2, '0')}s`}
                          </div>
                          <button
                            type="button"
                            onClick={() => setPinState(toggleCountdownPin(userKey, item, pinned))}
                            className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                              pinned
                                ? 'border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                            }`}
                          >
                            {pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                            {pinned ? 'Pinned' : 'Pin'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Personal Custom Countdowns */}
            <div className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                My Custom Countdowns ({customCountdowns.length})
              </h3>
              {customCountdowns.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Create your own custom exam or deadline countdown on the left.
                </p>
              ) : (
                <div className="space-y-3">
                  {customCountdowns.map((item) => {
                    const rem = getCountdownRemaining(item, countdownNowMs);
                    const pinned = isCountdownPinned(item, pinState);
                    return (
                      <div
                        key={item.id}
                        className="asan-card-hover flex flex-col gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            {item.category}
                          </div>
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {item.title}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {item.targetDate}
                            {item.targetTime ? ` at ${item.targetTime}` : ' (Date only)'}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <div className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums mr-1">
                            {rem.expired
                              ? 'Reached'
                              : `${rem.days}d ${String(rem.hours).padStart(2, '0')}h ${String(
                                  rem.minutes
                                ).padStart(2, '0')}m ${String(rem.seconds).padStart(2, '0')}s`}
                          </div>
                          <button
                            type="button"
                            onClick={() => setPinState(toggleCountdownPin(userKey, item, pinned))}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                              pinned
                                ? 'border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                            }`}
                          >
                            {pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                            {pinned ? 'Pinned' : 'Pin'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCustomCountdown(item)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-600"
                            aria-label={`Delete ${item.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Online Exam Timer Queue (Synced from Exam Tracker) */}
            <div className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Online Exam Timer Queue (Synced from Exam Tracker)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Prepare upcoming exams in advance and keep reading/writing timers ready at seating time.
                  </p>
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {ledgerExamQueue.filter((e) => e.statusPhase !== 'DONE').length} pending
                </span>
              </div>

              {ledgerExamQueue.filter((e) => e.statusPhase !== 'DONE').length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No upcoming or pending Exam Tracker exams synced yet. Add exams in Exam Tracker or click Prepare Online Timer from Calendar.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {ledgerExamQueue
                    .filter((e) => e.statusPhase !== 'DONE')
                    .slice(0, 6)
                    .map((item) => {
                      const preset = buildTimerPresetFromSyncedExam(item, false);
                      return (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {item.name}
                              </span>
                              <span className="font-mono text-[11px] text-blue-600 dark:text-blue-400 tabular-nums">
                                {item.code}
                              </span>
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              {item.typeBoard} · {item.date} {item.time ? `at ${item.time}` : ''} · Read{' '}
                              {item.readingTime}m / Write {item.writingTime}m · {item.statusMode}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => applyArmedPreset(preset)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                            >
                              <CalendarClock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                              Prepare &amp; Keep Ready
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                applyArmedPreset({
                                  ...preset,
                                  autoStart: true,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                            >
                              <Play className="h-3.5 w-3.5" />
                              Start Exam Now
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: TEST TIMERS */}
      {activeTab === 'test' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Exam Configuration Form */}
          <div className="asan-card-hover lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Configure Specialized Exam Timer
            </h2>

            {armedBanner && (
              <div className="flex items-start justify-between gap-2 rounded-lg border border-blue-200 dark:border-blue-800/80 bg-blue-50/70 dark:bg-blue-950/40 px-3 py-2 text-xs text-blue-800 dark:text-blue-200">
                <span>{armedBanner}</span>
                <button
                  type="button"
                  onClick={() => setArmedBanner(null)}
                  className="text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Subject
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Physics"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Paper Name (Optional)
                </label>
                <input
                  type="text"
                  value={paperName}
                  onChange={(e) => setPaperName(e.target.value)}
                  placeholder="e.g., Paper 1 Set A"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Exam Type
                </label>
                <select
                  value={examType}
                  onChange={(e) =>
                    setExamType(e.target.value as (typeof EXAM_TYPES)[number])
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                >
                  {EXAM_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              {examType === 'Other' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Type Name
                  </label>
                  <input
                    type="text"
                    value={customExamType}
                    onChange={(e) => setCustomExamType(e.target.value)}
                    placeholder="Enter exam name..."
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Seating Time (Optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={seatingTime}
                    onChange={(e) => setSeatingTime(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                </div>
              )}
            </div>

            {examType === 'Other' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Seating Time (Optional — Schedules Exam)
                </label>
                <input
                  type="datetime-local"
                  value={seatingTime}
                  onChange={(e) => setSeatingTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Reading Time (Minutes)
                </label>
                <input
                  type="number"
                  min={0}
                  max={240}
                  value={readingMinutes}
                  onChange={(e) => setReadingMinutes(Math.max(0, Number(e.target.value)))}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Writing Time (Minutes)
                </label>
                <input
                  type="number"
                  min={1}
                  max={600}
                  value={writingMinutes}
                  onChange={(e) => setWritingMinutes(Math.max(1, Number(e.target.value)))}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-3">
              <label className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <span className="flex items-center gap-2">
                  <Bell className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  Enable Time Lapse Exam Alarms
                </span>
                <input
                  type="checkbox"
                  checked={alarmEnabled}
                  onChange={(e) => setAlarmEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
              </label>
              <label className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <span>Hourly Interval Alarm (if interval &gt; 1 hr)</span>
                <input
                  type="checkbox"
                  checked={hourlyAlarm}
                  onChange={(e) => setHourlyAlarm(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
              </label>
              <label className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <span className="flex items-center gap-2">
                  <Monitor className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Prevent Screen Sleep During Exam (Wake Lock)
                </span>
                <input
                  type="checkbox"
                  checked={examWakeLock}
                  onChange={(e) => setExamWakeLock(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
              </label>

              {/* Alarm Sound Preset & Custom Sound Selection */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    Exam Alarm Sound
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (testSoundPlaying) {
                        stopActiveTestAlarm();
                        setTestSoundPlaying(false);
                      } else {
                        setTestSoundPlaying(true);
                        void playSelectedTestAlarm({
                          soundId: testAlarmSound,
                          userKey,
                          customPersistSeconds: customAlarmPersistSec,
                          onEnded: () => setTestSoundPlaying(false),
                        });
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      testSoundPlaying
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'bg-blue-50 dark:bg-cyan-950/60 border border-blue-200 dark:border-cyan-700 text-blue-700 dark:text-cyan-300 hover:bg-blue-100'
                    }`}
                  >
                    {testSoundPlaying ? (
                      <>
                        <Square className="h-3 w-3" />
                        Stop Sound
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" />
                        Test Play Sound
                      </>
                    )}
                  </button>
                </div>

                <select
                  value={testAlarmSound}
                  onChange={(e) => {
                    stopActiveTestAlarm();
                    setTestSoundPlaying(false);
                    setAlarmUploadStatus(null);
                    setTestAlarmSound(e.target.value as TestAlarmPresetId);
                  }}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                >
                  {TEST_ALARM_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {TEST_ALARM_PRESETS.find((p) => p.id === testAlarmSound)?.description}
                </p>

                {testAlarmSound === 'custom' && (
                  <div className="space-y-2.5 border-t border-slate-200/80 dark:border-slate-700 pt-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">
                        <Upload className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
                        {customAlarmMeta ? 'Replace Custom Audio' : 'Upload Custom Audio'}
                        <input
                          type="file"
                          accept="audio/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            setAlarmUploadStatus(null);
                            void saveCustomAlarmAudio(userKey, file)
                              .then((meta) => {
                                setCustomAlarmMeta(meta);
                                setAlarmUploadStatus(`Saved "${meta.name}" locally for alarms.`);
                              })
                              .catch(() => {
                                setAlarmUploadStatus('Could not store audio file in browser storage.');
                              });
                          }}
                        />
                      </label>
                      {customAlarmMeta && (
                        <button
                          type="button"
                          onClick={() => {
                            stopActiveTestAlarm();
                            setTestSoundPlaying(false);
                            void clearCustomAlarmAudio(userKey).then(() => {
                              setCustomAlarmMeta(null);
                              setAlarmUploadStatus('Removed custom alarm audio.');
                            });
                          }}
                          className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline"
                        >
                          Remove File
                        </button>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-600 dark:text-slate-300">
                      {customAlarmMeta ? (
                        <span>
                          Loaded: <strong>{customAlarmMeta.name}</strong>
                        </span>
                      ) : (
                        <span className="text-amber-700 dark:text-amber-400">
                          No custom audio uploaded yet (defaults to Classic Exam Bell until uploaded).
                        </span>
                      )}
                    </div>

                    <label className="flex items-center justify-between gap-3 text-[11px] font-medium text-slate-700 dark:text-slate-200">
                      <span>Custom Sound Persist Duration (Seconds)</span>
                      <input
                        type="number"
                        min={1}
                        max={300}
                        value={customAlarmPersistSec}
                        onChange={(e) =>
                          setCustomAlarmPersistSec(
                            Math.max(1, Math.min(300, Math.round(Number(e.target.value) || 1)))
                          )
                        }
                        className="w-20 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none"
                      />
                    </label>
                    {alarmUploadStatus && (
                      <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        {alarmUploadStatus}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3 space-y-1">
              <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                Automated Alarm Checkpoints:
              </div>
              {checkpointPreview.map((cp, idx) => (
                <div key={idx} className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                  · {cp}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleScheduleOrStartExam('start_now')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
              >
                <Play className="h-4 w-4" />
                Start Exam Now
              </button>
              {seatingTime && (
                <button
                  type="button"
                  onClick={() => handleScheduleOrStartExam('schedule')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
                >
                  <CalendarClock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  Schedule Seating
                </button>
              )}
            </div>
          </div>

          {/* Right Column: Live Exam Console + Scheduled Queue */}
          <div className="lg:col-span-7 space-y-6">
            <div
              ref={examConsoleRef}
              className="asan-card-hover rounded-xl border border-slate-800 bg-slate-900 p-8 text-white flex flex-col justify-center"
            >
              {!activeExam ? (
                <div className="py-10 text-center space-y-2">
                  <div className="text-xs font-medium text-slate-400">
                    Exam Timer Ready (Fullscreen Exam Mode &amp; Persistent Clock)
                  </div>
                  <div className="font-mono text-5xl font-bold tracking-tight text-slate-200 tabular-nums">
                    {formatHMS((readingMinutes + writingMinutes) * 60)}
                  </div>
                  <p className="text-xs text-slate-400">
                    Runs continuously even if closed. Active exams enter fullscreen &amp; pause if exited.
                  </p>
                  {examWakeLock && (
                    <p className="text-[11px] text-emerald-400">
                      Screen Wake Lock enabled during active exam phases
                    </p>
                  )}
                  <p className="pt-2 text-[11px] text-amber-300/90 tabular-nums">
                    Signed-in users earn +{examTimer30MinPts} points per 30 minutes completed in Exam Timer.
                  </p>
                </div>
              ) : (
                <div className="space-y-6 max-w-2xl w-full mx-auto">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
                    <div>
                      <div className="text-xs font-medium text-blue-400">
                        {activeExam.examLabel} · {activeExam.subject}
                        {activeExam.paperName ? ` · ${activeExam.paperName}` : ''}
                      </div>
                      <div className="mt-1 text-lg font-semibold text-white">
                        {activeExam.phase === 'waiting_seating'
                          ? 'Countdown to Seating / Exam Start'
                          : activeExam.phase === 'reading'
                            ? 'Reading Time Active (Fullscreen)'
                            : activeExam.phase === 'writing'
                              ? 'Writing Time Active (Fullscreen)'
                              : 'Exam Concluded'}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-400 tabular-nums">
                      <span>
                        Read {Math.round(activeExam.readingSec / 60)}m · Write{' '}
                        {Math.round(activeExam.writingSec / 60)}m
                      </span>
                      <button
                        type="button"
                        onClick={enterExamFullscreen}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                      >
                        <Maximize2 className="h-3 w-3" />
                        Fullscreen
                      </button>
                    </div>
                  </div>

                  <div className="py-4 text-center">
                    <div className="font-mono text-6xl font-bold tracking-tight text-white tabular-nums">
                      {formatHMS(examDisplaySec)}
                    </div>
                    {examLogBanner && (
                      <div className="mt-3 text-xs font-medium text-amber-300">
                        {examLogBanner}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3">
                    {activeExam.phase !== 'finished' && (
                      <button
                        type="button"
                        onClick={() => {
                          if (activeExam.isPaused) {
                            enterExamFullscreen();
                          } else {
                            manualEndOrPauseRef.current = true;
                          }
                          setActiveExam((prev) => {
                            if (!prev) return null;
                            if (prev.isPaused) {
                              const totalPhaseSec =
                                prev.phase === 'reading'
                                  ? prev.readingSec
                                  : prev.writingSec;
                              const elapsed =
                                totalPhaseSec - (prev.pausedRemainingSec ?? examDisplaySec);
                              return {
                                ...prev,
                                isPaused: false,
                                phaseStartMs: Date.now() - elapsed * 1000,
                                pausedRemainingSec: null,
                              };
                            }
                            return {
                              ...prev,
                              isPaused: true,
                              pausedRemainingSec: examDisplaySec,
                            };
                          });
                        }}
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
                      >
                        {activeExam.isPaused ? (
                          <>
                            <Play className="h-4 w-4" />
                            Resume
                          </>
                        ) : (
                          <>
                            <Pause className="h-4 w-4" />
                            Pause
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        manualEndOrPauseRef.current = true;
                        if (document.fullscreenElement) {
                          document.exitFullscreen().catch(() => {});
                        }
                        setActiveExam(null);
                        setExamLogBanner(null);
                      }}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700"
                    >
                      <RotateCcw className="h-4 w-4" />
                      End / Reset
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Synced Exam Ledger & Scheduled Timers */}
            <div className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Synced Exam Ledger &amp; Scheduled Timers
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Synchronized live with Exam Tracker, Calendar, and Dashboard.
                  </p>
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {ledgerExamQueue.filter((e) => e.statusPhase !== 'DONE').length} upcoming · {ledgerExamQueue.length} total
                </span>
              </div>

              {ledgerExamQueue.length === 0 && exams.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No scheduled exams yet. Use &ldquo;Schedule Seating&rdquo;, &ldquo;Start Exam Now&rdquo;, or add exams in Exam Tracker.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {[...ledgerExamQueue]
                    .sort((a, b) => {
                      const rank = (p: SyncedExamLedgerItem['statusPhase']) =>
                        p === 'UPCOMING' ? 0 : p === 'MISSED' ? 1 : 2;
                      const diff = rank(a.statusPhase) - rank(b.statusPhase);
                      if (diff !== 0) return diff;
                      const ka = `${ddMmYyyyToIso(a.date)}T${a.time || '09:00'}`;
                      const kb = `${ddMmYyyyToIso(b.date)}T${b.time || '09:00'}`;
                      return ka.localeCompare(kb);
                    })
                    .map((item) => {
                      const preset = buildTimerPresetFromSyncedExam(item, false);
                      return (
                        <div
                          key={item.id}
                          className={`flex flex-wrap items-center justify-between gap-3 py-3 ${
                            armedLedgerExamId === item.id ? 'bg-blue-50/50 dark:bg-blue-950/20 -mx-2 px-2 rounded-lg' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                {item.name}
                              </span>
                              {item.code && (
                                <span className="font-mono text-[11px] text-blue-600 dark:text-blue-400 tabular-nums">
                                  {item.code}
                                </span>
                              )}
                              <span
                                className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded ${
                                  item.statusPhase === 'DONE'
                                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                    : item.statusPhase === 'MISSED'
                                      ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                      : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                                }`}
                              >
                                {item.statusPhase}
                              </span>
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              {item.typeBoard} · {item.subject.join(', ')} · {item.date}{' '}
                              {item.time ? `at ${item.time}` : ''} · Read {item.readingTime}m / Write{' '}
                              {item.writingTime}m
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => applyArmedPreset(preset)}
                              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                            >
                              Prepare Timer
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                applyArmedPreset({
                                  ...preset,
                                  autoStart: true,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                            >
                              <Play className="h-3.5 w-3.5" />
                              Start
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteLedgerTarget(item)}
                              className="rounded p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-600"
                              aria-label={`Delete ${item.name}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                  {exams.map((ex) => {
                    const label =
                      ex.examType === 'Other'
                        ? ex.customExamType || 'Custom Exam'
                        : ex.examType;
                    return (
                      <div
                        key={`legacy-${ex.id}`}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                      >
                        <div>
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {ex.subject} {ex.paperName ? `— ${ex.paperName}` : ''}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {label} · Read {ex.readingMinutes}m / Write {ex.writingMinutes}m
                            {ex.seatingTime ? ` · Seating: ${ex.seatingTime.replace('T', ' ')}` : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              startExamSession({
                                id: ex.id,
                                subject: ex.subject,
                                paperName: ex.paperName,
                                examLabel: label,
                                readingMin: ex.readingMinutes,
                                writingMin: ex.writingMinutes,
                                seatingIso: ex.seatingTime,
                                alarm: ex.alarmEnabled,
                                hourly: ex.hourlyAlarm,
                                immediate: !ex.seatingTime,
                              })
                            }
                            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                          >
                            Load Timer
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteExamTarget(ex)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-600"
                            aria-label="Delete scheduled exam"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BASIC TIMERS */}
      {activeTab === 'basic' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="asan-card-hover lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 flex flex-col items-center justify-center space-y-6">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {[
                { label: 'Pomodoro (25m)', h: 0, m: 25, s: 0 },
                { label: 'Deep Focus (50m)', h: 0, m: 50, s: 0 },
                { label: 'Full Mock (1h 30m)', h: 1, m: 30, s: 0 },
                { label: 'Short Break (5m)', h: 0, m: 5, s: 0 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleSelectBasicPreset(preset)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="font-mono text-6xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
              {formatHMS(basicRemainingSec)}
            </div>

            <div className="w-full max-w-md space-y-3">
              <input
                type="text"
                value={basicLabel}
                onChange={(e) => setBasicLabel(e.target.value)}
                placeholder="Session Label"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />

              <div className="grid grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Hours
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={basicHours}
                    onChange={(e) => {
                      const h = Math.max(0, Math.min(99, Math.floor(Number(e.target.value) || 0)));
                      setBasicRunning(false);
                      setBasicTargetEndMs(null);
                      setBasicHours(h);
                      setBasicRemainingSec(Math.max(1, h * 3600 + basicMinutes * 60 + basicSeconds));
                    }}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Minutes
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={basicMinutes}
                    onChange={(e) => {
                      const m = Math.max(0, Math.min(59, Math.floor(Number(e.target.value) || 0)));
                      setBasicRunning(false);
                      setBasicTargetEndMs(null);
                      setBasicMinutes(m);
                      setBasicRemainingSec(Math.max(1, basicHours * 3600 + m * 60 + basicSeconds));
                    }}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Seconds
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={basicSeconds}
                    onChange={(e) => {
                      const s = Math.max(0, Math.min(59, Math.floor(Number(e.target.value) || 0)));
                      setBasicRunning(false);
                      setBasicTargetEndMs(null);
                      setBasicSeconds(s);
                      setBasicRemainingSec(Math.max(1, basicHours * 3600 + basicMinutes * 60 + s));
                    }}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                </label>
              </div>

              <label className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <span className="flex items-center gap-2">
                  <Monitor className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Prevent Screen Sleep (Wake Lock)
                </span>
                <input
                  type="checkbox"
                  checked={basicWakeLock}
                  onChange={(e) => setBasicWakeLock(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
              </label>
              {basicWakeLock && basicRunning && wakeLockSupported && (
                <p className="text-center text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  {wakeLockActive
                    ? 'Screen Wake Lock active — display will stay awake.'
                    : 'Wake Lock armed for this timer session.'}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleToggleBasicTimer}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
              >
                {basicRunning ? (
                  <>
                    <Pause className="h-4 w-4" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Start
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleResetBasicTimer}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
              <button
                type="button"
                onClick={() => void basicPopout.openExternalPopup()}
                title="Open an always-on-top Picture-in-Picture timer window that floats over other external apps"
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                  basicPopout.externalMode !== 'none'
                    ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-cyan-300 hover:bg-blue-100 dark:hover:bg-blue-900/50'
                }`}
              >
                <PictureInPicture2 className="h-4 w-4" />
                {basicPopout.externalMode !== 'none'
                  ? 'Close External Popup'
                  : 'Pop Out (External Apps)'}
              </button>
              <button
                type="button"
                onClick={() => basicPopout.setInAppPopupOpen((v) => !v)}
                title="Open a draggable, resizable floating popup inside the app"
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                  basicPopout.inAppPopupOpen
                    ? 'border-slate-900 dark:border-cyan-500 bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <Maximize2 className="h-4 w-4" />
                {basicPopout.inAppPopupOpen ? 'Hide Mini Popup' : 'Mini Popup'}
              </button>
            </div>

            {basicPopout.externalMode !== 'none' && (
              <p className="text-center text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {basicPopout.externalMode === 'document-pip'
                  ? 'External Always-on-Top popup is active with live Start/Pause and Reset controls — switch to any external app and keep timing.'
                  : 'External Picture-in-Picture popup is active — drag or resize the floating timer over any external app.'}
              </p>
            )}

            {basicPopout.popupNotice && (
              <div className="w-full max-w-md rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-200 flex items-start justify-between gap-2">
                <span>{basicPopout.popupNotice}</span>
                <button
                  type="button"
                  onClick={() => basicPopout.setPopupNotice(null)}
                  className="font-semibold underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>

          <div className="asan-card-hover lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Recent Study Timer Logs
            </h3>
            {studyLogs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Completed timer and stopwatch sessions will appear here.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {studyLogs.slice(0, 12).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-medium text-slate-800 dark:text-slate-100">
                        {log.label}
                      </div>
                      <div className="text-slate-400 dark:text-slate-500 capitalize">
                        {log.mode.replace('_', ' ')}
                      </div>
                    </div>
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                      {formatHMS(log.durationSeconds)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: MICROSECOND STOPWATCH */}
      {activeTab === 'stopwatch' && (
        <div className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-8">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center">
            <div className="text-xs font-medium text-slate-400">
              High-Precision Microsecond Stopwatch (HH:MM:SS · ms · µs)
            </div>
            <div className="mt-4 flex flex-wrap items-baseline justify-center gap-2 font-mono tabular-nums">
              <span className="text-5xl sm:text-6xl font-bold text-white">
                {swFormatted.hms}
              </span>
              <span className="text-3xl sm:text-4xl font-semibold text-blue-400">
                .{swFormatted.ms}
              </span>
              <span className="text-2xl sm:text-3xl font-medium text-emerald-400">
                .{swFormatted.us}
              </span>
              <span className="ml-1 text-sm text-slate-400">µs</span>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1 font-mono tabular-nums">
                <Gauge className="h-3.5 w-3.5 text-cyan-400" />
                Least Count: {formatLeastCountLabel(swEffectiveLeastCountUs)}
              </span>
              <label className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1 cursor-pointer">
                <Monitor className="h-3.5 w-3.5 text-emerald-400" />
                <span>Prevent Screen Sleep</span>
                <input
                  type="checkbox"
                  checked={swWakeLock}
                  onChange={(e) => setSwWakeLock(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-500 text-blue-500"
                />
              </label>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleSwToggle}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
              >
                {swRunning ? (
                  <>
                    <Pause className="h-4 w-4" />
                    Stop
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Start
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleSwLap}
                disabled={swElapsedUs === 0}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
              >
                <Flag className="h-4 w-4" />
                Lap
              </button>
              <button
                type="button"
                onClick={handleSwReset}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
              <button
                type="button"
                onClick={handleSaveStopwatchSession}
                disabled={swElapsedUs < 1_000_000}
                className="inline-flex items-center gap-2 rounded-lg border border-blue-500/40 bg-blue-950 px-5 py-2.5 text-sm font-medium text-blue-200 hover:bg-blue-900 disabled:opacity-40"
              >
                Log Session
              </button>
            </div>
          </div>

          {laps.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-4 font-medium">Lap</th>
                    <th className="py-2 pr-4 font-medium">Split Time</th>
                    <th className="py-2 font-medium text-right">Total Elapsed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                  {laps.map((lap) => {
                    const split = formatMicrosecondStopwatch(lap.splitUs);
                    const total = formatMicrosecondStopwatch(lap.totalUs);
                    return (
                      <tr key={lap.index}>
                        <td className="py-2.5 pr-4 font-semibold text-slate-700 dark:text-slate-200">
                          Lap {lap.index}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">
                          {split.hms}.{split.ms}.{split.us} µs
                        </td>
                        <td className="py-2.5 text-right text-slate-900 dark:text-slate-100">
                          {total.hms}.{total.ms}.{total.us} µs
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PRO STUDY TIME LOGGER (IN/OUT - 2.5% DEDUCTION + OPTIONAL SLEEP) */}
      {activeTab === 'study-logger' &&
        (!isEffectiveProOrAdmin ? (
          <div className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
            <Lock className="mx-auto h-6 w-6 text-blue-600 dark:text-blue-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Study Time Logger Requires Pro Plan
            </h2>
            <p className="mx-auto max-w-lg text-xs text-slate-600 dark:text-slate-300">
              Track In &amp; Out study punches, optional sleep deductions, and automatic 2.5% break overhead subtraction with Pro (500 pts/month or 5,100 pts/year).
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="asan-card-hover lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
              <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <ClipboardCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Study Time Logger (In / Out · Total − 2.5% − Optional Sleep)
                </h2>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Session Label / Subject
                </label>
                <input
                  type="text"
                  value={loggerLabel}
                  onChange={(e) => setLoggerLabel(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Optional Sleep / Rest Time (Minutes)
                </label>
                <input
                  type="number"
                  min={0}
                  value={sleepMinutesInput}
                  onChange={(e) => setSleepMinutesInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 space-y-3">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Live Punch In / Punch Out (Persists Even If Page Closes)
                </div>
                {punchInMs ? (
                  <div className="space-y-3">
                    <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      Punched IN at:{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {new Date(punchInMs).toLocaleString()}
                      </strong>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={loggerBusy}
                        onClick={() => computeAndLogStudyHours(punchInMs, Date.now())}
                        className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Punch Out &amp; Log (-2.5%)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPunchInMs(null);
                          localStorage.removeItem(STUDY_PUNCH_KEY);
                        }}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-600 dark:text-slate-300"
                      >
                        Cancel Punch
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handlePunchIn}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Punch In Now
                  </button>
                )}
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Or Enter Manual In &amp; Out Window
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400">
                      In Time
                    </label>
                    <input
                      type="datetime-local"
                      value={manualInTime}
                      onChange={(e) => setManualInTime(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400">
                      Out Time
                    </label>
                    <input
                      type="datetime-local"
                      value={manualOutTime}
                      onChange={(e) => setManualOutTime(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loggerBusy || !manualInTime || !manualOutTime}
                  onClick={() =>
                    computeAndLogStudyHours(
                      new Date(manualInTime).getTime(),
                      new Date(manualOutTime).getTime()
                    )
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-50"
                >
                  Calculate &amp; Log (-2.5% Deduction)
                </button>
              </div>

              {loggerMsg && (
                <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 px-3.5 py-2.5 text-xs text-blue-900 dark:text-blue-200">
                  {loggerMsg}
                </div>
              )}
            </div>

            <div className="asan-card-hover lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Logged Study Time History
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Formula: <code className="font-mono">Net Study = (Total − Optional Sleep) × 0.975</code> (−2.5% adjustment).
              </p>
              {studyLogs.filter((l) => l.mode === 'study_logger').length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No study logger entries yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {studyLogs
                    .filter((l) => l.mode === 'study_logger')
                    .map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between gap-3 py-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {log.label}
                          </div>
                          <div className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                            {new Date(log.createdAt).toLocaleString()}
                          </div>
                        </div>
                        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                          {formatHMS(log.durationSeconds)}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        ))}

      {/* Fullscreen Exit Warning Modal */}
      {fullscreenWarningOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-red-200 dark:border-red-900 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Fullscreen Exited — Exam Paused
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Exam conditions require fullscreen mode. Your exam timer has been paused automatically to preserve integrity.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setFullscreenWarningOpen(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Stay Paused
              </button>
              <button
                type="button"
                onClick={() => {
                  setFullscreenWarningOpen(false);
                  enterExamFullscreen();
                  setActiveExam((prev) => {
                    if (!prev || !prev.isPaused) return prev;
                    const totalPhaseSec =
                      prev.phase === 'reading' ? prev.readingSec : prev.writingSec;
                    const elapsed =
                      totalPhaseSec - (prev.pausedRemainingSec ?? examDisplaySec);
                    return {
                      ...prev,
                      isPaused: false,
                      phaseStartMs: Date.now() - elapsed * 1000,
                      pausedRemainingSec: null,
                    };
                  });
                }}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Re-enter Fullscreen &amp; Resume
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteExamTarget || deleteLedgerTarget)}
        title="Delete Scheduled Exam?"
        description={
          deleteLedgerTarget
            ? `Delete "${deleteLedgerTarget.name}" (${deleteLedgerTarget.code || deleteLedgerTarget.typeBoard}) from Exam Ledger & Timers?`
            : `Delete "${deleteExamTarget?.subject}" (${deleteExamTarget?.examType})?`
        }
        confirmLabel="Delete Forever"
        destructive
        onConfirm={handleConfirmDeleteExam}
        onCancel={() => {
          setDeleteExamTarget(null);
          setDeleteLedgerTarget(null);
        }}
      />

      <BasicTimerInAppPopup
        open={basicPopout.inAppPopupOpen}
        label={basicLabel}
        remainingSec={basicRemainingSec}
        totalSec={basicConfiguredTotalSec}
        running={basicRunning}
        externalMode={basicPopout.externalMode}
        formatHMS={formatHMS}
        onToggle={handleToggleBasicTimer}
        onReset={handleResetBasicTimer}
        onSelectPreset={handleSelectBasicPreset}
        onToggleExternalPopup={() => void basicPopout.openExternalPopup()}
        onClose={() => basicPopout.setInAppPopupOpen(false)}
      />
    </div>
  );
};
