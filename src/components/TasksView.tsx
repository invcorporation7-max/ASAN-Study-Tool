import React, { useEffect, useMemo, useState } from 'react';
import { Check, CloudUpload, FileSpreadsheet, Lock, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSuperNav } from '../context/SuperNavContext';
import {
  apiFetch,
  downloadWorkspaceVaultFile,
  saveWorkspaceVaultSheet,
  uploadWorkspaceVaultFile,
} from '../lib/api';
import {
  FREE_TIER_MAX_TASKS,
  guestCreateTask,
  guestDeleteTask,
  guestUpdateTask,
} from '../lib/guestStore';
import type { StudyTask } from '../types';
import { ConfirmDialog } from './ConfirmDialog';

interface TasksViewProps {
  tasks: StudyTask[];
  onRefresh: () => Promise<void>;
}

export const TasksView: React.FC<TasksViewProps> = ({ tasks, onRefresh }) => {
  const {
    isGuest,
    isWorkspaceEnabled,
    workspacePermissions,
    isEffectiveProOrAdmin,
    error: authError,
    clearError,
  } = useAuth();
  const isProOrAdmin = isEffectiveProOrAdmin;
  const { subViewByApp, setAppSubView } = useSuperNav();
  const [driveTxtSaving, setDriveTxtSaving] = useState(false);

  const [filter, setFilter] = useState<'all' | 'todo' | 'in_progress' | 'done'>(() => {
    const sv = subViewByApp.tasks;
    return sv === 'todo' || sv === 'in_progress' || sv === 'done' ? sv : 'all';
  });
  const superTasksSub = subViewByApp.tasks;
  useEffect(() => {
    if (
      superTasksSub === 'all' ||
      superTasksSub === 'todo' ||
      superTasksSub === 'in_progress' ||
      superTasksSub === 'done'
    ) {
      setFilter(superTasksSub);
    }
  }, [superTasksSub]);
  const [searchQuery, setSearchQuery] = useState('');

  // Create form
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('Physics');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [dueDate, setDueDate] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleteTaskTarget, setDeleteTaskTarget] = useState<StudyTask | null>(null);
  const [deletingTask, setDeletingTask] = useState(false);

  const [sheetExporting, setSheetExporting] = useState(false);
  const [savedVaultFile, setSavedVaultFile] = useState<{ id: number; name: string } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filter !== 'all' && t.status !== filter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          t.title.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tasks, filter, searchQuery]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      if (isGuest) {
        guestCreateTask({
          title: title.trim(),
          subject: subject.trim() || 'General',
          priority,
          dueDate,
          description: description.trim(),
        });
      } else {
        await apiFetch('/api/tasks', {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            subject: subject.trim() || 'General',
            priority,
            dueDate,
            description: description.trim(),
          }),
        });
      }
      setTitle('');
      setDescription('');
      await onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to add task');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (task: StudyTask, nextStatus: StudyTask['status']) => {
    if (isGuest) {
      guestUpdateTask(task.id, { status: nextStatus });
    } else {
      await apiFetch(`/api/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
    }
    await onRefresh();
  };

  const handleConfirmDeleteTask = async () => {
    if (!deleteTaskTarget) return;
    setDeletingTask(true);
    setFeedback(null);
    try {
      if (isGuest) {
        guestDeleteTask(deleteTaskTarget.id);
      } else {
        await apiFetch(`/api/tasks/${deleteTaskTarget.id}`, { method: 'DELETE' });
      }
      setDeleteTaskTarget(null);
      await onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to delete task');
    } finally {
      setDeletingTask(false);
    }
  };

  const handleBackupTxtToDrive = async () => {
    if (isGuest) return;
    setDriveTxtSaving(true);
    setFeedback(null);
    setSavedVaultFile(null);
    clearError();
    try {
      const txtLines = tasks.map(
        (t) =>
          `[${t.status.toUpperCase()}] ${t.title} | Subject: ${t.subject} | Priority: ${t.priority} | Due: ${t.dueDate || '-'} | Notes: ${t.description || '-'}`
      );
      const txtFile = new File(
        [
          `ASAN-Study_tool Tasks Backup (${new Date().toISOString()})\nTotal Tasks: ${tasks.length}\n\n${txtLines.join('\n')}\n`,
        ],
        'asan_tasks.txt',
        { type: 'text/plain' }
      );
      const saved = await uploadWorkspaceVaultFile(txtFile, 'tasks_txt');
      setSavedVaultFile({ id: saved.file.id, name: saved.file.fileName });
      setFeedback(
        `Encrypted & saved unlimited tasks (${saved.file.encryptedDriveName || saved.file.fileName}) inside ASAN-Master-Folder (${saved.status.masterFolderPath}).`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Vault .txt backup failed');
    } finally {
      setDriveTxtSaving(false);
    }
  };

  const handleExportToSheets = async () => {
    if (!isProOrAdmin) {
      setFeedback('Task Sheet export is available on Pro or Elite plans.');
      return;
    }
    setSheetExporting(true);
    setFeedback(null);
    setSavedVaultFile(null);
    clearError();
    try {
      const headers = ['ID', 'Title', 'Subject', 'Priority', 'Status', 'Due Date', 'Notes'];
      const rows = tasks.map((t) => [
        t.id,
        t.title,
        t.subject,
        t.priority,
        t.status,
        t.dueDate || '-',
        t.description || '',
      ]);
      const res = await saveWorkspaceVaultSheet({
        title: `ASAN Study Tasks (${new Date().toISOString().slice(0, 10)})`,
        category: 'tasks_sheet',
        headers,
        rows,
      });
      setSavedVaultFile({ id: res.file.id, name: res.file.fileName });
      setFeedback(
        `Encrypted & exported task log sheet (${res.file.encryptedDriveName || res.file.fileName}) inside ASAN-Master-Folder (${res.status.masterFolderPath}).`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to export task sheet to Vault');
    } finally {
      setSheetExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">My Tasks</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {isGuest
              ? `Free Tier: ${tasks.length} / ${FREE_TIER_MAX_TASKS} tasks used locally. Sign in for unlimited encrypted tasks & Vault .txt backups.`
              : `Unlimited tasks synced (${tasks.length} total). Save encrypted .txt or CSV backups directly to ASAN-Master-Folder.`}
          </p>
        </div>

        {isWorkspaceEnabled && (
          <div className="flex flex-wrap items-center gap-2">
            {!isGuest && workspacePermissions.driveSync && (
              <button
                type="button"
                onClick={handleBackupTxtToDrive}
                disabled={driveTxtSaving}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <CloudUpload className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                {driveTxtSaving ? 'Saving .txt...' : 'Save .txt to Vault'}
              </button>
            )}
            {isProOrAdmin ? (
              workspacePermissions.sheetsSync ? (
                <button
                  type="button"
                  onClick={handleExportToSheets}
                  disabled={sheetExporting || tasks.length === 0}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  {sheetExporting ? 'Exporting...' : 'Export Sheet to Vault'}
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                  Sheets sync off (Settings)
                </div>
              )
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                <Lock className="h-3.5 w-3.5" />
                Task Sheet export (Pro)
              </div>
            )}
          </div>
        )}
      </div>

      {(feedback || authError) && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 text-sm ${
            !feedback && authError
              ? 'border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
          }`}
        >
          <span>{feedback || authError}</span>
          {savedVaultFile && (
            <button
              type="button"
              onClick={() => downloadWorkspaceVaultFile(savedVaultFile.id, savedVaultFile.name)}
              className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              Download Saved File
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* New Task Form */}
        <form
          onSubmit={handleCreate}
          className="lg:col-span-4 h-fit rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 asan-card-hover"
        >
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Add Study Task
          </h2>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">Task Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Solve Electrostatics PYQs"
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')}
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">Notes</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Page numbers, chapter details..."
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {submitting ? 'Adding...' : 'Add Task'}
          </button>
        </form>

        {/* Task List & Filters */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 asan-card-hover">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 overflow-x-auto">
              {(['all', 'todo', 'in_progress', 'done'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setFilter(tab);
                    setAppSubView('tasks', tab, { triggerAction: false });
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    filter === tab
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab === 'all'
                    ? 'All'
                    : tab === 'todo'
                      ? 'To Do'
                      : tab === 'in_progress'
                        ? 'In Progress'
                        : 'Done'}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks..."
                className="w-full sm:w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              No tasks match this filter. Add a new study task on the left.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTasks.map((task) => {
                const isDone = task.status === 'done';
                return (
                  <div
                    key={task.id}
                    className="flex items-start justify-between gap-4 py-4"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleStatusChange(task, isDone ? 'todo' : 'done')
                        }
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                          isDone
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:border-blue-500'
                        }`}
                        aria-label={isDone ? 'Mark incomplete' : 'Mark complete'}
                      >
                        {isDone && <Check className="h-3.5 w-3.5" />}
                      </button>

                      <div className="min-w-0">
                        <div
                          className={`text-sm font-medium ${
                            isDone ? 'text-slate-400 line-through' : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </div>
                        {task.description && (
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{task.description}</p>
                        )}
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span>{task.subject}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{task.priority} priority</span>
                          {task.dueDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">Due {task.dueDate}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={task.status}
                        onChange={(e) =>
                          handleStatusChange(
                            task,
                            e.target.value as StudyTask['status']
                          )
                        }
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs text-slate-700 dark:text-slate-200"
                        aria-label="Task status"
                      >
                        <option value="todo">To Do</option>
                        <option value="in_progress">In Progress</option>
                        <option value="done">Done</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => setDeleteTaskTarget(task)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400"
                        aria-label="Delete task"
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

      <ConfirmDialog
        open={Boolean(deleteTaskTarget)}
        title="Delete Study Task?"
        description={`Permanently delete task "${deleteTaskTarget?.title}"?`}
        confirmLabel="Delete Permanently"
        destructive
        busy={deletingTask}
        onConfirm={handleConfirmDeleteTask}
        onCancel={() => setDeleteTaskTarget(null)}
      />
    </div>
  );
};
