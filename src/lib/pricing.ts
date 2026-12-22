export const PRO_MONTHLY_BASE = 475;
export const ELITE_MONTHLY_BASE = 725;
export const PLAN_PLATFORM_FEE = 25;
export const APP_PLATFORM_FEE = 8;
export const REPO_PLATFORM_FEE = 3;

export const PRO_MONTHLY_TOTAL = PRO_MONTHLY_BASE + PLAN_PLATFORM_FEE; // 500
export const PRO_ANNUAL_TOTAL = PRO_MONTHLY_BASE * 11 + PLAN_PLATFORM_FEE; // 5250
export const ELITE_MONTHLY_TOTAL = ELITE_MONTHLY_BASE + PLAN_PLATFORM_FEE; // 750
export const ELITE_ANNUAL_TOTAL = ELITE_MONTHLY_BASE * 11 + PLAN_PLATFORM_FEE; // 8000

export const INFINITE_POINTS_SENTINEL = 999999999;

export const CARD_FREE_ANIMATION_LIMIT = 2;
export const CARD_THIRD_ANIMATION_COST = 20;
export const CARD_EXTRA_SLOT_COST = 20;
export const CARD_MAX_ONGOING_SLOTS = 11;
export const CARD_MAX_ANIMATION_LIMIT = 15;

export type CardOngoingAnimationId =
  | 'glow'
  | 'shine'
  | 'float'
  | 'prism'
  | 'aurora'
  | 'shimmer'
  | 'tilt'
  | 'breathe'
  | 'corner-spark'
  | 'neon-trace'
  | 'glass-sheen';

export type CardEntranceEffectId =
  | 'enter-fade-rise'
  | 'enter-scale-pop'
  | 'enter-slide-left'
  | 'enter-flip-in'
  | 'enter-blur-focus';

export type CardExitEffectId =
  | 'exit-fade-drop'
  | 'exit-scale-shrink'
  | 'exit-slide-right'
  | 'exit-flip-out';

export type CardAnimationId =
  | CardOngoingAnimationId
  | CardEntranceEffectId
  | CardExitEffectId;

export const CARD_ANIMATION_OPTIONS: {
  id: CardOngoingAnimationId;
  name: string;
  tagline: string;
  description: string;
}[] = [
  {
    id: 'glow',
    name: 'Ambient Glow',
    tagline: 'Luminous Border Pulse',
    description: 'Continuous breathing border & soft outer aura glow tinted with your theme colors.',
  },
  {
    id: 'shine',
    name: 'Shine Sweep',
    tagline: 'Periodic Light Glint',
    description: 'Diagonal specular light beam sweeping smoothly across cards independently of glow.',
  },
  {
    id: 'float',
    name: 'Soft Levitate',
    tagline: 'Tactile Micro-Lift',
    description: 'Subtle buoyant elevation cadence on cards with crisp hover depth response.',
  },
  {
    id: 'prism',
    name: 'Chromatic Edge',
    tagline: 'Iridescent Rim Shimmer',
    description: 'Smoothly shifting two-tone primary/secondary edge highlight around active cards.',
  },
  {
    id: 'aurora',
    name: 'Corner Aura Bloom',
    tagline: 'Ambient Surface Wash',
    description: 'Gentle drifting radial color wash across card corners matched to your theme palette.',
  },
  {
    id: 'shimmer',
    name: 'Metallic Rim Sheen',
    tagline: 'Precision Satin Outline',
    description: 'Clean satin border highlight glaze orbiting subtly around card edges on focus.',
  },
  {
    id: 'tilt',
    name: '3D Kinetic Hover',
    tagline: 'Responsive Tactile Lift',
    description: 'Snappy 3D elevation spring with crisp layered depth when hovering over cards.',
  },
  {
    id: 'breathe',
    name: 'Soft Halo Pulse',
    tagline: 'Rhythmic Tint Cadence',
    description: 'Calm breathing surface luminance synced to your selected accent colors.',
  },
  {
    id: 'corner-spark',
    name: 'Dual Corner Accent',
    tagline: 'Architectural Brackets',
    description: 'Crisp illuminated corner highlights framing your active study cards.',
  },
  {
    id: 'neon-trace',
    name: 'Dual Edge Tracer',
    tagline: 'Crisp Perimeter Orbit',
    description: 'Clean hairline accent highlight gliding along top and bottom card borders.',
  },
  {
    id: 'glass-sheen',
    name: 'Frosted Ribbon Sheen',
    tagline: 'Translucent Gloss Edge',
    description: 'Subtle glassmorphism highlight band framing interactive cards.',
  },
];

export const CARD_ENTRANCE_EFFECT_OPTIONS: {
  id: CardEntranceEffectId;
  name: string;
  tagline: string;
  description: string;
}[] = [
  {
    id: 'enter-fade-rise',
    name: 'Fade & Rise',
    tagline: 'Smooth Vertical Entrance',
    description: 'Cards fade in gracefully and settle upward whenever opening a section or panel.',
  },
  {
    id: 'enter-scale-pop',
    name: 'Elastic Scale Pop',
    tagline: 'Crisp Focal Pop',
    description: 'Snappy micro-zoom entrance with controlled spring settle across cards.',
  },
  {
    id: 'enter-slide-left',
    name: 'Cascade Slide In',
    tagline: 'Leading Edge Glide',
    description: 'Cards sweep cleanly in from the side when navigating between views.',
  },
  {
    id: 'enter-flip-in',
    name: '3D Perspective Unfold',
    tagline: 'Tactile Card Reveal',
    description: 'Gentle 3D card unfold along the horizontal axis on mount.',
  },
  {
    id: 'enter-blur-focus',
    name: 'Optical Crisp Focus',
    tagline: 'Focal Lens Snap',
    description: 'Cards transition smoothly from soft defocus into sharp high-contrast clarity.',
  },
];

export const CARD_EXIT_EFFECT_OPTIONS: {
  id: CardExitEffectId;
  name: string;
  tagline: string;
  description: string;
}[] = [
  {
    id: 'exit-fade-drop',
    name: 'Fade & Drop',
    tagline: 'Gentle Dismiss Motion',
    description: 'Cards softly fade downward when transitioning away to another page.',
  },
  {
    id: 'exit-scale-shrink',
    name: 'Compact Shrink Out',
    tagline: 'Focal Recess Exit',
    description: 'Cards tuck cleanly inward before the view gateway switches.',
  },
  {
    id: 'exit-slide-right',
    name: 'Trailing Glide Out',
    tagline: 'Horizontal Dismiss',
    description: 'Cards glide smoothly toward the trailing edge on view exit.',
  },
  {
    id: 'exit-flip-out',
    name: '3D Fold Away',
    tagline: 'Perspective Close',
    description: 'Quick 3D perspective fold out as cards clear the viewport.',
  },
];

const VALID_CARD_ANIMATION_SET = new Set<string>([
  ...CARD_ANIMATION_OPTIONS.map((o) => o.id),
  ...CARD_ENTRANCE_EFFECT_OPTIONS.map((o) => o.id),
  ...CARD_EXIT_EFFECT_OPTIONS.map((o) => o.id),
]);

export function isCardEntranceId(id: string): boolean {
  return id.startsWith('enter-');
}

export function isCardExitId(id: string): boolean {
  return id.startsWith('exit-');
}

export function getOngoingCardAnimations(anims: string[]): CardOngoingAnimationId[] {
  return anims.filter(
    (id) => !isCardEntranceId(id) && !isCardExitId(id)
  ) as CardOngoingAnimationId[];
}

export function getUnlockedCardSlotLimit(
  cardThirdAnimUnlocked?: boolean | null,
  unlockedEffects?: string[] | null
): number {
  let limit = cardThirdAnimUnlocked ? 3 : CARD_FREE_ANIMATION_LIMIT;
  if (Array.isArray(unlockedEffects)) {
    for (const rawKey of unlockedEffects) {
      const k = String(rawKey || '').trim().toLowerCase();
      if (k === 'cardslot:unlimited' || k === 'cardslot:all') {
        return CARD_MAX_ONGOING_SLOTS;
      }
      if (k.startsWith('cardslot:')) {
        const n = Number(k.slice('cardslot:'.length));
        if (Number.isFinite(n) && n >= 3) {
          limit = Math.max(limit, Math.min(CARD_MAX_ONGOING_SLOTS, Math.round(n)));
        }
      }
    }
  }
  return limit;
}

export function getDefaultCardAnimations(plan?: string | null, role?: string | null): CardAnimationId[] {
  if (plan === 'elite') return ['glow', 'shine'];
  if (plan === 'pro' || role === 'admin' || role === 'super') return ['glow'];
  return [];
}

export function parseCardAnimations(
  raw: unknown,
  plan?: string | null,
  role?: string | null
): CardAnimationId[] {
  let list: unknown[] | null = null;
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) {
      return getDefaultCardAnimations(plan, role);
    }
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      return getDefaultCardAnimations(plan, role);
    }
  } else if (raw === null || raw === undefined) {
    return getDefaultCardAnimations(plan, role);
  }
  if (!list) return getDefaultCardAnimations(plan, role);
  const out: CardAnimationId[] = [];
  for (const item of list) {
    const id = String(item || '').trim().toLowerCase();
    if (VALID_CARD_ANIMATION_SET.has(id) && !out.includes(id as CardAnimationId)) {
      out.push(id as CardAnimationId);
      if (out.length >= CARD_MAX_ANIMATION_LIMIT) break;
    }
  }
  return out;
}

export const LOADING_CUSTOMIZATION_COST = 30;
export const BASIC_THEME_COLOR_COST = 5;
export const DEFAULT_LOADING_SCREEN_STYLE = 'tech-circles' as const;
export const DEFAULT_TRANSITION_EFFECT = 'gateway-zoom' as const;

export function loadingStyleEffectKey(styleId: string): string {
  return `style:${styleId.trim().toLowerCase()}`;
}

export function transitionEffectKey(effectId: string): string {
  return `fx:${effectId.trim().toLowerCase()}`;
}

export function cardSlotEffectKey(slotCount: number): string {
  return `cardslot:${Math.max(3, Math.min(CARD_MAX_ONGOING_SLOTS, Math.round(slotCount)))}`;
}

export function parseUnlockedLoadingEffects(raw: unknown): string[] {
  let list: unknown[] | null = null;
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      return [];
    }
  }
  if (!list) return [];
  const out: string[] = [];
  for (const item of list) {
    const key = String(item || '').trim().toLowerCase();
    if (
      (key.startsWith('style:') || key.startsWith('fx:') || key.startsWith('cardslot:')) &&
      !out.includes(key)
    ) {
      out.push(key);
    }
  }
  return out;
}

export function isLoadingStyleUnlocked(
  styleId: string,
  legacyUnlockedAll?: boolean | null,
  unlockedList?: string[] | null
): boolean {
  const clean = styleId.trim().toLowerCase();
  if (clean === 'tech-circles') return true;
  if (legacyUnlockedAll) return true;
  return Boolean(unlockedList?.includes(loadingStyleEffectKey(clean)));
}

export function isTransitionEffectUnlocked(
  effectId: string,
  legacyUnlockedAll?: boolean | null,
  unlockedList?: string[] | null
): boolean {
  const clean = effectId.trim().toLowerCase();
  if (clean === 'gateway-zoom' || clean === 'none') return true;
  if (legacyUnlockedAll) return true;
  return Boolean(unlockedList?.includes(transitionEffectKey(clean)));
}

export const LOADING_SCREEN_OPTIONS: {
  id: 'tech-circles' | 'quantum-lattice' | 'horizon-prism' | 'aurora-nebula' | 'minimal-crest';
  name: string;
  tagline: string;
  description: string;
  isDefault?: boolean;
}[] = [
  {
    id: 'tech-circles',
    name: 'Tech Circles Gateway',
    tagline: 'Concentric Orbital Rings',
    description: 'Default signature rotating concentric precision rings with glowing cyan/cobalt arc ticks.',
    isDefault: true,
  },
  {
    id: 'quantum-lattice',
    name: 'Quantum Lattice Matrix',
    tagline: 'Geometric Hex & Node Grid',
    description: 'Crystalline rotating hexagon core with counter-orbiting nodal satellites and phase grid.',
  },
  {
    id: 'horizon-prism',
    name: 'Horizon Prism Scanner',
    tagline: 'Telemetry Spectrum Sweep',
    description: 'Precision horizontal scanline reticle paired with dual vertical phase bars.',
  },
  {
    id: 'aurora-nebula',
    name: 'Aurora Starlight Halo',
    tagline: 'Soft Harmonic Eclipse',
    description: 'Flowing dual-tone radial solar halo with crisp focal core ring and gentle starlight shimmer.',
  },
  {
    id: 'minimal-crest',
    name: 'Executive Minimal Crest',
    tagline: 'Architectural Studio Emblem',
    description: 'Clean Swiss-precision chamfered diamond reticle with ultra-crisp sweep progress.',
  },
];

export const TRANSITION_EFFECT_OPTIONS: {
  id: 'gateway-zoom' | 'iris-warp' | 'depth-slide' | 'optical-focus' | 'none';
  name: string;
  tagline: string;
  description: string;
  isDefault?: boolean;
}[] = [
  {
    id: 'gateway-zoom',
    name: 'Gateway Zoom Portal',
    tagline: 'Zoom Out → Gateway → Zoom In',
    description: 'Current page zooms back to reveal the loading gateway, then opens and zooms into the destination.',
    isDefault: true,
  },
  {
    id: 'iris-warp',
    name: 'Iris Aperture Warp',
    tagline: 'Radial Portal Iris',
    description: 'Circular optical aperture contracts onto the gateway reticle and expands into the next view.',
  },
  {
    id: 'depth-slide',
    name: 'Depth Z-Parallax',
    tagline: '3D Stage Recess & Rise',
    description: 'Pages glide across depth planes around the central gateway portal with crisp inertia.',
  },
  {
    id: 'optical-focus',
    name: 'Optical Lens Dissolve',
    tagline: 'Soft Focal Shift',
    description: 'Smooth optical defocus into the illuminated gateway before snapping sharply into focus.',
  },
  {
    id: 'none',
    name: 'Instant Switch (Off)',
    tagline: 'Zero Transition Delay',
    description: 'Jump directly between pages without animated gateway transition pauses.',
  },
];

export const FX_COLOR_PRESETS: { label: string; primary: string; secondary: string }[] = [
  { label: 'Default Theme', primary: '', secondary: '' },
  { label: 'Aqua Pulse', primary: '#06b6d4', secondary: '#3b82f6' },
  { label: 'Royal Cobalt', primary: '#1e3a8a', secondary: '#6366f1' },
  { label: 'Emerald Neon', primary: '#10b981', secondary: '#06b6d4' },
  { label: 'Sunset Amber', primary: '#f59e0b', secondary: '#ec4899' },
  { label: 'Rose Violet', primary: '#ec4899', secondary: '#8b5cf6' },
  { label: 'Crimson Ruby', primary: '#e11d48', secondary: '#f97316' },
  { label: 'Violet Aurora', primary: '#7c3aed', secondary: '#06b6d4' },
  { label: 'Cyan Volt', primary: '#0284c7', secondary: '#22d3ee' },
  { label: 'Jade Botanical', primary: '#059669', secondary: '#84cc16' },
  { label: 'Coral Peach', primary: '#f43f5e', secondary: '#fbbf24' },
  { label: 'Indigo Midnight', primary: '#312e81', secondary: '#38bdf8' },
  { label: 'Magenta Plasma', primary: '#c026d3', secondary: '#6366f1' },
  { label: 'Arctic Glacier', primary: '#0ea5e9', secondary: '#94a3b8' },
  { label: 'Bronze Champagne', primary: '#b45309', secondary: '#eab308' },
  { label: 'Electric Lime', primary: '#65a30d', secondary: '#14b8a6' },
];

export const PROFILE_STATUS_OPTIONS: {
  id: 'studying' | 'focus' | 'exam' | 'available' | 'break';
  label: string;
}[] = [
  { id: 'studying', label: 'Studying' },
  { id: 'focus', label: 'Deep Focus' },
  { id: 'exam', label: 'Exam Prep' },
  { id: 'available', label: 'Available' },
  { id: 'break', label: 'On Break' },
];

export type CouponScope =
  | 'all'
  | 'all_plans'
  | 'pro_plan'
  | 'elite_plan'
  | 'apps_metered'
  | 'all_repository'
  | 'repository_rent'
  | 'repository_buy'
  | 'all_customization'
  | 'card_animations'
  | 'loading_effects';

export type PricingTargetScope =
  | 'pro_plan'
  | 'elite_plan'
  | 'apps_metered'
  | 'repository_rent'
  | 'repository_buy'
  | 'card_animations'
  | 'loading_effects';

export type CouponConditionType = 'none' | 'bogo' | 'min_spend' | 'min_units';

export interface CouponLike {
  id?: number;
  code: string;
  description?: string;
  scope: CouponScope | string;
  discountType: 'percent' | 'flat' | string;
  discountValue: number;
  maxUses?: number;
  usedCount?: number;
  expiresAt?: string;
  active?: boolean;
  isBroadcasted?: boolean;
  broadcastedAt?: string;
  conditionType?: CouponConditionType | string;
  conditionValue?: number;
  conditionNote?: string;
}

export interface PriceQuote {
  baseSubtotal: number;
  platformFee: number;
  tierDiscountPercent: number;
  tierDiscountAmount: number;
  couponDiscount: number;
  totalBeforeDiscount: number;
  finalCost: number;
  appliedCouponCode: string;
  bogoEligible?: boolean;
}

export function couponMatchesScope(
  couponScope: string,
  targetScope: PricingTargetScope
): boolean {
  const s = (couponScope || '').trim().toLowerCase();
  if (s === 'all') return true;
  if (s === 'all_plans') return targetScope === 'pro_plan' || targetScope === 'elite_plan';
  if (s === 'all_repository')
    return targetScope === 'repository_rent' || targetScope === 'repository_buy';
  if (s === 'all_customization')
    return targetScope === 'card_animations' || targetScope === 'loading_effects';
  return s === targetScope;
}

export function formatCouponConditionLabel(coupon: Partial<CouponLike> | null | undefined): string {
  if (!coupon) return '';
  const type = (coupon.conditionType || 'none').toLowerCase();
  const val = Math.max(0, Math.round(Number(coupon.conditionValue || 0)));
  if (type === 'bogo') {
    return coupon.conditionNote?.trim() || 'Buy 1 Get 1 Free';
  }
  if (type === 'min_spend' && val > 0) {
    return coupon.conditionNote?.trim() || `Min spend ${val} pts`;
  }
  if (type === 'min_units' && val > 0) {
    return coupon.conditionNote?.trim() || `Min ${val} unit(s)/hr(s)`;
  }
  return coupon.conditionNote?.trim() || '';
}

export function isCouponCurrentlyValid(
  coupon: CouponLike | null | undefined,
  targetScope: PricingTargetScope,
  contextOrNowMs?: number | { subtotal?: number; units?: number; nowMs?: number },
  maybeNowMs?: number
): { valid: boolean; reason?: string; bogoEligible?: boolean } {
  if (!coupon) return { valid: false, reason: 'Coupon not found.' };
  const ctx =
    typeof contextOrNowMs === 'number'
      ? { nowMs: contextOrNowMs }
      : { ...(contextOrNowMs || {}), ...(maybeNowMs ? { nowMs: maybeNowMs } : {}) };
  const nowMs = ctx.nowMs ?? Date.now();
  if (coupon.active === false) return { valid: false, reason: 'Coupon is inactive.' };
  if (coupon.expiresAt) {
    const expMs = new Date(coupon.expiresAt).getTime();
    if (Number.isFinite(expMs) && expMs <= nowMs) {
      return { valid: false, reason: 'Coupon has expired.' };
    }
  }
  const maxUses = Math.round(Number(coupon.maxUses || 0));
  const usedCount = Math.round(Number(coupon.usedCount || 0));
  if (maxUses > 0 && usedCount >= maxUses) {
    return { valid: false, reason: 'Coupon usage limit reached.' };
  }
  if (!couponMatchesScope(coupon.scope, targetScope)) {
    return { valid: false, reason: `Coupon does not apply to ${targetScope.replace(/_/g, ' ')}.` };
  }
  const condType = (coupon.conditionType || 'none').toLowerCase();
  const condVal = Math.max(0, Math.round(Number(coupon.conditionValue || 0)));
  if (condType === 'min_spend' && condVal > 0 && typeof ctx.subtotal === 'number') {
    if (ctx.subtotal < condVal) {
      return {
        valid: false,
        reason: `Coupon condition not met: requires minimum subtotal of ${condVal} points.`,
      };
    }
  }
  if (condType === 'min_units' && condVal > 0 && typeof ctx.units === 'number') {
    if (ctx.units < condVal) {
      return {
        valid: false,
        reason: `Coupon condition not met: requires minimum of ${condVal} units/hours.`,
      };
    }
  }
  if (condType === 'bogo' && targetScope !== 'card_animations' && targetScope !== 'loading_effects') {
    // Allow BOGO coupons on animations/effects explicitly; on plans/repo, still valid if scope matches explicitly
    const s = (coupon.scope || '').trim().toLowerCase();
    if (s !== targetScope && s !== 'all_customization' && s !== 'all') {
      return { valid: false, reason: 'Buy 1 Get 1 Free coupon applies to customization effects.' };
    }
  }
  return { valid: true, bogoEligible: condType === 'bogo' };
}

export function getTierDiscountPercent(effectivePlan: string, role: string): number {
  if (effectivePlan === 'elite') return 50;
  if (role === 'admin' || role === 'super') return 5;
  return 0;
}

export function calculatePlanQuote(params: {
  tier: 'pro' | 'elite';
  term: 'monthly' | 'annual';
  coupon?: CouponLike | null;
}): PriceQuote {
  const isAnnual = params.term === 'annual';
  const monthlyBase = params.tier === 'elite' ? ELITE_MONTHLY_BASE : PRO_MONTHLY_BASE;
  const baseSubtotal = isAnnual ? monthlyBase * 11 : monthlyBase;
  const platformFee = PLAN_PLATFORM_FEE;
  const totalBeforeDiscount = baseSubtotal + platformFee;

  // No Elite 50% or Admin 5% discount on Pro or Elite subscriptions.
  // Only valid Super Console coupons can discount plan pricing.
  const targetScope: PricingTargetScope = params.tier === 'elite' ? 'elite_plan' : 'pro_plan';
  let couponDiscount = 0;
  let appliedCouponCode = '';
  let bogoEligible = false;

  const chk = params.coupon
    ? isCouponCurrentlyValid(params.coupon, targetScope, {
        subtotal: totalBeforeDiscount,
        units: isAnnual ? 12 : 1,
      })
    : { valid: false };

  if (params.coupon && chk.valid) {
    appliedCouponCode = params.coupon.code.toUpperCase();
    bogoEligible = Boolean(chk.bogoEligible);
    const val = Math.max(0, Math.round(Number(params.coupon.discountValue) || 0));
    if (params.coupon.discountType === 'percent') {
      const pct = Math.max(0, Math.min(100, val));
      couponDiscount = Math.min(baseSubtotal, Math.round((baseSubtotal * pct) / 100));
    } else {
      couponDiscount = Math.min(totalBeforeDiscount, val);
    }
  }

  const finalCost = Math.max(0, Math.round(totalBeforeDiscount - couponDiscount));
  return {
    baseSubtotal,
    platformFee,
    tierDiscountPercent: 0,
    tierDiscountAmount: 0,
    couponDiscount,
    totalBeforeDiscount,
    finalCost,
    appliedCouponCode,
    bogoEligible,
  };
}

export function calculateRepoOrAppQuote(params: {
  targetScope: 'apps_metered' | 'repository_rent' | 'repository_buy';
  baseSubtotal: number;
  effectivePlan: string;
  role: string;
  coupon?: CouponLike | null;
  units?: number;
}): PriceQuote {
  const baseSubtotal = Math.max(0, Math.round(params.baseSubtotal || 0));
  const platformFee =
    params.targetScope === 'apps_metered' ? APP_PLATFORM_FEE : REPO_PLATFORM_FEE;
  const totalBeforeDiscount = baseSubtotal + platformFee;

  const tierDiscountPercent = getTierDiscountPercent(params.effectivePlan, params.role);
  const tierDiscountAmount =
    tierDiscountPercent > 0
      ? Math.min(baseSubtotal, Math.round((baseSubtotal * tierDiscountPercent) / 100))
      : 0;

  const afterTierBase = Math.max(0, baseSubtotal - tierDiscountAmount);
  let couponDiscount = 0;
  let appliedCouponCode = '';
  let bogoEligible = false;

  const chk = params.coupon
    ? isCouponCurrentlyValid(params.coupon, params.targetScope, {
        subtotal: afterTierBase + platformFee,
        units: params.units ?? 1,
      })
    : { valid: false };

  if (params.coupon && chk.valid) {
    appliedCouponCode = params.coupon.code.toUpperCase();
    bogoEligible = Boolean(chk.bogoEligible);
    const val = Math.max(0, Math.round(Number(params.coupon.discountValue) || 0));
    if (params.coupon.discountType === 'percent') {
      const pct = Math.max(0, Math.min(100, val));
      couponDiscount = Math.min(afterTierBase, Math.round((afterTierBase * pct) / 100));
    } else {
      couponDiscount = Math.min(afterTierBase + platformFee, val);
    }
  }

  const finalCost = Math.max(
    0,
    Math.round(afterTierBase + platformFee - couponDiscount)
  );

  return {
    baseSubtotal,
    platformFee,
    tierDiscountPercent,
    tierDiscountAmount,
    couponDiscount,
    totalBeforeDiscount,
    finalCost,
    appliedCouponCode,
    bogoEligible,
  };
}

export function calculateCustomizationQuote(params: {
  targetScope: 'card_animations' | 'loading_effects';
  baseCost: number;
  coupon?: CouponLike | null;
}): PriceQuote {
  const baseSubtotal = Math.max(0, Math.round(params.baseCost || 0));
  const platformFee = 0;
  const totalBeforeDiscount = baseSubtotal;
  let couponDiscount = 0;
  let appliedCouponCode = '';
  let bogoEligible = false;

  const chk = params.coupon
    ? isCouponCurrentlyValid(params.coupon, params.targetScope, {
        subtotal: baseSubtotal,
        units: 1,
      })
    : { valid: false };

  if (params.coupon && chk.valid) {
    appliedCouponCode = params.coupon.code.toUpperCase();
    bogoEligible = Boolean(chk.bogoEligible);
    const val = Math.max(0, Math.round(Number(params.coupon.discountValue) || 0));
    if (params.coupon.discountType === 'percent') {
      const pct = Math.max(0, Math.min(100, val));
      couponDiscount = Math.min(baseSubtotal, Math.round((baseSubtotal * pct) / 100));
    } else {
      couponDiscount = Math.min(baseSubtotal, val);
    }
  }

  return {
    baseSubtotal,
    platformFee,
    tierDiscountPercent: 0,
    tierDiscountAmount: 0,
    couponDiscount,
    totalBeforeDiscount,
    finalCost: Math.max(0, baseSubtotal - couponDiscount),
    appliedCouponCode,
    bogoEligible,
  };
}

export function calculateCancellationRefund(params: {
  pointsPaid: number;
  platformFee: number;
  noRefund?: boolean;
  startedAt: string;
  expiresAt: string;
  purchaseType?: 'timed' | 'non_timed';
}) {
  const pointsPaid = Math.max(0, Math.round(params.pointsPaid || 0));
  const platformFee = Math.max(0, Math.round(params.platformFee || 0));
  if (params.noRefund || pointsPaid <= 0) {
    return {
      refundBasis: params.noRefund ? ('no_refund_admin_gift' as const) : ('time_remaining_minus_5' as const),
      planTerm: params.expiresAt ? 'monthly' : 'timed',
      pointsPaid,
      platformFeeExcluded: platformFee,
      refundableBase: 0,
      remainingPercent: 0,
      remainingDays: 0,
      totalDays: 0,
      requestedRefundPoints: 0,
    };
  }

  const refundableBase = Math.max(0, pointsPaid - platformFee);
  const nowMs = Date.now();
  const hasExpiry = Boolean(params.expiresAt && !Number.isNaN(new Date(params.expiresAt).getTime()));
  const isNonTimed = params.purchaseType === 'non_timed';

  if (isNonTimed) {
    const requestedRefundPoints = Math.max(0, Math.round(refundableBase * 0.6));
    return {
      refundBasis: 'flat_60_percent' as const,
      planTerm: 'non_timed',
      pointsPaid,
      platformFeeExcluded: platformFee,
      refundableBase,
      remainingPercent: 100,
      remainingDays: 0,
      totalDays: 0,
      requestedRefundPoints,
    };
  }

  if (!hasExpiry) {
    return {
      refundBasis: 'time_remaining_minus_5' as const,
      planTerm: 'timed',
      pointsPaid,
      platformFeeExcluded: platformFee,
      refundableBase,
      remainingPercent: 0,
      remainingDays: 0,
      totalDays: 0,
      requestedRefundPoints: 0,
    };
  }

  const endMs = new Date(params.expiresAt).getTime();
  const startMsRaw = params.startedAt ? new Date(params.startedAt).getTime() : NaN;
  const fallbackSpanMs = 30 * 24 * 60 * 60 * 1000;
  const startMs = Number.isFinite(startMsRaw) && startMsRaw < endMs ? startMsRaw : endMs - fallbackSpanMs;
  const totalMs = Math.max(60 * 1000, endMs - startMs);
  const remainingMs = Math.max(0, endMs - nowMs);
  const remainingFraction = Math.min(1, remainingMs / totalMs);
  const remainingPercent = Math.round(remainingFraction * 100);
  const refundableFraction = Math.max(0, remainingFraction - 0.05);
  const requestedRefundPoints = Math.max(0, Math.round(refundableBase * refundableFraction));
  const totalDays = Math.max(1, Math.round(totalMs / (24 * 60 * 60 * 1000)));
  const remainingDays = Math.max(0, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
  const planTerm = totalDays >= 180 ? 'annual' : 'monthly';

  return {
    refundBasis: 'time_remaining_minus_5' as const,
    planTerm,
    pointsPaid,
    platformFeeExcluded: platformFee,
    refundableBase,
    remainingPercent,
    remainingDays,
    totalDays,
    requestedRefundPoints,
  };
}
