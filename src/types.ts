export type NavSection =
  | 'dashboard'
  | 'all-apps'
  | 'forum'
  | 'calendar'
  | 'exam-tracker'
  | 'whiteboards'
  | 'tasks'
  | 'notes'
  | 'timers'
  | 'calculator'
  | 'formula-calculator'
  | 'specialized-calculators'
  | 'chemistry-lab'
  | 'physics-lab'
  | 'computer-lab'
  | 'biology-lab'
  | 'motion-3d'
  | 'messages'
  | 'notifications'
  | 'study-materials'
  | 'contributor-console'
  | 'subscriptions'
  | 'pdf-tool'
  | 'workspace'
  | 'my-schedules'
  | 'study-pulse'
  | 'admin'
  | 'super'
  | 'more'
  | 'plans'
  | 'about'
  | 'contact';

export type AppShortcutMap = Partial<Record<NavSection, string>>;

export interface WorkspacePermissionsConfig {
  driveSync: boolean;
  docsExport: boolean;
  sheetsSync: boolean;
  meetRooms: boolean;
}

export interface PointRewardsConfig {
  noteCreate: number;
  calendarStudyEvent: number;
  questionPaperUpload: number;
  studyMaterialUpload: number;
  examTimer30Min: number;
  contributorWeekly: number;
  forumSatisfactoryAnswer: number;
}

export type LoadingScreenStyle =
  | 'tech-circles'
  | 'quantum-lattice'
  | 'horizon-prism'
  | 'aurora-nebula'
  | 'minimal-crest';

export type TransitionEffectStyle =
  | 'gateway-zoom'
  | 'iris-warp'
  | 'depth-slide'
  | 'optical-focus'
  | 'none';

export type FlipCardContentMode =
  | 'colors'
  | 'emojis'
  | 'numbers'
  | 'chars'
  | 'binary'
  | 'letters'
  | 'alphanumeric'
  | 'playing-cards';

export type ProfileStatusOption = 'studying' | 'focus' | 'exam' | 'available' | 'break';
export type UiDensityOption = 'comfortable' | 'compact';
export type FontStyleOption = 'sans' | 'serif' | 'mono';
export type CardRadiusOption = 'rounded' | 'standard' | 'sharp';

export interface DbUser {
  id: number;
  uid: string;
  shortUid: string;
  email: string;
  displayName: string;
  username: string;
  photoUrl: string;
  plan: 'free' | 'basic' | 'pro' | 'elite' | string;
  viewPlanMode?: 'auto' | 'basic' | string;
  role: 'user' | 'contributor' | 'admin' | 'super' | string;
  authMode?: 'google' | 'password' | string;
  hasPassword?: boolean;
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
  cardAnimations?: string[];
  cardThirdAnimUnlocked?: boolean;
  bio?: string;
  studyGoal?: string;
  profileStatus?: ProfileStatusOption | string;
  uiDensity?: UiDensityOption | string;
  fontStyle?: FontStyleOption | string;
  cardRadius?: CardRadiusOption | string;
  gatewayTransitions?: boolean;
  loadingScreenStyle?: LoadingScreenStyle | string;
  transitionEffect?: TransitionEffectStyle | string;
  unlockedLoadingCustomization?: boolean;
  loadingEffectColor?: string;
  loadingEffectSecondaryColor?: string;
  unlockedLoadingEffects?: string[];
  lastDailyLoginDate?: string;
  activeProGifted?: boolean;
  lastExpiryReminderFor?: string;
  contributorApproved: boolean;
  contributorRequested: boolean;
  adminAuthorized: boolean;
  adminFirstGiftClaimed: boolean;
  lastWeeklyGrantWeek: string;
  spectraUrl: string;
  driveFolderId: string;
  scheduleSheetId: string;
  workspacePermissions?: WorkspacePermissionsConfig;
  createdAt?: string;
}

export interface ContributorFolderItem {
  id: number;
  userId: number;
  username: string;
  name: string;
  parentId: number | null;
  path: string;
  driveFolderId: string;
  masterDriveFolderId: string;
  createdAt: string;
}

export interface ContributorFileItem {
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
  createdAt: string;
}

export interface SavedAccountEntry {
  uid: string;
  shortUid: string;
  email: string;
  displayName: string;
  username: string;
  photoUrl: string;
  role: string;
  plan: string;
  authMode: 'google' | 'password';
  passwordToken?: string;
  token?: string;
  lastUsedAt: string;
}

export interface ToolUserSummary {
  id: number;
  shortUid: string;
  email: string;
  displayName: string;
  username: string;
  plan: string;
  role: string;
  contributorApproved: boolean;
  photoUrl?: string;
  eliteVisualEffects?: boolean;
  eliteRingStyle?: string;
  visualEffectColor?: string;
  visualEffectSecondaryColor?: string;
  cardAnimations?: string[];
}

export interface CreditContributorItem {
  id: number;
  displayName: string;
  username: string;
  shortUid: string;
  plan: string;
  role: string;
  contributorApproved: boolean;
  photoUrl: string;
  eliteVisualEffects?: boolean;
  eliteRingStyle?: string;
  visualEffectColor?: string;
  visualEffectSecondaryColor?: string;
}

export interface WhiteboardShareMailSpec {
  kind: 'whiteboard_share';
  roomId: string;
  boardTitle: string;
  permission: WhiteboardSharePermission;
}

export interface InAppMessageItem {
  id: number;
  senderId: number;
  recipientId: number | null;
  senderEmail: string;
  senderUsername: string;
  recipientEmail: string;
  recipientUsername: string;
  visibility: 'direct' | 'self' | 'public' | string;
  isAdminMail: boolean;
  recipientSummary: string;
  subject: string;
  body: string;
  bodyHtml?: string;
  attachments?: ForumAttachmentItem[];
  questionSpec?: ForumQuestionSpec | WhiteboardShareMailSpec | null;
  attachmentTitle: string;
  attachmentNoteId: number | null;
  isRead: boolean;
  createdAt: string;
}

export type ExamPreset =
  | 'JEE Main'
  | 'JEE Advanced'
  | 'NEET UG'
  | 'ISC'
  | 'CBSE'
  | 'CUET'
  | 'Competitive / Custom';

export type QuestionFieldType =
  | 'mcq_single'
  | 'mcq_multi'
  | 'integer'
  | 'double'
  | 'matrix_match'
  | 'assertion_reason'
  | 'comprehension'
  | 'subjective';

export interface ForumQuestionOption {
  id: string; // 'A', 'B', 'C', 'D', 'E', 'F'
  text: string;
}

export interface ForumQuestionSpec {
  examPreset: ExamPreset;
  subject: string;
  topic?: string;
  fieldType: QuestionFieldType;
  options?: ForumQuestionOption[];
  integerMin?: number;
  integerMax?: number;
  numericTolerance?: number;
  unit?: string;
  matrixRows?: { id: string; label: string }[]; // e.g., P, Q, R, S
  matrixCols?: { id: string; label: string }[]; // e.g., 1, 2, 3, 4, 5
  matrixMultiMatch?: boolean;
  assertionText?: string;
  reasonText?: string;
  passageText?: string;
  subQuestionType?: 'mcq_single' | 'mcq_multi' | 'integer' | 'double' | 'subjective';
  positiveMarks?: number;
  negativeMarks?: number;
  revealMode: 'after_attempt' | 'immediate';
  hasOfficialKey?: boolean;
}

export interface ForumAnswerKey {
  selectedOption?: string;
  selectedOptions?: string[];
  integerValue?: number | null;
  doubleValue?: number | null;
  matrixMap?: Record<string, string[]>;
  subjectiveAnswer?: string;
}

export interface ForumAttemptPayload {
  selectedOption?: string;
  selectedOptions?: string[];
  integerValue?: string;
  doubleValue?: string;
  matrixMap?: Record<string, string[]>;
  subjectiveText?: string;
}

export interface ForumAttachmentItem {
  id: number;
  postId?: number | null;
  replyId?: number | null;
  messageId?: number | null;
  uploaderId: number;
  fileName: string;
  storedFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  pageCount: number;
  kind: 'image' | 'pdf';
  url: string;
  createdAt: string;
}

export interface ForumAuthorSummary {
  id: number;
  displayName: string;
  username: string;
  shortUid: string;
  photoUrl: string;
  plan: string;
  role: string;
  contributorApproved: boolean;
}

export interface ForumRoomMemberSummary extends ForumAuthorSummary {
  memberRole: 'owner' | 'member';
  joinedAt: string;
}

export interface ForumRoomItem {
  id: number;
  roomType: 'global_qa' | 'group' | 'dm';
  title: string;
  description: string;
  subject: string;
  dmKey: string;
  createdById: number;
  memberCount: number;
  unreadCount: number;
  lastMessagePreview?: string;
  lastActivityAt: string;
  members?: ForumRoomMemberSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface ForumAttemptItem {
  id: number;
  postId: number;
  userId: number;
  author?: ForumAuthorSummary;
  attemptPayload: ForumAttemptPayload;
  isCorrect: boolean | null;
  scoreNote: string;
  createdAt: string;
}

export interface ForumReplyItem {
  id: number;
  postId: number;
  authorId: number;
  author: ForumAuthorSummary;
  parentReplyId: number | null;
  replyKind: 'solution' | 'opinion' | 'refinement' | 'message';
  contentHtml: string;
  contentText: string;
  attachments: ForumAttachmentItem[];
  attemptPayload?: ForumAttemptPayload | null;
  isAcceptedSolution: boolean;
  acceptedPointsAwarded: number;
  upvoteCount: number;
  viewerHasUpvoted: boolean;
  createdAt: string;
}

export interface ForumPostItem {
  id: number;
  roomId: number;
  authorId: number;
  author: ForumAuthorSummary;
  postKind: 'message' | 'question';
  title: string;
  contentHtml: string;
  contentText: string;
  subject: string;
  examBoard: string;
  questionSpec: ForumQuestionSpec | null;
  answerKey: ForumAnswerKey | null; // Hidden server-side until attempted or immediate/author
  officialExplanationHtml: string;
  attachments: ForumAttachmentItem[];
  isSolved: boolean;
  acceptedReplyId: number | null;
  replyCount: number;
  attemptCount: number;
  myAttempt: ForumAttemptItem | null;
  replies?: ForumReplyItem[];
  createdAt: string;
  updatedAt: string;
}

export type ForumSocketEvent =
  | { type: 'ws:ready'; userId: number; connectionId: string }
  | { type: 'room:created'; room: ForumRoomItem }
  | { type: 'room:updated'; room: ForumRoomItem }
  | { type: 'post:created'; roomId: number; post: ForumPostItem }
  | { type: 'post:updated'; roomId: number; post: ForumPostItem }
  | { type: 'reply:created'; roomId: number; postId: number; reply: ForumReplyItem }
  | { type: 'reply:voted'; roomId: number; postId: number; replyId: number; upvoteCount: number; userId: number; voted: boolean }
  | { type: 'attempt:created'; roomId: number; postId: number; attemptCount: number; attempt?: ForumAttemptItem }
  | { type: 'post:satisfied'; roomId: number; postId: number; replyId: number; solverUserId: number; pointsAwarded: number; solverNewPoints?: number }
  | { type: 'typing:state'; roomId: number; postId?: number | null; userId: number; username: string; displayName: string; isTyping: boolean }
  | { type: 'presence:room'; roomId: number; onlineUserIds: number[] }
  | { type: 'mail:new'; message: InAppMessageItem }
  | { type: 'points:updated'; userId: number; points: number; delta: number; reason: string };

export interface ContactMessageItem {
  id: number;
  userId: number | null;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

export interface LicenseKeyItem {
  id: number;
  keyCode: string;
  keyType: 'pro' | 'elite' | 'admin' | string;
  durationMonths?: number;
  sourceType?: 'points' | 'admin_gift' | 'super_grant' | string;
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
  status: 'unused' | 'active' | 'expired' | 'cancelled' | string;
  createdAt: string;
}

export interface ExamBlueprintItem {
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
  createdAt: string;
  updatedAt: string;
}

export interface PointTransactionItem {
  id: number;
  userId: number;
  amount: number;
  reason: string;
  category: string;
  verificationStatus?: 'pending' | 'verified' | 'reverted' | 'dismissed' | string;
  verifiedByUserId?: number | null;
  verifiedByLabel?: string;
  verificationNote?: string;
  verifiedAt?: string;
  revertedTransactionId?: number | null;
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  userId: number | null;
  senderId: number | null;
  senderLabel: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export interface StudyMaterialItem {
  id: number;
  uploaderId: number;
  uploaderEmail: string;
  uploaderName: string;
  title: string;
  subject: string;
  category: 'question_paper' | 'study_notes' | 'booklet' | 'archive' | string;
  mediaKind?: 'pdf' | 'photo' | 'video' | 'text' | 'word' | 'excel' | 'ppt' | 'recording' | string;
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
  createdAt: string;
}

export interface MaterialPurchaseItem {
  id: number;
  materialId: number;
  materialTitle: string;
  buyerId: number;
  buyerEmail: string;
  buyerName: string;
  uploaderId: number;
  accessType: 'rent' | 'buy' | string;
  hours: number;
  hourlyRate: number;
  pageCount: number;
  baseCost?: number;
  platformFee?: number;
  discountPercent?: number;
  couponCode?: string;
  totalCost: number;
  status?: 'active' | 'cancelled' | 'expired' | string;
  cancelledAt?: string;
  refundAmount?: number;
  expiresAt: string;
  createdAt: string;
}

export interface AppSubscriptionItem {
  id: number;
  userId: number;
  appKey: string;
  appName: string;
  billingMode: 'metered_hourly' | 'subscription' | string;
  hourlyRate: number;
  baseCost: number;
  platformFee: number;
  discountPercent: number;
  couponCode: string;
  totalCost: number;
  status: 'active' | 'paused' | 'cancelled' | 'expired' | string;
  startedAt: string;
  expiresAt: string;
  cancelledAt?: string;
  refundAmount?: number;
  createdAt: string;
}

export interface PlanSubscriptionItem {
  id: number;
  userId: number;
  tier: 'pro' | 'elite' | string;
  term: 'monthly' | 'annual' | string;
  sourceType: 'points' | 'key' | 'admin_gift' | 'super_grant' | string;
  keyCode: string;
  noRefund: boolean;
  baseCost: number;
  platformFee: number;
  couponCode: string;
  totalCost: number;
  status: 'active' | 'cancelled' | 'expired' | string;
  startedAt: string;
  expiresAt: string;
  cancelledAt?: string;
  refundAmount?: number;
  createdAt: string;
}

export interface CouponItem {
  id: number;
  code: string;
  description: string;
  scope:
    | 'all'
    | 'all_plans'
    | 'pro_plan'
    | 'elite_plan'
    | 'apps_metered'
    | 'all_repository'
    | 'repository_rent'
    | 'repository_buy'
    | 'all_customization'
    | 'card_animations'
    | 'loading_effects'
    | string;
  discountType: 'percent' | 'flat' | string;
  discountValue: number;
  maxUses: number;
  usedCount: number;
  expiresAt: string;
  active: boolean;
  isBroadcasted?: boolean;
  broadcastedAt?: string;
  conditionType?: 'none' | 'bogo' | 'min_spend' | 'min_units' | string;
  conditionValue?: number;
  conditionNote?: string;
  createdByUserId: number;
  createdAt: string;
}

export interface StudyTask {
  id: number;
  userId: number;
  title: string;
  description: string;
  subject: string;
  priority: 'low' | 'medium' | 'high';
  status: 'todo' | 'in_progress' | 'done';
  dueDate: string;
  dueTime: string;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEventItem {
  id: number;
  userId: number;
  title: string;
  eventDate: string;
  eventTime: string;
  category: string;
  notes: string;
  meetLink: string;
  createdAt: string;
}

export interface StudyNotebook {
  id: number;
  userId: number;
  title: string;
  subject: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteBlockItem {
  id: string;
  type: 'heading' | 'text' | 'checklist' | 'formula' | 'image';
  content: string;
  fontSize?: number;
  checked?: boolean;
}

export interface A4PageItem {
  id: string;
  pageNumber: number;
  title?: string;
  blocks: NoteBlockItem[];
}

export interface StudyNotePage {
  id: number;
  notebookId: number;
  userId: number;
  sectionName: string;
  title: string;
  pagesData: A4PageItem[];
  pointsAwarded?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ExamScheduleItem {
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
  createdAt: string;
}

export interface StudyLogItem {
  id: number;
  userId: number;
  mode: string;
  label: string;
  durationSeconds: number;
  createdAt: string;
}

export interface GA4ReportResponse {
  configured: boolean;
  trackingConfigured: boolean;
  measurementId: string;
  propertyId?: string;
  serviceAccountEmail?: string;
  range: '7d' | '28d' | '90d';
  fetchedAt: string;
  cached?: boolean;
  reason?: string;
  realtimeActiveUsers: number;
  overview: {
    activeUsers: number;
    newUsers: number;
    sessions: number;
    engagedSessions: number;
    pageViews: number;
    engagementRate: number;
    avgSessionDurationSec: number;
  };
  daily: {
    date: string;
    activeUsers: number;
    sessions: number;
    pageViews: number;
  }[];
  topPages: {
    path: string;
    title: string;
    pageViews: number;
    activeUsers: number;
  }[];
  devices: {
    device: string;
    activeUsers: number;
    sessions: number;
  }[];
  countries: {
    country: string;
    activeUsers: number;
  }[];
}

export interface SuperUserPointRow extends DbUser {
  pointsEarned: number;
  pointsSpent: number;
  txCount: number;
  materialsCount: number;
  notesCount: number;
  tasksCount: number;
}

export interface SuperAuditTransactionItem extends PointTransactionItem {
  userEmail: string;
  username: string;
  displayName: string;
  shortUid: string;
  currentBalance?: number;
}

export interface AdminPointTransactionsResponse {
  summary: {
    total: number;
    pending: number;
    verified: number;
    reverted: number;
    dismissed: number;
  };
  transactions: SuperAuditTransactionItem[];
}

export interface SuperUsersPointsResponse {
  summary: {
    totalUsers: number;
    totalPointsCirculating: number;
    totalPointsEarned: number;
    totalPointsSpent: number;
    proUsers: number;
    eliteUsers?: number;
    basicUsers: number;
    approvedContributors: number;
    contributorWeeklyPoints: number;
  };
  users: SuperUserPointRow[];
  recentTransactions: SuperAuditTransactionItem[];
}

export interface ExamCountdownItem {
  id: number;
  userId: number | null;
  scope: 'admin' | 'user' | string;
  title: string;
  category: string;
  targetDate: string;
  targetTime: string;
  pinnedByDefault: boolean;
  createdByLabel: string;
  createdAt: string;
}

export type DashboardWidgetId =
  | 'metrics'
  | 'study-advisor'
  | 'weather-focus'
  | 'weather-mini'
  | 'exam-tracker'
  | 'exam-countdowns'
  | 'tasks'
  | 'schedule'
  | 'monthly-calendar'
  | 'forum-highlights'
  | 'purchased-materials'
  | 'whiteboards'
  | 'notes'
  | 'timers'
  | 'calculators'
  | 'pdf-studio'
  | 'workspace-vault'
  | 'virtual-labs'
  | 'tool-mail'
  | 'study-materials'
  | 'subscriptions'
  | 'contributor-console'
  | 'admin-console'
  | 'super-console'
  | 'quick-actions';

export interface DashboardTileSize {
  colSpan: 1 | 2;
  rowSpan: 1 | 2;
}

export interface DashboardPreferences {
  order: DashboardWidgetId[];
  hidden: DashboardWidgetId[];
  sizes?: Partial<Record<DashboardWidgetId, DashboardTileSize>>;
}

export interface ProRefundRequestItem {
  id: number;
  userId: number;
  userEmail: string;
  username: string;
  displayName: string;
  shortUid: string;
  planTerm: string;
  refundBasis: 'time_remaining_minus_5' | 'flat_60_percent' | string;
  pointsPaid: number;
  remainingPercent: number;
  remainingDays: number;
  totalDays: number;
  requestedRefundPoints: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | string;
  adminNote: string;
  reviewedByLabel: string;
  reviewedAt: string;
  createdAt: string;
}

export interface FormulaSymbolDef {
  symbol: string;
  meaning: string;
  unit?: string;
}

export interface FormulaEquationItem {
  id: number;
  authorId: number;
  authorName: string;
  authorUsername: string;
  title: string;
  subject: string;
  caseName?: string;
  expression: string;
  description: string;
  symbols: FormulaSymbolDef[];
  createdAt: string;
  updatedAt: string;
}

export interface FormulaAccessStatus {
  accessMode: 'pro' | 'metered';
  hasAccess: boolean;
  proIncluded: boolean;
  enabled: boolean;
  hourlyRate: number;
  quarterMinutes: number;
  quarterNumber: number;
  quarterExpiresAt: string;
  lastChargedPoints: number;
  nextQuarterCost: number;
  totalSessionPoints: number;
  needsRenewal?: boolean;
  points?: number;
}

export interface ForumHighlightItem {
  id: number;
  roomId: number;
  roomTitle: string;
  postKind: 'question' | 'message';
  title: string;
  contentPreview: string;
  subject: string;
  examBoard: string;
  authorName: string;
  authorUsername: string;
  isSolved: boolean;
  replyCount: number;
  attemptCount: number;
  popularityScore: number;
  createdAt: string;
}

export interface ForumHighlightsResponse {
  popular: ForumHighlightItem[];
  recent: ForumHighlightItem[];
}

export interface UserVaultFileItem {
  id: number;
  userId: number;
  username: string;
  planTier: 'BASIC' | 'PRO' | 'ELITE' | string;
  category: 'drive_file' | 'doc' | 'schedule_sheet' | 'tasks_sheet' | 'exam_sheet' | string;
  fileName: string;
  storedFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  masterDriveFileId: string;
  masterDriveWebLink: string;
  encryptedDriveName?: string;
  createdAt: string;
}

export interface UserVaultStatusResponse {
  files: UserVaultFileItem[];
  usedBytes: number;
  quotaBytes: number;
  quotaMb: number;
  remainingBytes: number;
  quotaLabel: string;
  tierFolder: 'BASIC' | 'PRO' | 'ELITE' | string;
  masterFolderPath: string;
  masterFolderSegments: string[];
}

export type SidenavAnimationStyle =
  | 'slide'
  | 'zoom'
  | 'bounce'
  | 'elastic'
  | 'fade-scale';

export interface SidenavAppearancePrefs {
  animation: SidenavAnimationStyle;
  glowEnabled: boolean;
  glowIntensity: 'subtle' | 'medium' | 'vivid';
  dimBackground: boolean;
  dimOpacity: number;
}

export type ComputerLabComponentId =
  | 'blueprint'
  | 'problem'
  | 'algorithm'
  | 'code-editor'
  | 'vdt-checker'
  | 'dry-run'
  | 'execution-cases'
  | 'console-io';

export type ComputerLabComponentSize = 'compact' | 'normal' | 'large';

export interface ComputerLabComponentPref {
  id: ComputerLabComponentId;
  visible: boolean;
  size: ComputerLabComponentSize;
  span: 'half' | 'full';
}

export interface ComputerLabLayoutPrefs {
  order: ComputerLabComponentId[];
  items: Record<ComputerLabComponentId, ComputerLabComponentPref>;
}

export interface ChemistryLabSpecs {
  testTubeCapacityMl: number;
  pipetteCapacityMl: number;
  buretteCapacityMl: number;
  buretteLeastCountMl: number;
  beakerCapacityMl: number;
  beakerLeastCountMl: number;
  dropVolumeMl: number;
  updatedAt: string;
}

export type WhiteboardSharePermission = 'collab' | 'view';

