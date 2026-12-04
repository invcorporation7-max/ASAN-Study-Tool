import React from 'react';

export type EliteRingStyleId =
  | 'default'
  | 'orbital'
  | 'cosmic'
  | 'prismatic'
  | 'pulse'
  | 'none';

export const ELITE_RING_STYLE_OPTIONS: {
  id: EliteRingStyleId;
  name: string;
  description: string;
}[] = [
  {
    id: 'default',
    name: 'Classic Shine',
    description: 'Signature Navy/Aqua luminous gradient border with soft shimmer.',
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
    id: 'none',
    name: 'Minimal Ring',
    description: 'Clean static border without animated shine or outer halo.',
  },
];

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

  const fxPrimary =
    effectColor && /^#[0-9a-fA-F]{6}$/.test(effectColor) ? effectColor : '#2563eb';
  const fxSecondary =
    effectSecondaryColor && /^#[0-9a-fA-F]{6}$/.test(effectSecondaryColor)
      ? effectSecondaryColor
      : '#38bdf8';

  const cleanRingStyle = (ringStyle || 'default') as EliteRingStyleId;
  const activeEliteEffects = visualEffects && cleanRingStyle !== 'none';

  // Ring & Glow rules:
  // - Super: Purple + Amber Developer Ring + Golden/Violet Glow
  // - Admin: Golden ring + Red glow
  // - Elite: Customizable ring styles (default, orbital, cosmic, prismatic, pulse, none) + optional custom colors
  // - Approved Contributor: Red glow (with tier ring)
  // - Pro: Rainbow gradient ring (or custom color gradient when effectColor configured)
  // - Basic / Normal: Plain Blue ring
  let ringClass = 'bg-blue-600';
  let glowClass = '';
  let ringBgStyle: React.CSSProperties | undefined;
  let badgeTitle = 'Basic Plan (Blue Ring)';

  const showEliteRing =
    isElite && !isSuper && !isAdmin;

  if (isSuper) {
    ringClass = 'bg-gradient-to-tr from-violet-600 via-amber-400 to-rose-500';
    glowClass = 'shadow-[0_0_14px_rgba(124,58,237,0.62)]';
    badgeTitle = 'Super Developer Mode';
  } else if (isAdmin) {
    ringClass = 'bg-gradient-to-tr from-amber-300 via-yellow-500 to-amber-600';
    glowClass = 'shadow-[0_0_12px_rgba(239,68,68,0.68)]';
    badgeTitle = 'Admin (Golden Ring + Red Glow)';
  } else if (showEliteRing) {
    const customGlow = effectColor ? `0 0 14px ${fxPrimary}99` : undefined;
    if (!visualEffects || cleanRingStyle === 'none') {
      ringClass = '';
      ringBgStyle = {
        background: effectColor ? fxPrimary : '#2563eb',
      };
      glowClass = isContributor ? 'shadow-[0_0_12px_rgba(239,68,68,0.68)]' : '';
      badgeTitle = isContributor
        ? 'Elite + Approved Contributor (Minimal Ring)'
        : 'Elite Plan (Minimal Ring)';
    } else if (cleanRingStyle === 'prismatic') {
      ringClass = '';
      ringBgStyle = {
        background: `conic-gradient(from 0deg, ${fxPrimary}, ${fxSecondary}, #a855f7, #f43f5e, #38bdf8, ${fxPrimary})`,
        boxShadow: isContributor ? undefined : customGlow,
      };
      glowClass = isContributor
        ? 'shadow-[0_0_12px_rgba(239,68,68,0.68)]'
        : 'asan-elite-ring';
      badgeTitle = 'Elite Plan · Prismatic Crown Ring';
    } else if (cleanRingStyle === 'cosmic') {
      ringClass = '';
      ringBgStyle = {
        background: `conic-gradient(from 45deg, ${fxPrimary}, ${fxSecondary}, #7c3aed, ${fxPrimary})`,
        boxShadow: isContributor ? undefined : customGlow,
      };
      glowClass = isContributor
        ? 'shadow-[0_0_12px_rgba(239,68,68,0.68)]'
        : 'asan-elite-ring';
      badgeTitle = 'Elite Plan · Cosmic Tri-Aura Ring';
    } else if (cleanRingStyle === 'orbital') {
      ringClass = '';
      ringBgStyle = {
        background: `linear-gradient(135deg, ${fxPrimary}, ${fxSecondary})`,
        boxShadow: isContributor ? undefined : customGlow,
      };
      glowClass = isContributor ? 'shadow-[0_0_12px_rgba(239,68,68,0.68)]' : '';
      badgeTitle = 'Elite Plan · Orbital Halo Ring';
    } else if (cleanRingStyle === 'pulse') {
      ringClass = '';
      ringBgStyle = {
        background: `linear-gradient(135deg, ${fxPrimary}, ${fxSecondary})`,
        boxShadow: isContributor ? undefined : customGlow,
      };
      glowClass = isContributor ? 'shadow-[0_0_12px_rgba(239,68,68,0.68)]' : '';
      badgeTitle = 'Elite Plan · Beacon Pulse Ring';
    } else {
      // default
      ringClass = effectColor
        ? ''
        : 'bg-gradient-to-tr from-blue-900 via-blue-500 to-cyan-400';
      if (effectColor) {
        ringBgStyle = {
          background: `linear-gradient(135deg, ${fxPrimary}, ${fxSecondary})`,
          boxShadow: isContributor ? undefined : customGlow,
        };
      }
      glowClass = isContributor
        ? 'asan-elite-ring shadow-[0_0_12px_rgba(239,68,68,0.68)]'
        : 'asan-elite-ring';
      badgeTitle = isContributor
        ? 'Elite + Approved Contributor (Shine Ring + Red Glow)'
        : 'Elite Plan (Classic Shine Ring)';
    }
  } else if (isContributor && isPro) {
    if (effectColor) {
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
    if (effectColor) {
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
      {/* Orbital outer segmented SVG ring */}
      {showEliteRing && activeEliteEffects && cleanRingStyle === 'orbital' && (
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

      {/* Cosmic outer counter-rotating dual ring */}
      {showEliteRing && activeEliteEffects && cleanRingStyle === 'cosmic' && (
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

      {/* Beacon pulse expanding aura */}
      {showEliteRing && activeEliteEffects && cleanRingStyle === 'pulse' && (
        <span
          aria-hidden="true"
          style={{
            borderColor: fxSecondary,
            boxShadow: `0 0 12px ${fxPrimary}88`,
          }}
          className="pointer-events-none absolute -inset-[3px] rounded-full border-2 asan-ring-beacon"
        />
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
