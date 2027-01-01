import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, FolderOpen, Home, Plus, Users } from 'lucide-react';
import { useSuperNav } from '../context/SuperNavContext';
import { uploadWorkspaceVaultFile } from '../lib/api';
import type { NavSection, WhiteboardSharePermission } from '../types';
import type { InkToolTab } from '../features/asan-paper/types/board';
import { InlineAppDocsPanel } from './AppGuideModal';
import { useWorkspaceUtilityTools, WorkspaceUtilityBar, WorkspaceUtilityPopups } from './WorkspaceUtilityTools';
import { AsanPaperSubsection } from '../features/asan-paper/AsanPaperSubsection';
import { PENDING_LINKED_PAPER_KEY } from './LabNotebookPanel';

type WbSection = 'home' | 'docs' | InkToolTab;

export const WhiteboardsView: React.FC<{
  userKey?: string;
  displayName?: string;
  isSignedIn?: boolean;
  onNavigate?: (section: NavSection) => void;
}> = ({ userKey = 'guest', displayName: propDisplayName, isSignedIn = false }) => {
  const { getActiveSubView, setAppSubView } = useSuperNav();
  const modeRaw = getActiveSubView('whiteboards');
  const validTabs: WbSection[] = ['home', 'docs', 'ink', 'geometry', 'shapes', 'data', 'tables', 'insert', 'paper'];
  const wbSection: WbSection = validTabs.includes(modeRaw as WbSection)
    ? (modeRaw as WbSection)
    : 'home';

  const setMode = (m: WbSection) => setAppSubView('whiteboards', m);

  const initialRoomId = useMemo(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const r = sp.get('room');
      if (r && r.trim()) return r.trim().slice(0, 64);
    }
    return 'asan-studio-room';
  }, []);

  const [activeRoomId, setActiveRoomId] = useState(initialRoomId);
  const [linkedNotebookTitle, setLinkedNotebookTitle] = useState<string | null>(null);
  const [roomAccess, setRoomAccess] = useState<WhiteboardSharePermission>('collab');
  const utilityTools = useWorkspaceUtilityTools(300_000);
  const [joinRoomInput, setJoinRoomInput] = useState('');

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PENDING_LINKED_PAPER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { roomId?: string; lockedName?: string };
        if (parsed?.roomId && parsed?.lockedName) {
          setActiveRoomId(parsed.roomId);
          setLinkedNotebookTitle(parsed.lockedName);
          setRoomAccess('collab');
          setMode('ink');
          window.localStorage.removeItem(PENDING_LINKED_PAPER_KEY);
        }
      }
    } catch {
      // ignore
    }
    const onOpenWhiteboard = (evt: Event) => {
      const detail = (evt as CustomEvent<{ roomId?: string; permission?: WhiteboardSharePermission }>).detail;
      if (!detail?.roomId) return;
      setActiveRoomId(detail.roomId);
      setLinkedNotebookTitle(null);
      setRoomAccess(detail.permission === 'view' ? 'view' : 'collab');
      setMode('ink');
    };
    const onOpenLinkedLab = (evt: Event) => {
      const detail = (evt as CustomEvent<{ roomId?: string; lockedName?: string }>).detail;
      if (!detail?.roomId || !detail?.lockedName) return;
      setActiveRoomId(detail.roomId);
      setLinkedNotebookTitle(detail.lockedName);
      setRoomAccess('collab');
      setMode('ink');
    };
    window.addEventListener('asan-open-whiteboard', onOpenWhiteboard);
    window.addEventListener('asan:open-linked-lab-notebook', onOpenLinkedLab);
    return () => {
      window.removeEventListener('asan-open-whiteboard', onOpenWhiteboard);
      window.removeEventListener('asan:open-linked-lab-notebook', onOpenLinkedLab);
    };
  }, []);

  return (
    <div className="h-[calc(100vh-5.5rem)] min-h-[620px] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F1F4F8] dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden select-none">
      {/* Top Bar for Home / Docs switcher */}
      {wbSection === 'home' || wbSection === 'docs' ? (
        <header className="h-13 px-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('home')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                wbSection === 'home'
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Home className="w-3.5 h-3.5" /> Home Hub
            </button>
            <button
              type="button"
              onClick={() => setMode('docs')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                wbSection === 'docs'
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" /> Documentation
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('ink')}
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              Open Studio Canvas
            </button>
            <WorkspaceUtilityBar tools={utilityTools} compact />
          </div>
        </header>
      ) : null}

      {/* Home Hub View */}
      {wbSection === 'home' && (
        <div className="flex-1 overflow-y-auto p-6 select-text">
          <div className="max-w-5xl mx-auto space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-cyan-400">
                ASAN Paper · Scientific Whiteboards Studio
              </span>
              <h1 className="text-2xl font-bold font-display text-slate-900 dark:text-white">
                Interactive A4 Scientific Notebooks &amp; Real-Time Collaboration
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Create multi-page A4 notebooks, use 5 pen styles &amp; laser pointer, draw exact geometry with the Virtual Geometry Box and Locked Tool Ink Barrier, or collaborate live.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveRoomId(`notebook-${Date.now().toString(36)}`);
                  setRoomAccess('collab');
                  setMode('ink');
                }}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> New Notebook
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Join or Open Room ID:
            </span>
            <input
              type="text"
              value={joinRoomInput}
              onChange={(e) => setJoinRoomInput(e.target.value)}
              placeholder="Enter room code (e.g. physics-batch-a)"
              className="flex-1 min-w-[220px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!joinRoomInput.trim()) return;
                setActiveRoomId(joinRoomInput.trim());
                setRoomAccess('collab');
                setMode('ink');
                setJoinRoomInput('');
              }}
              className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
            >
              Open Room Canvas
            </button>
          </div>
          </div>
        </div>
      )}

      {/* Docs View */}
      {wbSection === 'docs' && (
        <div className="flex-1 overflow-y-auto p-6 select-text">
          <div className="max-w-5xl mx-auto">
          <InlineAppDocsPanel
            appId="whiteboards"
            onBackToHome={() => setMode('home')}
            onOpenEditor={() => setMode('ink')}
            editorButtonLabel="Open Studio Canvas"
          />
          </div>
        </div>
      )}

      {/* Studio View */}
      {wbSection !== 'home' && wbSection !== 'docs' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <AsanPaperSubsection
            defaultRoomId={activeRoomId}
            initialTitle={linkedNotebookTitle || 'ASAN Paper Notebook'}
            readOnly={roomAccess === 'view'}
            initialActiveTab={wbSection}
            onActiveTabChange={(tab) => setMode(tab)}
            onClose={() => setMode('home')}
            onSavePdfToDrive={async (blob, name) => {
              if (!isSignedIn) {
                throw new Error('Sign in to save PDFs to your Master Drive folder.');
              }
              const f = new File([blob], name, { type: 'application/pdf' });
              await uploadWorkspaceVaultFile(f, 'drive_file');
            }}
            userProfile={{ name: propDisplayName || 'Student', color: '#1D4ED8' }}
          />
        </div>
      )}

      <WorkspaceUtilityPopups tools={utilityTools} scopeLabel="Whiteboard" />
    </div>
  );
};
