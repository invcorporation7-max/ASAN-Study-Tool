const STUDY_KEYWORDS = [
  'study',
  'exam',
  'test',
  'mock',
  'revision',
  'revise',
  'lecture',
  'class',
  'lab',
  'assignment',
  'homework',
  'notes',
  'physics',
  'chemistry',
  'math',
  'maths',
  'biology',
  'calculus',
  'organic',
  'inorganic',
  'algebra',
  'geometry',
  'trigonometry',
  'syllabus',
  'chapter',
  'paper',
  'pyq',
  'jee',
  'neet',
  'cbse',
  'isc',
  'cuet',
  'practice',
  'quiz',
  'formula',
  'reading',
  'project',
  'thesis',
  'viva',
  'seminar',
  'coding',
  'tutorial',
  'workbook',
  'ncert',
  'mock test',
  'doubt',
];

const NON_STUDY_KEYWORDS = [
  'movie',
  'cinema',
  'party',
  'birthday',
  'dinner',
  'lunch',
  'shopping',
  'vacation',
  'trip',
  'holiday',
  'wedding',
  'gaming',
  'concert',
  'netflix',
  'picnic',
];

function isStudyRelatedEvent(
  title: string,
  category?: string,
  notes?: string
): boolean {
  const cat = (category || '').trim().toLowerCase();
  const combined = `${title} ${notes || ''}`.toLowerCase();
  const hasNonStudy = NON_STUDY_KEYWORDS.some((kw) => combined.includes(kw));
  const hasStudyKeyword = STUDY_KEYWORDS.some((kw) => combined.includes(kw));
  if (hasStudyKeyword) return true;
  if (hasNonStudy) return false;
  if (cat === 'study' || cat === 'exam' || cat === 'deadline') return true;
  return false;
}

const STORE_KEY = 'asan_inbuilt_server_store_v1';
const DB_NAME = 'asan_inbuilt_blobs_v1';
const BLOB_STORE = 'files';
const ADMIN_OWNER_EMAIL = 'invcorporation7@gmail.com';
const CONSTANT_ADMIN_LICENSE_KEY = 'ADM9ASAN';
const DEFAULT_WEEKLY_CONTRIB_PTS = 120;

import type { PointRewardsConfig, WorkspacePermissionsConfig } from '../types';
import {
  APP_PLATFORM_FEE,
  BASIC_THEME_COLOR_COST,
  calculateCancellationRefund,
  calculateCustomizationQuote,
  calculatePlanQuote,
  calculateRepoOrAppQuote,
  CARD_ANIMATION_OPTIONS,
  CARD_ENTRANCE_EFFECT_OPTIONS,
  CARD_EXIT_EFFECT_OPTIONS,
  CARD_EXTRA_SLOT_COST,
  CARD_FREE_ANIMATION_LIMIT,
  CARD_MAX_ANIMATION_LIMIT,
  CARD_MAX_ONGOING_SLOTS,
  CARD_THIRD_ANIMATION_COST,
  cardSlotEffectKey,
  getOngoingCardAnimations,
  getUnlockedCardSlotLimit,
  INFINITE_POINTS_SENTINEL,
  isCouponCurrentlyValid,
  isLoadingStyleUnlocked,
  isTransitionEffectUnlocked,
  LOADING_CUSTOMIZATION_COST,
  LOADING_SCREEN_OPTIONS,
  loadingStyleEffectKey,
  parseCardAnimations,
  parseUnlockedLoadingEffects,
  PLAN_PLATFORM_FEE,
  PROFILE_STATUS_OPTIONS,
  REPO_PLATFORM_FEE,
  TRANSITION_EFFECT_OPTIONS,
  transitionEffectKey,
  type PricingTargetScope,
} from './pricing';
import {
  getMasterUserFolderSegments,
  MASTER_DRIVE_ROOT_NAME,
  MASTER_DRIVE_TREE,
  resolveImmutableUserUid,
  resolveUserMasterTierFolder,
  resolveUserVaultQuota,
} from './masterFolderLayout';
import {
  EMPTY_CONTRIBUTOR_MODULES_BUNDLE,
  type ContributorModuleKind,
  type ContributorModulesBundle,
} from './contributorModules';

function toApdEncryptedNameInbuilt(plainFileName: string): string {
  const bytes = new TextEncoder().encode(plainFileName || 'file.dat');
  const alphabet = 'abcdefghijklmnopqrstuvwxyz234567';
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= bytes[bytes.length - 1 - i] ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  const mixed = new Uint8Array(24);
  for (let i = 0; i < 24; i++) {
    h1 = (Math.imul(h1 ^ (i * 31), 0x01000193) + h2) >>> 0;
    h2 = (Math.imul(h2 ^ bytes[i % Math.max(1, bytes.length)], 0x85ebca6b) ^ h1) >>> 0;
    mixed[i] = (h1 ^ (h2 >>> 8)) & 0xff;
  }
  let out = '';
  let bits = 0;
  let value = 0;
  for (let i = 0; i < mixed.length; i++) {
    value = (value << 8) | mixed[i];
    bits += 8;
    while (bits >= 5) {
      out += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += alphabet[(value << (5 - bits)) & 31];
  return `APD-${out}`;
}

const DEFAULT_POINT_REWARDS: PointRewardsConfig = {
  noteCreate: 0,
  calendarStudyEvent: 5,
  questionPaperUpload: 75,
  studyMaterialUpload: 0,
  examTimer30Min: 10,
  contributorWeekly: DEFAULT_WEEKLY_CONTRIB_PTS,
  forumSatisfactoryAnswer: 25,
};

const DEFAULT_WORKSPACE_PERMS: WorkspacePermissionsConfig = {
  driveSync: false,
  docsExport: false,
  sheetsSync: false,
  meetRooms: false,
};

function parseWorkspacePerms(raw?: string | WorkspacePermissionsConfig): WorkspacePermissionsConfig {
  if (!raw) return { ...DEFAULT_WORKSPACE_PERMS };
  if (typeof raw === 'object') {
    return {
      driveSync: raw.driveSync === true,
      docsExport: raw.docsExport === true,
      sheetsSync: raw.sheetsSync === true,
      meetRooms: raw.meetRooms === true,
    };
  }
  try {
    const p = JSON.parse(raw) as Partial<WorkspacePermissionsConfig>;
    return {
      driveSync: p.driveSync === true,
      docsExport: p.docsExport === true,
      sheetsSync: p.sheetsSync === true,
      meetRooms: p.meetRooms === true,
    };
  } catch {
    return { ...DEFAULT_WORKSPACE_PERMS };
  }
}

function cleanReward(v: unknown, fallback: number): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100000, n));
}

function getStoreRewards(store: InbuiltStore): PointRewardsConfig {
  const r = store.settings.pointRewards;
  const wk = cleanReward(store.settings.contributorWeeklyPoints, DEFAULT_WEEKLY_CONTRIB_PTS);
  if (!r) return { ...DEFAULT_POINT_REWARDS, contributorWeekly: wk };
  return {
    noteCreate: cleanReward(r.noteCreate, DEFAULT_POINT_REWARDS.noteCreate),
    calendarStudyEvent: cleanReward(r.calendarStudyEvent, DEFAULT_POINT_REWARDS.calendarStudyEvent),
    questionPaperUpload: cleanReward(r.questionPaperUpload, DEFAULT_POINT_REWARDS.questionPaperUpload),
    studyMaterialUpload: cleanReward(r.studyMaterialUpload, DEFAULT_POINT_REWARDS.studyMaterialUpload),
    examTimer30Min: cleanReward(r.examTimer30Min, DEFAULT_POINT_REWARDS.examTimer30Min),
    contributorWeekly: cleanReward(r.contributorWeekly, wk),
    forumSatisfactoryAnswer: cleanReward(
      r.forumSatisfactoryAnswer,
      DEFAULT_POINT_REWARDS.forumSatisfactoryAnswer
    ),
  };
}

interface InbuiltUser {
  id: number;
  uid: string;
  shortUid: string;
  email: string;
  displayName: string;
  username: string;
  photoUrl: string;
  plan: string;
  viewPlanMode: string;
  role: string;
  passwordHash: string;
  authMode: string;
  points: number;
  proStartedAt: string;
  proExpiresAt: string;
  eliteStartedAt?: string;
  eliteExpiresAt?: string;
  activeProGifted?: boolean;
  infinitePoints?: boolean;
  eliteVisualEffects?: boolean;
  eliteRingStyle?: string;
  visualEffectColor?: string;
  visualEffectSecondaryColor?: string;
  cardAnimations?: string;
  cardThirdAnimUnlocked?: boolean;
  bio?: string;
  studyGoal?: string;
  profileStatus?: string;
  uiDensity?: string;
  fontStyle?: string;
  cardRadius?: string;
  gatewayTransitions?: boolean;
  loadingScreenStyle?: string;
  transitionEffect?: string;
  unlockedLoadingCustomization?: boolean;
  loadingEffectColor?: string;
  loadingEffectSecondaryColor?: string;
  unlockedLoadingEffects?: string;
  lastDailyLoginDate?: string;
  lastExpiryReminderFor: string;
  contributorApproved: boolean;
  contributorRequested: boolean;
  adminAuthorized: boolean;
  adminFirstGiftClaimed: boolean;
  lastWeeklyGrantWeek: string;
  spectraUrl: string;
  driveFolderId: string;
  scheduleSheetId: string;
  workspacePermissions?: string;
  createdAt: string;
  updatedAt: string;
}

interface InbuiltStore {
  seq: Record<string, number>;
  settings: {
    contributorWeeklyPoints: number;
    pointRewards?: PointRewardsConfig;
    masterDriveFolderId?: string;
  };
  users: InbuiltUser[];
  tasks: any[];
  calendarEvents: any[];
  notebooks: any[];
  notePages: any[];
  examSchedules: any[];
  studyLogs: any[];
  contactMessages: any[];
  userMessages: any[];
  licenseKeys: any[];
  pointTransactions: any[];
  notifications: any[];
  studyMaterials: any[];
  materialPurchases: any[];
  examBlueprints: any[];
  contributorFolders: any[];
  contributorFiles: any[];
  userVaultFiles?: any[];
  examCountdowns: any[];
  proRefundRequests: any[];
  forumRooms: any[];
  forumMembers: any[];
  forumPosts: any[];
  forumAttempts: any[];
  forumReplies: any[];
  forumReplyVotes: any[];
  forumAttachments: any[];
  formulaEquations: any[];
  formulaMeteredSessions: Record<string, any>;
  contributorModules?: ContributorModulesBundle;
  coupons?: any[];
  appSubscriptions?: any[];
  planSubscriptions?: any[];
  workspaceStates?: Record<string, Record<string, { payload: unknown; updatedAt: string }>>;
  whiteboards?: Record<string, { roomId: string; title: string; state: unknown; updatedAt: string }>;
}

function emptyStore(): InbuiltStore {
  return {
    seq: {},
    settings: {
      contributorWeeklyPoints: DEFAULT_WEEKLY_CONTRIB_PTS,
      pointRewards: { ...DEFAULT_POINT_REWARDS },
    },
    users: [],
    tasks: [],
    calendarEvents: [],
    notebooks: [],
    notePages: [],
    examSchedules: [],
    studyLogs: [],
    contactMessages: [],
    userMessages: [],
    licenseKeys: [],
    pointTransactions: [],
    notifications: [],
    studyMaterials: [],
    materialPurchases: [],
    examBlueprints: [],
    contributorFolders: [],
    contributorFiles: [],
    userVaultFiles: [],
    examCountdowns: [],
    proRefundRequests: [],
    forumRooms: [],
    forumMembers: [],
    forumPosts: [],
    forumAttempts: [],
    forumReplies: [],
    forumReplyVotes: [],
    forumAttachments: [],
    formulaEquations: [],
    formulaMeteredSessions: {},
    contributorModules: {
      chemRules: [],
      syllabusPacks: [],
      physicsExps: [],
      computerProblems: [],
      questionBank: [],
      chemPracticals: [],
      practicePrompts: [],
    },
    workspaceStates: {},
    whiteboards: {},
    coupons: [],
    appSubscriptions: [],
    planSubscriptions: [],
  };
}

function loadStore(): InbuiltStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) {
      const fresh = emptyStore();
      saveStore(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<InbuiltStore>;
    const wk =
      typeof parsed.settings?.contributorWeeklyPoints === 'number'
        ? parsed.settings.contributorWeeklyPoints
        : DEFAULT_WEEKLY_CONTRIB_PTS;
    const merged: InbuiltStore = {
      ...emptyStore(),
      ...parsed,
      settings: {
        contributorWeeklyPoints: wk,
        pointRewards: parsed.settings?.pointRewards
          ? { ...DEFAULT_POINT_REWARDS, ...parsed.settings.pointRewards, contributorWeekly: cleanReward(parsed.settings.pointRewards.contributorWeekly, wk) }
          : { ...DEFAULT_POINT_REWARDS, contributorWeekly: wk },
      },
    };
    merged.users.forEach((u) => {
      if (u.email.toLowerCase() === ADMIN_OWNER_EMAIL) {
        u.role = 'super';
        u.adminAuthorized = true;
      } else if (u.role === 'super') {
        u.role = 'admin';
      }
      if (!u.viewPlanMode) u.viewPlanMode = 'auto';
      if (!u.authMode) u.authMode = 'google';
    });
    return merged;
  } catch {
    return emptyStore();
  }
}

function saveStore(store: InbuiltStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota issues
  }
}

function nextId(store: InbuiltStore, table: string): number {
  const n = (store.seq[table] || 0) + 1;
  store.seq[table] = n;
  return n;
}

// IndexedDB binary blob persistence
function openBlobDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function putInbuiltBlob(key: string, blob: Blob): Promise<void> {
  const db = await openBlobDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, 'readwrite');
    tx.objectStore(BLOB_STORE).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getInbuiltBlob(key: string): Promise<Blob | null> {
  const db = await openBlobDb();
  return await new Promise<Blob | null>((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, 'readonly');
    const req = tx.objectStore(BLOB_STORE).get(key);
    req.onsuccess = () => resolve((req.result as Blob) || null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteInbuiltBlob(key: string): Promise<void> {
  if (!key) return;
  try {
    const db = await openBlobDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(BLOB_STORE, 'readwrite');
      tx.objectStore(BLOB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

function randomCode(len: number): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += alphabet[arr[i] % alphabet.length];
  }
  return out;
}

function generate5CharUid(taken: Set<string>): string {
  for (let i = 0; i < 40; i++) {
    const c = randomCode(5);
    if (!taken.has(c)) return c;
  }
  return randomCode(5);
}

function generateLicenseKeyCodeInbuilt(store: InbuiltStore, len: 8 | 12 = 8): string {
  let code = randomCode(len);
  while (
    code === CONSTANT_ADMIN_LICENSE_KEY ||
    store.licenseKeys.some((k) => k.keyCode === code)
  ) {
    code = randomCode(len);
  }
  return code;
}

function generate8CharKey(store: InbuiltStore): string {
  return generateLicenseKeyCodeInbuilt(store, 8);
}

function generate12CharKey(store: InbuiltStore): string {
  return generateLicenseKeyCodeInbuilt(store, 12);
}

function isUserActiveElite(u: InbuiltUser, nowMs = Date.now()): boolean {
  if (u.plan !== 'elite') return false;
  if (!u.eliteExpiresAt) return true;
  const exp = new Date(u.eliteExpiresAt).getTime();
  return !Number.isFinite(exp) || exp > nowMs;
}

function isUserActivePro(u: InbuiltUser, nowMs = Date.now()): boolean {
  if (!u.proExpiresAt) return u.plan === 'pro';
  const exp = new Date(u.proExpiresAt).getTime();
  return Number.isFinite(exp) && exp > nowMs;
}

function resolveUserEffectivePlanInbuilt(u: InbuiltUser, nowMs = Date.now()): string {
  if (isUserActiveElite(u, nowMs)) return 'elite';
  if (isUserActivePro(u, nowMs) || u.plan === 'pro') return 'pro';
  return 'basic';
}

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashPasswordClient(password: string): Promise<string> {
  const salt = randomCode(12);
  const digest = await sha256Hex(`${salt}:${password}`);
  return `${salt}:${digest}`;
}

async function verifyPasswordClient(password: string, stored: string): Promise<boolean> {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const check = await sha256Hex(`${salt}:${password}`);
  return check === hash;
}

function sanitizeUser(u: InbuiltUser, authModeOverride?: string) {
  const { passwordHash, workspacePermissions, ...rest } = u;
  return {
    ...rest,
    eliteStartedAt: u.eliteStartedAt || '',
    eliteExpiresAt: u.eliteExpiresAt || '',
    activeProGifted: Boolean(u.activeProGifted),
    infinitePoints: Boolean(u.infinitePoints),
    eliteVisualEffects: u.eliteVisualEffects !== false,
    eliteRingStyle: u.eliteRingStyle || 'default',
    visualEffectColor: u.visualEffectColor || '',
    visualEffectSecondaryColor: u.visualEffectSecondaryColor || '',
    cardAnimations: parseCardAnimations(u.cardAnimations, u.plan, u.role),
    cardThirdAnimUnlocked: Boolean(u.cardThirdAnimUnlocked),
    bio: u.bio || '',
    studyGoal: u.studyGoal || '',
    profileStatus: u.profileStatus || 'studying',
    uiDensity: u.uiDensity || 'comfortable',
    fontStyle: u.fontStyle || 'sans',
    cardRadius: u.cardRadius || 'rounded',
    gatewayTransitions: u.gatewayTransitions !== false,
    loadingScreenStyle: u.loadingScreenStyle || 'tech-circles',
    transitionEffect: u.transitionEffect || 'gateway-zoom',
    unlockedLoadingCustomization: Boolean(u.unlockedLoadingCustomization),
    loadingEffectColor: u.loadingEffectColor || '',
    loadingEffectSecondaryColor: u.loadingEffectSecondaryColor || '',
    unlockedLoadingEffects: parseUnlockedLoadingEffects(u.unlockedLoadingEffects),
    lastDailyLoginDate: u.lastDailyLoginDate || '',
    authMode: authModeOverride || u.authMode || 'google',
    hasPassword: Boolean(passwordHash),
    workspacePermissions: parseWorkspacePerms(workspacePermissions),
  };
}

function ensureActivePlanHasLicenseKeyInbuilt(store: InbuiltStore, user: InbuiltUser): boolean {
  const now = new Date();
  let changed = false;
  const tiers: ('pro' | 'elite')[] = [];
  if (isUserActivePro(user, now.getTime())) tiers.push('pro');
  if (isUserActiveElite(user, now.getTime())) tiers.push('elite');

  for (const tier of tiers) {
    let activeKey = store.licenseKeys.find(
      (k) =>
        (k.activatedByUserId === user.id || k.issuedToUserId === user.id) &&
        (k.keyType || 'pro') === tier &&
        k.status === 'active'
    );
    const startsAt =
      (tier === 'elite' ? user.eliteStartedAt : user.proStartedAt) || now.toISOString();
    const endsAt =
      (tier === 'elite' ? user.eliteExpiresAt : user.proExpiresAt) || addMonthsIso(now, 1);

    if (!activeKey) {
      const keyCode = tier === 'elite' ? generate12CharKey(store) : generate8CharKey(store);
      activeKey = {
        id: nextId(store, 'licenseKeys'),
        keyCode,
        keyType: tier,
        durationMonths: 1,
        sourceType: user.activeProGifted && tier === 'pro' ? 'admin_gift' : 'points',
        noRefund: Boolean(user.activeProGifted && tier === 'pro'),
        pointsPaid: 0,
        platformFee: PLAN_PLATFORM_FEE,
        couponCode: '',
        issuedToUserId: user.id,
        issuedToEmail: user.email,
        issuedByUserId: user.id,
        activationExpiresAt: endsAt,
        activatedByUserId: user.id,
        activatedAt: startsAt,
        subStartsAt: startsAt,
        subEndsAt: endsAt,
        cancelledAt: '',
        status: 'active',
        createdAt: now.toISOString(),
      };
      store.licenseKeys.unshift(activeKey);
      changed = true;
    }
    for (const sub of store.planSubscriptions || []) {
      if (sub.userId === user.id && sub.tier === tier && sub.status === 'active' && !sub.keyCode) {
        sub.keyCode = activeKey.keyCode;
        changed = true;
      }
    }
  }
  return changed;
}

function addMonthsIso(fromDate: Date, months: number): string {
  const d = new Date(fromDate);
  d.setMonth(d.getMonth() + months);
  return d.toISOString();
}

function addYearsIso(fromDate: Date, years: number): string {
  const d = new Date(fromDate);
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString();
}

function getSundayWeekKey(date = new Date()): string {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay());
  return d.toISOString().slice(0, 10);
}

function sanitizeUsernameBase(email: string, displayName?: string): string {
  const raw = (email.split('@')[0] || displayName || 'student')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '');
  return raw.slice(0, 24) || 'student';
}

function pushNotification(
  store: InbuiltStore,
  params: {
    userId: number | null;
    senderId?: number | null;
    senderLabel?: string;
    title: string;
    message: string;
    type?: string;
  }
) {
  store.notifications.unshift({
    id: nextId(store, 'notifications'),
    userId: params.userId,
    senderId: params.senderId ?? null,
    senderLabel: params.senderLabel || 'ASAN System',
    title: params.title,
    message: params.message,
    type: params.type || 'info',
    isRead: false,
    createdAt: new Date().toISOString(),
  });
}

function sendSystemMail(
  store: InbuiltStore,
  params: {
    recipient: InbuiltUser;
    senderId?: number | null;
    senderEmail?: string;
    senderUsername?: string;
    senderLabel?: string;
    isAdminMail?: boolean;
    subject: string;
    body: string;
    notifTitle?: string;
    notifMessage?: string;
    notifType?: string;
  }
) {
  store.userMessages.unshift({
    id: nextId(store, 'userMessages'),
    senderId: params.senderId || params.recipient.id,
    recipientId: params.recipient.id,
    senderEmail: params.senderEmail || ADMIN_OWNER_EMAIL,
    senderUsername: params.senderUsername || 'asan_system',
    recipientEmail: params.recipient.email,
    recipientUsername: params.recipient.username,
    visibility: 'direct',
    isAdminMail: Boolean(params.isAdminMail ?? true),
    recipientSummary: params.recipient.username ? `@${params.recipient.username}` : params.recipient.email,
    subject: params.subject,
    body: params.body,
    attachmentTitle: '',
    attachmentNoteId: null,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
  pushNotification(store, {
    userId: params.recipient.id,
    senderId: params.senderId ?? null,
    senderLabel: params.senderLabel || 'ASAN System',
    title: params.notifTitle || params.subject,
    message: params.notifMessage || params.body.slice(0, 140),
    type: params.notifType || 'info',
  });
}

function awardPointsLocal(
  store: InbuiltStore,
  user: InbuiltUser,
  amount: number,
  reason: string,
  category: string
) {
  user.points = Math.max(0, (user.points || 0) + amount);
  user.updatedAt = new Date().toISOString();
  store.pointTransactions.unshift({
    id: nextId(store, 'pointTransactions'),
    userId: user.id,
    amount,
    reason,
    category,
    createdAt: new Date().toISOString(),
  });
}

function maintainLifecycle(store: InbuiltStore, user: InbuiltUser): InbuiltUser {
  const now = new Date();
  let changed = false;

  if (!user.shortUid || user.shortUid.length !== 5) {
    const taken = new Set(store.users.map((u) => u.shortUid).filter(Boolean));
    user.shortUid = generate5CharUid(taken);
    changed = true;
  }
  if (!user.viewPlanMode) {
    user.viewPlanMode = 'auto';
    changed = true;
  }
  if (user.email.toLowerCase() === ADMIN_OWNER_EMAIL) {
    if (user.role !== 'super' || !user.adminAuthorized) {
      user.role = 'super';
      user.adminAuthorized = true;
      changed = true;
    }
  } else if (user.role === 'super') {
    user.role = 'admin';
    changed = true;
  }

  if (user.plan === 'elite' && user.eliteExpiresAt) {
    const exp = new Date(user.eliteExpiresAt);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() < now.getTime()) {
      user.eliteStartedAt = '';
      user.eliteExpiresAt = '';
      user.plan = isUserActivePro(user, now.getTime()) ? 'pro' : 'basic';
      changed = true;
    }
  }

  if (user.proExpiresAt) {
    const exp = new Date(user.proExpiresAt);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() < now.getTime()) {
      user.proStartedAt = '';
      user.proExpiresAt = '';
      user.activeProGifted = false;
      if (user.plan === 'pro') user.plan = 'basic';
      user.lastExpiryReminderFor = '';
      changed = true;
      sendSystemMail(store, {
        recipient: user,
        senderLabel: 'ASAN Subscriptions',
        subject: 'Your ASAN-Study_tool Pro Plan Has Expired',
        body: `Hello ${user.displayName},\n\nYour Pro Plan ended on ${exp.toISOString().slice(0, 10)}. Renew anytime in Subscriptions and Plans.`,
        notifTitle: 'Pro Subscription Expired',
        notifMessage: 'Your Pro Plan expired.',
        notifType: 'warning',
      });
    }
  }

  if ((user.role === 'admin' || user.role === 'super') && !user.adminFirstGiftClaimed) {
    user.adminFirstGiftClaimed = true;
    changed = true;
    const keyCode = generate8CharKey(store);
    const activationExpiresAt = addYearsIso(now, 1);
    store.licenseKeys.unshift({
      id: nextId(store, 'licenseKeys'),
      keyCode,
      keyType: 'pro',
      durationMonths: 1,
      sourceType: 'admin_gift',
      noRefund: true,
      pointsPaid: 0,
      platformFee: 0,
      couponCode: '',
      issuedToUserId: user.id,
      issuedToEmail: user.email,
      issuedByUserId: user.id,
      activationExpiresAt,
      activatedByUserId: null,
      activatedAt: '',
      subStartsAt: '',
      subEndsAt: '',
      cancelledAt: '',
      status: 'unused',
      createdAt: now.toISOString(),
    });
    sendSystemMail(store, {
      recipient: user,
      senderId: user.id,
      senderLabel: 'ASAN Licensing',
      subject: `Welcome ${user.role === 'super' ? 'Super Admin' : 'Admin'} — Free Pro License Key Gift`,
      body: `Pro License Key (8 chars, single-use, No-Refund policy): ${keyCode}\nUse Before: ${activationExpiresAt.slice(0, 10)}`,
      notifTitle: 'Complimentary Pro License Key',
      notifMessage: `Key ${keyCode} delivered to Tool Mail.`,
      notifType: 'license',
    });
  }

  const weekKey = getSundayWeekKey(now);
  if (user.lastWeeklyGrantWeek !== weekKey) {
    if (user.role === 'admin' || user.role === 'super') {
      user.lastWeeklyGrantWeek = weekKey;
      changed = true;
      awardPointsLocal(store, user, 150, `Weekly Admin Stipend (Week of ${weekKey})`, 'weekly_admin');
      pushNotification(store, {
        userId: user.id,
        title: '+150 Points Weekly Admin Stipend',
        message: `Sunday weekly admin reward (+150 pts) credited for week ${weekKey}.`,
        type: 'points',
      });
    } else if (user.role === 'contributor' && user.contributorApproved) {
      const weeklyPts = store.settings.contributorWeeklyPoints ?? DEFAULT_WEEKLY_CONTRIB_PTS;
      if (weeklyPts > 0) {
        user.lastWeeklyGrantWeek = weekKey;
        changed = true;
        awardPointsLocal(
          store,
          user,
          weeklyPts,
          `Weekly Contributor Stipend (Week of ${weekKey})`,
          'weekly_contributor'
        );
        pushNotification(store, {
          userId: user.id,
          title: `+${weeklyPts} Points Weekly Contributor Stipend`,
          message: `Weekly contributor stipend (+${weeklyPts} pts) credited for week ${weekKey}.`,
          type: 'points',
        });
      }
    }
  }

  // Daily Login Reward (+10 points once per calendar day for logged-in accounts)
  const todayStr = now.toISOString().slice(0, 10);
  const dailyReason = `Daily Login Reward (${todayStr})`;
  const alreadyAwardedToday = store.pointTransactions.some(
    (t) => t.userId === user.id && t.category === 'daily_login' && t.reason === dailyReason
  );
  if (user.lastDailyLoginDate !== todayStr) {
    user.lastDailyLoginDate = todayStr;
    changed = true;
    if (!user.infinitePoints && !alreadyAwardedToday) {
      awardPointsLocal(store, user, 10, dailyReason, 'daily_login');
      pushNotification(store, {
        userId: user.id,
        senderLabel: 'ASAN Rewards',
        title: '+10 Points Daily Login Reward',
        message: `Daily login bonus (+10 pts) credited for ${todayStr}.`,
        type: 'points',
      });
    }
  }

  if (ensureActivePlanHasLicenseKeyInbuilt(store, user)) {
    changed = true;
  }

  if (changed) {
    user.updatedAt = now.toISOString();
    saveStore(store);
  }
  return user;
}

function getOrCreateUserFromClaims(
  store: InbuiltStore,
  claims: { uid: string; email: string; name?: string; picture?: string },
  authMode: 'google' | 'password'
): InbuiltUser {
  const email = (claims.email || '').trim();
  const isOwner = email.toLowerCase() === ADMIN_OWNER_EMAIL;
  let user = store.users.find(
    (u) => u.uid === claims.uid || (email && u.email.toLowerCase() === email.toLowerCase())
  );
  const now = new Date().toISOString();

  if (!user) {
    const base = sanitizeUsernameBase(email, claims.name);
    const taken = new Set(store.users.map((u) => u.username.toLowerCase()));
    const takenUids = new Set(store.users.map((u) => u.shortUid).filter(Boolean));
    let candidate = base;
    let suffix = 1;
    while (taken.has(candidate)) {
      candidate = `${base}${suffix++}`;
    }
    const shortUid = generate5CharUid(takenUids);
    const id = nextId(store, 'users');
    user = {
      id,
      uid: claims.uid,
      shortUid,
      email,
      displayName: claims.name || email.split('@')[0] || 'Student',
      username: candidate,
      photoUrl: claims.picture || '',
      plan: 'basic',
      viewPlanMode: 'auto',
      role: isOwner ? 'super' : 'user',
      passwordHash: '',
      authMode,
      points: 500,
      proStartedAt: '',
      proExpiresAt: '',
      eliteVisualEffects: true,
      eliteRingStyle: 'default',
      visualEffectColor: '',
      visualEffectSecondaryColor: '',
      lastDailyLoginDate: '',
      lastExpiryReminderFor: '',
      contributorApproved: false,
      contributorRequested: false,
      adminAuthorized: isOwner,
      adminFirstGiftClaimed: false,
      lastWeeklyGrantWeek: '',
      spectraUrl: 'https://www.khanacademy.org',
      driveFolderId: '',
      scheduleSheetId: '',
      createdAt: now,
      updatedAt: now,
    };
    store.users.push(user);
    store.pointTransactions.unshift({
      id: nextId(store, 'pointTransactions'),
      userId: id,
      amount: 500,
      reason: 'Welcome Bonus (Initial Login Balance)',
      category: 'initial',
      createdAt: now,
    });
    const nbId = nextId(store, 'notebooks');
    store.notebooks.push({
      id: nbId,
      userId: id,
      title: 'Academic Study Notebook',
      subject: 'Physics & Calculus',
      color: '#2563EB',
      createdAt: now,
      updatedAt: now,
    });
    store.notePages.push({
      id: nextId(store, 'notePages'),
      notebookId: nbId,
      userId: id,
      sectionName: 'Quick Start',
      title: 'A4 Study Document Guide',
      pagesData: [
        {
          id: 'page-1',
          pageNumber: 1,
          title: 'Page 1 — A4 Structured Notes',
          blocks: [
            {
              id: 'b-1',
              type: 'heading',
              content: 'Welcome to ASAN-Study_tool A4 Notebooks',
              fontSize: 16,
            },
            {
              id: 'b-2',
              type: 'text',
              content:
                'Write, paste images, add formulas, and export clean A4 PDFs. Works seamlessly offline and as an installable PWA.',
              fontSize: 10,
            },
          ],
        },
      ],
      createdAt: now,
      updatedAt: now,
    });
    saveStore(store);
  } else {
    if (claims.name) user.displayName = claims.name;
    if (claims.picture) user.photoUrl = claims.picture;
    user.updatedAt = now;
    saveStore(store);
  }

  return maintainLifecycle(store, user);
}

function decodeJwtPayload(token: string): {
  uid: string;
  email: string;
  name?: string;
  picture?: string;
} | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(b64));
    const uid = String(json.user_id || json.sub || '');
    const email = String(json.email || '');
    if (!uid) return null;
    return {
      uid,
      email,
      name: json.name,
      picture: json.picture,
    };
  } catch {
    return null;
  }
}

function ensureDevTestUserInbuilt(store: InbuiltStore): InbuiltUser {
  const now = new Date().toISOString();
  let devUser = store.users.find(
    (u) => u.uid === 'dev_test_1' || u.shortUid === 'DEV-1' || u.email.toLowerCase() === 'dev@asan-study.local'
  );
  if (!devUser) {
    devUser = {
      id: nextId(store, 'users'),
      uid: 'dev_test_1',
      shortUid: 'DEV-1',
      email: 'dev@asan-study.local',
      displayName: 'TEST',
      username: 'developer_test',
      photoUrl: '',
      plan: 'basic',
      viewPlanMode: 'auto',
      role: 'user',
      passwordHash: '',
      authMode: 'password',
      points: INFINITE_POINTS_SENTINEL,
      infinitePoints: true,
      proStartedAt: '',
      proExpiresAt: '',
      eliteStartedAt: '',
      eliteExpiresAt: '',
      eliteVisualEffects: true,
      eliteRingStyle: 'default',
      visualEffectColor: '',
      visualEffectSecondaryColor: '',
      lastDailyLoginDate: '',
      activeProGifted: false,
      lastExpiryReminderFor: '',
      contributorApproved: false,
      contributorRequested: false,
      adminAuthorized: false,
      adminFirstGiftClaimed: false,
      lastWeeklyGrantWeek: '',
      spectraUrl: 'https://www.khanacademy.org',
      driveFolderId: '',
      scheduleSheetId: '',
      workspacePermissions: '',
      createdAt: now,
      updatedAt: now,
    };
    store.users.push(devUser);
    saveStore(store);
  }
  return devUser;
}

function makeInbuiltToken(user: InbuiltUser): string {
  const payload = btoa(
    JSON.stringify({ userId: user.id, uid: user.uid, email: user.email, exp: Date.now() + 30 * 86400000 })
  );
  return `inbuilt.${payload}`;
}

function resolveUserFromToken(
  store: InbuiltStore,
  token: string | null
): { user: InbuiltUser; authMode: 'google' | 'password' } {
  if (!token) throw new Error('Unauthorized: Please sign in.');
  if (token.startsWith('inbuilt.')) {
    try {
      const parsed = JSON.parse(atob(token.slice('inbuilt.'.length))) as {
        userId: number;
        uid: string;
        email: string;
        isTestUser?: boolean;
        issuedAt?: number;
      };
      if (parsed.uid === 'dev_test_1' || parsed.isTestUser) {
        const devUser = ensureDevTestUserInbuilt(store);
        return { user: devUser, authMode: 'password' };
      }
      const found = store.users.find((u) => u.id === parsed.userId || u.uid === parsed.uid);
      if (!found) throw new Error('Session expired.');
      return { user: maintainLifecycle(store, found), authMode: 'password' };
    } catch {
      throw new Error('Unauthorized: Invalid password session.');
    }
  }
  const claims = decodeJwtPayload(token);
  if (!claims) throw new Error('Unauthorized: Invalid Firebase session.');
  const user = getOrCreateUserFromClaims(store, claims, 'google');
  return { user, authMode: 'google' };
}

function matchRecipientToken(token: string, user: InbuiltUser): boolean {
  const clean = token.trim().toLowerCase();
  if (!clean) return false;
  const noAt = clean.replace(/^@/, '');
  const numeric = /^\d+$/.test(clean) ? Number(clean) : NaN;
  if (Number.isFinite(numeric) && user.id === numeric) return true;
  if (user.shortUid && user.shortUid.toLowerCase() === clean) return true;
  if (user.username && user.username.toLowerCase() === noAt) return true;
  if (user.email.toLowerCase() === clean) return true;
  if (user.uid.toLowerCase() === clean) return true;
  return false;
}

export async function handleInbuiltApiRequest<T>(
  path: string,
  options: RequestInit = {},
  token: string | null = null
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  let body: Record<string, any> = {};
  if (typeof options.body === 'string' && options.body) {
    try {
      body = JSON.parse(options.body) as Record<string, any>;
    } catch {
      throw new Error('Malformed JSON request body.');
    }
  }
  const store = loadStore();

  // --- PUBLIC ROUTES ---
  if (path === '/api/health') {
    return { status: 'ok', mode: 'inbuilt', activeProjectionRooms: 0 } as T;
  }

  if (path === '/api/projection/create' && method === 'POST') {
    return {
      roomCode: randomCode(6),
      hostToken: randomCode(24),
    } as T;
  }

  if (path.startsWith('/api/projection/') && method === 'GET') {
    return { exists: true, viewerCount: 0 } as T;
  }

  if (path === '/api/ai/solve' && method === 'POST') {
    throw new Error(
      'AI solver fallback requires a running Express server with GEMINI_API_KEY. Offline deterministic CAS remains active.'
    );
  }

  if (path === '/api/analytics/config') {
    return {
      measurementId: (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim() || '',
    } as T;
  }

  if (path === '/api/point-rewards' && method === 'GET') {
    const r = getStoreRewards(store);
    return { ...r, rewards: r } as T;
  }

  if (path === '/api/credits' && method === 'GET') {
    const contributors = store.users
      .filter((u) => Boolean(u.contributorApproved))
      .map((u) => ({
        id: u.id,
        displayName: u.displayName,
        username: u.username,
        shortUid: u.shortUid,
        plan: u.plan,
        role: u.role,
        contributorApproved: u.contributorApproved,
        photoUrl: u.photoUrl,
      }));
    return { contributors } as T;
  }

  if (path === '/api/countdowns' && method === 'GET') {
    let uid: number | null = null;
    if (token) {
      try {
        uid = resolveUserFromToken(store, token).user.id;
      } catch {
        uid = null;
      }
    }
    const rows = (store.examCountdowns || [])
      .filter((c) => c.scope === 'admin' || (uid !== null && c.userId === uid))
      .sort((a, b) => {
        const ka = `${a.targetDate} ${a.targetTime || '00:00'}`;
        const kb = `${b.targetDate} ${b.targetTime || '00:00'}`;
        return ka.localeCompare(kb) || a.id - b.id;
      });
    return rows as T;
  }

  if (path === '/api/contributor-modules' && method === 'GET') {
    const bundle = store.contributorModules || EMPTY_CONTRIBUTOR_MODULES_BUNDLE;
    return {
      chemRules: Array.isArray(bundle.chemRules) ? bundle.chemRules : [],
      syllabusPacks: Array.isArray(bundle.syllabusPacks) ? bundle.syllabusPacks : [],
      physicsExps: Array.isArray(bundle.physicsExps) ? bundle.physicsExps : [],
      computerProblems: Array.isArray(bundle.computerProblems) ? bundle.computerProblems : [],
      questionBank: Array.isArray(bundle.questionBank) ? bundle.questionBank : [],
    } as T;
  }

  if (path === '/api/auth/register' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const displayName = String(body.displayName || '').trim() || email.split('@')[0] || 'Student';
    if (!email || !email.includes('@')) throw new Error('Please enter a valid email address.');
    if (password.length < 6) throw new Error('Password must be at least 6 characters.');
    if (store.users.some((u) => u.email.toLowerCase() === email)) {
      throw new Error('An account with this email already exists. Sign in with your password.');
    }
    const base = sanitizeUsernameBase(email, displayName);
    const taken = new Set(store.users.map((u) => u.username.toLowerCase()));
    const takenUids = new Set(store.users.map((u) => u.shortUid).filter(Boolean));
    let candidate = base;
    let sfx = 1;
    while (taken.has(candidate)) candidate = `${base}${sfx++}`;
    const shortUid = generate5CharUid(takenUids);
    const id = nextId(store, 'users');
    const now = new Date().toISOString();
    const isOwner = email === ADMIN_OWNER_EMAIL;
    const pwdHash = await hashPasswordClient(password);
    const created: InbuiltUser = {
      id,
      uid: `pwd_${shortUid.toLowerCase()}_${id}`,
      shortUid,
      email,
      displayName,
      username: candidate,
      photoUrl: '',
      plan: 'basic',
      viewPlanMode: 'auto',
      role: isOwner ? 'super' : 'user',
      passwordHash: pwdHash,
      authMode: 'password',
      points: 500,
      proStartedAt: '',
      proExpiresAt: '',
      eliteVisualEffects: true,
      eliteRingStyle: 'default',
      visualEffectColor: '',
      visualEffectSecondaryColor: '',
      lastDailyLoginDate: '',
      lastExpiryReminderFor: '',
      contributorApproved: false,
      contributorRequested: false,
      adminAuthorized: isOwner,
      adminFirstGiftClaimed: false,
      lastWeeklyGrantWeek: '',
      spectraUrl: 'https://www.khanacademy.org',
      driveFolderId: '',
      scheduleSheetId: '',
      createdAt: now,
      updatedAt: now,
    };
    store.users.push(created);
    store.pointTransactions.unshift({
      id: nextId(store, 'pointTransactions'),
      userId: id,
      amount: 500,
      reason: 'Welcome Bonus (Initial Password Account Balance)',
      category: 'initial',
      createdAt: now,
    });
    const nbId = nextId(store, 'notebooks');
    store.notebooks.push({
      id: nbId,
      userId: id,
      title: 'Academic Study Notebook',
      subject: 'General Studies',
      color: '#2563EB',
      createdAt: now,
      updatedAt: now,
    });
    store.notePages.push({
      id: nextId(store, 'notePages'),
      notebookId: nbId,
      userId: id,
      sectionName: 'Quick Start',
      title: 'A4 Study Document Guide',
      pagesData: [
        {
          id: 'page-1',
          pageNumber: 1,
          title: 'Page 1 — A4 Structured Notes',
          blocks: [
            {
              id: 'b-1',
              type: 'heading',
              content: 'Welcome to ASAN-Study_tool (Standard Password Account)',
              fontSize: 16,
            },
            {
              id: 'b-2',
              type: 'text',
              content:
                'Signed in without Google OAuth. Google Workspace stays hidden, while Notes, PDFs, Tasks, Calendar, Timers, and Tool Mail remain active.',
              fontSize: 10,
            },
          ],
        },
      ],
      createdAt: now,
      updatedAt: now,
    });
    saveStore(store);
    const refreshed = maintainLifecycle(store, created);
    return {
      token: makeInbuiltToken(refreshed),
      user: sanitizeUser(refreshed, 'password'),
    } as T;
  }

  if (path === '/api/auth/login' && method === 'POST') {
    const clean = String(body.identifier || body.email || '')
      .trim()
      .toLowerCase()
      .replace(/^@/, '');
    const password = String(body.password || '');
    if (clean === 'developer_test' || clean === 'dev-1' || clean === 'dev@asan-study.local') {
      if (password !== 'dev123') {
        throw new Error('Incorrect password.');
      }
      const devUser = ensureDevTestUserInbuilt(store);
      const refreshed = maintainLifecycle(store, devUser);
      return {
        token: makeInbuiltToken(refreshed),
        user: sanitizeUser(refreshed, 'password'),
      } as T;
    }
    const found = store.users.find(
      (u) =>
        u.email.toLowerCase() === clean ||
        u.username.toLowerCase() === clean ||
        (u.shortUid && u.shortUid.toLowerCase() === clean)
    );
    if (!found) throw new Error('Account not found.');
    if (!found.passwordHash) {
      throw new Error(
        'This account uses Google Sign-In and has no password yet. Sign in with Google once and set a password in Subscriptions.'
      );
    }
    const ok = await verifyPasswordClient(password, found.passwordHash);
    if (!ok) throw new Error('Incorrect password.');
    const refreshed = maintainLifecycle(store, found);
    return {
      token: makeInbuiltToken(refreshed),
      user: sanitizeUser(refreshed, 'password'),
    } as T;
  }

  // --- AUTHENTICATED ROUTES ---
  const { user, authMode } = resolveUserFromToken(store, token);
  const isElevated = user.role === 'admin' || user.role === 'super';
  const isSuper = user.role === 'super' && user.email.toLowerCase() === ADMIN_OWNER_EMAIL;

  if (path === '/api/auth/set-password' && method === 'POST') {
    const password = String(body.password || '');
    if (password.length < 6) throw new Error('Password must be at least 6 characters.');
    user.passwordHash = await hashPasswordClient(password);
    user.updatedAt = new Date().toISOString();
    saveStore(store);
    return {
      ok: true,
      user: sanitizeUser(user, authMode),
      message: 'Password saved! You can now sign in with Email & Password without Google OAuth.',
    } as T;
  }

  if (path === '/api/me') {
    if (method === 'GET') return sanitizeUser(user, authMode) as T;
    if (method === 'PATCH') {
      if (typeof body.username === 'string') {
        const stripped = body.username.trim().toLowerCase().replace(/^@+/, '');
        if (!/^[a-z0-9_.-]{3,32}$/.test(stripped)) {
          throw new Error('Username must be 3–32 characters (letters, numbers, _, ., -).');
        }
        if (stripped === 'public' || stripped === 'self' || stripped === 'everyone' || stripped === 'system') {
          throw new Error(`Username "@${stripped}" is reserved and cannot be used.`);
        }
        if (store.users.some((u) => u.id !== user.id && u.username.toLowerCase() === stripped)) {
          throw new Error(`Username "@${stripped}" is already taken.`);
        }
        const oldUsername = (user.username || '').toLowerCase();
        user.username = stripped;
        if (oldUsername !== stripped) {
          for (const m of store.userMessages || []) {
            if (m.senderId === user.id) m.senderUsername = stripped;
            if (m.recipientId === user.id) m.recipientUsername = stripped;
            if (oldUsername && typeof m.recipientSummary === 'string' && m.recipientSummary.includes(`@${oldUsername}`)) {
              m.recipientSummary = m.recipientSummary.replace(
                new RegExp(`@${oldUsername.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9_.-])`, 'gi'),
                `@${stripped}`
              );
            }
          }
          for (const eq of store.formulaEquations || []) {
            if (eq.authorId === user.id) eq.authorUsername = stripped;
          }
          for (const cf of store.contributorFolders || []) {
            if (cf.userId === user.id) cf.username = stripped;
          }
          for (const cfi of store.contributorFiles || []) {
            if (cfi.userId === user.id) cfi.username = stripped;
          }
          for (const vf of store.userVaultFiles || []) {
            if (vf.userId === user.id) vf.username = stripped;
          }
          for (const rr of store.proRefundRequests || []) {
            if (rr.userId === user.id) rr.username = stripped;
          }
          if (store.contributorModules) {
            for (const kind of Object.keys(store.contributorModules) as ContributorModuleKind[]) {
              const list = store.contributorModules[kind] as { authorId?: number; authorUsername?: string }[];
              if (Array.isArray(list)) {
                for (const item of list) {
                  if (item.authorId === user.id) item.authorUsername = stripped;
                }
              }
            }
          }
        }
      }
      if (typeof body.displayName === 'string') {
        user.displayName = body.displayName.slice(0, 120);
        for (const eq of store.formulaEquations || []) {
          if (eq.authorId === user.id) eq.authorName = user.displayName;
        }
        for (const rr of store.proRefundRequests || []) {
          if (rr.userId === user.id) rr.displayName = user.displayName;
        }
      }
      if (typeof body.spectraUrl === 'string') user.spectraUrl = body.spectraUrl.slice(0, 300);
      if (typeof body.driveFolderId === 'string') user.driveFolderId = body.driveFolderId.slice(0, 160);
      if (typeof body.scheduleSheetId === 'string') user.scheduleSheetId = body.scheduleSheetId.slice(0, 160);
      if (body.viewPlanMode === 'basic') {
        const isActivePaid = isUserActiveElite(user) || isUserActivePro(user);
        if (isActivePaid) {
          throw new Error(
            'Active Pro and Elite users cannot pause or switch back to Basic until their term expires or they cancel in Subscriptions and Plans.'
          );
        }
        user.viewPlanMode = 'basic';
      } else if (body.viewPlanMode === 'auto') {
        user.viewPlanMode = 'auto';
      }
      if (typeof body.eliteVisualEffects === 'boolean') {
        user.eliteVisualEffects = body.eliteVisualEffects;
      }
      if (typeof body.eliteRingStyle === 'string') {
        const cleanRing = body.eliteRingStyle.trim().toLowerCase();
        if (!['default', 'orbital', 'cosmic', 'prismatic', 'pulse', 'none'].includes(cleanRing)) {
          throw new Error('Invalid ring style selection.');
        }
        const isElevatedRole = user.role === 'admin' || user.role === 'super';
        if (user.uid !== 'dev_test_1' && !isElevatedRole && !isUserActiveElite(user)) {
          throw new Error('Profile ring customization requires Elite plan, Admin, or Super role.');
        }
        user.eliteRingStyle = cleanRing;
      }
      if (
        typeof body.loadingScreenStyle === 'string' ||
        typeof body.transitionEffect === 'string' ||
        body.unlockLoadingCustomization ||
        typeof body.unlockEffectKey === 'string'
      ) {
        const allowedStyles = new Set<string>(LOADING_SCREEN_OPTIONS.map((o) => o.id));
        const allowedTrans = new Set<string>(TRANSITION_EFFECT_OPTIONS.map((o) => o.id));
        const nextStyle =
          typeof body.loadingScreenStyle === 'string'
            ? body.loadingScreenStyle.trim().toLowerCase()
            : undefined;
        const nextTrans =
          typeof body.transitionEffect === 'string'
            ? body.transitionEffect.trim().toLowerCase()
            : undefined;
        if (nextStyle !== undefined && !allowedStyles.has(nextStyle)) {
          throw new Error('Invalid loading screen style selection.');
        }
        if (nextTrans !== undefined && !allowedTrans.has(nextTrans)) {
          throw new Error('Invalid transition effect selection.');
        }

        const existingEffects = parseUnlockedLoadingEffects(user.unlockedLoadingEffects);
        const neededKeys: string[] = [];
        if (
          nextStyle !== undefined &&
          !isLoadingStyleUnlocked(nextStyle, user.unlockedLoadingCustomization, existingEffects)
        ) {
          neededKeys.push(loadingStyleEffectKey(nextStyle));
        }
        if (
          nextTrans !== undefined &&
          !isTransitionEffectUnlocked(nextTrans, user.unlockedLoadingCustomization, existingEffects)
        ) {
          const k = transitionEffectKey(nextTrans);
          if (!neededKeys.includes(k)) neededKeys.push(k);
        }
        if (typeof body.unlockEffectKey === 'string' && body.unlockEffectKey.trim()) {
          const explicit = body.unlockEffectKey.trim().toLowerCase();
          if (
            (explicit.startsWith('style:') || explicit.startsWith('fx:')) &&
            !user.unlockedLoadingCustomization &&
            !existingEffects.includes(explicit) &&
            !neededKeys.includes(explicit)
          ) {
            neededKeys.push(explicit);
          }
        }

        if (neededKeys.length > 0) {
          if (!body.unlockLoadingCustomization) {
            throw new Error(
              `Unlocking custom loading effects costs ${LOADING_CUSTOMIZATION_COST} points per effect.`
            );
          }
          const baseCost = neededKeys.length * LOADING_CUSTOMIZATION_COST;
          const cleanCode = String(body.couponCode || '').trim().toUpperCase();
          let loadingCoupon: any = null;
          if (cleanCode) {
            loadingCoupon = (store.coupons || []).find((c) => c.code.toUpperCase() === cleanCode);
            const chk = isCouponCurrentlyValid(loadingCoupon, 'loading_effects', {
              subtotal: baseCost,
              units: neededKeys.length,
            });
            if (!chk.valid) throw new Error(chk.reason || 'Invalid coupon code.');
          }
          const quote = calculateCustomizationQuote({
            targetScope: 'loading_effects',
            baseCost,
            coupon: loadingCoupon,
          });
          if (!user.infinitePoints && user.points < quote.finalCost) {
            throw new Error(
              `Insufficient points (${user.points} pts available). Unlocking costs ${quote.finalCost} points.`
            );
          }
          if (!user.infinitePoints && quote.finalCost > 0) {
            awardPointsLocal(
              store,
              user,
              -quote.finalCost,
              `Unlocked Loading Effect (-${quote.finalCost} pts)`,
              'customization'
            );
          }
          if (loadingCoupon) loadingCoupon.usedCount = (loadingCoupon.usedCount || 0) + 1;
          const nextEffects = [...existingEffects, ...neededKeys];
          const bonusKey =
            typeof body.bonusEffectKey === 'string' ? body.bonusEffectKey.trim().toLowerCase() : '';
          if (
            quote.bogoEligible &&
            bonusKey &&
            (bonusKey.startsWith('style:') || bonusKey.startsWith('fx:')) &&
            !nextEffects.includes(bonusKey)
          ) {
            nextEffects.push(bonusKey);
          }
          user.unlockedLoadingEffects = JSON.stringify(nextEffects);
        }
        if (nextStyle !== undefined) user.loadingScreenStyle = nextStyle;
        if (nextTrans !== undefined) user.transitionEffect = nextTrans;
      }

      if (
        typeof body.loadingEffectColor === 'string' ||
        typeof body.loadingEffectSecondaryColor === 'string'
      ) {
        const hasLoadingUnlock =
          Boolean(user.unlockedLoadingCustomization) ||
          parseUnlockedLoadingEffects(user.unlockedLoadingEffects).length > 0;
        const isElevatedRole = user.role === 'admin' || user.role === 'super';
        if (
          user.uid !== 'dev_test_1' &&
          !isElevatedRole &&
          !isUserActiveElite(user) &&
          !isUserActivePro(user) &&
          !hasLoadingUnlock
        ) {
          throw new Error(
            'Separate loading screen color set requires Pro, Elite, Admin, Super role, or unlocking a Loading Studio effect.'
          );
        }
        if (typeof body.loadingEffectColor === 'string') {
          const lc = body.loadingEffectColor.trim().toLowerCase();
          if (lc && !/^#[0-9a-f]{6}$/.test(lc)) throw new Error('Invalid loading color hex.');
          user.loadingEffectColor = lc;
        }
        if (typeof body.loadingEffectSecondaryColor === 'string') {
          const lc2 = body.loadingEffectSecondaryColor.trim().toLowerCase();
          if (lc2 && !/^#[0-9a-f]{6}$/.test(lc2)) throw new Error('Invalid loading color hex.');
          user.loadingEffectSecondaryColor = lc2;
        }
      }

      if (typeof body.gatewayTransitions === 'boolean') {
        user.gatewayTransitions = body.gatewayTransitions;
      }
      if (typeof body.bio === 'string') user.bio = body.bio.trim().slice(0, 240);
      if (typeof body.studyGoal === 'string') user.studyGoal = body.studyGoal.trim().slice(0, 140);
      if (typeof body.profileStatus === 'string') {
        const s = body.profileStatus.trim().toLowerCase();
        if (!PROFILE_STATUS_OPTIONS.some((o) => o.id === s)) {
          throw new Error('Invalid profile status selection.');
        }
        user.profileStatus = s;
      }
      if (typeof body.uiDensity === 'string') {
        const s = body.uiDensity.trim().toLowerCase();
        if (!['comfortable', 'compact'].includes(s)) throw new Error('Invalid UI density selection.');
        user.uiDensity = s;
      }
      if (typeof body.fontStyle === 'string') {
        const s = body.fontStyle.trim().toLowerCase();
        if (!['sans', 'serif', 'mono'].includes(s)) throw new Error('Invalid font style selection.');
        user.fontStyle = s;
      }
      if (typeof body.cardRadius === 'string') {
        const s = body.cardRadius.trim().toLowerCase();
        if (!['rounded', 'standard', 'sharp'].includes(s)) throw new Error('Invalid card radius selection.');
        user.cardRadius = s;
      }

      const wantsThemeChange =
        typeof body.visualEffectColor === 'string' ||
        typeof body.visualEffectSecondaryColor === 'string';
      if (wantsThemeChange) {
        if (typeof body.visualEffectColor === 'string') {
          const c = body.visualEffectColor.trim().toLowerCase();
          if (c && !/^#[0-9a-f]{6}$/.test(c)) {
            throw new Error('Invalid color hex format (expected #RRGGBB).');
          }
          user.visualEffectColor = c;
        }
        if (typeof body.visualEffectSecondaryColor === 'string') {
          const c2 = body.visualEffectSecondaryColor.trim().toLowerCase();
          if (c2 && !/^#[0-9a-f]{6}$/.test(c2)) {
            throw new Error('Invalid color hex format (expected #RRGGBB).');
          }
          user.visualEffectSecondaryColor = c2;
        }
        const isElevatedRole = user.role === 'admin' || user.role === 'super';
        const isPaidOrElevated =
          user.uid === 'dev_test_1' ||
          isElevatedRole ||
          isUserActiveElite(user) ||
          isUserActivePro(user);
        if (!isPaidOrElevated && !user.infinitePoints) {
          if (user.points < BASIC_THEME_COLOR_COST) {
            throw new Error(
              `Insufficient points (${user.points} pts available). Applying a Visual Effect Color theme as Basic costs ${BASIC_THEME_COLOR_COST} points per Set Theme click.`
            );
          }
          awardPointsLocal(
            store,
            user,
            -BASIC_THEME_COLOR_COST,
            `Set Visual Effect Color Theme (Basic Plan -${BASIC_THEME_COLOR_COST} pts)`,
            'customization'
          );
        }
      }

      if (
        Array.isArray(body.cardAnimations) ||
        body.unlockThirdCardAnimation ||
        body.unlockNextCardSlot
      ) {
        const allowedSet = new Set<string>([
          ...CARD_ANIMATION_OPTIONS.map((o) => o.id),
          ...CARD_ENTRANCE_EFFECT_OPTIONS.map((o) => o.id),
          ...CARD_EXIT_EFFECT_OPTIONS.map((o) => o.id),
        ]);
        const cleanAnims: string[] = [];
        if (Array.isArray(body.cardAnimations)) {
          for (const rawItem of body.cardAnimations) {
            const id = String(rawItem || '').trim().toLowerCase();
            if (!id) continue;
            if (!allowedSet.has(id)) {
              throw new Error(`Invalid card animation selection: "${id}".`);
            }
            if (!cleanAnims.includes(id)) cleanAnims.push(id);
          }
          if (cleanAnims.length > CARD_MAX_ANIMATION_LIMIT) {
            throw new Error(`Maximum of ${CARD_MAX_ANIMATION_LIMIT} card animations can be active at once.`);
          }
        }
        const currentEffects = parseUnlockedLoadingEffects(user.unlockedLoadingEffects);
        const currentSlots = getUnlockedCardSlotLimit(user.cardThirdAnimUnlocked, currentEffects);
        const ongoingCount = Array.isArray(body.cardAnimations)
          ? getOngoingCardAnimations(cleanAnims).length
          : 0;
        const requestedPurchase = Boolean(body.unlockThirdCardAnimation || body.unlockNextCardSlot);
        const extraSlotsNeeded = Math.max(
          ongoingCount > currentSlots ? ongoingCount - currentSlots : 0,
          requestedPurchase && currentSlots < CARD_MAX_ONGOING_SLOTS ? 1 : 0
        );
        if (extraSlotsNeeded > 0) {
          if (currentSlots + extraSlotsNeeded > CARD_MAX_ONGOING_SLOTS) {
            throw new Error(
              `Maximum of ${CARD_MAX_ONGOING_SLOTS} simultaneous ongoing card animations can be active at once.`
            );
          }
          if (!requestedPurchase) {
            throw new Error(
              `You currently have ${currentSlots} card animation slots unlocked. Pay ${CARD_EXTRA_SLOT_COST} points to unlock slot #${currentSlots + 1}.`
            );
          }
          const nextSlotLevel = Math.min(CARD_MAX_ONGOING_SLOTS, currentSlots + extraSlotsNeeded);
          const baseSlotCost = extraSlotsNeeded * CARD_EXTRA_SLOT_COST;
          const cleanCode = String(body.couponCode || '').trim().toUpperCase();
          let cardCoupon: any = null;
          if (cleanCode) {
            cardCoupon = (store.coupons || []).find((c) => c.code.toUpperCase() === cleanCode);
            const chk = isCouponCurrentlyValid(cardCoupon, 'card_animations', {
              subtotal: baseSlotCost,
              units: extraSlotsNeeded,
            });
            if (!chk.valid) throw new Error(chk.reason || 'Invalid coupon code.');
          }
          const cardQuote = calculateCustomizationQuote({
            targetScope: 'card_animations',
            baseCost: baseSlotCost,
            coupon: cardCoupon,
          });
          if (!user.infinitePoints && user.points < cardQuote.finalCost) {
            throw new Error(
              `Insufficient points (${user.points} pts available). Unlocking card animation slot #${nextSlotLevel} costs ${cardQuote.finalCost} points.`
            );
          }
          if (!user.infinitePoints && cardQuote.finalCost > 0) {
            awardPointsLocal(
              store,
              user,
              -cardQuote.finalCost,
              `Unlocked Card Animation Slot #${nextSlotLevel} (-${cardQuote.finalCost} pts)`,
              'customization'
            );
          }
          if (cardCoupon) cardCoupon.usedCount = (cardCoupon.usedCount || 0) + 1;
          if (nextSlotLevel >= 3) user.cardThirdAnimUnlocked = true;
          const slotKey = cardSlotEffectKey(nextSlotLevel);
          if (!currentEffects.includes(slotKey)) currentEffects.push(slotKey);
          const bonusKey =
            typeof body.bonusEffectKey === 'string' ? body.bonusEffectKey.trim().toLowerCase() : '';
          if (
            cardQuote.bogoEligible &&
            bonusKey &&
            (bonusKey.startsWith('style:') || bonusKey.startsWith('fx:')) &&
            !currentEffects.includes(bonusKey)
          ) {
            currentEffects.push(bonusKey);
          }
          user.unlockedLoadingEffects = JSON.stringify(currentEffects);
        }
        if (Array.isArray(body.cardAnimations)) {
          user.cardAnimations = JSON.stringify(cleanAnims);
        }
      }
      if (body.workspacePermissions && typeof body.workspacePermissions === 'object') {
        const mergedPerms = {
          ...parseWorkspacePerms(user.workspacePermissions),
          ...body.workspacePermissions,
        };
        user.workspacePermissions = JSON.stringify({
          driveSync: mergedPerms.driveSync === true,
          docsExport: mergedPerms.docsExport === true,
          sheetsSync: mergedPerms.sheetsSync === true,
          meetRooms: mergedPerms.meetRooms === true,
        });
      }
      user.updatedAt = new Date().toISOString();
      saveStore(store);
      return sanitizeUser(user, authMode) as T;
    }
  }

  if (path === '/api/me/plan' && method === 'POST') {
    if (!isElevated) throw new Error('Forbidden: Admin responsibility required.');
    const plan = body.plan === 'pro' ? 'pro' : 'basic';
    if (plan === 'basic' && (isUserActivePro(user) || isUserActiveElite(user))) {
      throw new Error(
        'Pro/Elite users cannot return to Basic until their term expires or they willingly cancel in Subscriptions and Plans.'
      );
    }
    const now = new Date();
    user.plan = plan;
    user.viewPlanMode = 'auto';
    user.proStartedAt = plan === 'pro' ? now.toISOString() : '';
    user.proExpiresAt = plan === 'pro' ? addMonthsIso(now, 1) : '';
    if (plan === 'pro') {
      ensureActivePlanHasLicenseKeyInbuilt(store, user);
    }
    user.updatedAt = now.toISOString();
    saveStore(store);
    return sanitizeUser(user, authMode) as T;
  }

  if (path === '/api/points' && method === 'GET') {
    return {
      points: user.infinitePoints ? INFINITE_POINTS_SENTINEL : user.points,
      transactions: store.pointTransactions.filter((t) => t.userId === user.id),
    } as T;
  }

  if (path === '/api/subscriptions' && method === 'GET') {
    if (ensureActivePlanHasLicenseKeyInbuilt(store, user)) {
      saveStore(store);
    }
    return {
      plan: user.plan,
      role: user.role,
      points: user.infinitePoints ? INFINITE_POINTS_SENTINEL : user.points,
      infinitePoints: Boolean(user.infinitePoints),
      proStartedAt: user.proStartedAt,
      proExpiresAt: user.proExpiresAt,
      eliteStartedAt: user.eliteStartedAt || '',
      eliteExpiresAt: user.eliteExpiresAt || '',
      activeProGifted: Boolean(user.activeProGifted),
      keys: store.licenseKeys.filter(
        (k) =>
          k.issuedToUserId === user.id ||
          k.activatedByUserId === user.id ||
          k.issuedByUserId === user.id ||
          k.issuedToEmail.toLowerCase() === user.email.toLowerCase()
      ),
      transactions: store.pointTransactions.filter((t) => t.userId === user.id),
      refundRequests: store.proRefundRequests.filter((r) => r.userId === user.id),
      planSubscriptions: (store.planSubscriptions || []).filter((s) => s.userId === user.id),
      appSubscriptions: (store.appSubscriptions || []).filter((s) => s.userId === user.id),
      materialPurchases: store.materialPurchases.filter((p) => p.buyerId === user.id),
    } as T;
  }

  if (path.startsWith('/api/coupons/available') && method === 'GET') {
    const qIdx = path.indexOf('?');
    const params = qIdx >= 0 ? new URLSearchParams(path.slice(qIdx + 1)) : new URLSearchParams();
    const allowedScopes: PricingTargetScope[] = [
      'pro_plan',
      'elite_plan',
      'apps_metered',
      'repository_rent',
      'repository_buy',
      'card_animations',
      'loading_effects',
    ];
    const rawScope = (params.get('scope') || '').trim();
    const scope = allowedScopes.includes(rawScope as PricingTargetScope)
      ? (rawScope as PricingTargetScope)
      : undefined;
    const subRaw = params.get('subtotal');
    const unitRaw = params.get('units');
    const subtotal = subRaw !== null && Number.isFinite(Number(subRaw)) ? Math.max(0, Math.round(Number(subRaw))) : undefined;
    const units = unitRaw !== null && Number.isFinite(Number(unitRaw)) ? Math.max(1, Math.round(Number(unitRaw))) : undefined;
    const all = store.coupons || [];
    const matching = all.filter((c) => {
      if (!c.isBroadcasted) return false;
      if (!scope) {
        return allowedScopes.some((s) => isCouponCurrentlyValid(c, s, { nowMs: Date.now() }).valid);
      }
      return isCouponCurrentlyValid(c, scope, { subtotal, units }).valid;
    });
    return { totalAvailable: matching.length, coupons: matching } as T;
  }

  if (path === '/api/coupons/validate' && method === 'POST') {
    const allowedScopes: PricingTargetScope[] = [
      'pro_plan',
      'elite_plan',
      'apps_metered',
      'repository_rent',
      'repository_buy',
      'card_animations',
      'loading_effects',
    ];
    const scope: PricingTargetScope = allowedScopes.includes(body.targetScope)
      ? body.targetScope
      : body.tier === 'elite'
        ? 'elite_plan'
        : 'pro_plan';
    const parsedSubtotal =
      body.baseSubtotal !== undefined && Number.isFinite(Number(body.baseSubtotal))
        ? Math.max(0, Math.round(Number(body.baseSubtotal)))
        : undefined;
    const parsedUnits =
      body.units !== undefined && Number.isFinite(Number(body.units))
        ? Math.max(1, Math.round(Number(body.units)))
        : undefined;
    const cleanCode = String(body.code || '').trim().toUpperCase();
    const coupon = cleanCode
      ? (store.coupons || []).find((c) => c.code.toUpperCase() === cleanCode)
      : null;
    if (cleanCode) {
      const chk = isCouponCurrentlyValid(coupon, scope, {
        subtotal: parsedSubtotal,
        units: parsedUnits,
      });
      if (!chk.valid) throw new Error(chk.reason || 'Invalid coupon code.');
    }
    const effectivePlan = resolveUserEffectivePlanInbuilt(user);
    const quote =
      scope === 'pro_plan' || scope === 'elite_plan'
        ? calculatePlanQuote({
            tier: scope === 'elite_plan' ? 'elite' : 'pro',
            term: body.term === 'annual' ? 'annual' : 'monthly',
            coupon,
          })
        : scope === 'card_animations' || scope === 'loading_effects'
          ? calculateCustomizationQuote({
              targetScope: scope,
              baseCost: parsedSubtotal ?? (scope === 'loading_effects' ? LOADING_CUSTOMIZATION_COST : CARD_THIRD_ANIMATION_COST),
              coupon,
            })
          : calculateRepoOrAppQuote({
              targetScope: scope,
              baseSubtotal: parsedSubtotal ?? 0,
              effectivePlan,
              role: user.role,
              coupon,
              units: parsedUnits ?? 1,
            });
    return { valid: true, coupon, quote } as T;
  }

  if (
    (path === '/api/subscriptions/redeem-points' || path === '/api/subscriptions/extend') &&
    method === 'POST'
  ) {
    const tier: 'pro' | 'elite' = body.tier === 'elite' ? 'elite' : 'pro';
    const term: 'monthly' | 'annual' = body.term === 'annual' ? 'annual' : 'monthly';
    const isAnnual = term === 'annual';
    const months = isAnnual ? 12 : 1;
    const scope: PricingTargetScope = tier === 'elite' ? 'elite_plan' : 'pro_plan';
    const cleanCoupon = String(body.couponCode || '').trim().toUpperCase();
    let coupon: any = null;
    if (cleanCoupon) {
      coupon = (store.coupons || []).find((c) => c.code.toUpperCase() === cleanCoupon);
      const chk = isCouponCurrentlyValid(coupon, scope);
      if (!chk.valid) throw new Error(chk.reason || 'Invalid coupon code.');
    }
    const quote = calculatePlanQuote({ tier, term, coupon });
    if (!user.infinitePoints && user.points < quote.finalCost) {
      throw new Error(`Insufficient points. Need ${quote.finalCost.toLocaleString()} points.`);
    }

    const hasActivePro = isUserActivePro(user);
    const proHandling =
      path === '/api/subscriptions/extend'
        ? 'keep'
        : body.proHandling === 'keep' || body.proHandling === 'cancel'
          ? body.proHandling
          : undefined;
    if (tier === 'elite' && hasActivePro && !proHandling) {
      const err = new Error(
        'Elite membership includes all Pro features. Choose whether to keep your existing Pro tenure or cancel Pro.'
      );
      (err as any).code = 'PRO_OVERLAP_CHOICE_REQUIRED';
      throw err;
    }

    const now = new Date();
    if (tier === 'elite' && hasActivePro && proHandling === 'cancel') {
      user.proStartedAt = '';
      user.proExpiresAt = '';
      user.activeProGifted = false;
      (store.planSubscriptions || []).forEach((s) => {
        if (s.userId === user.id && s.tier === 'pro' && s.status === 'active') {
          s.status = 'cancelled';
          s.cancelledAt = now.toISOString();
        }
      });
    }

    let startsAt = now.toISOString();
    let expiresAt = addMonthsIso(now, months);
    if (tier === 'pro') {
      const baseStart =
        user.proExpiresAt && new Date(user.proExpiresAt) > now ? new Date(user.proExpiresAt) : now;
      startsAt = user.proStartedAt && hasActivePro ? user.proStartedAt : now.toISOString();
      expiresAt = addMonthsIso(baseStart, months);
      user.proStartedAt = startsAt;
      user.proExpiresAt = expiresAt;
      user.activeProGifted = false;
    } else {
      const hasActiveEl = isUserActiveElite(user);
      const baseStart =
        user.eliteExpiresAt && new Date(user.eliteExpiresAt) > now
          ? new Date(user.eliteExpiresAt)
          : now;
      startsAt = user.eliteStartedAt && hasActiveEl ? user.eliteStartedAt : now.toISOString();
      expiresAt = addMonthsIso(baseStart, months);
      user.eliteStartedAt = startsAt;
      user.eliteExpiresAt = expiresAt;
    }

    if (!user.infinitePoints) {
      user.points = Math.max(0, user.points - quote.finalCost);
    } else {
      user.points = INFINITE_POINTS_SENTINEL;
    }
    user.plan = tier === 'elite' || !isUserActiveElite(user) ? tier : 'elite';
    user.viewPlanMode = 'auto';
    user.lastExpiryReminderFor = '';
    user.updatedAt = now.toISOString();
    if (coupon) coupon.usedCount = (coupon.usedCount || 0) + 1;

    const generatedKeyCode = tier === 'elite' ? generate12CharKey(store) : generate8CharKey(store);
    store.licenseKeys.unshift({
      id: nextId(store, 'licenseKeys'),
      keyCode: generatedKeyCode,
      keyType: tier,
      durationMonths: months,
      sourceType: 'points',
      noRefund: false,
      pointsPaid: quote.finalCost,
      platformFee: quote.platformFee,
      couponCode: quote.appliedCouponCode,
      issuedToUserId: user.id,
      issuedToEmail: user.email,
      issuedByUserId: user.id,
      activationExpiresAt: expiresAt,
      activatedByUserId: user.id,
      activatedAt: startsAt,
      subStartsAt: startsAt,
      subEndsAt: expiresAt,
      cancelledAt: '',
      status: 'active',
      createdAt: now.toISOString(),
    });

    (store.planSubscriptions ||= []).unshift({
      id: nextId(store, 'planSubscriptions'),
      userId: user.id,
      tier,
      term,
      sourceType: 'points',
      keyCode: generatedKeyCode,
      noRefund: false,
      baseCost: quote.baseSubtotal,
      platformFee: quote.platformFee,
      couponCode: quote.appliedCouponCode,
      totalCost: quote.finalCost,
      status: 'active',
      startedAt: startsAt,
      expiresAt,
      cancelledAt: '',
      refundAmount: 0,
      createdAt: now.toISOString(),
    });
    store.pointTransactions.unshift({
      id: nextId(store, 'pointTransactions'),
      userId: user.id,
      amount: -quote.finalCost,
      reason: `${isAnnual ? 'Annual' : 'Monthly'} ${tier === 'elite' ? 'Elite' : 'Pro'} (${quote.finalCost} pts incl. ${quote.platformFee} fee)`,
      category: tier === 'elite' ? 'elite_purchase' : 'pro_purchase',
      createdAt: now.toISOString(),
    });
    sendSystemMail(store, {
      recipient: user,
      senderLabel: 'Subscriptions',
      subject: `${tier === 'elite' ? 'Elite' : 'Pro'} Plan Purchase Confirmation (${generatedKeyCode})`,
      body: `Active until ${expiresAt.slice(0, 10)} (${quote.finalCost} pts deducted, incl. ${quote.platformFee} non-refundable fee).\nLinked License Key: ${generatedKeyCode}`,
      notifTitle: `${tier === 'elite' ? 'Elite' : 'Pro'} Activated`,
      notifMessage: `Active until ${expiresAt.slice(0, 10)}. Key ${generatedKeyCode} linked.`,
      notifType: 'subscription',
    });
    saveStore(store);
    return {
      user: sanitizeUser(user, authMode),
      keyCode: generatedKeyCode,
      message: `${isAnnual ? 'Annual' : 'Monthly'} ${tier === 'elite' ? 'Elite' : 'Pro'} activated until ${expiresAt.slice(0, 10)}.`,
    } as T;
  }

  if (path === '/api/subscriptions/purchase-key' && method === 'POST') {
    const keyType: 'pro' | 'elite' =
      body.tier === 'elite' || body.keyType === 'elite' ? 'elite' : 'pro';
    const term: 'monthly' | 'annual' = body.term === 'annual' ? 'annual' : 'monthly';
    const isAnnual = term === 'annual';
    const scope: PricingTargetScope = keyType === 'elite' ? 'elite_plan' : 'pro_plan';
    const cleanCoupon = String(body.couponCode || '').trim().toUpperCase();
    let coupon: any = null;
    if (cleanCoupon) {
      coupon = (store.coupons || []).find((c) => c.code.toUpperCase() === cleanCoupon);
      const chk = isCouponCurrentlyValid(coupon, scope);
      if (!chk.valid) throw new Error(chk.reason || 'Invalid coupon code.');
    }
    const quote = calculatePlanQuote({ tier: keyType, term, coupon });
    if (!user.infinitePoints && user.points < quote.finalCost) {
      throw new Error(`Insufficient points. Need ${quote.finalCost.toLocaleString()} points.`);
    }
    let target = user;
    if (body.recipientEmail && String(body.recipientEmail).trim()) {
      const found = store.users.find((u) => matchRecipientToken(String(body.recipientEmail), u));
      if (!found) throw new Error(`Registered user "${body.recipientEmail}" not found.`);
      target = found;
    }
    if (!user.infinitePoints) {
      awardPointsLocal(
        store,
        user,
        -quote.finalCost,
        `Purchased ${keyType === 'elite' ? '12-char Elite' : '8-char Pro'} Key for ${target.email}`,
        keyType === 'elite' ? 'elite_key_purchase' : 'pro_key_purchase'
      );
    }
    if (coupon) coupon.usedCount = (coupon.usedCount || 0) + 1;
    const now = new Date();
    const keyCode = keyType === 'elite' ? generate12CharKey(store) : generate8CharKey(store);
    const keyRec = {
      id: nextId(store, 'licenseKeys'),
      keyCode,
      keyType,
      durationMonths: isAnnual ? 12 : 1,
      sourceType: 'points',
      noRefund: false,
      pointsPaid: quote.finalCost,
      platformFee: quote.platformFee,
      couponCode: quote.appliedCouponCode,
      issuedToUserId: target.id,
      issuedToEmail: target.email,
      issuedByUserId: user.id,
      activationExpiresAt: addYearsIso(now, 1),
      activatedByUserId: null,
      activatedAt: '',
      subStartsAt: '',
      subEndsAt: '',
      cancelledAt: '',
      status: 'unused',
      createdAt: now.toISOString(),
    };
    store.licenseKeys.unshift(keyRec);
    sendSystemMail(store, {
      recipient: target,
      senderId: user.id,
      senderLabel: 'Subscriptions',
      subject: `Your ASAN-Study_tool ${keyType === 'elite' ? '12-Char Elite' : '8-Char Pro'} Key (${keyRec.keyCode})`,
      body: `Key: ${keyRec.keyCode}\nUse Before: ${keyRec.activationExpiresAt.slice(0, 10)}`,
      notifTitle: `Key ${keyRec.keyCode}`,
      notifMessage: 'Check Tool Mail for your activation key.',
      notifType: 'license',
    });
    saveStore(store);
    return { key: keyRec, recipientEmail: target.email } as T;
  }

  if (path === '/api/subscriptions/redeem-key' && method === 'POST') {
    const keyCode = String(body.keyCode || '').trim().toUpperCase();
    if (keyCode.length !== 8 && keyCode.length !== 12) {
      throw new Error('License keys must be 8 characters (Pro) or 12 characters (Elite).');
    }
    if (keyCode === CONSTANT_ADMIN_LICENSE_KEY) {
      if (!user.adminAuthorized && user.email.toLowerCase() !== ADMIN_OWNER_EMAIL) {
        throw new Error('Admin access is strictly hand-selected by the workspace owner.');
      }
      user.role = user.email.toLowerCase() === ADMIN_OWNER_EMAIL ? 'super' : 'admin';
      user.adminAuthorized = true;
      saveStore(store);
      return { user: sanitizeUser(user, authMode), kind: 'admin', message: 'Admin responsibility activated.' } as T;
    }
    const keyRow = store.licenseKeys.find((k) => k.keyCode === keyCode);
    if (!keyRow) throw new Error(`Invalid ${keyCode.length}-character license key.`);
    if (keyRow.status !== 'unused' || keyRow.activatedByUserId != null) {
      throw new Error(`This license key has already been used (${keyRow.status}).`);
    }
    if (
      keyRow.sourceType === 'admin_gift' &&
      keyRow.issuedToUserId &&
      keyRow.issuedToUserId !== user.id
    ) {
      throw new Error('This gifted Pro activation key is locked to its recipient.');
    }
    const now = new Date();
    if (new Date(keyRow.activationExpiresAt) < now) {
      keyRow.status = 'expired';
      saveStore(store);
      throw new Error('This license key has expired.');
    }
    const tier: 'pro' | 'elite' = keyRow.keyType === 'elite' || keyCode.length === 12 ? 'elite' : 'pro';
    const hasActivePro = isUserActivePro(user);
    if (tier === 'elite' && hasActivePro && body.proHandling !== 'keep' && body.proHandling !== 'cancel') {
      const err = new Error('Elite membership includes all Pro features. Choose keep or cancel Pro.');
      (err as any).code = 'PRO_OVERLAP_CHOICE_REQUIRED';
      throw err;
    }
    if (tier === 'elite' && hasActivePro && body.proHandling === 'cancel') {
      user.proStartedAt = '';
      user.proExpiresAt = '';
      user.activeProGifted = false;
    }
    const months = keyRow.durationMonths === 12 ? 12 : 1;
    let subStartsAt = now.toISOString();
    let subEndsAt = addMonthsIso(now, months);
    if (tier === 'pro') {
      const baseStart = user.proExpiresAt && new Date(user.proExpiresAt) > now ? new Date(user.proExpiresAt) : now;
      subStartsAt = user.proStartedAt && hasActivePro ? user.proStartedAt : now.toISOString();
      subEndsAt = addMonthsIso(baseStart, months);
      user.proStartedAt = subStartsAt;
      user.proExpiresAt = subEndsAt;
      user.activeProGifted = Boolean(keyRow.sourceType === 'admin_gift' || keyRow.noRefund);
    } else {
      const baseStart = user.eliteExpiresAt && new Date(user.eliteExpiresAt) > now ? new Date(user.eliteExpiresAt) : now;
      subStartsAt = user.eliteStartedAt && isUserActiveElite(user) ? user.eliteStartedAt : now.toISOString();
      subEndsAt = addMonthsIso(baseStart, months);
      user.eliteStartedAt = subStartsAt;
      user.eliteExpiresAt = subEndsAt;
    }
    keyRow.status = 'active';
    keyRow.activatedByUserId = user.id;
    keyRow.activatedAt = now.toISOString();
    keyRow.subStartsAt = subStartsAt;
    keyRow.subEndsAt = subEndsAt;
    user.plan = tier === 'elite' || !isUserActiveElite(user) ? tier : 'elite';
    user.viewPlanMode = 'auto';
    user.updatedAt = now.toISOString();
    (store.planSubscriptions ||= []).unshift({
      id: nextId(store, 'planSubscriptions'),
      userId: user.id,
      tier,
      term: months === 12 ? 'annual' : 'monthly',
      sourceType: keyRow.sourceType || 'key',
      keyCode: keyRow.keyCode,
      noRefund: Boolean(keyRow.noRefund),
      baseCost: Math.max(0, Number(keyRow.pointsPaid || 0) - Number(keyRow.platformFee || 0)),
      platformFee: Number(keyRow.platformFee || 0),
      couponCode: keyRow.couponCode || '',
      totalCost: Number(keyRow.pointsPaid || 0),
      status: 'active',
      startedAt: subStartsAt,
      expiresAt: subEndsAt,
      cancelledAt: '',
      refundAmount: 0,
      createdAt: now.toISOString(),
    });
    saveStore(store);
    return {
      user: sanitizeUser(user, authMode),
      kind: tier,
      message: `${tier === 'elite' ? 'Elite' : 'Pro'} plan activated until ${subEndsAt.slice(0, 10)}.`,
    } as T;
  }

  if (path === '/api/subscriptions/cancel-pro' && method === 'POST') {
    const targetTier: 'pro' | 'elite' =
      body.tier === 'elite'
        ? 'elite'
        : body.tier === 'pro'
          ? 'pro'
          : isUserActiveElite(user)
            ? 'elite'
            : 'pro';
    if (targetTier === 'elite' && !isUserActiveElite(user)) {
      throw new Error('No active Elite subscription found to cancel.');
    }
    if (targetTier === 'pro' && !isUserActivePro(user)) {
      throw new Error('No active Pro subscription found to cancel.');
    }
    const now = new Date();
    const activeKey = store.licenseKeys.find(
      (k) =>
        k.activatedByUserId === user.id &&
        k.status === 'active' &&
        (k.keyType || 'pro') === targetTier
    );
    const activeSub = (store.planSubscriptions || []).find(
      (s) => s.userId === user.id && s.status === 'active' && s.tier === targetTier
    );
    const isAdminGift =
      targetTier === 'pro' &&
      (Boolean(user.activeProGifted) ||
        Boolean(activeKey?.noRefund) ||
        activeKey?.sourceType === 'admin_gift' ||
        Boolean(activeSub?.noRefund));
    const recentTx = store.pointTransactions.find(
      (t) =>
        t.userId === user.id &&
        t.amount < 0 &&
        (targetTier === 'elite'
          ? t.category === 'elite_purchase' || t.category === 'elite_key_purchase'
          : t.category === 'pro_purchase' || t.category === 'pro_key_purchase') &&
        t.verificationStatus !== 'reverted'
    );
    const pointsPaid = isAdminGift
      ? 0
      : activeSub?.totalCost || (recentTx ? Math.abs(recentTx.amount) : 0);
    const startedAt =
      targetTier === 'elite' ? user.eliteStartedAt || '' : user.proStartedAt || '';
    const expiresAt =
      targetTier === 'elite' ? user.eliteExpiresAt || '' : user.proExpiresAt || '';
    const calc = calculateCancellationRefund({
      pointsPaid,
      platformFee: isAdminGift ? 0 : PLAN_PLATFORM_FEE,
      noRefund: isAdminGift,
      startedAt,
      expiresAt,
      purchaseType: 'timed',
    });

    if (targetTier === 'elite') {
      user.eliteStartedAt = '';
      user.eliteExpiresAt = '';
      user.plan = isUserActivePro(user) ? 'pro' : 'basic';
    } else {
      user.proStartedAt = '';
      user.proExpiresAt = '';
      user.activeProGifted = false;
      user.plan = isUserActiveElite(user) ? 'elite' : 'basic';
    }
    user.viewPlanMode = 'auto';
    user.lastExpiryReminderFor = '';
    user.updatedAt = now.toISOString();
    if (activeKey) {
      activeKey.status = 'cancelled';
      activeKey.cancelledAt = now.toISOString();
    }
    if (activeSub) {
      activeSub.status = 'cancelled';
      activeSub.cancelledAt = now.toISOString();
      activeSub.refundAmount = calc.requestedRefundPoints;
    }

    let refundRequest = null;
    if (!isAdminGift) {
      refundRequest = {
        id: nextId(store, 'proRefundRequests'),
        userId: user.id,
        userEmail: user.email,
        username: user.username,
        displayName: user.displayName,
        shortUid: user.shortUid,
        planTerm: calc.planTerm,
        refundBasis: calc.refundBasis,
        pointsPaid: calc.pointsPaid,
        remainingPercent: calc.remainingPercent,
        remainingDays: calc.remainingDays,
        totalDays: calc.totalDays,
        requestedRefundPoints: calc.requestedRefundPoints,
        userReason:
          String(body.reason || '').trim().slice(0, 500) ||
          'Willing subscription cancellation',
        status: 'pending',
        adminNote: '',
        reviewedByUserId: null,
        reviewedByLabel: '',
        reviewedAt: '',
        createdAt: now.toISOString(),
      };
      store.proRefundRequests.unshift(refundRequest);
    }
    saveStore(store);
    return {
      user: sanitizeUser(user, authMode),
      refundRequest,
      message: isAdminGift
        ? 'Admin-gifted Pro plan cancelled (No Refund Policy: 0 points refunded).'
        : `${targetTier === 'elite' ? 'Elite' : 'Pro'} cancelled. Refund request for ${calc.requestedRefundPoints} pts (excluding 25-pt platform fee) submitted for Admin approval.`,
    } as T;
  }

  // --- TASKS ---
  if (path === '/api/tasks') {
    if (method === 'GET') return store.tasks.filter((t) => t.userId === user.id) as T;
    if (method === 'POST') {
      const now = new Date().toISOString();
      const created = {
        id: nextId(store, 'tasks'),
        userId: user.id,
        title: String(body.title || 'Task'),
        description: String(body.description || ''),
        subject: String(body.subject || 'General'),
        priority: String(body.priority || 'medium'),
        status: 'todo',
        dueDate: String(body.dueDate || ''),
        dueTime: String(body.dueTime || ''),
        createdAt: now,
        updatedAt: now,
      };
      store.tasks.unshift(created);
      saveStore(store);
      return created as T;
    }
  }
  if (path.startsWith('/api/tasks/')) {
    const id = Number(path.split('/').pop());
    if (method === 'PATCH') {
      const item = store.tasks.find((t) => t.id === id && t.userId === user.id);
      if (item) {
        Object.assign(item, body, { updatedAt: new Date().toISOString() });
        saveStore(store);
      }
      return item as T;
    }
    if (method === 'DELETE') {
      store.tasks = store.tasks.filter((t) => !(t.id === id && t.userId === user.id));
      saveStore(store);
      return { ok: true } as T;
    }
  }

  // --- CALENDAR EVENTS ---
  if (path === '/api/events') {
    if (method === 'GET') {
      return store.calendarEvents
        .filter((e) => e.userId === user.id)
        .sort((a, b) => `${a.eventDate} ${a.eventTime}`.localeCompare(`${b.eventDate} ${b.eventTime}`)) as T;
    }
    if (method === 'POST') {
      const studyVerified = isStudyRelatedEvent(String(body.title || ''), body.category, body.notes);
      const rewards = getStoreRewards(store);
      const pointsAwarded = studyVerified ? rewards.calendarStudyEvent : 0;
      const created = {
        id: nextId(store, 'calendarEvents'),
        userId: user.id,
        title: String(body.title || ''),
        eventDate: String(body.eventDate || ''),
        eventTime: String(body.eventTime || '09:00'),
        category: String(body.category || 'study'),
        notes: String(body.notes || ''),
        meetLink: String(body.meetLink || ''),
        createdAt: new Date().toISOString(),
      };
      store.calendarEvents.push(created);
      if (pointsAwarded > 0) {
        awardPointsLocal(store, user, pointsAwarded, `Study Calendar Event: ${created.title}`, 'calendar_study');
      }
      saveStore(store);
      return { event: created, pointsAwarded, studyVerified } as T;
    }
  }
  if (path === '/api/events/bulk' && method === 'POST') {
    const datesRaw = Array.isArray(body.dates) ? body.dates : [];
    const uniqueDates = Array.from(
      new Set(
        datesRaw.map((d: unknown) => String(d).trim()).filter((d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d))
      )
    ).sort();
    if (uniqueDates.length === 0) throw new Error('Please provide at least one valid date (YYYY-MM-DD).');
    if (uniqueDates.length > 366) throw new Error('Maximum 366 dates can be created per series.');
    const studyVerified = isStudyRelatedEvent(String(body.title || ''), body.category, body.notes);
    const rewards = getStoreRewards(store);
    const pointsAwarded = studyVerified ? rewards.calendarStudyEvent : 0;
    const now = new Date().toISOString();
    const created = uniqueDates.map((eventDate) => {
      const row = {
        id: nextId(store, 'calendarEvents'),
        userId: user.id,
        title: String(body.title || ''),
        eventDate,
        eventTime: String(body.eventTime || '09:00'),
        category: String(body.category || 'study'),
        notes: String(body.notes || ''),
        meetLink: String(body.meetLink || ''),
        createdAt: now,
      };
      store.calendarEvents.push(row);
      return row;
    });
    if (pointsAwarded > 0) {
      awardPointsLocal(
        store,
        user,
        pointsAwarded,
        `Study Calendar Series (${uniqueDates.length} dates): ${String(body.title || '')}`,
        'calendar_study'
      );
    }
    saveStore(store);
    return { events: created, count: created.length, pointsAwarded, studyVerified } as T;
  }
  if (path.startsWith('/api/events/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    store.calendarEvents = store.calendarEvents.filter((e) => !(e.id === id && e.userId === user.id));
    saveStore(store);
    return { ok: true } as T;
  }

  // --- EXAM COUNTDOWN TIMERS ---
  if (path === '/api/countdowns' && method === 'POST') {
    const title = String(body.title || '').trim().slice(0, 140);
    const targetDate = String(body.targetDate || '').trim().slice(0, 16);
    const targetTime = String(body.targetTime || '').trim().slice(0, 10);
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      throw new Error('Countdown name and valid date (YYYY-MM-DD) are required.');
    }
    if (!store.examCountdowns) store.examCountdowns = [];
    const created = {
      id: nextId(store, 'examCountdowns'),
      userId: user.id,
      scope: 'user',
      title,
      category: String(body.category || 'Personal Exam').trim().slice(0, 60),
      targetDate,
      targetTime,
      pinnedByDefault: false,
      createdByLabel: user.username ? `@${user.username}` : user.displayName,
      createdAt: new Date().toISOString(),
    };
    store.examCountdowns.push(created);
    saveStore(store);
    return created as T;
  }
  if (path.startsWith('/api/countdowns/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    const item = (store.examCountdowns || []).find((c) => c.id === id);
    if (!item) throw new Error('Countdown not found.');
    if (item.scope === 'admin' && !isElevated) throw new Error('Only Admin or Super can remove top-level exam countdowns.');
    if (item.scope !== 'admin' && item.userId !== user.id && !isElevated) throw new Error('You can only delete your own countdowns.');
    store.examCountdowns = (store.examCountdowns || []).filter((c) => c.id !== id);
    saveStore(store);
    return { ok: true } as T;
  }
  if (path === '/api/admin/countdowns' && method === 'POST') {
    if (!isElevated) throw new Error('Forbidden: Admin responsibility required.');
    const title = String(body.title || '').trim().slice(0, 140);
    const targetDate = String(body.targetDate || '').trim().slice(0, 16);
    const targetTime = String(body.targetTime || '').trim().slice(0, 10);
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      throw new Error('Exam name and valid target date (YYYY-MM-DD) are required.');
    }
    if (!store.examCountdowns) store.examCountdowns = [];
    const created = {
      id: nextId(store, 'examCountdowns'),
      userId: null,
      scope: 'admin',
      title,
      category: String(body.category || 'National Exam').trim().slice(0, 60),
      targetDate,
      targetTime,
      pinnedByDefault: Boolean(body.pinnedByDefault),
      createdByLabel: user.username ? `@${user.username}` : user.displayName,
      createdAt: new Date().toISOString(),
    };
    store.examCountdowns.push(created);
    saveStore(store);
    return created as T;
  }
  if (path.startsWith('/api/admin/countdowns/') && method === 'DELETE') {
    if (!isElevated) throw new Error('Forbidden: Admin responsibility required.');
    const id = Number(path.split('/').pop());
    store.examCountdowns = (store.examCountdowns || []).filter((c) => c.id !== id);
    saveStore(store);
    return { ok: true } as T;
  }

  // --- NOTEBOOKS & A4 PAGES ---
  if (path === '/api/notebooks') {
    if (method === 'GET') {
      return {
        notebooks: store.notebooks.filter((n) => n.userId === user.id),
        pages: store.notePages.filter((p) => p.userId === user.id),
      } as T;
    }
    if (method === 'POST') {
      const now = new Date().toISOString();
      const created = {
        id: nextId(store, 'notebooks'),
        userId: user.id,
        title: String(body.title || 'Notebook'),
        subject: String(body.subject || 'General'),
        color: String(body.color || '#2563EB'),
        createdAt: now,
        updatedAt: now,
      };
      store.notebooks.unshift(created);
      saveStore(store);
      return created as T;
    }
  }
  if (path.startsWith('/api/notebooks/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    store.notebooks = store.notebooks.filter((n) => !(n.id === id && n.userId === user.id));
    store.notePages = store.notePages.filter((p) => !(p.notebookId === id && p.userId === user.id));
    saveStore(store);
    return { ok: true } as T;
  }
  if (path === '/api/note-pages' && method === 'POST') {
    const now = new Date().toISOString();
    const title = String(body.title || 'Untitled Note');
    const sectionName = String(body.sectionName || 'General');
    const rewards = getStoreRewards(store);
    const studyVerified = isStudyRelatedEvent(title, sectionName);
    const pointsAwarded = studyVerified && rewards.noteCreate > 0 ? rewards.noteCreate : 0;
    const created = {
      id: nextId(store, 'notePages'),
      userId: user.id,
      notebookId: Number(body.notebookId),
      sectionName,
      title,
      pagesData: Array.isArray(body.pagesData) ? body.pagesData : [],
      createdAt: now,
      updatedAt: now,
    };
    store.notePages.unshift(created);
    if (pointsAwarded > 0) {
      awardPointsLocal(store, user, pointsAwarded, `Study A4 Note: ${title}`, 'note_create');
    }
    saveStore(store);
    return { ...created, pointsAwarded } as T;
  }
  if (path.startsWith('/api/note-pages/')) {
    const id = Number(path.split('/').pop());
    if (method === 'PATCH') {
      const item = store.notePages.find((p) => p.id === id && p.userId === user.id);
      if (item) {
        Object.assign(item, body, { updatedAt: new Date().toISOString() });
        saveStore(store);
      }
      return item as T;
    }
    if (method === 'DELETE') {
      store.notePages = store.notePages.filter((p) => !(p.id === id && p.userId === user.id));
      saveStore(store);
      return { ok: true } as T;
    }
  }

  // --- EXAMS & STUDY LOGS ---
  if (path === '/api/exams') {
    if (method === 'GET') return store.examSchedules.filter((ex) => ex.userId === user.id) as T;
    if (method === 'POST') {
      const created = {
        id: nextId(store, 'examSchedules'),
        userId: user.id,
        subject: String(body.subject || ''),
        paperName: String(body.paperName || ''),
        examType: String(body.examType || 'JEE Main'),
        customExamType: String(body.customExamType || ''),
        readingMinutes: Number(body.readingMinutes) || 0,
        writingMinutes: Number(body.writingMinutes) || 60,
        seatingTime: String(body.seatingTime || ''),
        alarmEnabled: Boolean(body.alarmEnabled ?? true),
        hourlyAlarm: Boolean(body.hourlyAlarm ?? true),
        status: String(body.status || 'scheduled'),
        createdAt: new Date().toISOString(),
      };
      store.examSchedules.unshift(created);
      saveStore(store);
      return created as T;
    }
  }
  if (path.startsWith('/api/exams/')) {
    const id = Number(path.split('/').pop());
    if (method === 'PATCH') {
      const item = store.examSchedules.find((ex) => ex.id === id && ex.userId === user.id);
      if (item) {
        item.status = String(body.status || 'completed');
        saveStore(store);
      }
      return item as T;
    }
    if (method === 'DELETE') {
      store.examSchedules = store.examSchedules.filter((ex) => !(ex.id === id && ex.userId === user.id));
      saveStore(store);
      return { ok: true } as T;
    }
  }

  if (path === '/api/study-logs') {
    if (method === 'GET') return store.studyLogs.filter((l) => l.userId === user.id) as T;
    if (method === 'POST') {
      const dur = Math.max(0, Math.round(Number(body.durationSeconds) || 0));
      const isExamMode = body.mode === 'test_timer' || body.mode === 'exam_timer';
      const blocks = Math.floor(dur / 1800);
      const rewards = getStoreRewards(store);
      const pointsAwarded = isExamMode ? blocks * rewards.examTimer30Min : 0;
      const created = {
        id: nextId(store, 'studyLogs'),
        userId: user.id,
        mode: String(body.mode || 'basic_timer'),
        label: String(body.label || 'Study Session'),
        durationSeconds: dur,
        createdAt: new Date().toISOString(),
      };
      store.studyLogs.unshift(created);
      if (pointsAwarded > 0) {
        awardPointsLocal(store, user, pointsAwarded, `Exam Timer Session: ${created.label}`, 'exam_timer');
      }
      saveStore(store);
      return { log: created, pointsAwarded } as T;
    }
  }

  // --- TOOL USERS & MESSAGES ---
  if (path === '/api/tool-users' && method === 'GET') {
    return store.users.map((u) => ({
      id: u.id,
      shortUid: u.shortUid,
      email: u.email,
      displayName: u.displayName,
      username: u.username,
      photoUrl: u.photoUrl || '',
      plan: u.plan,
      role: u.role,
      contributorApproved: u.contributorApproved,
      eliteVisualEffects: u.eliteVisualEffects !== false,
      eliteRingStyle: u.eliteRingStyle || 'default',
      visualEffectColor: u.visualEffectColor || '',
      visualEffectSecondaryColor: u.visualEffectSecondaryColor || '',
      cardAnimations: parseCardAnimations(u.cardAnimations, u.plan, u.role),
    })) as T;
  }

  if (path === '/api/messages') {
    if (method === 'GET') {
      return store.userMessages.filter(
        (m) => m.senderId === user.id || m.recipientId === user.id || m.visibility === 'public'
      ) as T;
    }
    if (method === 'POST') {
      const vis = ['direct', 'self', 'public'].includes(body.visibility) ? body.visibility : 'direct';
      if (body.isAdminMail && !isElevated) throw new Error('Only Admins can send Admin Mail.');
      const createdRows: any[] = [];
      const bodyHtml = typeof body.bodyHtml === 'string' ? body.bodyHtml : '';
      const attachments = Array.isArray(body.attachments) ? body.attachments : [];
      const questionSpec = body.questionSpec && typeof body.questionSpec === 'object' ? body.questionSpec : null;
      if (vis === 'self') {
        const c = {
          id: nextId(store, 'userMessages'),
          senderId: user.id,
          recipientId: user.id,
          senderEmail: user.email,
          senderUsername: user.username,
          recipientEmail: user.email,
          recipientUsername: user.username,
          visibility: 'self',
          isAdminMail: Boolean(body.isAdminMail),
          recipientSummary: 'Self Archive',
          subject: String(body.subject),
          body: String(body.body),
          bodyHtml,
          attachments,
          questionSpec,
          attachmentTitle: String(body.attachmentTitle || ''),
          attachmentNoteId: body.attachmentNoteId ?? null,
          isRead: false,
          createdAt: new Date().toISOString(),
        };
        store.userMessages.unshift(c);
        createdRows.push(c);
      } else if (vis === 'public') {
        const c = {
          id: nextId(store, 'userMessages'),
          senderId: user.id,
          recipientId: null,
          senderEmail: user.email,
          senderUsername: user.username,
          recipientEmail: 'public@asan-study-tool',
          recipientUsername: 'public',
          visibility: 'public',
          isAdminMail: Boolean(body.isAdminMail),
          recipientSummary: 'Public Community Board',
          subject: String(body.subject),
          body: String(body.body),
          bodyHtml,
          attachments,
          questionSpec,
          attachmentTitle: String(body.attachmentTitle || ''),
          attachmentNoteId: body.attachmentNoteId ?? null,
          isRead: false,
          createdAt: new Date().toISOString(),
        };
        store.userMessages.unshift(c);
        createdRows.push(c);
        pushNotification(store, {
          userId: null,
          senderId: user.id,
          senderLabel: body.isAdminMail ? 'Admin Public Mail' : `@${user.username}`,
          title: String(body.subject),
          message: String(body.body).slice(0, 120),
          type: body.isAdminMail ? 'admin_mail' : 'mail',
        });
      } else {
        const tokens: string[] = Array.isArray(body.recipients)
          ? body.recipients.map((r: unknown) => String(r).trim()).filter(Boolean)
          : typeof body.recipientEmail === 'string'
            ? body.recipientEmail.split(',').map((r: string) => r.trim()).filter(Boolean)
            : [];
        if (tokens.length === 0) throw new Error('Enter at least one recipient.');
        const matched = tokens.map((t) => {
          const u = store.users.find((x) => matchRecipientToken(t, x));
          if (!u) throw new Error(`Recipient not found: ${t}`);
          return u;
        });
        const summary = matched.map((r) => `@${r.username}`).join(', ');
        for (const rec of matched) {
          const c = {
            id: nextId(store, 'userMessages'),
            senderId: user.id,
            recipientId: rec.id,
            senderEmail: user.email,
            senderUsername: user.username,
            recipientEmail: rec.email,
            recipientUsername: rec.username,
            visibility: 'direct',
            isAdminMail: Boolean(body.isAdminMail),
            recipientSummary: summary,
            subject: String(body.subject),
            body: String(body.body),
            bodyHtml,
            attachments,
            questionSpec,
            attachmentTitle: String(body.attachmentTitle || ''),
            attachmentNoteId: body.attachmentNoteId ?? null,
            isRead: false,
            createdAt: new Date().toISOString(),
          };
          store.userMessages.unshift(c);
          createdRows.push(c);
          pushNotification(store, {
            userId: rec.id,
            senderId: user.id,
            senderLabel: body.isAdminMail ? 'Admin Mail' : `@${user.username}`,
            title: String(body.subject),
            message: String(body.body).slice(0, 140),
            type: body.isAdminMail ? 'admin_mail' : 'mail',
          });
        }
      }
      saveStore(store);
      return createdRows as T;
    }
  }
  if (path.endsWith('/read') && path.startsWith('/api/messages/') && method === 'PATCH') {
    const id = Number(path.split('/')[3]);
    const item = store.userMessages.find((m) => m.id === id && m.recipientId === user.id);
    if (item) {
      item.isRead = true;
      saveStore(store);
    }
    return (item || { ok: true }) as T;
  }
  if (path.startsWith('/api/messages/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    store.userMessages = store.userMessages.filter(
      (m) => !(m.id === id && (m.senderId === user.id || m.recipientId === user.id))
    );
    saveStore(store);
    return { ok: true } as T;
  }

  // --- NOTIFICATIONS ---
  if (path === '/api/notifications') {
    if (method === 'GET') {
      return store.notifications.filter((n) => n.userId === user.id || n.userId === null) as T;
    }
    if (method === 'POST') {
      const target = String(body.targetRecipient || '').trim();
      const isBroadcast = !target || target.toLowerCase() === 'all';
      if (isBroadcast && !isElevated) throw new Error('Only Admins can broadcast global notifications.');
      const rec = isBroadcast ? null : store.users.find((u) => matchRecipientToken(target, u));
      if (!isBroadcast && !rec) throw new Error(`Recipient "${target}" not found.`);
      const created = {
        id: nextId(store, 'notifications'),
        userId: rec ? rec.id : null,
        senderId: user.id,
        senderLabel: isElevated ? `${user.role === 'super' ? 'Super' : 'Admin'} (@${user.username})` : `@${user.username}`,
        title: String(body.title || ''),
        message: String(body.message || ''),
        type: String(body.type || 'ping'),
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      store.notifications.unshift(created);
      saveStore(store);
      return created as T;
    }
  }
  if (path === '/api/notifications/read-all' && method === 'PATCH') {
    let changed = false;
    for (const item of store.notifications) {
      if ((item.userId === user.id || item.userId === null) && !item.isRead) {
        item.isRead = true;
        changed = true;
      }
    }
    if (changed) saveStore(store);
    return { ok: true } as T;
  }
  if (path.endsWith('/read') && path.startsWith('/api/notifications/') && method === 'PATCH') {
    const id = Number(path.split('/')[3]);
    const item = store.notifications.find((n) => n.id === id && (n.userId === user.id || n.userId === null));
    if (item) {
      item.isRead = true;
      saveStore(store);
    }
    return { ok: true } as T;
  }

  // --- STUDY MATERIALS ---
  if (path === '/api/study-materials' && method === 'GET') {
    const isContribOrAdmin = isElevated || (user.role === 'contributor' && user.contributorApproved);
    const visible = isContribOrAdmin
      ? store.studyMaterials
      : store.studyMaterials.filter((m) => m.category === 'question_paper' || m.uploaderId === user.id);
    return {
      materials: visible,
      purchases: store.materialPurchases.filter((p) => p.buyerId === user.id),
      contributorAccess: isContribOrAdmin,
      contributorRequested: Boolean(user.contributorRequested),
    } as T;
  }
  if (path.endsWith('/acquire') && path.startsWith('/api/study-materials/') && method === 'POST') {
    const id = Number(path.split('/')[3]);
    const item = store.studyMaterials.find((m) => m.id === id);
    if (!item) throw new Error('Study material not found.');
    const accessType = body.accessType === 'buy' ? 'buy' : 'rent';
    const hours = accessType === 'rent' ? Math.max(1, Number(body.hours) || 1) : 0;
    const rawBaseCost = accessType === 'buy' ? item.buyCost || item.hourlyRentCost * 4 : item.hourlyRentCost * hours;
    const scope: PricingTargetScope = accessType === 'buy' ? 'repository_buy' : 'repository_rent';
    const cleanCoupon = String(body.couponCode || '').trim().toUpperCase();
    let coupon: any = null;
    if (cleanCoupon) {
      coupon = (store.coupons || []).find((c) => c.code.toUpperCase() === cleanCoupon);
      const chk = isCouponCurrentlyValid(coupon, scope, {
        subtotal: rawBaseCost,
        units: accessType === 'rent' ? hours : 1,
      });
      if (!chk.valid) throw new Error(chk.reason || 'Invalid coupon code.');
    }
    const quote = calculateRepoOrAppQuote({
      targetScope: scope,
      baseSubtotal: rawBaseCost,
      effectivePlan: resolveUserEffectivePlanInbuilt(user),
      role: user.role,
      coupon,
      units: accessType === 'rent' ? hours : 1,
    });
    if (!user.infinitePoints && user.points < quote.finalCost) {
      throw new Error(`Insufficient points. Need ${quote.finalCost} pts incl. ${quote.platformFee} fee.`);
    }
    if (!user.infinitePoints) {
      awardPointsLocal(store, user, -quote.finalCost, `${accessType === 'buy' ? 'Purchased' : 'Rented'} "${item.title}"`, accessType === 'buy' ? 'material_buy' : 'material_rent');
    }
    if (coupon) coupon.usedCount = (coupon.usedCount || 0) + 1;
    const uploader = store.users.find((u) => u.id === item.uploaderId);
    const royalty = Math.min(quote.finalCost, Math.max(0, Math.round((quote.finalCost * 0.7) / 10) * 10));
    if (uploader && royalty > 0) {
      awardPointsLocal(store, uploader, royalty, `Royalty: ${item.title}`, 'material_sale');
    }
    const purchase = {
      id: nextId(store, 'materialPurchases'),
      materialId: item.id,
      materialTitle: item.title,
      buyerId: user.id,
      buyerEmail: user.email,
      buyerName: user.displayName,
      uploaderId: item.uploaderId,
      accessType,
      hours,
      hourlyRate: item.hourlyRentCost,
      pageCount: item.pageCount,
      baseCost: quote.baseSubtotal,
      platformFee: quote.platformFee,
      discountPercent: quote.tierDiscountPercent,
      couponCode: quote.appliedCouponCode,
      totalCost: quote.finalCost,
      status: 'active',
      cancelledAt: '',
      refundAmount: 0,
      expiresAt: accessType === 'rent' ? new Date(Date.now() + hours * 3600000).toISOString() : '',
      createdAt: new Date().toISOString(),
    };
    store.materialPurchases.unshift(purchase);
    saveStore(store);
    return { purchase, quote, balanceAfter: user.points, points: user.points } as T;
  }
  const repoCancelMatch = path.match(/^\/api\/study-materials\/purchases\/(\d+)\/cancel$/);
  if (repoCancelMatch && method === 'POST') {
    const pid = Number(repoCancelMatch[1]);
    const p = store.materialPurchases.find((x) => x.id === pid && x.buyerId === user.id);
    if (!p) throw new Error('Purchase not found.');
    if (p.status === 'cancelled') throw new Error('Already cancelled.');
    const calc = calculateCancellationRefund({
      pointsPaid: p.totalCost,
      platformFee: p.platformFee ?? REPO_PLATFORM_FEE,
      startedAt: p.createdAt,
      expiresAt: p.expiresAt || '',
      purchaseType: p.accessType === 'buy' ? 'non_timed' : 'timed',
    });
    p.status = 'cancelled';
    p.cancelledAt = new Date().toISOString();
    p.refundAmount = calc.requestedRefundPoints;
    saveStore(store);
    return { purchase: p, refundPreview: calc, message: 'Cancelled repository purchase.' } as T;
  }
  const repoExtendMatch = path.match(/^\/api\/study-materials\/purchases\/(\d+)\/extend$/);
  if (repoExtendMatch && method === 'POST') {
    const pid = Number(repoExtendMatch[1]);
    const p = store.materialPurchases.find((x) => x.id === pid && x.buyerId === user.id);
    if (!p) throw new Error('Purchase not found.');
    if (p.accessType !== 'rent') throw new Error('Permanent purchases cannot be extended.');
    const hours = Math.max(1, Number(body.hours) || 1);
    const quote = calculateRepoOrAppQuote({
      targetScope: 'repository_rent',
      baseSubtotal: (p.hourlyRate || 10) * hours,
      effectivePlan: resolveUserEffectivePlanInbuilt(user),
      role: user.role,
    });
    if (!user.infinitePoints && user.points < quote.finalCost) {
      throw new Error(`Insufficient points (${quote.finalCost} pts needed).`);
    }
    if (!user.infinitePoints) awardPointsLocal(store, user, -quote.finalCost, `Extended ${p.materialTitle}`, 'material_rent');
    const baseMs = Math.max(Date.now(), p.expiresAt ? new Date(p.expiresAt).getTime() : 0);
    p.hours = (p.hours || 0) + hours;
    p.totalCost = (p.totalCost || 0) + quote.finalCost;
    p.expiresAt = new Date(baseMs + hours * 3600000).toISOString();
    saveStore(store);
    return { purchase: p, quote, points: user.points, message: `Extended by ${hours}h.` } as T;
  }
  if (path.endsWith('/drive') && path.startsWith('/api/study-materials/') && method === 'PATCH') {
    const id = Number(path.split('/')[3]);
    const item = store.studyMaterials.find((m) => m.id === id);
    if (item) {
      if (typeof body.driveFileId === 'string') item.driveFileId = body.driveFileId;
      if (typeof body.driveWebLink === 'string') item.driveWebLink = body.driveWebLink;
      if (typeof body.masterDriveFileId === 'string') item.masterDriveFileId = body.masterDriveFileId;
      if (typeof body.masterDriveWebLink === 'string') item.masterDriveWebLink = body.masterDriveWebLink;
      saveStore(store);
    }
    return item as T;
  }
  if (path.startsWith('/api/study-materials/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    const item = store.studyMaterials.find((m) => m.id === id);
    if (item) {
      await deleteInbuiltBlob(item.storedFileName);
      store.studyMaterials = store.studyMaterials.filter((m) => m.id !== id);
      saveStore(store);
    }
    return { ok: true } as T;
  }

  // --- CONTRIBUTOR REQUEST ---
  if (path === '/api/contributor/request' && method === 'POST') {
    if (user.contributorApproved) {
      throw new Error('Your account is already an approved Contributor.');
    }
    if (user.contributorRequested) {
      throw new Error('Your Contributor approval request is already pending Admin review.');
    }
    const cleanNote = String(body.message || body.note || '').trim().slice(0, 800);
    user.contributorRequested = true;
    user.updatedAt = new Date().toISOString();
    const admins = store.users.filter(
      (a) => a.role === 'super' || a.role === 'admin' || a.email.toLowerCase() === ADMIN_OWNER_EMAIL
    );
    const subject = `Contributor Tag Request from @${user.username} (${user.shortUid})`;
    const mailBody = `User ${user.displayName} (@${user.username}, UID: ${user.shortUid}, Email: ${user.email}) requested the Contributor tag.\n\n${
      cleanNote ? `Applicant Note:\n${cleanNote}\n\n` : ''
    }Review in Admin Console -> Contributor Oversight.`;
    for (const adm of admins) {
      store.userMessages.unshift({
        id: nextId(store, 'userMessages'),
        senderId: user.id,
        recipientId: adm.id,
        senderEmail: user.email,
        senderUsername: user.username,
        recipientEmail: adm.email,
        recipientUsername: adm.username,
        visibility: 'direct',
        isAdminMail: false,
        recipientSummary: `@${adm.username}`,
        subject,
        body: mailBody,
        attachmentTitle: '',
        attachmentNoteId: null,
        isRead: false,
        createdAt: new Date().toISOString(),
      });
      pushNotification(store, {
        userId: adm.id,
        senderId: user.id,
        senderLabel: `@${user.username}`,
        title: `Contributor Request: @${user.username}`,
        message: cleanNote || `${user.displayName} requested Contributor tag approval.`,
        type: 'contributor_request',
      });
    }
    saveStore(store);
    return sanitizeUser(user, authMode) as T;
  }

  // --- CONTRIBUTORS' CONSOLE ---
  if (path === '/api/contributor-console' && method === 'GET') {
    const canUse = isElevated || (user.role === 'contributor' && user.contributorApproved);
    if (!canUse) throw new Error('Approved Contributor role required.');
    return {
      folders: store.contributorFolders.filter((f) => f.userId === user.id),
      files: store.contributorFiles.filter((f) => f.userId === user.id),
    } as T;
  }
  if (path === '/api/contributor-console/folders' && method === 'POST') {
    const folderPath = String(body.path || body.name || '').trim().replace(/^\/+|\/+$/g, '');
    const name = String(body.name || '').trim().slice(0, 120);
    if (!name) throw new Error('Folder name is required.');
    const existing = store.contributorFolders.find((f) => f.userId === user.id && f.path === folderPath);
    if (existing) return existing as T;
    const created = {
      id: nextId(store, 'contributorFolders'),
      userId: user.id,
      username: user.username,
      name,
      parentId: body.parentId ? Number(body.parentId) : null,
      path: folderPath || name,
      driveFolderId: '',
      masterDriveFolderId: '',
      createdAt: new Date().toISOString(),
    };
    store.contributorFolders.push(created);
    saveStore(store);
    return created as T;
  }
  if (path.includes('/contributor-console/folders/') && path.endsWith('/drive') && method === 'PATCH') {
    const id = Number(path.split('/')[4]);
    const f = store.contributorFolders.find((x) => x.id === id);
    if (f) {
      if (typeof body.driveFolderId === 'string') f.driveFolderId = body.driveFolderId;
      if (typeof body.masterDriveFolderId === 'string') f.masterDriveFolderId = body.masterDriveFolderId;
      saveStore(store);
    }
    return f as T;
  }
  if (path.startsWith('/api/contributor-console/folders/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    const target = store.contributorFolders.find((f) => f.id === id);
    if (target) {
      const prefix = `${target.path}/`;
      const removeIds = new Set(
        store.contributorFolders
          .filter((f) => f.userId === target.userId && (f.id === target.id || f.path.startsWith(prefix)))
          .map((f) => f.id)
      );
      for (const file of store.contributorFiles) {
        if (
          file.userId === target.userId &&
          ((file.folderId && removeIds.has(file.folderId)) || file.folderPath === target.path || file.folderPath.startsWith(prefix))
        ) {
          await deleteInbuiltBlob(file.storedFileName);
        }
      }
      store.contributorFiles = store.contributorFiles.filter(
        (file) =>
          !(
            file.userId === target.userId &&
            ((file.folderId && removeIds.has(file.folderId)) || file.folderPath === target.path || file.folderPath.startsWith(prefix))
          )
      );
      store.contributorFolders = store.contributorFolders.filter((f) => !removeIds.has(f.id));
      saveStore(store);
    }
    return { ok: true } as T;
  }
  if (path.includes('/contributor-console/files/') && path.endsWith('/drive') && method === 'PATCH') {
    const id = Number(path.split('/')[4]);
    const item = store.contributorFiles.find((f) => f.id === id);
    if (item) {
      if (typeof body.driveFileId === 'string') item.driveFileId = body.driveFileId;
      if (typeof body.driveWebLink === 'string') item.driveWebLink = body.driveWebLink;
      if (typeof body.masterDriveFileId === 'string') item.masterDriveFileId = body.masterDriveFileId;
      if (typeof body.masterDriveWebLink === 'string') item.masterDriveWebLink = body.masterDriveWebLink;
      saveStore(store);
    }
    return item as T;
  }
  if (path.startsWith('/api/contributor-console/files/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    const item = store.contributorFiles.find((f) => f.id === id);
    if (item) {
      await deleteInbuiltBlob(item.storedFileName);
      store.contributorFiles = store.contributorFiles.filter((f) => f.id !== id);
      saveStore(store);
    }
    return { ok: true } as T;
  }

  // --- ADMIN & SUPER ENDPOINTS ---
  if (path === '/api/admin/overview' && method === 'GET') {
    if (!isElevated) throw new Error('Forbidden: Admin responsibility required.');
    const usedBytes =
      store.studyMaterials.reduce((a, m) => a + Number(m.fileSizeBytes || 0), 0) +
      store.contributorFiles.reduce((a, f) => a + Number(f.fileSizeBytes || 0), 0);
    return {
      constantAdminKey: CONSTANT_ADMIN_LICENSE_KEY,
      contributorWeeklyPoints: store.settings.contributorWeeklyPoints,
      storage: {
        usedBytes,
        quotaBytes: 5 * 1024 * 1024 * 1024,
        fileCount: store.studyMaterials.length + store.contributorFiles.length,
        driveMirrorFolder: MASTER_DRIVE_ROOT_NAME,
      },
      analytics: {
        totalUsers: store.users.length,
        basicUsers: store.users.filter((u) => u.plan === 'basic').length,
        proUsers: store.users.filter((u) => u.plan === 'pro').length,
        eliteUsers: store.users.filter((u) => u.plan === 'elite').length,
        adminUsers: store.users.filter((u) => u.role === 'admin' || u.role === 'super').length,
        approvedContributors: store.users.filter((u) => Boolean(u.contributorApproved)).length,
        pendingContributorRequests: store.users.filter((u) => u.contributorRequested).length,
        totalTasks: store.tasks.length,
        totalNoteDocs: store.notePages.length,
        totalMessages: store.userMessages.length,
        totalPointsCirculating: store.users.reduce((a, u) => a + (u.points || 0), 0),
        totalPointsAwarded: store.pointTransactions.filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0),
        activeProKeys: store.licenseKeys.filter((k) => k.status === 'active').length,
        unusedProKeys: store.licenseKeys.filter((k) => k.status === 'unused').length,
        totalMaterialPurchases: store.materialPurchases.length,
        totalMaterialRevenuePts: store.materialPurchases.reduce((a, p) => a + (p.totalCost || 0), 0),
      },
      users: store.users.map((u) => sanitizeUser(u)),
      materials: store.studyMaterials,
      materialPurchases: store.materialPurchases,
      licenseKeys: store.licenseKeys,
      contributorFolders: store.contributorFolders,
      contributorFiles: store.contributorFiles,
      refundRequests: store.proRefundRequests,
    } as T;
  }

  if (path === '/api/admin/refund-requests' && method === 'GET') {
    if (!isElevated) throw new Error('Forbidden');
    return store.proRefundRequests as T;
  }

  const refundReviewMatch = path.match(/^\/api\/admin\/refund-requests\/(\d+)\/review$/);
  if (refundReviewMatch && method === 'POST') {
    if (!isElevated) throw new Error('Forbidden');
    const reqId = Number(refundReviewMatch[1]);
    const reqRow = store.proRefundRequests.find((r) => r.id === reqId);
    if (!reqRow) throw new Error('Refund request not found.');
    if (reqRow.status !== 'pending') {
      throw new Error(`Refund request has already been ${reqRow.status}.`);
    }
    const action = body.action === 'approve' ? 'approve' : 'reject';
    const note = String(body.adminNote || '').trim().slice(0, 400);
    const now = new Date();
    const reviewerLabel = `${user.role.toUpperCase()} @${user.username} (${user.shortUid})`;
    reqRow.status = action === 'approve' ? 'approved' : 'rejected';
    reqRow.adminNote = note;
    reqRow.reviewedByUserId = user.id;
    reqRow.reviewedByLabel = reviewerLabel;
    reqRow.reviewedAt = now.toISOString();

    const target = store.users.find((u) => u.id === reqRow.userId);
    if (action === 'approve' && target && reqRow.requestedRefundPoints > 0) {
      target.points += reqRow.requestedRefundPoints;
      target.updatedAt = now.toISOString();
      store.pointTransactions.unshift({
        id: nextId(store, 'pointTransactions'),
        userId: target.id,
        amount: reqRow.requestedRefundPoints,
        reason: `Pro Cancellation Refund Approved (+${reqRow.requestedRefundPoints} pts)`,
        category: 'pro_refund',
        verificationStatus: 'verified',
        verifiedByUserId: user.id,
        verifiedByLabel: reviewerLabel,
        verificationNote: note || 'Approved Pro cancellation refund',
        verifiedAt: now.toISOString(),
        createdAt: now.toISOString(),
      });
    }
    saveStore(store);
    return reqRow as T;
  }

  if (path === '/api/admin/contributors' && method === 'POST') {
    if (!isElevated) throw new Error('Forbidden');
    const target = store.users.find((u) => u.id === Number(body.userId));
    if (!target) throw new Error('User not found.');
    const approve = Boolean(body.approve);
    if (target.role !== 'admin' && target.role !== 'super') {
      target.role = approve ? 'contributor' : 'user';
    }
    target.contributorApproved = approve;
    target.contributorRequested = false;
    target.updatedAt = new Date().toISOString();
    sendSystemMail(store, {
      recipient: target,
      senderId: user.id,
      senderLabel: 'Admin Oversight',
      subject: approve ? 'Contributor Tag Approved!' : 'Contributor Tag Paused',
      body: approve
        ? `Your Contributor tag is approved (+${store.settings.contributorWeeklyPoints} pts/week every Sunday).`
        : 'Your Contributor access has been paused by an Admin.',
      notifTitle: approve ? 'Contributor Approved' : 'Contributor Paused',
      notifMessage: approve ? 'Contributors Console unlocked.' : 'Contributor stipend paused.',
      notifType: 'contributor',
    });
    saveStore(store);
    return sanitizeUser(target) as T;
  }

  if (path === '/api/admin/authorize-admin' && method === 'POST') {
    if (!isElevated) throw new Error('Forbidden');
    const q = String(body.email || '').trim();
    const target = store.users.find((u) => matchRecipientToken(q, u));
    if (!target) throw new Error(`No registered account found for ${q}.`);
    const authorize = Boolean(body.authorize ?? true);
    if (target.email.toLowerCase() === ADMIN_OWNER_EMAIL && !authorize) {
      throw new Error('Cannot revoke Super Admin privileges from workspace owner.');
    }
    target.adminAuthorized = authorize;
    target.role =
      target.email.toLowerCase() === ADMIN_OWNER_EMAIL
        ? 'super'
        : authorize
          ? 'admin'
          : target.contributorApproved
            ? 'contributor'
            : 'user';
    target.updatedAt = new Date().toISOString();
    saveStore(store);
    return sanitizeUser(target) as T;
  }

  if (path === '/api/admin/generate-key' && method === 'POST') {
    if (!isElevated) throw new Error('Forbidden');
    const isAnnual = body.term === 'annual';
    let target = user;
    if (body.recipientEmail && String(body.recipientEmail).trim()) {
      const found = store.users.find((u) => matchRecipientToken(String(body.recipientEmail), u));
      if (!found) throw new Error(`Registered user "${body.recipientEmail}" not found.`);
      target = found;
    }
    const now = new Date();
    const keyRec = {
      id: nextId(store, 'licenseKeys'),
      keyCode: generate8CharKey(store),
      keyType: 'pro',
      durationMonths: isAnnual ? 12 : 1,
      sourceType: 'admin_gift',
      noRefund: true,
      pointsPaid: 0,
      platformFee: 0,
      couponCode: '',
      issuedToUserId: target.id,
      issuedToEmail: target.email,
      issuedByUserId: user.id,
      activationExpiresAt: addYearsIso(now, 1),
      activatedByUserId: null,
      activatedAt: '',
      subStartsAt: '',
      subEndsAt: '',
      cancelledAt: '',
      status: 'unused',
      createdAt: now.toISOString(),
    };
    store.licenseKeys.unshift(keyRec);
    sendSystemMail(store, {
      recipient: target,
      senderId: user.id,
      senderLabel: 'Admin Licensing',
      subject: `Gifted ASAN-Study_tool 8-Char Pro Activation Key (${keyRec.keyCode})`,
      body: `Key: ${keyRec.keyCode}\nSingle-use only, locked to your account, No-Refund policy.\nUse Before: ${keyRec.activationExpiresAt.slice(0, 10)}`,
      notifTitle: `Gifted Pro Key ${keyRec.keyCode}`,
      notifMessage: 'Delivered via Tool Mail.',
      notifType: 'license',
    });
    saveStore(store);
    return { key: keyRec, recipientEmail: target.email } as T;
  }

  // --- SUPER-ONLY COUPONS ---
  if (path === '/api/super/coupons' && method === 'GET') {
    if (!isSuper) throw new Error(`Forbidden: Strictly restricted to ${ADMIN_OWNER_EMAIL}.`);
    return (store.coupons || []) as T;
  }
  if (path === '/api/super/coupons' && method === 'POST') {
    if (!isSuper) throw new Error(`Forbidden: Strictly restricted to ${ADMIN_OWNER_EMAIL}.`);
    const cleanCode = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
    if (cleanCode.length < 3) throw new Error('Coupon code must be at least 3 characters.');
    if ((store.coupons || []).some((c) => c.code.toUpperCase() === cleanCode)) {
      throw new Error(`Coupon "${cleanCode}" already exists.`);
    }
    const condType = ['none', 'bogo', 'min_spend', 'min_units'].includes(String(body.conditionType || 'none'))
      ? String(body.conditionType || 'none')
      : 'none';
    const condVal = Math.max(0, Math.round(Number(body.conditionValue) || 0));
    const condNote = String(body.conditionNote || '').trim().slice(0, 160);
    const rawVal = Math.round(Number(body.discountValue) || 0);
    const discVal =
      condType === 'bogo'
        ? Math.max(0, body.discountType === 'percent' ? Math.min(100, rawVal) : rawVal)
        : Math.max(1, rawVal || 10);
    const isBroadcasted = Boolean(body.broadcastNow);
    const created = {
      id: nextId(store, 'coupons'),
      code: cleanCode,
      description: String(body.description || '').slice(0, 200),
      scope: String(body.scope || 'all'),
      discountType: body.discountType === 'flat' ? 'flat' : 'percent',
      discountValue: discVal,
      maxUses: Math.max(0, Math.round(Number(body.maxUses) || 0)),
      usedCount: 0,
      expiresAt: String(body.expiresAt || ''),
      active: true,
      isBroadcasted,
      broadcastedAt: isBroadcasted ? new Date().toISOString() : '',
      conditionType: condType,
      conditionValue: condVal,
      conditionNote: condNote,
      createdByUserId: user.id,
      createdAt: new Date().toISOString(),
    };
    (store.coupons ||= []).unshift(created);
    saveStore(store);
    return created as T;
  }
  const couponNotifyMatch = path.match(/^\/api\/super\/coupons\/(\d+)\/notify$/);
  if (couponNotifyMatch && method === 'POST') {
    if (!isSuper) throw new Error(`Forbidden: Strictly restricted to ${ADMIN_OWNER_EMAIL}.`);
    const cid = Number(couponNotifyMatch[1]);
    const coupon = (store.coupons || []).find((c) => c.id === cid);
    if (!coupon) throw new Error('Coupon not found.');

    const allowedAudiences = new Set(['all', 'basic', 'pro', 'elite', 'contributors', 'specific']);
    const audience = allowedAudiences.has(String(body.audience || 'all'))
      ? String(body.audience)
      : 'all';
    const deliverNotification = body.deliverNotification !== false;
    const deliverMail = Boolean(body.deliverMail);
    if (!deliverNotification && !deliverMail) {
      throw new Error('Select at least one delivery method (Notification Bell or Tool Mail).');
    }
    const targetRecipient = String(body.targetRecipient || '').trim();
    if (audience === 'specific' && !targetRecipient) {
      throw new Error('Enter a target @username, 5-char UID, or email for specific delivery.');
    }

    let targets = store.users;
    if (audience === 'basic') {
      targets = store.users.filter((u) => u.plan !== 'pro' && u.plan !== 'elite');
    } else if (audience === 'pro') {
      targets = store.users.filter((u) => u.plan === 'pro');
    } else if (audience === 'elite') {
      targets = store.users.filter((u) => u.plan === 'elite');
    } else if (audience === 'contributors') {
      targets = store.users.filter((u) => u.contributorApproved);
    } else if (audience === 'specific') {
      targets = store.users.filter((u) => matchRecipientToken(targetRecipient, u));
    }

    if (targets.length === 0 && audience !== 'all') {
      throw new Error(
        audience === 'specific'
          ? `Recipient "${targetRecipient}" not found.`
          : 'No matching users found for the selected audience.'
      );
    }

    const discountLabel =
      coupon.discountType === 'percent'
        ? `${coupon.discountValue}% OFF`
        : `${coupon.discountValue} pts OFF`;
    const scopeLabel = coupon.scope.replace(/_/g, ' ');
    const expiryLabel = coupon.expiresAt
      ? `Valid until ${new Date(coupon.expiresAt).toLocaleString()}`
      : 'No expiry set';
    const customTitle = String(body.title || '').trim().slice(0, 140);
    const customNote = String(body.customMessage || '').trim().slice(0, 400);
    const title = customTitle || `Promo Coupon ${coupon.code} · ${discountLabel}`;
    const message = [
      `Use code ${coupon.code} for ${discountLabel} on ${scopeLabel}.`,
      coupon.description ? coupon.description : '',
      customNote,
      `${expiryLabel}.`,
    ]
      .filter(Boolean)
      .join(' ')
      .slice(0, 500);
    const mailSubject = `Promo Coupon: ${coupon.code} (${discountLabel})`;
    const mailBody = [
      `Exclusive Coupon Offer: ${coupon.code}`,
      `Discount: ${discountLabel}`,
      `Applies To: ${scopeLabel}`,
      `Validity: ${expiryLabel}`,
      coupon.description ? `Details: ${coupon.description}` : '',
      customNote ? `Note: ${customNote}` : '',
      `Apply code "${coupon.code}" at checkout.`,
    ]
      .filter(Boolean)
      .join('\n');

    const nowIso = new Date().toISOString();
    if (audience === 'all') {
      coupon.isBroadcasted = true;
      coupon.broadcastedAt = nowIso;
    }
    if (deliverNotification) {
      if (audience === 'all') {
        store.notifications.unshift({
          id: nextId(store, 'notifications'),
          userId: null,
          senderId: user.id,
          senderLabel: 'ASAN Promo · Super',
          title,
          message,
          type: 'coupon',
          isRead: false,
          createdAt: nowIso,
        });
      } else {
        for (const rec of targets) {
          store.notifications.unshift({
            id: nextId(store, 'notifications'),
            userId: rec.id,
            senderId: user.id,
            senderLabel: 'ASAN Promo · Super',
            title,
            message,
            type: 'coupon',
            isRead: false,
            createdAt: nowIso,
          });
        }
      }
    }

    if (deliverMail) {
      for (const rec of targets) {
        store.userMessages.unshift({
          id: nextId(store, 'userMessages'),
          senderId: user.id,
          recipientId: rec.id,
          senderEmail: ADMIN_OWNER_EMAIL,
          senderUsername: user.username || 'super_admin',
          recipientEmail: rec.email,
          recipientUsername: rec.username,
          visibility: 'direct',
          isAdminMail: true,
          recipientSummary: rec.username ? `@${rec.username}` : rec.email,
          subject: mailSubject,
          body: mailBody,
          attachmentTitle: '',
          attachmentNoteId: null,
          isRead: false,
          createdAt: nowIso,
        });
      }
    }

    saveStore(store);
    return {
      ok: true,
      couponCode: coupon.code,
      audience,
      recipientCount: targets.length,
      isBroadcast: audience === 'all',
      deliverNotification,
      deliverMail,
    } as T;
  }

  const couponMatch = path.match(/^\/api\/super\/coupons\/(\d+)$/);
  if (couponMatch && (method === 'PATCH' || method === 'DELETE')) {
    if (!isSuper) throw new Error(`Forbidden: Strictly restricted to ${ADMIN_OWNER_EMAIL}.`);
    const cid = Number(couponMatch[1]);
    if (method === 'DELETE') {
      store.coupons = (store.coupons || []).filter((c) => c.id !== cid);
      saveStore(store);
      return { ok: true } as T;
    }
    const found = (store.coupons || []).find((c) => c.id === cid);
    if (!found) throw new Error('Coupon not found.');
    if (typeof body.active === 'boolean') found.active = body.active;
    saveStore(store);
    return found as T;
  }

  if (path === '/api/super/adjust-points' && method === 'POST') {
    if (!isSuper) throw new Error(`Forbidden: Strictly restricted to ${ADMIN_OWNER_EMAIL}.`);
    const target = store.users.find((u) => u.id === Number(body.targetUserId));
    if (!target) throw new Error('Target user not found.');
    const delta = Math.round(Number(body.amount));
    const reason = String(body.reason || '').trim();
    if (!delta || !reason) throw new Error('Non-zero amount and reason are required.');
    const nextPts = Math.max(0, (target.points || 0) + delta);
    const actualDelta = nextPts - (target.points || 0);
    target.points = nextPts;
    target.updatedAt = new Date().toISOString();
    const signLabel = delta > 0 ? `+${delta}` : `${actualDelta}`;
    store.pointTransactions.unshift({
      id: nextId(store, 'pointTransactions'),
      userId: target.id,
      amount: actualDelta,
      reason: `Super Adjustment (${signLabel} pts): ${reason}`,
      category: 'super_adjustment',
      createdAt: new Date().toISOString(),
    });
    sendSystemMail(store, {
      recipient: target,
      senderId: user.id,
      senderEmail: ADMIN_OWNER_EMAIL,
      senderUsername: user.username,
      senderLabel: 'Super Oversight',
      subject: `Points ${delta > 0 ? 'Credited' : 'Deducted'} (${signLabel} pts) — Super Oversight`,
      body: `Hello ${target.displayName},\n\nChange: ${signLabel} pts\nNew Balance: ${nextPts.toLocaleString()} pts\nReason: ${reason}`,
      notifTitle: `Points ${delta > 0 ? 'Added' : 'Deducted'}: ${signLabel} pts`,
      notifMessage: `Reason: ${reason}. New balance: ${nextPts} pts.`,
      notifType: delta > 0 ? 'points' : 'warning',
    });
    saveStore(store);
    return { user: sanitizeUser(target) } as T;
  }

  if (path === '/api/super/terminate-plan' && method === 'POST') {
    if (!isSuper) throw new Error(`Forbidden: Strictly restricted to ${ADMIN_OWNER_EMAIL}.`);
    const reason = String(body.reason || '').trim() || 'Administrative action by Super Developer Mode.';
    if (body.action === 'cancel_key') {
      const k = store.licenseKeys.find((x) => x.id === Number(body.keyId));
      if (!k) throw new Error('License key not found.');
      k.status = 'cancelled';
      saveStore(store);
      return { key: k, message: `License key ${k.keyCode} cancelled.` } as T;
    }
    const target = store.users.find((u) => u.id === Number(body.targetUserId));
    if (!target) throw new Error('Target user not found.');
    const now = new Date();
    let subj = '';
    let msg = '';
    if (body.action === 'terminate_pro') {
      target.plan = 'basic';
      target.viewPlanMode = 'auto';
      target.proStartedAt = '';
      target.proExpiresAt = '';
      target.eliteStartedAt = '';
      target.eliteExpiresAt = '';
      target.activeProGifted = false;
      subj = 'Your Subscription Was Terminated by Super Oversight';
      msg = `Your Pro/Elite plan has been terminated.\n\nReason: ${reason}`;
    } else if (body.action === 'grant_pro') {
      const keyCode = generate8CharKey(store);
      const activationExpiresAt = addYearsIso(now, 1);
      store.licenseKeys.unshift({
        id: nextId(store, 'licenseKeys'),
        keyCode,
        keyType: 'pro',
        durationMonths: 1,
        sourceType: 'admin_gift',
        noRefund: true,
        pointsPaid: 0,
        platformFee: 0,
        couponCode: '',
        issuedToUserId: target.id,
        issuedToEmail: target.email,
        issuedByUserId: user.id,
        activationExpiresAt,
        activatedByUserId: null,
        activatedAt: '',
        subStartsAt: '',
        subEndsAt: '',
        cancelledAt: '',
        status: 'unused',
        createdAt: now.toISOString(),
      });
      subj = `Gifted ASAN-Study_tool 8-Char Pro Activation Key (${keyCode})`;
      msg = `Pro Activation Key: ${keyCode}\nUse Before: ${activationExpiresAt.slice(0, 10)}\nPolicy: Single-use, No-Refund.\nNote: ${reason}`;
    } else if (body.action === 'cancel_contributor') {
      if (target.role !== 'super' && target.role !== 'admin') target.role = 'user';
      target.contributorApproved = false;
      target.contributorRequested = false;
      subj = 'Contributor Approval Cancelled by Super Oversight';
      msg = `Your Contributor approval has been cancelled.\n\nReason: ${reason}`;
    } else if (body.action === 'revoke_admin') {
      if (target.email.toLowerCase() === ADMIN_OWNER_EMAIL) {
        throw new Error('Cannot revoke Super Admin role.');
      }
      target.adminAuthorized = false;
      target.role = target.contributorApproved ? 'contributor' : 'user';
      subj = 'Admin Authorization Revoked by Super Oversight';
      msg = `Your Admin authorization has been revoked.\n\nReason: ${reason}`;
    }
    target.updatedAt = now.toISOString();
    sendSystemMail(store, {
      recipient: target,
      senderId: user.id,
      senderLabel: 'Super Oversight',
      subject: subj,
      body: msg,
      notifTitle: subj,
      notifMessage: reason,
      notifType: body.action === 'grant_pro' ? 'license' : 'warning',
    });
    saveStore(store);
    return { user: sanitizeUser(target), message: subj } as T;
  }

  if (path === '/api/super/contributor-weekly-points' && method === 'POST') {
    if (!isSuper) throw new Error('Forbidden');
    const clean = Math.max(0, Math.min(100000, Math.round(Number(body.points) || 0)));
    store.settings.contributorWeeklyPoints = clean;
    store.settings.pointRewards = { ...getStoreRewards(store), contributorWeekly: clean };
    saveStore(store);
    return { contributorWeeklyPoints: clean } as T;
  }

  if (path === '/api/super/point-rewards' && method === 'POST') {
    if (!isSuper) throw new Error('Forbidden');
    const cur = getStoreRewards(store);
    const next: PointRewardsConfig = {
      noteCreate: body.noteCreate !== undefined ? cleanReward(body.noteCreate, cur.noteCreate) : cur.noteCreate,
      calendarStudyEvent: body.calendarStudyEvent !== undefined ? cleanReward(body.calendarStudyEvent, cur.calendarStudyEvent) : cur.calendarStudyEvent,
      questionPaperUpload: body.questionPaperUpload !== undefined ? cleanReward(body.questionPaperUpload, cur.questionPaperUpload) : cur.questionPaperUpload,
      studyMaterialUpload: body.studyMaterialUpload !== undefined ? cleanReward(body.studyMaterialUpload, cur.studyMaterialUpload) : cur.studyMaterialUpload,
      examTimer30Min: body.examTimer30Min !== undefined ? cleanReward(body.examTimer30Min, cur.examTimer30Min) : cur.examTimer30Min,
      contributorWeekly: body.contributorWeekly !== undefined ? cleanReward(body.contributorWeekly, cur.contributorWeekly) : cur.contributorWeekly,
      forumSatisfactoryAnswer:
        body.forumSatisfactoryAnswer !== undefined
          ? cleanReward(body.forumSatisfactoryAnswer, cur.forumSatisfactoryAnswer)
          : cur.forumSatisfactoryAnswer,
    };
    store.settings.pointRewards = next;
    store.settings.contributorWeeklyPoints = next.contributorWeekly;
    saveStore(store);
    return { ...next, rewards: next } as T;
  }

  if (path.startsWith('/api/admin/google-analytics') && method === 'GET') {
    if (!isElevated) throw new Error('Forbidden');
    const measurementId = (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim() || '';
    return {
      configured: false,
      trackingConfigured: Boolean(measurementId),
      measurementId,
      range: path.includes('range=7d') ? '7d' : path.includes('range=90d') ? '90d' : '28d',
      fetchedAt: new Date().toISOString(),
      reason: 'GA4 Data API reporting runs via the Express backend with GA4_PROPERTY_ID and GA4_SERVICE_ACCOUNT_JSON.',
      realtimeActiveUsers: 0,
      overview: {
        activeUsers: 0,
        newUsers: 0,
        sessions: 0,
        engagedSessions: 0,
        pageViews: 0,
        engagementRate: 0,
        avgSessionDurationSec: 0,
      },
      daily: [],
      topPages: [],
      devices: [],
      countries: [],
    } as T;
  }

  if (path === '/api/admin/point-transactions' && method === 'GET') {
    if (!isElevated) throw new Error('Forbidden');
    const userMap = new Map(store.users.map((u) => [u.id, u]));
    let pending = 0;
    let verified = 0;
    let reverted = 0;
    let dismissed = 0;
    const transactions = [...store.pointTransactions].slice(0, 250).map((tx) => {
      const status = tx.verificationStatus || 'pending';
      if (status === 'verified') verified += 1;
      else if (status === 'reverted') reverted += 1;
      else if (status === 'dismissed') dismissed += 1;
      else pending += 1;
      const u = userMap.get(tx.userId);
      return {
        ...tx,
        verificationStatus: status,
        verifiedByLabel: tx.verifiedByLabel || '',
        verificationNote: tx.verificationNote || '',
        verifiedAt: tx.verifiedAt || '',
        userEmail: u?.email || '',
        username: u?.username || `user_${tx.userId}`,
        displayName: u?.displayName || 'Unknown User',
        shortUid: u?.shortUid || '',
        currentBalance: u?.points ?? 0,
      };
    });
    return {
      summary: { total: transactions.length, pending, verified, reverted, dismissed },
      transactions,
    } as T;
  }

  const txReviewMatch = path.match(/^\/api\/admin\/point-transactions\/(\d+)\/review$/);
  if (txReviewMatch && method === 'POST') {
    if (!isElevated) throw new Error('Forbidden');
    const txId = Number(txReviewMatch[1]);
    const action = body.action as 'verify' | 'revert' | 'dismiss';
    const cleanNote = String(body.note || '').trim().slice(0, 300);
    const tx = store.pointTransactions.find((t) => t.id === txId);
    if (!tx) throw new Error('Point transaction not found.');
    if (tx.category === 'admin_reversal') {
      throw new Error('Admin reversal entries cannot be reverted again.');
    }
    if ((action === 'revert' || action === 'dismiss') && !cleanNote) {
      throw new Error('Please enter a justification note when reverting or dismissing.');
    }
    if (
      (action === 'revert' || action === 'dismiss') &&
      (tx.verificationStatus === 'reverted' || tx.verificationStatus === 'dismissed')
    ) {
      throw new Error(`This transaction has already been ${tx.verificationStatus}.`);
    }
    const reviewerLabel = `${isSuper ? 'Super' : 'Admin'} (@${user.username || user.email})`;
    const nowIso = new Date().toISOString();
    if (action === 'verify') {
      tx.verificationStatus = 'verified';
      tx.verifiedByUserId = user.id;
      tx.verifiedByLabel = reviewerLabel;
      tx.verificationNote = cleanNote || 'Verified by Admin';
      tx.verifiedAt = nowIso;
      saveStore(store);
      return { transaction: tx, reversedDelta: 0 } as T;
    }
    const targetUser = store.users.find((u) => u.id === tx.userId);
    if (!targetUser) throw new Error('Associated user account not found.');
    const curBal = targetUser.points || 0;
    const nextBal = Math.max(0, curBal - tx.amount);
    const appliedDelta = nextBal - curBal;
    const targetStatus = action === 'dismiss' ? 'dismissed' : 'reverted';
    targetUser.points = nextBal;
    tx.verificationStatus = targetStatus;
    tx.verifiedByUserId = user.id;
    tx.verifiedByLabel = reviewerLabel;
    tx.verificationNote = cleanNote;
    tx.verifiedAt = nowIso;
    store.pointTransactions.unshift({
      id: nextId(store, 'pointTransactions'),
      userId: targetUser.id,
      amount: appliedDelta,
      reason: `Admin ${targetStatus} Tx #${tx.id} (${tx.reason}): ${cleanNote}`,
      category: 'admin_reversal',
      verificationStatus: 'verified',
      verifiedByUserId: user.id,
      verifiedByLabel: reviewerLabel,
      verificationNote: cleanNote,
      verifiedAt: nowIso,
      revertedTransactionId: tx.id,
      createdAt: nowIso,
    });
    saveStore(store);
    return { transaction: tx, reversedDelta: appliedDelta, newBalance: nextBal } as T;
  }

  if (path === '/api/super/users-points' && method === 'GET') {
    if (!isSuper) throw new Error('Forbidden');
    const userMap = new Map(store.users.map((u) => [u.id, u]));
    let totalPointsEarned = 0;
    let totalPointsSpent = 0;
    const stats = new Map<number, { earned: number; spent: number; count: number }>();
    for (const tx of store.pointTransactions) {
      const cur = stats.get(tx.userId) || { earned: 0, spent: 0, count: 0 };
      cur.count += 1;
      if (tx.amount > 0) {
        cur.earned += tx.amount;
        totalPointsEarned += tx.amount;
      } else if (tx.amount < 0) {
        cur.spent += Math.abs(tx.amount);
        totalPointsSpent += Math.abs(tx.amount);
      }
      stats.set(tx.userId, cur);
    }
    const enrichedUsers = [...store.users]
      .sort((a, b) => (b.points || 0) - (a.points || 0))
      .map((u) => {
        const st = stats.get(u.id) || { earned: 0, spent: 0, count: 0 };
        return {
          ...sanitizeUser(u),
          pointsEarned: st.earned,
          pointsSpent: st.spent,
          txCount: st.count,
          materialsCount: store.studyMaterials.filter((m) => m.uploaderId === u.id).length,
          notesCount: store.notePages.filter((n) => n.userId === u.id).length,
          tasksCount: store.tasks.filter((t) => t.userId === u.id).length,
        };
      });
    const recentTransactions = [...store.pointTransactions].slice(0, 150).map((tx) => {
      const u = userMap.get(tx.userId);
      return {
        ...tx,
        verificationStatus: tx.verificationStatus || 'pending',
        verifiedByLabel: tx.verifiedByLabel || '',
        verificationNote: tx.verificationNote || '',
        verifiedAt: tx.verifiedAt || '',
        userEmail: u?.email || '',
        username: u?.username || `user_${tx.userId}`,
        displayName: u?.displayName || 'Unknown User',
        shortUid: u?.shortUid || '',
        currentBalance: u?.points ?? 0,
      };
    });
    return {
      summary: {
        totalUsers: enrichedUsers.length,
        totalPointsCirculating: enrichedUsers.reduce((s, u) => s + (u.points || 0), 0),
        totalPointsEarned,
        totalPointsSpent,
        proUsers: enrichedUsers.filter((u) => u.plan === 'pro').length,
        eliteUsers: enrichedUsers.filter((u) => u.plan === 'elite').length,
        basicUsers: enrichedUsers.filter((u) => u.plan === 'basic').length,
        approvedContributors: enrichedUsers.filter((u) => Boolean(u.contributorApproved)).length,
        contributorWeeklyPoints: store.settings.contributorWeeklyPoints,
      },
      users: enrichedUsers,
      recentTransactions,
    } as T;
  }

  if (path === '/api/super/master-sync-queue' && method === 'GET') {
    if (!isSuper && !isElevated) throw new Error('Forbidden');
    return {
      materials: store.studyMaterials,
      folders: store.contributorFolders,
      files: store.contributorFiles,
    } as T;
  }

  if (path.startsWith('/api/admin/master-drive/status') && method === 'GET') {
    if (!isElevated) throw new Error('Forbidden');
    return {
      ownerEmail: 'invcorporation7@gmail.com',
      folderIdConfigured: Boolean(store.settings?.masterDriveFolderId),
      folderId: String(store.settings?.masterDriveFolderId || ''),
      serviceAccountConfigured: false,
      serviceAccountEmail: '',
      autoServerMirrorReady: false,
      liveDriveReachable: false,
      liveProbeMessage: 'Local sandbox mode (no server service account configured).',
      duplicateFoldersDetected: 0,
    } as T;
  }

  if (path === '/api/admin/master-drive/register' && method === 'POST') {
    if (!isElevated) throw new Error('Forbidden');
    const fid = String(body.folderId || '').trim();
    if (!fid) throw new Error('folderId is required');
    (store.settings as Record<string, unknown>).masterDriveFolderId = fid;
    saveStore(store);
    return {
      ok: true,
      folderId: fid,
      ownerEmail: 'invcorporation7@gmail.com',
      rootName: MASTER_DRIVE_ROOT_NAME,
    } as T;
  }

  if (path === '/api/admin/master-drive/init-tree' && method === 'POST') {
    if (!isElevated) throw new Error('Forbidden');
    return {
      ok: true,
      rootName: MASTER_DRIVE_ROOT_NAME,
      seededFilesCount: 0,
      createdCount: 0,
      folderIds: {},
    } as T;
  }

  if (path === '/api/admin/master-drive/deduplicate' && method === 'POST') {
    if (!isElevated) throw new Error('Forbidden');
    return {
      ok: true,
      rootName: MASTER_DRIVE_ROOT_NAME,
      mergedGroups: 0,
      movedItems: 0,
      trashedDuplicates: 0,
      ownerLockedDuplicates: 0,
    } as T;
  }

  if (path === '/api/super/master-folder-bundle' && method === 'GET') {
    if (!isElevated) throw new Error('Forbidden');
    const generatedAt = new Date().toISOString();
    const entries: {
      folderSegments: string[];
      fileName: string;
      encryptedFileName: string;
      base64Encrypted: string;
    }[] = [];
    const pushSnap = (folderSegments: string[], fileName: string, payload: unknown) => {
      const encName = toApdEncryptedNameInbuilt(fileName);
      const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload, null, 2))));
      entries.push({ folderSegments, fileName: encName, encryptedFileName: encName, base64Encrypted: b64 });
    };
    const usersDirectory: {
      id: number;
      uidKey: string;
      username: string;
      displayName: string;
      plan: string;
      tierFolder: 'BASIC' | 'PRO' | 'ELITE';
      folderSegments: string[];
    }[] = [];
    const uidMap = new Map<number, string>();
    for (const u of store.users) {
      const uidKey = resolveImmutableUserUid(u);
      uidMap.set(u.id, uidKey);
      const tierFolder = resolveUserMasterTierFolder(u.plan);
      const segs = getMasterUserFolderSegments(uidKey, u.plan);
      usersDirectory.push({
        id: u.id,
        uidKey,
        username: u.username,
        displayName: u.displayName,
        plan: u.plan || 'basic',
        tierFolder,
        folderSegments: segs,
      });
      pushSnap(segs, 'profile_and_data.json', {
        generatedAt,
        encryption: 'AES-256-GCM',
        immutableUid: uidKey,
        user: sanitizeUser(u),
        tasks: store.tasks.filter((t) => t.userId === u.id),
        events: store.calendarEvents.filter((e) => e.userId === u.id),
        notebooks: store.notebooks.filter((b) => b.userId === u.id),
        notePages: store.notePages.filter((n) => n.userId === u.id),
        examSchedules: store.examSchedules.filter((x) => x.userId === u.id),
        examBlueprints: store.examBlueprints.filter((b) => b.userId === u.id),
        studyLogs: store.studyLogs.filter((l) => l.userId === u.id),
        vaultFiles: (store.userVaultFiles || [])
          .filter((vf) => vf.userId === u.id)
          .map((vf) => ({
            id: vf.id,
            category: vf.category,
            encryptedFileName: toApdEncryptedNameInbuilt(vf.fileName),
            fileSizeBytes: vf.fileSizeBytes,
          })),
      });
    }
    pushSnap([...MASTER_DRIVE_TREE.adminResources], 'admin_overview.json', {
      generatedAt,
      totalUsers: store.users.length,
      materialsCount: store.studyMaterials.length,
      contributorFilesCount: store.contributorFiles.length,
      vaultFilesCount: (store.userVaultFiles || []).length,
    });
    pushSnap([...MASTER_DRIVE_TREE.adminSchedules], 'exam_countdowns.json', {
      generatedAt,
      countdowns: (store.examCountdowns || []).filter((c) => c.scope === 'admin'),
    });
    pushSnap([...MASTER_DRIVE_TREE.contributorSchedules], 'schedules_summary.json', {
      generatedAt,
      contributors: store.users.filter((u) => u.contributorApproved || u.role === 'contributor'),
    });
    pushSnap([...MASTER_DRIVE_TREE.publicFormula], 'formula_library.json', {
      generatedAt,
      equations: store.formulaEquations,
    });
    pushSnap([...MASTER_DRIVE_TREE.publicStudyMaterials], 'repository_catalog.json', {
      generatedAt,
      materials: store.studyMaterials.map((m) => ({
        id: m.id,
        title: m.title,
        subject: m.subject,
        encryptedFileName: toApdEncryptedNameInbuilt(m.fileName),
        fileSizeBytes: m.fileSizeBytes,
      })),
    });
    pushSnap([...MASTER_DRIVE_TREE.publicVirtualLab], 'virtual_labs_config.json', { generatedAt });
    return {
      rootName: MASTER_DRIVE_ROOT_NAME,
      generatedAt,
      users: usersDirectory,
      encryptedEntries: entries,
      materials: store.studyMaterials.map((m) => ({
        ...m,
        encryptedFileName: toApdEncryptedNameInbuilt(m.fileName),
      })),
      contributorFolders: store.contributorFolders,
      contributorFiles: store.contributorFiles.map((f) => ({
        ...f,
        uidKey: uidMap.get(f.userId) || `user_${f.userId}`,
        encryptedFileName: toApdEncryptedNameInbuilt(f.fileName),
      })),
      vaultFiles: (store.userVaultFiles || []).map((vf) => ({
        ...vf,
        uidKey: uidMap.get(vf.userId) || `user_${vf.userId}`,
        tierFolder:
          usersDirectory.find((ud) => ud.id === vf.userId)?.tierFolder ||
          resolveUserMasterTierFolder(vf.planTier),
        encryptedFileName: toApdEncryptedNameInbuilt(vf.fileName),
      })),
    } as T;
  }

  // --- ENCRYPTED MASTER-FOLDER WORKSPACE VAULT ---
  const buildVaultStatusInbuilt = () => {
    const quota = resolveUserVaultQuota({
      plan: user.plan,
      role: user.role,
      contributorApproved: user.contributorApproved,
    });
    const uidKey = resolveImmutableUserUid(user);
    const segs = getMasterUserFolderSegments(uidKey, user.plan);
    const files = (store.userVaultFiles || [])
      .filter((vf) => vf.userId === user.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((vf) => ({
        ...vf,
        encryptedDriveName: toApdEncryptedNameInbuilt(vf.fileName),
      }));
    const usedBytes = files.reduce((s, f) => s + Math.max(0, Number(f.fileSizeBytes) || 0), 0);
    return {
      files,
      usedBytes,
      quotaBytes: quota.quotaBytes,
      quotaMb: quota.quotaMb,
      remainingBytes: Math.max(0, quota.quotaBytes - usedBytes),
      quotaLabel: quota.quotaLabel,
      tierFolder: quota.tierFolder,
      masterFolderPath: `${MASTER_DRIVE_ROOT_NAME}/${segs.join('/')}`,
      masterFolderSegments: segs,
    };
  };

  if (path === '/api/workspace/vault' && method === 'GET') {
    return buildVaultStatusInbuilt() as T;
  }

  if (path === '/api/workspace/vault/save-doc' && method === 'POST') {
    const rawTitle = String(body.title || 'Study Document').trim().slice(0, 120) || 'Study Document';
    const content = String(body.content || '');
    const format = body.format === 'html' ? 'html' : 'txt';
    if (!content.trim()) throw new Error('Document content cannot be empty.');
    const safeSlug = rawTitle.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'study_doc';
    const fileName = `${safeSlug}.${format}`;
    const mimeType = format === 'html' ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8';
    const blob = new Blob([content], { type: mimeType });
    const statusBefore = buildVaultStatusInbuilt();
    if (statusBefore.usedBytes + blob.size > statusBefore.quotaBytes) {
      throw new Error(`Master Folder storage quota exceeded (${statusBefore.quotaLabel}).`);
    }
    const storedFileName = `inbuilt-vault-${user.id}-${Date.now()}-${randomCode(6)}-${fileName}`;
    await putInbuiltBlob(storedFileName, blob);
    const created = {
      id: nextId(store, 'userVaultFiles'),
      userId: user.id,
      username: user.username || user.shortUid || `user_${user.id}`,
      planTier: statusBefore.tierFolder,
      category: 'doc',
      fileName,
      storedFileName,
      mimeType,
      fileSizeBytes: blob.size,
      masterDriveFileId: '',
      masterDriveWebLink: '',
      encryptedDriveName: toApdEncryptedNameInbuilt(fileName),
      createdAt: new Date().toISOString(),
    };
    (store.userVaultFiles ||= []).unshift(created);
    saveStore(store);
    return { file: created, status: buildVaultStatusInbuilt() } as T;
  }

  if (path === '/api/workspace/vault/save-sheet' && method === 'POST') {
    const rawTitle = String(body.title || 'Study_Sheet').trim().slice(0, 120) || 'Study_Sheet';
    const category =
      typeof body.category === 'string' &&
      ['schedule_sheet', 'tasks_sheet', 'exam_sheet', 'sheet'].includes(body.category)
        ? body.category
        : 'schedule_sheet';
    const headers = Array.isArray(body.headers) ? body.headers.map((h: unknown) => String(h ?? '')) : [];
    const rows = Array.isArray(body.rows)
      ? body.rows.map((r: unknown[]) => (Array.isArray(r) ? r.map((c) => String(c ?? '')) : []))
      : [];
    const esc = (raw: string) => {
      const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const lines: string[] = [];
    if (headers.length > 0) lines.push(headers.map(esc).join(','));
    rows.forEach((r: string[]) => lines.push(r.map(esc).join(',')));
    const csvText = lines.join('\r\n') || 'Empty Sheet\r\n';
    const safeSlug = rawTitle.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'study_sheet';
    const fileName = safeSlug.endsWith('.csv') ? safeSlug : `${safeSlug}.csv`;
    const blob = new Blob([csvText], { type: 'text/csv; charset=utf-8' });
    const statusBefore = buildVaultStatusInbuilt();
    if (statusBefore.usedBytes + blob.size > statusBefore.quotaBytes) {
      throw new Error(`Master Folder storage quota exceeded (${statusBefore.quotaLabel}).`);
    }
    const storedFileName = `inbuilt-vault-${user.id}-${Date.now()}-${randomCode(6)}-${fileName}`;
    await putInbuiltBlob(storedFileName, blob);
    const created = {
      id: nextId(store, 'userVaultFiles'),
      userId: user.id,
      username: user.username || user.shortUid || `user_${user.id}`,
      planTier: statusBefore.tierFolder,
      category,
      fileName,
      storedFileName,
      mimeType: 'text/csv; charset=utf-8',
      fileSizeBytes: blob.size,
      masterDriveFileId: '',
      masterDriveWebLink: '',
      encryptedDriveName: toApdEncryptedNameInbuilt(fileName),
      createdAt: new Date().toISOString(),
    };
    (store.userVaultFiles ||= []).unshift(created);
    saveStore(store);
    return { file: created, status: buildVaultStatusInbuilt() } as T;
  }

  const vaultDeleteMatch = path.match(/^\/api\/workspace\/vault\/(\d+)$/);
  if (vaultDeleteMatch && method === 'DELETE') {
    const vid = Number(vaultDeleteMatch[1]);
    const item = (store.userVaultFiles || []).find((vf) => vf.id === vid);
    if (!item) throw new Error('Vault file not found.');
    if (item.userId !== user.id && !isElevated) {
      throw new Error('Only the file owner or an Admin can delete this workspace vault file.');
    }
    await deleteInbuiltBlob(item.storedFileName);
    store.userVaultFiles = (store.userVaultFiles || []).filter((vf) => vf.id !== vid);
    saveStore(store);
    return { ok: true, status: buildVaultStatusInbuilt() } as T;
  }

  // --- EXAM BLUEPRINTS ---
  if (path === '/api/exam-blueprints') {
    if (method === 'GET') return store.examBlueprints.filter((b) => b.userId === user.id) as T;
    if (method === 'POST') {
      const totalMarks = Math.max(1, Number(body.totalMarks) || 100);
      const marksScored =
        body.marksScored !== '' && body.marksScored !== null && body.marksScored !== undefined
          ? Number(body.marksScored)
          : null;
      const now = new Date().toISOString();
      const created = {
        id: nextId(store, 'examBlueprints'),
        userId: user.id,
        paperCode: String(body.paperCode || '').toUpperCase(),
        subject: String(body.subject || ''),
        examType: String(body.examType || 'JEE Main'),
        examDate: String(body.examDate || ''),
        examTime: String(body.examTime || '09:00'),
        totalMarks,
        marksScored,
        percentage:
          marksScored !== null ? `${((marksScored / totalMarks) * 100).toFixed(1)}%` : String(body.percentage || ''),
        syllabus: Array.isArray(body.syllabus) ? body.syllabus : [],
        questionPaperUrl: String(body.questionPaperUrl || ''),
        answerSheetUrl: String(body.answerSheetUrl || ''),
        correctedAnswerSheetUrl: String(body.correctedAnswerSheetUrl || ''),
        createdAt: now,
        updatedAt: now,
      };
      store.examBlueprints.unshift(created);
      saveStore(store);
      return created as T;
    }
  }
  if (path.startsWith('/api/exam-blueprints/')) {
    const id = Number(path.split('/').pop());
    if (method === 'PATCH') {
      const item = store.examBlueprints.find((b) => b.id === id && b.userId === user.id);
      if (item) {
        Object.assign(item, body, { updatedAt: new Date().toISOString() });
        saveStore(store);
      }
      return item as T;
    }
    if (method === 'DELETE') {
      store.examBlueprints = store.examBlueprints.filter((b) => !(b.id === id && b.userId === user.id));
      saveStore(store);
      return { ok: true } as T;
    }
  }

  // --- CONTACT ---
  if (path === '/api/contact') {
    if (method === 'GET') {
      return (isElevated ? store.contactMessages : store.contactMessages.filter((c) => c.userId === user.id)) as T;
    }
    if (method === 'POST') {
      const created = {
        id: nextId(store, 'contactMessages'),
        userId: user.id,
        name: String(body.name || user.displayName),
        email: String(body.email || user.email),
        subject: String(body.subject || 'Inquiry'),
        message: String(body.message || ''),
        createdAt: new Date().toISOString(),
      };
      store.contactMessages.unshift(created);
      saveStore(store);
      return created as T;
    }
  }

  // --- FORMULA EQUATION CALCULATOR & APP SUBSCRIPTIONS ---
  if (path.startsWith('/api/formula-access/')) {
    const effPlan = resolveUserEffectivePlanInbuilt(user);
    const proIncluded =
      user.role === 'super' ||
      (user.role === 'admin' && user.adminAuthorized !== false) ||
      effPlan === 'pro' ||
      effPlan === 'elite';
    const sessions = (store.formulaMeteredSessions ||= {});
    const curSession = sessions[String(user.id)] || {
      enabled: false,
      quarterNumber: 0,
      quarterExpiresAt: '',
      lastChargedPoints: 0,
      totalSessionPoints: 0,
    };
    const qCost = (q: number) => (q % 2 === 1 ? 8 : 7);
    const buildStatus = () => {
      const displayPts = user.infinitePoints ? INFINITE_POINTS_SENTINEL : user.points;
      if (proIncluded) {
        return {
          accessMode: 'pro',
          hasAccess: true,
          proIncluded: true,
          enabled: true,
          hourlyRate: 30,
          quarterMinutes: 15,
          quarterNumber: curSession.quarterNumber,
          quarterExpiresAt: curSession.quarterExpiresAt,
          lastChargedPoints: curSession.lastChargedPoints,
          nextQuarterCost: 0,
          totalSessionPoints: curSession.totalSessionPoints,
          needsRenewal: false,
          points: displayPts,
        };
      }
      const expMs = curSession.quarterExpiresAt ? new Date(curSession.quarterExpiresAt).getTime() : 0;
      const active = Boolean(curSession.enabled && Number.isFinite(expMs) && expMs > Date.now());
      return {
        accessMode: 'metered',
        hasAccess: active,
        proIncluded: false,
        enabled: Boolean(curSession.enabled),
        hourlyRate: 30,
        quarterMinutes: 15,
        quarterNumber: curSession.quarterNumber,
        quarterExpiresAt: curSession.quarterExpiresAt,
        lastChargedPoints: curSession.lastChargedPoints,
        nextQuarterCost: qCost(curSession.quarterNumber + 1),
        totalSessionPoints: curSession.totalSessionPoints,
        needsRenewal: Boolean(curSession.enabled && !active),
        points: displayPts,
      };
    };

    if (path === '/api/formula-access/status' && method === 'GET') {
      return buildStatus() as T;
    }
    if (path === '/api/formula-access/stop' && method === 'POST') {
      curSession.enabled = false;
      sessions[String(user.id)] = curSession;
      saveStore(store);
      return buildStatus() as T;
    }
    if (
      (path === '/api/formula-access/start' || path === '/api/formula-access/renew') &&
      method === 'POST'
    ) {
      if (proIncluded) return buildStatus() as T;
      const nowMs = Date.now();
      const expMs = curSession.quarterExpiresAt ? new Date(curSession.quarterExpiresAt).getTime() : 0;
      if (path === '/api/formula-access/start' && Number.isFinite(expMs) && expMs > nowMs + 1000) {
        curSession.enabled = true;
        sessions[String(user.id)] = curSession;
        saveStore(store);
        return buildStatus() as T;
      }
      if (path === '/api/formula-access/renew') {
        if (!curSession.enabled) return buildStatus() as T;
        if (Number.isFinite(expMs) && expMs - nowMs > 15000) return buildStatus() as T;
      }
      const nextQ = Number(curSession.quarterNumber || 0) + 1;
      const rawQ = qCost(nextQ);
      const cleanCoupon = String(body.couponCode || '').trim().toUpperCase();
      let coupon: any = null;
      if (cleanCoupon) {
        coupon = (store.coupons || []).find((c) => c.code.toUpperCase() === cleanCoupon);
        const chk = isCouponCurrentlyValid(coupon, 'apps_metered', { subtotal: rawQ, units: 1 });
        if (!chk.valid) throw new Error(chk.reason || 'Invalid coupon code.');
      }
      const quote = calculateRepoOrAppQuote({
        targetScope: 'apps_metered',
        baseSubtotal: rawQ,
        effectivePlan: effPlan,
        role: user.role,
        coupon,
        units: 1,
      });
      const chargeCost =
        path === '/api/formula-access/start'
          ? quote.finalCost
          : Math.max(0, quote.finalCost - quote.platformFee);
      if (!user.infinitePoints && user.points < chargeCost) {
        curSession.enabled = false;
        sessions[String(user.id)] = curSession;
        saveStore(store);
        throw new Error(`Insufficient points for Quarter ${nextQ} (${chargeCost} pts required).`);
      }
      if (!user.infinitePoints) {
        awardPointsLocal(
          store,
          user,
          -chargeCost,
          `Formula Calculator Metered Quarter ${nextQ} (${chargeCost} pts)`,
          'formula_metered'
        );
      }
      const nextExp = new Date(nowMs + 15 * 60 * 1000).toISOString();
      curSession.enabled = true;
      curSession.quarterNumber = nextQ;
      curSession.quarterExpiresAt = nextExp;
      curSession.lastChargedPoints = chargeCost;
      curSession.totalSessionPoints = Number(curSession.totalSessionPoints || 0) + chargeCost;
      sessions[String(user.id)] = curSession;
      if (path === '/api/formula-access/start') {
        (store.appSubscriptions ||= []).unshift({
          id: nextId(store, 'appSubscriptions'),
          userId: user.id,
          appKey: 'formula_calculator',
          appName: 'Formula Equation Calculator',
          billingMode: 'metered_hourly',
          hourlyRate: 30,
          baseCost: quote.baseSubtotal,
          platformFee: quote.platformFee,
          discountPercent: quote.tierDiscountPercent,
          couponCode: quote.appliedCouponCode,
          totalCost: quote.finalCost,
          status: 'active',
          startedAt: new Date(nowMs).toISOString(),
          expiresAt: nextExp,
          cancelledAt: '',
          refundAmount: 0,
          createdAt: new Date(nowMs).toISOString(),
        });
      }
      saveStore(store);
      return buildStatus() as T;
    }
  }

  const appCancelMatch = path.match(/^\/api\/app-subscriptions\/(\d+)\/cancel$/);
  if (appCancelMatch && method === 'POST') {
    const sid = Number(appCancelMatch[1]);
    const sub = (store.appSubscriptions || []).find((s) => s.id === sid && s.userId === user.id);
    if (!sub) throw new Error('App subscription not found.');
    const calc = calculateCancellationRefund({
      pointsPaid: sub.totalCost,
      platformFee: sub.platformFee ?? APP_PLATFORM_FEE,
      startedAt: sub.startedAt,
      expiresAt: sub.expiresAt,
      purchaseType: 'timed',
    });
    sub.status = 'cancelled';
    sub.cancelledAt = new Date().toISOString();
    sub.refundAmount = calc.requestedRefundPoints;
    saveStore(store);
    return { subscription: sub, refundPreview: calc, message: 'App subscription cancelled.' } as T;
  }

  const appExtendMatch = path.match(/^\/api\/app-subscriptions\/(\d+)\/extend$/);
  if (appExtendMatch && method === 'POST') {
    const sid = Number(appExtendMatch[1]);
    const sub = (store.appSubscriptions || []).find((s) => s.id === sid && s.userId === user.id);
    if (!sub) throw new Error('App subscription not found.');
    const quarters = Math.max(1, Number(body.quarters) || 1);
    let rawBase = 0;
    for (let i = 1; i <= quarters; i += 1) rawBase += i % 2 === 1 ? 8 : 7;
    const quote = calculateRepoOrAppQuote({
      targetScope: 'apps_metered',
      baseSubtotal: rawBase,
      effectivePlan: resolveUserEffectivePlanInbuilt(user),
      role: user.role,
    });
    if (!user.infinitePoints && user.points < quote.finalCost) {
      throw new Error(`Insufficient points (${quote.finalCost} pts needed).`);
    }
    if (!user.infinitePoints) awardPointsLocal(store, user, -quote.finalCost, `Extended ${sub.appName}`, 'formula_metered');
    const baseMs = Math.max(Date.now(), sub.expiresAt ? new Date(sub.expiresAt).getTime() : 0);
    sub.baseCost = (sub.baseCost || 0) + quote.baseSubtotal;
    sub.totalCost = (sub.totalCost || 0) + quote.finalCost;
    sub.expiresAt = new Date(baseMs + quarters * 15 * 60 * 1000).toISOString();
    sub.status = 'active';
    saveStore(store);
    return { subscription: sub, quote, points: user.points, message: `Extended by ${quarters * 15} min.` } as T;
  }

  if (path === '/api/formulas' && method === 'GET') {
    if (store.formulaEquations.length === 0) {
      const now = new Date().toISOString();
      store.formulaEquations.push(
        {
          id: nextId(store, 'formulaEquations'),
          authorId: 0,
          authorName: 'ASAN Core Library',
          authorUsername: 'asan_library',
          title: 'Second Equation of Motion',
          subject: 'Physics — Kinematics',
          caseName: 'Uniformly Accelerated Motion',
          expression: 's = u * t + 1/2 * a * t^2',
          description: 'Calculates displacement under uniformly accelerated motion.',
          symbols: [
            { symbol: 's', meaning: 'displacement', unit: 'm' },
            { symbol: 'u', meaning: 'initial velocity', unit: 'm/s' },
            { symbol: 't', meaning: 'time interval', unit: 's' },
            { symbol: 'a', meaning: 'acceleration', unit: 'm/s^2' },
          ],
          createdAt: now,
          updatedAt: now,
        },
        {
          id: nextId(store, 'formulaEquations'),
          authorId: 0,
          authorName: 'ASAN Core Library',
          authorUsername: 'asan_library',
          title: 'First Equation of Motion',
          subject: 'Physics — Kinematics',
          caseName: 'Uniformly Accelerated Motion',
          expression: 'v = u + a * t',
          description: 'Relates final velocity, initial velocity, constant acceleration, and time interval.',
          symbols: [
            { symbol: 'v', meaning: 'final velocity', unit: 'm/s' },
            { symbol: 'u', meaning: 'initial velocity', unit: 'm/s' },
            { symbol: 'a', meaning: 'acceleration', unit: 'm/s^2' },
            { symbol: 't', meaning: 'time interval', unit: 's' },
          ],
          createdAt: now,
          updatedAt: now,
        },
        {
          id: nextId(store, 'formulaEquations'),
          authorId: 0,
          authorName: 'ASAN Core Library',
          authorUsername: 'asan_library',
          title: 'Ideal Gas Law',
          subject: 'Chemistry — Thermodynamics',
          caseName: 'Ideal Gas State',
          expression: 'P * V = n * R * T',
          description: 'Relates pressure, volume, moles, universal gas constant, and temperature.',
          symbols: [
            { symbol: 'P', meaning: 'pressure', unit: 'Pa' },
            { symbol: 'V', meaning: 'volume', unit: 'm^3' },
            { symbol: 'n', meaning: 'number of moles', unit: 'mol' },
            { symbol: 'R', meaning: 'universal gas constant', unit: 'J/(mol·K)' },
            { symbol: 'T', meaning: 'temperature', unit: 'K' },
          ],
          createdAt: now,
          updatedAt: now,
        }
      );
      saveStore(store);
    }
    return store.formulaEquations as T;
  }
  if (path === '/api/formulas' && method === 'POST') {
    const isContrib = isElevated || (user.role === 'contributor' && user.contributorApproved);
    if (!isContrib) throw new Error('Approved Contributor role required.');
    const now = new Date().toISOString();
    const created = {
      id: nextId(store, 'formulaEquations'),
      authorId: user.id,
      authorName: user.displayName,
      authorUsername: user.username,
      title: String(body.title || ''),
      subject: String(body.subject || 'General'),
      caseName: String(body.caseName || 'General'),
      expression: String(body.expression || ''),
      description: String(body.description || ''),
      symbols: Array.isArray(body.symbols) ? body.symbols : [],
      createdAt: now,
      updatedAt: now,
    };
    store.formulaEquations.unshift(created);
    saveStore(store);
    return created as T;
  }
  const formulaIdMatch = path.match(/^\/api\/formulas\/(\d+)$/);
  if (formulaIdMatch) {
    const fid = Number(formulaIdMatch[1]);
    const idx = store.formulaEquations.findIndex((f) => f.id === fid);
    if (idx < 0) throw new Error('Formula not found.');
    if (!isElevated && store.formulaEquations[idx].authorId !== user.id) {
      throw new Error('Only the author or Admin can modify this formula.');
    }
    if (method === 'PUT') {
      store.formulaEquations[idx] = {
        ...store.formulaEquations[idx],
        ...body,
        updatedAt: new Date().toISOString(),
      };
      saveStore(store);
      return store.formulaEquations[idx] as T;
    }
    if (method === 'DELETE') {
      store.formulaEquations.splice(idx, 1);
      saveStore(store);
      return { ok: true } as T;
    }
  }

  // --- STUDY FORUM (INBUILT OFFLINE FALLBACK) ---
  if (path === '/api/forum/highlights' && method === 'GET') {
    const allowedRoomIds = new Set(
      store.forumRooms
        .filter(
          (r) =>
            r.roomType === 'global' ||
            r.roomType === 'global_qa' ||
            store.forumMembers.some((m) => m.roomId === r.id && m.userId === user.id)
        )
        .map((r) => r.id)
    );
    const items = store.forumPosts
      .filter((p) => allowedRoomIds.has(p.roomId))
      .map((p) => {
        const replyCount = store.forumReplies.filter((r) => r.postId === p.id).length;
        const attemptCount = new Set(store.forumAttempts.filter((a) => a.postId === p.id).map((a) => a.userId)).size;
        const author = store.users.find((u) => u.id === p.authorId);
        const room = store.forumRooms.find((r) => r.id === p.roomId);
        const preview = String(p.contentText || '').trim().slice(0, 140);
        return {
          id: p.id,
          roomId: p.roomId,
          roomTitle: room?.title || 'Global Q&A',
          postKind: p.postKind === 'message' ? 'message' : 'question',
          title: String(p.title || preview || 'Forum Discussion').slice(0, 120),
          contentPreview: preview,
          subject: String(p.subject || 'General'),
          examBoard: String(p.examBoard || 'Competitive / Custom'),
          authorName: author?.displayName || 'Student',
          authorUsername: author?.username || `user${p.authorId}`,
          isSolved: Boolean(p.isSolved),
          replyCount,
          attemptCount,
          popularityScore: replyCount * 2 + attemptCount,
          createdAt: String(p.createdAt || new Date().toISOString()),
        };
      });
    const recent = [...items]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);
    const popular = [...items]
      .sort(
        (a, b) =>
          b.popularityScore - a.popularityScore ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 5);
    return { popular, recent } as T;
  }

  if (path === '/api/forum/rooms' && method === 'GET') {
    if (!store.forumRooms.some((r) => r.roomType === 'global')) {
      const now = new Date().toISOString();
      store.forumRooms.push({
        id: nextId(store, 'forumRooms'),
        roomType: 'global',
        title: 'Global Study Arena',
        description: 'Open peer Q&A across JEE, NEET, ISC, CBSE, CUET & Competitive Exams',
        subject: 'All Subjects',
        dmKey: '',
        createdById: user.id,
        createdAt: now,
        updatedAt: now,
      });
      saveStore(store);
    }
    const visible = store.forumRooms
      .filter(
        (r) =>
          r.roomType === 'global' ||
          store.forumMembers.some((m) => m.roomId === r.id && m.userId === user.id)
      )
      .map((r) => {
        const members = store.forumMembers
          .filter((m) => m.roomId === r.id)
          .map((m) => {
            const u = store.users.find((x) => x.id === m.userId);
            return {
              userId: m.userId,
              displayName: u?.displayName || 'Student',
              username: u?.username || `user${m.userId}`,
              shortUid: u?.shortUid || '',
              photoUrl: u?.photoUrl || '',
              memberRole: m.memberRole || 'member',
            };
          });
        const posts = store.forumPosts.filter((p) => p.roomId === r.id);
        return {
          ...r,
          memberCount: r.roomType === 'global' ? store.users.length : members.length,
          unreadCount: 0,
          lastPostSnippet: posts[0]?.title || posts[0]?.contentText || '',
          lastPostAt: posts[0]?.updatedAt || r.updatedAt,
          members,
        };
      });
    return visible as T;
  }

  if (path === '/api/forum/groups' && method === 'POST') {
    const now = new Date().toISOString();
    const room = {
      id: nextId(store, 'forumRooms'),
      roomType: 'group',
      title: String(body.title || 'Study Group'),
      description: String(body.description || ''),
      subject: String(body.subject || 'General'),
      dmKey: '',
      createdById: user.id,
      createdAt: now,
      updatedAt: now,
    };
    store.forumRooms.push(room);
    const ids = Array.from(new Set([user.id, ...(Array.isArray(body.memberIds) ? body.memberIds.map(Number) : [])]));
    ids.forEach((uid) => {
      store.forumMembers.push({
        id: nextId(store, 'forumMembers'),
        roomId: room.id,
        userId: uid,
        memberRole: uid === user.id ? 'owner' : 'member',
        lastReadAt: now,
        joinedAt: now,
      });
    });
    saveStore(store);
    return { ...room, memberCount: ids.length, unreadCount: 0, lastPostSnippet: '', lastPostAt: now, members: [] } as T;
  }

  const grpMemberMatch = path.match(/^\/api\/forum\/groups\/(\d+)\/members$/);
  if (grpMemberMatch && method === 'POST') {
    const rid = Number(grpMemberMatch[1]);
    const now = new Date().toISOString();
    const added: number[] = [];
    for (const uid of Array.isArray(body.memberIds) ? body.memberIds.map(Number) : []) {
      if (!store.forumMembers.some((m) => m.roomId === rid && m.userId === uid)) {
        store.forumMembers.push({
          id: nextId(store, 'forumMembers'),
          roomId: rid,
          userId: uid,
          memberRole: 'member',
          lastReadAt: now,
          joinedAt: now,
        });
        added.push(uid);
      }
    }
    saveStore(store);
    const r = store.forumRooms.find((x) => x.id === rid);
    return { room: { ...r, members: [] }, addedUserIds: added } as T;
  }

  if (path === '/api/forum/dm' && method === 'POST') {
    const targetId = Number(body.targetUserId);
    const dmKey = `${Math.min(user.id, targetId)}:${Math.max(user.id, targetId)}`;
    let room = store.forumRooms.find((r) => r.roomType === 'dm' && r.dmKey === dmKey);
    const now = new Date().toISOString();
    if (!room) {
      room = {
        id: nextId(store, 'forumRooms'),
        roomType: 'dm',
        title: 'Direct Chat',
        description: 'Private 1-to-1 Study Chat',
        subject: 'Direct',
        dmKey,
        createdById: user.id,
        createdAt: now,
        updatedAt: now,
      };
      store.forumRooms.push(room);
      [user.id, targetId].forEach((uid) =>
        store.forumMembers.push({
          id: nextId(store, 'forumMembers'),
          roomId: room.id,
          userId: uid,
          memberRole: 'member',
          lastReadAt: now,
          joinedAt: now,
        })
      );
      saveStore(store);
    }
    return { ...room, memberCount: 2, unreadCount: 0, lastPostSnippet: '', lastPostAt: now, members: [] } as T;
  }

  if (path.endsWith('/read') && path.startsWith('/api/forum/rooms/') && method === 'POST') {
    return { ok: true } as T;
  }

  const roomPostsMatch = path.match(/^\/api\/forum\/rooms\/(\d+)\/posts/);
  if (roomPostsMatch && method === 'GET') {
    const rid = Number(roomPostsMatch[1]);
    return store.forumPosts
      .filter((p) => p.roomId === rid)
      .map((p) => ({
        ...p,
        author: store.users.find((u) => u.id === p.authorId) || { id: p.authorId, displayName: 'Student', username: 'student', shortUid: '', photoUrl: '', plan: 'basic', role: 'user', contributorApproved: false },
        attachments: store.forumAttachments.filter((a) => a.postId === p.id && !a.replyId),
        replyCount: store.forumReplies.filter((r) => r.postId === p.id).length,
        attemptCount: new Set(store.forumAttempts.filter((a) => a.postId === p.id).map((a) => a.userId)).size,
        myAttempt: store.forumAttempts.find((a) => a.postId === p.id && a.userId === user.id) || null,
      })) as T;
  }

  if (path === '/api/forum/posts' && method === 'POST') {
    const now = new Date().toISOString();
    const post = {
      id: nextId(store, 'forumPosts'),
      roomId: Number(body.roomId),
      authorId: user.id,
      postKind: body.postKind === 'question' ? 'question' : 'message',
      title: String(body.title || ''),
      contentHtml: String(body.contentHtml || ''),
      contentText: String(body.contentHtml || '').replace(/<[^>]+>/g, ' ').trim(),
      subject: String(body.subject || 'General'),
      examBoard: String(body.examBoard || 'Competitive / Custom'),
      questionSpec: body.questionSpec || null,
      answerKey: body.answerKey || null,
      officialExplanationHtml: String(body.officialExplanationHtml || ''),
      isSolved: false,
      acceptedReplyId: null,
      createdAt: now,
      updatedAt: now,
    };
    store.forumPosts.unshift(post);
    if (Array.isArray(body.attachmentIds)) {
      store.forumAttachments.forEach((a) => {
        if (body.attachmentIds.includes(a.id)) a.postId = post.id;
      });
    }
    saveStore(store);
    return {
      ...post,
      author: sanitizeUser(user),
      attachments: store.forumAttachments.filter((a) => a.postId === post.id && !a.replyId),
      replyCount: 0,
      attemptCount: 0,
      myAttempt: null,
      replies: [],
    } as T;
  }

  const postDetailMatch = path.match(/^\/api\/forum\/posts\/(\d+)$/);
  if (postDetailMatch && method === 'GET') {
    const pid = Number(postDetailMatch[1]);
    const p = store.forumPosts.find((x) => x.id === pid);
    if (!p) throw new Error('Forum post not found.');
    const replies = store.forumReplies
      .filter((r) => r.postId === pid)
      .map((r) => ({
        ...r,
        author: store.users.find((u) => u.id === r.authorId) || sanitizeUser(user),
        attachments: store.forumAttachments.filter((a) => a.replyId === r.id),
        upvoteCount: store.forumReplyVotes.filter((v) => v.replyId === r.id).length,
        viewerHasUpvoted: store.forumReplyVotes.some((v) => v.replyId === r.id && v.userId === user.id),
      }));
    return {
      ...p,
      author: store.users.find((u) => u.id === p.authorId) || sanitizeUser(user),
      attachments: store.forumAttachments.filter((a) => a.postId === p.id && !a.replyId),
      replyCount: replies.length,
      attemptCount: new Set(store.forumAttempts.filter((a) => a.postId === p.id).map((a) => a.userId)).size,
      myAttempt: store.forumAttempts.find((a) => a.postId === p.id && a.userId === user.id) || null,
      replies,
    } as T;
  }

  const postAttemptMatch = path.match(/^\/api\/forum\/posts\/(\d+)\/attempt$/);
  if (postAttemptMatch && method === 'POST') {
    const pid = Number(postAttemptMatch[1]);
    const now = new Date().toISOString();
    const att = {
      id: nextId(store, 'forumAttempts'),
      postId: pid,
      userId: user.id,
      attemptPayload: body.attemptPayload || {},
      isCorrect: null,
      scoreNote: 'Attempt recorded locally.',
      createdAt: now,
    };
    store.forumAttempts.unshift(att);
    saveStore(store);
    const post = await handleInbuiltApiRequest<any>(`/api/forum/posts/${pid}`, { method: 'GET' }, token);
    return { roomId: post.roomId, post, attempt: att, attemptCount: post.attemptCount } as T;
  }

  const postRepliesMatch = path.match(/^\/api\/forum\/posts\/(\d+)\/replies$/);
  if (postRepliesMatch && method === 'POST') {
    const pid = Number(postRepliesMatch[1]);
    const now = new Date().toISOString();
    const rep = {
      id: nextId(store, 'forumReplies'),
      postId: pid,
      authorId: user.id,
      parentReplyId: body.parentReplyId ? Number(body.parentReplyId) : null,
      replyKind: body.replyKind || 'opinion',
      contentHtml: String(body.contentHtml || ''),
      contentText: String(body.contentHtml || '').replace(/<[^>]+>/g, ' ').trim(),
      attemptPayload: body.attemptPayload || null,
      isAcceptedSolution: false,
      acceptedPointsAwarded: 0,
      createdAt: now,
    };
    store.forumReplies.push(rep);
    if (Array.isArray(body.attachmentIds)) {
      store.forumAttachments.forEach((a) => {
        if (body.attachmentIds.includes(a.id)) {
          a.postId = pid;
          a.replyId = rep.id;
        }
      });
    }
    saveStore(store);
    return {
      ...rep,
      author: sanitizeUser(user),
      attachments: store.forumAttachments.filter((a) => a.replyId === rep.id),
      upvoteCount: 0,
      viewerHasUpvoted: false,
    } as T;
  }

  const replyVoteMatch = path.match(/^\/api\/forum\/replies\/(\d+)\/vote$/);
  if (replyVoteMatch && method === 'POST') {
    const rid = Number(replyVoteMatch[1]);
    const idx = store.forumReplyVotes.findIndex((v) => v.replyId === rid && v.userId === user.id);
    if (idx >= 0) store.forumReplyVotes.splice(idx, 1);
    else store.forumReplyVotes.push({ id: nextId(store, 'forumReplyVotes'), replyId: rid, userId: user.id });
    saveStore(store);
    return {
      replyId: rid,
      upvoteCount: store.forumReplyVotes.filter((v) => v.replyId === rid).length,
      voted: idx < 0,
    } as T;
  }

  const satisfyMatch = path.match(/^\/api\/forum\/posts\/(\d+)\/satisfy$/);
  if (satisfyMatch && method === 'POST') {
    const pid = Number(satisfyMatch[1]);
    const rid = Number(body.replyId);
    const post = store.forumPosts.find((p) => p.id === pid);
    const rep = store.forumReplies.find((r) => r.id === rid && r.postId === pid);
    if (!post || !rep) throw new Error('Post or reply not found.');
    if (post.authorId !== user.id) throw new Error('Only the question author can mark a reply satisfactory.');
    if (rep.authorId === post.authorId) throw new Error('Self-award is disabled.');
    if (rep.isAcceptedSolution) throw new Error('Already awarded.');
    const pts = getStoreRewards(store).forumSatisfactoryAnswer;
    const solver = store.users.find((u) => u.id === rep.authorId);
    if (solver && pts > 0) {
      awardPointsLocal(store, solver, pts, `Forum Satisfactory Answer #${pid}:${rid}`, 'forum_satisfactory');
    }
    rep.isAcceptedSolution = true;
    rep.acceptedPointsAwarded = pts;
    post.isSolved = true;
    post.acceptedReplyId = post.acceptedReplyId || rid;
    saveStore(store);
    const refreshed = await handleInbuiltApiRequest<any>(`/api/forum/posts/${pid}`, { method: 'GET' }, token);
    return { roomId: post.roomId, postId: pid, replyId: rid, solverUserId: rep.authorId, pointsAwarded: pts, post: refreshed } as T;
  }

  const contribModPostMatch = path.match(
    /^\/api\/contributor-modules\/(chemRules|syllabusPacks|physicsExps|computerProblems|questionBank)$/
  );
  if (contribModPostMatch && method === 'POST') {
    const kind = contribModPostMatch[1] as ContributorModuleKind;
    const isContribAuthorized =
      isElevated || (user.role === 'contributor' && Boolean(user.contributorApproved));
    if (!isContribAuthorized) {
      throw new Error('Contributing module content requires approved Contributor, Admin, or Super role.');
    }
    if (!store.contributorModules) {
      store.contributorModules = {
        chemRules: [],
        syllabusPacks: [],
        physicsExps: [],
        computerProblems: [],
        questionBank: [],
        chemPracticals: [],
        practicePrompts: [],
      };
    }
    const itemId = String(body.id || `${kind}-${Date.now()}`);
    const list = store.contributorModules[kind] as { id: string; authorId?: number }[];
    const existing = list.find((it) => it.id === itemId);
    if (
      kind !== 'syllabusPacks' &&
      existing &&
      existing.authorId !== undefined &&
      existing.authorId !== user.id &&
      !isElevated
    ) {
      throw new Error('Only the author or an Admin/Super user can modify this contributed item.');
    }
    const stamped = {
      ...body,
      ...(kind === 'syllabusPacks'
        ? { mode: body.mode === 'append' ? 'append' : 'replace' }
        : {}),
      id: itemId,
      authorId: user.id,
      authorUsername: user.username,
      createdAt: String(body.createdAt || new Date().toISOString()),
    };
    const idx = list.findIndex((it) => it.id === itemId);
    if (idx >= 0) list.splice(idx, 1);
    list.unshift(stamped as never);
    saveStore(store);
    return store.contributorModules as T;
  }

  const contribModDelMatch = path.match(
    /^\/api\/contributor-modules\/(chemRules|syllabusPacks|physicsExps|computerProblems|questionBank)\/([^/]+)$/
  );
  if (contribModDelMatch && method === 'DELETE') {
    const kind = contribModDelMatch[1] as ContributorModuleKind;
    const itemId = decodeURIComponent(contribModDelMatch[2]);
    const isContribAuthorized =
      isElevated || (user.role === 'contributor' && Boolean(user.contributorApproved));
    if (!isContribAuthorized) {
      throw new Error('Managing contributor module content requires approved Contributor, Admin, or Super role.');
    }
    const list = (store.contributorModules?.[kind] || []) as { id: string; authorId?: number }[];
    const existing = list.find((it) => it.id === itemId);
    if (!existing) throw new Error('Contributed item not found.');
    if (existing.authorId !== undefined && existing.authorId !== user.id && !isElevated) {
      throw new Error('Only the author or an Admin/Super user can delete this contributed item.');
    }
    if (store.contributorModules) {
      store.contributorModules[kind] = list.filter((it) => it.id !== itemId) as never;
      saveStore(store);
    }
    return (store.contributorModules || EMPTY_CONTRIBUTOR_MODULES_BUNDLE) as T;
  }

  if (path === '/api/workspace-state' && method === 'GET') {
    const bucket = (store.workspaceStates ||= {})[String(user.id)] || {};
    return { states: bucket } as T;
  }

  const wsStateMatch = path.match(/^\/api\/workspace-state\/([a-z0-9_]+)$/);
  if (wsStateMatch && method === 'PUT') {
    const key = wsStateMatch[1];
    const payload =
      body && typeof body === 'object' && 'payload' in body ? body.payload : body;
    const updatedAt = new Date().toISOString();
    const allBuckets = (store.workspaceStates ||= {});
    const bucket = (allBuckets[String(user.id)] ||= {});
    bucket[key] = { payload: payload === undefined ? null : payload, updatedAt };
    saveStore(store);
    return { ok: true, key, payload: bucket[key].payload, updatedAt } as T;
  }

  const wbGetMatch = path.match(/^\/api\/whiteboard\/rooms\/([^/]+)$/);
  if (wbGetMatch && method === 'GET') {
    const roomId = decodeURIComponent(wbGetMatch[1]).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
    const found = (store.whiteboards ||= {})[roomId];
    if (!found) return { exists: false, roomId } as T;
    return { exists: true, ...found } as T;
  }

  const wbSaveMatch = path.match(/^\/api\/whiteboard\/rooms\/([^/]+)\/snapshot$/);
  if (wbSaveMatch && method === 'POST') {
    const roomId = decodeURIComponent(wbSaveMatch[1]).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
    const updatedAt = new Date().toISOString();
    const record = {
      roomId,
      title: String(body.title || 'Untitled Notebook').slice(0, 120),
      state: body.state,
      updatedAt,
    };
    (store.whiteboards ||= {})[roomId] = record;
    saveStore(store);
    return { ok: true, roomId, title: record.title, updatedAt, storage: 'inbuilt' } as T;
  }

  throw new Error(`Unsupported inbuilt API endpoint: ${method} ${path}`);
}

export async function inbuiltUploadStudyMaterial<T>(
  file: File,
  metadata: {
    title: string;
    subject: string;
    category: string;
    description?: string;
    mediaKind?: string;
    pageCount?: number;
    hourlyRentCost: number;
    buyCost?: number;
  },
  token: string | null
): Promise<T> {
  const store = loadStore();
  const { user } = resolveUserFromToken(store, token);
  const storedFileName = `inbuilt-sm-${Date.now()}-${randomCode(6)}-${file.name}`;
  await putInbuiltBlob(storedFileName, file);
  const hourly = Math.max(5, Math.min(100, Math.round(metadata.hourlyRentCost)));
  const buy =
    metadata.buyCost && metadata.buyCost >= 5 ? Math.round(metadata.buyCost) : Math.max(hourly, hourly * 4);
  const rewards = getStoreRewards(store);
  const pointsAwarded =
    metadata.category === 'question_paper'
      ? rewards.questionPaperUpload
      : rewards.studyMaterialUpload;
  const material = {
    id: nextId(store, 'studyMaterials'),
    uploaderId: user.id,
    uploaderEmail: user.email,
    uploaderName: user.displayName,
    title: metadata.title,
    subject: metadata.subject,
    category: metadata.category,
    description: String(metadata.description || '').trim().slice(0, 1000),
    fileName: file.name,
    storedFileName,
    mimeType: file.type || 'application/octet-stream',
    mediaKind: metadata.mediaKind || 'pdf',
    fileSizeBytes: file.size,
    pageCount: Math.max(1, Math.round(metadata.pageCount || 1)),
    hourlyRentCost: hourly,
    buyCost: buy,
    driveFileId: '',
    driveWebLink: '',
    status: 'approved',
    createdAt: new Date().toISOString(),
  };
  store.studyMaterials.unshift(material);
  if (pointsAwarded > 0) {
    awardPointsLocal(
      store,
      user,
      pointsAwarded,
      metadata.category === 'question_paper'
        ? `Uploaded Question Paper: ${metadata.title}`
        : `Uploaded Study Material: ${metadata.title}`,
      metadata.category === 'question_paper' ? 'question_paper' : 'study_material'
    );
  }
  saveStore(store);
  return { material, pointsAwarded } as T;
}

export async function inbuiltUploadForumAttachment<T>(
  file: File,
  token: string | null
): Promise<T> {
  const store = loadStore();
  const { user } = resolveUserFromToken(store, token);
  const storedFileName = `inbuilt-fa-${Date.now()}-${randomCode(6)}-${file.name}`;
  await putInbuiltBlob(storedFileName, file);
  const isPdf = file.type.includes('pdf') || file.name.toLowerCase().endsWith('.pdf');
  const id = nextId(store, 'forumAttachments');
  const att = {
    id,
    postId: null,
    replyId: null,
    messageId: null,
    uploaderId: user.id,
    fileName: file.name,
    storedFileName,
    mimeType: file.type || (isPdf ? 'application/pdf' : 'image/png'),
    fileSizeBytes: file.size,
    pageCount: 1,
    kind: isPdf ? 'pdf' : 'image',
    url: `/api/forum/attachments/${id}/file`,
    createdAt: new Date().toISOString(),
  };
  store.forumAttachments.unshift(att);
  saveStore(store);
  return att as T;
}

export async function inbuiltGetForumAttachmentBlob(
  id: number
): Promise<{ blob: Blob; fileName: string; mimeType: string }> {
  const store = loadStore();
  const item = store.forumAttachments.find((a) => a.id === id);
  if (!item) throw new Error('Forum attachment not found.');
  const blob = await getInbuiltBlob(item.storedFileName);
  if (!blob) throw new Error('Attachment blob not found in IndexedDB.');
  return { blob, fileName: item.fileName, mimeType: item.mimeType };
}

export async function inbuiltUploadContributorFile<T>(
  file: File,
  metadata: { folderId?: number | null; folderPath: string },
  token: string | null
): Promise<T> {
  const store = loadStore();
  const { user } = resolveUserFromToken(store, token);
  const storedFileName = `inbuilt-cc-${Date.now()}-${randomCode(6)}-${file.name}`;
  await putInbuiltBlob(storedFileName, file);
  const created = {
    id: nextId(store, 'contributorFiles'),
    userId: user.id,
    username: user.username,
    folderId: metadata.folderId ?? null,
    folderPath: metadata.folderPath || '',
    fileName: file.name,
    storedFileName,
    mimeType: file.type || 'application/octet-stream',
    fileSizeBytes: file.size,
    driveFileId: '',
    driveWebLink: '',
    masterDriveFileId: '',
    masterDriveWebLink: '',
    createdAt: new Date().toISOString(),
  };
  store.contributorFiles.unshift(created);
  saveStore(store);
  return created as T;
}

export async function inbuiltGetMaterialBlob(id: number): Promise<Blob> {
  const store = loadStore();
  const item = store.studyMaterials.find((m) => m.id === id);
  if (!item) throw new Error('Study material not found.');
  const blob = await getInbuiltBlob(item.storedFileName);
  if (!blob) throw new Error('File blob not found in local IndexedDB storage.');
  return blob;
}

export async function inbuiltGetContributorBlob(id: number): Promise<{ blob: Blob; fileName: string; mimeType: string }> {
  const store = loadStore();
  const item = store.contributorFiles.find((f) => f.id === id);
  if (!item) throw new Error('Contributor file not found.');
  const blob = await getInbuiltBlob(item.storedFileName);
  if (!blob) throw new Error('File blob not found in local IndexedDB storage.');
  return { blob, fileName: item.fileName, mimeType: item.mimeType };
}

export async function inbuiltUploadVaultFile(
  file: File,
  category: string,
  token: string | null
): Promise<{ file: any; status: any }> {
  const store = loadStore();
  const { user } = resolveUserFromToken(store, token);
  const quota = resolveUserVaultQuota({
    plan: user.plan,
    role: user.role,
    contributorApproved: user.contributorApproved,
  });
  const segs = getMasterUserFolderSegments(resolveImmutableUserUid(user), user.plan);
  const existing = (store.userVaultFiles || []).filter((vf) => vf.userId === user.id);
  const usedBytes = existing.reduce((s, f) => s + Math.max(0, Number(f.fileSizeBytes) || 0), 0);
  if (usedBytes + file.size > quota.quotaBytes) {
    const remMb = (Math.max(0, quota.quotaBytes - usedBytes) / (1024 * 1024)).toFixed(2);
    throw new Error(`Master Folder storage quota exceeded (${quota.quotaLabel}). ${remMb} MB remaining.`);
  }
  const storedFileName = `inbuilt-vault-${user.id}-${Date.now()}-${randomCode(6)}-${file.name}`;
  await putInbuiltBlob(storedFileName, file);
  const created = {
    id: nextId(store, 'userVaultFiles'),
    userId: user.id,
    username: user.username || user.shortUid || `user_${user.id}`,
    planTier: quota.tierFolder,
    category: (category || 'drive_file').slice(0, 40),
    fileName: file.name,
    storedFileName,
    mimeType: file.type || 'application/octet-stream',
    fileSizeBytes: file.size,
    masterDriveFileId: '',
    masterDriveWebLink: '',
    encryptedDriveName: toApdEncryptedNameInbuilt(file.name),
    createdAt: new Date().toISOString(),
  };
  (store.userVaultFiles ||= []).unshift(created);
  saveStore(store);
  const nextUsed = usedBytes + file.size;
  const files = store.userVaultFiles
    .filter((vf) => vf.userId === user.id)
    .map((vf) => ({ ...vf, encryptedDriveName: toApdEncryptedNameInbuilt(vf.fileName) }));
  return {
    file: created,
    status: {
      files,
      usedBytes: nextUsed,
      quotaBytes: quota.quotaBytes,
      quotaMb: quota.quotaMb,
      remainingBytes: Math.max(0, quota.quotaBytes - nextUsed),
      quotaLabel: quota.quotaLabel,
      tierFolder: quota.tierFolder,
      masterFolderPath: `${MASTER_DRIVE_ROOT_NAME}/${segs.join('/')}`,
      masterFolderSegments: segs,
    },
  };
}

export async function inbuiltGetVaultBlob(
  id: number
): Promise<{ blob: Blob; fileName: string; mimeType: string }> {
  const store = loadStore();
  const item = (store.userVaultFiles || []).find((vf) => vf.id === id);
  if (!item) throw new Error('Vault file not found.');
  const blob = await getInbuiltBlob(item.storedFileName);
  if (!blob) throw new Error('Vault file blob not found in local IndexedDB storage.');
  return { blob, fileName: item.fileName, mimeType: item.mimeType };
}
