import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Coins,
  KeyRound,
  Mail,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { UserAvatarBadge } from './UserAvatarBadge';

export const DUMMY_ADMIN_SANDBOX_KEY = 'asan_dummy_admin_sandbox_v1';

export interface DummyUserRecord {
  id: number;
  shortUid: string;
  displayName: string;
  username: string;
  email: string;
  plan: 'basic' | 'pro' | 'elite';
  role: 'user' | 'contributor' | 'admin';
  authMode: 'google' | 'password';
  points: number;
  contributorApproved: boolean;
  contributorRequested: boolean;
  adminAuthorized: boolean;
  createdAt: string;
}

export interface DummyRefundRequest {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  planTerm: 'monthly' | 'annual';
  refundPoints: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  createdAt: string;
}

export interface DummyPointClaim {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  claimType: 'question_paper' | 'study_timer' | 'forum_answer';
  title: string;
  requestedPoints: number;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface DummyLicenseKey {
  id: number;
  keyCode: string;
  keyType: 'pro' | 'elite';
  term: 'monthly' | 'annual';
  issuedToEmail: string;
  status: 'unused' | 'active' | 'revoked';
  expiresAt: string;
  createdAt: string;
}

export interface DummyCountdown {
  id: number;
  title: string;
  category: string;
  targetDate: string;
  pinnedDefault: boolean;
}

export interface DummyStudyMaterial {
  id: number;
  title: string;
  subject: string;
  uploaderName: string;
  uploaderEmail: string;
  pricePoints: number;
  sizeBytes: number;
  createdAt: string;
}

export interface DummyAuditLog {
  id: number;
  actor: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

export interface DummyAdminSandboxState {
  modeView: 'admin' | 'super';
  contributorWeeklyPoints: number;
  users: DummyUserRecord[];
  refundRequests: DummyRefundRequest[];
  pointClaims: DummyPointClaim[];
  licenseKeys: DummyLicenseKey[];
  countdowns: DummyCountdown[];
  materials: DummyStudyMaterial[];
  auditLogs: DummyAuditLog[];
}

function daysFromNowIso(days: number): string {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

function generateKeyCode(length: 8 | 12): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function generateShortUid(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 5; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function createInitialDummyAdminState(
  initialTab: 'admin' | 'super' = 'admin'
): DummyAdminSandboxState {
  const now = new Date().toISOString();
  return {
    modeView: initialTab,
    contributorWeeklyPoints: 120,
    users: [
      {
        id: 101,
        shortUid: 'ARV92',
        displayName: 'Aarav Verma',
        username: 'aarav_jee',
        email: 'aarav.verma@sandbox.edu',
        plan: 'elite',
        role: 'contributor',
        authMode: 'google',
        points: 2450,
        contributorApproved: true,
        contributorRequested: false,
        adminAuthorized: false,
        createdAt: now,
      },
      {
        id: 102,
        shortUid: 'PRI41',
        displayName: 'Priya Nair',
        username: 'priya_neet',
        email: 'priya.nair@sandbox.edu',
        plan: 'pro',
        role: 'admin',
        authMode: 'google',
        points: 1840,
        contributorApproved: true,
        contributorRequested: false,
        adminAuthorized: true,
        createdAt: now,
      },
      {
        id: 103,
        shortUid: 'KRN77',
        displayName: 'Karan Mehta',
        username: 'karan_math',
        email: 'karan.mehta@sandbox.edu',
        plan: 'basic',
        role: 'user',
        authMode: 'password',
        points: 615,
        contributorApproved: false,
        contributorRequested: true,
        adminAuthorized: false,
        createdAt: now,
      },
      {
        id: 104,
        shortUid: 'ZOY18',
        displayName: 'Zoya Khan',
        username: 'zoya_chem',
        email: 'zoya.khan@sandbox.edu',
        plan: 'pro',
        role: 'user',
        authMode: 'google',
        points: 920,
        contributorApproved: false,
        contributorRequested: false,
        adminAuthorized: false,
        createdAt: now,
      },
      {
        id: 105,
        shortUid: 'DEV88',
        displayName: 'Rohan Das',
        username: 'rohan_physics',
        email: 'rohan.das@sandbox.edu',
        plan: 'basic',
        role: 'user',
        authMode: 'password',
        points: 340,
        contributorApproved: false,
        contributorRequested: true,
        adminAuthorized: false,
        createdAt: now,
      },
      {
        id: 106,
        shortUid: 'MRA54',
        displayName: 'Meera Iyer',
        username: 'meera_bio',
        email: 'meera.iyer@sandbox.edu',
        plan: 'elite',
        role: 'contributor',
        authMode: 'google',
        points: 3110,
        contributorApproved: true,
        contributorRequested: false,
        adminAuthorized: false,
        createdAt: now,
      },
      {
        id: 107,
        shortUid: 'VIK30',
        displayName: 'Vikram Singh',
        username: 'vikram_cuet',
        email: 'vikram.singh@sandbox.edu',
        plan: 'basic',
        role: 'user',
        authMode: 'password',
        points: 180,
        contributorApproved: false,
        contributorRequested: false,
        adminAuthorized: false,
        createdAt: now,
      },
    ],
    refundRequests: [
      {
        id: 301,
        userId: 104,
        userName: 'Zoya Khan',
        userEmail: 'zoya.khan@sandbox.edu',
        planTerm: 'monthly',
        refundPoints: 425,
        reason: 'Purchased monthly Pro accidentally instead of waiting for group license.',
        status: 'pending',
        adminNote: '',
        createdAt: now,
      },
    ],
    pointClaims: [
      {
        id: 401,
        userId: 103,
        userName: 'Karan Mehta',
        userEmail: 'karan.mehta@sandbox.edu',
        claimType: 'question_paper',
        title: 'JEE Main 2025 Shift 1 Mathematics Solved Paper PDF',
        requestedPoints: 75,
        status: 'pending',
        createdAt: now,
      },
      {
        id: 402,
        userId: 105,
        userName: 'Rohan Das',
        userEmail: 'rohan.das@sandbox.edu',
        claimType: 'forum_answer',
        title: 'Detailed Rotational Inertia derivation in Physics Q&A',
        requestedPoints: 25,
        status: 'pending',
        createdAt: now,
      },
    ],
    licenseKeys: [
      {
        id: 501,
        keyCode: 'PRO8K2M9',
        keyType: 'pro',
        term: 'monthly',
        issuedToEmail: 'zoya.khan@sandbox.edu',
        status: 'active',
        expiresAt: daysFromNowIso(28),
        createdAt: now,
      },
      {
        id: 502,
        keyCode: 'ELT49X7Q2W8Z',
        keyType: 'elite',
        term: 'annual',
        issuedToEmail: 'meera.iyer@sandbox.edu',
        status: 'unused',
        expiresAt: daysFromNowIso(365),
        createdAt: now,
      },
    ],
    countdowns: [
      {
        id: 601,
        title: 'JEE Main Session 2 (Mock)',
        category: 'National Exam',
        targetDate: daysFromNowIso(45),
        pinnedDefault: true,
      },
      {
        id: 602,
        title: 'NEET UG Final Countdown (Mock)',
        category: 'Medical Entrance',
        targetDate: daysFromNowIso(72),
        pinnedDefault: false,
      },
    ],
    materials: [
      {
        id: 701,
        title: 'Electrostatics Formula & PYQ Compendium',
        subject: 'Physics',
        uploaderName: 'Aarav Verma',
        uploaderEmail: 'aarav.verma@sandbox.edu',
        pricePoints: 40,
        sizeBytes: 3_420_000,
        createdAt: now,
      },
      {
        id: 702,
        title: 'Organic Reaction Mechanisms Mindmap Pack',
        subject: 'Chemistry',
        uploaderName: 'Meera Iyer',
        uploaderEmail: 'meera.iyer@sandbox.edu',
        pricePoints: 55,
        sizeBytes: 5_180_000,
        createdAt: now,
      },
    ],
    auditLogs: [
      {
        id: 801,
        actor: 'Sandbox System',
        action: 'INITIALIZED',
        target: 'Dummy Admin Workspace',
        detail: 'Loaded 7 dummy users, 2 verification claims, 1 refund request, and 2 license keys.',
        createdAt: now,
      },
    ],
  };
}

export function resetDummyAdminSandboxStore(
  initialTab: 'admin' | 'super' = 'admin'
): DummyAdminSandboxState {
  const fresh = createInitialDummyAdminState(initialTab);
  try {
    localStorage.setItem(DUMMY_ADMIN_SANDBOX_KEY, JSON.stringify(fresh));
  } catch {
    // ignore
  }
  return fresh;
}

function loadSandboxState(initialTab: 'admin' | 'super'): DummyAdminSandboxState {
  try {
    const raw = localStorage.getItem(DUMMY_ADMIN_SANDBOX_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DummyAdminSandboxState>;
      if (Array.isArray(parsed.users) && parsed.users.length > 0) {
        return {
          ...createInitialDummyAdminState(initialTab),
          ...parsed,
          modeView: initialTab,
        };
      }
    }
  } catch {
    // ignore
  }
  return resetDummyAdminSandboxStore(initialTab);
}

interface DummyAdminSandboxViewProps {
  initialTab?: 'admin' | 'super';
}

type SandboxSectionTab = 'overview' | 'users' | 'queues' | 'keys' | 'materials';

export const DummyAdminSandboxView: React.FC<DummyAdminSandboxViewProps> = ({
  initialTab = 'admin',
}) => {
  const [state, setState] = useState<DummyAdminSandboxState>(() => loadSandboxState(initialTab));
  const [activeTab, setActiveTab] = useState<SandboxSectionTab>('overview');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Sync modeView when navigated directly between admin/super routes
  useEffect(() => {
    setState((prev) => ({ ...prev, modeView: initialTab }));
  }, [initialTab]);

  // Persist changes locally
  useEffect(() => {
    try {
      localStorage.setItem(DUMMY_ADMIN_SANDBOX_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  // Filters & forms
  const [searchTerm, setSearchTerm] = useState('');
  const [userFilter, setUserFilter] = useState<
    'all' | 'elite' | 'pro' | 'basic' | 'contributors' | 'pending_contrib' | 'admins'
  >('all');
  const [sortBy, setSortBy] = useState<'points_desc' | 'points_asc' | 'name_asc'>('points_desc');

  // Add Dummy User Form
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPlan, setNewUserPlan] = useState<'basic' | 'pro' | 'elite'>('basic');
  const [newUserRole, setNewUserRole] = useState<'user' | 'contributor' | 'admin'>('user');
  const [newUserPoints, setNewUserPoints] = useState('500');

  // Points Adjust Form
  const [ptsTargetId, setPtsTargetId] = useState<string>('103');
  const [ptsOp, setPtsOp] = useState<'add' | 'deduct'>('add');
  const [ptsAmount, setPtsAmount] = useState('150');
  const [ptsReason, setPtsReason] = useState('');

  // Key Generator Form
  const [keyType, setKeyType] = useState<'pro' | 'elite'>('pro');
  const [keyTerm, setKeyTerm] = useState<'monthly' | 'annual'>('monthly');
  const [keyEmail, setKeyEmail] = useState('');

  // Countdown Form
  const [cdTitle, setCdTitle] = useState('');
  const [cdCategory, setCdCategory] = useState('National Exam');
  const [cdDate, setCdDate] = useState(daysFromNowIso(30));

  // Refund notes & Admin mail
  const [refundNotes, setRefundNotes] = useState<Record<number, string>>({});
  const [mailTarget, setMailTarget] = useState('all');
  const [mailSubject, setMailSubject] = useState('');
  const [mailBody, setMailBody] = useState('');
  const [stipendInput, setStipendInput] = useState(String(state.contributorWeeklyPoints));

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => {
      setStatusMsg((cur) => (cur === msg ? null : cur));
    }, 4500);
  };

  const appendAudit = (
    prev: DummyAdminSandboxState,
    action: string,
    target: string,
    detail: string
  ): DummyAuditLog[] => {
    const entry: DummyAuditLog = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      actor: prev.modeView === 'super' ? 'Dummy Super' : 'Dummy Admin',
      action,
      target,
      detail,
      createdAt: new Date().toISOString(),
    };
    return [entry, ...prev.auditLogs].slice(0, 40);
  };

  const handleResetAll = () => {
    const fresh = resetDummyAdminSandboxStore(state.modeView);
    setState(fresh);
    setStipendInput(String(fresh.contributorWeeklyPoints));
    flashStatus('Dummy Admin sandbox restored to default test dataset.');
  };

  const handleAddDummyUser = (e: React.FormEvent) => {
    e.preventDefault();
    const displayName = newUserName.trim() || 'Test Student';
    const cleanSlug = displayName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'student';
    const email = (newUserEmail.trim() || `${cleanSlug}@sandbox.edu`).toLowerCase();
    const points = Math.max(0, Number(newUserPoints) || 500);
    const id = Date.now() + Math.floor(Math.random() * 1000);
    const created: DummyUserRecord = {
      id,
      shortUid: generateShortUid(),
      displayName,
      username: `${cleanSlug}_${String(id).slice(-3)}`,
      email,
      plan: newUserPlan,
      role: newUserRole,
      authMode: 'password',
      points,
      contributorApproved: newUserRole === 'contributor' || newUserRole === 'admin',
      contributorRequested: false,
      adminAuthorized: newUserRole === 'admin',
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      users: [created, ...prev.users],
      auditLogs: appendAudit(
        prev,
        'USER_CREATED',
        `${created.displayName} (@${created.username})`,
        `Created dummy ${created.plan.toUpperCase()} ${created.role} with ${created.points} pts`
      ),
    }));
    setNewUserName('');
    setNewUserEmail('');
    setShowAddUser(false);
    flashStatus(`Created dummy user ${created.displayName} (${created.shortUid}).`);
  };

  const handleUpdateUserPlan = (userId: number, plan: 'basic' | 'pro' | 'elite') => {
    setState((prev) => {
      const target = prev.users.find((u) => u.id === userId);
      if (!target) return prev;
      return {
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, plan } : u)),
        auditLogs: appendAudit(
          prev,
          'PLAN_UPDATED',
          target.email,
          `Changed plan from ${target.plan.toUpperCase()} to ${plan.toUpperCase()}`
        ),
      };
    });
    flashStatus(`Updated dummy user plan to ${plan.toUpperCase()}.`);
  };

  const handleToggleContributor = (userId: number, approve: boolean) => {
    setState((prev) => {
      const target = prev.users.find((u) => u.id === userId);
      if (!target) return prev;
      const nextRole: DummyUserRecord['role'] =
        target.role === 'admin' ? 'admin' : approve ? 'contributor' : 'user';
      return {
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId
            ? {
                ...u,
                contributorApproved: approve,
                contributorRequested: false,
                role: nextRole,
              }
            : u
        ),
        auditLogs: appendAudit(
          prev,
          approve ? 'CONTRIB_APPROVED' : 'CONTRIB_REVOKED',
          target.email,
          approve ? 'Approved contributor access in sandbox' : 'Revoked contributor access'
        ),
      };
    });
    flashStatus(approve ? 'Approved contributor tag for dummy user.' : 'Revoked contributor tag.');
  };

  const handleToggleAdmin = (userId: number, authorize: boolean) => {
    setState((prev) => {
      const target = prev.users.find((u) => u.id === userId);
      if (!target) return prev;
      const nextRole: DummyUserRecord['role'] = authorize
        ? 'admin'
        : target.contributorApproved
          ? 'contributor'
          : 'user';
      return {
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, adminAuthorized: authorize, role: nextRole } : u
        ),
        auditLogs: appendAudit(
          prev,
          authorize ? 'ADMIN_GRANTED' : 'ADMIN_REVOKED',
          target.email,
          authorize ? 'Authorized sandbox Admin privileges' : 'Revoked sandbox Admin privileges'
        ),
      };
    });
    flashStatus(authorize ? 'Granted dummy Admin tag.' : 'Revoked dummy Admin tag.');
  };

  const handleDeleteUser = (userId: number) => {
    setState((prev) => {
      const target = prev.users.find((u) => u.id === userId);
      if (!target) return prev;
      return {
        ...prev,
        users: prev.users.filter((u) => u.id !== userId),
        refundRequests: prev.refundRequests.filter((r) => r.userId !== userId),
        pointClaims: prev.pointClaims.filter((c) => c.userId !== userId),
        auditLogs: appendAudit(
          prev,
          'USER_DELETED',
          target.email,
          'Removed dummy user and associated queue items'
        ),
      };
    });
    flashStatus('Removed dummy user from sandbox.');
  };

  const handleAdjustPoints = (e: React.FormEvent) => {
    e.preventDefault();
    const uid = Number(ptsTargetId);
    const amt = Math.max(1, Math.floor(Number(ptsAmount) || 0));
    if (!uid || !amt) return;
    setState((prev) => {
      const target = prev.users.find((u) => u.id === uid);
      if (!target) return prev;
      const delta = ptsOp === 'add' ? amt : -amt;
      const nextPoints = Math.max(0, target.points + delta);
      return {
        ...prev,
        users: prev.users.map((u) => (u.id === uid ? { ...u, points: nextPoints } : u)),
        auditLogs: appendAudit(
          prev,
          ptsOp === 'add' ? 'POINTS_CREDITED' : 'POINTS_DEDUCTED',
          target.email,
          `${delta > 0 ? `+${delta}` : delta} pts (${ptsReason.trim() || 'Sandbox adjustment'}) -> ${nextPoints} pts`
        ),
      };
    });
    setPtsReason('');
    flashStatus(`Adjusted dummy points (${ptsOp === 'add' ? '+' : '-'}${amt} pts).`);
  };

  const handleResolveRefund = (refundId: number, approve: boolean) => {
    setState((prev) => {
      const req = prev.refundRequests.find((r) => r.id === refundId);
      if (!req || req.status !== 'pending') return prev;
      const note = refundNotes[refundId]?.trim() || (approve ? 'Approved in sandbox' : 'Declined in sandbox');
      return {
        ...prev,
        users: prev.users.map((u) =>
          u.id === req.userId && approve
            ? { ...u, plan: 'basic', points: u.points + req.refundPoints }
            : u
        ),
        refundRequests: prev.refundRequests.map((r) =>
          r.id === refundId
            ? { ...r, status: approve ? 'approved' : 'rejected', adminNote: note }
            : r
        ),
        auditLogs: appendAudit(
          prev,
          approve ? 'REFUND_APPROVED' : 'REFUND_REJECTED',
          req.userEmail,
          approve
            ? `Credited +${req.refundPoints} pts and downgraded plan to Basic`
            : `Rejected refund (${note})`
        ),
      };
    });
    flashStatus(approve ? 'Refund approved and dummy points credited.' : 'Refund request rejected.');
  };

  const handleResolvePointClaim = (claimId: number, approve: boolean) => {
    setState((prev) => {
      const claim = prev.pointClaims.find((c) => c.id === claimId);
      if (!claim || claim.status !== 'pending') return prev;
      return {
        ...prev,
        users: prev.users.map((u) =>
          u.id === claim.userId && approve
            ? { ...u, points: u.points + claim.requestedPoints }
            : u
        ),
        pointClaims: prev.pointClaims.map((c) =>
          c.id === claimId ? { ...c, status: approve ? 'approved' : 'rejected' } : c
        ),
        auditLogs: appendAudit(
          prev,
          approve ? 'CLAIM_APPROVED' : 'CLAIM_REJECTED',
          claim.userEmail,
          approve
            ? `Credited +${claim.requestedPoints} pts for "${claim.title}"`
            : `Rejected claim "${claim.title}"`
        ),
      };
    });
    flashStatus(approve ? 'Point claim approved and credited.' : 'Point claim rejected.');
  };

  const handleSeedPendingQueues = () => {
    const firstUser = state.users[2] || state.users[0];
    if (!firstUser) return;
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      refundRequests: [
        {
          id: Date.now(),
          userId: firstUser.id,
          userName: firstUser.displayName,
          userEmail: firstUser.email,
          planTerm: 'monthly',
          refundPoints: 425,
          reason: 'Test refund workflow generated from sandbox.',
          status: 'pending',
          adminNote: '',
          createdAt: now,
        },
        ...prev.refundRequests,
      ],
      pointClaims: [
        {
          id: Date.now() + 1,
          userId: firstUser.id,
          userName: firstUser.displayName,
          userEmail: firstUser.email,
          claimType: 'question_paper',
          title: 'Mock Question Paper Verification Claim',
          requestedPoints: 75,
          status: 'pending',
          createdAt: now,
        },
        ...prev.pointClaims,
      ],
      auditLogs: appendAudit(
        prev,
        'QUEUES_SEEDED',
        firstUser.email,
        'Added 1 pending refund and 1 pending point claim'
      ),
    }));
    flashStatus('Added sample pending refund & point claim to queues.');
  };

  const handleGenerateKey = (e: React.FormEvent) => {
    e.preventDefault();
    const code = generateKeyCode(keyType === 'elite' ? 12 : 8);
    const keyItem: DummyLicenseKey = {
      id: Date.now(),
      keyCode: code,
      keyType,
      term: keyTerm,
      issuedToEmail: keyEmail.trim() || 'any@sandbox.edu',
      status: 'unused',
      expiresAt: daysFromNowIso(keyTerm === 'annual' ? 365 : 30),
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      licenseKeys: [keyItem, ...prev.licenseKeys],
      auditLogs: appendAudit(
        prev,
        'KEY_GENERATED',
        keyItem.issuedToEmail,
        `Generated ${keyType.toUpperCase()} (${keyTerm}) key ${code}`
      ),
    }));
    setKeyEmail('');
    flashStatus(`Generated ${keyType.toUpperCase()} key ${code}.`);
  };

  const handleActivateOrRevokeKey = (keyId: number, action: 'activate' | 'revoke') => {
    setState((prev) => {
      const k = prev.licenseKeys.find((item) => item.id === keyId);
      if (!k) return prev;
      return {
        ...prev,
        users:
          action === 'activate'
            ? prev.users.map((u) =>
                u.email.toLowerCase() === k.issuedToEmail.toLowerCase()
                  ? { ...u, plan: k.keyType }
                  : u
              )
            : prev.users,
        licenseKeys: prev.licenseKeys.map((item) =>
          item.id === keyId
            ? { ...item, status: action === 'activate' ? 'active' : 'revoked' }
            : item
        ),
        auditLogs: appendAudit(
          prev,
          action === 'activate' ? 'KEY_ACTIVATED' : 'KEY_REVOKED',
          k.keyCode,
          action === 'activate'
            ? `Activated ${k.keyType.toUpperCase()} for ${k.issuedToEmail}`
            : `Revoked key ${k.keyCode}`
        ),
      };
    });
    flashStatus(action === 'activate' ? 'Activated dummy license key.' : 'Revoked dummy license key.');
  };

  const handleAddCountdown = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cdTitle.trim() || !cdDate) return;
    const item: DummyCountdown = {
      id: Date.now(),
      title: cdTitle.trim(),
      category: cdCategory.trim() || 'National Exam',
      targetDate: cdDate,
      pinnedDefault: false,
    };
    setState((prev) => ({
      ...prev,
      countdowns: [item, ...prev.countdowns],
      auditLogs: appendAudit(prev, 'COUNTDOWN_ADDED', item.title, `Target ${item.targetDate}`),
    }));
    setCdTitle('');
    flashStatus(`Added dummy countdown "${item.title}".`);
  };

  const handleSendAdminMail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mailSubject.trim() || !mailBody.trim()) return;
    const targetLabel =
      mailTarget === 'all'
        ? `Broadcast (${state.users.length} dummy users)`
        : state.users.find((u) => String(u.id) === mailTarget)?.email || mailTarget;
    setState((prev) => ({
      ...prev,
      auditLogs: appendAudit(
        prev,
        'ADMIN_MAIL_SENT',
        targetLabel,
        `Subject: "${mailSubject.trim()}" — ${mailBody.trim().slice(0, 90)}`
      ),
    }));
    setMailSubject('');
    setMailBody('');
    flashStatus(`Logged dummy Official Admin Mail to ${targetLabel}.`);
  };

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...state.users]
      .filter((u) => {
        if (userFilter === 'elite' && u.plan !== 'elite') return false;
        if (userFilter === 'pro' && u.plan !== 'pro') return false;
        if (userFilter === 'basic' && u.plan !== 'basic') return false;
        if (userFilter === 'contributors' && !u.contributorApproved) return false;
        if (userFilter === 'pending_contrib' && !u.contributorRequested) return false;
        if (userFilter === 'admins' && u.role !== 'admin') return false;
        if (!q) return true;
        return (
          u.displayName.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.shortUid.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'points_desc') return b.points - a.points;
        if (sortBy === 'points_asc') return a.points - b.points;
        return a.displayName.localeCompare(b.displayName);
      });
  }, [searchTerm, sortBy, state.users, userFilter]);

  const metrics = useMemo(() => {
    const pendingRefunds = state.refundRequests.filter((r) => r.status === 'pending').length;
    const pendingClaims = state.pointClaims.filter((c) => c.status === 'pending').length;
    const pendingContribs = state.users.filter((u) => u.contributorRequested).length;
    const totalPoints = state.users.reduce((acc, u) => acc + u.points, 0);
    const totalBytes = state.materials.reduce((acc, m) => acc + m.sizeBytes, 0);
    return {
      totalUsers: state.users.length,
      eliteCount: state.users.filter((u) => u.plan === 'elite').length,
      proCount: state.users.filter((u) => u.plan === 'pro').length,
      contributorCount: state.users.filter((u) => u.contributorApproved).length,
      pendingTotal: pendingRefunds + pendingClaims + pendingContribs,
      pendingRefunds,
      pendingClaims,
      pendingContribs,
      totalPoints,
      totalBytes,
    };
  }, [state.materials, state.pointClaims, state.refundRequests, state.users]);

  const storageQuotaBytes = 5 * 1024 * 1024 * 1024;
  const storagePercent = Math.min(100, (metrics.totalBytes / storageQuotaBytes) * 100);

  return (
    <div className="space-y-6">
      {/* Header & Isolation Banner */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-amber-700 dark:text-amber-300">
                Sandbox Mode · Dummy Users &amp; Records Only
              </span>
              <span aria-hidden="true">·</span>
              <span>Production Database Unchanged</span>
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              {state.modeView === 'super'
                ? 'Dummy Super Console (Sandbox)'
                : 'Dummy Admin Console (Sandbox)'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl">
              Test user moderation, plan switches, contributor approvals, point claims, refunds, license keys, and admin mail against isolated dummy users stored only in this browser.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setState((prev) => ({ ...prev, modeView: 'admin' }))}
                className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                  state.modeView === 'admin'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Admin Perspective
              </button>
              <button
                type="button"
                onClick={() => setState((prev) => ({ ...prev, modeView: 'super' }))}
                className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                  state.modeView === 'super'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Super Perspective
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveTab('users');
                setShowAddUser(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Dummy User
            </button>

            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Dummy Data
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap items-center gap-1 border-t border-slate-100 dark:border-slate-800 pt-3">
          {(
            [
              ['overview', 'Overview & Scenarios'],
              ['users', `Dummy Users (${state.users.length})`],
              ['queues', `Queues (${metrics.pendingRefunds + metrics.pendingClaims})`],
              ['keys', `Keys & Countdowns (${state.licenseKeys.length})`],
              ['materials', 'Materials & Mail'],
            ] as [SandboxSectionTab, string][]
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === tabKey
                  ? 'bg-slate-900 dark:bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {statusMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Dummy Accounts</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.totalUsers}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {metrics.eliteCount} Elite · {metrics.proCount} Pro
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Approved Contributors</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.contributorCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {metrics.pendingContribs} awaiting review
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Pending Queues</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {metrics.pendingTotal}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {metrics.pendingRefunds} refunds · {metrics.pendingClaims} claims
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Points Circulating</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.totalPoints.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Weekly stipend: {state.contributorWeeklyPoints} pts
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Dummy Storage Used</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatBytes(metrics.totalBytes)}
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full bg-blue-600"
              style={{ width: `${Math.max(2, storagePercent)}%` }}
            />
          </div>
        </div>
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Quick Test Scenarios
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Instant state mutations
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleSeedPendingQueues}
                  className="flex items-start gap-3 rounded-lg border border-slate-200 dark:border-slate-700 p-3 text-left hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 transition-colors"
                >
                  <Plus className="h-4 w-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Add Pending Queue Items
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Adds 1 dummy refund request &amp; 1 point verification claim
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('users');
                    setUserFilter('pending_contrib');
                  }}
                  className="flex items-start gap-3 rounded-lg border border-slate-200 dark:border-slate-700 p-3 text-left hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 transition-colors"
                >
                  <UserCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Review Contributor Requests ({metrics.pendingContribs})
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Jump to dummy applicants awaiting Contributor approval
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('keys');
                  }}
                  className="flex items-start gap-3 rounded-lg border border-slate-200 dark:border-slate-700 p-3 text-left hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 transition-colors"
                >
                  <KeyRound className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Issue &amp; Activate License Keys
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Generate 8-char Pro &amp; 12-char Elite keys for dummy users
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleResetAll}
                  className="flex items-start gap-3 rounded-lg border border-slate-200 dark:border-slate-700 p-3 text-left hover:border-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <RefreshCw className="h-4 w-4 text-slate-600 dark:text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Reset Sandbox Dataset
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Restore original 7 dummy users and clean test state
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {state.modeView === 'super' && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    Super Stipend &amp; Points Controls
                  </h3>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const nextVal = Math.max(0, Math.floor(Number(stipendInput) || 0));
                    setState((prev) => ({
                      ...prev,
                      contributorWeeklyPoints: nextVal,
                      auditLogs: appendAudit(
                        prev,
                        'STIPEND_UPDATED',
                        'Contributor Weekly Stipend',
                        `Updated weekly stipend to ${nextVal} pts`
                      ),
                    }));
                    flashStatus(`Updated dummy weekly contributor stipend to ${nextVal} pts.`);
                  }}
                  className="flex flex-wrap items-end gap-3 border-b border-slate-100 dark:border-slate-800 pb-4"
                >
                  <div className="flex-1 min-w-[200px]">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Weekly Contributor Stipend (Points)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={stipendInput}
                      onChange={(e) => setStipendInput(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700"
                  >
                    Save Stipend
                  </button>
                </form>

                <form onSubmit={handleAdjustPoints} className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Dummy User
                    </label>
                    <select
                      value={ptsTargetId}
                      onChange={(e) => setPtsTargetId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                    >
                      {state.users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.displayName} ({u.points} pts)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Action
                    </label>
                    <select
                      value={ptsOp}
                      onChange={(e) => setPtsOp(e.target.value as 'add' | 'deduct')}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                    >
                      <option value="add">+ Add</option>
                      <option value="deduct">- Deduct</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Points
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={ptsAmount}
                      onChange={(e) => setPtsAmount(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-4 flex gap-2">
                    <input
                      type="text"
                      value={ptsReason}
                      onChange={(e) => setPtsReason(e.target.value)}
                      placeholder="Reason (optional)"
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                    >
                      Apply
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Sandbox Audit &amp; Action Log
              </h3>
              <span className="font-mono text-[11px] tabular-nums text-slate-500">
                {state.auditLogs.length} events
              </span>
            </div>
            <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
              {state.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2 text-xs space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {log.action}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      {new Date(log.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
                    {log.actor} · {log.target}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">{log.detail}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* USERS & ROLES TAB */}
      {activeTab === 'users' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          {showAddUser && (
            <form
              onSubmit={handleAddDummyUser}
              className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Create New Dummy User
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddUser(false)}
                  className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
                <input
                  type="text"
                  required
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="Full Name"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="email"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="email@sandbox.edu (optional)"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
                <select
                  value={newUserPlan}
                  onChange={(e) => setNewUserPlan(e.target.value as 'basic' | 'pro' | 'elite')}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="basic">Basic Plan</option>
                  <option value="pro">Pro Plan</option>
                  <option value="elite">Elite Plan</option>
                </select>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as 'user' | 'contributor' | 'admin')}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="user">Standard User</option>
                  <option value="contributor">Contributor</option>
                  <option value="admin">Admin</option>
                </select>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    value={newUserPoints}
                    onChange={(e) => setNewUserPoints(e.target.value)}
                    placeholder="Points"
                    className="w-24 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="flex-1 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                  >
                    Create
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search dummy name, @username, UID, email..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value as typeof userFilter)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="all">All Dummy Users</option>
                <option value="elite">Elite Plan</option>
                <option value="pro">Pro Plan</option>
                <option value="basic">Basic Plan</option>
                <option value="contributors">Approved Contributors</option>
                <option value="pending_contrib">Pending Contributor Requests</option>
                <option value="admins">Admins</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="points_desc">Points: High to Low</option>
                <option value="points_asc">Points: Low to High</option>
                <option value="name_asc">Name: A to Z</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-semibold">Dummy User</th>
                  <th className="py-2.5 pr-3 font-semibold">UID &amp; Auth</th>
                  <th className="py-2.5 pr-3 font-semibold">Plan</th>
                  <th className="py-2.5 pr-3 font-semibold">Role</th>
                  <th className="py-2.5 pr-3 text-right font-semibold">Points</th>
                  <th className="py-2.5 text-right font-semibold">Sandbox Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      No dummy users match your current filter.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <UserAvatarBadge
                            name={u.displayName}
                            plan={u.plan}
                            role={u.role}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {u.displayName}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              @{u.username} · {u.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {u.shortUid} · {u.authMode}
                      </td>
                      <td className="py-2.5 pr-3">
                        <select
                          value={u.plan}
                          onChange={(e) =>
                            handleUpdateUserPlan(u.id, e.target.value as 'basic' | 'pro' | 'elite')
                          }
                          className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-200"
                        >
                          <option value="basic">Basic</option>
                          <option value="pro">Pro</option>
                          <option value="elite">Elite</option>
                        </select>
                      </td>
                      <td className="py-2.5 pr-3 text-[11px] text-slate-700 dark:text-slate-300">
                        {u.role === 'admin'
                          ? 'Admin'
                          : u.contributorApproved
                            ? 'Contributor'
                            : u.contributorRequested
                              ? 'Pending Contributor'
                              : 'Standard User'}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {u.points.toLocaleString()} pts
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleContributor(u.id, !u.contributorApproved)}
                            className={`rounded border px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
                              u.contributorApproved
                                ? 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
                            }`}
                          >
                            {u.contributorApproved ? 'Revoke Contrib' : 'Approve Contrib'}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleAdmin(u.id, u.role !== 'admin')}
                            className={`rounded border px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
                              u.role === 'admin'
                                ? 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {u.role === 'admin' ? 'Revoke Admin' : 'Make Admin'}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setState((prev) => ({
                                ...prev,
                                users: prev.users.map((row) =>
                                  row.id === u.id ? { ...row, points: row.points + 100 } : row
                                ),
                                auditLogs: appendAudit(
                                  prev,
                                  'QUICK_POINTS',
                                  u.email,
                                  '+100 pts quick credit'
                                ),
                              }))
                            }
                            className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1 font-mono text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                            title="Add +100 dummy points"
                          >
                            +100
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u.id)}
                            className="rounded border border-slate-200 dark:border-slate-700 p-1 text-slate-400 hover:border-red-200 hover:text-red-600 dark:hover:text-red-400"
                            title="Delete dummy user"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* QUEUES TAB */}
      {activeTab === 'queues' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Coins className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Pro Refund Requests
                </h3>
              </div>
              <button
                type="button"
                onClick={handleSeedPendingQueues}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                + Add Test Items
              </button>
            </div>

            {state.refundRequests.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No dummy refund requests in queue.
              </div>
            ) : (
              <div className="space-y-3">
                {state.refundRequests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {req.userName}
                        </span>{' '}
                        <span className="text-slate-500">({req.userEmail})</span>
                      </div>
                      <span className="font-mono font-semibold tabular-nums text-amber-700 dark:text-amber-300">
                        {req.refundPoints} pts · {req.status}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{req.reason}</p>
                    {req.status === 'pending' ? (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={refundNotes[req.id] || ''}
                          onChange={(e) =>
                            setRefundNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          placeholder="Optional admin decision note..."
                          className="min-w-0 flex-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleResolveRefund(req.id, true)}
                          className="rounded bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                        >
                          Approve Refund
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveRefund(req.id, false)}
                          className="rounded border border-red-200 dark:border-red-800 px-3 py-1.5 font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      req.adminNote && (
                        <div className="text-[11px] text-slate-500">Note: {req.adminNote}</div>
                      )
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Point Verification Claims
              </h3>
            </div>

            {state.pointClaims.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No dummy point verification claims in queue.
              </div>
            ) : (
              <div className="space-y-3">
                {state.pointClaims.map((claim) => (
                  <div
                    key={claim.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {claim.title}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        +{claim.requestedPoints} pts
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {claim.userName} ({claim.userEmail}) · {claim.claimType.replace('_', ' ')} ·{' '}
                      <span className="font-medium capitalize">{claim.status}</span>
                    </div>
                    {claim.status === 'pending' && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleResolvePointClaim(claim.id, true)}
                          className="inline-flex items-center gap-1 rounded bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve &amp; Credit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolvePointClaim(claim.id, false)}
                          className="inline-flex items-center gap-1 rounded border border-red-200 dark:border-red-800 px-3 py-1.5 font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* KEYS & COUNTDOWNS TAB */}
      {activeTab === 'keys' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Dummy License Key Generator (8-Char Pro / 12-Char Elite)
              </h3>
            </div>

            <form onSubmit={handleGenerateKey} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <input
                type="email"
                value={keyEmail}
                onChange={(e) => setKeyEmail(e.target.value)}
                placeholder="Recipient dummy email (e.g. karan.mehta@sandbox.edu)"
                className="sm:col-span-5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
              <select
                value={keyType}
                onChange={(e) => setKeyType(e.target.value as 'pro' | 'elite')}
                className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
              >
                <option value="pro">Pro (8-ch)</option>
                <option value="elite">Elite (12-ch)</option>
              </select>
              <select
                value={keyTerm}
                onChange={(e) => setKeyTerm(e.target.value as 'monthly' | 'annual')}
                className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
              >
                <option value="monthly">Monthly</option>
                <option value="annual">Annual</option>
              </select>
              <button
                type="submit"
                className="sm:col-span-3 rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700"
              >
                Generate Key
              </button>
            </form>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.licenseKeys.map((k) => (
                <div key={k.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                  <div>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      {k.keyCode}
                    </span>{' '}
                    <span className="text-slate-500 dark:text-slate-400">
                      · {k.keyType.toUpperCase()} ({k.term}) · {k.issuedToEmail} ·{' '}
                      <span className="capitalize font-medium">{k.status}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {k.status === 'unused' && (
                      <button
                        type="button"
                        onClick={() => handleActivateOrRevokeKey(k.id, 'activate')}
                        className="rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                      >
                        Test Activate
                      </button>
                    )}
                    {k.status !== 'revoked' && (
                      <button
                        type="button"
                        onClick={() => handleActivateOrRevokeKey(k.id, 'revoke')}
                        className="rounded border border-red-200 dark:border-red-800 px-2.5 py-1 text-[11px] font-medium text-red-700 dark:text-red-300"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Dummy Exam Countdowns
              </h3>
            </div>

            <form onSubmit={handleAddCountdown} className="space-y-2.5">
              <input
                type="text"
                required
                value={cdTitle}
                onChange={(e) => setCdTitle(e.target.value)}
                placeholder="Countdown title (e.g. Board Practical Exam)"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={cdCategory}
                  onChange={(e) => setCdCategory(e.target.value)}
                  placeholder="Category"
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                />
                <input
                  type="date"
                  required
                  value={cdDate}
                  onChange={(e) => setCdDate(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Add
                </button>
              </div>
            </form>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.countdowns.map((cd) => (
                <div key={cd.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {cd.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {cd.category} · <span className="font-mono">{cd.targetDate}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        countdowns: prev.countdowns.filter((x) => x.id !== cd.id),
                      }))
                    }
                    className="rounded p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                    title="Delete countdown"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MATERIALS & ADMIN MAIL TAB */}
      {activeTab === 'materials' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Dummy Materials Moderation ({state.materials.length})
                </h3>
              </div>
              <span className="font-mono text-xs text-slate-500">
                {formatBytes(metrics.totalBytes)} / 5 GB
              </span>
            </div>

            {state.materials.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                All dummy materials removed. Click Reset Dummy Data to restore.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.materials.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {m.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {m.subject} · {m.uploaderName} · {m.pricePoints} pts ·{' '}
                        <span className="font-mono">{formatBytes(m.sizeBytes)}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setState((prev) => ({
                          ...prev,
                          materials: prev.materials.filter((item) => item.id !== m.id),
                          auditLogs: appendAudit(
                            prev,
                            'MATERIAL_REMOVED',
                            m.title,
                            `Moderated dummy material uploaded by ${m.uploaderEmail}`
                          ),
                        }));
                        flashStatus(`Removed dummy material "${m.title}".`);
                      }}
                      className="rounded border border-slate-200 dark:border-slate-700 p-1.5 text-slate-400 hover:border-red-200 hover:text-red-600 dark:hover:text-red-400"
                      title="Delete dummy material"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Dummy Official Admin Mail Composer
              </h3>
            </div>
            <form onSubmit={handleSendAdminMail} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Recipient
                </label>
                <select
                  value={mailTarget}
                  onChange={(e) => setMailTarget(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                >
                  <option value="all">Broadcast to All Dummy Users ({state.users.length})</option>
                  {state.users.map((u) => (
                    <option key={u.id} value={String(u.id)}>
                      {u.displayName} (@{u.username})
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                required
                value={mailSubject}
                onChange={(e) => setMailSubject(e.target.value)}
                placeholder="Official Announcement Subject"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
              <textarea
                rows={4}
                required
                value={mailBody}
                onChange={(e) => setMailBody(e.target.value)}
                placeholder="Write a simulated Official Admin Mail notice (logged in sandbox audit log)..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700"
              >
                Send Dummy Admin Mail
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
