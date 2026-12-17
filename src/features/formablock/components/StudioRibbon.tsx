import React, { useState } from 'react';
import {
  Activity,
  Box,
  Cast,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  FolderOpen,
  Layers,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Save,
  Scissors,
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

export const StudioRibbon: React.FC<StudioRibbonProps> = ({
  isPlaying,
  onTogglePlay,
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

  const btnCls =
    'px-2 py-1 rounded bg-white/5 hover:bg-sky-500/20 border border-white/10 hover:border-sky-400/40 text-[11px] font-medium text-slate-200 transition whitespace-nowrap flex items-center gap-1';

  return (
    <div className="rounded-xl bg-[#0a1222] border border-sky-400/25 shrink-0">
      {/* Tier 1: Tab Bar & Quick Access Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-sky-400/15 bg-[#070d1a] rounded-t-xl">
        <div className="flex items-center gap-2 overflow-x-auto studio-scroll-x">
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

      {/* Tier 2: Command Band */}
      {!collapsed && (
        <div className="h-[68px] px-3 py-1.5 flex items-center gap-3 overflow-x-auto studio-scroll-x">
          {activeTab === 'home' && (
            <>
              <div className="flex flex-col justify-between h-full pr-3 border-r border-sky-400/15">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={onTogglePlay} className={btnCls}>
                    {isPlaying ? <Pause className="w-3 h-3 text-sky-300" /> : <Play className="w-3 h-3 text-emerald-300" />}
                    {isPlaying ? 'Pause' : 'Play'}
                  </button>
                  {[0.5, 1, 2].map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => onSetSpeed(sp)}
                      className={`px-1.5 py-1 rounded text-[10px] font-mono-tabular border ${
                        Math.abs(timeSpeed - sp) < 0.05
                          ? 'bg-sky-500/30 border-sky-400/60 text-sky-200'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                  <button type="button" onClick={onToggleCurves} className={btnCls}>
                    {showMotionCurves ? 'Paths On' : 'Paths Off'}
                  </button>
                </div>
                <span className="text-[9.5px] text-center text-slate-400">Events & Playback</span>
              </div>

              <div className="flex flex-col justify-between h-full pr-3 border-r border-sky-400/15">
                <div className="flex items-center gap-1">
                  {(['cube', 'sphere', 'hollow_sphere', 'ring', 'equation_shape'] as ShapeKind[]).map((k) => (
                    <button key={k} type="button" onClick={() => onQuickAddShape(k)} className={btnCls}>
                      {k === 'hollow_sphere' ? 'Hollow' : k === 'equation_shape' ? 'Equation' : k}
                    </button>
                  ))}
                </div>
                <span className="text-[9.5px] text-center text-slate-400">Quick Add</span>
              </div>

              <div className="flex flex-col justify-between h-full pr-3 border-r border-sky-400/15">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => onOpenTab('motion')} className={btnCls}>Animate</button>
                  {['float', 'spin', 'orbit', 'fall'].map((m) => (
                    <button key={m} type="button" onClick={() => onQuickApplyMotion(m)} className={`${btnCls} capitalize`}>
                      {m}
                    </button>
                  ))}
                </div>
                <span className="text-[9.5px] text-center text-slate-400">Easy Motion</span>
              </div>

              <div className="flex flex-col justify-between h-full pr-3 border-r border-sky-400/15">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => onOpenTab('home')} className={btnCls}><FolderOpen className="w-3 h-3 text-sky-300" /> Gallery</button>
                  <button type="button" onClick={() => onOpenTab('interpret')} className={btnCls}><Sparkles className="w-3 h-3 text-violet-300" /> Interpret</button>
                  <button type="button" onClick={() => onOpenTab('frames')} className={btnCls}><Compass className="w-3 h-3 text-amber-300" /> Ref Frames</button>
                  <button type="button" onClick={() => onOpenTab('plot-studio')} className={btnCls}><Activity className="w-3 h-3 text-cyan-300" /> 2D/3D Plots</button>
                  <button type="button" onClick={() => onOpenTab('blocks')} className={btnCls}>Blocks</button>
                  <button type="button" onClick={() => onOpenTab('objects')} className={btnCls}>Objects</button>
                </div>
                <span className="text-[9.5px] text-center text-slate-400">Studios & Frames</span>
              </div>

              <div className="flex flex-col justify-between h-full">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={onResetAll} className={btnCls}>
                    <RotateCcw className="w-3 h-3" /> Reset All
                  </button>
                </div>
                <span className="text-[9.5px] text-center text-slate-400">Project</span>
              </div>
            </>
          )}

          {activeTab === 'insert' && (
            <>
              <div className="flex flex-col justify-between h-full pr-3 border-r border-sky-400/15">
                <div className="flex items-center gap-1">
                  {(['cube', 'cuboid', 'sphere', 'hollow_sphere', 'cylinder', 'hollow_cylinder', 'cone', 'torus', 'pyramid', 'prism'] as ShapeKind[]).map((k) => (
                    <button key={k} type="button" onClick={() => onQuickAddShape(k)} className={`${btnCls} capitalize`}>
                      {k.replace('_', ' ')}
                    </button>
                  ))}
                </div>
                <span className="text-[9.5px] text-center text-slate-400">Regular 3D Solids</span>
              </div>
              <div className="flex flex-col justify-between h-full pr-3 border-r border-sky-400/15">
                <div className="flex items-center gap-1">
                  {(['circular_lamina', 'ring', 'disc', 'rect_lamina', 'triangle_lamina', 'polygon_lamina'] as ShapeKind[]).map((k) => (
                    <button key={k} type="button" onClick={() => onQuickAddShape(k)} className={btnCls}>
                      {k.replace('_lamina', '').replace('_', ' ')}
                    </button>
                  ))}
                </div>
                <span className="text-[9.5px] text-center text-slate-400">2D Laminas</span>
              </div>
              <div className="flex flex-col justify-between h-full">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => onQuickAddShape('equation_shape')} className={btnCls}>Equation Curve</button>
                  <button type="button" onClick={onImprintDefault} className={btnCls}>Imprint 2D</button>
                </div>
                <span className="text-[9.5px] text-center text-slate-400">Equations & Slice</span>
              </div>
            </>
          )}

          {activeTab === 'motion' && (
            <>
              <div className="flex flex-col justify-between h-full pr-3 border-r border-sky-400/15">
                <div className="flex items-center gap-1">
                  {['float', 'spin', 'orbit', 'breathe', 'bounce', 'sway', 'fall', 'pivot_rotate', 'stop'].map((m) => (
                    <button key={m} type="button" onClick={() => onQuickApplyMotion(m)} className={`${btnCls} capitalize`}>
                      {m === 'pivot_rotate' ? 'Pivot Axis' : m === 'stop' ? 'Stop All' : m}
                    </button>
                  ))}
                </div>
                <span className="text-[9.5px] text-center text-slate-400">1-Click Animations</span>
              </div>
              <div className="flex flex-col justify-between h-full">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => onOpenTab('motion')} className={btnCls}>Full Motion Studio</button>
                  <button type="button" onClick={onTogglePathEdit} className={btnCls}>
                    <Pencil className="w-3 h-3 text-emerald-300" /> {pathEditMode ? 'Editing Path' : 'Edit Path'}
                  </button>
                  <button type="button" onClick={onToggleCurves} className={btnCls}>Dotted Paths</button>
                </div>
                <span className="text-[9.5px] text-center text-slate-400">Motion Paths</span>
              </div>
            </>
          )}

          {activeTab === 'slice' && (
            <>
              <div className="flex flex-col justify-between h-full pr-3 border-r border-sky-400/15">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={onToggleSliceVisible} className={btnCls}>
                    {sliceVisible ? 'Plane On' : 'Plane Off'}
                  </button>
                  <button type="button" onClick={onToggleSliceClip} className={btnCls}>
                    <Scissors className="w-3 h-3 text-amber-300" /> {sliceClip ? 'Cut Active' : 'Cut Off'}
                  </button>
                  <button type="button" onClick={onSnapSliceToSelected} className={btnCls}>Snap Selected</button>
                  <button type="button" onClick={onResetSlicePlane} className={btnCls}>Reset Plane</button>
                </div>
                <span className="text-[9.5px] text-center text-slate-400">Slice Plane</span>
              </div>
              <div className="flex flex-col justify-between h-full">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={onToggleEditObject} className={btnCls}>
                    {editingObjectId ? 'Done 3D Edit' : 'Edit in 3D'}
                  </button>
                  <button type="button" onClick={onImprintDefault} className={btnCls}>Imprint 3D</button>
                  <button type="button" onClick={() => onOpenTab('slice2d')} className={btnCls}>2D Slice Canvas</button>
                  <button type="button" onClick={() => onOpenTab('slice_ctrl')} className={btnCls}>Plane Controls</button>
                </div>
                <span className="text-[9.5px] text-center text-slate-400">Isolated 3D Edit & Diagrams</span>
              </div>
            </>
          )}

          {activeTab === 'plots' && (
            <div className="flex flex-col justify-between h-full">
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => onOpenTab('plot-studio')} className={btnCls}>
                  <Layers className="w-3 h-3 text-cyan-300" /> Open 2D / 3D Plot Visualizer Extended
                </button>
                <span className="text-[11px] text-slate-400">
                  Interactive 3D Surfaces, Parametric Curves, Vector Fields, 2D Polar & Heatmaps — rotatable, movable, sliceable, editable, zoomable.
                </span>
              </div>
              <span className="text-[9.5px] text-left text-slate-400">3D Motion Visualizer Extended · Plot Engine</span>
            </div>
          )}

          {activeTab === 'view' && (
            <>
              <div className="flex flex-col justify-between h-full pr-3 border-r border-sky-400/15">
                <div className="flex items-center gap-1">
                  {(['iso', 'front', 'top', 'side', 'slice', 'focus'] as CameraPreset[]).map((p) => (
                    <button key={p} type="button" onClick={() => onCameraPreset(p)} className={`${btnCls} capitalize`}>
                      {p}
                    </button>
                  ))}
                  <button type="button" onClick={onToggleProjection} className={btnCls}>
                    {cameraProjection === 'orthographic' ? 'Ortho 3D' : 'Persp 3D'}
                  </button>
                </div>
                <span className="text-[9.5px] text-center text-slate-400">3D Camera Angles</span>
              </div>
              <div className="flex flex-col justify-between h-full pr-3 border-r border-sky-400/15">
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0.6}
                    max={2.0}
                    step={0.05}
                    value={zoomScale}
                    onChange={(e) => onZoomChange(Number(e.target.value))}
                    className="cad-slider w-24"
                  />
                  {(['cartesian', 'spherical', 'slice_uv'] as CoordDisplayMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onCoordModeChange(m)}
                      className={`px-2 py-0.5 rounded text-[10px] border ${
                        coordMode === m
                          ? 'bg-sky-500/25 border-sky-400/50 text-sky-200'
                          : 'bg-white/5 border-white/10 text-slate-400'
                      }`}
                    >
                      {m === 'cartesian' ? 'XYZ' : m === 'spherical' ? 'Polar' : 'Slice UV'}
                    </button>
                  ))}
                </div>
                <span className="text-[9.5px] text-center text-slate-400">Zoom & Coordinates</span>
              </div>
              <div className="flex flex-col justify-between h-full">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={onOpenProjectionModal} className={btnCls}>Project 3D</button>
                  <button type="button" onClick={onToggleRightPane} className={btnCls}>Toggle Panel</button>
                </div>
                <span className="text-[9.5px] text-center text-slate-400">Casting & Layout</span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
