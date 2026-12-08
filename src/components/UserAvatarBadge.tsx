import React from 'react';

export type EliteRingStyleId =
  | 'default'
  | 'orbital'
  | 'cosmic'
  | 'prismatic'
  | 'pulse'
  | 'eclipse'
  | 'cyber'
  | 'aurora-spin'
  | 'double-halo'
  | 'none';

export const ELITE_RING_STYLE_OPTIONS: {
  id: EliteRingStyleId;
  name: string;
  description: string;
}[] = [
  {
    id: 'default',
    name: 'Classic Shine',
    description: 'Signature luminous gradient border with animated shimmer.',
  },
  {
    id: 'orbital',
    name: 'Orbital Halo',
    description: 'Segmented dual-orbit vector ring revolving smoothly around your profile.',
  },
  {
    id: 'cosmic',
    name: 'Cosmic Tri-Aura',
    description: 'Dual counter-rotating conic halo rings with deep spectral aura.',
  },
  {
    id: 'prismatic',
    name: 'Prismatic Crown',
    description: 'Faceted iridescent ring sweep with high-contrast core frame.',
  },
  {
    id: 'pulse',
    name: 'Beacon Pulse',
    description: 'Expanding sonar pulse halo radiating from the inner tier ring.',
  },
  {
    id: 'eclipse',
    name: 'Solar Eclipse Arc',
    description: 'Twin golden-edge crescent corona arcs orbiting opposite poles.',
  },
  {
    id: 'cyber',
    name: 'Cyber Telemetry Grid',
    description: 'Precision micro-ticked circuit dial with dual corner nodes.',
  },
  {
    id: 'aurora-spin',
    name: 'Aurora Vortex',
    description: 'Silky rotating dual-tone conic aurora halo with soft outer bloom.',
  },
  {
    id: 'double-halo',
    name: 'Dual Resonance Halo',
    description: 'Concentric inner and outer counter-rotating harmonic frames.',
  },
  {
    id: 'none',
    name: 'Minimal Ring',
    description: 'Clean static border without animated shine or outer halo.',
  },
];

export function getRingStyleLabel(ringStyle?: string | null): string {
  const clean = (ringStyle || 'default').trim().toLowerCase();
  return ELITE_RING_STYLE_OPTIONS.find((o) => o.id === clean)?.name || 'Classic Shine';
}

interface UserAvatarBadgeProps {
  name: string;
  photoUrl?: string;
  plan?: string;
  role?: string;
  contributorApproved?: boolean;
  visualEffects?: boolean;
  ringStyle?: string;
  effectColor?: string;
  effectSecondaryColor?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const UserAvatarBadge: React.FC<UserAvatarBadgeProps> = ({
  name,
  photoUrl,
  plan = 'basic',
  role = 'user',
  contributorApproved = false,
  visualEffects = true,
  ringStyle = 'default',
  effectColor = '',
  effectSecondaryColor = '',
  size = 'md',
}) => {
  const isSuper = role === 'super';
  const isAdmin = role === 'admin';
  const isContributor = Boolean(contributorApproved) || role === 'contributor';
  const isElite = plan === 'elite';
  const isPro = plan === 'pro';

  const dim =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'xl'
        ? 'h-14 w-14 text-lg'
        : size === 'lg'
          ? 'h-12 w-12 text-base'
          : 'h-9 w-9 text-sm';

  const hasCustomPrimary = Boolean(effectColor && /^#[0-9a-fA-F]{6}$/.test(effectColor));
  const hasCustomSecondary = Boolean(
    effectSecondaryColor && /^#[0-9a-fA-F]{6}$/.test(effectSecondaryColor)
  );

  const fxPrimary = hasCustomPrimary
    ? effectColor
    : isSuper
      ? '#7c3aed'
      : isAdmin
        ? '#f59e0b'
        : '#2563eb';
  const fxSecondary = hasCustomSecondary
    ? effectSecondaryColor
    : isSuper
      ? '#f59e0b'
      : isAdmin
        ? '#ef4444'
        : isPro && !isElite
          ? '#ec4899'
          : '#38bdf8';

  const cleanRingStyle = (ringStyle || 'default') as EliteRingStyleId;
  const supportsRingFx = isSuper || isAdmin || isElite;
  const activeRingEffects = supportsRingFx && visualEffects && cleanRingStyle !== 'none';

  const rolePrefix = isSuper
    ? 'Super Developer'
    : isAdmin
      ? 'Admin'
      : isElite
        ? isContributor
          ? 'Elite + Approved Contributor'
          : 'Elite Plan'
        : 'Basic Plan';

  let ringClass = 'bg-blue-600';
  let glowClass = '';
  let ringBgStyle: React.CSSProperties | undefined;
  let badgeTitle = 'Basic Plan (Blue Ring)';

  if (supportsRingFx) {
    const cssColorVars = {
      '--asan-fx-primary': fxPrimary,
      '--asan-fx-secondary': fxSecondary,
      '--asan-fx-glow':
        isAdmin && !hasCustomPrimary
          ? 'rgba(239, 68, 68, 0.72)'
          : isSuper && !hasCustomPrimary
            ? 'rgba(124, 58, 237, 0.72)'
            : `${fxPrimary}99`,
      '--asan-fx-glow-soft':
        isAdmin && !hasCustomSecondary
          ? 'rgba(245, 158, 11, 0.55)'
          : `${fxSecondary}88`,
    } as React.CSSProperties;

    const defaultRoleGradient = isSuper
      ? hasCustomPrimary
        ? `linear-gradient(135deg, ${fxPrimary}, ${fxSecondary})`
        : 'linear-gradient(135deg, #7c3aed, #f59e0b, #f43f5e)'
      : isAdmin
        ? hasCustomPrimary
          ? `linear-gradient(135deg, ${fxPrimary}, ${fxSecondary})`
          : 'linear-gradient(135deg, #fde047, #f59e0b, #dc2626)'
        : hasCustomPrimary
          ? `linear-gradient(135deg, ${fxPrimary}, ${fxSecondary})`
          : 'linear-gradient(135deg, #1e3a8a, #2563eb, #38bdf8)';

    const staticGlowShadow = isAdmin
      ? '0 0 13px rgba(239, 68, 68, 0.68)'
      : isSuper
        ? `0 0 14px ${hasCustomPrimary ? `${fxPrimary}99` : 'rgba(124, 58, 237, 0.65)'}`
        : isContributor
          ? '0 0 12px rgba(239, 68, 68, 0.68)'
          : hasCustomPrimary
            ? `0 0 14px ${fxPrimary}99`
            : undefined;

    if (!visualEffects || cleanRingStyle === 'none') {
      ringClass = '';
      ringBgStyle = {
        ...cssColorVars,
        background: hasCustomPrimary ? fxPrimary : defaultRoleGradient,
        ...(staticGlowShadow ? { boxShadow: staticGlowShadow } : {}),
      };
      badgeTitle = `${rolePrefix} (Minimal Ring)`;
    } else if (cleanRingStyle === 'prismatic') {
      ringClass = '';
      ringBgStyle = {
        ...cssColorVars,
        background: `conic-gradient(from 0deg, ${fxPrimary}, ${fxSecondary}, #a855f7, #f43f5e, #38bdf8, ${fxPrimary})`,
        ...(isAdmin || isContributor ? { boxShadow: staticGlowShadow } : {}),
      };
      glowClass =
        isAdmin || isContributor
          ? 'asan-elite-ring shadow-[0_0_12px_rgba(239,68,68,0.68)]'
          : 'asan-elite-ring';
      badgeTitle = `${rolePrefix} · Prismatic Crown Ring`;
    } else if (cleanRingStyle === 'cosmic') {
      ringClass = '';
      ringBgStyle = {
        ...cssColorVars,
        background: `conic-gradient(from 45deg, ${fxPrimary}, ${fxSecondary}, ${
          isAdmin ? '#dc2626' : '#7c3aed'
        }, ${fxPrimary})`,
        ...(isAdmin || isContributor ? { boxShadow: staticGlowShadow } : {}),
      };
      glowClass =
        isAdmin || isContributor
          ? 'asan-elite-ring shadow-[0_0_12px_rgba(239,68,68,0.68)]'
          : 'asan-elite-ring';
      badgeTitle = `${rolePrefix} · Cosmic Tri-Aura Ring`;
    } else if (cleanRingStyle === 'orbital') {
      ringClass = '';
      ringBgStyle = {
        ...cssColorVars,
        background: defaultRoleGradient,
        ...(staticGlowShadow ? { boxShadow: staticGlowShadow } : {}),
      };
      glowClass =
        isAdmin || isContributor
          ? 'shadow-[0_0_12px_rgba(239,68,68,0.68)]'
          : isSuper
            ? 'shadow-[0_0_14px_rgba(124,58,237,0.62)]'
            : '';
      badgeTitle = `${rolePrefix} · Orbital Halo Ring`;
    } else if (cleanRingStyle === 'pulse') {
      ringClass = '';
      ringBgStyle = {
        ...cssColorVars,
        background: defaultRoleGradient,
        ...(staticGlowShadow ? { boxShadow: staticGlowShadow } : {}),
      };
      glowClass =
        isAdmin || isContributor
          ? 'shadow-[0_0_12px_rgba(239,68,68,0.68)]'
          : '';
      badgeTitle = `${rolePrefix} · Beacon Pulse Ring`;
    } else if (cleanRingStyle === 'eclipse') {
      ringClass = '';
      ringBgStyle = {
        ...cssColorVars,
        background: `linear-gradient(155deg, ${fxPrimary}, #0f172a 52%, ${fxSecondary})`,
        ...(staticGlowShadow ? { boxShadow: staticGlowShadow } : { boxShadow: `0 0 12px ${fxSecondary}55` }),
      };
      glowClass =
        isAdmin || isContributor
          ? 'shadow-[0_0_12px_rgba(239,68,68,0.68)]'
          : '';
      badgeTitle = `${rolePrefix} · Solar Eclipse Arc Ring`;
    } else if (cleanRingStyle === 'cyber') {
      ringClass = '';
      ringBgStyle = {
        ...cssColorVars,
        background: defaultRoleGradient,
        ...(staticGlowShadow ? { boxShadow: staticGlowShadow } : {}),
      };
      glowClass =
        isAdmin || isContributor
          ? 'shadow-[0_0_12px_rgba(239,68,68,0.68)]'
          : '';
      badgeTitle = `${rolePrefix} · Cyber Telemetry Grid Ring`;
    } else if (cleanRingStyle === 'aurora-spin') {
      ringClass = '';
      ringBgStyle = {
        ...cssColorVars,
        background: `conic-gradient(from 90deg, ${fxPrimary}, ${fxSecondary}, ${fxPrimary})`,
        boxShadow: `0 0 14px ${fxPrimary}77`,
      };
      glowClass =
        isAdmin || isContributor
          ? 'asan-elite-ring shadow-[0_0_12px_rgba(239,68,68,0.68)]'
          : 'asan-elite-ring';
      badgeTitle = `${rolePrefix} · Aurora Vortex Ring`;
    } else if (cleanRingStyle === 'double-halo') {
      ringClass = '';
      ringBgStyle = {
        ...cssColorVars,
        background: defaultRoleGradient,
        ...(staticGlowShadow ? { boxShadow: staticGlowShadow } : {}),
      };
      glowClass =
        isAdmin || isContributor
          ? 'shadow-[0_0_12px_rgba(239,68,68,0.68)]'
          : '';
      badgeTitle = `${rolePrefix} · Dual Resonance Halo Ring`;
    } else {
      // default animated Classic Shine ring (works for Super, Admin, AND Elite!)
      ringClass = '';
      ringBgStyle = {
        ...cssColorVars,
        background: defaultRoleGradient,
      };
      glowClass =
        isAdmin || isContributor
          ? 'asan-elite-ring shadow-[0_0_12px_rgba(239,68,68,0.68)]'
          : 'asan-elite-ring';
      badgeTitle = isSuper
        ? 'Super Developer (Animated Violet/Amber Ring)'
        : isAdmin
          ? 'Admin (Animated Golden Ring + Red Glow)'
          : isContributor
            ? 'Elite + Approved Contributor (Shine Ring + Red Glow)'
            : 'Elite Plan (Classic Shine Ring)';
    }
  } else if (isContributor && isPro) {
    if (hasCustomPrimary) {
      ringClass = '';
      ringBgStyle = {
        background: `linear-gradient(135deg, ${fxPrimary}, ${fxSecondary})`,
      };
    } else {
      ringClass = 'bg-gradient-to-tr from-rose-500 via-amber-400 via-emerald-400 to-blue-600';
    }
    glowClass = 'shadow-[0_0_12px_rgba(239,68,68,0.68)]';
    badgeTitle = 'Pro + Approved Contributor (Custom/Rainbow Ring + Red Glow)';
  } else if (isContributor) {
    ringClass = 'bg-red-600';
    glowClass = 'shadow-[0_0_12px_rgba(239,68,68,0.68)]';
    badgeTitle = 'Approved Contributor (Red Glow)';
  } else if (isPro) {
    if (hasCustomPrimary) {
      ringClass = '';
      ringBgStyle = {
        background: `linear-gradient(135deg, ${fxPrimary}, ${fxSecondary})`,
        boxShadow: `0 0 11px ${fxPrimary}66`,
      };
      badgeTitle = 'Pro Plan (Custom Color Ring)';
    } else {
      ringClass = 'bg-gradient-to-tr from-rose-500 via-amber-400 via-emerald-400 to-blue-600';
      badgeTitle = 'Pro Plan (Rainbow Ring)';
    }
  }

  const initials = (name || 'S').trim().charAt(0).toUpperCase();

  return (
    <div
      title={badgeTitle}
      className="relative inline-flex shrink-0 items-center justify-center"
    >
      {/* Orbital outer segmented SVG ring (Elite, Admin & Super) */}
      {activeRingEffects && cleanRingStyle === 'orbital' && (
        <svg
          viewBox="0 0 48 48"
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[4.5px] h-[calc(100%+9px)] w-[calc(100%+9px)] asan-ring-spin-slow"
        >
          <circle
            cx="24"
            cy="24"
            r="22"
            fill="none"
            stroke={fxSecondary}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeDasharray="24 10 8 10"
            opacity="0.92"
          />
          <circle
            cx="24"
            cy="24"
            r="22"
            fill="none"
            stroke={fxPrimary}
            strokeWidth="1.2"
            strokeDasharray="6 38"
            strokeDashoffset="14"
            strokeLinecap="round"
          />
        </svg>
      )}

      {/* Cosmic outer counter-rotating dual ring (Elite, Admin & Super) */}
      {activeRingEffects && cleanRingStyle === 'cosmic' && (
        <svg
          viewBox="0 0 48 48"
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[5px] h-[calc(100%+10px)] w-[calc(100%+10px)] asan-ring-spin-reverse"
        >
          <circle
            cx="24"
            cy="24"
            r="22.5"
            fill="none"
            stroke={fxSecondary}
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeDasharray="16 14 4 14"
            opacity="0.88"
          />
          <circle cx="24" cy="1.5" r="1.6" fill={fxPrimary} />
          <circle cx="24" cy="46.5" r="1.6" fill={fxSecondary} />
        </svg>
      )}

      {/* Beacon pulse expanding aura (Elite, Admin & Super) */}
      {activeRingEffects && cleanRingStyle === 'pulse' && (
        <span
          aria-hidden="true"
          style={{
            borderColor: fxSecondary,
            boxShadow: `0 0 12px ${fxPrimary}88`,
          }}
          className="pointer-events-none absolute -inset-[3px] rounded-full border-2 asan-ring-beacon"
        />
      )}

      {/* Solar Eclipse twin crescent arcs */}
      {activeRingEffects && cleanRingStyle === 'eclipse' && (
        <svg
          viewBox="0 0 48 48"
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[5px] h-[calc(100%+10px)] w-[calc(100%+10px)] asan-ring-spin-slow"
        >
          <path
            d="M 10 8 A 21 21 0 0 1 38 8"
            fill="none"
            stroke={fxSecondary}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M 38 40 A 21 21 0 0 1 10 40"
            fill="none"
            stroke={fxPrimary}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      )}

      {/* Cyber Telemetry precision tick dial */}
      {activeRingEffects && cleanRingStyle === 'cyber' && (
        <svg
          viewBox="0 0 48 48"
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[5px] h-[calc(100%+10px)] w-[calc(100%+10px)] asan-ring-spin-reverse"
        >
          <circle
            cx="24"
            cy="24"
            r="22"
            fill="none"
            stroke={fxPrimary}
            strokeWidth="1.6"
            strokeDasharray="3 5"
            opacity="0.9"
          />
          <circle cx="24" cy="2" r="1.8" fill={fxSecondary} />
          <circle cx="24" cy="46" r="1.8" fill={fxSecondary} />
          <circle cx="2" cy="24" r="1.5" fill={fxPrimary} />
          <circle cx="46" cy="24" r="1.5" fill={fxPrimary} />
        </svg>
      )}

      {/* Aurora Vortex rotating conic outer bloom */}
      {activeRingEffects && cleanRingStyle === 'aurora-spin' && (
        <span
          aria-hidden="true"
          style={{
            background: `conic-gradient(from 0deg, ${fxPrimary}99, ${fxSecondary}99, transparent 45%, ${fxPrimary}99)`,
          }}
          className="pointer-events-none absolute -inset-[4.5px] rounded-full opacity-75 blur-[1.5px] asan-ring-spin-slow"
        />
      )}

      {/* Dual Resonance counter-rotating double frame */}
      {activeRingEffects && cleanRingStyle === 'double-halo' && (
        <>
          <svg
            viewBox="0 0 48 48"
            aria-hidden="true"
            className="pointer-events-none absolute -inset-[6px] h-[calc(100%+12px)] w-[calc(100%+12px)] asan-ring-spin-slow"
          >
            <circle
              cx="24"
              cy="24"
              r="22.5"
              fill="none"
              stroke={fxSecondary}
              strokeWidth="1.3"
              strokeDasharray="18 10"
            />
          </svg>
          <svg
            viewBox="0 0 48 48"
            aria-hidden="true"
            className="pointer-events-none absolute -inset-[3.5px] h-[calc(100%+7px)] w-[calc(100%+7px)] asan-ring-spin-reverse"
          >
            <circle
              cx="24"
              cy="24"
              r="21"
              fill="none"
              stroke={fxPrimary}
              strokeWidth="1.2"
              strokeDasharray="8 14"
            />
          </svg>
        </>
      )}

      <div
        style={ringBgStyle}
        className={`relative inline-flex shrink-0 items-center justify-center rounded-full p-[2.5px] ${ringClass} ${glowClass}`}
      >
        <div
          className={`flex ${dim} items-center justify-center overflow-hidden rounded-full bg-white dark:bg-slate-900 font-semibold text-slate-800 dark:text-slate-100 ring-1 ring-white dark:ring-slate-900`}
        >
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={name}
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
              {initials}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
