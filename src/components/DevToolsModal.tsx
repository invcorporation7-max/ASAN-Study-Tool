import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { NavSection } from '../types';
import { resetDummyAdminSandboxStore } from './DummyAdminSandboxView';

interface DevToolsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateSection: (section: NavSection) => void;
}

export const DevToolsModal: React.FC<DevToolsModalProps> = ({
  isOpen,
  onClose,
  onNavigateSection,
}) => {
  const {
    isDevAccount,
    effectivePlan,
    devOverrides,
    setDevOverrides,
    resetDevOverrides,
    dbStatus,
    dbStatusMessage,
    retryDbConnection,
  } = useAuth();

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);

  if (!isOpen || !isDevAccount) return null;

  const notifyStatus = (msg: string) => {
    setErrorMessage(null);
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((cur) => (cur === msg ? null : cur));
    }, 5000);
  };

  const handleSeedStudyData = async () => {
    setSeeding(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const today = new Date();
      const dateOffset = (days: number) =>
        new Date(today.getTime() + days * 86400000).toISOString().slice(0, 10);

      await Promise.all([
        apiFetch('/api/tasks', {
          method: 'POST',
          body: JSON.stringify({
            title: 'Solve Rotational Dynamics PYQ Set (25 Questions)',
            description: 'Focus on angular momentum conservation and rolling motion problems.',
            subject: 'Physics',
            priority: 'high',
            dueDate: dateOffset(2),
            dueTime: '18:00',
          }),
        }),
        apiFetch('/api/tasks', {
          method: 'POST',
          body: JSON.stringify({
            title: 'Revise Coordination Compounds Nomenclature & Isomerism',
            description: 'Complete NCERT table review and CFT splitting diagrams.',
            subject: 'Chemistry',
            priority: 'medium',
            dueDate: dateOffset(4),
            dueTime: '20:00',
          }),
        }),
        apiFetch('/api/events', {
          method: 'POST',
          body: JSON.stringify({
            title: 'Full-Length Mock Paper Analysis Session',
            eventDate: dateOffset(1),
            eventTime: '16:30',
            category: 'study',
            notes: 'Review Physics & Calculus errors in dedicated error log.',
          }),
        }),
        apiFetch('/api/exams', {
          method: 'POST',
          body: JSON.stringify({
            subject: 'Mathematics (Mock)',
            paperName: 'Calculus & Vectors Full Drill',
            examType: 'JEE Main',
            readingMinutes: 10,
            writingMinutes: 60,
            seatingTime: '09:00',
          }),
        }),
        apiFetch('/api/study-logs', {
          method: 'POST',
          body: JSON.stringify({
            mode: 'exam_timer',
            label: 'Electromagnetism Timed Drill (Sample Log)',
            durationSeconds: 1800,
          }),
        }),
      ]);

      const nb = await apiFetch<{ id: number }>('/api/notebooks', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Developer Test Notebook (Physics)',
          subject: 'Classical Mechanics',
          color: '#0F766E',
        }),
      });

      if (nb?.id) {
        await apiFetch('/api/note-pages', {
          method: 'POST',
          body: JSON.stringify({
            notebookId: nb.id,
            sectionName: 'Kinematics',
            title: 'Projectile & Reference Frame Equations',
            pagesData: [
              {
                id: `dev-page-${Date.now()}`,
                pageNumber: 1,
                title: 'Page 1 — Reference Frame Transformations',
                blocks: [
                  {
                    id: `dev-b1-${Date.now()}`,
                    type: 'heading',
                    content: 'Non-Inertial & Rotating Reference Frames',
                    fontSize: 16,
                  },
                  {
                    id: `dev-b2-${Date.now()}`,
                    type: 'text',
                    content:
                      'Sample seeded note for testing A4 export, formula rendering, and database persistence across sessions.',
                    fontSize: 10,
                  },
                ],
              },
            ],
          }),
        });
      }

      window.dispatchEvent(new CustomEvent('asan:refresh-study-data'));
      notifyStatus('Seeded real sample tasks, events, notebook pages, exam schedule & study log to the database.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to seed study records into database.'
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleOpenRoleView = (target: 'contributor-console' | 'admin' | 'super') => {
    if (target === 'contributor-console') {
      setDevOverrides({ contributorOverride: true });
    } else if (target === 'admin') {
      setDevOverrides({ adminOverride: true });
    } else {
      setDevOverrides({ superOverride: true, adminOverride: true });
    }
    onNavigateSection(target);
    onClose();
  };

  const dbStatusLabel =
    dbStatus === 'connected'
      ? 'Connected (Express + Database)'
      : dbStatus === 'local'
        ? 'Local Fallback Store'
        : dbStatus === 'offline'
          ? 'Offline'
          : 'Connecting...';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-5 my-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Developer Console
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Single-account feature testing with live DB connection · Plan:{' '}
                <span className="font-semibold uppercase text-slate-800 dark:text-slate-200">
                  {effectivePlan}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-xl font-bold px-2"
            aria-label="Close Developer Console"
          >
            &times;
          </button>
        </div>

        <div className="space-y-4 text-xs">
          {statusMessage && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 p-3 text-emerald-800 dark:text-emerald-200 font-medium flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 p-3 text-red-800 dark:text-red-200 font-medium">
              {errorMessage}
            </div>
          )}

          {/* Database Connection Diagnostics */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5">
            <div className="space-y-0.5 min-w-0">
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                Backend Connection: {dbStatusLabel}
              </div>
              {dbStatusMessage && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {dbStatusMessage}
                </div>
              )}
            </div>
            <button
              type="button"
              disabled={reconnecting}
              onClick={async () => {
                setReconnecting(true);
                await retryDbConnection();
                setReconnecting(false);
                notifyStatus('Refreshed database health & synced profile.');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${reconnecting ? 'animate-spin' : ''}`} />
              Reconnect DB
            </button>
          </div>

          {/* Plan Simulator */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Plan Tier Simulator (Current Session)
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Tests gating &amp; Pro/Elite modules without modifying DB
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(['auto', 'basic', 'pro', 'elite'] as const).map((tier) => {
                const active = devOverrides.planOverride === tier;
                return (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setDevOverrides({ planOverride: tier })}
                    className={`rounded-lg border px-3 py-2 font-semibold capitalize transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    {tier === 'auto' ? 'Auto (DB)' : tier}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Role Sandbox Toggles & Previews */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Role Sandbox Views (Isolated Testing)
              </span>
              <button
                type="button"
                onClick={() => {
                  resetDevOverrides();
                  notifyStatus('Reset all session plan and role overrides.');
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Overrides
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => handleOpenRoleView('contributor-console')}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-3 transition-colors text-center ${
                  devOverrides.contributorOverride
                    ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/30'
                }`}
              >
                <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Contributors&apos; View
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  {devOverrides.contributorOverride ? 'Override Active' : 'Enable & Open'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenRoleView('admin')}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-3 transition-colors text-center ${
                  devOverrides.adminOverride
                    ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:border-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                }`}
              >
                <Shield className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Dummy Admin Page
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  {devOverrides.adminOverride ? 'Override Active' : 'Open Dummy Users'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenRoleView('super')}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-3 transition-colors text-center ${
                  devOverrides.superOverride
                    ? 'border-purple-500 bg-purple-50/70 dark:bg-purple-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:border-purple-500 hover:bg-purple-50 dark:hover:bg-purple-950/30'
                }`}
              >
                <Sparkles className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Dummy Super Page
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  {devOverrides.superOverride ? 'Override Active' : 'Stipends & Oversight'}
                </span>
              </button>
            </div>
          </div>

          {/* Workspace Seeding & Sandbox Reset */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="font-semibold text-slate-700 dark:text-slate-300">
              Database Workspace Seeding &amp; Sandbox Reset
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeedStudyData()}
                className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white p-3 font-semibold transition-colors disabled:opacity-60"
              >
                <Database className="h-4 w-4 text-cyan-300 shrink-0" />
                {seeding ? 'Seeding Database...' : 'Seed Sample Study Records'}
              </button>

              <button
                type="button"
                onClick={() => {
                  resetDummyAdminSandboxStore('admin');
                  notifyStatus('Reset Dummy Admin & Super sandbox dataset to defaults.');
                }}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 p-3 font-semibold transition-colors"
              >
                <RotateCcw className="h-4 w-4 text-slate-500 shrink-0" />
                Reset Dummy Admin Store
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Seeding writes real tasks, calendar events, notebook pages, exams, and study logs to your connected database; Admin testing runs strictly against isolated dummy users.
            </p>
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
