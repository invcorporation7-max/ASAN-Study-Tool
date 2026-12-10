export type InsightCategory = 'strategy' | 'wisdom' | 'feature';

export interface LoadingInsight {
  category: InsightCategory;
  kicker: string;
  text: string;
}

const STUDY_STRATEGIES: string[] = [
  'Close your notes and write everything you remember on a blank sheet, then fill gaps.',
  'Review tricky concepts 1 day, 3 days, and 7 days after learning them to lock memory in.',
  'Teach a tough topic aloud in simple words—where you hesitate is exactly what to revise.',
  'Split 50-minute focus blocks with 10-minute breaks instead of cramming without rest.',
  'Mix two or three different problem types in one session so your brain learns to choose methods.',
  'Keep an error log of questions you missed once and re-solve them cold two days later.',
  'Pair written definitions with a quick hand-drawn diagram or flowchart for dual recall.',
  'Practice under timed exam conditions early so speed and accuracy grow together.',
  'Skim headings and summary questions before reading a chapter to give your brain anchors.',
  'Solve the hardest problem while your focus is freshest, then clear routine drills.',
  'Summarize each page in one crisp sentence in your own words rather than highlighting lines.',
  'Test yourself with past-paper prompts before rereading textbooks to spotlight real weak spots.',
];

const WISDOM_AND_MOTIVATION: string[] = [
  'Small focused hours today quietly compound into effortless confidence on exam morning.',
  'Clarity comes from working through confusion, not waiting until everything feels easy.',
  'Consistency beats intensity—showing up every day reshapes what you once thought was hard.',
  'Every solved problem is proof that unfamiliar ideas surrender to patient curiosity.',
  'Discipline is simply choosing your future self’s peace over today’s distraction.',
  'Progress is rarely loud; often it looks like one more page understood calmly.',
];

const ASAN_FEATURE_TIPS: string[] = [
  'Tip: Try the Pomodoro timer inside Timers to log focus sessions and earn study points automatically.',
  'Tip: In Settings, enable SuperNav dual-pane hover to switch between app tabs without clicking.',
  'Tip: Use Computer Lab PDM to turn source code into step-by-step Algorithms, Flowcharts, and VDT tables.',
  'Tip: Combine A4 note sheets inside PDF Tool for print-ready duplex booklets.',
];

const ALL_INSIGHTS_BY_WEIGHT: LoadingInsight[] = [
  ...STUDY_STRATEGIES.map((text) => ({
    category: 'strategy' as const,
    kicker: 'Study Strategy',
    text,
  })),
  ...WISDOM_AND_MOTIVATION.map((text) => ({
    category: 'wisdom' as const,
    kicker: 'Words of Wisdom',
    text,
  })),
  ...ASAN_FEATURE_TIPS.map((text) => ({
    category: 'feature' as const,
    kicker: 'Inside ASAN',
    text,
  })),
];

// Frequency distribution: ~58% study strategies, ~28% wisdom/motivation, ~14% seldom ASAN feature tips
export function pickLoadingInsight(excludeText?: string): LoadingInsight {
  const roll = Math.random();
  let pool: LoadingInsight[];
  if (roll < 0.58) {
    pool = ALL_INSIGHTS_BY_WEIGHT.filter((i) => i.category === 'strategy');
  } else if (roll < 0.86) {
    pool = ALL_INSIGHTS_BY_WEIGHT.filter((i) => i.category === 'wisdom');
  } else {
    pool = ALL_INSIGHTS_BY_WEIGHT.filter((i) => i.category === 'feature');
  }

  const filtered = excludeText ? pool.filter((item) => item.text !== excludeText) : pool;
  const source = filtered.length > 0 ? filtered : pool;
  const idx = Math.floor(Math.random() * source.length);
  return source[idx];
}

export type TimeOfDayBucket = 'morning' | 'afternoon' | 'evening' | 'night';

export interface TimeOfDayGreeting {
  bucket: TimeOfDayBucket;
  prefix: string;
}

export function getTimeOfDayGreeting(now: Date = new Date()): TimeOfDayGreeting {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) {
    return { bucket: 'morning', prefix: 'Good morning, ' };
  }
  if (hour >= 12 && hour < 17) {
    return { bucket: 'afternoon', prefix: 'Good afternoon, ' };
  }
  if (hour >= 17 && hour <= 23) {
    return { bucket: 'evening', prefix: 'Good evening, ' };
  }
  return { bucket: 'night', prefix: 'Good night, ' };
}

interface StoredVisitGreetingRecord {
  lastVisitedAt: number;
  lastTimeBucket: TimeOfDayBucket;
  lastLocalDate: string;
}

const VISIT_GREETING_STORAGE_PREFIX = 'asan_visit_greeting_v1_';
const LONG_GAP_MS = 3 * 60 * 60 * 1000; // 3 hours

function localDateStamp(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function shouldShowReturnGreeting(
  userKey: string,
  now: Date = new Date()
): boolean {
  try {
    const raw = localStorage.getItem(`${VISIT_GREETING_STORAGE_PREFIX}${userKey}`);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as Partial<StoredVisitGreetingRecord>;
    if (
      typeof parsed.lastVisitedAt !== 'number' ||
      !parsed.lastTimeBucket ||
      !parsed.lastLocalDate
    ) {
      return true;
    }

    const elapsed = now.getTime() - parsed.lastVisitedAt;
    const { bucket } = getTimeOfDayGreeting(now);
    const today = localDateStamp(now);

    if (elapsed >= LONG_GAP_MS) return true;
    if (parsed.lastLocalDate !== today) return true;
    if (parsed.lastTimeBucket !== bucket) return true;
    return false;
  } catch {
    return false;
  }
}

export function markVisitGreetingSeen(
  userKey: string,
  now: Date = new Date()
): void {
  try {
    const { bucket } = getTimeOfDayGreeting(now);
    const payload: StoredVisitGreetingRecord = {
      lastVisitedAt: now.getTime(),
      lastTimeBucket: bucket,
      lastLocalDate: localDateStamp(now),
    };
    localStorage.setItem(
      `${VISIT_GREETING_STORAGE_PREFIX}${userKey}`,
      JSON.stringify(payload)
    );
  } catch {
    // ignore storage quota errors
  }
}
