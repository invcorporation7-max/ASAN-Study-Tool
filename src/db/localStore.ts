import fs from 'fs';
import path from 'path';
import { decryptText, encryptText, isEncryptedValue } from '../lib/cryptoDb.ts';
import type { A4PageContent } from './schema.ts';
import type { PointRewardsConfig } from '../types.ts';

export const ADMIN_OWNER_EMAIL = 'invcorporation7@gmail.com';
export const CONSTANT_ADMIN_LICENSE_KEY = 'ADM9ASAN';

export interface StoreUser {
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
  infinitePoints?: boolean;
  proStartedAt: string;
  proExpiresAt: string;
  eliteStartedAt?: string;
  eliteExpiresAt?: string;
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
  activeProGifted?: boolean;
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
  createdAt: Date;
  updatedAt: Date;
}

export interface StoreTask {
  id: number;
  userId: number;
  title: string;
  description: string;
  subject: string;
  priority: string;
  status: string;
  dueDate: string;
  dueTime: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoreEvent {
  id: number;
  userId: number;
  title: string;
  eventDate: string;
  eventTime: string;
  category: string;
  notes: string;
  meetLink: string;
  createdAt: Date;
}

export interface StoreNotebook {
  id: number;
  userId: number;
  title: string;
  subject: string;
  color: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoreNotePage {
  id: number;
  notebookId: number;
  userId: number;
  sectionName: string;
  title: string;
  pagesData: A4PageContent[];
  createdAt: Date;
  updatedAt: Date;
}

export interface StoreExam {
  id: number;
  userId: number;
  subject: string;
  paperName: string;
  examType: string;
  customExamType: string;
  readingMinutes: number;
  writingMinutes: number;
  seatingTime: string;
  alarmEnabled: boolean;
  hourlyAlarm: boolean;
  status: string;
  createdAt: Date;
}

export interface StoreStudyLog {
  id: number;
  userId: number;
  mode: string;
  label: string;
  durationSeconds: number;
  createdAt: Date;
}

export interface StoreContactMessage {
  id: number;
  userId: number | null;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: Date;
}

export interface StoreUserMessage {
  id: number;
  senderId: number;
  recipientId: number | null;
  senderEmail: string;
  senderUsername: string;
  recipientEmail: string;
  recipientUsername: string;
  visibility: string;
  isAdminMail: boolean;
  recipientSummary: string;
  subject: string;
  body: string;
  bodyHtml?: string;
  attachmentsJson?: Record<string, unknown>[];
  questionSpecJson?: Record<string, unknown> | null;
  attachmentTitle: string;
  attachmentNoteId: number | null;
  isRead: boolean;
  createdAt: Date;
}

export interface StoreLicenseKey {
  id: number;
  keyCode: string;
  keyType: string;
  durationMonths: number;
  sourceType?: string;
  noRefund?: boolean;
  purchaseCost?: number;
  platformFee?: number;
  couponCode?: string;
  issuedToUserId: number | null;
  issuedToEmail: string;
  issuedByUserId: number | null;
  activationExpiresAt: string;
  activatedByUserId: number | null;
  activatedAt: string;
  subStartsAt: string;
  subEndsAt: string;
  cancelledAt?: string;
  status: string;
  createdAt: Date;
}

export interface StorePointTransaction {
  id: number;
  userId: number;
  amount: number;
  reason: string;
  category: string;
  verificationStatus?: string;
  verifiedByUserId?: number | null;
  verifiedByLabel?: string;
  verificationNote?: string;
  verifiedAt?: string;
  revertedTransactionId?: number | null;
  createdAt: Date;
}

export interface StoreNotification {
  id: number;
  userId: number | null;
  senderId: number | null;
  senderLabel: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: Date;
}

export interface StoreStudyMaterial {
  id: number;
  uploaderId: number;
  uploaderEmail: string;
  uploaderName: string;
  title: string;
  subject: string;
  category: string;
  mediaKind?: string;
  description?: string;
  fileName: string;
  storedFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  pageCount: number;
  hourlyRentCost: number;
  buyCost: number;
  driveFileId: string;
  driveWebLink: string;
  masterDriveFileId?: string;
  masterDriveWebLink?: string;
  status: string;
  createdAt: Date;
}

export interface StoreMaterialPurchase {
  id: number;
  materialId: number;
  materialTitle: string;
  buyerId: number;
  buyerEmail: string;
  buyerName: string;
  uploaderId: number;
  accessType: string;
  hours: number;
  hourlyRate: number;
  pageCount: number;
  baseCost?: number;
  platformFee?: number;
  discountPercent?: number;
  couponCode?: string;
  totalCost: number;
  status?: string;
  cancelledAt?: string;
  refundAmount?: number;
  expiresAt: string;
  createdAt: Date;
}

export interface StoreCoupon {
  id: number;
  code: string;
  description: string;
  scope: string;
  discountType: string;
  discountValue: number;
  maxUses: number;
  usedCount: number;
  expiresAt: string;
  active: boolean;
  isBroadcasted?: boolean;
  broadcastedAt?: string;
  conditionType?: string;
  conditionValue?: number;
  conditionNote?: string;
  createdByUserId: number;
  createdAt: Date;
}

export interface StoreAppSubscription {
  id: number;
  userId: number;
  appKey: string;
  appName: string;
  billingMode: string;
  hourlyRate: number;
  baseCost: number;
  platformFee: number;
  discountPercent: number;
  couponCode: string;
  totalCost: number;
  status: string;
  startedAt: string;
  expiresAt: string;
  cancelledAt: string;
  refundAmount: number;
  createdAt: Date;
}

export interface StorePlanSubscription {
  id: number;
  userId: number;
  tier: string;
  term: string;
  sourceType: string;
  keyCode: string;
  noRefund: boolean;
  baseCost: number;
  platformFee: number;
  couponCode: string;
  totalCost: number;
  status: string;
  startedAt: string;
  expiresAt: string;
  cancelledAt: string;
  refundAmount: number;
  createdAt: Date;
}

export interface StoreExamBlueprint {
  id: number;
  userId: number;
  paperCode: string;
  subject: string;
  examType: string;
  examDate: string;
  examTime: string;
  totalMarks: number;
  marksScored: number | null;
  percentage: string;
  syllabus: string[];
  questionPaperUrl: string;
  answerSheetUrl: string;
  correctedAnswerSheetUrl: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoreContributorFolder {
  id: number;
  userId: number;
  username: string;
  name: string;
  parentId: number | null;
  path: string;
  driveFolderId: string;
  masterDriveFolderId: string;
  createdAt: Date;
}

export interface StoreContributorFile {
  id: number;
  userId: number;
  username: string;
  folderId: number | null;
  folderPath: string;
  fileName: string;
  storedFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  driveFileId: string;
  driveWebLink: string;
  masterDriveFileId: string;
  masterDriveWebLink: string;
  createdAt: Date;
}

export interface StoreExamCountdown {
  id: number;
  userId: number | null;
  scope: string;
  title: string;
  category: string;
  targetDate: string;
  targetTime: string;
  pinnedByDefault: boolean;
  createdByLabel: string;
  createdAt: Date;
}

export interface StoreProRefundRequest {
  id: number;
  userId: number;
  userEmail: string;
  username: string;
  displayName: string;
  shortUid: string;
  planTerm: string;
  refundBasis: string;
  pointsPaid: number;
  remainingPercent: number;
  remainingDays: number;
  totalDays: number;
  requestedRefundPoints: number;
  reason: string;
  status: string;
  adminNote: string;
  reviewedByUserId: number | null;
  reviewedByLabel: string;
  reviewedAt: string;
  createdAt: Date;
}

export interface StoreForumRoom {
  id: number;
  roomType: string;
  title: string;
  description: string;
  subject: string;
  dmKey: string;
  createdById: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoreForumMember {
  id: number;
  roomId: number;
  userId: number;
  memberRole: string;
  lastReadAt: Date;
  joinedAt: Date;
}

export interface StoreForumPost {
  id: number;
  roomId: number;
  authorId: number;
  postKind: string;
  title: string;
  contentHtml: string;
  contentText: string;
  subject: string;
  examBoard: string;
  questionSpec: Record<string, unknown> | null;
  answerKey: Record<string, unknown> | null;
  officialExplanationHtml: string;
  isSolved: boolean;
  acceptedReplyId: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoreForumAttempt {
  id: number;
  postId: number;
  userId: number;
  attemptPayload: Record<string, unknown>;
  isCorrect: boolean | null;
  scoreNote: string;
  createdAt: Date;
}

export interface StoreForumReply {
  id: number;
  postId: number;
  authorId: number;
  parentReplyId: number | null;
  replyKind: string;
  contentHtml: string;
  contentText: string;
  attemptPayload: Record<string, unknown> | null;
  isAcceptedSolution: boolean;
  acceptedPointsAwarded: number;
  createdAt: Date;
}

export interface StoreForumReplyVote {
  id: number;
  replyId: number;
  userId: number;
  createdAt: Date;
}

export interface StoreForumAttachment {
  id: number;
  postId: number | null;
  replyId: number | null;
  messageId: number | null;
  uploaderId: number;
  fileName: string;
  storedFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  pageCount: number;
  kind: string;
  createdAt: Date;
}

interface LocalStoreData {
  seq: Record<string, number>;
  settings: {
    contributorWeeklyPoints: number;
    pointRewards?: PointRewardsConfig;
    master_drive_folder_id?: string;
  };
  users: StoreUser[];
  tasks: StoreTask[];
  calendarEvents: StoreEvent[];
  notebooks: StoreNotebook[];
  notePages: StoreNotePage[];
  examSchedules: StoreExam[];
  studyLogs: StoreStudyLog[];
  contactMessages: StoreContactMessage[];
  userMessages: StoreUserMessage[];
  licenseKeys: StoreLicenseKey[];
  pointTransactions: StorePointTransaction[];
  notifications: StoreNotification[];
  studyMaterials: StoreStudyMaterial[];
  materialPurchases: StoreMaterialPurchase[];
  examBlueprints: StoreExamBlueprint[];
  contributorFolders: StoreContributorFolder[];
  contributorFiles: StoreContributorFile[];
  examCountdowns: StoreExamCountdown[];
  proRefundRequests: StoreProRefundRequest[];
  forumRooms: StoreForumRoom[];
  forumMembers: StoreForumMember[];
  forumPosts: StoreForumPost[];
  forumAttempts: StoreForumAttempt[];
  forumReplies: StoreForumReply[];
  forumReplyVotes: StoreForumReplyVote[];
  forumAttachments: StoreForumAttachment[];
  formulaEquations: StoreFormulaEquation[];
  formulaMeteredSessions?: Record<string, StoreFormulaMeteredSession>;
  coupons?: StoreCoupon[];
  appSubscriptions?: StoreAppSubscription[];
  planSubscriptions?: StorePlanSubscription[];
  userVaultFiles?: StoreUserVaultFile[];
  workspaceStates?: StoreWorkspaceState[];
}

export interface StoreWorkspaceState {
  id: number;
  userId: number;
  stateKey: string;
  payload: unknown;
  updatedAt: Date;
}

export interface StoreUserVaultFile {
  id: number;
  userId: number;
  username: string;
  planTier: string;
  category: string;
  fileName: string;
  storedFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  masterDriveFileId: string;
  masterDriveWebLink: string;
  encryptedDriveName?: string;
  createdAt: Date;
}

export interface StoreFormulaMeteredSession {
  enabled: boolean;
  quarterNumber: number;
  quarterExpiresAt: string;
  lastChargedPoints: number;
  totalSessionPoints: number;
  startedAt: string;
  updatedAt: string;
}

export interface StoreFormulaEquation {
  id: number;
  authorId: number;
  authorName: string;
  authorUsername: string;
  title: string;
  subject: string;
  caseName?: string;
  expression: string;
  description: string;
  symbolsJson: { symbol: string; meaning: string; unit?: string }[];
  createdAt: Date;
  updatedAt: Date;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const STORE_PATH = path.join(DATA_DIR, 'asan_store.json');

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

let cachedStore: LocalStoreData | null = null;

function reviveDates(data: LocalStoreData): LocalStoreData {
  const toDate = (v: unknown) => (v instanceof Date ? v : new Date(String(v || Date.now())));
  data.users.forEach((u) => {
    u.createdAt = toDate(u.createdAt);
    u.updatedAt = toDate(u.updatedAt);
    if (!u.viewPlanMode) u.viewPlanMode = 'auto';
    if (u.lastExpiryReminderFor === undefined) u.lastExpiryReminderFor = '';
    if (u.shortUid === undefined) u.shortUid = '';
    if (u.passwordHash === undefined) u.passwordHash = '';
    if (!u.authMode) u.authMode = 'google';
    if (!u.eliteRingStyle) u.eliteRingStyle = 'default';
    if (u.visualEffectColor === undefined) u.visualEffectColor = '';
    if (u.visualEffectSecondaryColor === undefined) u.visualEffectSecondaryColor = '';
    if (u.cardAnimations === undefined) u.cardAnimations = '';
    if (u.cardThirdAnimUnlocked === undefined) u.cardThirdAnimUnlocked = false;
    if (u.loadingEffectColor === undefined) u.loadingEffectColor = '';
    if (u.loadingEffectSecondaryColor === undefined) u.loadingEffectSecondaryColor = '';
    if (u.unlockedLoadingEffects === undefined) u.unlockedLoadingEffects = '';
    if (u.lastDailyLoginDate === undefined) u.lastDailyLoginDate = '';
    if (u.email.toLowerCase() === ADMIN_OWNER_EMAIL) {
      u.role = 'super';
      u.adminAuthorized = true;
    }
  });
  data.tasks.forEach((t) => {
    t.createdAt = toDate(t.createdAt);
    t.updatedAt = toDate(t.updatedAt);
  });
  data.calendarEvents.forEach((e) => {
    e.createdAt = toDate(e.createdAt);
  });
  data.notebooks.forEach((n) => {
    n.createdAt = toDate(n.createdAt);
    n.updatedAt = toDate(n.updatedAt);
  });
  data.notePages.forEach((p) => {
    p.createdAt = toDate(p.createdAt);
    p.updatedAt = toDate(p.updatedAt);
  });
  data.examSchedules.forEach((ex) => {
    ex.createdAt = toDate(ex.createdAt);
  });
  data.studyLogs.forEach((l) => {
    l.createdAt = toDate(l.createdAt);
  });
  data.contactMessages.forEach((c) => {
    c.createdAt = toDate(c.createdAt);
  });
  data.userMessages.forEach((m) => {
    m.createdAt = toDate(m.createdAt);
  });
  data.licenseKeys.forEach((k) => {
    k.createdAt = toDate(k.createdAt);
  });
  data.pointTransactions.forEach((pt) => {
    pt.createdAt = toDate(pt.createdAt);
    if (!pt.verificationStatus) pt.verificationStatus = 'pending';
    if (pt.verifiedByLabel === undefined) pt.verifiedByLabel = '';
    if (pt.verificationNote === undefined) pt.verificationNote = '';
    if (pt.verifiedAt === undefined) pt.verifiedAt = '';
  });
  data.notifications.forEach((nt) => {
    nt.createdAt = toDate(nt.createdAt);
  });
  data.studyMaterials.forEach((sm) => {
    sm.createdAt = toDate(sm.createdAt);
    if (sm.description === undefined) sm.description = '';
    if (!sm.pageCount || sm.pageCount < 1) sm.pageCount = 1;
    if (!sm.hourlyRentCost || sm.hourlyRentCost < 5) sm.hourlyRentCost = 10;
    if (!sm.buyCost || sm.buyCost < 5) sm.buyCost = 40;
  });
  (data.materialPurchases || []).forEach((mp) => {
    mp.createdAt = toDate(mp.createdAt);
  });
  (data.examBlueprints || []).forEach((eb) => {
    eb.createdAt = toDate(eb.createdAt);
    eb.updatedAt = toDate(eb.updatedAt);
  });
  (data.userVaultFiles || []).forEach((vf) => {
    vf.createdAt = toDate(vf.createdAt);
  });
  (data.contributorFolders || []).forEach((cf) => {
    cf.createdAt = toDate(cf.createdAt);
  });
  (data.contributorFiles || []).forEach((cfi) => {
    cfi.createdAt = toDate(cfi.createdAt);
  });
  (data.examCountdowns || []).forEach((ec) => {
    ec.createdAt = toDate(ec.createdAt);
  });
  (data.proRefundRequests || []).forEach((rr) => {
    rr.createdAt = toDate(rr.createdAt);
  });
  data.forumRooms = (data.forumRooms || []).map((r) => ({
    ...r,
    createdAt: toDate(r.createdAt),
    updatedAt: toDate(r.updatedAt),
  }));
  data.forumMembers = (data.forumMembers || []).map((m) => ({
    ...m,
    lastReadAt: toDate(m.lastReadAt),
    joinedAt: toDate(m.joinedAt),
  }));
  data.forumPosts = (data.forumPosts || []).map((p) => ({
    ...p,
    createdAt: toDate(p.createdAt),
    updatedAt: toDate(p.updatedAt),
  }));
  data.forumAttempts = (data.forumAttempts || []).map((a) => ({
    ...a,
    createdAt: toDate(a.createdAt),
  }));
  data.forumReplies = (data.forumReplies || []).map((rep) => ({
    ...rep,
    createdAt: toDate(rep.createdAt),
  }));
  data.forumReplyVotes = (data.forumReplyVotes || []).map((v) => ({
    ...v,
    createdAt: toDate(v.createdAt),
  }));
  data.forumAttachments = (data.forumAttachments || []).map((att) => ({
    ...att,
    createdAt: toDate(att.createdAt),
  }));
  data.formulaEquations = (data.formulaEquations || []).map((fe) => ({
    ...fe,
    createdAt: toDate(fe.createdAt),
    updatedAt: toDate(fe.updatedAt),
  }));
  data.coupons = (data.coupons || []).map((c) => ({
    ...c,
    createdAt: toDate(c.createdAt),
  }));
  data.appSubscriptions = (data.appSubscriptions || []).map((a) => ({
    ...a,
    createdAt: toDate(a.createdAt),
  }));
  data.planSubscriptions = (data.planSubscriptions || []).map((p) => ({
    ...p,
    createdAt: toDate(p.createdAt),
  }));
  data.userVaultFiles = (data.userVaultFiles || []).map((vf) => ({
    ...vf,
    createdAt: toDate(vf.createdAt),
  }));
  data.workspaceStates = (data.workspaceStates || []).map((ws) => ({
    ...ws,
    updatedAt: toDate(ws.updatedAt),
  }));
  if (!data.settings || typeof data.settings.contributorWeeklyPoints !== 'number') {
    data.settings = { contributorWeeklyPoints: 120 };
  }
  return data;
}

export function getLocalStore(): LocalStoreData {
  if (cachedStore) return cachedStore;
  ensureDirs();
  if (fs.existsSync(STORE_PATH)) {
    try {
      const rawDisk = fs.readFileSync(STORE_PATH, 'utf8');
      const raw = isEncryptedValue(rawDisk) ? decryptText(rawDisk) : rawDisk;
      const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
      cachedStore = reviveDates({
        seq: parsed.seq || {},
        settings: parsed.settings || { contributorWeeklyPoints: 120 },
        users: parsed.users || [],
        tasks: parsed.tasks || [],
        calendarEvents: parsed.calendarEvents || [],
        notebooks: parsed.notebooks || [],
        notePages: parsed.notePages || [],
        examSchedules: parsed.examSchedules || [],
        studyLogs: parsed.studyLogs || [],
        contactMessages: parsed.contactMessages || [],
        userMessages: parsed.userMessages || [],
        licenseKeys: parsed.licenseKeys || [],
        pointTransactions: parsed.pointTransactions || [],
        notifications: parsed.notifications || [],
        studyMaterials: parsed.studyMaterials || [],
        materialPurchases: parsed.materialPurchases || [],
        examBlueprints: parsed.examBlueprints || [],
        contributorFolders: parsed.contributorFolders || [],
        contributorFiles: parsed.contributorFiles || [],
        examCountdowns: parsed.examCountdowns || [],
        proRefundRequests: parsed.proRefundRequests || [],
        forumRooms: parsed.forumRooms || [],
        forumMembers: parsed.forumMembers || [],
        forumPosts: parsed.forumPosts || [],
        forumAttempts: parsed.forumAttempts || [],
        forumReplies: parsed.forumReplies || [],
        forumReplyVotes: parsed.forumReplyVotes || [],
        forumAttachments: parsed.forumAttachments || [],
        formulaEquations: parsed.formulaEquations || [],
        formulaMeteredSessions: parsed.formulaMeteredSessions || {},
        coupons: parsed.coupons || [],
        appSubscriptions: parsed.appSubscriptions || [],
        planSubscriptions: parsed.planSubscriptions || [],
        userVaultFiles: parsed.userVaultFiles || [],
        workspaceStates: parsed.workspaceStates || [],
      });
      return cachedStore;
    } catch {
      // fall through to fresh store
    }
  }
  cachedStore = {
    seq: {},
    settings: { contributorWeeklyPoints: 120 },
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
    coupons: [],
    appSubscriptions: [],
    planSubscriptions: [],
    userVaultFiles: [],
    workspaceStates: [],
  };
  persistLocalStore();
  return cachedStore;
}

export function persistLocalStore() {
  try {
    ensureDirs();
    if (!cachedStore) return;
    const encrypted = encryptText(JSON.stringify(cachedStore));
    fs.writeFileSync(STORE_PATH, encrypted, 'utf8');
  } catch (err) {
    console.warn('Local store persist warning:', err instanceof Error ? err.message : err);
  }
}

export function nextSeq(table: string): number {
  const store = getLocalStore();
  const next = (store.seq[table] || 0) + 1;
  store.seq[table] = next;
  return next;
}

export function isDbUnavailableError(err: unknown): boolean {
  if (!err) return false;
  const visited = new Set<unknown>();
  const check = (e: unknown): boolean => {
    if (!e || typeof e !== 'object' || visited.has(e)) return false;
    visited.add(e);
    const rec = e as Record<string, unknown>;
    const msg = String(rec.message || '');
    const code = String(rec.code || '');
    const name = String(rec.name || '');
    if (
      code === 'ERR_INVALID_URL' ||
      code === 'ENOENT' ||
      code === 'ENOTFOUND' ||
      code === 'ECONNREFUSED' ||
      code === 'ECONNRESET' ||
      code === 'ECONNABORTED' ||
      code === 'ETIMEDOUT' ||
      code === 'ENETUNREACH' ||
      code === 'EHOSTUNREACH' ||
      code === 'EAI_AGAIN' ||
      code === 'EPIPE' ||
      code === '08001' ||
      code === '08003' ||
      code === '08004' ||
      code === '08006' ||
      code === '28000' ||
      code === '28P01' ||
      code === '3D000' ||
      code === '42P01' ||
      code === '42703' ||
      code === '57P01' ||
      code === '57P02' ||
      code === '57P03' ||
      msg.includes('Invalid URL') ||
      msg.includes('ENOENT') ||
      msg.includes('ENOTFOUND') ||
      msg.includes('ECONNREFUSED') ||
      msg.includes('ECONNRESET') ||
      msg.includes('ENETUNREACH') ||
      msg.includes('EHOSTUNREACH') ||
      msg.includes('EAI_AGAIN') ||
      msg.includes('Connection terminated') ||
      msg.includes('timeout exceeded') ||
      msg.includes('SASL') ||
      msg.includes('timeout') ||
      msg.includes('does not exist') ||
      msg.includes('too many clients') ||
      msg.includes('starting up') ||
      name === 'AggregateError'
    ) {
      if (name === 'AggregateError' && Array.isArray(rec.errors)) {
        return rec.errors.some((sub) => check(sub)) || rec.errors.length === 0;
      }
      return true;
    }
    if (Array.isArray(rec.errors) && rec.errors.some((sub) => check(sub))) {
      return true;
    }
    if (rec.cause) return check(rec.cause);
    return false;
  };
  return check(err);
}
