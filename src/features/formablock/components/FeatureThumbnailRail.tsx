import React from 'react';
import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import { RightTab } from '../types/studio';

interface FeatureThumbnailRailProps {
  rightPaneOpen: boolean;
  onToggleRightPane: () => void;
  activeTab: RightTab;
  onSelectTab: (tab: RightTab) => void;
  objectCount: number;
  editingActive: boolean;
}

const RAIL_ITEMS: { id: RightTab; label: string }[] = [
  { id: 'home', label: 'Gallery' },
  { id: 'interpret', label: 'AI Context' },
  { id: 'frames', label: 'Ref Frames' },
  { id: 'plot-studio', label: '2D/3D Plots' },
  { id: 'motion', label: 'Easy Motion' },
  { id: 'slice2d', label: '2D Slice' },
  { id: 'slice_ctrl', label: 'Slice Plane' },
  { id: 'objects', label: 'Objects' },
  { id: 'blocks', label: 'Blocks' },
  { id: 'nodes', label: 'Nodes' },
];

function renderIconSvg(id: RightTab) {
  switch (id) {
    case 'home':
      return (
        <svg viewBox="0 0 44 28" className="w-11 h-7">
          <rect x="4" y="4" width="16" height="9" rx="2" fill="#38bdf8" fillOpacity="0.35" stroke="#38bdf8" strokeWidth="1.2" />
          <rect x="24" y="4" width="16" height="9" rx="2" fill="#f59e0b" fillOpacity="0.3" stroke="#f59e0b" strokeWidth="1.2" />
          <rect x="4" y="16" width="16" height="8" rx="2" fill="#34d399" fillOpacity="0.3" stroke="#34d399" strokeWidth="1.2" />
          <rect x="24" y="16" width="16" height="8" rx="2" fill="#a78bfa" fillOpacity="0.3" stroke="#a78bfa" strokeWidth="1.2" />
        </svg>
      );
    case 'interpret':
      return (
        <svg viewBox="0 0 44 28" className="w-11 h-7">
          <circle cx="12" cy="14" r="5" fill="#a78bfa" fillOpacity="0.4" stroke="#a78bfa" strokeWidth="1.4" />
          <path d="M17 14 Q26 4 36 16" fill="none" stroke="#38bdf8" strokeWidth="1.8" strokeDasharray="3 2" />
          <polygon points="36,16 31,13 33,19" fill="#38bdf8" />
        </svg>
      );
    case 'frames':
      return (
        <svg viewBox="0 0 44 28" className="w-11 h-7">
          <ellipse cx="22" cy="14" rx="16" ry="8" fill="none" stroke="#f59e0b" strokeWidth="1.3" strokeDasharray="3 2" />
          <line x1="22" y1="14" x2="34" y2="14" stroke="#ef4444" strokeWidth="1.6" />
          <line x1="22" y1="14" x2="22" y2="4" stroke="#22c55e" strokeWidth="1.6" />
        </svg>
      );
    case 'plot-studio':
      return (
        <svg viewBox="0 0 44 28" className="w-11 h-7">
          <path d="M5 20 Q15 6 24 16 T40 10" fill="none" stroke="#22d3ee" strokeWidth="1.8" />
          <path d="M5 23 Q15 11 24 19 T40 15" fill="none" stroke="#a78bfa" strokeWidth="1.3" />
          <line x1="22" y1="3" x2="22" y2="25" stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="2 2" />
        </svg>
      );
    case 'motion':
      return (
        <svg viewBox="0 0 44 28" className="w-11 h-7">
          <path d="M6 22 C16 4, 28 24, 38 6" fill="none" stroke="#f472b6" strokeWidth="2" />
          <circle cx="6" cy="22" r="2.3" fill="#38bdf8" />
          <circle cx="22" cy="14" r="2.3" fill="#fde047" />
          <circle cx="38" cy="6" r="2.3" fill="#34d399" />
        </svg>
      );
    case 'slice2d':
      return (
        <svg viewBox="0 0 44 28" className="w-11 h-7">
          <polygon points="22,4 35,14 22,24 9,14" fill="#38bdf8" fillOpacity="0.22" stroke="#38bdf8" strokeWidth="1.4" />
          <line x1="6" y1="14" x2="38" y2="14" stroke="#f59e0b" strokeWidth="1.3" strokeDasharray="3 2" />
          <circle cx="22" cy="14" r="2.2" fill="#f59e0b" />
        </svg>
      );
    case 'slice_ctrl':
      return (
        <svg viewBox="0 0 44 28" className="w-11 h-7">
          <polygon points="10,20 28,24 35,9 17,5" fill="#38bdf8" fillOpacity="0.2" stroke="#38bdf8" strokeWidth="1.4" />
          <line x1="22" y1="14" x2="29" y2="3" stroke="#f59e0b" strokeWidth="1.6" strokeDasharray="2 2" />
        </svg>
      );
    case 'objects':
      return (
        <svg viewBox="0 0 44 28" className="w-11 h-7">
          <rect x="6" y="5" width="6" height="4" rx="1" fill="#38bdf8" />
          <line x1="15" y1="7" x2="36" y2="7" stroke="#94a3b8" strokeWidth="1.6" />
          <rect x="6" y="12" width="6" height="4" rx="1" fill="#f59e0b" />
          <line x1="15" y1="14" x2="32" y2="14" stroke="#94a3b8" strokeWidth="1.6" />
          <rect x="6" y="19" width="6" height="4" rx="1" fill="#34d399" />
          <line x1="15" y1="21" x2="34" y2="21" stroke="#94a3b8" strokeWidth="1.6" />
        </svg>
      );
    case 'blocks':
      return (
        <svg viewBox="0 0 44 28" className="w-11 h-7">
          <rect x="6" y="4" width="24" height="5" rx="1.5" fill="#f59e0b" />
          <rect x="10" y="11" width="28" height="5" rx="1.5" fill="#38bdf8" />
          <rect x="10" y="18" width="22" height="5" rx="1.5" fill="#a78bfa" />
        </svg>
      );
    case 'nodes':
    default:
      return (
        <svg viewBox="0 0 44 28" className="w-11 h-7">
          <rect x="4" y="4" width="11" height="7" rx="2" fill="#38bdf8" />
          <rect x="4" y="17" width="11" height="7" rx="2" fill="#f59e0b" />
          <rect x="29" y="10" width="11" height="8" rx="2" fill="#34d399" />
          <path d="M15 7 C22 7, 22 14, 29 14" fill="none" stroke="#94a3b8" strokeWidth="1.3" />
          <path d="M15 20 C22 20, 22 14, 29 14" fill="none" stroke="#94a3b8" strokeWidth="1.3" />
        </svg>
      );
  }
}

export const FeatureThumbnailRail: React.FC<FeatureThumbnailRailProps> = ({
  rightPaneOpen,
  onToggleRightPane,
  activeTab,
  onSelectTab,
  objectCount,
  editingActive,
}) => {
  return (
    <div className="w-[74px] shrink-0 border-l border-sky-400/20 bg-[#070d1a] flex flex-col items-center py-2 px-1 gap-1.5 overflow-y-auto studio-scroll-y">
      <button
        type="button"
        onClick={onToggleRightPane}
        title={rightPaneOpen ? 'Collapse side panel' : 'Expand side panel'}
        className="w-full py-1.5 rounded-lg border border-sky-400/25 bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 flex items-center justify-center"
      >
        {rightPaneOpen ? <ChevronsRight className="w-4 h-4" /> : <ChevronsLeft className="w-4 h-4" />}
      </button>

      {RAIL_ITEMS.map((item) => {
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            className={`relative w-full rounded-lg border px-1 py-1.5 flex flex-col items-center gap-0.5 transition ${
              isActive
                ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                : 'border-transparent hover:border-sky-400/25 hover:bg-white/5 text-slate-400'
            }`}
          >
            {renderIconSvg(item.id)}
            <span className="text-[9.5px] font-semibold leading-tight text-center">
              {item.label}
            </span>
            {item.id === 'objects' && (
              <span className="absolute top-1 right-1 px-1 rounded bg-sky-500/30 text-[8.5px] font-mono-tabular text-sky-200">
                {objectCount}
              </span>
            )}
            {item.id === 'slice2d' && editingActive && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            )}
          </button>
        );
      })}
    </div>
  );
};
