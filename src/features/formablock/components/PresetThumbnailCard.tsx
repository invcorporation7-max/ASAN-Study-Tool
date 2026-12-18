import React from 'react';

export type ThumbnailVariant =
  | 'kinetic_helix'
  | 'geometric_solids'
  | 'orbital_astrolabe'
  | 'harmonic_lattice'
  | 'string_break_pseudoforce'
  | 'planetary_retrograde'
  | 'projectile_moving_frame'
  | 'accelerating_elevator'
  | 'railway_cart_ride'
  | 'surface_3d'
  | 'parametric_3d'
  | 'vector_3d'
  | 'cartesian_2d'
  | 'polar_2d'
  | 'heatmap_2d'
  | 'saved_model'
  | 'scene'
  | 'plot'
  | 'frame';

interface PresetThumbnailCardProps {
  variant?: ThumbnailVariant | string;
  kind?: ThumbnailVariant | string;
  title: string;
  subtitle: string;
  badge?: string;
  accent?: string;
  accentColor?: string;
  active?: boolean;
  selected?: boolean;
  onClick: () => void;
}

export const PresetThumbnailSvg: React.FC<{ variant: ThumbnailVariant; accent?: string }> = ({
  variant,
  accent = '#38bdf8',
}) => {
  switch (variant) {
    case 'kinetic_helix':
      return (
        <svg viewBox="0 0 88 52" className="w-full h-full">
          <defs>
            <linearGradient id="khGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#a78bfa" stopOpacity="0.1" />
            </linearGradient>
          </defs>
          <rect width="88" height="52" rx="6" fill="url(#khGrad)" />
          <ellipse cx="44" cy="26" rx="26" ry="9" fill="none" stroke="#a78bfa" strokeWidth="1.5" strokeDasharray="3 2" />
          <path d="M18 36 Q32 10 44 26 T70 16" fill="none" stroke="#38bdf8" strokeWidth="2.2" />
          <polygon points="44,8 51,26 44,44 37,26" fill="#22d3ee" fillOpacity="0.45" stroke="#67e8f9" strokeWidth="1.2" />
          <circle cx="24" cy="24" r="3" fill="#f59e0b" />
          <circle cx="64" cy="20" r="3" fill="#f59e0b" />
        </svg>
      );
    case 'geometric_solids':
      return (
        <svg viewBox="0 0 88 52" className="w-full h-full">
          <rect width="88" height="52" rx="6" fill="#0c1a30" />
          <circle cx="44" cy="26" r="15" fill="none" stroke="#38bdf8" strokeWidth="1.8" />
          <circle cx="44" cy="26" r="8" fill="#060a14" stroke="#67e8f9" strokeWidth="1.2" strokeDasharray="2 2" />
          <ellipse cx="44" cy="26" rx="28" ry="10" fill="none" stroke="#f59e0b" strokeWidth="1.5" transform="rotate(-18 44 26)" />
          <rect x="16" y="20" width="8" height="8" rx="1" fill="#34d399" />
          <rect x="64" y="24" width="8" height="8" rx="1" fill="#34d399" />
        </svg>
      );
    case 'orbital_astrolabe':
      return (
        <svg viewBox="0 0 88 52" className="w-full h-full">
          <rect width="88" height="52" rx="6" fill="#13112b" />
          <circle cx="44" cy="26" r="7" fill="#f59e0b" />
          <ellipse cx="44" cy="26" rx="26" ry="12" fill="none" stroke="#38bdf8" strokeWidth="1.4" transform="rotate(24 44 26)" />
          <ellipse cx="44" cy="26" rx="22" ry="10" fill="none" stroke="#a78bfa" strokeWidth="1.4" transform="rotate(-28 44 26)" />
          <circle cx="22" cy="18" r="2.6" fill="#34d399" />
          <circle cx="66" cy="34" r="2.6" fill="#34d399" />
          <circle cx="52" cy="11" r="2.6" fill="#34d399" />
        </svg>
      );
    case 'harmonic_lattice':
      return (
        <svg viewBox="0 0 88 52" className="w-full h-full">
          <rect width="88" height="52" rx="6" fill="#0a1f1c" />
          {[0, 1, 2, 3].map((i) =>
            [0, 1, 2].map((j) => {
              const x = 20 + i * 15 + j * 4;
              const h = 10 + Math.round(6 * Math.sin(i + j));
              const y = 38 - j * 7 - h;
              return (
                <rect
                  key={`${i}_${j}`}
                  x={x}
                  y={y}
                  width="6"
                  height={h}
                  rx="1"
                  fill={(i + j) % 2 === 0 ? '#f59e0b' : '#38bdf8'}
                  fillOpacity="0.85"
                />
              );
            })
          )}
        </svg>
      );
    case 'string_break_pseudoforce':
      return (
        <svg viewBox="0 0 88 52" className="w-full h-full">
          <rect width="88" height="52" rx="6" fill="#1a1208" />
          <circle cx="34" cy="26" r="15" fill="none" stroke="#f59e0b" strokeWidth="1.3" strokeDasharray="3 2" />
          <line x1="34" y1="26" x2="49" y2="26" stroke="#fbbf24" strokeWidth="1.5" />
          <path d="M49 26 Q62 12 76 14" fill="none" stroke="#f43f5e" strokeWidth="2" />
          <circle cx="34" cy="26" r="3" fill="#94a3b8" />
          <circle cx="72" cy="14" r="3.5" fill="#f43f5e" />
        </svg>
      );
    case 'planetary_retrograde':
      return (
        <svg viewBox="0 0 88 52" className="w-full h-full">
          <rect width="88" height="52" rx="6" fill="#071224" />
          <circle cx="44" cy="26" r="6" fill="#f59e0b" />
          <circle cx="44" cy="26" r="13" fill="none" stroke="#38bdf8" strokeWidth="1.2" />
          <circle cx="44" cy="26" r="21" fill="none" stroke="#f43f5e" strokeWidth="1.1" strokeDasharray="2 2" />
          <circle cx="57" cy="26" r="2.8" fill="#38bdf8" />
          <circle cx="24" cy="19" r="2.6" fill="#f43f5e" />
        </svg>
      );
    case 'projectile_moving_frame':
      return (
        <svg viewBox="0 0 88 52" className="w-full h-full">
          <rect width="88" height="52" rx="6" fill="#091726" />
          <line x1="10" y1="42" x2="78" y2="42" stroke="#475569" strokeWidth="2" />
          <path d="M16 40 Q44 6 72 40" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="3 2" />
          <line x1="44" y1="14" x2="44" y2="40" stroke="#34d399" strokeWidth="1.5" />
          <circle cx="44" cy="14" r="3.5" fill="#f59e0b" />
          <rect x="38" y="38" width="12" height="4" rx="1" fill="#38bdf8" />
        </svg>
      );
    case 'accelerating_elevator':
      return (
        <svg viewBox="0 0 88 52" className="w-full h-full">
          <rect width="88" height="52" rx="6" fill="#171026" />
          <rect x="28" y="10" width="32" height="34" rx="3" fill="none" stroke="#a78bfa" strokeWidth="1.8" />
          <circle cx="44" cy="24" r="4" fill="#f59e0b" />
          <path d="M68 34 L68 14 M64 18 L68 14 L72 18" fill="none" stroke="#34d399" strokeWidth="1.8" />
          <path d="M44 28 L44 38 M41 35 L44 38 L47 35" fill="none" stroke="#f43f5e" strokeWidth="1.5" />
        </svg>
      );
    case 'railway_cart_ride':
      return (
        <svg viewBox="0 0 88 52" className="w-full h-full">
          <rect width="88" height="52" rx="6" fill="#081a18" />
          <line x1="8" y1="36" x2="80" y2="36" stroke="#64748b" strokeWidth="2.5" />
          <rect x="30" y="22" width="24" height="12" rx="2" fill="#38bdf8" />
          <circle cx="18" cy="18" r="4" fill="#34d399" />
          <polygon points="70,12 75,24 65,24" fill="#f59e0b" />
          <path d="M42 26 L56 16" stroke="#fef08a" strokeWidth="1.4" strokeDasharray="2 2" />
        </svg>
      );
    case 'surface_3d':
      return (
        <svg viewBox="0 0 88 52" className="w-full h-full">
          <rect width="88" height="52" rx="6" fill="#071324" />
          <path d="M12 34 Q28 12 44 26 T76 18" fill="none" stroke="#38bdf8" strokeWidth="1.6" />
          <path d="M12 40 Q28 18 44 32 T76 24" fill="none" stroke="#a78bfa" strokeWidth="1.6" />
          <path d="M12 28 Q28 6 44 20 T76 12" fill="none" stroke="#22d3ee" strokeWidth="1.6" />
          <line x1="44" y1="6" x2="44" y2="46" stroke="#f59e0b" strokeWidth="1.3" strokeDasharray="3 2" />
        </svg>
      );
    case 'parametric_3d':
      return (
        <svg viewBox="0 0 88 52" className="w-full h-full">
          <rect width="88" height="52" rx="6" fill="#081a24" />
          <path
            d="M20 26 C20 10, 44 10, 44 26 C44 42, 68 42, 68 26 C68 10, 44 10, 44 26 C44 42, 20 42, 20 26 Z"
            fill="none"
            stroke="#34d399"
            strokeWidth="2.2"
          />
          <circle cx="44" cy="26" r="3" fill="#f59e0b" />
        </svg>
      );
    case 'vector_3d':
      return (
        <svg viewBox="0 0 88 52" className="w-full h-full">
          <rect width="88" height="52" rx="6" fill="#091526" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((c) => {
              const x = 18 + c * 17;
              const y = 14 + r * 12;
              return (
                <path
                  key={`${r}_${c}`}
                  d={`M${x} ${y} L${x + 8} ${y - 4}`}
                  stroke="#22d3ee"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              );
            })
          )}
        </svg>
      );
    case 'cartesian_2d':
      return (
        <svg viewBox="0 0 88 52" className="w-full h-full">
          <rect width="88" height="52" rx="6" fill="#07101f" />
          <line x1="8" y1="26" x2="80" y2="26" stroke="#334155" strokeWidth="1" />
          <line x1="44" y1="6" x2="44" y2="46" stroke="#334155" strokeWidth="1" />
          <path d="M10 26 Q22 6 32 26 T54 26 T76 26" fill="none" stroke="#38bdf8" strokeWidth="2" />
          <line x1="56" y1="6" x2="56" y2="46" stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="2 2" />
        </svg>
      );
    case 'polar_2d':
      return (
        <svg viewBox="0 0 88 52" className="w-full h-full">
          <rect width="88" height="52" rx="6" fill="#160f1c" />
          <circle cx="44" cy="26" r="17" fill="none" stroke="#334155" strokeWidth="0.9" />
          <ellipse cx="44" cy="26" rx="16" ry="5" fill="none" stroke="#f59e0b" strokeWidth="1.5" />
          <ellipse cx="44" cy="26" rx="5" ry="16" fill="none" stroke="#f59e0b" strokeWidth="1.5" />
          <ellipse cx="44" cy="26" rx="16" ry="5" fill="none" stroke="#f472b6" strokeWidth="1.3" transform="rotate(45 44 26)" />
          <ellipse cx="44" cy="26" rx="16" ry="5" fill="none" stroke="#f472b6" strokeWidth="1.3" transform="rotate(-45 44 26)" />
        </svg>
      );
    case 'heatmap_2d':
      return (
        <svg viewBox="0 0 88 52" className="w-full h-full">
          <defs>
            <radialGradient id="hm1" cx="35%" cy="50%" r="45%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="50%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#0f172a" />
            </radialGradient>
          </defs>
          <rect width="88" height="52" rx="6" fill="url(#hm1)" />
          <circle cx="54" cy="26" r="12" fill="none" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.7" />
          <line x1="8" y1="26" x2="80" y2="26" stroke="#f8fafc" strokeWidth="1" strokeDasharray="3 2" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 88 52" className="w-full h-full">
          <rect width="88" height="52" rx="6" fill="#0a1628" />
          <polygon points="44,10 62,20 62,38 44,46 26,38 26,20" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="1.8" />
          <line x1="44" y1="10" x2="44" y2="46" stroke={accent} strokeWidth="1" strokeOpacity="0.6" />
        </svg>
      );
  }
};

export const PresetThumbnailCard: React.FC<PresetThumbnailCardProps> = ({
  variant,
  kind,
  title,
  subtitle,
  badge,
  accent,
  accentColor,
  active,
  selected,
  onClick,
}) => {
  const resolvedVariant = variant || kind || 'cartesian_2d';
  const resolvedAccent = accent || accentColor || '#38bdf8';
  const isSelected = active || selected || false;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group text-left rounded-xl border p-2 transition flex flex-col gap-2 ${
        isSelected
          ? 'border-sky-400/75 bg-sky-500/15 shadow-sm shadow-sky-500/20'
          : 'border-sky-400/20 bg-[#070e1c] hover:border-sky-400/50 hover:bg-sky-500/10'
      }`}
    >
      <div className="w-full h-16 rounded-lg overflow-hidden border border-white/10">
        <PresetThumbnailSvg variant={resolvedVariant as ThumbnailVariant} accent={resolvedAccent} />
      </div>
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-1.5">
          <div className="text-[11px] font-bold text-slate-100 truncate">{title}</div>
          {badge && (
            <span className="shrink-0 px-1.5 py-0.5 rounded bg-sky-500/20 text-[9px] font-semibold text-sky-300">
              {badge}
            </span>
          )}
        </div>
        <div className="text-[10px] text-slate-400 line-clamp-2 mt-0.5">{subtitle}</div>
      </div>
    </button>
  );
};
