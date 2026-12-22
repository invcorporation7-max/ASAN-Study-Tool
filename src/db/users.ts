import crypto from 'crypto';
import { and, desc, eq, gte, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { db, isPostgresConfigured } from './index.ts';
import {
  ADMIN_OWNER_EMAIL,
  CONSTANT_ADMIN_LICENSE_KEY,
  getLocalStore,
  isDbUnavailableError,
  nextSeq,
  persistLocalStore,
  type StoreCoupon,
  type StoreUser,
} from './localStore.ts';
import {
  appSettings,
  appSubscriptions,
  contributorFiles,
  contributorFolders,
  coupons,
  formulaEquations,
  licenseKeys,
  notebooks,
  notePages,
  notifications,
  planSubscriptions,
  pointTransactions,
  proRefundRequests,
  userMessages,
  users,
  userVaultFiles,
} from './schema.ts';
import { propagateContributorUsernameChange } from '../lib/contributorModulesStore.ts';
import {
  BASIC_THEME_COLOR_COST,
  calculateCancellationRefund,
  calculateCustomizationQuote,
  calculatePlanQuote,
  CARD_ANIMATION_OPTIONS,
  CARD_ENTRANCE_EFFECT_OPTIONS,
  CARD_EXIT_EFFECT_OPTIONS,
  CARD_EXTRA_SLOT_COST,
  CARD_FREE_ANIMATION_LIMIT,
  CARD_MAX_ANIMATION_LIMIT,
  CARD_MAX_ONGOING_SLOTS,
  CARD_THIRD_ANIMATION_COST,
  ELITE_ANNUAL_TOTAL,
  ELITE_MONTHLY_TOTAL,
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
  PRO_ANNUAL_TOTAL,
  PRO_MONTHLY_TOTAL,
  PROFILE_STATUS_OPTIONS,
  TRANSITION_EFFECT_OPTIONS,
  transitionEffectKey,
  type CouponLike,
  type PricingTargetScope,
} from '../lib/pricing.ts';

import type { PointRewardsConfig, WorkspacePermissionsConfig } from '../types.ts';
import { decryptText, encryptJsonBox, encryptText } from '../lib/cryptoDb.ts';

export function decryptUserRow<
  T extends {
    displayName?: string | null;
    photoUrl?: string | null;
    bio?: string | null;
    studyGoal?: string | null;
    spectraUrl?: string | null;
    driveFolderId?: string | null;
    scheduleSheetId?: string | null;
    workspacePermissions?: string | WorkspacePermissionsConfig | null;
  }
>(user: T): T {
  if (!user) return user;
  const decDisplayName =
    typeof user.displayName === 'string' ? decryptText(user.displayName) : user.displayName;
  const decPhotoUrl =
    typeof user.photoUrl === 'string' ? decryptText(user.photoUrl) : user.photoUrl;
  const decBio = typeof user.bio === 'string' ? decryptText(user.bio) : user.bio;
  const decStudyGoal =
    typeof user.studyGoal === 'string' ? decryptText(user.studyGoal) : user.studyGoal;
  const decSpectraUrl =
    typeof user.spectraUrl === 'string'
      ? decryptText(user.spectraUrl) || 'https://www.khanacademy.org'
      : user.spectraUrl;
  const decDriveFolderId =
    typeof user.driveFolderId === 'string' ? decryptText(user.driveFolderId) : user.driveFolderId;
  const decScheduleSheetId =
    typeof user.scheduleSheetId === 'string'
      ? decryptText(user.scheduleSheetId)
      : user.scheduleSheetId;
  const decWorkspacePerms =
    typeof user.workspacePermissions === 'string'
      ? decryptText(user.workspacePermissions)
      : user.workspacePermissions;
  return {
    ...user,
    displayName: decDisplayName || 'Student',
    photoUrl: decPhotoUrl || '',
    bio: decBio || '',
    studyGoal: decStudyGoal || '',
    spectraUrl: decSpectraUrl,
    driveFolderId: decDriveFolderId || '',
    scheduleSheetId: decScheduleSheetId || '',
    workspacePermissions: decWorkspacePerms,
  };
}

function isValidFutureIso(iso?: string | null): boolean {
  if (!iso) return false;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) && ms > Date.now();
}

function isActiveProTenure(u: { plan?: string | null; proExpiresAt?: string | null }): boolean {
  if (u.proExpiresAt) return isValidFutureIso(u.proExpiresAt);
  return u.plan === 'pro';
}

function isActiveEliteTenure(u: { plan?: string | null; eliteExpiresAt?: string | null }): boolean {
  if (u.eliteExpiresAt) return isValidFutureIso(u.eliteExpiresAt);
  return u.plan === 'elite';
}

function isActivePaidPlanTenure(u: {
  plan?: string | null;
  proExpiresAt?: string | null;
  eliteExpiresAt?: string | null;
}): boolean {
  return isActiveEliteTenure(u) || isActiveProTenure(u);
}

const VALID_ELITE_RING_STYLES = new Set([
  'default',
  'orbital',
  'cosmic',
  'prismatic',
  'pulse',
  'eclipse',
  'cyber',
  'aurora-spin',
  'double-halo',
  'none',
]);

function normalizeEliteRingStyle(val: string): string {
  const clean = val.trim().toLowerCase();
  if (!VALID_ELITE_RING_STYLES.has(clean)) {
    throw new Error('Invalid ring style selection.');
  }
  return clean;
}

function normalizeHexColor(val: string): string {
  const clean = val.trim().toLowerCase();
  if (!clean) return '';
  if (!/^#[0-9a-f]{6}$/.test(clean)) {
    throw new Error('Invalid color hex format (expected #RRGGBB).');
  }
  return clean;
}

const ALLOWED_CARD_ANIM_IDS = new Set<string>([
  ...CARD_ANIMATION_OPTIONS.map((o) => o.id),
  ...CARD_ENTRANCE_EFFECT_OPTIONS.map((o) => o.id),
  ...CARD_EXIT_EFFECT_OPTIONS.map((o) => o.id),
]);
const ALLOWED_LOADING_STYLE_IDS = new Set<string>(LOADING_SCREEN_OPTIONS.map((o) => o.id));
const ALLOWED_TRANSITION_IDS = new Set<string>(TRANSITION_EFFECT_OPTIONS.map((o) => o.id));
const ALLOWED_PROFILE_STATUSES = new Set<string>(PROFILE_STATUS_OPTIONS.map((o) => o.id));
const ALLOWED_UI_DENSITIES = new Set(['comfortable', 'compact']);
const ALLOWED_FONT_STYLES = new Set(['sans', 'serif', 'mono']);
const ALLOWED_CARD_RADII = new Set(['rounded', 'standard', 'sharp']);

function normalizeLoadingScreenStyle(val: string): string {
  const clean = val.trim().toLowerCase();
  if (!ALLOWED_LOADING_STYLE_IDS.has(clean)) {
    throw new Error('Invalid loading screen style selection.');
  }
  return clean;
}

function normalizeTransitionEffect(val: string): string {
  const clean = val.trim().toLowerCase();
  if (!ALLOWED_TRANSITION_IDS.has(clean)) {
    throw new Error('Invalid transition effect selection.');
  }
  return clean;
}

function normalizeUnlockEffectKey(val: string): string {
  const clean = val.trim().toLowerCase();
  if (clean.startsWith('style:')) {
    const id = clean.slice('style:'.length);
    if (!ALLOWED_LOADING_STYLE_IDS.has(id) || id === 'tech-circles') {
      throw new Error('Invalid loading style unlock key.');
    }
    return clean;
  }
  if (clean.startsWith('fx:')) {
    const id = clean.slice('fx:'.length);
    if (!ALLOWED_TRANSITION_IDS.has(id) || id === 'gateway-zoom' || id === 'none') {
      throw new Error('Invalid transition effect unlock key.');
    }
    return clean;
  }
  if (clean.startsWith('cardslot:')) {
    const rawSlot = clean.slice('cardslot:'.length);
    if (rawSlot === 'unlimited' || rawSlot === 'all') return 'cardslot:unlimited';
    const n = Number(rawSlot);
    if (!Number.isFinite(n) || n < 3 || n > CARD_MAX_ONGOING_SLOTS) {
      throw new Error('Invalid card animation slot unlock key.');
    }
    return cardSlotEffectKey(n);
  }
  throw new Error('Invalid unlock effect key.');
}

function formatUnlockEffectLabel(key: string): string {
  if (key.startsWith('style:')) {
    const id = key.slice('style:'.length);
    return LOADING_SCREEN_OPTIONS.find((o) => o.id === id)?.name || id;
  }
  if (key.startsWith('fx:')) {
    const id = key.slice('fx:'.length);
    return TRANSITION_EFFECT_OPTIONS.find((o) => o.id === id)?.name || id;
  }
  return key;
}

function normalizeCardAnimationInput(list: unknown[]): string[] {
  const out: string[] = [];
  for (const item of list) {
    const id = String(item || '').trim().toLowerCase();
    if (!id) continue;
    if (!ALLOWED_CARD_ANIM_IDS.has(id)) {
      throw new Error(`Invalid card animation selection: "${id}".`);
    }
    if (!out.includes(id)) {
      out.push(id);
    }
  }
  if (out.length > CARD_MAX_ANIMATION_LIMIT) {
    throw new Error(`Maximum of ${CARD_MAX_ANIMATION_LIMIT} card animations can be active at once.`);
  }
  return out;
}

function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export const DEFAULT_CONTRIBUTOR_WEEKLY_POINTS = 120;

export const DEFAULT_POINT_REWARDS: PointRewardsConfig = {
  noteCreate: 0,
  calendarStudyEvent: 5,
  questionPaperUpload: 75,
  studyMaterialUpload: 0,
  examTimer30Min: 10,
  contributorWeekly: DEFAULT_CONTRIBUTOR_WEEKLY_POINTS,
  forumSatisfactoryAnswer: 25,
};

export const DEFAULT_WORKSPACE_PERMISSIONS: WorkspacePermissionsConfig = {
  driveSync: false,
  docsExport: false,
  sheetsSync: false,
  meetRooms: false,
};

export function parseWorkspacePermissions(
  raw: string | WorkspacePermissionsConfig | null | undefined
): WorkspacePermissionsConfig {
  if (!raw) return { ...DEFAULT_WORKSPACE_PERMISSIONS };
  if (typeof raw === 'object') {
    return {
      driveSync: raw.driveSync === true,
      docsExport: raw.docsExport === true,
      sheetsSync: raw.sheetsSync === true,
      meetRooms: raw.meetRooms === true,
    };
  }
  try {
    const plain = decryptText(raw);
    const parsed = JSON.parse(plain) as Partial<WorkspacePermissionsConfig>;
    return {
      driveSync: parsed.driveSync === true,
      docsExport: parsed.docsExport === true,
      sheetsSync: parsed.sheetsSync === true,
      meetRooms: parsed.meetRooms === true,
    };
  } catch {
    return { ...DEFAULT_WORKSPACE_PERMISSIONS };
  }
}

export function sanitizeUserForClient<
  T extends {
    id: number;
    plan?: string | null;
    role?: string | null;
    displayName?: string | null;
    photoUrl?: string | null;
    passwordHash?: string | null;
    hasPassword?: boolean;
    spectraUrl?: string | null;
    driveFolderId?: string | null;
    scheduleSheetId?: string | null;
    workspacePermissions?: string | WorkspacePermissionsConfig | null;
    cardAnimations?: string | string[] | null;
    cardThirdAnimUnlocked?: boolean | null;
    bio?: string | null;
    studyGoal?: string | null;
    profileStatus?: string | null;
    uiDensity?: string | null;
    fontStyle?: string | null;
    cardRadius?: string | null;
    gatewayTransitions?: boolean | null;
    loadingScreenStyle?: string | null;
    transitionEffect?: string | null;
    loadingEffectColor?: string | null;
    loadingEffectSecondaryColor?: string | null;
    unlockedLoadingCustomization?: boolean | null;
    unlockedLoadingEffects?: string | string[] | null;
  }
>(
  user: T
): Omit<
  T,
  'passwordHash' | 'workspacePermissions' | 'cardAnimations' | 'unlockedLoadingEffects'
> & {
  hasPassword: boolean;
  workspacePermissions: WorkspacePermissionsConfig;
  cardAnimations: string[];
  cardThirdAnimUnlocked: boolean;
  bio: string;
  studyGoal: string;
  profileStatus: string;
  uiDensity: string;
  fontStyle: string;
  cardRadius: string;
  gatewayTransitions: boolean;
  loadingScreenStyle: string;
  transitionEffect: string;
  loadingEffectColor: string;
  loadingEffectSecondaryColor: string;
  unlockedLoadingCustomization: boolean;
  unlockedLoadingEffects: string[];
} {
  const dec = decryptUserRow(user);
  const {
    passwordHash,
    workspacePermissions,
    cardAnimations,
    unlockedLoadingEffects,
    ...rest
  } = dec;
  return {
    ...rest,
    hasPassword: Boolean(dec.hasPassword || (passwordHash && passwordHash.length > 0)),
    workspacePermissions: parseWorkspacePermissions(workspacePermissions),
    cardAnimations: parseCardAnimations(cardAnimations, dec.plan, dec.role),
    cardThirdAnimUnlocked: Boolean(dec.cardThirdAnimUnlocked),
    bio: dec.bio || '',
    studyGoal: dec.studyGoal || '',
    profileStatus: dec.profileStatus || 'studying',
    uiDensity: dec.uiDensity || 'comfortable',
    fontStyle: dec.fontStyle || 'sans',
    cardRadius: dec.cardRadius || 'rounded',
    gatewayTransitions: dec.gatewayTransitions !== false,
    loadingScreenStyle: dec.loadingScreenStyle || 'tech-circles',
    transitionEffect: dec.transitionEffect || 'gateway-zoom',
    loadingEffectColor: dec.loadingEffectColor || '',
    loadingEffectSecondaryColor: dec.loadingEffectSecondaryColor || '',
    unlockedLoadingCustomization: Boolean(dec.unlockedLoadingCustomization),
    unlockedLoadingEffects: parseUnlockedLoadingEffects(unlockedLoadingEffects),
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  try {
    if (!storedHash || !storedHash.includes(':')) return false;
    const [salt, keyHex] = storedHash.split(':');
    if (!salt || !keyHex) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

function cleanRewardInt(val: unknown, fallback: number): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100000, n));
}

export async function getPointRewardsConfig(): Promise<PointRewardsConfig> {
  try {
    const rows = await db.select().from(appSettings);
    const rewardsRow = rows.find((r) => r.key === 'point_rewards_config');
    const weeklyRow = rows.find((r) => r.key === 'contributor_weekly_points');
    const fallbackWeekly =
      weeklyRow && Number.isFinite(Number(weeklyRow.value))
        ? cleanRewardInt(weeklyRow.value, DEFAULT_CONTRIBUTOR_WEEKLY_POINTS)
        : DEFAULT_CONTRIBUTOR_WEEKLY_POINTS;
    if (!rewardsRow?.value) {
      return { ...DEFAULT_POINT_REWARDS, contributorWeekly: fallbackWeekly };
    }
    const parsed = JSON.parse(rewardsRow.value) as Partial<PointRewardsConfig>;
    return {
      noteCreate: cleanRewardInt(parsed.noteCreate, DEFAULT_POINT_REWARDS.noteCreate),
      calendarStudyEvent: cleanRewardInt(parsed.calendarStudyEvent, DEFAULT_POINT_REWARDS.calendarStudyEvent),
      questionPaperUpload: cleanRewardInt(parsed.questionPaperUpload, DEFAULT_POINT_REWARDS.questionPaperUpload),
      studyMaterialUpload: cleanRewardInt(parsed.studyMaterialUpload, DEFAULT_POINT_REWARDS.studyMaterialUpload),
      examTimer30Min: cleanRewardInt(parsed.examTimer30Min, DEFAULT_POINT_REWARDS.examTimer30Min),
      contributorWeekly: cleanRewardInt(parsed.contributorWeekly, fallbackWeekly),
      forumSatisfactoryAnswer: cleanRewardInt(
        parsed.forumSatisfactoryAnswer,
        DEFAULT_POINT_REWARDS.forumSatisfactoryAnswer
      ),
    };
  } catch (error) {
    if (!isDbUnavailableError(error)) {
      return { ...DEFAULT_POINT_REWARDS };
    }
    const settings = getLocalStore().settings;
    const saved = settings?.pointRewards;
    const fallbackWeekly =
      typeof settings?.contributorWeeklyPoints === 'number'
        ? cleanRewardInt(settings.contributorWeeklyPoints, DEFAULT_CONTRIBUTOR_WEEKLY_POINTS)
        : DEFAULT_CONTRIBUTOR_WEEKLY_POINTS;
    if (!saved) {
      return { ...DEFAULT_POINT_REWARDS, contributorWeekly: fallbackWeekly };
    }
    return {
      noteCreate: cleanRewardInt(saved.noteCreate, DEFAULT_POINT_REWARDS.noteCreate),
      calendarStudyEvent: cleanRewardInt(saved.calendarStudyEvent, DEFAULT_POINT_REWARDS.calendarStudyEvent),
      questionPaperUpload: cleanRewardInt(saved.questionPaperUpload, DEFAULT_POINT_REWARDS.questionPaperUpload),
      studyMaterialUpload: cleanRewardInt(saved.studyMaterialUpload, DEFAULT_POINT_REWARDS.studyMaterialUpload),
      examTimer30Min: cleanRewardInt(saved.examTimer30Min, DEFAULT_POINT_REWARDS.examTimer30Min),
      contributorWeekly: cleanRewardInt(saved.contributorWeekly, fallbackWeekly),
      forumSatisfactoryAnswer: cleanRewardInt(
        saved.forumSatisfactoryAnswer,
        DEFAULT_POINT_REWARDS.forumSatisfactoryAnswer
      ),
    };
  }
}

export async function setPointRewardsConfig(
  updates: Partial<PointRewardsConfig>
): Promise<PointRewardsConfig> {
  const current = await getPointRewardsConfig();
  const next: PointRewardsConfig = {
    noteCreate: updates.noteCreate !== undefined ? cleanRewardInt(updates.noteCreate, current.noteCreate) : current.noteCreate,
    calendarStudyEvent:
      updates.calendarStudyEvent !== undefined
        ? cleanRewardInt(updates.calendarStudyEvent, current.calendarStudyEvent)
        : current.calendarStudyEvent,
    questionPaperUpload:
      updates.questionPaperUpload !== undefined
        ? cleanRewardInt(updates.questionPaperUpload, current.questionPaperUpload)
        : current.questionPaperUpload,
    studyMaterialUpload:
      updates.studyMaterialUpload !== undefined
        ? cleanRewardInt(updates.studyMaterialUpload, current.studyMaterialUpload)
        : current.studyMaterialUpload,
    examTimer30Min:
      updates.examTimer30Min !== undefined
        ? cleanRewardInt(updates.examTimer30Min, current.examTimer30Min)
        : current.examTimer30Min,
    contributorWeekly:
      updates.contributorWeekly !== undefined
        ? cleanRewardInt(updates.contributorWeekly, current.contributorWeekly)
        : current.contributorWeekly,
    forumSatisfactoryAnswer:
      updates.forumSatisfactoryAnswer !== undefined
        ? cleanRewardInt(updates.forumSatisfactoryAnswer, current.forumSatisfactoryAnswer)
        : current.forumSatisfactoryAnswer,
  };
  try {
    const now = new Date();
    await db
      .insert(appSettings)
      .values({
        key: 'point_rewards_config',
        value: JSON.stringify(next),
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: appSettings.key,
        set: { value: JSON.stringify(next), updatedAt: now },
      });
    await db
      .insert(appSettings)
      .values({
        key: 'contributor_weekly_points',
        value: String(next.contributorWeekly),
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: appSettings.key,
        set: { value: String(next.contributorWeekly), updatedAt: now },
      });
    return next;
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    const store = getLocalStore();
    store.settings = {
      ...(store.settings || {}),
      contributorWeeklyPoints: next.contributorWeekly,
      pointRewards: next,
    };
    persistLocalStore();
    return next;
  }
}

export async function getContributorWeeklyPoints(): Promise<number> {
  const cfg = await getPointRewardsConfig();
  return cfg.contributorWeekly;
}

export async function setContributorWeeklyPoints(points: number): Promise<number> {
  const updated = await setPointRewardsConfig({ contributorWeekly: points });
  return updated.contributorWeekly;
}

export function getSundayWeekKey(date = new Date()): string {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay()); // Sunday = 0
  return d.toISOString().slice(0, 10);
}

export function generateLicenseKeyCode(length: 8 | 12 = 8): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function generate8CharKey(): string {
  return generateLicenseKeyCode(8);
}

export function generate12CharKey(): string {
  return generateLicenseKeyCode(12);
}

export function generate5CharUid(existing: Set<string> = new Set()): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 50; attempt++) {
    const bytes = crypto.randomBytes(5);
    let out = '';
    for (let i = 0; i < 5; i++) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    if (!existing.has(out)) return out;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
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

function sanitizeUsernameBase(email: string, displayName?: string): string {
  const raw = (email.split('@')[0] || displayName || 'student')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '');
  return raw.slice(0, 24) || 'student';
}

// --- LOCAL STORE HELPERS ---
function localAwardPoints(
  userId: number,
  amount: number,
  reason: string,
  category: string
): StoreUser | undefined {
  const store = getLocalStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) return undefined;
  const intAmount = Math.round(amount);
  if (user.infinitePoints) {
    user.points = INFINITE_POINTS_SENTINEL;
  } else {
    user.points = Math.max(0, Math.round((user.points || 0) + intAmount));
  }
  user.updatedAt = new Date();
  store.pointTransactions.unshift({
    id: nextSeq('pointTransactions'),
    userId,
    amount: intAmount,
    reason,
    category,
    createdAt: new Date(),
  });
  persistLocalStore();
  return user;
}

function localPushNotification(params: {
  userId: number | null;
  senderId?: number | null;
  senderLabel?: string;
  title: string;
  message: string;
  type?: string;
}) {
  const store = getLocalStore();
  store.notifications.unshift({
    id: nextSeq('notifications'),
    userId: params.userId,
    senderId: params.senderId ?? null,
    senderLabel: params.senderLabel || 'ASAN System',
    title: params.title,
    message: params.message,
    type: params.type || 'info',
    isRead: false,
    createdAt: new Date(),
  });
  persistLocalStore();
}

function localSendSystemMail(params: {
  recipient: StoreUser;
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
}) {
  const store = getLocalStore();
  const now = new Date();
  store.userMessages.unshift({
    id: nextSeq('userMessages'),
    senderId: params.senderId || params.recipient.id,
    recipientId: params.recipient.id,
    senderEmail: params.senderEmail || ADMIN_OWNER_EMAIL,
    senderUsername: params.senderUsername || 'asan_system',
    recipientEmail: params.recipient.email,
    recipientUsername: params.recipient.username,
    visibility: 'direct',
    isAdminMail: Boolean(params.isAdminMail ?? true),
    recipientSummary: params.recipient.username
      ? `@${params.recipient.username}`
      : params.recipient.email,
    subject: params.subject,
    body: params.body,
    attachmentTitle: '',
    attachmentNoteId: null,
    isRead: false,
    createdAt: now,
  });

  localPushNotification({
    userId: params.recipient.id,
    senderId: params.senderId ?? null,
    senderLabel: params.senderLabel || 'ASAN System',
    title: params.notifTitle || params.subject,
    message: params.notifMessage || params.body.slice(0, 140),
    type: params.notifType || 'info',
  });
}

function localIssueProKeyForUser(params: {
  targetUser: StoreUser;
  issuedByUserId: number | null;
  subject: string;
  introText: string;
  durationMonths?: number;
  isAdminMail?: boolean;
  keyType?: 'pro' | 'elite';
  sourceType?: 'points' | 'admin_gift' | 'super_grant';
  noRefund?: boolean;
  purchaseCost?: number;
  platformFee?: number;
  couponCode?: string;
}) {
  const store = getLocalStore();
  const months = params.durationMonths === 12 ? 12 : 1;
  const keyType = params.keyType === 'elite' ? 'elite' : 'pro';
  const len = keyType === 'elite' ? 12 : 8;
  let keyCode = generateLicenseKeyCode(len);
  while (
    keyCode === CONSTANT_ADMIN_LICENSE_KEY ||
    store.licenseKeys.some((k) => k.keyCode === keyCode)
  ) {
    keyCode = generateLicenseKeyCode(len);
  }
  const now = new Date();
  const activationExpiresAt = addYearsIso(now, 1);
  const sourceType = params.sourceType || (params.noRefund ? 'admin_gift' : 'points');
  const noRefund = Boolean(params.noRefund ?? sourceType === 'admin_gift');

  const keyRec = {
    id: nextSeq('licenseKeys'),
    keyCode,
    keyType,
    durationMonths: months,
    sourceType,
    noRefund,
    purchaseCost: Math.max(0, Math.round(params.purchaseCost || 0)),
    platformFee: Math.max(0, Math.round(params.platformFee || 0)),
    couponCode: params.couponCode || '',
    issuedToUserId: params.targetUser.id,
    issuedToEmail: params.targetUser.email,
    issuedByUserId: params.issuedByUserId,
    activationExpiresAt,
    activatedByUserId: null,
    activatedAt: '',
    subStartsAt: '',
    subEndsAt: '',
    cancelledAt: '',
    status: 'unused',
    createdAt: now,
  };
  store.licenseKeys.unshift(keyRec);

  const tierLabel = keyType === 'elite' ? 'Elite' : 'Pro';
  const termLabel =
    months === 12
      ? `Annual ${tierLabel} (11 months + 1 month free)`
      : `Monthly ${tierLabel} (1 month)`;

  localSendSystemMail({
    recipient: params.targetUser,
    senderId: params.issuedByUserId || params.targetUser.id,
    senderLabel: 'ASAN Licensing',
    isAdminMail: Boolean(params.isAdminMail ?? true),
    subject: params.subject,
    body: `${params.introText}\n\n${tierLabel} License Key (${len} chars): ${keyCode}\nPlan Term: ${termLabel}\nUse Before: ${activationExpiresAt.slice(0, 10)}${
      noRefund ? '\nPolicy: Gifted Plan (No Refund on cancellation)' : ''
    }\n\nGo to Subscriptions and Plans -> Activate License Key to activate this key.`,
    notifTitle: params.subject,
    notifMessage: `Your ${len}-char ${tierLabel} key ${keyCode} is in Tool Mail.`,
    notifType: 'license',
  });

  persistLocalStore();
  return keyRec;
}

function localMaintainLifecycle(user: StoreUser): StoreUser {
  const store = getLocalStore();
  const now = new Date();
  let changed = false;

  if (!user.shortUid || user.shortUid.length !== 5) {
    const takenUids = new Set(store.users.map((u) => u.shortUid).filter(Boolean));
    user.shortUid = generate5CharUid(takenUids);
    changed = true;
  }
  if (!user.viewPlanMode) {
    user.viewPlanMode = 'auto';
    changed = true;
  }
  if (user.eliteVisualEffects === undefined) {
    user.eliteVisualEffects = true;
    changed = true;
  }
  if (!user.eliteRingStyle) {
    user.eliteRingStyle = 'default';
    changed = true;
  }
  if (user.visualEffectColor === undefined) {
    user.visualEffectColor = '';
    changed = true;
  }
  if (user.visualEffectSecondaryColor === undefined) {
    user.visualEffectSecondaryColor = '';
    changed = true;
  }
  if (user.lastDailyLoginDate === undefined) {
    user.lastDailyLoginDate = '';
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

  // Check Elite expiration (falls back to active Pro if user kept Pro, else Basic)
  if (user.eliteExpiresAt) {
    const exp = new Date(user.eliteExpiresAt);
    if (!Number.isNaN(exp.getTime())) {
      const msLeft = exp.getTime() - now.getTime();
      const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
      if (msLeft < 0) {
        const hasValidPro = isValidFutureIso(user.proExpiresAt);
        user.eliteStartedAt = '';
        user.eliteExpiresAt = '';
        if (user.plan === 'elite') {
          user.plan = hasValidPro ? 'pro' : 'basic';
        }
        changed = true;
        localSendSystemMail({
          recipient: user,
          senderLabel: 'ASAN Subscriptions',
          subject: 'Your ASAN-Study_tool Elite Plan Has Expired',
          body: `Hello ${user.displayName},\n\nYour ASAN-Study_tool Elite membership ended on ${exp
            .toISOString()
            .slice(0, 10)}${hasValidPro ? ' and your kept Pro plan remains active.' : ' and your account switched back to Basic.'}\n\nRenew anytime in Subscriptions and Plans for ${ELITE_MONTHLY_TOTAL} points (Monthly) or ${ELITE_ANNUAL_TOTAL.toLocaleString()} points (Annual), or activate a 12-character Elite License Key.`,
          notifTitle: 'Elite Subscription Expired',
          notifMessage: hasValidPro
            ? 'Your Elite Plan expired; your kept Pro Plan remains active.'
            : 'Your Elite Plan expired and returned to Basic.',
          notifType: 'warning',
        });
      } else if (msLeft <= threeDaysMs && user.lastExpiryReminderFor !== user.eliteExpiresAt) {
        const daysLeft = Math.max(1, Math.ceil(msLeft / (24 * 60 * 60 * 1000)));
        user.lastExpiryReminderFor = user.eliteExpiresAt;
        changed = true;
        localSendSystemMail({
          recipient: user,
          senderLabel: 'ASAN Subscriptions',
          subject: `Renewal Reminder: Your Elite Plan Expires in ${daysLeft} Day(s)`,
          body: `Hello ${user.displayName},\n\nYour ASAN-Study_tool Elite Plan expires on ${exp
            .toISOString()
            .slice(0, 10)} (${daysLeft} day(s) remaining).\n\nRenew in Subscriptions and Plans for ${ELITE_MONTHLY_TOTAL} pts (Monthly) or ${ELITE_ANNUAL_TOTAL.toLocaleString()} pts (Annual).`,
          notifTitle: `Elite Expires in ${daysLeft} Day(s)`,
          notifMessage: `Your Elite plan expires on ${exp.toISOString().slice(0, 10)}.`,
          notifType: 'warning',
        });
      }
    }
  }

  // Check Pro expiration + 3-day reminder
  if (user.proExpiresAt) {
    const exp = new Date(user.proExpiresAt);
    if (!Number.isNaN(exp.getTime())) {
      const msLeft = exp.getTime() - now.getTime();
      const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
      if (msLeft < 0) {
        user.proStartedAt = '';
        user.proExpiresAt = '';
        user.activeProGifted = false;
        user.lastExpiryReminderFor = '';
        if (user.plan === 'pro') {
          user.plan = isValidFutureIso(user.eliteExpiresAt) ? 'elite' : 'basic';
        }
        changed = true;
        localSendSystemMail({
          recipient: user,
          senderLabel: 'ASAN Subscriptions',
          subject: 'Your ASAN-Study_tool Pro Plan Has Expired',
          body: `Hello ${user.displayName},\n\nYour ASAN-Study_tool Pro subscription ended on ${exp
            .toISOString()
            .slice(0, 10)}.\n\nRenew anytime in Subscriptions and Plans for ${PRO_MONTHLY_TOTAL} points (Monthly: 475 + 25 fee), ${PRO_ANNUAL_TOTAL.toLocaleString()} points (Annual: 11 months + 1 free + 25 fee), or activate an 8-character License Key.`,
          notifTitle: 'Pro Subscription Expired',
          notifMessage: `Your Pro Plan expired. Renew for ${PRO_MONTHLY_TOTAL} pts (Monthly) or ${PRO_ANNUAL_TOTAL.toLocaleString()} pts (Annual).`,
          notifType: 'warning',
        });
      } else if (
        user.plan === 'pro' &&
        msLeft <= threeDaysMs &&
        user.lastExpiryReminderFor !== user.proExpiresAt
      ) {
        const daysLeft = Math.max(1, Math.ceil(msLeft / (24 * 60 * 60 * 1000)));
        user.lastExpiryReminderFor = user.proExpiresAt;
        changed = true;
        localSendSystemMail({
          recipient: user,
          senderLabel: 'ASAN Subscriptions',
          subject: `Renewal Reminder: Your Pro Plan Expires in ${daysLeft} Day(s)`,
          body: `Hello ${user.displayName},\n\nYour ASAN-Study_tool Pro Plan expires on ${exp
            .toISOString()
            .slice(0, 10)} (${daysLeft} day(s) remaining).\n\nRenew in Subscriptions and Plans using ${PRO_MONTHLY_TOTAL} points (Monthly) or ${PRO_ANNUAL_TOTAL.toLocaleString()} points (Annual).`,
          notifTitle: `Pro Expires in ${daysLeft} Day(s)`,
          notifMessage: `Your Pro plan expires on ${exp.toISOString().slice(0, 10)}.`,
          notifType: 'warning',
        });
      }
    }
  }

  // Admin / Super first login gift: free 8-char Pro license key (non-refundable gift)
  if ((user.role === 'admin' || user.role === 'super') && !user.adminFirstGiftClaimed) {
    user.adminFirstGiftClaimed = true;
    changed = true;
    localIssueProKeyForUser({
      targetUser: user,
      issuedByUserId: user.id,
      subject: `Welcome ${user.role === 'super' ? 'Super Admin' : 'Admin'} — Free Pro License Key Gift`,
      introText:
        'As an authorized ASAN-Study_tool Admin, here is your complimentary 8-character Pro License Key along with your weekly 150-point stipend starting every Sunday.',
      durationMonths: 1,
      isAdminMail: true,
      keyType: 'pro',
      sourceType: 'admin_gift',
      noRefund: true,
    });
  }

  // Weekly Sunday Stipends
  const currentWeek = getSundayWeekKey(now);
  if (user.lastWeeklyGrantWeek !== currentWeek) {
    if (user.role === 'admin' || user.role === 'super') {
      user.lastWeeklyGrantWeek = currentWeek;
      changed = true;
      localAwardPoints(
        user.id,
        150,
        `Weekly Admin Stipend (Week of ${currentWeek})`,
        'weekly_admin'
      );
      localPushNotification({
        userId: user.id,
        title: '+150 Points Weekly Admin Stipend',
        message: `Sunday weekly admin reward (+150 pts) credited for week ${currentWeek}.`,
        type: 'points',
      });
    } else if (user.role === 'contributor' && user.contributorApproved) {
      const weeklyPts = store.settings?.contributorWeeklyPoints ?? DEFAULT_CONTRIBUTOR_WEEKLY_POINTS;
      if (weeklyPts > 0) {
        user.lastWeeklyGrantWeek = currentWeek;
        changed = true;
        localAwardPoints(
          user.id,
          weeklyPts,
          `Weekly Contributor Stipend (Week of ${currentWeek})`,
          'weekly_contributor'
        );
        localPushNotification({
          userId: user.id,
          title: `+${weeklyPts} Points Weekly Contributor Stipend`,
          message: `Your contributor work is admin-approved. +${weeklyPts} pts credited for week ${currentWeek}.`,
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
      localAwardPoints(user.id, 10, dailyReason, 'daily_login');
      localPushNotification({
        userId: user.id,
        senderLabel: 'ASAN Rewards',
        title: '+10 Points Daily Login Reward',
        message: `Daily login bonus (+10 pts) credited for ${todayStr}.`,
        type: 'points',
      });
    }
  }

  store.licenseKeys.forEach((k) => {
    if (k.status === 'unused' && new Date(k.activationExpiresAt).getTime() < now.getTime()) {
      k.status = 'expired';
      changed = true;
    }
  });

  if (changed) {
    user.updatedAt = now;
    persistLocalStore();
  }
  return user;
}

// --- PUBLIC EXPORTED FUNCTIONS ---
export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string,
  photoUrl?: string
) {
  const normalizedEmail = email.trim();
  const isOwner = normalizedEmail.toLowerCase() === ADMIN_OWNER_EMAIL;

  try {
    const existingByUid = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    let userRecord = existingByUid[0];
    if (!userRecord && normalizedEmail) {
      const allByEmail = await db.select().from(users);
      const byEmail = allByEmail.find(
        (u) => u.email.toLowerCase() === normalizedEmail.toLowerCase()
      );
      if (byEmail) {
        userRecord = byEmail;
      }
    }

    if (!userRecord) {
      const base = sanitizeUsernameBase(normalizedEmail, displayName);
      const allUsers = await db
        .select({ username: users.username, shortUid: users.shortUid })
        .from(users);
      const taken = new Set(allUsers.map((u) => u.username.toLowerCase()));
      const takenShortUids = new Set(allUsers.map((u) => u.shortUid).filter(Boolean));
      let candidate = base;
      let suffix = 1;
      while (taken.has(candidate)) {
        candidate = `${base}${suffix++}`;
      }
      const shortUid = generate5CharUid(takenShortUids);

      const cleanDisplayName = displayName || normalizedEmail.split('@')[0] || 'Student';
      const [inserted] = await db
        .insert(users)
        .values({
          uid,
          shortUid,
          email: normalizedEmail,
          displayName: encryptText(cleanDisplayName),
          username: candidate,
          photoUrl: encryptText(photoUrl || ''),
          spectraUrl: encryptText('https://www.khanacademy.org'),
          plan: 'basic',
          viewPlanMode: 'auto',
          role: isOwner ? 'super' : 'user',
          authMode: 'google',
          points: 500,
          adminAuthorized: isOwner,
        })
        .returning();
      userRecord = decryptUserRow(inserted);

      await db.insert(pointTransactions).values({
        userId: userRecord.id,
        amount: 500,
        reason: 'Welcome Bonus (Initial Login Balance)',
        category: 'initial',
      });

      const [starterNotebook] = await db
        .insert(notebooks)
        .values({
          userId: userRecord.id,
          title: encryptText('Academic Study Notebook'),
          subject: encryptText('Physics & Calculus'),
          color: '#2563EB',
        })
        .returning();

      if (starterNotebook) {
        const starterPages = [
          {
            id: 'page-1',
            pageNumber: 1,
            title: 'Page 1 — A4 Structured Notes',
            blocks: [
              {
                id: 'b-1',
                type: 'heading' as const,
                content: 'Welcome to ASAN-Study_tool A4 Notebooks',
                fontSize: 16,
              },
              {
                id: 'b-2',
                type: 'text' as const,
                content:
                  'Write, paste images, add formulas, and distribute your notes across clean A4 pages. Export directly as a multi-page PDF or back up unlimited notes & tasks to your ASAN-user-content Google Drive folder.',
                fontSize: 10,
              },
            ],
          },
        ];
        await db.insert(notePages).values({
          notebookId: starterNotebook.id,
          userId: userRecord.id,
          sectionName: encryptText('Quick Start'),
          title: encryptText('A4 Study Document Guide'),
          pagesData: encryptJsonBox(starterPages) as unknown as typeof starterPages,
        });
      }
    } else {
      userRecord = decryptUserRow(userRecord);
      let shortUid = userRecord.shortUid;
      if (!shortUid || shortUid.length !== 5) {
        const allU = await db.select({ shortUid: users.shortUid }).from(users);
        shortUid = generate5CharUid(new Set(allU.map((x) => x.shortUid).filter(Boolean)));
      }
      const shouldLinkGoogleUid = !uid.startsWith('pwd_') && userRecord.uid.startsWith('pwd_');
      const nextDisplayName = displayName || userRecord.displayName || 'Student';
      const nextPhotoUrl = photoUrl || userRecord.photoUrl || '';
      const [updated] = await db
        .update(users)
        .set({
          ...(shouldLinkGoogleUid ? { uid } : {}),
          shortUid,
          email: normalizedEmail || userRecord.email,
          displayName: encryptText(nextDisplayName),
          photoUrl: encryptText(nextPhotoUrl),
          ...(isOwner ? { role: 'super', adminAuthorized: true } : userRecord.role === 'super' ? { role: 'admin' } : {}),
          updatedAt: new Date(),
        })
        .where(eq(users.id, userRecord.id))
        .returning();
      userRecord = decryptUserRow(updated);
    }

    // Check lifecycle (Elite & Pro expiration, 3-day reminder, admin first gift, weekly stipend) in SQL
    const now = new Date();
    if (userRecord.eliteExpiresAt) {
      const exp = new Date(userRecord.eliteExpiresAt);
      if (!Number.isNaN(exp.getTime())) {
        const msLeft = exp.getTime() - now.getTime();
        const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
        if (msLeft < 0) {
          const hasValidPro = isValidFutureIso(userRecord.proExpiresAt);
          const nextPlan =
            userRecord.plan === 'elite' ? (hasValidPro ? 'pro' : 'basic') : userRecord.plan;
          const [downgraded] = await db
            .update(users)
            .set({
              plan: nextPlan,
              eliteStartedAt: '',
              eliteExpiresAt: '',
              lastExpiryReminderFor: '',
              updatedAt: now,
            })
            .where(eq(users.id, userRecord.id))
            .returning();
          userRecord = downgraded;
          await db.insert(userMessages).values({
            senderId: userRecord.id,
            recipientId: userRecord.id,
            senderEmail: ADMIN_OWNER_EMAIL,
            senderUsername: 'asan_system',
            recipientEmail: userRecord.email,
            recipientUsername: userRecord.username,
            visibility: 'direct',
            isAdminMail: true,
            recipientSummary: `@${userRecord.username}`,
            subject: 'Your ASAN-Study_tool Elite Plan Has Expired',
            body: `Hello ${userRecord.displayName},\n\nYour Elite Plan expired on ${exp.toISOString().slice(0, 10)}.${
              hasValidPro ? ' Your kept Pro Plan remains active.' : ''
            }\nRenew in Subscriptions and Plans with ${ELITE_MONTHLY_TOTAL} points (Monthly), ${ELITE_ANNUAL_TOTAL.toLocaleString()} points (Annual), or a 12-character Elite License Key.`,
          });
          await db.insert(notifications).values({
            userId: userRecord.id,
            senderLabel: 'ASAN Subscriptions',
            title: 'Elite Subscription Expired',
            message: hasValidPro
              ? 'Your Elite Plan expired; your kept Pro Plan remains active.'
              : 'Your Elite Plan expired and returned to Basic.',
            type: 'warning',
          });
        } else if (msLeft <= threeDaysMs && userRecord.lastExpiryReminderFor !== userRecord.eliteExpiresAt) {
          const daysLeft = Math.max(1, Math.ceil(msLeft / (24 * 60 * 60 * 1000)));
          const [reminded] = await db
            .update(users)
            .set({ lastExpiryReminderFor: userRecord.eliteExpiresAt, updatedAt: now })
            .where(eq(users.id, userRecord.id))
            .returning();
          userRecord = reminded;
          await db.insert(userMessages).values({
            senderId: userRecord.id,
            recipientId: userRecord.id,
            senderEmail: ADMIN_OWNER_EMAIL,
            senderUsername: 'asan_system',
            recipientEmail: userRecord.email,
            recipientUsername: userRecord.username,
            visibility: 'direct',
            isAdminMail: true,
            recipientSummary: `@${userRecord.username}`,
            subject: `Renewal Reminder: Your Elite Plan Expires in ${daysLeft} Day(s)`,
            body: `Hello ${userRecord.displayName},\n\nYour ASAN-Study_tool Elite Plan expires on ${exp.toISOString().slice(0, 10)}. Renew in Subscriptions and Plans for ${ELITE_MONTHLY_TOTAL} pts (Monthly) or ${ELITE_ANNUAL_TOTAL.toLocaleString()} pts (Annual).`,
          });
          await db.insert(notifications).values({
            userId: userRecord.id,
            senderLabel: 'ASAN Subscriptions',
            title: `Elite Expires in ${daysLeft} Day(s)`,
            message: `Your Elite plan expires on ${exp.toISOString().slice(0, 10)}.`,
            type: 'warning',
          });
        }
      }
    }

    if (userRecord.proExpiresAt) {
      const exp = new Date(userRecord.proExpiresAt);
      if (!Number.isNaN(exp.getTime())) {
        const msLeft = exp.getTime() - now.getTime();
        const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
        if (msLeft < 0) {
          const nextPlan =
            userRecord.plan === 'pro'
              ? isValidFutureIso(userRecord.eliteExpiresAt)
                ? 'elite'
                : 'basic'
              : userRecord.plan;
          const [downgraded] = await db
            .update(users)
            .set({
              plan: nextPlan,
              proStartedAt: '',
              proExpiresAt: '',
              activeProGifted: false,
              lastExpiryReminderFor: '',
              updatedAt: now,
            })
            .where(eq(users.id, userRecord.id))
            .returning();
          userRecord = downgraded;
          await db.insert(userMessages).values({
            senderId: userRecord.id,
            recipientId: userRecord.id,
            senderEmail: ADMIN_OWNER_EMAIL,
            senderUsername: 'asan_system',
            recipientEmail: userRecord.email,
            recipientUsername: userRecord.username,
            visibility: 'direct',
            isAdminMail: true,
            recipientSummary: `@${userRecord.username}`,
            subject: 'Your ASAN-Study_tool Pro Plan Has Expired',
            body: `Hello ${userRecord.displayName},\n\nYour Pro Plan expired on ${exp.toISOString().slice(0, 10)}.\nRenew in Subscriptions and Plans with ${PRO_MONTHLY_TOTAL} points (Monthly: 475 + 25 fee), ${PRO_ANNUAL_TOTAL.toLocaleString()} points (Annual: 11 mos + 1 free + 25 fee), or an 8-character License Key.`,
          });
          await db.insert(notifications).values({
            userId: userRecord.id,
            senderLabel: 'ASAN Subscriptions',
            title: 'Pro Subscription Expired',
            message: `Your Pro Plan expired. Renew in Subscriptions and Plans (${PRO_MONTHLY_TOTAL} pts/mo or ${PRO_ANNUAL_TOTAL.toLocaleString()} pts/yr).`,
            type: 'warning',
          });
        } else if (
          userRecord.plan === 'pro' &&
          msLeft <= threeDaysMs &&
          userRecord.lastExpiryReminderFor !== userRecord.proExpiresAt
        ) {
          const daysLeft = Math.max(1, Math.ceil(msLeft / (24 * 60 * 60 * 1000)));
          const [reminded] = await db
            .update(users)
            .set({ lastExpiryReminderFor: userRecord.proExpiresAt, updatedAt: now })
            .where(eq(users.id, userRecord.id))
            .returning();
          userRecord = reminded;
          await db.insert(userMessages).values({
            senderId: userRecord.id,
            recipientId: userRecord.id,
            senderEmail: ADMIN_OWNER_EMAIL,
            senderUsername: 'asan_system',
            recipientEmail: userRecord.email,
            recipientUsername: userRecord.username,
            visibility: 'direct',
            isAdminMail: true,
            recipientSummary: `@${userRecord.username}`,
            subject: `Renewal Reminder: Your Pro Plan Expires in ${daysLeft} Day(s)`,
            body: `Hello ${userRecord.displayName},\n\nYour ASAN-Study_tool Pro Plan expires on ${exp.toISOString().slice(0, 10)}. Renew in Subscriptions and Plans with ${PRO_MONTHLY_TOTAL} pts (Monthly) or ${PRO_ANNUAL_TOTAL.toLocaleString()} pts (Annual).`,
          });
          await db.insert(notifications).values({
            userId: userRecord.id,
            senderLabel: 'ASAN Subscriptions',
            title: `Pro Expires in ${daysLeft} Day(s)`,
            message: `Your Pro plan expires on ${exp.toISOString().slice(0, 10)}. Renew in Subscriptions and Plans.`,
            type: 'warning',
          });
        }
      }
    }

    if ((userRecord.role === 'admin' || userRecord.role === 'super') && !userRecord.adminFirstGiftClaimed) {
      const giftKey = generate8CharKey();
      const activationExpiresAt = addYearsIso(now, 1);
      await db.insert(licenseKeys).values({
        keyCode: giftKey,
        keyType: 'pro',
        durationMonths: 1,
        sourceType: 'admin_gift',
        noRefund: true,
        purchaseCost: 0,
        platformFee: 0,
        couponCode: '',
        issuedToUserId: userRecord.id,
        issuedToEmail: userRecord.email,
        issuedByUserId: userRecord.id,
        activationExpiresAt,
        status: 'unused',
      });
      await db.insert(userMessages).values({
        senderId: userRecord.id,
        recipientId: userRecord.id,
        senderEmail: ADMIN_OWNER_EMAIL,
        senderUsername: 'asan_admin',
        recipientEmail: userRecord.email,
        recipientUsername: userRecord.username,
        visibility: 'direct',
        isAdminMail: true,
        recipientSummary: userRecord.username || userRecord.email,
        subject: `Welcome ${userRecord.role === 'super' ? 'Super Admin' : 'Admin'} — Free Pro License Key Gift`,
        body: `Your free 8-character Pro License Key: ${giftKey}\nUse Before: ${activationExpiresAt.slice(0, 10)} (1 month of Pro, No Refund policy on gifted plan).`,
      });
      const [u2] = await db
        .update(users)
        .set({ adminFirstGiftClaimed: true, updatedAt: now })
        .where(eq(users.id, userRecord.id))
        .returning();
      userRecord = u2;
    }

    const weekKey = getSundayWeekKey(now);
    if (userRecord.lastWeeklyGrantWeek !== weekKey) {
      const weeklyContributorPts = await getContributorWeeklyPoints();
      const stipend =
        userRecord.role === 'admin' || userRecord.role === 'super'
          ? 150
          : userRecord.role === 'contributor' && userRecord.contributorApproved
            ? weeklyContributorPts
            : 0;
      if (stipend > 0) {
        const nextPts = userRecord.infinitePoints
          ? INFINITE_POINTS_SENTINEL
          : Math.max(0, userRecord.points + stipend);
        const [u3] = await db
          .update(users)
          .set({
            points: nextPts,
            lastWeeklyGrantWeek: weekKey,
            updatedAt: now,
          })
          .where(eq(users.id, userRecord.id))
          .returning();
        userRecord = u3;
        await db.insert(pointTransactions).values({
          userId: userRecord.id,
          amount: stipend,
          reason:
            userRecord.role === 'admin' || userRecord.role === 'super'
              ? `Weekly Admin Stipend (Week of ${weekKey})`
              : `Weekly Contributor Stipend (Week of ${weekKey})`,
          category:
            userRecord.role === 'admin' || userRecord.role === 'super'
              ? 'weekly_admin'
              : 'weekly_contributor',
        });
      }
    }

    // Daily Login Reward (+10 points once per UTC calendar day for logged-in accounts)
    const todayStr = now.toISOString().slice(0, 10);
    const dailyReason = `Daily Login Reward (${todayStr})`;
    if (userRecord.lastDailyLoginDate !== todayStr) {
      const [dailyStamped] = await db
        .update(users)
        .set({
          lastDailyLoginDate: todayStr,
          updatedAt: now,
        })
        .where(
          and(
            eq(users.id, userRecord.id),
            or(isNull(users.lastDailyLoginDate), ne(users.lastDailyLoginDate, todayStr))
          )
        )
        .returning();
      if (dailyStamped) {
        userRecord = dailyStamped;
        if (!userRecord.infinitePoints) {
          const existingDailyTx = await db
            .select({ id: pointTransactions.id })
            .from(pointTransactions)
            .where(
              and(
                eq(pointTransactions.userId, userRecord.id),
                eq(pointTransactions.category, 'daily_login'),
                eq(pointTransactions.reason, dailyReason)
              )
            )
            .limit(1);
          if (existingDailyTx.length === 0) {
            const [credited] = await db
              .update(users)
              .set({
                points: sql`GREATEST(0, COALESCE(${users.points}, 0) + 10)`,
                updatedAt: now,
              })
              .where(eq(users.id, userRecord.id))
              .returning();
            if (credited) userRecord = credited;
            await db.insert(pointTransactions).values({
              userId: userRecord.id,
              amount: 10,
              reason: dailyReason,
              category: 'daily_login',
            });
            await db.insert(notifications).values({
              userId: userRecord.id,
              senderLabel: 'ASAN Rewards',
              title: '+10 Points Daily Login Reward',
              message: `Daily login bonus (+10 pts) credited for ${todayStr}.`,
              type: 'points',
            });
          }
        }
      }
    }

    return decryptUserRow(userRecord);
  } catch (error) {
    if (!isDbUnavailableError(error)) {
      console.error('getOrCreateUser failed:', error);
      throw new Error('Failed to synchronize user profile.', { cause: error });
    }
    if (isPostgresConfigured()) {
      const dbErr = new Error(
        'Database is waking up or temporarily unreachable. Please wait until connected.'
      ) as Error & { code?: string };
      dbErr.code = 'DB_CONNECTING';
      throw dbErr;
    }

    // Fallback to localStore (only when Postgres is not configured)
    const store = getLocalStore();
    let user =
      store.users.find((u) => u.uid === uid) ||
      (normalizedEmail
        ? store.users.find((u) => u.email.toLowerCase() === normalizedEmail.toLowerCase())
        : undefined);
    const now = new Date();
    if (!user) {
      const base = sanitizeUsernameBase(normalizedEmail, displayName);
      const taken = new Set(store.users.map((u) => u.username.toLowerCase()));
      const takenUids = new Set(store.users.map((u) => u.shortUid).filter(Boolean));
      let candidate = base;
      let suffix = 1;
      while (taken.has(candidate)) {
        candidate = `${base}${suffix++}`;
      }
      const shortUid = generate5CharUid(takenUids);
      const userId = nextSeq('users');
      user = {
        id: userId,
        uid,
        shortUid,
        email: normalizedEmail,
        displayName: displayName || normalizedEmail.split('@')[0] || 'Student',
        username: candidate,
        photoUrl: photoUrl || '',
        plan: 'basic',
        viewPlanMode: 'auto',
        role: isOwner ? 'super' : 'user',
        passwordHash: '',
        authMode: 'google',
        points: 500,
        infinitePoints: false,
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
        adminAuthorized: isOwner,
        adminFirstGiftClaimed: false,
        lastWeeklyGrantWeek: '',
        spectraUrl: 'https://www.khanacademy.org',
        driveFolderId: '',
        scheduleSheetId: '',
        workspacePermissions: '',
        createdAt: now,
        updatedAt: now,
      };
      store.users.push(user);
      store.pointTransactions.unshift({
        id: nextSeq('pointTransactions'),
        userId,
        amount: 500,
        reason: 'Welcome Bonus (Initial Login Balance)',
        category: 'initial',
        createdAt: now,
      });

      const nbId = nextSeq('notebooks');
      store.notebooks.push({
        id: nbId,
        userId,
        title: 'Academic Study Notebook',
        subject: 'Physics & Calculus',
        color: '#2563EB',
        createdAt: now,
        updatedAt: now,
      });
      store.notePages.push({
        id: nextSeq('notePages'),
        notebookId: nbId,
        userId,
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
                  'Write, paste images, add formulas, and distribute your notes across clean A4 pages. Export directly as a multi-page PDF or back up unlimited notes & tasks to your ASAN-user-content Google Drive folder.',
                fontSize: 10,
              },
            ],
          },
        ],
        createdAt: now,
        updatedAt: now,
      });
      persistLocalStore();
    } else {
      user.email = normalizedEmail || user.email;
      user.displayName = displayName || user.displayName || 'Student';
      user.photoUrl = photoUrl || user.photoUrl || '';
      if (isOwner) {
        user.role = 'super';
        user.adminAuthorized = true;
      } else if (user.role === 'super') {
        user.role = 'admin';
      }
      user.updatedAt = now;
      persistLocalStore();
    }

    return localMaintainLifecycle(user);
  }
}

export async function updateUserProfile(
  userId: number,
  updates: {
    displayName?: string;
    username?: string;
    spectraUrl?: string;
    driveFolderId?: string;
    scheduleSheetId?: string;
    viewPlanMode?: 'auto' | 'basic';
    eliteVisualEffects?: boolean;
    eliteRingStyle?: string;
    visualEffectColor?: string;
    visualEffectSecondaryColor?: string;
    cardAnimations?: string[];
    unlockThirdCardAnimation?: boolean;
    unlockNextCardSlot?: boolean;
    bio?: string;
    studyGoal?: string;
    profileStatus?: string;
    uiDensity?: string;
    fontStyle?: string;
    cardRadius?: string;
    gatewayTransitions?: boolean;
    loadingScreenStyle?: string;
    transitionEffect?: string;
    loadingEffectColor?: string;
    loadingEffectSecondaryColor?: string;
    unlockLoadingCustomization?: boolean;
    unlockEffectKey?: string;
    bonusEffectKey?: string;
    couponCode?: string;
    workspacePermissions?: Partial<WorkspacePermissionsConfig>;
  }
) {
  let cleanUsername: string | undefined;
  if (updates.username !== undefined) {
    cleanUsername = updates.username.trim().toLowerCase().replace(/^@+/, '');
    if (!/^[a-z0-9_.-]{3,32}$/.test(cleanUsername)) {
      throw new Error('Username must be 3–32 characters (letters, numbers, _, ., -).');
    }
    if (
      cleanUsername === 'public' ||
      cleanUsername === 'self' ||
      cleanUsername === 'everyone' ||
      cleanUsername === 'system'
    ) {
      throw new Error(`Username "@${cleanUsername}" is reserved and cannot be used.`);
    }
  }

  const cleanRingStyle =
    updates.eliteRingStyle !== undefined
      ? normalizeEliteRingStyle(updates.eliteRingStyle)
      : undefined;
  const cleanFxColor =
    updates.visualEffectColor !== undefined
      ? normalizeHexColor(updates.visualEffectColor)
      : undefined;
  const cleanFxSecondaryColor =
    updates.visualEffectSecondaryColor !== undefined
      ? normalizeHexColor(updates.visualEffectSecondaryColor)
      : undefined;
  const cleanLoadingColor =
    updates.loadingEffectColor !== undefined
      ? normalizeHexColor(updates.loadingEffectColor)
      : undefined;
  const cleanLoadingSecondaryColor =
    updates.loadingEffectSecondaryColor !== undefined
      ? normalizeHexColor(updates.loadingEffectSecondaryColor)
      : undefined;
  const cleanCardAnims = Array.isArray(updates.cardAnimations)
    ? normalizeCardAnimationInput(updates.cardAnimations)
    : undefined;
  const cleanBio = updates.bio !== undefined ? updates.bio.trim().slice(0, 240) : undefined;
  const cleanStudyGoal =
    updates.studyGoal !== undefined ? updates.studyGoal.trim().slice(0, 140) : undefined;
  const cleanProfileStatus =
    updates.profileStatus !== undefined
      ? (() => {
          const s = updates.profileStatus.trim().toLowerCase();
          if (!ALLOWED_PROFILE_STATUSES.has(s)) {
            throw new Error('Invalid profile status selection.');
          }
          return s;
        })()
      : undefined;
  const cleanUiDensity =
    updates.uiDensity !== undefined
      ? (() => {
          const s = updates.uiDensity.trim().toLowerCase();
          if (!ALLOWED_UI_DENSITIES.has(s)) {
            throw new Error('Invalid UI density selection.');
          }
          return s;
        })()
      : undefined;
  const cleanFontStyle =
    updates.fontStyle !== undefined
      ? (() => {
          const s = updates.fontStyle.trim().toLowerCase();
          if (!ALLOWED_FONT_STYLES.has(s)) {
            throw new Error('Invalid font style selection.');
          }
          return s;
        })()
      : undefined;
  const cleanCardRadius =
    updates.cardRadius !== undefined
      ? (() => {
          const s = updates.cardRadius.trim().toLowerCase();
          if (!ALLOWED_CARD_RADII.has(s)) {
            throw new Error('Invalid card radius selection.');
          }
          return s;
        })()
      : undefined;
  const cleanLoadingStyle =
    updates.loadingScreenStyle !== undefined
      ? normalizeLoadingScreenStyle(updates.loadingScreenStyle)
      : undefined;
  const cleanTransitionEffect =
    updates.transitionEffect !== undefined
      ? normalizeTransitionEffect(updates.transitionEffect)
      : undefined;
  const explicitUnlockKey =
    updates.unlockEffectKey !== undefined && updates.unlockEffectKey.trim()
      ? normalizeUnlockEffectKey(updates.unlockEffectKey)
      : undefined;

  const collectNeededUnlockKeys = (
    legacyUnlockedAll: boolean | null | undefined,
    existingList: string[]
  ): string[] => {
    const needed: string[] = [];
    if (
      cleanLoadingStyle !== undefined &&
      !isLoadingStyleUnlocked(cleanLoadingStyle, legacyUnlockedAll, existingList)
    ) {
      const k = loadingStyleEffectKey(cleanLoadingStyle);
      if (!needed.includes(k)) needed.push(k);
    }
    if (
      cleanTransitionEffect !== undefined &&
      !isTransitionEffectUnlocked(cleanTransitionEffect, legacyUnlockedAll, existingList)
    ) {
      const k = transitionEffectKey(cleanTransitionEffect);
      if (!needed.includes(k)) needed.push(k);
    }
    if (
      explicitUnlockKey &&
      !legacyUnlockedAll &&
      !existingList.includes(explicitUnlockKey) &&
      !needed.includes(explicitUnlockKey)
    ) {
      needed.push(explicitUnlockKey);
    }
    return needed;
  };

  try {
    if (cleanUsername) {
      const existing = await db
        .select({ id: users.id })
        .from(users)
        .where(sql`LOWER(${users.username}) = ${cleanUsername}`);
      if (existing.some((r) => r.id !== userId)) {
        throw new Error(`Username "@${cleanUsername}" is already taken.`);
      }
    }
    const [currentUserRow] = await db
      .select({
        uid: users.uid,
        username: users.username,
        displayName: users.displayName,
        role: users.role,
        plan: users.plan,
        points: users.points,
        infinitePoints: users.infinitePoints,
        proExpiresAt: users.proExpiresAt,
        eliteExpiresAt: users.eliteExpiresAt,
        cardThirdAnimUnlocked: users.cardThirdAnimUnlocked,
        unlockedLoadingCustomization: users.unlockedLoadingCustomization,
        unlockedLoadingEffects: users.unlockedLoadingEffects,
        workspacePermissions: users.workspacePermissions,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    const isElevatedRole =
      currentUserRow?.role === 'admin' || currentUserRow?.role === 'super';

    if (
      updates.viewPlanMode === 'basic' &&
      currentUserRow &&
      isActivePaidPlanTenure(currentUserRow)
    ) {
      throw new Error(
        'Active Pro and Elite plans cannot be paused back to Basic until their term expires or you cancel in Subscriptions and Plans.'
      );
    }

    if (
      cleanRingStyle !== undefined &&
      currentUserRow &&
      currentUserRow.uid !== 'dev_test_1' &&
      !isElevatedRole &&
      !isActiveEliteTenure(currentUserRow)
    ) {
      throw new Error('Profile ring customization requires Elite plan, Admin, or Super role.');
    }

    const existingEffects = parseUnlockedLoadingEffects(currentUserRow?.unlockedLoadingEffects);
    const neededUnlockKeys = currentUserRow
      ? collectNeededUnlockKeys(currentUserRow.unlockedLoadingCustomization, existingEffects)
      : [];
    const bonusUnlockKey =
      updates.bonusEffectKey && updates.bonusEffectKey.trim()
        ? normalizeUnlockEffectKey(updates.bonusEffectKey)
        : undefined;

    let chargePointsForLoading = 0;
    let appliedLoadingCouponId: number | undefined;
    let nextUnlockedEffectsJson: string | undefined;
    if (neededUnlockKeys.length > 0 && currentUserRow) {
      const effectNames = neededUnlockKeys.map(formatUnlockEffectLabel).join(', ');
      const baseCost = neededUnlockKeys.length * LOADING_CUSTOMIZATION_COST;
      if (!updates.unlockLoadingCustomization) {
        throw new Error(
          `Unlocking "${effectNames}" costs ${baseCost} points (${LOADING_CUSTOMIZATION_COST} pts per effect). Preview it before buying.`
        );
      }
      const loadingCoupon = updates.couponCode
        ? await resolveValidCouponForScope(updates.couponCode, 'loading_effects', {
            subtotal: baseCost,
            units: neededUnlockKeys.length,
          })
        : null;
      const loadingQuote = calculateCustomizationQuote({
        targetScope: 'loading_effects',
        baseCost,
        coupon: loadingCoupon,
      });
      const requiredCost = loadingQuote.finalCost;
      if (!currentUserRow.infinitePoints && currentUserRow.points < requiredCost) {
        throw new Error(
          `Insufficient points (${currentUserRow.points} pts available). Unlocking "${effectNames}" costs ${requiredCost} points.`
        );
      }
      const unlockedBatch = [...existingEffects, ...neededUnlockKeys];
      if (
        loadingQuote.bogoEligible &&
        bonusUnlockKey &&
        !unlockedBatch.includes(bonusUnlockKey)
      ) {
        unlockedBatch.push(bonusUnlockKey);
      }
      chargePointsForLoading = currentUserRow.infinitePoints ? 0 : requiredCost;
      appliedLoadingCouponId = loadingCoupon?.id;
      nextUnlockedEffectsJson = JSON.stringify(unlockedBatch);
    }

    const hasAnyLoadingUnlock =
      Boolean(currentUserRow?.unlockedLoadingCustomization) ||
      existingEffects.length > 0 ||
      neededUnlockKeys.length > 0;

    if (
      (cleanLoadingColor !== undefined || cleanLoadingSecondaryColor !== undefined) &&
      currentUserRow &&
      currentUserRow.uid !== 'dev_test_1' &&
      !isElevatedRole &&
      !isActivePaidPlanTenure(currentUserRow) &&
      !hasAnyLoadingUnlock
    ) {
      throw new Error(
        'Separate loading screen color set requires Pro, Elite, Admin, Super role, or unlocking a Loading Studio effect.'
      );
    }

    let chargePointsForBasicTheme = 0;
    const isBasicThemeClick =
      (cleanFxColor !== undefined || cleanFxSecondaryColor !== undefined) &&
      Boolean(currentUserRow) &&
      currentUserRow!.uid !== 'dev_test_1' &&
      !isElevatedRole &&
      !isActivePaidPlanTenure(currentUserRow!);

    if (isBasicThemeClick && currentUserRow) {
      const availableBeforeTheme = Math.max(0, currentUserRow.points - chargePointsForLoading);
      if (!currentUserRow.infinitePoints && availableBeforeTheme < BASIC_THEME_COLOR_COST) {
        throw new Error(
          `Insufficient points (${availableBeforeTheme} pts available). Applying a Visual Effect Color theme as Basic costs ${BASIC_THEME_COLOR_COST} points per Set Theme click.`
        );
      }
      chargePointsForBasicTheme = currentUserRow.infinitePoints ? 0 : BASIC_THEME_COLOR_COST;
    }

    let chargePointsForThirdSlot = 0;
    let appliedThirdCouponId: number | undefined;
    let nextThirdUnlocked = Boolean(currentUserRow?.cardThirdAnimUnlocked);
    const availablePointsAfterLoading = Math.max(
      0,
      (currentUserRow?.points ?? 0) - chargePointsForLoading - chargePointsForBasicTheme
    );
    const currentUnlockedEffectsList = nextUnlockedEffectsJson
      ? (JSON.parse(nextUnlockedEffectsJson) as string[])
      : [...existingEffects];
    const currentCardSlots = getUnlockedCardSlotLimit(
      currentUserRow?.cardThirdAnimUnlocked,
      currentUnlockedEffectsList
    );
    const ongoingAnimsCount = cleanCardAnims
      ? getOngoingCardAnimations(cleanCardAnims).length
      : 0;
    const requestedSlotPurchase = Boolean(
      updates.unlockThirdCardAnimation || updates.unlockNextCardSlot
    );
    const extraSlotsNeeded = Math.max(
      ongoingAnimsCount > currentCardSlots ? ongoingAnimsCount - currentCardSlots : 0,
      requestedSlotPurchase && currentCardSlots < CARD_MAX_ONGOING_SLOTS ? 1 : 0
    );

    if (extraSlotsNeeded > 0 && currentUserRow) {
      if (currentCardSlots + extraSlotsNeeded > CARD_MAX_ONGOING_SLOTS) {
        throw new Error(
          `Maximum of ${CARD_MAX_ONGOING_SLOTS} simultaneous ongoing card animations can be active at once.`
        );
      }
      if (!requestedSlotPurchase) {
        throw new Error(
          `You currently have ${currentCardSlots} card animation slots unlocked. Pay ${CARD_EXTRA_SLOT_COST} points to unlock slot #${currentCardSlots + 1}.`
        );
      }
      const nextSlotLevel = Math.min(CARD_MAX_ONGOING_SLOTS, currentCardSlots + extraSlotsNeeded);
      const baseSlotCost = extraSlotsNeeded * CARD_EXTRA_SLOT_COST;
      const cardCoupon = updates.couponCode
        ? await resolveValidCouponForScope(updates.couponCode, 'card_animations', {
            subtotal: baseSlotCost,
            units: extraSlotsNeeded,
          })
        : null;
      const cardQuote = calculateCustomizationQuote({
        targetScope: 'card_animations',
        baseCost: baseSlotCost,
        coupon: cardCoupon,
      });
      if (!currentUserRow.infinitePoints && availablePointsAfterLoading < cardQuote.finalCost) {
        throw new Error(
          `Insufficient points (${availablePointsAfterLoading} pts available). Unlocking card animation slot #${nextSlotLevel} costs ${cardQuote.finalCost} points.`
        );
      }
      chargePointsForThirdSlot = currentUserRow.infinitePoints ? 0 : cardQuote.finalCost;
      appliedThirdCouponId = cardCoupon?.id;
      nextThirdUnlocked = nextThirdUnlocked || nextSlotLevel >= 3;
      const nextList = [...currentUnlockedEffectsList];
      const slotKey = cardSlotEffectKey(nextSlotLevel);
      if (!nextList.includes(slotKey)) nextList.push(slotKey);
      if (cardQuote.bogoEligible && bonusUnlockKey && !nextList.includes(bonusUnlockKey)) {
        nextList.push(bonusUnlockKey);
      }
      nextUnlockedEffectsJson = JSON.stringify(nextList);
    }

    const totalPointsCharge =
      chargePointsForThirdSlot + chargePointsForLoading + chargePointsForBasicTheme;

    let nextWorkspacePermJson: string | undefined;
    if (updates.workspacePermissions !== undefined) {
      const merged = {
        ...parseWorkspacePermissions(currentUserRow?.workspacePermissions),
        ...updates.workspacePermissions,
      };
      nextWorkspacePermJson = JSON.stringify({
        driveSync: merged.driveSync === true,
        docsExport: merged.docsExport === true,
        sheetsSync: merged.sheetsSync === true,
        meetRooms: merged.meetRooms === true,
      });
    }
    const [updated] = await db
      .update(users)
      .set({
        ...(updates.displayName !== undefined ? { displayName: encryptText(updates.displayName) } : {}),
        ...(cleanUsername !== undefined ? { username: cleanUsername } : {}),
        ...(updates.spectraUrl !== undefined ? { spectraUrl: encryptText(updates.spectraUrl) } : {}),
        ...(updates.driveFolderId !== undefined ? { driveFolderId: encryptText(updates.driveFolderId) } : {}),
        ...(updates.scheduleSheetId !== undefined ? { scheduleSheetId: encryptText(updates.scheduleSheetId) } : {}),
        ...(updates.viewPlanMode !== undefined ? { viewPlanMode: updates.viewPlanMode } : {}),
        ...(typeof updates.eliteVisualEffects === 'boolean'
          ? { eliteVisualEffects: updates.eliteVisualEffects }
          : {}),
        ...(cleanRingStyle !== undefined ? { eliteRingStyle: cleanRingStyle } : {}),
        ...(cleanFxColor !== undefined ? { visualEffectColor: cleanFxColor } : {}),
        ...(cleanFxSecondaryColor !== undefined
          ? { visualEffectSecondaryColor: cleanFxSecondaryColor }
          : {}),
        ...(cleanLoadingColor !== undefined ? { loadingEffectColor: cleanLoadingColor } : {}),
        ...(cleanLoadingSecondaryColor !== undefined
          ? { loadingEffectSecondaryColor: cleanLoadingSecondaryColor }
          : {}),
        ...(cleanCardAnims !== undefined ? { cardAnimations: JSON.stringify(cleanCardAnims) } : {}),
        ...(cleanBio !== undefined ? { bio: encryptText(cleanBio) } : {}),
        ...(cleanStudyGoal !== undefined ? { studyGoal: encryptText(cleanStudyGoal) } : {}),
        ...(cleanProfileStatus !== undefined ? { profileStatus: cleanProfileStatus } : {}),
        ...(cleanUiDensity !== undefined ? { uiDensity: cleanUiDensity } : {}),
        ...(cleanFontStyle !== undefined ? { fontStyle: cleanFontStyle } : {}),
        ...(cleanCardRadius !== undefined ? { cardRadius: cleanCardRadius } : {}),
        ...(typeof updates.gatewayTransitions === 'boolean'
          ? { gatewayTransitions: updates.gatewayTransitions }
          : {}),
        ...(cleanLoadingStyle !== undefined ? { loadingScreenStyle: cleanLoadingStyle } : {}),
        ...(cleanTransitionEffect !== undefined ? { transitionEffect: cleanTransitionEffect } : {}),
        ...(nextUnlockedEffectsJson !== undefined
          ? { unlockedLoadingEffects: nextUnlockedEffectsJson }
          : {}),
        ...(nextThirdUnlocked && !currentUserRow?.cardThirdAnimUnlocked
          ? { cardThirdAnimUnlocked: true }
          : {}),
        ...(totalPointsCharge > 0
          ? { points: Math.max(0, (currentUserRow?.points ?? 0) - totalPointsCharge) }
          : {}),
        ...(nextWorkspacePermJson !== undefined
          ? { workspacePermissions: encryptText(nextWorkspacePermJson) }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();

    if (chargePointsForBasicTheme > 0) {
      await db.insert(pointTransactions).values({
        userId,
        amount: -chargePointsForBasicTheme,
        reason: `Set Visual Effect Color Theme (Basic Plan -${chargePointsForBasicTheme} pts)`,
        category: 'customization',
      });
    }
    if (chargePointsForThirdSlot > 0) {
      await db.insert(pointTransactions).values({
        userId,
        amount: -chargePointsForThirdSlot,
        reason: `Unlocked 3rd Card Animation Slot (-${chargePointsForThirdSlot} pts${
          appliedThirdCouponId && updates.couponCode ? `, coupon ${updates.couponCode.toUpperCase()}` : ''
        })`,
        category: 'customization',
      });
    }
    if (chargePointsForLoading > 0) {
      const effectNames = neededUnlockKeys.map(formatUnlockEffectLabel).join(', ');
      await db.insert(pointTransactions).values({
        userId,
        amount: -chargePointsForLoading,
        reason: `Unlocked Loading Effect: ${effectNames} (-${chargePointsForLoading} pts${
          appliedLoadingCouponId && updates.couponCode ? `, coupon ${updates.couponCode.toUpperCase()}` : ''
        })`,
        category: 'customization',
      });
    }
    if (appliedLoadingCouponId) await incrementCouponUsage(appliedLoadingCouponId);
    if (appliedThirdCouponId && appliedThirdCouponId !== appliedLoadingCouponId) {
      await incrementCouponUsage(appliedThirdCouponId);
    }

    const oldUsernameLower = (currentUserRow?.username || '').trim().toLowerCase();
    const usernameChanged = Boolean(cleanUsername && cleanUsername !== oldUsernameLower);
    const displayNameChanged = updates.displayName !== undefined;

    if (usernameChanged && cleanUsername) {
      await db
        .update(userMessages)
        .set({ senderUsername: cleanUsername })
        .where(eq(userMessages.senderId, userId));
      await db
        .update(userMessages)
        .set({ recipientUsername: cleanUsername })
        .where(eq(userMessages.recipientId, userId));

      if (oldUsernameLower) {
        const mentionPattern = new RegExp(
          `@${oldUsernameLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9_.-])`,
          'gi'
        );
        const affectedMsgs = await db
          .select({ id: userMessages.id, recipientSummary: userMessages.recipientSummary })
          .from(userMessages)
          .where(sql`LOWER(${userMessages.recipientSummary}) LIKE ${`%@${oldUsernameLower}%`}`);
        for (const msgRow of affectedMsgs) {
          if (msgRow.recipientSummary) {
            const nextSummary = msgRow.recipientSummary.replace(mentionPattern, `@${cleanUsername}`);
            if (nextSummary !== msgRow.recipientSummary) {
              await db
                .update(userMessages)
                .set({ recipientSummary: nextSummary })
                .where(eq(userMessages.id, msgRow.id));
            }
          }
        }
      }

      await db
        .update(formulaEquations)
        .set({
          authorUsername: cleanUsername,
          ...(displayNameChanged && updates.displayName ? { authorName: updates.displayName } : {}),
        })
        .where(eq(formulaEquations.authorId, userId));
      await db
        .update(contributorFolders)
        .set({ username: cleanUsername })
        .where(eq(contributorFolders.userId, userId));
      await db
        .update(contributorFiles)
        .set({ username: cleanUsername })
        .where(eq(contributorFiles.userId, userId));
      await db
        .update(userVaultFiles)
        .set({ username: cleanUsername })
        .where(eq(userVaultFiles.userId, userId));
      await db
        .update(proRefundRequests)
        .set({
          username: cleanUsername,
          ...(displayNameChanged && updates.displayName ? { displayName: updates.displayName } : {}),
        })
        .where(eq(proRefundRequests.userId, userId));
      await propagateContributorUsernameChange(userId, cleanUsername).catch(() => {});
    } else if (displayNameChanged && updates.displayName !== undefined) {
      await db
        .update(formulaEquations)
        .set({ authorName: updates.displayName })
        .where(eq(formulaEquations.authorId, userId));
      await db
        .update(proRefundRequests)
        .set({ displayName: updates.displayName })
        .where(eq(proRefundRequests.userId, userId));
    }

    return decryptUserRow(updated);
  } catch (error) {
    if (!isDbUnavailableError(error)) {
      throw error instanceof Error ? error : new Error('Failed to update profile.', { cause: error });
    }
    const store = getLocalStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) throw new Error('User not found.');
    const isElevatedRole = user.role === 'admin' || user.role === 'super';
    if (updates.viewPlanMode === 'basic' && isActivePaidPlanTenure(user)) {
      throw new Error(
        'Active Pro and Elite plans cannot be paused back to Basic until their term expires or you cancel in Subscriptions and Plans.'
      );
    }
    if (
      cleanRingStyle !== undefined &&
      user.uid !== 'dev_test_1' &&
      !isElevatedRole &&
      !isActiveEliteTenure(user)
    ) {
      throw new Error('Profile ring customization requires Elite plan, Admin, or Super role.');
    }
    const existingEffects = parseUnlockedLoadingEffects(user.unlockedLoadingEffects);
    const neededUnlockKeys = collectNeededUnlockKeys(
      user.unlockedLoadingCustomization,
      existingEffects
    );
    const bonusUnlockKey =
      updates.bonusEffectKey && updates.bonusEffectKey.trim()
        ? normalizeUnlockEffectKey(updates.bonusEffectKey)
        : undefined;
    let appliedLoadingCouponId: number | undefined;
    if (neededUnlockKeys.length > 0) {
      const effectNames = neededUnlockKeys.map(formatUnlockEffectLabel).join(', ');
      const baseCost = neededUnlockKeys.length * LOADING_CUSTOMIZATION_COST;
      if (!updates.unlockLoadingCustomization) {
        throw new Error(
          `Unlocking "${effectNames}" costs ${baseCost} points (${LOADING_CUSTOMIZATION_COST} pts per effect). Preview it before buying.`
        );
      }
      const loadingCoupon = updates.couponCode
        ? await resolveValidCouponForScope(updates.couponCode, 'loading_effects', {
            subtotal: baseCost,
            units: neededUnlockKeys.length,
          })
        : null;
      const loadingQuote = calculateCustomizationQuote({
        targetScope: 'loading_effects',
        baseCost,
        coupon: loadingCoupon,
      });
      const requiredCost = loadingQuote.finalCost;
      if (!user.infinitePoints && user.points < requiredCost) {
        throw new Error(
          `Insufficient points (${user.points} pts available). Unlocking "${effectNames}" costs ${requiredCost} points.`
        );
      }
      if (!user.infinitePoints && requiredCost > 0) {
        user.points = Math.max(0, user.points - requiredCost);
        store.pointTransactions.unshift({
          id: nextSeq('pointTransactions'),
          userId: user.id,
          amount: -requiredCost,
          reason: `Unlocked Loading Effect: ${effectNames} (-${requiredCost} pts)`,
          category: 'customization',
          createdAt: new Date(),
        });
      }
      const nextList = [...existingEffects, ...neededUnlockKeys];
      if (loadingQuote.bogoEligible && bonusUnlockKey && !nextList.includes(bonusUnlockKey)) {
        nextList.push(bonusUnlockKey);
      }
      user.unlockedLoadingEffects = JSON.stringify(nextList);
      appliedLoadingCouponId = loadingCoupon?.id;
    }
    const hasAnyLoadingUnlock =
      Boolean(user.unlockedLoadingCustomization) ||
      existingEffects.length > 0 ||
      neededUnlockKeys.length > 0;
    if (
      (cleanLoadingColor !== undefined || cleanLoadingSecondaryColor !== undefined) &&
      user.uid !== 'dev_test_1' &&
      !isElevatedRole &&
      !isActivePaidPlanTenure(user) &&
      !hasAnyLoadingUnlock
    ) {
      throw new Error(
        'Separate loading screen color set requires Pro, Elite, Admin, Super role, or unlocking a Loading Studio effect.'
      );
    }
    if (
      (cleanFxColor !== undefined || cleanFxSecondaryColor !== undefined) &&
      user.uid !== 'dev_test_1' &&
      !isElevatedRole &&
      !isActivePaidPlanTenure(user)
    ) {
      if (!user.infinitePoints && user.points < BASIC_THEME_COLOR_COST) {
        throw new Error(
          `Insufficient points (${user.points} pts available). Setting Visual Effect Color theme as Basic costs ${BASIC_THEME_COLOR_COST} points.`
        );
      }
      if (!user.infinitePoints) {
        user.points = Math.max(0, user.points - BASIC_THEME_COLOR_COST);
        store.pointTransactions.unshift({
          id: nextSeq('pointTransactions'),
          userId: user.id,
          amount: -BASIC_THEME_COLOR_COST,
          reason: `Set Visual Effect Color Theme (Basic Plan -${BASIC_THEME_COLOR_COST} pts)`,
          category: 'customization',
          createdAt: new Date(),
        });
      }
    }
    let appliedThirdCouponId: number | undefined;
    const localEffectsList = parseUnlockedLoadingEffects(user.unlockedLoadingEffects);
    const localCardSlots = getUnlockedCardSlotLimit(user.cardThirdAnimUnlocked, localEffectsList);
    const localOngoingCount = cleanCardAnims
      ? getOngoingCardAnimations(cleanCardAnims).length
      : 0;
    const localWantsSlotPurchase = Boolean(
      updates.unlockThirdCardAnimation || updates.unlockNextCardSlot
    );
    const localExtraSlots = Math.max(
      localOngoingCount > localCardSlots ? localOngoingCount - localCardSlots : 0,
      localWantsSlotPurchase && localCardSlots < CARD_MAX_ONGOING_SLOTS ? 1 : 0
    );

    if (localExtraSlots > 0) {
      if (localCardSlots + localExtraSlots > CARD_MAX_ONGOING_SLOTS) {
        throw new Error(
          `Maximum of ${CARD_MAX_ONGOING_SLOTS} simultaneous ongoing card animations can be active at once.`
        );
      }
      if (!localWantsSlotPurchase) {
        throw new Error(
          `You currently have ${localCardSlots} card animation slots unlocked. Pay ${CARD_EXTRA_SLOT_COST} points to unlock slot #${localCardSlots + 1}.`
        );
      }
      const nextSlotLevel = Math.min(CARD_MAX_ONGOING_SLOTS, localCardSlots + localExtraSlots);
      const baseSlotCost = localExtraSlots * CARD_EXTRA_SLOT_COST;
      const cardCoupon = updates.couponCode
        ? await resolveValidCouponForScope(updates.couponCode, 'card_animations', {
            subtotal: baseSlotCost,
            units: localExtraSlots,
          })
        : null;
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
        user.points = Math.max(0, user.points - cardQuote.finalCost);
        store.pointTransactions.unshift({
          id: nextSeq('pointTransactions'),
          userId: user.id,
          amount: -cardQuote.finalCost,
          reason: `Unlocked Card Animation Slot #${nextSlotLevel} (-${cardQuote.finalCost} pts)`,
          category: 'customization',
          createdAt: new Date(),
        });
      }
      if (nextSlotLevel >= 3) user.cardThirdAnimUnlocked = true;
      const curList = parseUnlockedLoadingEffects(user.unlockedLoadingEffects);
      const slotKey = cardSlotEffectKey(nextSlotLevel);
      if (!curList.includes(slotKey)) curList.push(slotKey);
      appliedThirdCouponId = cardCoupon?.id;
      if (cardQuote.bogoEligible && bonusUnlockKey && !curList.includes(bonusUnlockKey)) {
        curList.push(bonusUnlockKey);
      }
      user.unlockedLoadingEffects = JSON.stringify(curList);
    }
    if (appliedLoadingCouponId) await incrementCouponUsage(appliedLoadingCouponId);
    if (appliedThirdCouponId && appliedThirdCouponId !== appliedLoadingCouponId) {
      await incrementCouponUsage(appliedThirdCouponId);
    }
    if (cleanUsername) {
      const clash = store.users.find(
        (u) => u.id !== userId && u.username.toLowerCase() === cleanUsername
      );
      if (clash) throw new Error(`Username "@${cleanUsername}" is already taken.`);
      const oldUsernameLower = (user.username || '').trim().toLowerCase();
      user.username = cleanUsername;
      if (oldUsernameLower !== cleanUsername) {
        const mentionPattern = oldUsernameLower
          ? new RegExp(
              `@${oldUsernameLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9_.-])`,
              'gi'
            )
          : null;
        for (const m of store.userMessages || []) {
          if (m.senderId === userId) m.senderUsername = cleanUsername;
          if (m.recipientId === userId) m.recipientUsername = cleanUsername;
          if (mentionPattern && typeof m.recipientSummary === 'string') {
            m.recipientSummary = m.recipientSummary.replace(mentionPattern, `@${cleanUsername}`);
          }
        }
        for (const eqItem of store.formulaEquations || []) {
          if (eqItem.authorId === userId) eqItem.authorUsername = cleanUsername;
        }
        for (const cf of store.contributorFolders || []) {
          if (cf.userId === userId) cf.username = cleanUsername;
        }
        for (const cfi of store.contributorFiles || []) {
          if (cfi.userId === userId) cfi.username = cleanUsername;
        }
        for (const vf of store.userVaultFiles || []) {
          if (vf.userId === userId) vf.username = cleanUsername;
        }
        for (const rr of store.proRefundRequests || []) {
          if (rr.userId === userId) rr.username = cleanUsername;
        }
        await propagateContributorUsernameChange(userId, cleanUsername).catch(() => {});
      }
    }
    if (updates.displayName !== undefined) {
      user.displayName = updates.displayName;
      for (const eqItem of store.formulaEquations || []) {
        if (eqItem.authorId === userId) eqItem.authorName = updates.displayName;
      }
      for (const rr of store.proRefundRequests || []) {
        if (rr.userId === userId) rr.displayName = updates.displayName;
      }
    }
    if (updates.spectraUrl !== undefined) user.spectraUrl = updates.spectraUrl;
    if (updates.driveFolderId !== undefined) user.driveFolderId = updates.driveFolderId;
    if (updates.scheduleSheetId !== undefined) user.scheduleSheetId = updates.scheduleSheetId;
    if (updates.viewPlanMode !== undefined) user.viewPlanMode = updates.viewPlanMode;
    if (typeof updates.eliteVisualEffects === 'boolean') {
      user.eliteVisualEffects = updates.eliteVisualEffects;
    }
    if (cleanRingStyle !== undefined) user.eliteRingStyle = cleanRingStyle;
    if (cleanFxColor !== undefined) user.visualEffectColor = cleanFxColor;
    if (cleanFxSecondaryColor !== undefined) {
      user.visualEffectSecondaryColor = cleanFxSecondaryColor;
    }
    if (cleanLoadingColor !== undefined) user.loadingEffectColor = cleanLoadingColor;
    if (cleanLoadingSecondaryColor !== undefined) {
      user.loadingEffectSecondaryColor = cleanLoadingSecondaryColor;
    }
    if (cleanCardAnims !== undefined) {
      user.cardAnimations = JSON.stringify(cleanCardAnims);
    }
    if (cleanBio !== undefined) user.bio = cleanBio;
    if (cleanStudyGoal !== undefined) user.studyGoal = cleanStudyGoal;
    if (cleanProfileStatus !== undefined) user.profileStatus = cleanProfileStatus;
    if (cleanUiDensity !== undefined) user.uiDensity = cleanUiDensity;
    if (cleanFontStyle !== undefined) user.fontStyle = cleanFontStyle;
    if (cleanCardRadius !== undefined) user.cardRadius = cleanCardRadius;
    if (typeof updates.gatewayTransitions === 'boolean') {
      user.gatewayTransitions = updates.gatewayTransitions;
    }
    if (cleanLoadingStyle !== undefined) user.loadingScreenStyle = cleanLoadingStyle;
    if (cleanTransitionEffect !== undefined) user.transitionEffect = cleanTransitionEffect;
    if (updates.workspacePermissions !== undefined) {
      const merged = {
        ...parseWorkspacePermissions(user.workspacePermissions),
        ...updates.workspacePermissions,
      };
      user.workspacePermissions = JSON.stringify({
        driveSync: merged.driveSync === true,
        docsExport: merged.docsExport === true,
        sheetsSync: merged.sheetsSync === true,
        meetRooms: merged.meetRooms === true,
      });
    }
    user.updatedAt = new Date();
    persistLocalStore();
    return user;
  }
}

/**
 * Guarantees that every active PRO (8-char) and ELITE (12-char) subscription
 * on an account necessarily has an active linked license key record.
 */
export async function ensureActivePlanHasLicenseKey(userId: number) {
  const now = new Date();
  const ensureForTier = async (
    tier: 'pro' | 'elite',
    userRow: {
      id: number;
      email: string;
      username: string;
      proStartedAt: string;
      proExpiresAt: string;
      eliteStartedAt?: string | null;
      eliteExpiresAt?: string | null;
      activeProGifted?: boolean | null;
    },
    existingKeys: { id: number; keyCode: string; keyType: string; status: string }[],
    existingSubs: { id: number; tier: string; status: string; keyCode: string }[],
    createKeyFn: (code: string, startsAt: string, endsAt: string) => Promise<void>,
    patchSubKeyFn: (subId: number, code: string) => Promise<void>
  ) => {
    const activeKey = existingKeys.find((k) => k.keyType === tier && k.status === 'active');
    const startsAt =
      (tier === 'elite' ? userRow.eliteStartedAt : userRow.proStartedAt) || now.toISOString();
    const endsAt =
      (tier === 'elite' ? userRow.eliteExpiresAt : userRow.proExpiresAt) || addMonthsIso(now, 1);

    let keyCode = activeKey?.keyCode || '';
    if (!keyCode) {
      keyCode = generateLicenseKeyCode(tier === 'elite' ? 12 : 8);
      await createKeyFn(keyCode, startsAt, endsAt);
    }
    for (const sub of existingSubs) {
      if (sub.tier === tier && sub.status === 'active' && !sub.keyCode) {
        await patchSubKeyFn(sub.id, keyCode);
      }
    }
  };

  try {
    const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!u) return;
    const [userKeys, userSubs] = await Promise.all([
      db
        .select()
        .from(licenseKeys)
        .where(or(eq(licenseKeys.activatedByUserId, userId), eq(licenseKeys.issuedToUserId, userId))),
      db.select().from(planSubscriptions).where(eq(planSubscriptions.userId, userId)),
    ]);

    const tiersToCheck: ('pro' | 'elite')[] = [];
    if (isActiveProTenure(u)) tiersToCheck.push('pro');
    if (isActiveEliteTenure(u)) tiersToCheck.push('elite');

    for (const tier of tiersToCheck) {
      await ensureForTier(
        tier,
        u,
        userKeys,
        userSubs,
        async (code, startsAt, endsAt) => {
          await db.insert(licenseKeys).values({
            keyCode: code,
            keyType: tier,
            durationMonths: 1,
            sourceType: u.activeProGifted && tier === 'pro' ? 'admin_gift' : 'points',
            noRefund: Boolean(u.activeProGifted && tier === 'pro'),
            purchaseCost: 0,
            platformFee: PLAN_PLATFORM_FEE,
            couponCode: '',
            issuedToUserId: u.id,
            issuedToEmail: u.email,
            issuedByUserId: u.id,
            activationExpiresAt: endsAt,
            activatedByUserId: u.id,
            activatedAt: startsAt,
            subStartsAt: startsAt,
            subEndsAt: endsAt,
            status: 'active',
          });
        },
        async (subId, code) => {
          await db.update(planSubscriptions).set({ keyCode: code }).where(eq(planSubscriptions.id, subId));
        }
      );
    }
  } catch (error) {
    if (!isDbUnavailableError(error)) return;
    const store = getLocalStore();
    const u = store.users.find((x) => x.id === userId);
    if (!u) return;
    const userKeys = store.licenseKeys.filter(
      (k) => k.activatedByUserId === userId || k.issuedToUserId === userId
    );
    const userSubs = (store.planSubscriptions || []).filter((s) => s.userId === userId);
    const tiersToCheck: ('pro' | 'elite')[] = [];
    if (isActiveProTenure(u)) tiersToCheck.push('pro');
    if (isActiveEliteTenure(u)) tiersToCheck.push('elite');

    let changed = false;
    for (const tier of tiersToCheck) {
      await ensureForTier(
        tier,
        u,
        userKeys,
        userSubs,
        async (code, startsAt, endsAt) => {
          changed = true;
          store.licenseKeys.unshift({
            id: nextSeq('licenseKeys'),
            keyCode: code,
            keyType: tier,
            durationMonths: 1,
            sourceType: u.activeProGifted && tier === 'pro' ? 'admin_gift' : 'points',
            noRefund: Boolean(u.activeProGifted && tier === 'pro'),
            purchaseCost: 0,
            platformFee: PLAN_PLATFORM_FEE,
            couponCode: '',
            issuedToUserId: u.id,
            issuedToEmail: u.email,
            issuedByUserId: u.id,
            activationExpiresAt: endsAt,
            activatedByUserId: u.id,
            activatedAt: startsAt,
            subStartsAt: startsAt,
            subEndsAt: endsAt,
            cancelledAt: '',
            status: 'active',
            createdAt: now,
          });
        },
        async (subId, code) => {
          const targetSub = (store.planSubscriptions || []).find((s) => s.id === subId);
          if (targetSub) {
            targetSub.keyCode = code;
            changed = true;
          }
        }
      );
    }
    if (changed) persistLocalStore();
  }
}

export async function updateUserPlan(userId: number, plan: 'basic' | 'pro') {
  const now = new Date();
  const proStartedAt = plan === 'pro' ? now.toISOString() : '';
  const proExpiresAt = plan === 'pro' ? addMonthsIso(now, 1) : '';
  try {
    if (plan === 'basic') {
      const [existing] = await db
        .select({
          plan: users.plan,
          proExpiresAt: users.proExpiresAt,
          eliteExpiresAt: users.eliteExpiresAt,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (existing && isActivePaidPlanTenure(existing)) {
        throw new Error(
          'Pro and Elite plans cannot return to Basic until their term expires or you cancel in Subscriptions and Plans.'
        );
      }
    }
    const [updated] = await db
      .update(users)
      .set({ plan, viewPlanMode: 'auto', proStartedAt, proExpiresAt, updatedAt: now })
      .where(eq(users.id, userId))
      .returning();
    if (plan === 'pro') {
      await ensureActivePlanHasLicenseKey(userId);
    }
    return decryptUserRow(updated);
  } catch (error) {
    if (!isDbUnavailableError(error)) {
      throw error instanceof Error ? error : new Error('Failed to update plan.', { cause: error });
    }
    const store = getLocalStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) throw new Error('User not found.');
    if (plan === 'basic' && isActivePaidPlanTenure(user)) {
      throw new Error(
        'Pro and Elite plans cannot return to Basic until their term expires or you cancel in Subscriptions and Plans.'
      );
    }
    user.plan = plan;
    user.viewPlanMode = 'auto';
    user.proStartedAt = proStartedAt;
    user.proExpiresAt = proExpiresAt;
    user.updatedAt = now;
    persistLocalStore();
    if (plan === 'pro') {
      await ensureActivePlanHasLicenseKey(userId);
    }
    return user;
  }
}

export async function listToolUsers() {
  try {
    const rows = await db
      .select({
        id: users.id,
        shortUid: users.shortUid,
        email: users.email,
        displayName: users.displayName,
        username: users.username,
        photoUrl: users.photoUrl,
        plan: users.plan,
        role: users.role,
        contributorApproved: users.contributorApproved,
        eliteVisualEffects: users.eliteVisualEffects,
        eliteRingStyle: users.eliteRingStyle,
        visualEffectColor: users.visualEffectColor,
        visualEffectSecondaryColor: users.visualEffectSecondaryColor,
        cardAnimations: users.cardAnimations,
      })
      .from(users);
    return rows.map((u) => {
      const dec = decryptUserRow(u);
      return {
        ...dec,
        cardAnimations: parseCardAnimations(dec.cardAnimations, dec.plan, dec.role),
      };
    });
  } catch (error) {
    if (!isDbUnavailableError(error)) {
      throw new Error('Failed to load tool users.', { cause: error });
    }
    const store = getLocalStore();
    let changed = false;
    const taken = new Set(store.users.map((x) => x.shortUid).filter(Boolean));
    store.users.forEach((u) => {
      if (!u.shortUid || u.shortUid.length !== 5) {
        u.shortUid = generate5CharUid(taken);
        taken.add(u.shortUid);
        changed = true;
      }
    });
    if (changed) persistLocalStore();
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
    }));
  }
}

export async function listPublicCreditsContributors() {
  try {
    const rows = await db
      .select({
        id: users.id,
        displayName: users.displayName,
        username: users.username,
        shortUid: users.shortUid,
        plan: users.plan,
        role: users.role,
        contributorApproved: users.contributorApproved,
        photoUrl: users.photoUrl,
        eliteVisualEffects: users.eliteVisualEffects,
        eliteRingStyle: users.eliteRingStyle,
        visualEffectColor: users.visualEffectColor,
        visualEffectSecondaryColor: users.visualEffectSecondaryColor,
      })
      .from(users);
    return rows.filter((u) => Boolean(u.contributorApproved)).map((u) => decryptUserRow(u));
  } catch (error) {
    if (!isDbUnavailableError(error)) {
      throw new Error('Failed to load contributors list.', { cause: error });
    }
    return getLocalStore()
      .users.filter((u) => Boolean(u.contributorApproved))
      .map((u) => ({
        id: u.id,
        displayName: u.displayName,
        username: u.username,
        shortUid: u.shortUid,
        plan: u.plan,
        role: u.role,
        contributorApproved: u.contributorApproved,
        photoUrl: u.photoUrl,
        eliteVisualEffects: u.eliteVisualEffects !== false,
        eliteRingStyle: u.eliteRingStyle || 'default',
        visualEffectColor: u.visualEffectColor || '',
        visualEffectSecondaryColor: u.visualEffectSecondaryColor || '',
      }));
  }
}

export const POINTS_LEDGER_RETENTION_DAYS = 45;
const POINTS_PRUNE_INTERVAL_MS = 10 * 60 * 1000;
let lastPointsPruneAtMs = 0;

export async function pruneOldPointTransactions(force = false): Promise<number> {
  const now = Date.now();
  if (!force && now - lastPointsPruneAtMs < POINTS_PRUNE_INTERVAL_MS) {
    return 0;
  }
  lastPointsPruneAtMs = now;
  const cutoff = new Date(now - POINTS_LEDGER_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  try {
    const deleted = await db
      .delete(pointTransactions)
      .where(lt(pointTransactions.createdAt, cutoff))
      .returning({ id: pointTransactions.id });
    return deleted.length;
  } catch (error) {
    if (!isDbUnavailableError(error)) {
      console.error('Failed to prune old point transactions:', error);
      return 0;
    }
    const store = getLocalStore();
    const before = store.pointTransactions.length;
    const cutoffMs = cutoff.getTime();
    store.pointTransactions = store.pointTransactions.filter((t) => {
      const ts = new Date(t.createdAt).getTime();
      return Number.isNaN(ts) || ts >= cutoffMs;
    });
    const removed = before - store.pointTransactions.length;
    if (removed > 0) persistLocalStore();
    return removed;
  }
}

export async function awardPoints(
  userId: number,
  amount: number,
  reason: string,
  category: string
) {
  const intAmount = Math.round(amount);
  if (intAmount === 0) return null;
  try {
    const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!u) return null;
    const nextPoints = u.infinitePoints
      ? INFINITE_POINTS_SENTINEL
      : Math.max(0, Math.round(u.points + intAmount));
    const [updated] = await db
      .update(users)
      .set({ points: nextPoints, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    await db.insert(pointTransactions).values({
      userId,
      amount: intAmount,
      reason,
      category,
    });
    void pruneOldPointTransactions(false);
    return updated;
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    const res = localAwardPoints(userId, intAmount, reason, category) || null;
    void pruneOldPointTransactions(false);
    return res;
  }
}

export async function getPointTransactions(userId: number) {
  await pruneOldPointTransactions(false);
  const cutoff = new Date(Date.now() - POINTS_LEDGER_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  try {
    return await db
      .select()
      .from(pointTransactions)
      .where(and(eq(pointTransactions.userId, userId), gte(pointTransactions.createdAt, cutoff)))
      .orderBy(desc(pointTransactions.createdAt));
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    const cutoffMs = cutoff.getTime();
    return getLocalStore().pointTransactions.filter((t) => {
      if (t.userId !== userId) return false;
      const ts = new Date(t.createdAt).getTime();
      return Number.isNaN(ts) || ts >= cutoffMs;
    });
  }
}

// --- SUPER CONSOLE COUPONS ---
export async function listCoupons() {
  try {
    return await db.select().from(coupons).orderBy(desc(coupons.createdAt));
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    return [...(getLocalStore().coupons || [])].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }
}

export async function createCoupon(
  superUserId: number,
  params: {
    code: string;
    description?: string;
    scope?: string;
    discountType?: string;
    discountValue: number;
    maxUses?: number;
    expiresAt?: string;
    conditionType?: string;
    conditionValue?: number;
    conditionNote?: string;
    broadcastNow?: boolean;
  }
) {
  const cleanCode = String(params.code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
  if (cleanCode.length < 3) {
    throw new Error('Coupon code must be 3 to 24 alphanumeric characters.');
  }
  const allowedScopes = new Set([
    'all',
    'all_plans',
    'pro_plan',
    'elite_plan',
    'apps_metered',
    'all_repository',
    'repository_rent',
    'repository_buy',
    'all_customization',
    'card_animations',
    'loading_effects',
  ]);
  const scope = allowedScopes.has(String(params.scope || ''))
    ? String(params.scope)
    : 'all';
  const discountType = params.discountType === 'flat' ? 'flat' : 'percent';
  const allowedConditions = new Set(['none', 'bogo', 'min_spend', 'min_units']);
  const conditionType = allowedConditions.has(String(params.conditionType || 'none'))
    ? String(params.conditionType || 'none')
    : 'none';
  const conditionValue = Math.max(0, Math.round(Number(params.conditionValue) || 0));
  const conditionNote = String(params.conditionNote || '').trim().slice(0, 160);
  const rawVal = Math.round(Number(params.discountValue) || 0);
  const discountValue =
    conditionType === 'bogo'
      ? Math.max(0, discountType === 'percent' ? Math.min(100, rawVal) : rawVal)
      : discountType === 'percent'
        ? Math.max(1, Math.min(100, rawVal))
        : Math.max(1, rawVal);
  const maxUses = Math.max(0, Math.round(Number(params.maxUses) || 0));
  const expiresAt = params.expiresAt ? String(params.expiresAt).trim().slice(0, 40) : '';
  const description = String(params.description || '').trim().slice(0, 200);
  const isBroadcasted = Boolean(params.broadcastNow);
  const broadcastedAt = isBroadcasted ? new Date().toISOString() : '';

  try {
    const existing = await db
      .select({ id: coupons.id })
      .from(coupons)
      .where(eq(coupons.code, cleanCode))
      .limit(1);
    if (existing.length > 0) {
      throw new Error(`Coupon code "${cleanCode}" already exists.`);
    }
    const [created] = await db
      .insert(coupons)
      .values({
        code: cleanCode,
        description,
        scope,
        discountType,
        discountValue,
        maxUses,
        usedCount: 0,
        expiresAt,
        active: true,
        isBroadcasted,
        broadcastedAt,
        conditionType,
        conditionValue,
        conditionNote,
        createdByUserId: superUserId,
      })
      .returning();
    return created;
  } catch (error) {
    if (!isDbUnavailableError(error)) {
      throw error instanceof Error ? error : new Error('Failed to create coupon.');
    }
    const store = getLocalStore();
    const list = (store.coupons ||= []);
    if (list.some((c) => c.code.toUpperCase() === cleanCode)) {
      throw new Error(`Coupon code "${cleanCode}" already exists.`);
    }
    const created: StoreCoupon = {
      id: nextSeq('coupons'),
      code: cleanCode,
      description,
      scope,
      discountType,
      discountValue,
      maxUses,
      usedCount: 0,
      expiresAt,
      active: true,
      isBroadcasted,
      broadcastedAt,
      conditionType,
      conditionValue,
      conditionNote,
      createdByUserId: superUserId,
      createdAt: new Date(),
    };
    list.unshift(created);
    persistLocalStore();
    return created;
  }
}

export async function updateCouponStatus(id: number, updates: { active?: boolean }) {
  try {
    const [updated] = await db
      .update(coupons)
      .set({
        ...(typeof updates.active === 'boolean' ? { active: updates.active } : {}),
      })
      .where(eq(coupons.id, id))
      .returning();
    if (!updated) throw new Error('Coupon not found.');
    return updated;
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    const store = getLocalStore();
    const row = (store.coupons || []).find((c) => c.id === id);
    if (!row) throw new Error('Coupon not found.');
    if (typeof updates.active === 'boolean') row.active = updates.active;
    persistLocalStore();
    return row;
  }
}

export async function deleteCouponById(id: number) {
  try {
    await db.delete(coupons).where(eq(coupons.id, id));
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    const store = getLocalStore();
    store.coupons = (store.coupons || []).filter((c) => c.id !== id);
    persistLocalStore();
  }
}

function formatCouponScopeLabel(scope: string): string {
  switch (scope) {
    case 'all':
      return 'all Plans, Customization Effects, Metered Apps & Study Repository items';
    case 'all_plans':
      return 'Pro & Elite Plans';
    case 'pro_plan':
      return 'Pro Plan';
    case 'elite_plan':
      return 'Elite Plan';
    case 'apps_metered':
      return 'Metered Apps & Tool Subscriptions';
    case 'all_repository':
      return 'Study Repository (Rent & Buy)';
    case 'repository_rent':
      return 'Repository Hourly Rentals';
    case 'repository_buy':
      return 'Repository Permanent Buys';
    case 'all_customization':
      return 'Card Animations & Loading Screen Studio';
    case 'card_animations':
      return 'Card Animation Studio (3rd Slot)';
    case 'loading_effects':
      return 'Loading Screen & Transition Studio';
    default:
      return scope.replace(/_/g, ' ');
  }
}

function matchCouponRecipient(
  token: string,
  u: { id: number; shortUid?: string | null; email: string; username: string }
): boolean {
  const clean = token.trim().toLowerCase();
  if (!clean) return false;
  const noAt = clean.startsWith('@') ? clean.slice(1) : clean;
  if (/^\d+$/.test(clean) && u.id === Number(clean)) return true;
  if (u.shortUid && u.shortUid.toLowerCase() === noAt) return true;
  if (u.email.toLowerCase() === clean) return true;
  if (u.username.toLowerCase() === noAt) return true;
  return false;
}

export async function notifyUsersAboutCoupon(params: {
  superUserId: number;
  couponId: number;
  audience?: string; // 'all' | 'basic' | 'pro' | 'elite' | 'contributors' | 'specific'
  targetRecipient?: string;
  title?: string;
  customMessage?: string;
  deliverNotification?: boolean;
  deliverMail?: boolean;
}) {
  const allowedAudiences = new Set(['all', 'basic', 'pro', 'elite', 'contributors', 'specific']);
  const audience = allowedAudiences.has(String(params.audience || 'all'))
    ? String(params.audience)
    : 'all';
  const deliverNotification = params.deliverNotification !== false;
  const deliverMail = Boolean(params.deliverMail);
  if (!deliverNotification && !deliverMail) {
    throw new Error('Select at least one delivery method (Notification Bell or Tool Mail).');
  }
  const targetRecipient = String(params.targetRecipient || '').trim().slice(0, 120);
  if (audience === 'specific' && !targetRecipient) {
    throw new Error('Enter a target @username, 5-char UID, or email for specific delivery.');
  }

  const buildPayload = (coupon: CouponLike & { id: number }) => {
    const discountLabel =
      coupon.conditionType === 'bogo' && (coupon.discountValue || 0) === 0
        ? 'Buy 1 Get 1 Free'
        : coupon.discountType === 'percent'
          ? `${coupon.discountValue}% OFF`
          : `${coupon.discountValue} pts OFF`;
    const scopeLabel = formatCouponScopeLabel(coupon.scope);
    const expiryLabel = coupon.expiresAt
      ? `Valid until ${new Date(coupon.expiresAt).toLocaleString()}`
      : 'No expiry set';
    const maxUses = coupon.maxUses ?? 0;
    const usesLabel =
      maxUses > 0 ? `Max ${maxUses} total uses` : 'Unlimited redemptions';
    const customTitle = String(params.title || '').trim().slice(0, 140);
    const customNote = String(params.customMessage || '').trim().slice(0, 400);

    const title = customTitle || `Promo Coupon ${coupon.code} · ${discountLabel}`;
    const messageParts = [
      `Use code ${coupon.code} for ${discountLabel} on ${scopeLabel}.`,
      coupon.description ? coupon.description : '',
      customNote,
      `${expiryLabel}.`,
    ].filter(Boolean);
    const message = messageParts.join(' ').slice(0, 500);
    const mailSubject = `Promo Coupon: ${coupon.code} (${discountLabel})`;
    const mailBody = [
      `Exclusive Coupon Offer: ${coupon.code}`,
      ``,
      `Discount: ${discountLabel}`,
      `Applies To: ${scopeLabel}`,
      `Status: ${coupon.active ? 'Active' : 'Paused'} · ${usesLabel}`,
      `Validity: ${expiryLabel}`,
      coupon.description ? `\nDetails: ${coupon.description}` : '',
      customNote ? `\nNote from Super Oversight: ${customNote}` : '',
      ``,
      `Apply code "${coupon.code}" during checkout in Subscriptions, Personalization Studio, Metered Apps, or Study Material Repository.`,
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');

    return { title, message, mailSubject, mailBody };
  };

  try {
    const [coupon] = await db
      .select()
      .from(coupons)
      .where(eq(coupons.id, params.couponId))
      .limit(1);
    if (!coupon) throw new Error('Coupon not found.');

    const [superUser] = await db
      .select()
      .from(users)
      .where(eq(users.id, params.superUserId))
      .limit(1);
    const allUsers = await db.select().from(users);

    let targets = allUsers;
    if (audience === 'basic') {
      targets = allUsers.filter((u) => u.plan !== 'pro' && u.plan !== 'elite');
    } else if (audience === 'pro') {
      targets = allUsers.filter((u) => u.plan === 'pro');
    } else if (audience === 'elite') {
      targets = allUsers.filter((u) => u.plan === 'elite');
    } else if (audience === 'contributors') {
      targets = allUsers.filter((u) => u.contributorApproved);
    } else if (audience === 'specific') {
      targets = allUsers.filter((u) => matchCouponRecipient(targetRecipient, u));
    }

    if (targets.length === 0 && audience !== 'all') {
      throw new Error(
        audience === 'specific'
          ? `Recipient "${targetRecipient}" not found.`
          : 'No matching users found for the selected audience.'
      );
    }

    if (audience === 'all') {
      await db
        .update(coupons)
        .set({ isBroadcasted: true, broadcastedAt: new Date().toISOString() })
        .where(eq(coupons.id, coupon.id));
    }

    const { title, message, mailSubject, mailBody } = buildPayload(coupon);

    if (deliverNotification) {
      if (audience === 'all') {
        await db.insert(notifications).values({
          userId: null,
          senderId: params.superUserId,
          senderLabel: 'ASAN Promo · Super',
          title: encryptText(title),
          message: encryptText(message),
          type: 'coupon',
        });
      } else {
        await db.insert(notifications).values(
          targets.map((rec) => ({
            userId: rec.id,
            senderId: params.superUserId,
            senderLabel: 'ASAN Promo · Super',
            title: encryptText(title),
            message: encryptText(message),
            type: 'coupon',
          }))
        );
      }
    }

    if (deliverMail && targets.length > 0) {
      await db.insert(userMessages).values(
        targets.map((rec) => ({
          senderId: superUser?.id || params.superUserId,
          recipientId: rec.id,
          senderEmail: ADMIN_OWNER_EMAIL,
          senderUsername: superUser?.username || 'super_admin',
          recipientEmail: rec.email,
          recipientUsername: rec.username,
          visibility: 'direct',
          isAdminMail: true,
          recipientSummary: encryptText(`@${rec.username}`),
          subject: encryptText(mailSubject),
          body: encryptText(mailBody),
        }))
      );
    }

    return {
      ok: true,
      couponCode: coupon.code,
      audience,
      recipientCount: targets.length,
      isBroadcast: audience === 'all',
      deliverNotification,
      deliverMail,
    };
  } catch (error) {
    if (!isDbUnavailableError(error)) {
      throw error instanceof Error ? error : new Error('Failed to notify users about coupon.');
    }
    const store = getLocalStore();
    const coupon = (store.coupons || []).find((c) => c.id === params.couponId);
    if (!coupon) throw new Error('Coupon not found.');

    const superUser = store.users.find((u) => u.id === params.superUserId);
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
      targets = store.users.filter((u) => matchCouponRecipient(targetRecipient, u));
    }

    if (targets.length === 0 && audience !== 'all') {
      throw new Error(
        audience === 'specific'
          ? `Recipient "${targetRecipient}" not found.`
          : 'No matching users found for the selected audience.'
      );
    }

    if (audience === 'all') {
      coupon.isBroadcasted = true;
      coupon.broadcastedAt = new Date().toISOString();
    }

    const { title, message, mailSubject, mailBody } = buildPayload(coupon);
    const now = new Date();

    if (deliverNotification) {
      if (audience === 'all') {
        store.notifications.unshift({
          id: nextSeq('notifications'),
          userId: null,
          senderId: params.superUserId,
          senderLabel: 'ASAN Promo · Super',
          title,
          message,
          type: 'coupon',
          isRead: false,
          createdAt: now,
        });
      } else {
        for (const rec of targets) {
          store.notifications.unshift({
            id: nextSeq('notifications'),
            userId: rec.id,
            senderId: params.superUserId,
            senderLabel: 'ASAN Promo · Super',
            title,
            message,
            type: 'coupon',
            isRead: false,
            createdAt: now,
          });
        }
      }
    }

    if (deliverMail) {
      for (const rec of targets) {
        store.userMessages.unshift({
          id: nextSeq('userMessages'),
          senderId: superUser?.id || params.superUserId,
          recipientId: rec.id,
          senderEmail: ADMIN_OWNER_EMAIL,
          senderUsername: superUser?.username || 'super_admin',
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
          createdAt: now,
        });
      }
    }

    persistLocalStore();
    return {
      ok: true,
      couponCode: coupon.code,
      audience,
      recipientCount: targets.length,
      isBroadcast: audience === 'all',
      deliverNotification,
      deliverMail,
    };
  }
}

export async function listAvailableBroadcastedCoupons(
  targetScope?: PricingTargetScope,
  context?: { subtotal?: number; units?: number }
) {
  const all = await listCoupons();
  const matching = all.filter((c) => {
    if (!c.isBroadcasted) return false;
    if (!targetScope) {
      return isCouponCurrentlyValid(c, 'pro_plan', { nowMs: Date.now() }).valid ||
        isCouponCurrentlyValid(c, 'elite_plan', { nowMs: Date.now() }).valid ||
        isCouponCurrentlyValid(c, 'apps_metered', { nowMs: Date.now() }).valid ||
        isCouponCurrentlyValid(c, 'repository_rent', { nowMs: Date.now() }).valid ||
        isCouponCurrentlyValid(c, 'repository_buy', { nowMs: Date.now() }).valid ||
        isCouponCurrentlyValid(c, 'card_animations', { nowMs: Date.now() }).valid ||
        isCouponCurrentlyValid(c, 'loading_effects', { nowMs: Date.now() }).valid;
    }
    return isCouponCurrentlyValid(c, targetScope, context).valid;
  });
  return {
    totalAvailable: matching.length,
    coupons: matching,
  };
}

export async function resolveValidCouponForScope(
  rawCode: string | undefined | null,
  targetScope: PricingTargetScope,
  context?: { subtotal?: number; units?: number }
): Promise<(CouponLike & { id: number }) | null> {
  const clean = String(rawCode || '').trim().toUpperCase();
  if (!clean) return null;
  let couponRow: (CouponLike & { id: number }) | undefined;
  try {
    const [found] = await db
      .select()
      .from(coupons)
      .where(eq(coupons.code, clean))
      .limit(1);
    couponRow = found;
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    couponRow = (getLocalStore().coupons || []).find((c) => c.code.toUpperCase() === clean);
  }
  const check = isCouponCurrentlyValid(couponRow, targetScope, context);
  if (!check.valid || !couponRow) {
    throw new Error(check.reason || 'Invalid coupon code.');
  }
  return couponRow;
}

export async function incrementCouponUsage(couponId: number) {
  try {
    const [found] = await db.select().from(coupons).where(eq(coupons.id, couponId)).limit(1);
    if (!found) return;
    await db
      .update(coupons)
      .set({ usedCount: (found.usedCount || 0) + 1 })
      .where(eq(coupons.id, couponId));
  } catch (error) {
    if (!isDbUnavailableError(error)) return;
    const store = getLocalStore();
    const row = (store.coupons || []).find((c) => c.id === couponId);
    if (row) {
      row.usedCount = (row.usedCount || 0) + 1;
      persistLocalStore();
    }
  }
}

export async function getUserPlanSubscriptions(userId: number) {
  await ensureActivePlanHasLicenseKey(userId);
  try {
    return await db
      .select()
      .from(planSubscriptions)
      .where(eq(planSubscriptions.userId, userId))
      .orderBy(desc(planSubscriptions.createdAt));
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    return (getLocalStore().planSubscriptions || [])
      .filter((s) => s.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
}

export async function getUserAppSubscriptions(userId: number) {
  try {
    return await db
      .select()
      .from(appSubscriptions)
      .where(eq(appSubscriptions.userId, userId))
      .orderBy(desc(appSubscriptions.createdAt));
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    return (getLocalStore().appSubscriptions || [])
      .filter((s) => s.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
}

export async function purchasePlanWithPoints(
  userId: number,
  termOrOpts:
    | 'monthly'
    | 'annual'
    | {
        tier?: 'pro' | 'elite';
        term?: 'monthly' | 'annual';
        couponCode?: string;
        proHandling?: 'keep' | 'cancel';
      } = 'monthly'
) {
  const opts =
    typeof termOrOpts === 'string'
      ? { tier: 'pro' as const, term: termOrOpts }
      : termOrOpts;
  const tier: 'pro' | 'elite' = opts.tier === 'elite' ? 'elite' : 'pro';
  const term: 'monthly' | 'annual' = opts.term === 'annual' ? 'annual' : 'monthly';
  const isAnnual = term === 'annual';
  const durationMonths = isAnnual ? 12 : 1;
  const targetScope: PricingTargetScope = tier === 'elite' ? 'elite_plan' : 'pro_plan';
  const coupon = opts.couponCode
    ? await resolveValidCouponForScope(opts.couponCode, targetScope)
    : null;
  const quote = calculatePlanQuote({ tier, term, coupon });
  const tierLabel = tier === 'elite' ? 'Elite' : 'Pro';
  const termLabel = isAnnual
    ? `Annual ${tierLabel} Plan (11 Months + 1 Free)`
    : `Monthly ${tierLabel} Plan (1 Month)`;
  const now = new Date();

  try {
    const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!u) throw new Error('User not found.');
    if (!u.infinitePoints && u.points < quote.finalCost) {
      throw new Error(
        `Insufficient points. Need ${quote.finalCost.toLocaleString()} points (you have ${u.points.toLocaleString()}).`
      );
    }

    const hasActivePro = isActiveProTenure(u);
    if (tier === 'elite' && hasActivePro && !opts.proHandling) {
      const err = new Error(
        'Elite membership includes all Pro features. Choose whether to keep your existing Pro tenure alongside Elite or cancel Pro.'
      ) as Error & { code?: string; proExpiresAt?: string };
      err.code = 'PRO_OVERLAP_CHOICE_REQUIRED';
      err.proExpiresAt = u.proExpiresAt || '';
      throw err;
    }

    const nextProFields: Partial<typeof users.$inferInsert> = {};
    if (tier === 'elite' && hasActivePro && opts.proHandling === 'cancel') {
      nextProFields.proStartedAt = '';
      nextProFields.proExpiresAt = '';
      nextProFields.activeProGifted = false;
      const existingSubs = await db
        .select()
        .from(planSubscriptions)
        .where(eq(planSubscriptions.userId, userId));
      for (const s of existingSubs) {
        if (s.tier === 'pro' && s.status === 'active') {
          await db
            .update(planSubscriptions)
            .set({ status: 'cancelled', cancelledAt: now.toISOString() })
            .where(eq(planSubscriptions.id, s.id));
        }
      }
      const selfKeys = await db
        .select()
        .from(licenseKeys)
        .where(eq(licenseKeys.activatedByUserId, userId));
      for (const k of selfKeys) {
        if (k.keyType === 'pro' && k.status === 'active') {
          await db
            .update(licenseKeys)
            .set({ status: 'cancelled', cancelledAt: now.toISOString() })
            .where(eq(licenseKeys.id, k.id));
        }
      }
    }

    let startsAt = now.toISOString();
    let expiresAt = addMonthsIso(now, durationMonths);
    if (tier === 'pro') {
      const baseStart =
        u.proExpiresAt && new Date(u.proExpiresAt) > now ? new Date(u.proExpiresAt) : now;
      startsAt = u.proStartedAt && isValidFutureIso(u.proExpiresAt) ? u.proStartedAt : now.toISOString();
      expiresAt = addMonthsIso(baseStart, durationMonths);
    } else {
      const baseStart =
        u.eliteExpiresAt && new Date(u.eliteExpiresAt) > now ? new Date(u.eliteExpiresAt) : now;
      startsAt =
        u.eliteStartedAt && isValidFutureIso(u.eliteExpiresAt) ? u.eliteStartedAt : now.toISOString();
      expiresAt = addMonthsIso(baseStart, durationMonths);
    }

    const nextPoints = u.infinitePoints
      ? INFINITE_POINTS_SENTINEL
      : Math.max(0, u.points - quote.finalCost);

    const [updated] = await db
      .update(users)
      .set({
        points: nextPoints,
        plan: tier === 'elite' || !isActiveEliteTenure(u) ? tier : 'elite',
        viewPlanMode: 'auto',
        ...(tier === 'pro'
          ? { proStartedAt: startsAt, proExpiresAt: expiresAt, activeProGifted: false }
          : { eliteStartedAt: startsAt, eliteExpiresAt: expiresAt }),
        ...nextProFields,
        lastExpiryReminderFor: '',
        updatedAt: now,
      })
      .where(eq(users.id, userId))
      .returning();

    const generatedKeyCode = generateLicenseKeyCode(tier === 'elite' ? 12 : 8);
    await db.insert(licenseKeys).values({
      keyCode: generatedKeyCode,
      keyType: tier,
      durationMonths,
      sourceType: 'points',
      noRefund: false,
      purchaseCost: quote.finalCost,
      platformFee: quote.platformFee,
      couponCode: quote.appliedCouponCode,
      issuedToUserId: userId,
      issuedToEmail: u.email,
      issuedByUserId: userId,
      activationExpiresAt: expiresAt,
      activatedByUserId: userId,
      activatedAt: now.toISOString(),
      subStartsAt: startsAt,
      subEndsAt: expiresAt,
      cancelledAt: '',
      status: 'active',
    });

    await db.insert(planSubscriptions).values({
      userId,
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
    });

    await db.insert(pointTransactions).values({
      userId,
      amount: -quote.finalCost,
      reason: `${termLabel} (${quote.finalCost} pts incl. ${quote.platformFee} fee${
        quote.appliedCouponCode ? `, coupon ${quote.appliedCouponCode}` : ''
      })`,
      category: tier === 'elite' ? 'elite_purchase' : 'pro_purchase',
    });

    if (coupon?.id) await incrementCouponUsage(coupon.id);

    await db.insert(userMessages).values({
      senderId: userId,
      recipientId: userId,
      senderEmail: ADMIN_OWNER_EMAIL,
      senderUsername: 'asan_billing',
      recipientEmail: u.email,
      recipientUsername: u.username,
      visibility: 'direct',
      isAdminMail: true,
      recipientSummary: encryptText(`@${u.username}`),
      subject: encryptText(`${tierLabel} Plan Purchase Confirmation — ${termLabel}`),
      body: encryptText(
        `Hello ${u.displayName},\n\nThank you for upgrading to ASAN-Study_tool ${termLabel}.\n\nActive ${
          tier === 'elite' ? '12-Char' : '8-Char'
        } License Key: ${generatedKeyCode}\nBase Cost: ${quote.baseSubtotal} pts\nPlatform Fee (Non-Refundable): ${quote.platformFee} pts${
          quote.couponDiscount > 0 ? `\nCoupon (${quote.appliedCouponCode}): -${quote.couponDiscount} pts` : ''
        }\nTotal Paid: ${quote.finalCost.toLocaleString()} pts\nActive Until: ${expiresAt.slice(0, 10)}`
      ),
    });
    await db.insert(notifications).values({
      userId,
      senderLabel: 'Subscriptions',
      title: encryptText(`${isAnnual ? 'Annual' : 'Monthly'} ${tierLabel} Activated`),
      message: encryptText(
        `${tierLabel} (${generatedKeyCode}) active until ${expiresAt.slice(0, 10)} (${quote.finalCost.toLocaleString()} pts).`
      ),
      type: 'subscription',
    });
    return updated;
  } catch (error) {
    if (!isDbUnavailableError(error)) {
      throw error instanceof Error ? error : new Error(`Failed to activate ${tierLabel}.`);
    }
    const store = getLocalStore();
    const u = store.users.find((x) => x.id === userId);
    if (!u) throw new Error('User not found.');
    if (!u.infinitePoints && u.points < quote.finalCost) {
      throw new Error(
        `Insufficient points. Need ${quote.finalCost.toLocaleString()} points (you have ${u.points.toLocaleString()}).`
      );
    }

    const hasActivePro = isActiveProTenure(u);
    if (tier === 'elite' && hasActivePro && !opts.proHandling) {
      const err = new Error(
        'Elite membership includes all Pro features. Choose whether to keep your existing Pro tenure alongside Elite or cancel Pro.'
      ) as Error & { code?: string; proExpiresAt?: string };
      err.code = 'PRO_OVERLAP_CHOICE_REQUIRED';
      err.proExpiresAt = u.proExpiresAt || '';
      throw err;
    }

    if (tier === 'elite' && hasActivePro && opts.proHandling === 'cancel') {
      u.proStartedAt = '';
      u.proExpiresAt = '';
      u.activeProGifted = false;
      (store.planSubscriptions || []).forEach((s) => {
        if (s.userId === userId && s.tier === 'pro' && s.status === 'active') {
          s.status = 'cancelled';
          s.cancelledAt = now.toISOString();
        }
      });
      store.licenseKeys.forEach((k) => {
        if (k.activatedByUserId === userId && k.keyType === 'pro' && k.status === 'active') {
          k.status = 'cancelled';
          k.cancelledAt = now.toISOString();
        }
      });
    }

    let startsAt = now.toISOString();
    let expiresAt = addMonthsIso(now, durationMonths);
    if (tier === 'pro') {
      const baseStart =
        u.proExpiresAt && new Date(u.proExpiresAt) > now ? new Date(u.proExpiresAt) : now;
      startsAt = u.proStartedAt && isValidFutureIso(u.proExpiresAt) ? u.proStartedAt : now.toISOString();
      expiresAt = addMonthsIso(baseStart, durationMonths);
      u.proStartedAt = startsAt;
      u.proExpiresAt = expiresAt;
      u.activeProGifted = false;
    } else {
      const baseStart =
        u.eliteExpiresAt && new Date(u.eliteExpiresAt) > now ? new Date(u.eliteExpiresAt) : now;
      startsAt =
        u.eliteStartedAt && isValidFutureIso(u.eliteExpiresAt) ? u.eliteStartedAt : now.toISOString();
      expiresAt = addMonthsIso(baseStart, durationMonths);
      u.eliteStartedAt = startsAt;
      u.eliteExpiresAt = expiresAt;
    }

    u.points = u.infinitePoints
      ? INFINITE_POINTS_SENTINEL
      : Math.max(0, u.points - quote.finalCost);
    u.plan = tier === 'elite' || !isActiveEliteTenure(u) ? tier : 'elite';
    u.viewPlanMode = 'auto';
    u.lastExpiryReminderFor = '';
    u.updatedAt = now;

    const generatedKeyCode = generateLicenseKeyCode(tier === 'elite' ? 12 : 8);
    store.licenseKeys.unshift({
      id: nextSeq('licenseKeys'),
      keyCode: generatedKeyCode,
      keyType: tier,
      durationMonths,
      sourceType: 'points',
      noRefund: false,
      purchaseCost: quote.finalCost,
      platformFee: quote.platformFee,
      couponCode: quote.appliedCouponCode,
      issuedToUserId: userId,
      issuedToEmail: u.email,
      issuedByUserId: userId,
      activationExpiresAt: expiresAt,
      activatedByUserId: userId,
      activatedAt: now.toISOString(),
      subStartsAt: startsAt,
      subEndsAt: expiresAt,
      cancelledAt: '',
      status: 'active',
      createdAt: now,
    });

    if (!store.planSubscriptions) store.planSubscriptions = [];
    store.planSubscriptions.unshift({
      id: nextSeq('planSubscriptions'),
      userId,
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
      createdAt: now,
    });

    store.pointTransactions.unshift({
      id: nextSeq('pointTransactions'),
      userId,
      amount: -quote.finalCost,
      reason: `${termLabel} (${quote.finalCost} pts incl. ${quote.platformFee} fee)`,
      category: tier === 'elite' ? 'elite_purchase' : 'pro_purchase',
      createdAt: now,
    });
    if (coupon?.id) await incrementCouponUsage(coupon.id);

    localSendSystemMail({
      recipient: u,
      senderLabel: 'Subscriptions',
      subject: `${tierLabel} Plan Purchase Confirmation — ${termLabel}`,
      body: `Hello ${u.displayName},\n\nActive ${
        tier === 'elite' ? '12-Char' : '8-Char'
      } License Key: ${generatedKeyCode}\nPoints Deducted: ${quote.finalCost.toLocaleString()} pts (incl. ${quote.platformFee} non-refundable fee)\nActive Until: ${expiresAt.slice(0, 10)}.`,
      notifTitle: `${isAnnual ? 'Annual' : 'Monthly'} ${tierLabel} Activated`,
      notifMessage: `${tierLabel} (${generatedKeyCode}) active until ${expiresAt.slice(0, 10)} (${quote.finalCost.toLocaleString()} pts).`,
      notifType: 'subscription',
    });
    persistLocalStore();
    return u;
  }
}

export async function purchaseProWithPoints(
  userId: number,
  term: 'monthly' | 'annual' = 'monthly'
) {
  return purchasePlanWithPoints(userId, { tier: 'pro', term });
}

export async function generateProLicenseKey(params: {
  issuedByUserId: number;
  targetEmailOrUsername?: string;
  chargePoints?: boolean;
  term?: 'monthly' | 'annual';
  keyType?: 'pro' | 'elite';
  couponCode?: string;
  sourceType?: 'points' | 'admin_gift' | 'super_grant';
}) {
  const keyType: 'pro' | 'elite' = params.keyType === 'elite' ? 'elite' : 'pro';
  if (keyType === 'elite' && !params.chargePoints) {
    throw new Error('Elite 12-character license keys can only be purchased using points.');
  }
  const isAnnual = params.term === 'annual';
  const durationMonths = isAnnual ? 12 : 1;
  const targetScope: PricingTargetScope = keyType === 'elite' ? 'elite_plan' : 'pro_plan';
  const coupon =
    params.chargePoints && params.couponCode
      ? await resolveValidCouponForScope(params.couponCode, targetScope)
      : null;
  const quote = params.chargePoints
    ? calculatePlanQuote({ tier: keyType, term: isAnnual ? 'annual' : 'monthly', coupon })
    : {
        baseSubtotal: 0,
        platformFee: 0,
        tierDiscountPercent: 0,
        tierDiscountAmount: 0,
        couponDiscount: 0,
        totalBeforeDiscount: 0,
        finalCost: 0,
        appliedCouponCode: '',
      };

  const sourceType = params.sourceType || (params.chargePoints ? 'points' : 'admin_gift');
  const noRefund = !params.chargePoints || sourceType === 'admin_gift';
  const len = keyType === 'elite' ? 12 : 8;
  const tierLabel = keyType === 'elite' ? 'Elite' : 'Pro';
  const now = new Date();
  const activationExpiresAt = addYearsIso(now, 1);

  try {
    const [issuer] = await db
      .select()
      .from(users)
      .where(eq(users.id, params.issuedByUserId))
      .limit(1);
    if (!issuer) throw new Error('Account not found.');

    if (params.chargePoints && !issuer.infinitePoints && issuer.points < quote.finalCost) {
      throw new Error(
        `Insufficient points. Need ${quote.finalCost.toLocaleString()} points to purchase an ${
          isAnnual ? 'Annual' : 'Monthly'
        } ${tierLabel} License Key.`
      );
    }

    let target = issuer;
    if (params.targetEmailOrUsername && params.targetEmailOrUsername.trim()) {
      const raw = params.targetEmailOrUsername.trim();
      const q = raw.toLowerCase().replace(/^@/, '');
      const all = await db.select().from(users);
      const found = all.find(
        (u) =>
          u.email.toLowerCase() === q ||
          u.username.toLowerCase() === q ||
          (u.shortUid && u.shortUid.toUpperCase() === raw.toUpperCase())
      );
      if (!found) {
        throw new Error(`Registered user "${params.targetEmailOrUsername}" not found.`);
      }
      target = found;
    }

    if (params.chargePoints) {
      const nextPts = issuer.infinitePoints
        ? INFINITE_POINTS_SENTINEL
        : Math.max(0, issuer.points - quote.finalCost);
      await db
        .update(users)
        .set({ points: nextPts, updatedAt: now })
        .where(eq(users.id, issuer.id));
      await db.insert(pointTransactions).values({
        userId: issuer.id,
        amount: -quote.finalCost,
        reason: `Purchased ${len}-char ${isAnnual ? 'Annual' : 'Monthly'} ${tierLabel} Key for ${target.email}`,
        category: keyType === 'elite' ? 'elite_key_purchase' : 'pro_key_purchase',
      });
      if (coupon?.id) await incrementCouponUsage(coupon.id);
    }

    const keyCode = generateLicenseKeyCode(len);
    const [createdKey] = await db
      .insert(licenseKeys)
      .values({
        keyCode,
        keyType,
        durationMonths,
        sourceType,
        noRefund,
        purchaseCost: quote.finalCost,
        platformFee: quote.platformFee,
        couponCode: quote.appliedCouponCode,
        issuedToUserId: target.id,
        issuedToEmail: target.email,
        issuedByUserId: issuer.id,
        activationExpiresAt,
        status: 'unused',
      })
      .returning();

    await db.insert(userMessages).values({
      senderId: issuer.id,
      recipientId: target.id,
      senderEmail: issuer.email,
      senderUsername: issuer.username,
      recipientEmail: target.email,
      recipientUsername: target.username,
      visibility: 'direct',
      isAdminMail: issuer.role === 'admin' || issuer.role === 'super',
      recipientSummary: target.username || target.email,
      subject: `Your ASAN-Study_tool ${len}-Character ${tierLabel} License Key (${keyCode})`,
      body: `${tierLabel} License Key: ${keyCode}\nPlan Term: ${
        isAnnual
          ? `Annual ${tierLabel} (11 months + 1 month free)`
          : `Monthly ${tierLabel} (1 month)`
      }\nUse Before: ${activationExpiresAt.slice(0, 10)}${
        noRefund ? '\nPolicy: Gifted Key — No Refund upon cancellation.' : ''
      }\n\nEnter this key in Subscriptions and Plans -> Activate License Key.`,
    });

    await db.insert(notifications).values({
      userId: target.id,
      senderId: issuer.id,
      senderLabel: issuer.role === 'admin' || issuer.role === 'super' ? 'Admin Licensing' : 'Subscriptions',
      title: `${tierLabel} License Key Sent (${keyCode})`,
      message: `Check Tool Mail for your ${len}-character ${tierLabel} key ${keyCode}.`,
      type: 'license',
    });

    return { key: createdKey, recipientEmail: target.email };
  } catch (error) {
    if (!isDbUnavailableError(error)) {
      throw error instanceof Error ? error : new Error('Failed to generate license key.');
    }
    const store = getLocalStore();
    const issuer = store.users.find((u) => u.id === params.issuedByUserId);
    if (!issuer) throw new Error('Account not found.');
    if (params.chargePoints && !issuer.infinitePoints && issuer.points < quote.finalCost) {
      throw new Error(
        `Insufficient points. Need ${quote.finalCost.toLocaleString()} points to purchase an ${
          isAnnual ? 'Annual' : 'Monthly'
        } ${tierLabel} License Key.`
      );
    }

    let target = issuer;
    if (params.targetEmailOrUsername && params.targetEmailOrUsername.trim()) {
      const raw = params.targetEmailOrUsername.trim();
      const q = raw.toLowerCase().replace(/^@/, '');
      const found = store.users.find(
        (u) =>
          u.email.toLowerCase() === q ||
          u.username.toLowerCase() === q ||
          (u.shortUid && u.shortUid.toUpperCase() === raw.toUpperCase())
      );
      if (!found) {
        throw new Error(`Registered user "${params.targetEmailOrUsername}" not found.`);
      }
      target = found;
    }

    if (params.chargePoints) {
      localAwardPoints(
        issuer.id,
        -quote.finalCost,
        `Purchased ${len}-char ${isAnnual ? 'Annual' : 'Monthly'} ${tierLabel} Key for ${target.email}`,
        keyType === 'elite' ? 'elite_key_purchase' : 'pro_key_purchase'
      );
      if (coupon?.id) await incrementCouponUsage(coupon.id);
    }

    const createdKey = localIssueProKeyForUser({
      targetUser: target,
      issuedByUserId: issuer.id,
      subject: `Your ASAN-Study_tool ${len}-Character ${tierLabel} License Key (@${target.username})`,
      introText: `Your ASAN-Study_tool ${
        isAnnual ? 'Annual (11 months + 1 free)' : 'Monthly (1 month)'
      } ${tierLabel} License Key has been issued.`,
      durationMonths,
      isAdminMail: issuer.role === 'admin' || issuer.role === 'super',
      keyType,
      sourceType,
      noRefund,
      purchaseCost: quote.finalCost,
      platformFee: quote.platformFee,
      couponCode: quote.appliedCouponCode,
    });
    return { key: createdKey, recipientEmail: target.email };
  }
}

export async function redeemLicenseKey(
  userId: number,
  rawKeyCode: string,
  proHandling?: 'keep' | 'cancel'
) {
  const keyCode = rawKeyCode.trim().toUpperCase();
  if (keyCode.length !== 8 && keyCode.length !== 12) {
    throw new Error('License keys must be 8 characters (Pro) or 12 characters (Elite).');
  }
  const now = new Date();

  try {
    const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!u) throw new Error('User not found.');

    if (keyCode === CONSTANT_ADMIN_LICENSE_KEY) {
      if (!u.adminAuthorized && u.email.toLowerCase() !== ADMIN_OWNER_EMAIL) {
        throw new Error(
          'Admin access is strictly hand-selected by the workspace owner. Public Admin claims are disabled.'
        );
      }
      const [updated] = await db
        .update(users)
        .set({ role: 'admin', adminAuthorized: true, updatedAt: now })
        .where(eq(users.id, userId))
        .returning();
      const refreshed = await getOrCreateUser(updated.uid, updated.email, updated.displayName, updated.photoUrl);
      return { user: refreshed, kind: 'admin' as const, message: 'Admin responsibility activated.' };
    }

    const [keyRow] = await db
      .select()
      .from(licenseKeys)
      .where(eq(licenseKeys.keyCode, keyCode))
      .limit(1);
    if (!keyRow) throw new Error(`Invalid ${keyCode.length}-character license key.`);
    if (keyRow.status !== 'unused' || keyRow.activatedByUserId != null) {
      throw new Error(
        `This license key has already been used (${keyRow.status}) and cannot be activated by another account.`
      );
    }
    if (
      keyRow.sourceType === 'admin_gift' &&
      keyRow.issuedToUserId &&
      keyRow.issuedToUserId !== userId
    ) {
      throw new Error('This gifted Pro activation key is locked to the recipient it was mailed to.');
    }
    if (new Date(keyRow.activationExpiresAt).getTime() < now.getTime()) {
      await db.update(licenseKeys).set({ status: 'expired' }).where(eq(licenseKeys.id, keyRow.id));
      throw new Error('This license key expired before activation.');
    }

    const tier: 'pro' | 'elite' = keyRow.keyType === 'elite' || keyCode.length === 12 ? 'elite' : 'pro';
    const months = keyRow.durationMonths === 12 ? 12 : 1;
    const hasActivePro = isActiveProTenure(u);
    if (tier === 'elite' && hasActivePro && !proHandling) {
      const err = new Error(
        'Elite membership includes all Pro features. Choose whether to keep your existing Pro tenure alongside Elite or cancel Pro.'
      ) as Error & { code?: string; proExpiresAt?: string };
      err.code = 'PRO_OVERLAP_CHOICE_REQUIRED';
      err.proExpiresAt = u.proExpiresAt || '';
      throw err;
    }

    const extraClearPro: Partial<typeof users.$inferInsert> = {};
    if (tier === 'elite' && hasActivePro && proHandling === 'cancel') {
      extraClearPro.proStartedAt = '';
      extraClearPro.proExpiresAt = '';
      extraClearPro.activeProGifted = false;
      const subs = await db
        .select()
        .from(planSubscriptions)
        .where(eq(planSubscriptions.userId, userId));
      for (const s of subs) {
        if (s.tier === 'pro' && s.status === 'active') {
          await db
            .update(planSubscriptions)
            .set({ status: 'cancelled', cancelledAt: now.toISOString() })
            .where(eq(planSubscriptions.id, s.id));
        }
      }
      const selfKeys = await db
        .select()
        .from(licenseKeys)
        .where(eq(licenseKeys.activatedByUserId, userId));
      for (const k of selfKeys) {
        if (k.keyType === 'pro' && k.status === 'active' && k.id !== keyRow.id) {
          await db
            .update(licenseKeys)
            .set({ status: 'cancelled', cancelledAt: now.toISOString() })
            .where(eq(licenseKeys.id, k.id));
        }
      }
    }

    let subStartsAt = now.toISOString();
    let subEndsAt = addMonthsIso(now, months);
    if (tier === 'pro') {
      const baseStart =
        u.proExpiresAt && new Date(u.proExpiresAt) > now ? new Date(u.proExpiresAt) : now;
      subStartsAt = u.proStartedAt && isValidFutureIso(u.proExpiresAt) ? u.proStartedAt : now.toISOString();
      subEndsAt = addMonthsIso(baseStart, months);
    } else {
      const baseStart =
        u.eliteExpiresAt && new Date(u.eliteExpiresAt) > now ? new Date(u.eliteExpiresAt) : now;
      subStartsAt =
        u.eliteStartedAt && isValidFutureIso(u.eliteExpiresAt) ? u.eliteStartedAt : now.toISOString();
      subEndsAt = addMonthsIso(baseStart, months);
    }

    await db
      .update(licenseKeys)
      .set({
        status: 'active',
        activatedByUserId: userId,
        activatedAt: now.toISOString(),
        subStartsAt,
        subEndsAt,
      })
      .where(eq(licenseKeys.id, keyRow.id));

    const isNoRefundGift = Boolean(keyRow.noRefund || keyRow.sourceType === 'admin_gift');
    const [updated] = await db
      .update(users)
      .set({
        plan: tier === 'elite' || !isActiveEliteTenure(u) ? tier : 'elite',
        viewPlanMode: 'auto',
        ...(tier === 'pro'
          ? {
              proStartedAt: subStartsAt,
              proExpiresAt: subEndsAt,
              activeProGifted: isNoRefundGift,
            }
          : {
              eliteStartedAt: subStartsAt,
              eliteExpiresAt: subEndsAt,
            }),
        ...extraClearPro,
        lastExpiryReminderFor: '',
        updatedAt: now,
      })
      .where(eq(users.id, userId))
      .returning();

    await db.insert(planSubscriptions).values({
      userId,
      tier,
      term: months === 12 ? 'annual' : 'monthly',
      sourceType: isNoRefundGift ? 'admin_gift' : 'key',
      keyCode,
      noRefund: isNoRefundGift,
      baseCost: Math.max(0, (keyRow.purchaseCost || 0) - (keyRow.platformFee || 0)),
      platformFee: keyRow.platformFee || 0,
      couponCode: keyRow.couponCode || '',
      totalCost: keyRow.purchaseCost || 0,
      status: 'active',
      startedAt: subStartsAt,
      expiresAt: subEndsAt,
      cancelledAt: '',
      refundAmount: 0,
    });

    const tierLabel = tier === 'elite' ? 'Elite' : 'Pro';
    await db.insert(userMessages).values({
      senderId: userId,
      recipientId: userId,
      senderEmail: ADMIN_OWNER_EMAIL,
      senderUsername: 'asan_billing',
      recipientEmail: u.email,
      recipientUsername: u.username,
      visibility: 'direct',
      isAdminMail: true,
      recipientSummary: `@${u.username}`,
      subject: `${tierLabel} License Activated (${keyCode})`,
      body: `Your ${keyCode.length}-character ${tierLabel} License Key ${keyCode} (${
        months === 12 ? 'Annual 12-month term' : 'Monthly 1-month term'
      }) is active from ${subStartsAt} until ${subEndsAt}.${
        isNoRefundGift ? '\n\nPolicy Note: This was an Admin-gifted plan (No Refund on cancellation).' : ''
      }`,
    });
    await db.insert(notifications).values({
      userId,
      senderLabel: 'Subscriptions',
      title: `License ${keyCode} Activated`,
      message: `${tierLabel} Plan active from ${subStartsAt.slice(0, 10)} to ${subEndsAt.slice(0, 10)}.`,
      type: 'subscription',
    });

    return {
      user: updated,
      kind: tier,
      message: `${tierLabel} plan activated until ${subEndsAt.slice(0, 10)}.`,
    };
  } catch (error) {
    if (!isDbUnavailableError(error)) {
      throw error instanceof Error ? error : new Error('Failed to redeem key.');
    }
    const store = getLocalStore();
    const u = store.users.find((x) => x.id === userId);
    if (!u) throw new Error('User not found.');

    if (keyCode === CONSTANT_ADMIN_LICENSE_KEY) {
      if (!u.adminAuthorized && u.email.toLowerCase() !== ADMIN_OWNER_EMAIL) {
        throw new Error(
          'Admin access is strictly hand-selected by the workspace owner. Public Admin claims are disabled.'
        );
      }
      u.role = 'admin';
      u.adminAuthorized = true;
      u.updatedAt = now;
      persistLocalStore();
      const refreshed = localMaintainLifecycle(u);
      return { user: refreshed, kind: 'admin' as const, message: 'Admin responsibility activated.' };
    }

    const keyRow = store.licenseKeys.find((k) => k.keyCode === keyCode);
    if (!keyRow) throw new Error(`Invalid ${keyCode.length}-character license key.`);
    if (keyRow.status !== 'unused' || keyRow.activatedByUserId != null) {
      throw new Error(
        `This license key has already been used (${keyRow.status}) and cannot be activated by another account.`
      );
    }
    if (
      keyRow.sourceType === 'admin_gift' &&
      keyRow.issuedToUserId &&
      keyRow.issuedToUserId !== userId
    ) {
      throw new Error('This gifted Pro activation key is locked to the recipient it was mailed to.');
    }
    if (new Date(keyRow.activationExpiresAt).getTime() < now.getTime()) {
      keyRow.status = 'expired';
      persistLocalStore();
      throw new Error('This license key expired before activation.');
    }

    const tier: 'pro' | 'elite' = keyRow.keyType === 'elite' || keyCode.length === 12 ? 'elite' : 'pro';
    const months = keyRow.durationMonths === 12 ? 12 : 1;
    const hasActivePro = isActiveProTenure(u);
    if (tier === 'elite' && hasActivePro && !proHandling) {
      const err = new Error(
        'Elite membership includes all Pro features. Choose whether to keep your existing Pro tenure alongside Elite or cancel Pro.'
      ) as Error & { code?: string; proExpiresAt?: string };
      err.code = 'PRO_OVERLAP_CHOICE_REQUIRED';
      err.proExpiresAt = u.proExpiresAt || '';
      throw err;
    }

    if (tier === 'elite' && hasActivePro && proHandling === 'cancel') {
      u.proStartedAt = '';
      u.proExpiresAt = '';
      u.activeProGifted = false;
      (store.planSubscriptions || []).forEach((s) => {
        if (s.userId === userId && s.tier === 'pro' && s.status === 'active') {
          s.status = 'cancelled';
          s.cancelledAt = now.toISOString();
        }
      });
      store.licenseKeys.forEach((k) => {
        if (k.activatedByUserId === userId && k.keyType === 'pro' && k.status === 'active' && k.id !== keyRow.id) {
          k.status = 'cancelled';
          k.cancelledAt = now.toISOString();
        }
      });
    }

    let subStartsAt = now.toISOString();
    let subEndsAt = addMonthsIso(now, months);
    const isNoRefundGift = Boolean(keyRow.noRefund || keyRow.sourceType === 'admin_gift');
    if (tier === 'pro') {
      const baseStart =
        u.proExpiresAt && new Date(u.proExpiresAt) > now ? new Date(u.proExpiresAt) : now;
      subStartsAt = u.proStartedAt && isValidFutureIso(u.proExpiresAt) ? u.proStartedAt : now.toISOString();
      subEndsAt = addMonthsIso(baseStart, months);
      u.proStartedAt = subStartsAt;
      u.proExpiresAt = subEndsAt;
      u.activeProGifted = isNoRefundGift;
    } else {
      const baseStart =
        u.eliteExpiresAt && new Date(u.eliteExpiresAt) > now ? new Date(u.eliteExpiresAt) : now;
      subStartsAt =
        u.eliteStartedAt && isValidFutureIso(u.eliteExpiresAt) ? u.eliteStartedAt : now.toISOString();
      subEndsAt = addMonthsIso(baseStart, months);
      u.eliteStartedAt = subStartsAt;
      u.eliteExpiresAt = subEndsAt;
    }

    keyRow.status = 'active';
    keyRow.activatedByUserId = userId;
    keyRow.activatedAt = now.toISOString();
    keyRow.subStartsAt = subStartsAt;
    keyRow.subEndsAt = subEndsAt;

    u.plan = tier === 'elite' || !isActiveEliteTenure(u) ? tier : 'elite';
    u.viewPlanMode = 'auto';
    u.lastExpiryReminderFor = '';
    u.updatedAt = now;

    if (!store.planSubscriptions) store.planSubscriptions = [];
    store.planSubscriptions.unshift({
      id: nextSeq('planSubscriptions'),
      userId,
      tier,
      term: months === 12 ? 'annual' : 'monthly',
      sourceType: isNoRefundGift ? 'admin_gift' : 'key',
      keyCode,
      noRefund: isNoRefundGift,
      baseCost: Math.max(0, (keyRow.purchaseCost || 0) - (keyRow.platformFee || 0)),
      platformFee: keyRow.platformFee || 0,
      couponCode: keyRow.couponCode || '',
      totalCost: keyRow.purchaseCost || 0,
      status: 'active',
      startedAt: subStartsAt,
      expiresAt: subEndsAt,
      cancelledAt: '',
      refundAmount: 0,
      createdAt: now,
    });

    const tierLabel = tier === 'elite' ? 'Elite' : 'Pro';
    localSendSystemMail({
      recipient: u,
      senderLabel: 'Subscriptions',
      subject: `${tierLabel} License Activated (${keyCode})`,
      body: `Your ${keyCode.length}-character ${tierLabel} License Key ${keyCode} is active until ${subEndsAt.slice(0, 10)}.`,
      notifTitle: `License ${keyCode} Activated`,
      notifMessage: `${tierLabel} Plan active until ${subEndsAt.slice(0, 10)}.`,
      notifType: 'subscription',
    });
    persistLocalStore();

    return {
      user: u,
      kind: tier,
      message: `${tierLabel} plan activated until ${subEndsAt.slice(0, 10)}.`,
    };
  }
}

export async function getUserLicenseKeys(userId: number, email: string) {
  await ensureActivePlanHasLicenseKey(userId);
  try {
    return await db
      .select()
      .from(licenseKeys)
      .where(
        or(
          eq(licenseKeys.issuedToUserId, userId),
          eq(licenseKeys.activatedByUserId, userId),
          eq(licenseKeys.issuedByUserId, userId),
          eq(licenseKeys.issuedToEmail, email)
        )
      )
      .orderBy(desc(licenseKeys.createdAt));
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    return getLocalStore().licenseKeys.filter(
      (k) =>
        k.issuedToUserId === userId ||
        k.activatedByUserId === userId ||
        k.issuedByUserId === userId ||
        k.issuedToEmail.toLowerCase() === email.toLowerCase()
    );
  }
}

export async function requestContributorRole(userId: number, note?: string) {
  const cleanNote = (note || '').trim().slice(0, 800);
  try {
    const [existing] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!existing) throw new Error('User not found.');
    if (existing.contributorApproved) {
      throw new Error('Your account is already an approved Contributor.');
    }
    if (existing.contributorRequested) {
      throw new Error('Your Contributor approval request is already pending Admin review.');
    }

    const [updated] = await db
      .update(users)
      .set({ contributorRequested: true, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();

    if (updated) {
      const allUsers = await db.select().from(users);
      const admins = allUsers.filter(
        (a) =>
          a.role === 'super' ||
          a.role === 'admin' ||
          a.email.toLowerCase() === ADMIN_OWNER_EMAIL
      );
      const subject = `Contributor Tag Request from @${updated.username} (${updated.shortUid})`;
      const body = `User ${updated.displayName} (@${updated.username}, UID: ${updated.shortUid}, Email: ${updated.email}) has requested the Contributor tag.\n\n${
        cleanNote ? `Applicant Note:\n${cleanNote}\n\n` : ''
      }Open Admin Console -> Contributor Oversight to Approve or Pause.`;

      for (const adm of admins) {
        await db.insert(userMessages).values({
          senderId: updated.id,
          recipientId: adm.id,
          senderEmail: updated.email,
          senderUsername: updated.username,
          recipientEmail: adm.email,
          recipientUsername: adm.username,
          visibility: 'direct',
          isAdminMail: false,
          recipientSummary: `@${adm.username}`,
          subject,
          body,
        });
        await db.insert(notifications).values({
          userId: adm.id,
          senderId: updated.id,
          senderLabel: `@${updated.username}`,
          title: `Contributor Request: @${updated.username}`,
          message: cleanNote || `${updated.displayName} requested Contributor tag approval.`,
          type: 'contributor_request',
        });
      }
    }
    return updated;
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    const store = getLocalStore();
    const u = store.users.find((x) => x.id === userId);
    if (!u) throw new Error('User not found.');
    if (u.contributorApproved) {
      throw new Error('Your account is already an approved Contributor.');
    }
    if (u.contributorRequested) {
      throw new Error('Your Contributor approval request is already pending Admin review.');
    }
    u.contributorRequested = true;
    u.updatedAt = new Date();

    const admins = store.users.filter(
      (a) =>
        a.role === 'super' ||
        a.role === 'admin' ||
        a.email.toLowerCase() === ADMIN_OWNER_EMAIL
    );
    const subject = `Contributor Tag Request from @${u.username} (${u.shortUid})`;
    const body = `User ${u.displayName} (@${u.username}, UID: ${u.shortUid}, Email: ${u.email}) has requested the Contributor tag.\n\n${
      cleanNote ? `Applicant Note:\n${cleanNote}\n\n` : ''
    }Open Admin Console -> Contributor Oversight to Approve or Pause.`;

    for (const adm of admins) {
      store.userMessages.unshift({
        id: nextSeq('userMessages'),
        senderId: u.id,
        recipientId: adm.id,
        senderEmail: u.email,
        senderUsername: u.username,
        recipientEmail: adm.email,
        recipientUsername: adm.username,
        visibility: 'direct',
        isAdminMail: false,
        recipientSummary: `@${adm.username}`,
        subject,
        body,
        attachmentTitle: '',
        attachmentNoteId: null,
        isRead: false,
        createdAt: new Date(),
      });
      localPushNotification({
        userId: adm.id,
        senderId: u.id,
        senderLabel: `@${u.username}`,
        title: `Contributor Request: @${u.username}`,
        message: cleanNote || `${u.displayName} requested Contributor tag approval.`,
        type: 'contributor_request',
      });
    }

    persistLocalStore();
    return u;
  }
}

export async function setContributorStatus(
  targetUserId: number,
  opts: { approve: boolean; role?: 'user' | 'contributor' }
) {
  const nextRole = opts.role || (opts.approve ? 'contributor' : 'user');
  const weeklyPts = await getContributorWeeklyPoints();
  try {
    const [target] = await db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
    if (!target) throw new Error('User not found.');
    const preserveElevated = target.role === 'admin' || target.role === 'super';
    const [updated] = await db
      .update(users)
      .set({
        role: preserveElevated ? target.role : nextRole,
        contributorApproved: opts.approve,
        contributorRequested: false,
        updatedAt: new Date(),
      })
      .where(eq(users.id, targetUserId))
      .returning();
    if (updated) {
      await db.insert(userMessages).values({
        senderId: targetUserId,
        recipientId: targetUserId,
        senderEmail: ADMIN_OWNER_EMAIL,
        senderUsername: 'asan_admin',
        recipientEmail: updated.email,
        recipientUsername: updated.username,
        visibility: 'direct',
        isAdminMail: true,
        recipientSummary: `@${updated.username}`,
        subject: opts.approve
          ? 'Contributor Tag Approved — Welcome to ASAN Contributors!'
          : 'Contributor Tag Paused by Admin',
        body: opts.approve
          ? `Hello ${updated.displayName},\n\nAn ASAN-Study_tool Admin has approved your Contributor tag.\nYou now receive:\n- Access to Contributors' Console & Study Material Notes repository (up to 500 MB per upload)\n- Weekly +${weeklyPts} points every Sunday while approved\n- Red contributor ring highlight & public Contributors credit.`
          : `Hello ${updated.displayName},\n\nYour Contributor status has been paused by an Admin. Your uploaded materials remain safe.`,
      });
      await db.insert(notifications).values({
        userId: targetUserId,
        senderLabel: 'Admin Oversight',
        title: opts.approve
          ? `Contributor Access Approved (+${weeklyPts} pts/week)`
          : 'Contributor Status Updated',
        message: opts.approve
          ? `Confirmation sent to Tool Mail. You now receive ${weeklyPts} pts every Sunday while approved.`
          : 'Your contributor stipend or access has been paused by an Admin.',
        type: 'contributor',
      });
    }
    return updated;
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    const store = getLocalStore();
    const u = store.users.find((x) => x.id === targetUserId);
    if (!u) throw new Error('User not found.');
    if (u.role !== 'admin' && u.role !== 'super') {
      u.role = nextRole;
    }
    u.contributorApproved = opts.approve;
    u.contributorRequested = false;
    u.updatedAt = new Date();
    localSendSystemMail({
      recipient: u,
      senderLabel: 'Admin Oversight',
      subject: opts.approve
        ? 'Contributor Tag Approved — Welcome to ASAN Contributors!'
        : 'Contributor Tag Paused by Admin',
      body: opts.approve
        ? `Hello ${u.displayName},\n\nAn ASAN-Study_tool Admin has approved your Contributor tag.\nYou now receive:\n- Access to Contributors' Console & Study Material Notes repository\n- Weekly +${weeklyPts} points every Sunday while approved\n- Red contributor glow & public Contributors credit.`
        : `Hello ${u.displayName},\n\nYour Contributor status has been paused by an Admin.`,
      notifTitle: opts.approve
        ? `Contributor Access Approved (+${weeklyPts} pts/week)`
        : 'Contributor Status Updated',
      notifMessage: opts.approve
        ? `Confirmation sent to Tool Mail. You now receive ${weeklyPts} pts every Sunday while approved.`
        : 'Your contributor stipend or access has been paused by an Admin.',
      notifType: 'contributor',
    });
    persistLocalStore();
    return u;
  }
}

export async function authorizeAdminEmail(targetEmail: string, authorize: boolean) {
  const clean = targetEmail.trim().toLowerCase();
  try {
    const all = await db.select().from(users);
    const target = all.find(
      (u) =>
        u.email.toLowerCase() === clean ||
        u.username.toLowerCase() === clean.replace(/^@/, '') ||
        (u.shortUid && u.shortUid.toUpperCase() === clean.toUpperCase())
    );
    if (!target) throw new Error(`No registered account found for ${targetEmail}.`);
    if (target.email.toLowerCase() === ADMIN_OWNER_EMAIL && !authorize) {
      throw new Error('Cannot revoke Super Admin privileges from the workspace owner.');
    }
    const nextRole =
      target.email.toLowerCase() === ADMIN_OWNER_EMAIL
        ? 'super'
        : authorize
          ? 'admin'
          : target.contributorApproved
            ? 'contributor'
            : 'user';
    const [updated] = await db
      .update(users)
      .set({
        adminAuthorized: authorize,
        role: nextRole,
        updatedAt: new Date(),
      })
      .where(eq(users.id, target.id))
      .returning();

    await db.insert(userMessages).values({
      senderId: updated.id,
      recipientId: updated.id,
      senderEmail: ADMIN_OWNER_EMAIL,
      senderUsername: 'asan_admin',
      recipientEmail: updated.email,
      recipientUsername: updated.username,
      visibility: 'direct',
      isAdminMail: true,
      recipientSummary: `@${updated.username}`,
      subject: authorize
        ? 'Admin Tag Authorized — ASAN-Study_tool Administration'
        : 'Admin Tag Revoked',
      body: authorize
        ? `Hello ${updated.displayName},\n\nYou have been hand-selected and authorized as an ASAN-Study_tool Admin.\nBenefits & Duties:\n- Constant Admin License Key access\n- Server Storage (5 GB) & Member Directory oversight\n- +150 points every Sunday + complimentary 8-char Pro key.`
        : `Hello ${updated.displayName},\n\nYour Admin tag has been revoked by the workspace owner.`,
    });
    await db.insert(notifications).values({
      userId: updated.id,
      senderLabel: 'Admin Oversight',
      title: authorize ? 'Admin Tag Authorized' : 'Admin Tag Revoked',
      message: authorize
        ? 'Admin responsibility confirmation sent to Tool Mail.'
        : 'Admin access removed for your account.',
      type: 'admin',
    });

    return await getOrCreateUser(updated.uid, updated.email, updated.displayName, updated.photoUrl);
  } catch (error) {
    if (!isDbUnavailableError(error)) {
      throw error instanceof Error ? error : new Error('Failed to authorize admin.');
    }
    const store = getLocalStore();
    const target = store.users.find(
      (u) =>
        u.email.toLowerCase() === clean ||
        u.username.toLowerCase() === clean.replace(/^@/, '') ||
        (u.shortUid && u.shortUid.toUpperCase() === clean.toUpperCase())
    );
    if (!target) throw new Error(`No registered account found for ${targetEmail}.`);
    if (target.email.toLowerCase() === ADMIN_OWNER_EMAIL && !authorize) {
      throw new Error('Cannot revoke Super Admin privileges from the workspace owner.');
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
    target.updatedAt = new Date();
    localSendSystemMail({
      recipient: target,
      senderLabel: 'Admin Oversight',
      subject: authorize
        ? 'Admin Tag Authorized — ASAN-Study_tool Administration'
        : 'Admin Tag Revoked',
      body: authorize
        ? `Hello ${target.displayName},\n\nYou have been authorized as an ASAN-Study_tool Admin with +150 pts/week every Sunday and Admin Console access.`
        : `Hello ${target.displayName},\n\nYour Admin tag has been revoked by the workspace owner.`,
      notifTitle: authorize ? 'Admin Tag Authorized' : 'Admin Tag Revoked',
      notifMessage: authorize
        ? 'Admin responsibility confirmation sent to Tool Mail.'
        : 'Admin access removed for your account.',
      notifType: 'admin',
    });
    persistLocalStore();
    return localMaintainLifecycle(target);
  }
}

export async function listAllUsersForAdmin() {
  try {
    const rows = await db.select().from(users).orderBy(desc(users.createdAt));
    return rows.map((u) => decryptUserRow(u));
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    const store = getLocalStore();
    const taken = new Set(store.users.map((x) => x.shortUid).filter(Boolean));
    let changed = false;
    store.users.forEach((u) => {
      if (!u.shortUid || u.shortUid.length !== 5) {
        u.shortUid = generate5CharUid(taken);
        taken.add(u.shortUid);
        changed = true;
      }
    });
    if (changed) persistLocalStore();
    return [...store.users].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
}

export async function getUserById(userId: number) {
  try {
    const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    return u ? decryptUserRow(u) : null;
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    if (isPostgresConfigured()) {
      const dbErr = new Error(
        'Database is waking up or temporarily unreachable. Please wait until connected.'
      ) as Error & { code?: string };
      dbErr.code = 'DB_CONNECTING';
      throw dbErr;
    }
    return getLocalStore().users.find((u) => u.id === userId) || null;
  }
}

// --- NON-GOOGLE PASSWORD AUTHENTICATION ---
export async function registerPasswordUser(params: {
  email: string;
  password: string;
  displayName?: string;
}) {
  const email = params.email.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  if (!params.password || params.password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const passwordHash = hashPassword(params.password);
  const displayName = (params.displayName || '').trim() || email.split('@')[0] || 'Student';
  const isOwner = email === ADMIN_OWNER_EMAIL;
  const uid = `pwd_${crypto.createHash('sha256').update(email).digest('hex').slice(0, 20)}`;
  const now = new Date();

  try {
    const existing = await db.select().from(users);
    const match = existing.find((u) => u.email.toLowerCase() === email);
    if (match) {
      throw new Error(
        'An account with this email already exists. Sign in with your password or set a password from your signed-in account.'
      );
    }

    const base = sanitizeUsernameBase(email, displayName);
    const taken = new Set(existing.map((u) => u.username.toLowerCase()));
    const takenUids = new Set(existing.map((u) => u.shortUid).filter(Boolean));
    let candidate = base;
    let suffix = 1;
    while (taken.has(candidate)) {
      candidate = `${base}${suffix++}`;
    }
    const shortUid = generate5CharUid(takenUids);

    const [created] = await db
      .insert(users)
      .values({
        uid,
        shortUid,
        email,
        displayName: encryptText(displayName),
        username: candidate,
        photoUrl: '',
        spectraUrl: encryptText('https://www.khanacademy.org'),
        plan: 'basic',
        viewPlanMode: 'auto',
        role: isOwner ? 'super' : 'user',
        passwordHash,
        authMode: 'password',
        points: 500,
        adminAuthorized: isOwner,
      })
      .returning();

    await db.insert(pointTransactions).values({
      userId: created.id,
      amount: 500,
      reason: 'Welcome Bonus (Initial Password Account Balance)',
      category: 'initial',
    });

    const [starterNotebook] = await db
      .insert(notebooks)
      .values({
        userId: created.id,
        title: encryptText('Academic Study Notebook'),
        subject: encryptText('General Studies'),
        color: '#2563EB',
      })
      .returning();

    if (starterNotebook) {
      const starterPages = [
        {
          id: 'page-1',
          pageNumber: 1,
          title: 'Page 1 — A4 Structured Notes',
          blocks: [
            {
              id: 'b-1',
              type: 'heading' as const,
              content: 'Welcome to ASAN-Study_tool (Standard Password Account)',
              fontSize: 16,
            },
            {
              id: 'b-2',
              type: 'text' as const,
              content:
                'Your workspace is active without Google OAuth or Drive permissions. All A4 notes, PDF exports, tasks, calendar events, and Tool Mail work privately here.',
              fontSize: 10,
            },
          ],
        },
      ];
      await db.insert(notePages).values({
        notebookId: starterNotebook.id,
        userId: created.id,
        sectionName: encryptText('Quick Start'),
        title: encryptText('A4 Study Document Guide'),
        pagesData: encryptJsonBox(starterPages) as unknown as typeof starterPages,
      });
    }

    return await getOrCreateUser(created.uid, created.email, displayName, '');
  } catch (error) {
    if (!isDbUnavailableError(error)) {
      throw error instanceof Error ? error : new Error('Registration failed.');
    }
    const store = getLocalStore();
    if (store.users.some((u) => u.email.toLowerCase() === email)) {
      throw new Error(
        'An account with this email already exists. Sign in with your password or set a password from your signed-in account.'
      );
    }
    const base = sanitizeUsernameBase(email, displayName);
    const taken = new Set(store.users.map((u) => u.username.toLowerCase()));
    const takenUids = new Set(store.users.map((u) => u.shortUid).filter(Boolean));
    let candidate = base;
    let suffix = 1;
    while (taken.has(candidate)) {
      candidate = `${base}${suffix++}`;
    }
    const shortUid = generate5CharUid(takenUids);
    const userId = nextSeq('users');
    const created: StoreUser = {
      id: userId,
      uid,
      shortUid,
      email,
      displayName,
      username: candidate,
      photoUrl: '',
      plan: 'basic',
      viewPlanMode: 'auto',
      role: isOwner ? 'super' : 'user',
      passwordHash,
      authMode: 'password',
      points: 500,
      infinitePoints: false,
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
      adminAuthorized: isOwner,
      adminFirstGiftClaimed: false,
      lastWeeklyGrantWeek: '',
      spectraUrl: 'https://www.khanacademy.org',
      driveFolderId: '',
      scheduleSheetId: '',
      workspacePermissions: '',
      createdAt: now,
      updatedAt: now,
    };
    store.users.push(created);
    store.pointTransactions.unshift({
      id: nextSeq('pointTransactions'),
      userId,
      amount: 500,
      reason: 'Welcome Bonus (Initial Password Account Balance)',
      category: 'initial',
      createdAt: now,
    });
    const nbId = nextSeq('notebooks');
    store.notebooks.push({
      id: nbId,
      userId,
      title: 'Academic Study Notebook',
      subject: 'General Studies',
      color: '#2563EB',
      createdAt: now,
      updatedAt: now,
    });
    store.notePages.push({
      id: nextSeq('notePages'),
      notebookId: nbId,
      userId,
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
                'Your workspace is active without Google OAuth or Drive permissions. All A4 notes, PDF exports, tasks, calendar events, and Tool Mail work privately here.',
              fontSize: 10,
            },
          ],
        },
      ],
      createdAt: now,
      updatedAt: now,
    });
    persistLocalStore();
    return localMaintainLifecycle(created);
  }
}

export async function loginPasswordUser(identifier: string, password: string) {
  const clean = identifier.trim().toLowerCase().replace(/^@/, '');
  if (!clean || !password) {
    throw new Error('Email/username and password are required.');
  }

  // Developer testing login backed by server-side DEV_TEST_PASSWORD secret (or 'dev123' fallback when unset).
  // Uses a real DB row with role: 'user' so study endpoints stay connected to PostgreSQL/localStore while production admin routes stay locked.
  const isDevIdentifier =
    clean === 'developer_test' || clean === 'dev-1' || clean === 'dev@asan-study.local';
  const devSecret = (process.env.DEV_TEST_PASSWORD || 'dev123').trim();
  if (isDevIdentifier) {
    if (!timingSafeEqualStrings(password, devSecret)) {
      throw new Error('Incorrect password.');
    }
    const ensured = await getOrCreateUser('dev_test_1', 'dev@asan-study.local', 'TEST', '');
    try {
      const [updated] = await db
        .update(users)
        .set({
          shortUid: 'DEV-1',
          username: 'developer_test',
          displayName: 'TEST',
          role: 'user',
          adminAuthorized: false,
          authMode: 'password',
          points: INFINITE_POINTS_SENTINEL,
          infinitePoints: true,
          updatedAt: new Date(),
        })
        .where(eq(users.id, ensured.id))
        .returning();
      return decryptUserRow(updated || ensured);
    } catch (err) {
      if (!isDbUnavailableError(err)) throw err;
      const store = getLocalStore();
      const target = store.users.find((u) => u.id === ensured.id || u.uid === 'dev_test_1');
      if (target) {
        target.shortUid = 'DEV-1';
        target.username = 'developer_test';
        target.displayName = 'TEST';
        target.role = 'user';
        target.adminAuthorized = false;
        target.authMode = 'password';
        target.points = INFINITE_POINTS_SENTINEL;
        target.infinitePoints = true;
        target.updatedAt = new Date();
        persistLocalStore();
        return localMaintainLifecycle(target);
      }
      return ensured;
    }
  }

  try {
    const all = await db.select().from(users);
    const user = all.find(
      (u) =>
        u.email.toLowerCase() === clean ||
        u.username.toLowerCase() === clean ||
        (u.shortUid && u.shortUid.toLowerCase() === clean)
    );
    if (!user) throw new Error('Account not found.');
    if (!user.passwordHash) {
      throw new Error(
        'This account was created via Google Sign-In and does not have a password yet. Sign in with Google once and set a password in Settings.'
      );
    }
    if (!verifyPassword(password, user.passwordHash)) {
      throw new Error('Incorrect password.');
    }
    const dec = decryptUserRow(user);
    return await getOrCreateUser(dec.uid, dec.email, dec.displayName, dec.photoUrl);
  } catch (error) {
    if (!isDbUnavailableError(error)) {
      throw error instanceof Error ? error : new Error('Password login failed.');
    }
    const store = getLocalStore();
    const user = store.users.find(
      (u) =>
        u.email.toLowerCase() === clean ||
        u.username.toLowerCase() === clean ||
        (u.shortUid && u.shortUid.toLowerCase() === clean)
    );
    if (!user) throw new Error('Account not found.');
    if (!user.passwordHash) {
      throw new Error(
        'This account was created via Google Sign-In and does not have a password yet. Sign in with Google once and set a password in Settings.'
      );
    }
    if (!verifyPassword(password, user.passwordHash)) {
      throw new Error('Incorrect password.');
    }
    return localMaintainLifecycle(user);
  }
}

export async function setPasswordForUser(userId: number, newPassword: string) {
  if (!newPassword || newPassword.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const passwordHash = hashPassword(newPassword);
  try {
    const [updated] = await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    if (!updated) throw new Error('User not found.');
    return decryptUserRow(updated);
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    const store = getLocalStore();
    const u = store.users.find((x) => x.id === userId);
    if (!u) throw new Error('User not found.');
    u.passwordHash = passwordHash;
    u.updatedAt = new Date();
    persistLocalStore();
    return u;
  }
}

// --- SUPER / DEVELOPER MODE CONTROLS (Strictly invcorporation7@gmail.com) ---
export async function superAdjustUserPoints(params: {
  superUserId: number;
  targetUserId: number;
  amount: number;
  reason: string;
}) {
  const delta = Math.round(Number(params.amount));
  if (!Number.isFinite(delta) || delta === 0) {
    throw new Error('Point adjustment amount must be a non-zero integer.');
  }
  const reason = params.reason.trim();
  if (!reason) {
    throw new Error('A reason is required for Super point adjustments.');
  }
  const now = new Date();

  try {
    const [superUser] = await db.select().from(users).where(eq(users.id, params.superUserId)).limit(1);
    const [target] = await db.select().from(users).where(eq(users.id, params.targetUserId)).limit(1);
    if (!target) throw new Error('Target user not found.');

    const nextPoints = target.infinitePoints
      ? INFINITE_POINTS_SENTINEL
      : Math.max(0, (target.points || 0) + delta);
    const actualDelta = target.infinitePoints ? delta : nextPoints - (target.points || 0);
    const [updated] = await db
      .update(users)
      .set({ points: nextPoints, updatedAt: now })
      .where(eq(users.id, target.id))
      .returning();

    const signLabel = delta > 0 ? `+${delta}` : `${actualDelta}`;
    await db.insert(pointTransactions).values({
      userId: target.id,
      amount: actualDelta,
      reason: `Super Adjustment (${signLabel} pts): ${reason}`,
      category: 'super_adjustment',
    });

    await db.insert(userMessages).values({
      senderId: superUser?.id || target.id,
      recipientId: target.id,
      senderEmail: ADMIN_OWNER_EMAIL,
      senderUsername: superUser?.username || 'super_admin',
      recipientEmail: target.email,
      recipientUsername: target.username,
      visibility: 'direct',
      isAdminMail: true,
      recipientSummary: `@${target.username}`,
      subject: `Points ${delta > 0 ? 'Credited' : 'Deducted'} (${signLabel} pts) — Super Oversight`,
      body: `Hello ${target.displayName},\n\nYour ASAN-Study_tool points balance was adjusted by Super Developer Oversight.\n\nChange: ${signLabel} points\nNew Balance: ${target.infinitePoints ? '∞' : nextPoints.toLocaleString()} points\nReason: ${reason}`,
    });

    await db.insert(notifications).values({
      userId: target.id,
      senderId: superUser?.id ?? null,
      senderLabel: 'Super Oversight',
      title: `Points ${delta > 0 ? 'Added' : 'Deducted'}: ${signLabel} pts`,
      message: `Reason: ${reason}. New balance: ${target.infinitePoints ? '∞' : `${nextPoints} pts`} (details in Tool Mail).`,
      type: delta > 0 ? 'points' : 'warning',
    });

    return updated;
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    const store = getLocalStore();
    const superUser = store.users.find((u) => u.id === params.superUserId);
    const target = store.users.find((u) => u.id === params.targetUserId);
    if (!target) throw new Error('Target user not found.');
    const nextPoints = target.infinitePoints
      ? INFINITE_POINTS_SENTINEL
      : Math.max(0, (target.points || 0) + delta);
    const actualDelta = target.infinitePoints ? delta : nextPoints - (target.points || 0);
    target.points = nextPoints;
    target.updatedAt = now;

    const signLabel = delta > 0 ? `+${delta}` : `${actualDelta}`;
    store.pointTransactions.unshift({
      id: nextSeq('pointTransactions'),
      userId: target.id,
      amount: actualDelta,
      reason: `Super Adjustment (${signLabel} pts): ${reason}`,
      category: 'super_adjustment',
      createdAt: now,
    });
    localSendSystemMail({
      recipient: target,
      senderId: superUser?.id || target.id,
      senderEmail: ADMIN_OWNER_EMAIL,
      senderUsername: superUser?.username || 'super_admin',
      senderLabel: 'Super Oversight',
      isAdminMail: true,
      subject: `Points ${delta > 0 ? 'Credited' : 'Deducted'} (${signLabel} pts) — Super Oversight`,
      body: `Hello ${target.displayName},\n\nYour ASAN-Study_tool points balance was adjusted by Super Developer Oversight.\n\nChange: ${signLabel} points\nNew Balance: ${target.infinitePoints ? '∞' : nextPoints.toLocaleString()} points\nReason: ${reason}`,
      notifTitle: `Points ${delta > 0 ? 'Added' : 'Deducted'}: ${signLabel} pts`,
      notifMessage: `Reason: ${reason}. New balance: ${target.infinitePoints ? '∞' : `${nextPoints} pts`} (details in Tool Mail).`,
      notifType: delta > 0 ? 'points' : 'warning',
    });
    persistLocalStore();
    return target;
  }
}

export async function superTerminateOrCancel(params: {
  superUserId: number;
  targetUserId?: number;
  action:
    | 'terminate_pro'
    | 'grant_pro'
    | 'cancel_contributor'
    | 'revoke_admin'
    | 'cancel_key';
  keyId?: number;
  reason?: string;
}) {
  const reason = (params.reason || '').trim() || 'Administrative action by Super Developer Mode.';
  const now = new Date();

  try {
    const [superUser] = await db.select().from(users).where(eq(users.id, params.superUserId)).limit(1);

    if (params.action === 'cancel_key') {
      if (!params.keyId) throw new Error('keyId is required to cancel a license key.');
      const [keyRow] = await db
        .select()
        .from(licenseKeys)
        .where(eq(licenseKeys.id, params.keyId))
        .limit(1);
      if (!keyRow) throw new Error('License key not found.');
      const [updatedKey] = await db
        .update(licenseKeys)
        .set({ status: 'cancelled', cancelledAt: now.toISOString() })
        .where(eq(licenseKeys.id, params.keyId))
        .returning();
      return { key: updatedKey, message: `License key ${keyRow.keyCode} cancelled.` };
    }

    if (!params.targetUserId) throw new Error('targetUserId is required.');
    const [target] = await db.select().from(users).where(eq(users.id, params.targetUserId)).limit(1);
    if (!target) throw new Error('Target user not found.');
    if (target.email.toLowerCase() === ADMIN_OWNER_EMAIL && params.action === 'revoke_admin') {
      throw new Error('Cannot revoke Super Admin role from the workspace owner.');
    }

    if (params.action === 'grant_pro') {
      // Mails an 8-character single-use admin-gift key with 0-refund policy rather than activating directly
      const generated = await generateProLicenseKey({
        issuedByUserId: params.superUserId,
        targetEmailOrUsername: target.email,
        chargePoints: false,
        term: 'monthly',
        keyType: 'pro',
        sourceType: 'admin_gift',
      });
      return {
        user: target,
        key: generated.key,
        message: `Complimentary 8-char Pro Activation Key (${generated.key.keyCode}) mailed to @${target.username}.`,
      };
    }

    let updated = target;
    let mailSubject = '';
    let mailBody = '';

    if (params.action === 'terminate_pro') {
      const [u] = await db
        .update(users)
        .set({
          plan: 'basic',
          viewPlanMode: 'auto',
          proStartedAt: '',
          proExpiresAt: '',
          eliteStartedAt: '',
          eliteExpiresAt: '',
          activeProGifted: false,
          lastExpiryReminderFor: '',
          updatedAt: now,
        })
        .where(eq(users.id, target.id))
        .returning();
      updated = u;
      await db
        .update(licenseKeys)
        .set({ status: 'cancelled', cancelledAt: now.toISOString() })
        .where(eq(licenseKeys.activatedByUserId, target.id));
      await db
        .update(planSubscriptions)
        .set({ status: 'cancelled', cancelledAt: now.toISOString() })
        .where(eq(planSubscriptions.userId, target.id));
      mailSubject = 'Your Paid Plan Was Terminated by Super Oversight';
      mailBody = `Hello ${target.displayName},\n\nYour ASAN-Study_tool paid plan subscription has been terminated and switched back to Basic.\n\nReason: ${reason}`;
    } else if (params.action === 'cancel_contributor') {
      const nextRole =
        target.role === 'super' || target.role === 'admin' ? target.role : 'user';
      const [u] = await db
        .update(users)
        .set({
          role: nextRole,
          contributorApproved: false,
          contributorRequested: false,
          updatedAt: now,
        })
        .where(eq(users.id, target.id))
        .returning();
      updated = u;
      mailSubject = 'Contributor Approval Cancelled by Super Oversight';
      mailBody = `Hello ${target.displayName},\n\nYour Contributor approval and weekly stipend have been cancelled.\n\nReason: ${reason}`;
    } else if (params.action === 'revoke_admin') {
      const nextRole = target.contributorApproved ? 'contributor' : 'user';
      const [u] = await db
        .update(users)
        .set({
          role: nextRole,
          adminAuthorized: false,
          updatedAt: now,
        })
        .where(eq(users.id, target.id))
        .returning();
      updated = u;
      mailSubject = 'Admin Authorization Revoked by Super Oversight';
      mailBody = `Hello ${target.displayName},\n\nYour Admin authorization has been revoked.\n\nReason: ${reason}`;
    }

    await db.insert(userMessages).values({
      senderId: superUser?.id || target.id,
      recipientId: target.id,
      senderEmail: ADMIN_OWNER_EMAIL,
      senderUsername: superUser?.username || 'super_admin',
      recipientEmail: target.email,
      recipientUsername: target.username,
      visibility: 'direct',
      isAdminMail: true,
      recipientSummary: `@${target.username}`,
      subject: mailSubject,
      body: mailBody,
    });
    await db.insert(notifications).values({
      userId: target.id,
      senderId: superUser?.id ?? null,
      senderLabel: 'Super Oversight',
      title: mailSubject,
      message: reason,
      type: 'warning',
    });

    return { user: updated, message: mailSubject };
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    const store = getLocalStore();
    const superUser = store.users.find((u) => u.id === params.superUserId);

    if (params.action === 'cancel_key') {
      if (!params.keyId) throw new Error('keyId is required.');
      const keyRow = store.licenseKeys.find((k) => k.id === params.keyId);
      if (!keyRow) throw new Error('License key not found.');
      keyRow.status = 'cancelled';
      keyRow.cancelledAt = now.toISOString();
      persistLocalStore();
      return { key: keyRow, message: `License key ${keyRow.keyCode} cancelled.` };
    }

    if (!params.targetUserId) throw new Error('targetUserId is required.');
    const target = store.users.find((u) => u.id === params.targetUserId);
    if (!target) throw new Error('Target user not found.');
    if (target.email.toLowerCase() === ADMIN_OWNER_EMAIL && params.action === 'revoke_admin') {
      throw new Error('Cannot revoke Super Admin role from the workspace owner.');
    }

    if (params.action === 'grant_pro') {
      const createdKey = localIssueProKeyForUser({
        targetUser: target,
        issuedByUserId: superUser?.id ?? params.superUserId,
        subject: 'Complimentary 8-Character Pro Activation Key — Super Gift',
        introText: `${target.displayName}, you have been gifted a 1-month Pro Activation Key. Activate it in Subscriptions and Plans -> Activate License Key.\n\nNote: ${reason}`,
        durationMonths: 1,
        isAdminMail: true,
        keyType: 'pro',
        sourceType: 'admin_gift',
        noRefund: true,
      });
      return {
        user: target,
        key: createdKey,
        message: `Complimentary 8-char Pro Activation Key (${createdKey.keyCode}) mailed to @${target.username}.`,
      };
    }

    let mailSubject = '';
    let mailBody = '';

    if (params.action === 'terminate_pro') {
      target.plan = 'basic';
      target.viewPlanMode = 'auto';
      target.proStartedAt = '';
      target.proExpiresAt = '';
      target.eliteStartedAt = '';
      target.eliteExpiresAt = '';
      target.activeProGifted = false;
      target.lastExpiryReminderFor = '';
      store.licenseKeys.forEach((k) => {
        if (k.activatedByUserId === target.id && k.status === 'active') {
          k.status = 'cancelled';
          k.cancelledAt = now.toISOString();
        }
      });
      (store.planSubscriptions || []).forEach((s) => {
        if (s.userId === target.id && s.status === 'active') {
          s.status = 'cancelled';
          s.cancelledAt = now.toISOString();
        }
      });
      mailSubject = 'Your Paid Plan Was Terminated by Super Oversight';
      mailBody = `Hello ${target.displayName},\n\nYour ASAN-Study_tool paid subscription has been terminated and switched back to Basic.\n\nReason: ${reason}`;
    } else if (params.action === 'cancel_contributor') {
      if (target.role !== 'super' && target.role !== 'admin') {
        target.role = 'user';
      }
      target.contributorApproved = false;
      target.contributorRequested = false;
      mailSubject = 'Contributor Approval Cancelled by Super Oversight';
      mailBody = `Hello ${target.displayName},\n\nYour Contributor approval and weekly stipend have been cancelled.\n\nReason: ${reason}`;
    } else if (params.action === 'revoke_admin') {
      target.adminAuthorized = false;
      target.role = target.contributorApproved ? 'contributor' : 'user';
      mailSubject = 'Admin Authorization Revoked by Super Oversight';
      mailBody = `Hello ${target.displayName},\n\nYour Admin authorization has been revoked.\n\nReason: ${reason}`;
    }
    target.updatedAt = now;
    localSendSystemMail({
      recipient: target,
      senderId: superUser?.id || target.id,
      senderEmail: ADMIN_OWNER_EMAIL,
      senderUsername: superUser?.username || 'super_admin',
      senderLabel: 'Super Oversight',
      isAdminMail: true,
      subject: mailSubject,
      body: mailBody,
      notifTitle: mailSubject,
      notifMessage: reason,
      notifType: 'warning',
    });
    persistLocalStore();
    return { user: target, message: mailSubject };
  }
}

export async function cancelProAndRequestRefund(params: {
  userId: number;
  reason?: string;
  purchaseType?: 'timed' | 'non_timed';
  tier?: 'pro' | 'elite';
}) {
  const cleanReason =
    (params.reason || '').trim().slice(0, 500) ||
    'User willingly cancelled subscription.';
  const now = new Date();

  try {
    const [u] = await db.select().from(users).where(eq(users.id, params.userId)).limit(1);
    if (!u) throw new Error('Account not found.');

    const targetTier: 'pro' | 'elite' =
      params.tier === 'elite'
        ? 'elite'
        : params.tier === 'pro'
          ? 'pro'
          : isActiveEliteTenure(u)
            ? 'elite'
            : 'pro';

    if (targetTier === 'elite' && !isActiveEliteTenure(u)) {
      throw new Error('No active Elite subscription found to cancel.');
    }
    if (targetTier === 'pro' && !isActiveProTenure(u)) {
      throw new Error('No active Pro subscription found to cancel.');
    }

    const txRows = await db
      .select()
      .from(pointTransactions)
      .where(eq(pointTransactions.userId, u.id))
      .orderBy(desc(pointTransactions.createdAt));

    const recentTx = txRows.find(
      (t) =>
        t.amount < 0 &&
        (targetTier === 'elite'
          ? t.category === 'elite_purchase' || t.category === 'elite_key_purchase'
          : t.category === 'pro_purchase' || t.category === 'pro_key_purchase') &&
        t.verificationStatus !== 'reverted'
    );

    const selfKeys = await db
      .select()
      .from(licenseKeys)
      .where(eq(licenseKeys.activatedByUserId, u.id));
    const activeKey = selfKeys.find(
      (k) => k.status === 'active' && (k.keyType || 'pro') === targetTier
    );

    const planSubs = await db
      .select()
      .from(planSubscriptions)
      .where(eq(planSubscriptions.userId, u.id))
      .orderBy(desc(planSubscriptions.createdAt));
    const activeSub = planSubs.find(
      (s) => s.status === 'active' && s.tier === targetTier
    );

    const isAdminGift =
      targetTier === 'pro' &&
      Boolean(
        u.activeProGifted ||
          activeKey?.noRefund ||
          activeKey?.sourceType === 'admin_gift' ||
          activeSub?.noRefund ||
          activeSub?.sourceType === 'admin_gift'
      );

    let pointsPaid = 0;
    if (!isAdminGift) {
      if (activeSub && activeSub.totalCost > 0) {
        pointsPaid = activeSub.totalCost;
      } else if (activeKey && (activeKey.purchaseCost || 0) > 0) {
        pointsPaid = activeKey.purchaseCost || 0;
      } else if (recentTx) {
        pointsPaid = Math.abs(recentTx.amount);
      } else if (activeKey && activeKey.issuedByUserId === u.id) {
        if (targetTier === 'elite') {
          pointsPaid = activeKey.durationMonths === 12 ? ELITE_ANNUAL_TOTAL : ELITE_MONTHLY_TOTAL;
        } else {
          pointsPaid = activeKey.durationMonths === 12 ? PRO_ANNUAL_TOTAL : PRO_MONTHLY_TOTAL;
        }
      }
    }

    const startedAt =
      targetTier === 'elite' ? u.eliteStartedAt || '' : u.proStartedAt || '';
    const expiresAt =
      targetTier === 'elite' ? u.eliteExpiresAt || '' : u.proExpiresAt || '';

    const metrics = calculateCancellationRefund({
      pointsPaid,
      platformFee: activeSub?.platformFee ?? PLAN_PLATFORM_FEE,
      noRefund: isAdminGift,
      startedAt,
      expiresAt,
      purchaseType: 'timed',
    });

    const nextPlan =
      targetTier === 'elite'
        ? isActiveProTenure(u)
          ? 'pro'
          : 'basic'
        : isActiveEliteTenure(u)
          ? 'elite'
          : 'basic';

    const [updatedUser] = await db
      .update(users)
      .set({
        plan: nextPlan,
        viewPlanMode: 'auto',
        ...(targetTier === 'elite'
          ? { eliteStartedAt: '', eliteExpiresAt: '' }
          : { proStartedAt: '', proExpiresAt: '', activeProGifted: false }),
        lastExpiryReminderFor: '',
        updatedAt: now,
      })
      .where(eq(users.id, u.id))
      .returning();

    if (activeKey) {
      await db
        .update(licenseKeys)
        .set({ status: 'cancelled', cancelledAt: now.toISOString() })
        .where(eq(licenseKeys.id, activeKey.id));
    }
    if (activeSub) {
      await db
        .update(planSubscriptions)
        .set({
          status: 'cancelled',
          cancelledAt: now.toISOString(),
          refundAmount: metrics.requestedRefundPoints,
        })
        .where(eq(planSubscriptions.id, activeSub.id));
    }

    const tierLabel = targetTier === 'elite' ? 'Elite' : 'Pro';

    if (isAdminGift || metrics.requestedRefundPoints <= 0) {
      await db.insert(userMessages).values({
        senderId: u.id,
        recipientId: u.id,
        senderEmail: ADMIN_OWNER_EMAIL,
        senderUsername: 'asan_billing',
        recipientEmail: u.email,
        recipientUsername: u.username,
        visibility: 'direct',
        isAdminMail: true,
        recipientSummary: `@${u.username}`,
        subject: `${tierLabel} Subscription Cancelled (No Refund)`,
        body: `Hello ${u.displayName},\n\nYour ${tierLabel} subscription has been cancelled per your request.\n\nRefund Amount: 0 points${
          isAdminGift
            ? ' (Admin-gifted Pro plans carry a strict no-refund policy).'
            : ' (no refundable balance remaining after excluding the non-refundable 25-pt platform fee).'
        }`,
      });
      await db.insert(notifications).values({
        userId: u.id,
        senderLabel: 'Subscriptions',
        title: `${tierLabel} Plan Cancelled (0 pts Refund)`,
        message: isAdminGift
          ? 'Admin-gifted Pro plan cancelled. No refund applies to gifted plans.'
          : `${tierLabel} plan cancelled with 0 pts refundable.`,
        type: 'info',
      });
      return {
        user: updatedUser,
        refundRequest: null,
        message: isAdminGift
          ? 'Admin-gifted Pro subscription cancelled. No refund applies (0 points credited).'
          : `${tierLabel} subscription cancelled (0 refundable points).`,
      };
    }

    const [refundReq] = await db
      .insert(proRefundRequests)
      .values({
        userId: u.id,
        userEmail: u.email,
        username: u.username,
        displayName: u.displayName,
        shortUid: u.shortUid,
        planTerm: `${targetTier}_${metrics.planTerm}`,
        refundBasis: metrics.refundBasis,
        pointsPaid: metrics.pointsPaid,
        remainingPercent: metrics.remainingPercent,
        remainingDays: metrics.remainingDays,
        totalDays: metrics.totalDays,
        requestedRefundPoints: metrics.requestedRefundPoints,
        reason: cleanReason,
        status: 'pending',
      })
      .returning();

    const admins = await db
      .select()
      .from(users)
      .where(or(eq(users.role, 'admin'), eq(users.role, 'super')));

    for (const adm of admins) {
      await db.insert(notifications).values({
        userId: adm.id,
        senderId: u.id,
        senderLabel: `@${u.username}`,
        title: `${tierLabel} Cancellation Refund Request (${metrics.requestedRefundPoints} pts)`,
        message: `@${u.username} cancelled ${tierLabel} (excl. ${PLAN_PLATFORM_FEE}-pt fee). Review in Admin Console.`,
        type: 'warning',
      });
    }

    await db.insert(userMessages).values({
      senderId: u.id,
      recipientId: u.id,
      senderEmail: ADMIN_OWNER_EMAIL,
      senderUsername: 'asan_billing',
      recipientEmail: u.email,
      recipientUsername: u.username,
      visibility: 'direct',
      isAdminMail: true,
      recipientSummary: `@${u.username}`,
      subject: `${tierLabel} Subscription Cancelled — Refund Pending Admin Approval`,
      body: `Hello ${u.displayName},\n\nYour ${tierLabel} subscription has been cancelled.\n\nPoints Paid: ${metrics.pointsPaid} pts\nNon-Refundable Platform Fee Excluded: ${PLAN_PLATFORM_FEE} pts\nRequested Refund: ${metrics.requestedRefundPoints} points\nStatus: Pending Admin Approval`,
    });

    await db.insert(notifications).values({
      userId: u.id,
      senderLabel: 'Subscriptions',
      title: `${tierLabel} Cancelled · Refund Pending Admin Approval`,
      message: `Refund request for ${metrics.requestedRefundPoints} pts (excl. ${PLAN_PLATFORM_FEE}-pt platform fee) sent to Admin.`,
      type: 'info',
    });

    return {
      user: updatedUser,
      refundRequest: refundReq,
      message: `${tierLabel} cancelled. Refund request for ${metrics.requestedRefundPoints} pts (excl. ${PLAN_PLATFORM_FEE}-pt non-refundable platform fee) submitted for Admin approval.`,
    };
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    const store = getLocalStore();
    const u = store.users.find((x) => x.id === params.userId);
    if (!u) throw new Error('Account not found.');

    const targetTier: 'pro' | 'elite' =
      params.tier === 'elite'
        ? 'elite'
        : params.tier === 'pro'
          ? 'pro'
          : isActiveEliteTenure(u)
            ? 'elite'
            : 'pro';

    if (targetTier === 'elite' && !isActiveEliteTenure(u)) {
      throw new Error('No active Elite subscription found to cancel.');
    }
    if (targetTier === 'pro' && !isActiveProTenure(u)) {
      throw new Error('No active Pro subscription found to cancel.');
    }

    const recentTx = store.pointTransactions.find(
      (t) =>
        t.userId === u.id &&
        t.amount < 0 &&
        (targetTier === 'elite'
          ? t.category === 'elite_purchase' || t.category === 'elite_key_purchase'
          : t.category === 'pro_purchase' || t.category === 'pro_key_purchase') &&
        t.verificationStatus !== 'reverted'
    );
    const activeKey = store.licenseKeys.find(
      (k) =>
        k.activatedByUserId === u.id &&
        k.status === 'active' &&
        (k.keyType || 'pro') === targetTier
    );
    const activeSub = (store.planSubscriptions || []).find(
      (s) => s.userId === u.id && s.status === 'active' && s.tier === targetTier
    );

    const isAdminGift =
      targetTier === 'pro' &&
      Boolean(
        u.activeProGifted ||
          activeKey?.noRefund ||
          activeKey?.sourceType === 'admin_gift' ||
          activeSub?.noRefund ||
          activeSub?.sourceType === 'admin_gift'
      );

    let pointsPaid = 0;
    if (!isAdminGift) {
      if (activeSub && activeSub.totalCost > 0) {
        pointsPaid = activeSub.totalCost;
      } else if (activeKey && (activeKey.purchaseCost || 0) > 0) {
        pointsPaid = activeKey.purchaseCost || 0;
      } else if (recentTx) {
        pointsPaid = Math.abs(recentTx.amount);
      } else if (activeKey && activeKey.issuedByUserId === u.id) {
        if (targetTier === 'elite') {
          pointsPaid = activeKey.durationMonths === 12 ? ELITE_ANNUAL_TOTAL : ELITE_MONTHLY_TOTAL;
        } else {
          pointsPaid = activeKey.durationMonths === 12 ? PRO_ANNUAL_TOTAL : PRO_MONTHLY_TOTAL;
        }
      }
    }

    const metrics = calculateCancellationRefund({
      pointsPaid,
      platformFee: activeSub?.platformFee ?? PLAN_PLATFORM_FEE,
      noRefund: isAdminGift,
      startedAt: targetTier === 'elite' ? u.eliteStartedAt || '' : u.proStartedAt || '',
      expiresAt: targetTier === 'elite' ? u.eliteExpiresAt || '' : u.proExpiresAt || '',
      purchaseType: 'timed',
    });

    u.plan =
      targetTier === 'elite'
        ? isActiveProTenure(u)
          ? 'pro'
          : 'basic'
        : isActiveEliteTenure(u)
          ? 'elite'
          : 'basic';
    u.viewPlanMode = 'auto';
    if (targetTier === 'elite') {
      u.eliteStartedAt = '';
      u.eliteExpiresAt = '';
    } else {
      u.proStartedAt = '';
      u.proExpiresAt = '';
      u.activeProGifted = false;
    }
    u.lastExpiryReminderFor = '';
    u.updatedAt = now;
    if (activeKey) {
      activeKey.status = 'cancelled';
      activeKey.cancelledAt = now.toISOString();
    }
    if (activeSub) {
      activeSub.status = 'cancelled';
      activeSub.cancelledAt = now.toISOString();
      activeSub.refundAmount = metrics.requestedRefundPoints;
    }

    const tierLabel = targetTier === 'elite' ? 'Elite' : 'Pro';
    if (isAdminGift || metrics.requestedRefundPoints <= 0) {
      localSendSystemMail({
        recipient: u,
        senderLabel: 'Subscriptions',
        subject: `${tierLabel} Subscription Cancelled (No Refund)`,
        body: isAdminGift
          ? 'Your Admin-gifted Pro plan was cancelled. Gifted plans carry a 0-point no-refund policy.'
          : `Your ${tierLabel} plan was cancelled (0 refundable points).`,
        notifTitle: `${tierLabel} Cancelled (0 pts Refund)`,
        notifMessage: isAdminGift
          ? 'Admin-gifted Pro cancelled. No refund applies.'
          : `${tierLabel} cancelled.`,
        notifType: 'info',
      });
      persistLocalStore();
      return {
        user: u,
        refundRequest: null,
        message: isAdminGift
          ? 'Admin-gifted Pro subscription cancelled. No refund applies (0 points credited).'
          : `${tierLabel} subscription cancelled (0 refundable points).`,
      };
    }

    const refundReq = {
      id: nextSeq('proRefundRequests'),
      userId: u.id,
      userEmail: u.email,
      username: u.username,
      displayName: u.displayName,
      shortUid: u.shortUid,
      planTerm: `${targetTier}_${metrics.planTerm}`,
      refundBasis: metrics.refundBasis,
      pointsPaid: metrics.pointsPaid,
      remainingPercent: metrics.remainingPercent,
      remainingDays: metrics.remainingDays,
      totalDays: metrics.totalDays,
      requestedRefundPoints: metrics.requestedRefundPoints,
      reason: cleanReason,
      status: 'pending',
      adminNote: '',
      reviewedByUserId: null,
      reviewedByLabel: '',
      reviewedAt: '',
      createdAt: now,
    };
    store.proRefundRequests.unshift(refundReq);

    store.users
      .filter((adm) => adm.role === 'admin' || adm.role === 'super')
      .forEach((adm) => {
        store.notifications.unshift({
          id: nextSeq('notifications'),
          userId: adm.id,
          senderId: u.id,
          senderLabel: `@${u.username}`,
          title: `${tierLabel} Cancellation Refund Request (${metrics.requestedRefundPoints} pts)`,
          message: `@${u.username} cancelled ${tierLabel}. Review refund in Admin Console.`,
          type: 'warning',
          isRead: false,
          createdAt: now,
        });
      });

    localSendSystemMail({
      recipient: u,
      senderLabel: 'Subscriptions',
      subject: `${tierLabel} Subscription Cancelled — Refund Pending Admin Approval`,
      body: `Hello ${u.displayName},\n\nYour ${tierLabel} subscription has been cancelled.\nRequested Refund: ${metrics.requestedRefundPoints} points (excluding ${PLAN_PLATFORM_FEE}-pt platform fee, Pending Admin Approval).`,
      notifTitle: `${tierLabel} Cancelled · Refund Pending Admin Approval`,
      notifMessage: `Refund request for ${metrics.requestedRefundPoints} pts submitted for Admin approval.`,
      notifType: 'info',
    });

    persistLocalStore();
    return {
      user: u,
      refundRequest: refundReq,
      message: `${tierLabel} cancelled. Refund request for ${metrics.requestedRefundPoints} pts submitted for Admin approval.`,
    };
  }
}

export async function getUserRefundRequests(userId: number) {
  try {
    return await db
      .select()
      .from(proRefundRequests)
      .where(eq(proRefundRequests.userId, userId))
      .orderBy(desc(proRefundRequests.createdAt));
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    return getLocalStore()
      .proRefundRequests.filter((r) => r.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
}

export async function listRefundRequestsForAdmin() {
  try {
    return await db
      .select()
      .from(proRefundRequests)
      .orderBy(desc(proRefundRequests.createdAt));
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    return [...getLocalStore().proRefundRequests].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }
}

export async function reviewProRefundRequest(params: {
  reviewerId: number;
  reviewerEmail: string;
  reviewerUsername: string;
  reviewerShortUid: string;
  reviewerRole: string;
  requestId: number;
  action: 'approve' | 'reject';
  adminNote?: string;
}) {
  const note = (params.adminNote || '').trim().slice(0, 400);
  const now = new Date();
  const reviewerLabel = `${params.reviewerRole.toUpperCase()} @${params.reviewerUsername} (${params.reviewerShortUid})`;

  try {
    const [reqRow] = await db
      .select()
      .from(proRefundRequests)
      .where(eq(proRefundRequests.id, params.requestId))
      .limit(1);
    if (!reqRow) throw new Error('Refund request not found.');
    if (reqRow.status !== 'pending') {
      throw new Error(`Refund request has already been ${reqRow.status}.`);
    }

    const nextStatus = params.action === 'approve' ? 'approved' : 'rejected';
    const [updatedReq] = await db
      .update(proRefundRequests)
      .set({
        status: nextStatus,
        adminNote: note,
        reviewedByUserId: params.reviewerId,
        reviewedByLabel: reviewerLabel,
        reviewedAt: now.toISOString(),
      })
      .where(eq(proRefundRequests.id, reqRow.id))
      .returning();

    const [targetUser] = await db
      .select()
      .from(users)
      .where(eq(users.id, reqRow.userId))
      .limit(1);

    if (params.action === 'approve' && targetUser && reqRow.requestedRefundPoints > 0) {
      const nextPts = targetUser.infinitePoints
        ? INFINITE_POINTS_SENTINEL
        : targetUser.points + reqRow.requestedRefundPoints;
      await db
        .update(users)
        .set({
          points: nextPts,
          updatedAt: now,
        })
        .where(eq(users.id, targetUser.id));

      await db.insert(pointTransactions).values({
        userId: targetUser.id,
        amount: reqRow.requestedRefundPoints,
        reason: `Plan Cancellation Refund Approved (+${reqRow.requestedRefundPoints} pts · ${
          reqRow.refundBasis === 'flat_60_percent' ? '60% Non-Timed' : 'Remaining Time − 5%'
        })`,
        category: 'pro_refund',
        verificationStatus: 'verified',
        verifiedByUserId: params.reviewerId,
        verifiedByLabel: reviewerLabel,
        verificationNote: note || 'Approved cancellation refund',
        verifiedAt: now.toISOString(),
      });
    }

    if (targetUser) {
      await db.insert(userMessages).values({
        senderId: params.reviewerId,
        recipientId: targetUser.id,
        senderEmail: params.reviewerEmail,
        senderUsername: params.reviewerUsername,
        recipientEmail: targetUser.email,
        recipientUsername: targetUser.username,
        visibility: 'direct',
        isAdminMail: true,
        recipientSummary: `@${targetUser.username}`,
        subject:
          params.action === 'approve'
            ? `Subscription Refund Approved (+${reqRow.requestedRefundPoints} pts)`
            : 'Subscription Refund Request Declined',
        body:
          params.action === 'approve'
            ? `Hello ${targetUser.displayName},\n\nAn Admin (${reviewerLabel}) approved your cancellation refund of +${reqRow.requestedRefundPoints} points.${note ? `\n\nAdmin Note: ${note}` : ''}`
            : `Hello ${targetUser.displayName},\n\nYour cancellation refund request for ${reqRow.requestedRefundPoints} points was declined by ${reviewerLabel}.${note ? `\n\nReason: ${note}` : ''}`,
      });

      await db.insert(notifications).values({
        userId: targetUser.id,
        senderId: params.reviewerId,
        senderLabel: 'Admin Oversight',
        title:
          params.action === 'approve'
            ? `Refund Approved: +${reqRow.requestedRefundPoints} pts`
            : 'Refund Request Declined',
        message:
          params.action === 'approve'
            ? `+${reqRow.requestedRefundPoints} points credited to your balance.`
            : note || 'Check Tool Mail for details.',
        type: params.action === 'approve' ? 'points' : 'warning',
      });
    }

    return updatedReq;
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    const store = getLocalStore();
    const reqRow = store.proRefundRequests.find((r) => r.id === params.requestId);
    if (!reqRow) throw new Error('Refund request not found.');
    if (reqRow.status !== 'pending') {
      throw new Error(`Refund request has already been ${reqRow.status}.`);
    }
    reqRow.status = params.action === 'approve' ? 'approved' : 'rejected';
    reqRow.adminNote = note;
    reqRow.reviewedByUserId = params.reviewerId;
    reqRow.reviewedByLabel = reviewerLabel;
    reqRow.reviewedAt = now.toISOString();

    const targetUser = store.users.find((u) => u.id === reqRow.userId);
    if (params.action === 'approve' && targetUser && reqRow.requestedRefundPoints > 0) {
      targetUser.points = targetUser.infinitePoints
        ? INFINITE_POINTS_SENTINEL
        : targetUser.points + reqRow.requestedRefundPoints;
      targetUser.updatedAt = now;
      store.pointTransactions.unshift({
        id: nextSeq('pointTransactions'),
        userId: targetUser.id,
        amount: reqRow.requestedRefundPoints,
        reason: `Plan Cancellation Refund Approved (+${reqRow.requestedRefundPoints} pts)`,
        category: 'pro_refund',
        verificationStatus: 'verified',
        verifiedByUserId: params.reviewerId,
        verifiedByLabel: reviewerLabel,
        verificationNote: note || 'Approved cancellation refund',
        verifiedAt: now.toISOString(),
        createdAt: now,
      });
    }

    if (targetUser) {
      localSendSystemMail({
        recipient: targetUser,
        senderId: params.reviewerId,
        senderEmail: params.reviewerEmail,
        senderUsername: params.reviewerUsername,
        senderLabel: 'Admin Oversight',
        isAdminMail: true,
        subject:
          params.action === 'approve'
            ? `Subscription Refund Approved (+${reqRow.requestedRefundPoints} pts)`
            : 'Subscription Refund Request Declined',
        body:
          params.action === 'approve'
            ? `Approved refund of +${reqRow.requestedRefundPoints} pts.${note ? ` Note: ${note}` : ''}`
            : `Refund request declined.${note ? ` Reason: ${note}` : ''}`,
        notifTitle:
          params.action === 'approve'
            ? `Refund Approved: +${reqRow.requestedRefundPoints} pts`
            : 'Refund Request Declined',
        notifMessage:
          params.action === 'approve'
            ? `+${reqRow.requestedRefundPoints} pts credited.`
            : note || 'See Tool Mail.',
        notifType: params.action === 'approve' ? 'points' : 'warning',
      });
    }
    persistLocalStore();
    return reqRow;
  }
}
