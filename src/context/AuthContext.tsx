import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { User } from 'firebase/auth';
import {
  apiFetch,
  apiPublicFetch,
  checkBackendHealth,
  ensureAppDriveFolder,
  getPasswordSessionToken,
  resetExpressBackendCache,
  setPasswordSessionToken,
} from '../lib/api';
import {
  connectBasicDriveFolderOAuth,
  connectWorkspaceOAuth,
  consumeAuthRedirectResult,
  DOCS_SCOPE,
  DRIVE_FILE_SCOPE,
  getAccessToken,
  googleSignIn,
  hasWorkspaceScopes,
  isRedirectInProgressError,
  logout,
  MEET_SCOPES,
  SHEETS_SCOPE,
  subscribeAuth,
  WORKSPACE_SCOPES,
  WORKSPACE_TOKEN_CLEARED_EVENT,
} from '../lib/firebase';
import type { DbUser, SavedAccountEntry, WorkspacePermissionsConfig } from '../types';

const GUEST_STORAGE_KEY = 'asan_guest_free_mode';
const SAVED_ACCOUNTS_KEY = 'asan_saved_accounts_v1';
const PERM_PROMPT_DISMISSED_PREFIX = 'asan_perm_prompt_dismissed_';
const WORKSPACE_PERMS_KEY = 'asan_workspace_perms_v1';

const DEFAULT_WORKSPACE_PERMISSIONS: WorkspacePermissionsConfig = {
  driveSync: false,
  docsExport: false,
  sheetsSync: false,
  meetRooms: false,
};

function loadWorkspacePermissions(): WorkspacePermissionsConfig {
  try {
    const raw = localStorage.getItem(WORKSPACE_PERMS_KEY);
    if (!raw) return { ...DEFAULT_WORKSPACE_PERMISSIONS };
    const parsed = JSON.parse(raw) as Partial<WorkspacePermissionsConfig>;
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

function saveWorkspacePermissions(perms: WorkspacePermissionsConfig) {
  try {
    localStorage.setItem(WORKSPACE_PERMS_KEY, JSON.stringify(perms));
  } catch {
    // ignore
  }
}

export type PermissionStep = 'drive' | 'workspace' | null;
export type DbConnectionState = 'checking' | 'connecting' | 'connected' | 'local' | 'offline';

function isTransientWakeError(msg: string): boolean {
  return /waking up|connecting|DB_CONNECTING|timed out|502|503|504|temporarily unavailable|Failed to fetch|NetworkError|Load failed/i.test(
    msg
  );
}

const DEV_OVERRIDES_STORAGE_KEY = 'asan_dev_overrides_v1';

export interface DevTestOverrides {
  planOverride: 'auto' | 'basic' | 'pro' | 'elite';
  contributorOverride: boolean;
  adminOverride: boolean;
  superOverride: boolean;
}

const DEFAULT_DEV_OVERRIDES: DevTestOverrides = {
  planOverride: 'auto',
  contributorOverride: false,
  adminOverride: false,
  superOverride: false,
};

function loadDevOverrides(): DevTestOverrides {
  try {
    const raw = sessionStorage.getItem(DEV_OVERRIDES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DEV_OVERRIDES };
    const parsed = JSON.parse(raw) as Partial<DevTestOverrides>;
    const planOverride =
      parsed.planOverride === 'basic' ||
      parsed.planOverride === 'pro' ||
      parsed.planOverride === 'elite'
        ? parsed.planOverride
        : 'auto';
    return {
      planOverride,
      contributorOverride: parsed.contributorOverride === true,
      adminOverride: parsed.adminOverride === true,
      superOverride: parsed.superOverride === true,
    };
  } catch {
    return { ...DEFAULT_DEV_OVERRIDES };
  }
}

function saveDevOverrides(overrides: DevTestOverrides) {
  try {
    sessionStorage.setItem(DEV_OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // ignore
  }
}

function clearStoredDevOverrides() {
  try {
    sessionStorage.removeItem(DEV_OVERRIDES_STORAGE_KEY);
  } catch {
    // ignore
  }
}

interface AuthContextValue {
  firebaseUser: User | null;
  dbUser: DbUser | null;
  isGuest: boolean;
  authMode: 'google' | 'password' | 'guest';
  isWorkspaceEnabled: boolean;
  isSuper: boolean;
  isAdmin: boolean;
  isRealSuper: boolean;
  isRealAdmin: boolean;
  isDevAccount: boolean;
  isApprovedContributor: boolean;
  isRealApprovedContributor: boolean;
  devOverrides: DevTestOverrides;
  setDevOverrides: (patch: Partial<DevTestOverrides>) => void;
  resetDevOverrides: () => void;
  effectivePlan: 'free' | 'basic' | 'pro' | 'elite';
  isEffectiveProOrAdmin: boolean;
  workspaceToken: string | null;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  dbStatus: DbConnectionState;
  dbStatusMessage: string | null;
  dbRetryCount: number;
  dbWaitSeconds: number;
  retryDbConnection: () => Promise<void>;
  permissionStep: PermissionStep;
  savedAccounts: SavedAccountEntry[];
  prefillIdentifier: string;
  signIn: () => Promise<void>;
  signInWithPassword: (identifier: string, password: string) => Promise<void>;
  registerWithPassword: (params: {
    email: string;
    password: string;
    displayName?: string;
  }) => Promise<void>;
  setAccountPassword: (password: string) => Promise<string>;
  switchAccount: (entry: SavedAccountEntry) => Promise<void>;
  startSwitchToNewLogin: () => Promise<void>;
  removeSavedAccount: (uid: string) => void;
  continueFreeGuest: () => void;
  exitGuestToSignIn: () => void;
  connectBasicDrive: () => Promise<string | null>;
  connectWorkspace: (requiredScopes?: string[]) => Promise<string | null>;
  acceptDriveFolderPermissionStep: () => Promise<void>;
  acceptWorkspacePermissionStep: () => Promise<void>;
  skipPermissionStep: () => void;
  openPermissionFlow: () => void;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (updates: {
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
    workspacePermissions?: WorkspacePermissionsConfig;
  }) => Promise<void>;
  workspacePermissions: WorkspacePermissionsConfig;
  updateWorkspacePermissions: (patch: Partial<WorkspacePermissionsConfig>) => Promise<void>;
  setViewPlanMode: (mode: 'auto' | 'basic') => Promise<void>;
  switchPlanAdmin: (plan: 'basic' | 'pro') => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function loadSavedAccounts(): SavedAccountEntry[] {
  try {
    const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSavedAccountsList(list: SavedAccountEntry[]) {
  try {
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(list.slice(0, 8)));
  } catch {
    // ignore
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [dbUser, setDbUser] = useState<DbUser | null>(null);
  const [isGuest, setIsGuest] = useState<boolean>(() => {
    try {
      return localStorage.getItem(GUEST_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dbStatus, setDbStatus] = useState<DbConnectionState>('checking');
  const [dbStatusMessage, setDbStatusMessage] = useState<string | null>(null);
  const [dbRetryCount, setDbRetryCount] = useState(0);
  const [connectingSinceMs, setConnectingSinceMs] = useState<number | null>(null);
  const [dbWaitSeconds, setDbWaitSeconds] = useState(0);
  const [permissionStep, setPermissionStep] = useState<PermissionStep>(null);
  const [savedAccounts, setSavedAccounts] = useState<SavedAccountEntry[]>(() =>
    loadSavedAccounts()
  );
  const [prefillIdentifier, setPrefillIdentifier] = useState('');
  const [localWorkspacePerms, setLocalWorkspacePerms] = useState<WorkspacePermissionsConfig>(() =>
    loadWorkspacePermissions()
  );
  const [devOverrides, setDevOverridesState] = useState<DevTestOverrides>(() =>
    loadDevOverrides()
  );

  const setDevOverrides = useCallback((patch: Partial<DevTestOverrides>) => {
    setDevOverridesState((prev) => {
      const next: DevTestOverrides = { ...prev, ...patch };
      saveDevOverrides(next);
      return next;
    });
  }, []);

  const resetDevOverrides = useCallback(() => {
    setDevOverridesState({ ...DEFAULT_DEV_OVERRIDES });
    clearStoredDevOverrides();
  }, []);

  const recordSavedAccount = useCallback(
    (profile: DbUser, mode: 'google' | 'password', pwdToken?: string | null) => {
      setSavedAccounts((prev) => {
        const filtered = prev.filter(
          (a) =>
            a.uid !== profile.uid &&
            a.email.toLowerCase() !== profile.email.toLowerCase()
        );
        const next: SavedAccountEntry[] = [
          {
            uid: profile.uid,
            shortUid: profile.shortUid,
            email: profile.email,
            username: profile.username,
            displayName: profile.displayName,
            photoUrl: profile.photoUrl,
            role: profile.role,
            plan: profile.uid === 'dev_test_1' ? 'basic' : profile.plan,
            authMode: mode,
            passwordToken: mode === 'password' ? pwdToken || undefined : undefined,
            lastUsedAt: new Date().toISOString(),
          },
          ...filtered,
        ].slice(0, 8);
        saveSavedAccountsList(next);
        return next;
      });
    },
    []
  );

  const maybePromptSequentialPermissions = useCallback(
    (_profile: DbUser, _mode: 'google' | 'password') => {
      // Never auto-prompt new or returning users for Google Drive access on sign-in.
      // Google Workspace & Drive remain optional inside Settings when explicitly chosen.
      setPermissionStep(null);
    },
    []
  );

  const syncUserProfile = useCallback(
    async (explicitMode?: 'google' | 'password', explicitPwdToken?: string | null) => {
      setConnectingSinceMs((prev) => prev ?? Date.now());
      try {
        const profile = await apiFetch<DbUser>('/api/me');
        const resolvedMode: 'google' | 'password' =
          explicitMode ||
          (getPasswordSessionToken() ? 'password' : profile.authMode === 'password' ? 'password' : 'google');
        const enriched: DbUser = { ...profile, authMode: resolvedMode };
        setDbUser(enriched);
        setError(null);
        setDbStatusMessage(null);
        setDbRetryCount(0);
        setConnectingSinceMs(null);
        setDbWaitSeconds(0);
        recordSavedAccount(enriched, resolvedMode, explicitPwdToken ?? getPasswordSessionToken());
        maybePromptSequentialPermissions(enriched, resolvedMode);

        void checkBackendHealth(4000).then((health) => {
          if (health.dbConnected) {
            setDbStatus('connected');
          } else if (!health.dbConfigured || health.mode === 'inbuilt-offline') {
            setDbStatus('local');
          } else {
            setDbStatus('connected');
          }
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load user account';
        if (
          (explicitMode === 'password' || getPasswordSessionToken()) &&
          /unauthorized|401|expired|no longer exists/i.test(msg)
        ) {
          setPasswordSessionToken(null);
          setDbUser(null);
          setConnectingSinceMs(null);
          setDbStatus('connected');
          setDbStatusMessage(null);
          setError(msg);
          return;
        }
        if (isTransientWakeError(msg) || (typeof navigator !== 'undefined' && !navigator.onLine)) {
          setDbStatus(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'connecting');
          setDbStatusMessage(msg);
          setDbRetryCount((c) => c + 1);
          setConnectingSinceMs((prev) => prev ?? Date.now());
        } else {
          setDbStatus('connecting');
          setDbStatusMessage(msg);
          setDbRetryCount((c) => c + 1);
          setConnectingSinceMs((prev) => prev ?? Date.now());
        }
        setError(msg);
      }
    },
    [maybePromptSequentialPermissions, recordSavedAccount]
  );

  const retryDbConnection = useCallback(async () => {
    resetExpressBackendCache();
    setConnectingSinceMs((prev) => prev ?? Date.now());
    const health = await checkBackendHealth(8000);
    if (health.mode === 'connecting' || health.wakingUp) {
      setDbStatus('connecting');
      setDbStatusMessage(
        health.reason || 'Database is waking up / connecting. Please wait a moment...'
      );
      setDbRetryCount((c) => c + 1);
      return;
    }
    if (health.mode === 'inbuilt-offline') {
      setDbStatus(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'local');
    } else if (health.dbConnected) {
      setDbStatus('connected');
      setDbStatusMessage(null);
    } else {
      setDbStatus('local');
      setDbStatusMessage(null);
    }
    const pwdToken = getPasswordSessionToken();
    if (firebaseUser || pwdToken) {
      await syncUserProfile(pwdToken ? 'password' : 'google', pwdToken);
    } else {
      setConnectingSinceMs(null);
      setDbWaitSeconds(0);
    }
  }, [firebaseUser, syncUserProfile]);

  useEffect(() => {
    if (connectingSinceMs === null) {
      setDbWaitSeconds(0);
      return;
    }
    const updateElapsed = () => {
      setDbWaitSeconds(Math.max(0, Math.floor((Date.now() - connectingSinceMs) / 1000)));
    };
    updateElapsed();
    const timer = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(timer);
  }, [connectingSinceMs]);

  useEffect(() => {
    const hasPendingCloudProfile =
      !isGuest && !dbUser && !loading && Boolean(firebaseUser || getPasswordSessionToken());
    const shouldPoll = dbStatus === 'connecting' || hasPendingCloudProfile;
    if (!shouldPoll) return;

    let cancelled = false;
    let attempts = 0;
    const tick = async () => {
      if (cancelled || attempts >= 40) return;
      attempts += 1;
      await retryDbConnection();
    };
    const interval = window.setInterval(() => {
      void tick();
    }, 3500);
    const onOnline = () => {
      void tick();
    };
    window.addEventListener('online', onOnline);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('online', onOnline);
    };
  }, [dbStatus, dbUser, firebaseUser, isGuest, loading, retryDbConnection]);

  useEffect(() => {
    let active = true;

    const bootstrap = async () => {
      try {
        const res = await consumeAuthRedirectResult();
        if (res.accessToken && active) {
          setWorkspaceToken(res.accessToken);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Google sign-in redirect failed');
        }
      }

      const pwdToken = getPasswordSessionToken();
      if (pwdToken) {
        if (active) {
          setIsGuest(false);
          setLoading(false);
          await syncUserProfile('password', pwdToken);
        }
      } else {
        // Probe backend/database readiness cleanly for AuthGate / cold wake-up feedback
        void checkBackendHealth(5000).then((health) => {
          if (!active) return;
          if (health.wakingUp || health.mode === 'connecting') {
            setDbStatus('connecting');
            setDbStatusMessage(health.reason || 'Server & database are waking up...');
            setConnectingSinceMs((prev) => prev ?? Date.now());
          } else if (health.dbConnected) {
            setDbStatus('connected');
            setDbStatusMessage(null);
          } else if (health.mode === 'inbuilt-offline') {
            setDbStatus(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'local');
          } else {
            setDbStatus('local');
          }
        });
      }
    };

    void bootstrap();

    const unsub = subscribeAuth(async (user, token) => {
      if (!active) return;
      const pwdToken = getPasswordSessionToken();
      if (pwdToken && !user) {
        // Password session is active without Firebase user
        setFirebaseUser(null);
        setWorkspaceToken(null);
        setLoading(false);
        return;
      }

      setFirebaseUser(user);
      setWorkspaceToken(token || getAccessToken());
      setLoading(false);
      if (user) {
        setPasswordSessionToken(null);
        setIsGuest(false);
        try {
          localStorage.removeItem(GUEST_STORAGE_KEY);
        } catch {
          // ignore
        }
        await syncUserProfile('google', null);
      } else if (!pwdToken) {
        setDbUser(null);
      }
    });

    const onTokenCleared = () => {
      if (active) setWorkspaceToken(null);
    };
    window.addEventListener(WORKSPACE_TOKEN_CLEARED_EVENT, onTokenCleared);

    return () => {
      active = false;
      unsub();
      window.removeEventListener(WORKSPACE_TOKEN_CLEARED_EVENT, onTokenCleared);
    };
  }, [syncUserProfile]);

  // Basic Sign-In ONLY (does not request Google Drive / Workspace scopes on login)
  const signIn = useCallback(async () => {
    setError(null);
    setLoading(true);
    let redirecting = false;
    try {
      setPasswordSessionToken(null);
      const res = await googleSignIn();
      setIsGuest(false);
      try {
        localStorage.removeItem(GUEST_STORAGE_KEY);
      } catch {
        // ignore
      }
      setFirebaseUser(res.user);
      await syncUserProfile('google', null);
    } catch (err) {
      if (isRedirectInProgressError(err)) {
        redirecting = true;
        return;
      }
      setError(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      if (!redirecting) {
        setLoading(false);
      }
    }
  }, [syncUserProfile]);

  const signInWithPassword = useCallback(
    async (identifier: string, password: string) => {
      setError(null);
      setLoading(true);
      try {
        const res = await apiPublicFetch<{ token: string; user: DbUser }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ identifier, password }),
        });
        await logout().catch(() => {});
        setFirebaseUser(null);
        setWorkspaceToken(null);
        setPasswordSessionToken(res.token);
        setIsGuest(false);
        try {
          localStorage.removeItem(GUEST_STORAGE_KEY);
        } catch {
          // ignore
        }
        const enriched: DbUser = { ...res.user, authMode: 'password' };
        setDbUser(enriched);
        setPermissionStep(null);
        setPrefillIdentifier('');
        recordSavedAccount(enriched, 'password', res.token);

        void checkBackendHealth(4000).then((health) => {
          if (health.dbConnected) {
            setDbStatus('connected');
          } else if (!health.dbConfigured || health.mode === 'inbuilt-offline') {
            setDbStatus('local');
          } else {
            setDbStatus('connected');
          }
          setDbStatusMessage(null);
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Email/Password sign-in failed';
        setError(msg);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [recordSavedAccount]
  );

  const registerWithPassword = useCallback(
    async (params: { email: string; password: string; displayName?: string }) => {
      setError(null);
      setLoading(true);
      try {
        const res = await apiPublicFetch<{ token: string; user: DbUser }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify(params),
        });
        await logout().catch(() => {});
        setFirebaseUser(null);
        setWorkspaceToken(null);
        setPasswordSessionToken(res.token);
        setIsGuest(false);
        try {
          localStorage.removeItem(GUEST_STORAGE_KEY);
        } catch {
          // ignore
        }
        const enriched: DbUser = { ...res.user, authMode: 'password' };
        setDbUser(enriched);
        setPermissionStep(null);
        setPrefillIdentifier('');
        recordSavedAccount(enriched, 'password', res.token);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Registration failed';
        setError(msg);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [recordSavedAccount]
  );

  const setAccountPassword = useCallback(async (password: string): Promise<string> => {
    try {
      const res = await apiFetch<{ ok: boolean; user: DbUser; message: string }>(
        '/api/auth/set-password',
        {
          method: 'POST',
          body: JSON.stringify({ password }),
        }
      );
      setDbUser((prev) => ({
        ...res.user,
        authMode: res.user.authMode || prev?.authMode || 'google',
      }));
      return res.message;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update password';
      setError(msg);
      throw err;
    }
  }, []);

  const switchAccount = useCallback(
    async (entry: SavedAccountEntry) => {
      setError(null);
      resetDevOverrides();
      if (entry.authMode === 'password') {
        if (entry.passwordToken) {
          setLoading(true);
          try {
            await logout().catch(() => {});
            setFirebaseUser(null);
            setWorkspaceToken(null);
            setPasswordSessionToken(entry.passwordToken);
            setIsGuest(false);
            await syncUserProfile('password', entry.passwordToken);
            setPermissionStep(null);
          } catch {
            setPasswordSessionToken(null);
            setDbUser(null);
            setPrefillIdentifier(entry.email);
          } finally {
            setLoading(false);
          }
          return;
        }
        setPasswordSessionToken(null);
        await logout().catch(() => {});
        setFirebaseUser(null);
        setDbUser(null);
        setIsGuest(false);
        setPrefillIdentifier(entry.email);
        return;
      }

      // Google account switch
      setPasswordSessionToken(null);
      await signIn();
    },
    [resetDevOverrides, signIn, syncUserProfile]
  );

  const startSwitchToNewLogin = useCallback(async () => {
    setPasswordSessionToken(null);
    await logout().catch(() => {});
    setFirebaseUser(null);
    setDbUser(null);
    setWorkspaceToken(null);
    setPermissionStep(null);
    setIsGuest(false);
    setPrefillIdentifier('');
    resetDevOverrides();
    try {
      localStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, [resetDevOverrides]);

  const removeSavedAccount = useCallback((uid: string) => {
    setSavedAccounts((prev) => {
      const next = prev.filter((a) => a.uid !== uid);
      saveSavedAccountsList(next);
      return next;
    });
  }, []);

  const continueFreeGuest = useCallback(() => {
    setError(null);
    setPasswordSessionToken(null);
    setPermissionStep(null);
    setIsGuest(true);
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
  }, []);

  const exitGuestToSignIn = useCallback(() => {
    setIsGuest(false);
    try {
      localStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const connectBasicDrive = useCallback(async () => {
    setError(null);
    const existing = getAccessToken();
    if (existing && hasWorkspaceScopes([DRIVE_FILE_SCOPE])) {
      setWorkspaceToken(existing);
      return existing;
    }
    try {
      const res = await connectBasicDriveFolderOAuth();
      if (res.user) setFirebaseUser(res.user);
      setWorkspaceToken(res.accessToken);
      return res.accessToken;
    } catch (err) {
      if (!isRedirectInProgressError(err)) {
        setError(
          err instanceof Error ? err.message : 'Failed to connect ASAN-user-content Drive folder'
        );
      }
      return null;
    }
  }, []);

  const connectWorkspace = useCallback(
    async (requiredScopes?: string[]) => {
      setError(null);
      let scopesToRequest = requiredScopes && requiredScopes.length > 0 ? requiredScopes : [];
      if (scopesToRequest.length === 0) {
        const perms = dbUser?.workspacePermissions || localWorkspacePerms;
        const collected: string[] = [];
        if (perms.driveSync) collected.push(DRIVE_FILE_SCOPE);
        if (perms.docsExport) collected.push(DRIVE_FILE_SCOPE, DOCS_SCOPE);
        if (perms.sheetsSync) collected.push(DRIVE_FILE_SCOPE, SHEETS_SCOPE);
        if (perms.meetRooms) collected.push(...MEET_SCOPES);
        scopesToRequest = Array.from(new Set(collected));
        if (scopesToRequest.length === 0) {
          scopesToRequest = WORKSPACE_SCOPES;
        }
      }

      const existing = getAccessToken();
      if (existing && hasWorkspaceScopes(scopesToRequest)) {
        setWorkspaceToken(existing);
        return existing;
      }

      try {
        const res = await connectWorkspaceOAuth(scopesToRequest);
        if (res.user) setFirebaseUser(res.user);
        setWorkspaceToken(res.accessToken);
        return res.accessToken;
      } catch (err) {
        if (!isRedirectInProgressError(err)) {
          setError(
            err instanceof Error ? err.message : 'Failed to connect Google Workspace'
          );
        }
        return null;
      }
    },
    [dbUser?.workspacePermissions, localWorkspacePerms]
  );

  const updateProfile = useCallback(
    async (updates: {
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
      workspacePermissions?: WorkspacePermissionsConfig;
    }) => {
      try {
        const updated = await apiFetch<DbUser>('/api/me', {
          method: 'PATCH',
          body: JSON.stringify(updates),
        });
        setDbUser((prev) => ({
          ...updated,
          authMode: updated.authMode || prev?.authMode || 'google',
        }));
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to save profile changes';
        setError(msg);
        throw err;
      }
    },
    []
  );

  const acceptDriveFolderPermissionStep = useCallback(async () => {
    setError(null);
    const token = await connectBasicDrive();
    if (!token) return;
    try {
      const folder = await ensureAppDriveFolder(dbUser?.driveFolderId);
      await updateProfile({ driveFolderId: folder.id });
      const proCapable =
        dbUser?.plan === 'pro' ||
        dbUser?.plan === 'elite' ||
        dbUser?.role === 'admin' ||
        dbUser?.role === 'super';
      if (proCapable) {
        setPermissionStep('workspace');
      } else {
        setPermissionStep(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create ASAN-user-content Drive folder.');
    }
  }, [connectBasicDrive, dbUser, updateProfile]);

  const acceptWorkspacePermissionStep = useCallback(async () => {
    setError(null);
    const token = await connectWorkspace();
    if (token) {
      if (dbUser && !dbUser.driveFolderId) {
        try {
          const folder = await ensureAppDriveFolder();
          await updateProfile({ driveFolderId: folder.id });
        } catch {
          // ignore
        }
      }
      setPermissionStep(null);
    }
  }, [connectWorkspace, dbUser, updateProfile]);

  const skipPermissionStep = useCallback(() => {
    setError(null);
    if (permissionStep === 'drive') {
      const proCapable =
        dbUser?.plan === 'pro' ||
        dbUser?.plan === 'elite' ||
        dbUser?.role === 'admin' ||
        dbUser?.role === 'super';
      if (proCapable) {
        setPermissionStep('workspace');
        return;
      }
    }
    if (dbUser?.uid) {
      try {
        localStorage.setItem(`${PERM_PROMPT_DISMISSED_PREFIX}${dbUser.uid}`, '1');
      } catch {
        // ignore
      }
    }
    setPermissionStep(null);
  }, [dbUser, permissionStep]);

  const openPermissionFlow = useCallback(() => {
    setError(null);
    setPermissionStep('drive');
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const signOutUser = useCallback(async () => {
    setPasswordSessionToken(null);
    await logout().catch(() => {});
    setFirebaseUser(null);
    setDbUser(null);
    setWorkspaceToken(null);
    setPermissionStep(null);
    setIsGuest(false);
    resetDevOverrides();
    try {
      localStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, [resetDevOverrides]);

  const refreshProfile = useCallback(async () => {
    const pwdToken = getPasswordSessionToken();
    if (!firebaseUser && !pwdToken) return;
    await syncUserProfile(pwdToken ? 'password' : 'google', pwdToken);
  }, [firebaseUser, syncUserProfile]);

  const isActiveElite =
    !isGuest &&
    dbUser?.plan === 'elite' &&
    (!dbUser.eliteExpiresAt || new Date(dbUser.eliteExpiresAt).getTime() > Date.now());

  const isActivePro =
    !isGuest &&
    dbUser?.plan === 'pro' &&
    (!dbUser.proExpiresAt || new Date(dbUser.proExpiresAt).getTime() > Date.now());

  const setViewPlanMode = useCallback(
    async (mode: 'auto' | 'basic') => {
      if (mode === 'basic' && (isActivePro || isActiveElite)) {
        setError(
          'Active Pro and Elite users cannot switch back to Basic until their term expires or they willingly cancel in Subscriptions and Plans.'
        );
        return;
      }
      await updateProfile({ viewPlanMode: mode });
    },
    [isActiveElite, isActivePro, updateProfile]
  );

  const switchPlanAdmin = useCallback(async (plan: 'basic' | 'pro') => {
    try {
      const updated = await apiFetch<DbUser>('/api/me/plan', {
        method: 'POST',
        body: JSON.stringify({ plan }),
      });
      setDbUser((prev) => ({
        ...updated,
        authMode: updated.authMode || prev?.authMode || 'google',
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to switch plan');
    }
  }, []);

  const authMode: 'google' | 'password' | 'guest' = isGuest
    ? 'guest'
    : dbUser?.authMode === 'password' || Boolean(getPasswordSessionToken())
      ? 'password'
      : 'google';

  const isWorkspaceEnabled = !isGuest && authMode === 'google';
  const isRealSuper =
    !isGuest &&
    dbUser?.role === 'super' &&
    dbUser.email.toLowerCase() === 'invcorporation7@gmail.com';
  const isRealAdmin = !isGuest && (dbUser?.role === 'admin' || dbUser?.role === 'super');
  const isDevAccount =
    !isGuest &&
    Boolean(
      dbUser &&
        (dbUser.uid === 'dev_test_1' ||
          dbUser.shortUid === 'DEV-1' ||
          dbUser.email?.toLowerCase() === 'dev@asan-study.local' ||
          dbUser.username?.toLowerCase() === 'developer_test')
    );
  const isRealApprovedContributor =
    !isGuest &&
    (isRealAdmin || (dbUser?.role === 'contributor' && Boolean(dbUser?.contributorApproved)));

  const isSuper = isRealSuper || (isDevAccount && devOverrides.superOverride);
  const isAdmin =
    isRealAdmin || (isDevAccount && (devOverrides.adminOverride || devOverrides.superOverride));
  const isApprovedContributor =
    isRealApprovedContributor ||
    (isDevAccount &&
      (devOverrides.contributorOverride ||
        devOverrides.adminOverride ||
        devOverrides.superOverride));

  const baseEffectivePlan: 'free' | 'basic' | 'pro' | 'elite' = isGuest
    ? 'free'
    : isActiveElite
      ? 'elite'
      : isActivePro
        ? 'pro'
        : dbUser?.viewPlanMode === 'basic'
          ? 'basic'
          : dbUser?.plan === 'elite'
            ? 'elite'
            : dbUser?.plan === 'pro'
              ? 'pro'
              : 'basic';

  const effectivePlan: 'free' | 'basic' | 'pro' | 'elite' =
    isDevAccount && devOverrides.planOverride !== 'auto'
      ? devOverrides.planOverride
      : baseEffectivePlan;

  const isEffectiveProOrAdmin =
    !isGuest &&
    (isDevAccount && devOverrides.planOverride !== 'auto'
      ? devOverrides.planOverride === 'pro' ||
        devOverrides.planOverride === 'elite' ||
        isAdmin
      : isActiveElite ||
        isActivePro ||
        (dbUser?.viewPlanMode !== 'basic' &&
          (dbUser?.plan === 'elite' ||
            dbUser?.plan === 'pro' ||
            dbUser?.role === 'admin' ||
            dbUser?.role === 'super')));

  const workspacePermissions: WorkspacePermissionsConfig =
    !isGuest && dbUser?.workspacePermissions
      ? {
          ...DEFAULT_WORKSPACE_PERMISSIONS,
          ...dbUser.workspacePermissions,
        }
      : localWorkspacePerms;

  const updateWorkspacePermissions = useCallback(
    async (patch: Partial<WorkspacePermissionsConfig>) => {
      const next: WorkspacePermissionsConfig = {
        ...workspacePermissions,
        ...patch,
      };
      setLocalWorkspacePerms(next);
      saveWorkspacePermissions(next);
      if (!isGuest && dbUser) {
        await updateProfile({ workspacePermissions: next }).catch(() => {});
      }
    },
    [dbUser, isGuest, updateProfile, workspacePermissions]
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        dbUser,
        isGuest,
        authMode,
        isWorkspaceEnabled,
        isSuper,
        isAdmin,
        isRealSuper,
        isRealAdmin,
        isDevAccount,
        isApprovedContributor,
        isRealApprovedContributor,
        devOverrides,
        setDevOverrides,
        resetDevOverrides,
        effectivePlan,
        isEffectiveProOrAdmin,
        workspaceToken,
        loading,
        error,
        clearError,
        dbStatus,
        dbStatusMessage,
        dbRetryCount,
        dbWaitSeconds,
        retryDbConnection,
        permissionStep,
        savedAccounts,
        prefillIdentifier,
        signIn,
        signInWithPassword,
        registerWithPassword,
        setAccountPassword,
        switchAccount,
        startSwitchToNewLogin,
        removeSavedAccount,
        continueFreeGuest,
        exitGuestToSignIn,
        connectBasicDrive,
        connectWorkspace,
        acceptDriveFolderPermissionStep,
        acceptWorkspacePermissionStep,
        skipPermissionStep,
        openPermissionFlow,
        signOutUser,
        refreshProfile,
        updateProfile,
        workspacePermissions,
        updateWorkspacePermissions,
        setViewPlanMode,
        switchPlanAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
