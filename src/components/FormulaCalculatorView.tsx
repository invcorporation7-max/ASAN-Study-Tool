import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calculator,
  Clock,
  Crown,
  FunctionSquare,
  Lock,
  Play,
  Square,
  Tag,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSuperNav } from '../context/SuperNavContext';
import { apiFetch, apiPublicFetch } from '../lib/api';
import {
  APP_PLATFORM_FEE,
  INFINITE_POINTS_SENTINEL,
  calculateRepoOrAppQuote,
  type CouponLike,
} from '../lib/pricing';
import { extractEquationSymbols } from '../lib/formulaEngine';
import type { AppTab } from '../features/equation-solver/engine/types';
import { UniversalSolverSubsection } from '../features/equation-solver/components/UniversalSolverSubsection';
import type {
  FormulaAccessStatus,
  FormulaEquationItem,
  FormulaSymbolDef,
  NavSection,
} from '../types';
import { CouponSuggestionsBar } from './CouponSuggestionsBar';

interface FormulaCalculatorViewProps {
  onNavigate?: (section: NavSection) => void;
}

const UES_SUB_TABS: readonly AppTab[] = [
  'solver',
  'multistep',
  'diagram',
  'blocks',
  'graph-vectors',
  'iupac-quiz',
  'jee-patterns',
  'vault',
  'docs',
];

type FormulaViewTab = AppTab | 'library';

function formatCountdownMmSs(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const FormulaCalculatorView: React.FC<FormulaCalculatorViewProps> = ({
  onNavigate,
}) => {
  const {
    dbUser,
    isGuest,
    effectivePlan,
    isEffectiveProOrAdmin,
    isApprovedContributor,
    isAdmin,
    isSuper,
    refreshProfile,
    exitGuestToSignIn,
  } = useAuth();
  const canAuthorFormulas = Boolean(isApprovedContributor || isAdmin || isSuper);
  const eliteGlow = effectivePlan === 'elite' && dbUser?.eliteVisualEffects !== false;
  const formatPts = (val: number | undefined | null) =>
    dbUser?.infinitePoints || (val ?? 0) >= INFINITE_POINTS_SENTINEL
      ? '∞ pts'
      : `${(val ?? 0).toLocaleString()} pts`;

  const { subViewByApp, setAppSubView } = useSuperNav();
  const [activeTab, setActiveTab] = useState<FormulaViewTab>(() => {
    const sv = subViewByApp['formula-calculator'];
    if (sv === 'library') return 'library';
    if (UES_SUB_TABS.includes(sv as AppTab)) return sv as AppTab;
    return 'solver';
  });
  const superFormulaSub = subViewByApp['formula-calculator'];
  useEffect(() => {
    if (superFormulaSub === 'library') {
      setActiveTab('library');
    } else if (UES_SUB_TABS.includes(superFormulaSub as AppTab)) {
      setActiveTab(superFormulaSub as AppTab);
    }
  }, [superFormulaSub]);
  const [formulas, setFormulas] = useState<FormulaEquationItem[]>([]);
  const [loadingFormulas, setLoadingFormulas] = useState(true);

  // Metered / Pro Access State
  const [accessStatus, setAccessStatus] = useState<FormulaAccessStatus | null>(null);
  const [loadingAccess, setLoadingAccess] = useState(false);
  const [togglingAccess, setTogglingAccess] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponLike | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const renewInFlightRef = useRef(false);

  // Library Filter & Contributor Form
  const [libSearch, setLibSearch] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formSubject, setFormSubject] = useState('Physics');
  const [formCaseName, setFormCaseName] = useState('Uniformly Accelerated Motion');
  const [formExpression, setFormExpression] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formSymbols, setFormSymbols] = useState<FormulaSymbolDef[]>([]);
  const [savingFormula, setSavingFormula] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isProIncluded = Boolean(isEffectiveProOrAdmin || accessStatus?.proIncluded);
  const hasSolverAccess = Boolean(!isGuest && (isProIncluded || accessStatus?.hasAccess));
  const startQuote = useMemo(
    () =>
      calculateRepoOrAppQuote({
        targetScope: 'apps_metered',
        baseSubtotal: accessStatus?.nextQuarterCost ?? 8,
        effectivePlan,
        role: dbUser?.role || 'user',
        coupon: appliedCoupon,
      }),
    [accessStatus?.nextQuarterCost, effectivePlan, dbUser?.role, appliedCoupon]
  );

  const loadFormulas = useCallback(async () => {
    setLoadingFormulas(true);
    try {
      const list = await apiPublicFetch<FormulaEquationItem[]>('/api/formulas');
      setFormulas(Array.isArray(list) ? list : []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load contributor formulas');
    } finally {
      setLoadingFormulas(false);
    }
  }, []);

  const loadAccessStatus = useCallback(async () => {
    if (isGuest || !dbUser) {
      setAccessStatus(null);
      return;
    }
    setLoadingAccess(true);
    try {
      const st = await apiFetch<FormulaAccessStatus>('/api/formula-access/status');
      setAccessStatus(st);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to check Formula Calculator access');
    } finally {
      setLoadingAccess(false);
    }
  }, [isGuest, dbUser]);

  useEffect(() => {
    void loadFormulas();
  }, [loadFormulas]);

  useEffect(() => {
    void loadAccessStatus();
  }, [loadAccessStatus]);

  // Live 15-minute quarter countdown & automatic quarterly renewal while enabled
  useEffect(() => {
    if (isGuest || isProIncluded || !accessStatus?.enabled || !accessStatus.quarterExpiresAt) {
      setRemainingSeconds(0);
      return;
    }

    const computeRemaining = () => {
      const expMs = new Date(accessStatus.quarterExpiresAt).getTime();
      if (!Number.isFinite(expMs)) return 0;
      return Math.max(0, Math.ceil((expMs - Date.now()) / 1000));
    };

    const tick = () => {
      const rem = computeRemaining();
      setRemainingSeconds(rem);
      if (rem <= 0 && !renewInFlightRef.current) {
        renewInFlightRef.current = true;
        void apiFetch<FormulaAccessStatus>('/api/formula-access/renew', {
          method: 'POST',
          body: JSON.stringify({ couponCode: appliedCoupon?.code || undefined }),
        })
          .then(async (next) => {
            setAccessStatus(next);
            setStatusMsg(
              `Quarterly billing renewed (${next.lastChargedPoints} pts for 15 min · Quarter #${next.quarterNumber}).`
            );
            await refreshProfile();
          })
          .catch(async (err) => {
            setErrorMsg(
              err instanceof Error
                ? err.message
                : 'Metered quarter expired and could not renew.'
            );
            await loadAccessStatus();
          })
          .finally(() => {
            renewInFlightRef.current = false;
          });
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [
    isGuest,
    isProIncluded,
    accessStatus?.enabled,
    accessStatus?.quarterExpiresAt,
    refreshProfile,
    loadAccessStatus,
  ]);

  // Metered clock effect above handles live billing state

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setAppliedCoupon(null);
      return;
    }
    setValidatingCoupon(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ valid: boolean; coupon: CouponLike }>('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({
          code,
          targetScope: 'apps_metered',
          baseSubtotal: accessStatus?.nextQuarterCost ?? 8,
        }),
      });
      setAppliedCoupon(res.coupon);
      setStatusMsg(`Coupon "${res.coupon.code}" applied to metered formula access.`);
    } catch (err) {
      setAppliedCoupon(null);
      setErrorMsg(err instanceof Error ? err.message : 'Invalid metered app coupon.');
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleEnableMetered = async () => {
    setTogglingAccess(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<FormulaAccessStatus>('/api/formula-access/start', {
        method: 'POST',
        body: JSON.stringify({ couponCode: appliedCoupon?.code || undefined }),
      });
      setAccessStatus(res);
      await refreshProfile();
      setStatusMsg(
        res.proIncluded
          ? 'Pro / Elite / Admin access active — unlimited usage.'
          : res.lastChargedPoints > 0
            ? `Metered access enabled: ${res.lastChargedPoints} pts billed for 15 min (incl. ${APP_PLATFORM_FEE}-pt App platform fee).`
            : `Metered access resumed inside your active 15-min quarter.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to enable metered access');
    } finally {
      setTogglingAccess(false);
    }
  };

  const handleDisableMetered = async () => {
    setTogglingAccess(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<FormulaAccessStatus>('/api/formula-access/stop', {
        method: 'POST',
      });
      setAccessStatus(res);
      setStatusMsg('Metered Universal Equation Solver paused. No further quarters will be billed.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to pause metered access');
    } finally {
      setTogglingAccess(false);
    }
  };

  const syncDetectedSymbols = (expr: string) => {
    const detected = extractEquationSymbols(expr);
    setFormSymbols((prev) => {
      const bySym = new Map(prev.map((s) => [s.symbol, s]));
      return detected.map(
        (sym) =>
          bySym.get(sym) || {
            symbol: sym,
            meaning: '',
            unit: '',
          }
      );
    });
  };

  const handleSaveFormula = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFormula(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const cleanedSymbols = formSymbols.filter((s) => s.symbol.trim() && s.meaning.trim());
      const payload = {
        title: formTitle.trim(),
        subject: formSubject.trim() || 'General',
        caseName: formCaseName.trim() || 'General',
        expression: formExpression.trim(),
        description: formDescription.trim(),
        symbols: cleanedSymbols,
      };
      if (editingId) {
        await apiFetch(`/api/formulas/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setStatusMsg(`Updated formula "${formTitle.trim()}".`);
      } else {
        await apiFetch('/api/formulas', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setStatusMsg(`Added new formula "${formTitle.trim()}" to case "${payload.caseName}".`);
      }
      setEditingId(null);
      setFormTitle('');
      setFormExpression('');
      setFormDescription('');
      setFormSymbols([]);
      await loadFormulas();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save formula');
    } finally {
      setSavingFormula(false);
    }
  };

  const handleDeleteFormula = async (f: FormulaEquationItem) => {
    try {
      await apiFetch(`/api/formulas/${f.id}`, { method: 'DELETE' });
      setStatusMsg(`Deleted formula "${f.title}".`);
      await loadFormulas();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete formula');
    }
  };

  const filteredFormulas = useMemo(() => {
    const q = libSearch.trim().toLowerCase();
    if (!q) return formulas;
    return formulas.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.subject.toLowerCase().includes(q) ||
        (f.caseName || '').toLowerCase().includes(q) ||
        f.expression.toLowerCase().includes(q) ||
        f.symbols.some(
          (s) => s.meaning.toLowerCase().includes(q) || s.symbol.toLowerCase().includes(q)
        )
    );
  }, [formulas, libSearch]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="asan-tool-top-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Universal Equation Solver
            </h1>
            <span className="asan-pro-badge rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              Pro / Elite or 30 pts/hr
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            488+ STEM Formulas, Symbolic Calculus, Multi-Unit SI/CGS/FPS Engine, Diagram/FBD, IUPAC 3D &amp; Multi-Step Generator (replaces legacy Formula Calculator).
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('solver');
              setAppSubView('formula-calculator', 'solver', { triggerAction: false });
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
              activeTab !== 'library'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
            Solver Studio
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('library');
              setAppSubView('formula-calculator', 'library', { triggerAction: false });
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
              activeTab === 'library'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Contributor Library ({formulas.length})
          </button>
        </div>
      </div>

      {/* Pro / Elite / Metered Hourly Access Strip (30 pts/hr billed quarterly every 15 min) */}
      <div
        className={`rounded-xl border p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
          eliteGlow
            ? 'border-cyan-400/50 dark:border-cyan-400/50 bg-white dark:bg-slate-900'
            : isProIncluded
              ? 'border-indigo-200 dark:border-indigo-800/70 bg-white dark:bg-slate-900'
              : hasSolverAccess
                ? 'border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/60 dark:bg-emerald-950/30'
                : 'border-amber-200 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/30'
        }`}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {isProIncluded ? (
              <>
                <Crown className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Universal Equation Solver Included in {effectivePlan === 'elite' ? 'Elite' : 'Pro / Admin'}
                </span>
                <span className="rounded bg-indigo-100 dark:bg-indigo-900/60 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                  Unlimited · 0 pts/hr
                </span>
              </>
            ) : isGuest ? (
              <>
                <Lock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Pro / Elite Plan or Metered Access Required (30 pts/hr · +{APP_PLATFORM_FEE}-pt initial App fee)
                </span>
              </>
            ) : (
              <>
                <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Metered Hourly Access · 30 pts/hr (8 / 7 / 8 / 7 pts per 15 min + {APP_PLATFORM_FEE}-pt App fee on enable)
                </span>
                {accessStatus?.enabled && (
                  <span className="rounded bg-emerald-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                    ACTIVE · Q#{accessStatus.quarterNumber} · {formatCountdownMmSs(remainingSeconds)}
                  </span>
                )}
              </>
            )}
          </div>

          <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
            {isProIncluded
              ? 'Your active Pro, Elite, Admin, or Super privileges include unrestricted access to all case equations and symbolic conic solvers.'
              : isGuest
                ? 'Sign in with Google or Email/Password to toggle Metered Access (30 pts/hr billed every 15 minutes) or activate Pro / Elite.'
                : loadingAccess
                  ? 'Checking metered session status...'
                  : accessStatus?.enabled
                    ? `Balance: ${formatPts(dbUser?.points ?? accessStatus.points ?? 0)} · Session billed: ${accessStatus.totalSessionPoints} pts · Re-bills automatically every 15 minutes until manually disabled.`
                    : `Balance: ${formatPts(dbUser?.points ?? accessStatus?.points ?? 0)} · First 15-min start quote: ${startQuote.finalCost} pts (${accessStatus?.nextQuarterCost ?? 8} pts quarter + ${APP_PLATFORM_FEE} App fee${startQuote.tierDiscountAmount > 0 ? ` − ${startQuote.tierDiscountPercent}% tier` : ''}${startQuote.couponDiscount > 0 ? ` − ${startQuote.couponDiscount} coupon` : ''}).`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isGuest ? (
            <button
              type="button"
              onClick={exitGuestToSignIn}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Sign In to Enable / Upgrade
            </button>
          ) : !isProIncluded ? (
            <>
              {!accessStatus?.enabled && (
                <div className="flex items-center gap-1">
                  <Tag className="h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="App coupon"
                    className="w-24 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 font-mono text-[11px] uppercase text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={validatingCoupon || !couponInput.trim()}
                    onClick={() => void handleApplyCoupon()}
                    className="rounded-md bg-slate-800 dark:bg-slate-700 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-900 disabled:opacity-50"
                  >
                    {validatingCoupon ? '...' : 'Apply'}
                  </button>
                  {appliedCoupon && (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponInput('');
                      }}
                      className="rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-1 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                    >
                      {appliedCoupon.code} ×
                    </button>
                  )}
                </div>
              )}
              {accessStatus?.enabled ? (
                <button
                  type="button"
                  disabled={togglingAccess}
                  onClick={() => void handleDisableMetered()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-60"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  {togglingAccess ? 'Pausing...' : 'Disable Metered Access'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={togglingAccess || loadingAccess}
                  onClick={() => void handleEnableMetered()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 tabular-nums"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {togglingAccess
                    ? 'Enabling...'
                    : `Enable Metered (${startQuote.finalCost} pts)`}
                </button>
              )}
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('subscriptions')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                >
                  <Crown className="h-3.5 w-3.5" />
                  Plans
                </button>
              )}
            </>
          ) : null}
        </div>
      </div>

      {!isGuest && !isProIncluded && !accessStatus?.enabled && (
        <CouponSuggestionsBar
          targetScope="apps_metered"
          subtotal={accessStatus?.nextQuarterCost ?? 8}
          selectedCode={couponInput}
          onSelectCoupon={(code, coupon) => {
            setCouponInput(code);
            if (coupon) {
              setAppliedCoupon(coupon);
              setStatusMsg(`Selected coupon "${code}" for metered formula access.`);
            }
          }}
          compact
        />
      )}

      {statusMsg && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {activeTab !== 'library' ? (
        hasSolverAccess ? (
          <UniversalSolverSubsection
            embedded
            externalTab={activeTab}
            onTabChange={(t) => {
              setActiveTab(t);
              setAppSubView('formula-calculator', t, { triggerAction: false });
            }}
            userId={dbUser?.id ? String(dbUser.id) : undefined}
            isAdmin={Boolean(isAdmin || isSuper)}
          />
        ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400">
              <Lock className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Universal Equation Solver Locked
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg mx-auto">
                Unlock 488+ STEM formulas, Symbolic Calculus, Multi-Step Question Generator, Diagram &amp; FBD Analyzer, IUPAC 3D Lab, and SI/CGS/FPS unit chaining with <strong>Pro / Elite</strong> or <strong>Metered Access (30 pts/hr + {APP_PLATFORM_FEE}-pt App fee)</strong>.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {isGuest ? (
                <button
                  type="button"
                  onClick={exitGuestToSignIn}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Sign In to Continue
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={togglingAccess}
                    onClick={() => void handleEnableMetered()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 tabular-nums"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Enable Metered ({startQuote.finalCost} pts)
                  </button>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate('subscriptions')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50"
                    >
                      <Crown className="h-3.5 w-3.5" />
                      Upgrade Plan
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )
      ) : (
        /* Formula Library & Contributor Definition Tab */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          {/* Contributor Equation Authoring Card */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <FunctionSquare className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {editingId ? 'Edit Formula Equation' : 'Define Formula Equation'}
              </h2>
            </div>

            {!canAuthorFormulas ? (
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Approved <strong>Contributors</strong>, <strong>Admins</strong>, and <strong>Super</strong> define new case-scoped equations and symbol meanings here. You can request Contributor status in <strong>Study Material Notes</strong>.
              </div>
            ) : (
              <form onSubmit={handleSaveFormula} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Title
                    </label>
                    <input
                      type="text"
                      required
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      placeholder="e.g., Second Equation of Motion"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Subject
                    </label>
                    <input
                      type="text"
                      value={formSubject}
                      onChange={(e) => setFormSubject(e.target.value)}
                      placeholder="Physics / Maths / Chemistry"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Case / Scenario
                  </label>
                  <datalist id="asan-case-suggestions">
                    {Array.from(
                      new Set(
                        formulas
                          .map((f) => (f.caseName || 'General').trim() || 'General')
                          .concat(['Uniformly Accelerated Motion', 'Work, Energy & Power', 'Electrostatics'])
                      )
                    )
                      .sort((a, b) => a.localeCompare(b))
                      .map((c) => (
                        <option key={c} value={c} />
                      ))}
                  </datalist>
                  <input
                    type="text"
                    required
                    list="asan-case-suggestions"
                    value={formCaseName}
                    onChange={(e) => setFormCaseName(e.target.value)}
                    placeholder="e.g., Uniformly Accelerated Motion"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Equation (must include =; supports ut or u * t)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={formExpression}
                      onChange={(e) => {
                        setFormExpression(e.target.value);
                        syncDetectedSymbols(e.target.value);
                      }}
                      placeholder="e.g., s = u * t + 1/2 * a * t^2"
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Notes / Description
                  </label>
                  <input
                    type="text"
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="When to apply this formula..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Symbol Definitions ({formSymbols.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => syncDetectedSymbols(formExpression)}
                      className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Re-detect from Equation
                    </button>
                  </div>
                  {formSymbols.map((sym, idx) => (
                    <div key={sym.symbol} className="grid grid-cols-12 gap-2 items-center">
                      <span className="col-span-2 rounded bg-slate-100 dark:bg-slate-800 px-2 py-1.5 text-center font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                        {sym.symbol}
                      </span>
                      <input
                        type="text"
                        required
                        value={sym.meaning}
                        onChange={(e) =>
                          setFormSymbols((prev) =>
                            prev.map((s, i) =>
                              i === idx ? { ...s, meaning: e.target.value } : s
                            )
                          )
                        }
                        placeholder="Parameter meaning (e.g. displacement)"
                        className="col-span-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      />
                      <input
                        type="text"
                        value={sym.unit || ''}
                        onChange={(e) =>
                          setFormSymbols((prev) =>
                            prev.map((s, i) =>
                              i === idx ? { ...s, unit: e.target.value } : s
                            )
                          )
                        }
                        placeholder="Unit"
                        className="col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {editingId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setFormTitle('');
                        setFormExpression('');
                        setFormDescription('');
                        setFormSymbols([]);
                      }}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium"
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={savingFormula}
                    className="flex-1 rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {savingFormula
                      ? 'Saving...'
                      : editingId
                        ? 'Update Formula Equation'
                        : 'Save Formula to Library'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Existing Formula Equations List */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Defined Equations &amp; Symbol Maps ({filteredFormulas.length})
              </h2>
              <input
                type="search"
                value={libSearch}
                onChange={(e) => setLibSearch(e.target.value)}
                placeholder="Search title, case, subject, or symbol..."
                className="w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            {loadingFormulas ? (
              <div className="py-8 text-center text-xs text-slate-500">Loading formulas...</div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredFormulas.map((f) => {
                  const canEdit =
                    f.authorId === dbUser?.id || isAdmin || isSuper;
                  return (
                    <div key={f.id} className="py-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {f.title}
                            </span>
                            <span className="rounded bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-blue-300">
                              {f.caseName || 'General'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {f.subject} · Defined by @{f.authorUsername}
                          </div>
                        </div>
                        {canEdit && f.id > 0 && (
                          <div className="flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(f.id);
                                setFormTitle(f.title);
                                setFormSubject(f.subject);
                                setFormCaseName(f.caseName || 'General');
                                setFormExpression(f.expression);
                                setFormDescription(f.description);
                                setFormSymbols(f.symbols);
                              }}
                              className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteFormula(f)}
                              className="text-slate-400 hover:text-red-600"
                              aria-label="Delete formula"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="rounded-md bg-slate-900 dark:bg-slate-950 px-3 py-1.5 font-mono text-xs text-emerald-300">
                        {f.expression}
                      </div>
                      {f.description && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {f.description}
                        </p>
                      )}
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-[11px]">
                        {f.symbols.map((s) => (
                          <div
                            key={s.symbol}
                            className="rounded border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/50 px-2.5 py-1 text-slate-700 dark:text-slate-200"
                          >
                            <span className="font-mono font-bold text-blue-700 dark:text-blue-400">
                              {s.symbol}
                            </span>{' '}
                            = {s.meaning}
                            {s.unit ? ` (${s.unit})` : ''}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

