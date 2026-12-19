import React, { useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUpDown,
  Blocks,
  Box,
  Camera,
  Cast,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Compass,
  Download,
  Flag,
  FolderOpen,
  GitFork,
  Layers,
  Orbit,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Scissors,
  Sigma,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { PWAInstallButton } from '../../../components/studio/PWAInstallButton';
import {
  CameraPreset,
  CameraProjection,
  CoordDisplayMode,
  RightTab,
  ShapeKind,
} from '../types/studio';

type RibbonTabId = 'home' | 'insert' | 'motion' | 'slice' | 'plots' | 'view';

interface StudioRibbonProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  onRestartSim?: () => void;
  timeSpeed: number;
  onSetSpeed: (s: number) => void;
  showMotionCurves: boolean;
  onToggleCurves: () => void;
  executionStarted: boolean;
  onStartExecution: () => void;
  onQuickAddShape: (kind: ShapeKind) => void;
  onQuickApplyMotion: (presetId: string) => void;
  onOpenTab: (tab: RightTab) => void;
  onCameraPreset: (preset: CameraPreset) => void;
  cameraProjection: CameraProjection;
  onToggleProjection: () => void;
  zoomScale: number;
  onZoomChange: (z: number) => void;
  coordMode: CoordDisplayMode;
  onCoordModeChange: (m: CoordDisplayMode) => void;
  sliceVisible: boolean;
  sliceClip: boolean;
  onToggleSliceVisible: () => void;
  onToggleSliceClip: () => void;
  onSnapSliceToSelected: () => void;
  onResetSlicePlane: () => void;
  editingObjectId: string | null;
  onToggleEditObject: () => void;
  onImprintDefault: () => void;
  pathEditMode: boolean;
  onTogglePathEdit: () => void;
  onDownloadXML: () => void;
  onTriggerImportXML: () => void;
  onSaveToCloud?: () => void;
  cloudSaving?: boolean;
  onClearScreen: () => void;
  onResetAll: () => void;
  isHostingProjection: boolean;
  projectionViewerCount: number;
  onOpenProjectionModal: () => void;
  rightPaneOpen: boolean;
  onToggleRightPane: () => void;
}

const RIBBON_TABS: { id: RibbonTabId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'insert', label: 'Insert' },
  { id: 'motion', label: 'Motion' },
  { id: 'slice', label: '2D Slice' },
  { id: 'plots', label: 'Plot Engine' },
  { id: 'view', label: 'View & Cast' },
];

const ShapeThumbSvg: React.FC<{ kind: ShapeKind }> = ({ kind }) => {
  const s = 'currentColor';
  return (
    <svg viewBox="0 0 28 22" className="w-7 h-[22px] shrink-0">
      {kind === 'cube' && (
        <g fill="none" stroke="#38bdf8" strokeWidth="1.4" strokeLinejoin="round">
          <polygon points="14,2 23,6.5 23,15.5 14,20 5,15.5 5,6.5" fill="rgba(56,189,248,0.14)" />
          <path d="M5,6.5 L14,11 L23,6.5 M14,11 L14,20" />
        </g>
      )}
      {kind === 'cuboid' && (
        <g fill="none" stroke="#22d3ee" strokeWidth="1.4" strokeLinejoin="round">
          <polygon points="14,4 25,8 25,15 14,19 3,15 3,8" fill="rgba(34,211,238,0.14)" />
          <path d="M3,8 L14,12 L25,8 M14,12 L14,19" />
        </g>
      )}
      {kind === 'sphere' && (
        <g fill="none" stroke="#60a5fa" strokeWidth="1.4">
          <circle cx="14" cy="11" r="8" fill="rgba(96,165,250,0.16)" />
          <ellipse cx="14" cy="11" rx="8" ry="2.8" strokeDasharray="2 1.5" />
        </g>
      )}
      {kind === 'hollow_sphere' && (
        <g fill="none" stroke="#fbbf24" strokeWidth="1.4">
          <circle cx="14" cy="11" r="8" fill="rgba(251,191,36,0.12)" />
          <circle cx="14" cy="11" r="4" strokeDasharray="2 1.5" />
        </g>
      )}
      {kind === 'cylinder' && (
        <g fill="none" stroke="#34d399" strokeWidth="1.4">
          <path d="M7,6 V16 A7,2.6 0 0 0 21,16 V6" fill="rgba(52,211,153,0.14)" />
          <ellipse cx="14" cy="6" rx="7" ry="2.6" fill="rgba(52,211,153,0.22)" />
        </g>
      )}
      {kind === 'hollow_cylinder' && (
        <g fill="none" stroke="#2dd4bf" strokeWidth="1.3">
          <path d="M6.5,6 V16 A7.5,2.7 0 0 0 21.5,16 V6" fill="rgba(45,212,191,0.12)" />
          <ellipse cx="14" cy="6" rx="7.5" ry="2.7" />
          <ellipse cx="14" cy="6" rx="3.8" ry="1.4" />
        </g>
      )}
      {kind === 'cone' && (
        <g fill="none" stroke="#f472b6" strokeWidth="1.4" strokeLinejoin="round">
          <path d="M14,2.5 L21.5,16.5 A7.5,2.5 0 0 1 6.5,16.5 Z" fill="rgba(244,114,182,0.15)" />
        </g>
      )}
      {kind === 'torus' && (
        <g fill="none" stroke="#c084fc" strokeWidth="1.4">
          <ellipse cx="14" cy="11" rx="9" ry="5" fill="rgba(192,132,252,0.14)" />
          <ellipse cx="14" cy="11" rx="3.8" ry="1.8" />
        </g>
      )}
      {kind === 'pyramid' && (
        <g fill="none" stroke="#fb923c" strokeWidth="1.4" strokeLinejoin="round">
          <polygon points="14,2.5 23,16 14,19 5,15" fill="rgba(251,146,60,0.15)" />
          <line x1="14" y1="2.5" x2="14" y2="19" />
        </g>
      )}
      {kind === 'prism' && (
        <g fill="none" stroke="#a78bfa" strokeWidth="1.4" strokeLinejoin="round">
          <polygon points="11,3.5 21,6 24,16 14,18.5 5,16 8,6" fill="rgba(167,139,250,0.15)" />
          <path d="M11,3.5 L14,18.5 M8,6 L21,6" strokeWidth="1" opacity="0.7" />
        </g>
      )}
      {kind === 'circular_lamina' && (
        <ellipse cx="14" cy="11" rx="8.5" ry="5.5" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" strokeWidth="1.4" />
      )}
      {kind === 'ring' && (
        <g fill="none" stroke="#34d399" strokeWidth="1.5">
          <circle cx="14" cy="11" r="7.5" />
          <circle cx="14" cy="11" r="3.5" />
        </g>
      )}
      {kind === 'disc' && (
        <g fill="rgba(59,130,246,0.26)" stroke="#60a5fa" strokeWidth="1.4">
          <ellipse cx="14" cy="11" rx="8.5" ry="5" />
          <circle cx="14" cy="11" r="1.5" fill="#60a5fa" />
        </g>
      )}
      {kind === 'rect_lamina' && (
        <polygon points="6,7 22,5 22,15 6,17" fill="rgba(34,211,238,0.22)" stroke="#22d3ee" strokeWidth="1.4" strokeLinejoin="round" />
      )}
      {kind === 'triangle_lamina' && (
        <polygon points="14,3.5 23,17.5 5,17.5" fill="rgba(251,191,36,0.22)" stroke="#fbbf24" strokeWidth="1.4" strokeLinejoin="round" />
      )}
      {kind === 'polygon_lamina' && (
        <polygon points="14,3 22,8.5 19,17.5 9,17.5 6,8.5" fill="rgba(167,139,250,0.22)" stroke="#a78bfa" strokeWidth="1.4" strokeLinejoin="round" />
      )}
      {kind === 'equation_shape' && (
        <g fill="none" stroke="#c084fc" strokeWidth="1.5" strokeLinecap="round">
          <path d="M4,15 Q9,3 14,11 T24,7" />
          <line x1="3" y1="18" x2="25" y2="18" stroke={s} strokeWidth="0.9" opacity="0.4" />
        </g>
      )}
    </svg>
  );
};

const MotionThumbSvg: React.FC<{ preset: string }> = ({ preset }) => (
  <svg viewBox="0 0 28 22" className="w-7 h-[22px] shrink-0">
    {preset === 'float' && (
      <g fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeLinecap="round">
        <path d="M14,4 V18 M11,7 L14,4 L17,7 M11,15 L14,18 L17,15" />
        <circle cx="14" cy="11" r="2.2" fill="#38bdf8" />
      </g>
    )}
    {preset === 'spin' && (
      <g fill="none" stroke="#34d399" strokeWidth="1.5" strokeLinecap="round">
        <path d="M20,9 A7,7 0 1 0 19,16" />
        <polyline points="17,6 20.5,9 17,11" />
      </g>
    )}
    {preset === 'orbit' && (
      <g fill="none" stroke="#fbbf24" strokeWidth="1.3">
        <ellipse cx="14" cy="11" rx="9.5" ry="4.5" transform="rotate(-18 14 11)" />
        <circle cx="14" cy="11" r="2.4" fill="#fbbf24" />
        <circle cx="22" cy="8.5" r="1.8" fill="#38bdf8" stroke="none" />
      </g>
    )}
    {preset === 'breathe' && (
      <g fill="none" stroke="#c084fc" strokeWidth="1.3">
        <circle cx="14" cy="11" r="4" fill="rgba(192,132,252,0.22)" />
        <circle cx="14" cy="11" r="8" strokeDasharray="2 2" />
      </g>
    )}
    {preset === 'bounce' && (
      <g fill="none" stroke="#22d3ee" strokeWidth="1.4" strokeLinecap="round">
        <path d="M4,17 Q9,5 14,17 Q19,8 24,17" />
        <line x1="3" y1="18.5" x2="25" y2="18.5" stroke="#64748b" strokeWidth="1" />
      </g>
    )}
    {preset === 'sway' && (
      <g fill="none" stroke="#60a5fa" strokeWidth="1.4" strokeLinecap="round">
        <line x1="14" y1="3" x2="20" y2="14" />
        <circle cx="20" cy="14" r="2.4" fill="#60a5fa" />
        <path d="M8,16 A8,8 0 0 0 20,16" strokeDasharray="2 1.5" />
      </g>
    )}
    {preset === 'fall' && (
      <g fill="none" stroke="#fb7185" strokeWidth="1.5" strokeLinecap="round">
        <line x1="14" y1="3" x2="14" y2="17" />
        <polyline points="10.5,13.5 14,17.5 17.5,13.5" />
        <line x1="6" y1="19" x2="22" y2="19" stroke="#64748b" strokeWidth="1.2" />
      </g>
    )}
    {preset === 'pivot_rotate' && (
      <g fill="none" stroke="#fb923c" strokeWidth="1.4" strokeLinecap="round">
        <line x1="7" y1="17" x2="19" y2="6" />
        <circle cx="7" cy="17" r="2" fill="#fb923c" />
        <path d="M13,5 A8,8 0 0 1 22,12" strokeDasharray="2 1.5" />
      </g>
    )}
    {preset === 'stop' && (
      <g fill="none" stroke="#f43f5e" strokeWidth="1.5">
        <rect x="8.5" y="5.5" width="11" height="11" rx="2" fill="rgba(244,63,94,0.22)" />
      </g>
    )}
  </svg>
);

const CameraThumbSvg: React.FC<{ preset: CameraPreset }> = ({ preset }) => (
  <svg viewBox="0 0 28 22" className="w-7 h-[22px] shrink-0">
    {preset === 'iso' && (
      <g fill="none" stroke="#38bdf8" strokeWidth="1.3" strokeLinejoin="round">
        <polygon points="14,3 22,7 22,15 14,19 6,15 6,7" fill="rgba(56,189,248,0.16)" />
        <path d="M6,7 L14,11 L22,7 M14,11 L14,19" />
      </g>
    )}
    {preset === 'front' && (
      <g fill="none" stroke="#34d399" strokeWidth="1.4">
        <rect x="7" y="5" width="14" height="12" rx="1.5" fill="rgba(52,211,153,0.18)" />
        <circle cx="14" cy="11" r="2" fill="#34d399" stroke="none" />
      </g>
    )}
    {preset === 'top' && (
      <g fill="none" stroke="#fbbf24" strokeWidth="1.3">
        <rect x="7" y="5" width="14" height="12" rx="1.5" fill="rgba(251,191,36,0.16)" />
        <line x1="7" y1="11" x2="21" y2="11" strokeDasharray="2 1.5" />
        <line x1="14" y1="5" x2="14" y2="17" strokeDasharray="2 1.5" />
      </g>
    )}
    {preset === 'side' && (
      <g fill="none" stroke="#c084fc" strokeWidth="1.4" strokeLinejoin="round">
        <polygon points="9,6 20,4 20,16 9,18" fill="rgba(192,132,252,0.18)" />
        <line x1="14.5" y1="5" x2="14.5" y2="17" strokeDasharray="2 1.5" />
      </g>
    )}
    {preset === 'slice' && (
      <g fill="none" stroke="#22d3ee" strokeWidth="1.3">
        <polygon points="6,15 11,6 22,6 17,15" fill="rgba(34,211,238,0.22)" />
        <circle cx="14" cy="10.5" r="2.2" stroke="#fbbf24" />
      </g>
    )}
    {preset === 'focus' && (
      <g fill="none" stroke="#60a5fa" strokeWidth="1.4" strokeLinecap="round">
        <path d="M6,8 V5 H9 M19,5 H22 V8 M6,14 V17 H9 M19,17 H22 V14" />
        <circle cx="14" cy="11" r="2.4" fill="#60a5fa" stroke="none" />
      </g>
    )}
  </svg>
);

export const StudioRibbon: React.FC<StudioRibbonProps> = ({
  isPlaying,
  onTogglePlay,
  onRestartSim,
  timeSpeed,
  onSetSpeed,
  showMotionCurves,
  onToggleCurves,
  executionStarted,
  onStartExecution,
  onQuickAddShape,
  onQuickApplyMotion,
  onOpenTab,
  onCameraPreset,
  cameraProjection,
  onToggleProjection,
  zoomScale,
  onZoomChange,
  coordMode,
  onCoordModeChange,
  sliceVisible,
  sliceClip,
  onToggleSliceVisible,
  onToggleSliceClip,
  onSnapSliceToSelected,
  onResetSlicePlane,
  editingObjectId,
  onToggleEditObject,
  onImprintDefault,
  pathEditMode,
  onTogglePathEdit,
  onDownloadXML,
  onTriggerImportXML,
  onSaveToCloud,
  cloudSaving,
  onClearScreen,
  onResetAll,
  isHostingProjection,
  projectionViewerCount,
  onOpenProjectionModal,
  rightPaneOpen,
  onToggleRightPane,
}) => {
  const [activeTab, setActiveTab] = useState<RibbonTabId>('home');
  const [collapsed, setCollapsed] = useState(false);

  const tallBtnCls =
    'px-2 py-1 rounded-lg hover:bg-sky-500/15 border border-transparent hover:border-sky-400/35 text-[10.5px] font-medium text-slate-200 transition whitespace-nowrap flex flex-col items-center justify-center gap-1 min-w-[50px] shrink-0';

  const tallActiveCls =
    'px-2 py-1 rounded-lg bg-sky-500/20 border border-sky-400/45 text-[10.5px] font-semibold text-sky-200 transition whitespace-nowrap flex flex-col items-center justify-center gap-1 min-w-[50px] shrink-0';

  return (
    <div className="rounded-xl bg-[#071122] border border-sky-400/25 shrink-0">
      {/* Tier 1: Tab Bar & Quick Access Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-sky-400/15 bg-[#050b17] rounded-t-xl">
        <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex items-center gap-1.5 pr-2 border-r border-sky-400/20">
            <div className="w-6 h-6 rounded-md bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
              <Box className="w-3.5 h-3.5" />
            </div>
            <span className="font-bold text-xs tracking-wide text-slate-100">
              FormaBlock
            </span>
          </div>
          {RIBBON_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setCollapsed(false);
                if (t.id === 'plots') onOpenTab('plot-studio');
              }}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition whitespace-nowrap ${
                activeTab === t.id && !collapsed
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/45'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/5 border border-transparent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onStartExecution}
            className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 border ${
              executionStarted
                ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-300'
                : 'bg-white/5 border-white/15 text-slate-300'
            }`}
          >
            <Play className="w-3 h-3" />
            {executionStarted ? 'Running' : 'Start'}
          </button>

          <button
            type="button"
            onClick={onOpenProjectionModal}
            className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 border ${
              isHostingProjection
                ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                : 'bg-sky-500/15 border-sky-400/35 text-sky-200 hover:bg-sky-500/25'
            }`}
          >
            <Cast className="w-3 h-3" />
            {isHostingProjection ? `Live (${projectionViewerCount})` : 'Project 3D'}
          </button>

          {onSaveToCloud && (
            <button
              type="button"
              disabled={cloudSaving}
              onClick={onSaveToCloud}
              className="px-2 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-[11px] font-semibold text-sky-200 flex items-center gap-1 disabled:opacity-50"
            >
              <Save className="w-3 h-3" />
              {cloudSaving ? 'Saving...' : 'Save Cloud'}
            </button>
          )}

          <button
            type="button"
            onClick={onDownloadXML}
            className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/45 text-[11px] font-semibold text-amber-200 flex items-center gap-1"
          >
            <Download className="w-3 h-3" />
            Save XML
          </button>
          <button
            type="button"
            onClick={onTriggerImportXML}
            title="Import XML project"
            className="p-1.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200"
          >
            <Upload className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onClearScreen}
            className="px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-[11px] font-semibold text-rose-200 flex items-center gap-1"
          >
            <Trash2 className="w-3 h-3" />
            Clear
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={onToggleRightPane}
            className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 border border-white/15 text-[11px] text-slate-300"
          >
            {rightPaneOpen ? 'Thumbnails' : 'Expand Panel'}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1 rounded bg-white/5 hover:bg-white/10 text-slate-300"
            title={collapsed ? 'Expand Ribbon' : 'Collapse Ribbon'}
          >
            {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Tier 2: Thumbnail-Powered Command Band */}
      {!collapsed && (
        <div className="min-h-[76px] px-3 py-1.5 flex items-stretch gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {activeTab === 'home' && (
            <>
              {/* Simulation Controls Group */}
              <div className="flex items-center gap-1.5 pr-3 border-r border-sky-400/15 shrink-0">
                <button
                  type="button"
                  onClick={() => (onRestartSim ? onRestartSim() : onResetAll())}
                  title="Restart simulation from t = 0.00s"
                  className="h-[58px] px-3 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-400/45 text-emerald-300 flex flex-col items-center justify-center gap-1 transition whitespace-nowrap"
                >
                  <Flag className="w-4 h-4 text-emerald-400" />
                  <span className="text-[11px] font-semibold">Restart</span>
                </button>

                <button
                  type="button"
                  onClick={onTogglePlay}
                  title={isPlaying ? 'Pause simulation' : 'Play simulation'}
                  className="h-[58px] px-3.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/50 text-sky-200 flex flex-col items-center justify-center gap-1 transition whitespace-nowrap"
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4 text-slate-100" />
                  ) : (
                    <Play className="w-4 h-4 text-emerald-300" />
                  )}
                  <span className="text-[11px] font-semibold">{isPlaying ? 'Pause' : 'Play'}</span>
                </button>

                <div className="flex flex-col justify-between h-[58px] gap-1">
                  <div className="inline-flex items-center rounded-md bg-[#040914] border border-white/10 p-0.5">
                    {[0.5, 1, 2].map((sp) => {
                      const active = Math.abs(timeSpeed - sp) < 0.05;
                      return (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => onSetSpeed(sp)}
                          className={`px-2 py-0.5 rounded text-[11px] font-mono-tabular font-semibold transition ${
                            active
                              ? 'bg-sky-500 text-slate-950 shadow-xs'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {sp}x
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={onToggleCurves}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-medium flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                      showMotionCurves
                        ? 'bg-sky-500/15 border-sky-400/45 text-slate-100'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5 text-amber-400" />
                    {showMotionCurves ? 'Paths On' : 'Paths Off'}
                  </button>
                </div>
              </div>

              {/* Quick Add Group */}
              <div className="flex flex-col justify-between pr-3 border-r border-sky-400/15 shrink-0">
                <div className="flex items-center gap-0.5">
                  <button type="button" onClick={() => onQuickAddShape('cube')} className={tallBtnCls}>
                    <ShapeThumbSvg kind="cube" />
                    <span>Cube</span>
                  </button>
                  <button type="button" onClick={() => onQuickAddShape('sphere')} className={tallBtnCls}>
                    <ShapeThumbSvg kind="sphere" />
                    <span>Sphere</span>
                  </button>
                  <button type="button" onClick={() => onQuickAddShape('hollow_sphere')} className={tallBtnCls}>
                    <ShapeThumbSvg kind="hollow_sphere" />
                    <span>Hollow</span>
                  </button>
                  <button type="button" onClick={() => onQuickAddShape('ring')} className={tallBtnCls}>
                    <ShapeThumbSvg kind="ring" />
                    <span>Ring</span>
                  </button>
                  <button type="button" onClick={() => onQuickAddShape('equation_shape')} className={tallBtnCls}>
                    <ShapeThumbSvg kind="equation_shape" />
                    <span>Equation</span>
                  </button>
                </div>
                <span className="text-[10px] text-center text-slate-400 leading-none pb-0.5">Quick Add</span>
              </div>

              {/* Easy Motion Group */}
              <div className="flex flex-col justify-between pr-3 border-r border-sky-400/15 shrink-0">
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => onOpenTab('motion')} className={tallBtnCls}>
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>Animate</span>
                  </button>
                  <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
                    <button
                      type="button"
                      onClick={() => onQuickApplyMotion('float')}
                      className="px-1.5 py-0.5 rounded hover:bg-sky-500/15 text-[11px] font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <ArrowUpDown className="w-3.5 h-3.5 text-sky-400" />
                      Float
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickApplyMotion('orbit')}
                      className="px-1.5 py-0.5 rounded hover:bg-sky-500/15 text-[11px] font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Orbit className="w-3.5 h-3.5 text-amber-400" />
                      Orbit
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickApplyMotion('spin')}
                      className="px-1.5 py-0.5 rounded hover:bg-sky-500/15 text-[11px] font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
                      Spin
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickApplyMotion('fall')}
                      className="px-1.5 py-0.5 rounded hover:bg-sky-500/15 text-[11px] font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <ArrowDown className="w-3.5 h-3.5 text-rose-400" />
                      Fall
                    </button>
                  </div>
                </div>
                <span className="text-[10px] text-center text-slate-400 leading-none pb-0.5">Easy Motion</span>
              </div>

              {/* Context & Frames Group */}
              <div className="flex flex-col justify-between pr-3 border-r border-sky-400/15 shrink-0">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => onOpenTab('interpret')} className={tallBtnCls}>
                    <Sparkles className="w-4 h-4 text-violet-400" />
                    <span>Interpret</span>
                  </button>
                  <button type="button" onClick={() => onOpenTab('frames')} className={tallBtnCls}>
                    <Camera className="w-4 h-4 text-emerald-400" />
                    <span>Ref Frames</span>
                  </button>
                  <div className="flex flex-col gap-1 ml-0.5">
                    <button
                      type="button"
                      onClick={() => onOpenTab('blocks')}
                      className="px-2.5 py-1 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-[11px] font-semibold text-sky-200 flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Blocks className="w-3.5 h-3.5 text-cyan-300" />
                      OO Blocks
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenTab('nodes')}
                      className="px-2.5 py-0.5 rounded-md hover:bg-white/10 text-[11px] font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <GitFork className="w-3.5 h-3.5 text-amber-400" />
                      Nodes
                    </button>
                  </div>
                </div>
                <span className="text-[10px] text-center text-slate-400 leading-none pb-0.5">Context &amp; Frames</span>
              </div>

              {/* Gallery, Plots & Reset Group */}
              <div className="flex flex-col justify-between shrink-0">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => onOpenTab('home')} className={tallBtnCls}>
                    <FolderOpen className="w-4 h-4 text-sky-300" />
                    <span>Gallery</span>
                  </button>
                  <button type="button" onClick={() => onOpenTab('plot-studio')} className={tallBtnCls}>
                    <Compass className="w-4 h-4 text-cyan-300" />
                    <span>Plots</span>
                  </button>
                  <button type="button" onClick={onResetAll} className={tallBtnCls}>
                    <RotateCcw className="w-4 h-4 text-slate-300" />
                    <span>Reset</span>
                  </button>
                </div>
                <span className="text-[10px] text-center text-slate-400 leading-none pb-0.5">Project</span>
              </div>
            </>
          )}

          {activeTab === 'insert' && (
            <>
              <div className="flex flex-col justify-between pr-3 border-r border-sky-400/15 shrink-0">
                <div className="flex items-center gap-0.5">
                  {(
                    [
                      { k: 'cube', l: 'Cube' },
                      { k: 'cuboid', l: 'Cuboid' },
                      { k: 'sphere', l: 'Sphere' },
                      { k: 'hollow_sphere', l: 'Hollow' },
                      { k: 'cylinder', l: 'Cylinder' },
                      { k: 'hollow_cylinder', l: 'Tube' },
                      { k: 'cone', l: 'Cone' },
                      { k: 'torus', l: 'Torus' },
                      { k: 'pyramid', l: 'Pyramid' },
                      { k: 'prism', l: 'Prism' },
                    ] as { k: ShapeKind; l: string }[]
                  ).map((item) => (
                    <button key={item.k} type="button" onClick={() => onQuickAddShape(item.k)} className={tallBtnCls}>
                      <ShapeThumbSvg kind={item.k} />
                      <span>{item.l}</span>
                    </button>
                  ))}
                </div>
                <span className="text-[10px] text-center text-slate-400 leading-none pb-0.5">Regular 3D Solids</span>
              </div>

              <div className="flex flex-col justify-between pr-3 border-r border-sky-400/15 shrink-0">
                <div className="flex items-center gap-0.5">
                  {(
                    [
                      { k: 'circular_lamina', l: 'Circular' },
                      { k: 'ring', l: 'Ring' },
                      { k: 'disc', l: 'Disc' },
                      { k: 'rect_lamina', l: 'Rect' },
                      { k: 'triangle_lamina', l: 'Triangle' },
                      { k: 'polygon_lamina', l: 'Polygon' },
                    ] as { k: ShapeKind; l: string }[]
                  ).map((item) => (
                    <button key={item.k} type="button" onClick={() => onQuickAddShape(item.k)} className={tallBtnCls}>
                      <ShapeThumbSvg kind={item.k} />
                      <span>{item.l}</span>
                    </button>
                  ))}
                </div>
                <span className="text-[10px] text-center text-slate-400 leading-none pb-0.5">2D Laminas &amp; Rings</span>
              </div>

              <div className="flex flex-col justify-between shrink-0">
                <div className="flex items-center gap-0.5">
                  <button type="button" onClick={() => onQuickAddShape('equation_shape')} className={tallBtnCls}>
                    <ShapeThumbSvg kind="equation_shape" />
                    <span>Eq Curve</span>
                  </button>
                  <button type="button" onClick={onImprintDefault} className={tallBtnCls}>
                    <Layers className="w-4 h-4 text-cyan-300" />
                    <span>Imprint 2D</span>
                  </button>
                </div>
                <span className="text-[10px] text-center text-slate-400 leading-none pb-0.5">Equations &amp; Slice</span>
              </div>
            </>
          )}

          {activeTab === 'motion' && (
            <>
              <div className="flex flex-col justify-between pr-3 border-r border-sky-400/15 shrink-0">
                <div className="flex items-center gap-0.5">
                  {(
                    [
                      { id: 'float', label: 'Float' },
                      { id: 'spin', label: 'Spin' },
                      { id: 'orbit', label: 'Orbit' },
                      { id: 'breathe', label: 'Breathe' },
                      { id: 'bounce', label: 'Bounce' },
                      { id: 'sway', label: 'Sway' },
                      { id: 'fall', label: 'Fall' },
                      { id: 'pivot_rotate', label: 'Pivot Axis' },
                      { id: 'stop', label: 'Stop All' },
                    ]
                  ).map((m) => (
                    <button key={m.id} type="button" onClick={() => onQuickApplyMotion(m.id)} className={tallBtnCls}>
                      <MotionThumbSvg preset={m.id} />
                      <span>{m.label}</span>
                    </button>
                  ))}
                </div>
                <span className="text-[10px] text-center text-slate-400 leading-none pb-0.5">1-Click Animations</span>
              </div>

              <div className="flex flex-col justify-between shrink-0">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => onOpenTab('motion')} className={tallBtnCls}>
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>Motion Studio</span>
                  </button>
                  <button type="button" onClick={onTogglePathEdit} className={pathEditMode ? tallActiveCls : tallBtnCls}>
                    <Pencil className="w-4 h-4 text-emerald-300" />
                    <span>{pathEditMode ? 'Editing Path' : 'Edit Path'}</span>
                  </button>
                  <button type="button" onClick={onToggleCurves} className={showMotionCurves ? tallActiveCls : tallBtnCls}>
                    <Activity className="w-4 h-4 text-sky-300" />
                    <span>{showMotionCurves ? 'Paths On' : 'Paths Off'}</span>
                  </button>
                </div>
                <span className="text-[10px] text-center text-slate-400 leading-none pb-0.5">Path &amp; Trajectory</span>
              </div>
            </>
          )}

          {activeTab === 'slice' && (
            <>
              <div className="flex flex-col justify-between pr-3 border-r border-sky-400/15 shrink-0">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={onToggleSliceVisible} className={sliceVisible ? tallActiveCls : tallBtnCls}>
                    <svg viewBox="0 0 28 22" className="w-7 h-[22px]">
                      <polygon points="4,15 10,6 24,6 18,15" fill={sliceVisible ? 'rgba(56,189,248,0.28)' : 'rgba(148,163,184,0.12)'} stroke={sliceVisible ? '#38bdf8' : '#94a3b8'} strokeWidth="1.4" />
                    </svg>
                    <span>{sliceVisible ? 'Plane On' : 'Plane Off'}</span>
                  </button>
                  <button type="button" onClick={onToggleSliceClip} className={sliceClip ? tallActiveCls : tallBtnCls}>
                    <Scissors className="w-4 h-4 text-amber-300" />
                    <span>{sliceClip ? 'Cut Active' : 'Cut Off'}</span>
                  </button>
                  <button type="button" onClick={onSnapSliceToSelected} className={tallBtnCls}>
                    <CircleDot className="w-4 h-4 text-emerald-300" />
                    <span>Snap Body</span>
                  </button>
                  <button type="button" onClick={onResetSlicePlane} className={tallBtnCls}>
                    <RotateCcw className="w-4 h-4 text-slate-300" />
                    <span>Reset Plane</span>
                  </button>
                </div>
                <span className="text-[10px] text-center text-slate-400 leading-none pb-0.5">Cross-Section Plane</span>
              </div>

              <div className="flex flex-col justify-between shrink-0">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={onToggleEditObject} className={editingObjectId ? tallActiveCls : tallBtnCls}>
                    <Box className="w-4 h-4 text-violet-300" />
                    <span>{editingObjectId ? 'Done 3D Edit' : 'Edit in 3D'}</span>
                  </button>
                  <button type="button" onClick={onImprintDefault} className={tallBtnCls}>
                    <Layers className="w-4 h-4 text-cyan-300" />
                    <span>Imprint 3D</span>
                  </button>
                  <button type="button" onClick={() => onOpenTab('slice2d')} className={tallBtnCls}>
                    <Compass className="w-4 h-4 text-sky-300" />
                    <span>2D Canvas</span>
                  </button>
                  <button type="button" onClick={() => onOpenTab('slice_ctrl')} className={tallBtnCls}>
                    <Sigma className="w-4 h-4 text-amber-300" />
                    <span>Plane Math</span>
                  </button>
                </div>
                <span className="text-[10px] text-center text-slate-400 leading-none pb-0.5">Isolated 3D Edit &amp; Slice Lab</span>
              </div>
            </>
          )}

          {activeTab === 'plots' && (
            <>
              <div className="flex flex-col justify-between pr-3 border-r border-sky-400/15 shrink-0">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => onOpenTab('plot-studio')} className={tallActiveCls}>
                    <svg viewBox="0 0 28 22" className="w-7 h-[22px]">
                      <path d="M3,14 Q9,6 15,12 T25,7" fill="none" stroke="#38bdf8" strokeWidth="1.4" />
                      <path d="M3,18 Q10,10 16,15 T25,11" fill="none" stroke="#34d399" strokeWidth="1.2" />
                    </svg>
                    <span>3D Surface</span>
                  </button>
                  <button type="button" onClick={() => onOpenTab('plot-studio')} className={tallBtnCls}>
                    <svg viewBox="0 0 28 22" className="w-7 h-[22px]">
                      <path d="M6,16 C6,4 16,4 14,11 C12,18 22,18 22,6" fill="none" stroke="#c084fc" strokeWidth="1.5" />
                    </svg>
                    <span>Parametric</span>
                  </button>
                  <button type="button" onClick={() => onOpenTab('plot-studio')} className={tallBtnCls}>
                    <svg viewBox="0 0 28 22" className="w-7 h-[22px]">
                      <path d="M5,16 L11,11 M15,16 L21,11 M5,8 L11,4 M15,8 L21,4" stroke="#fbbf24" strokeWidth="1.4" strokeLinecap="round" />
                      <circle cx="11" cy="11" r="1.2" fill="#fbbf24" />
                      <circle cx="21" cy="11" r="1.2" fill="#fbbf24" />
                    </svg>
                    <span>Vector Field</span>
                  </button>
                  <button type="button" onClick={() => onOpenTab('plot-studio')} className={tallBtnCls}>
                    <svg viewBox="0 0 28 22" className="w-7 h-[22px]">
                      <circle cx="14" cy="11" r="7.5" fill="none" stroke="#22d3ee" strokeWidth="1.1" strokeDasharray="2 1.5" />
                      <path d="M14,11 Q21,5 19,14 T14,11" fill="rgba(34,211,238,0.22)" stroke="#22d3ee" strokeWidth="1.3" />
                    </svg>
                    <span>2D Polar</span>
                  </button>
                </div>
                <span className="text-[10px] text-center text-slate-400 leading-none pb-0.5">Plot Modes</span>
              </div>
              <div className="flex flex-col justify-between shrink-0">
                <div className="flex items-center gap-2 h-[54px] px-1">
                  <button
                    type="button"
                    onClick={() => onOpenTab('plot-studio')}
                    className="px-3 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-xs font-semibold text-cyan-200 flex items-center gap-2 whitespace-nowrap"
                  >
                    <Layers className="w-4 h-4 text-cyan-300" />
                    Open Plot Studio Extended
                  </button>
                  <span className="text-[11px] text-slate-400 max-w-xs leading-snug">
                    Interactive rotatable &amp; sliceable 3D surfaces, curves, vector fields &amp; polar charts.
                  </span>
                </div>
                <span className="text-[10px] text-left text-slate-400 leading-none pb-0.5">3D Motion Visualizer Extended</span>
              </div>
            </>
          )}

          {activeTab === 'view' && (
            <>
              <div className="flex flex-col justify-between pr-3 border-r border-sky-400/15 shrink-0">
                <div className="flex items-center gap-0.5">
                  {(['iso', 'front', 'top', 'side', 'slice', 'focus'] as CameraPreset[]).map((p) => (
                    <button key={p} type="button" onClick={() => onCameraPreset(p)} className={`${tallBtnCls} capitalize`}>
                      <CameraThumbSvg preset={p} />
                      <span>{p}</span>
                    </button>
                  ))}
                  <button type="button" onClick={onToggleProjection} className={tallActiveCls}>
                    <Box className="w-4 h-4 text-cyan-300" />
                    <span>{cameraProjection === 'orthographic' ? 'Ortho 3D' : 'Persp 3D'}</span>
                  </button>
                </div>
                <span className="text-[10px] text-center text-slate-400 leading-none pb-0.5">3D Camera Angles</span>
              </div>

              <div className="flex flex-col justify-between pr-3 border-r border-sky-400/15 shrink-0">
                <div className="flex flex-col justify-center gap-1.5 h-[54px] px-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-semibold text-slate-400">Zoom</span>
                    <input
                      type="range"
                      min={0.6}
                      max={2.0}
                      step={0.05}
                      value={zoomScale}
                      onChange={(e) => onZoomChange(Number(e.target.value))}
                      className="cad-slider w-24"
                    />
                    <span className="text-[10px] font-mono-tabular text-sky-300 w-7">{zoomScale.toFixed(1)}x</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {(['cartesian', 'spherical', 'slice_uv'] as CoordDisplayMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onCoordModeChange(m)}
                        className={`px-2 py-0.5 rounded text-[10px] border ${
                          coordMode === m
                            ? 'bg-sky-500/25 border-sky-400/50 text-sky-200 font-semibold'
                            : 'bg-white/5 border-white/10 text-slate-400'
                        }`}
                      >
                        {m === 'cartesian' ? 'XYZ' : m === 'spherical' ? 'Polar' : 'Slice UV'}
                      </button>
                    ))}
                  </div>
                </div>
                <span className="text-[10px] text-center text-slate-400 leading-none pb-0.5">Zoom &amp; Coordinates</span>
              </div>

              <div className="flex flex-col justify-between shrink-0">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={onOpenProjectionModal} className={isHostingProjection ? tallActiveCls : tallBtnCls}>
                    <Cast className="w-4 h-4 text-emerald-300" />
                    <span>{isHostingProjection ? `Live (${projectionViewerCount})` : 'Cast 3D'}</span>
                  </button>
                  <button type="button" onClick={onToggleRightPane} className={tallBtnCls}>
                    <Layers className="w-4 h-4 text-sky-300" />
                    <span>{rightPaneOpen ? 'Hide Panel' : 'Show Panel'}</span>
                  </button>
                </div>
                <span className="text-[10px] text-center text-slate-400 leading-none pb-0.5">Casting &amp; Layout</span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
