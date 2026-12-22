import type { FlipCardContentMode } from '../types';

export interface FlipCardItem {
  id: string;
  backBg: string;
  backFg: string;
  label: string;
  subLabel?: string;
}

export const FLIP_CARD_MODE_META: Array<{
  id: FlipCardContentMode;
  label: string;
  description: string;
}> = [
  { id: 'colors', label: 'Random Colors', description: 'Pure solid color tiles revealed on every flipped square (no hex text).' },
  { id: 'emojis', label: 'Random Emojis', description: 'Expressive study, science, and spark emojis behind every tile.' },
  { id: 'numbers', label: 'Random Numbers', description: 'Two-digit numeric tokens (00–99) revealed on colored tiles.' },
  { id: 'chars', label: 'Random Chars & Symbols', description: 'Mathematical and symbolic glyphs (Δ, π, Σ, λ, ★, ∞).' },
  { id: 'binary', label: 'Random Binary Digit', description: 'Crisp 0 and 1 binary state squares on high-contrast tiles.' },
  { id: 'letters', label: 'Random Letters', description: 'Bold A–Z alphabet tiles across dynamic accent cards.' },
  { id: 'alphanumeric', label: 'Random Alphanumeric', description: 'Mixed letter + digit codes (e.g., A7, K4, Z9) on colored backs.' },
  { id: 'playing-cards', label: 'Random Playing Cards', description: 'Classic ♠ ♥ ♦ ♣ playing card ranks on colored card faces.' },
];

const VIVID_CARD_PALETTE: Array<{ bg: string; fg: string }> = [
  { bg: '#2563EB', fg: '#FFFFFF' },
  { bg: '#0EA5E9', fg: '#FFFFFF' },
  { bg: '#10B981', fg: '#FFFFFF' },
  { bg: '#F59E0B', fg: '#0F172A' },
  { bg: '#8B5CF6', fg: '#FFFFFF' },
  { bg: '#EC4899', fg: '#FFFFFF' },
  { bg: '#14B8A6', fg: '#FFFFFF' },
  { bg: '#EF4444', fg: '#FFFFFF' },
  { bg: '#6366F1', fg: '#FFFFFF' },
  { bg: '#84CC16', fg: '#0F172A' },
  { bg: '#F97316', fg: '#FFFFFF' },
  { bg: '#06B6D4', fg: '#FFFFFF' },
  { bg: '#E11D48', fg: '#FFFFFF' },
  { bg: '#22C55E', fg: '#0F172A' },
];

const EMOJI_POOL = [
  '⚛️', '🧪', '🧬', '📐', '🔭', '🚀', '⚡', '🔥', '✨', '🧠', '🎯', '📚',
  '🔬', '🌌', '💎', '🛰️', '🏆', '♟️', '💡', '🌟',
];

const CHAR_POOL = [
  'Δ', 'π', 'Σ', 'Ω', 'λ', 'θ', '∞', '√', '∫', '∂', '★', '✦', '#', '@', '%', '&', '≈', '≠',
];

const LETTERS_POOL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const DIGITS_POOL = '0123456789'.split('');
const SUITS = [
  { symbol: '♠', bg: '#1E293B', fg: '#F8FAFC' },
  { symbol: '♥', bg: '#DC2626', fg: '#FFFFFF' },
  { symbol: '♦', bg: '#E11D48', fg: '#FFFFFF' },
  { symbol: '♣', bg: '#0F766E', fg: '#FFFFFF' },
];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function normalizeFlipCardContentMode(raw?: string): FlipCardContentMode {
  const val = String(raw || '').toLowerCase().trim();
  const valid = FLIP_CARD_MODE_META.find((m) => m.id === val);
  return valid ? valid.id : 'colors';
}

function randomPick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateFlipCardItem(
  mode: FlipCardContentMode,
  index: number,
  zone: string
): FlipCardItem {
  const palette = VIVID_CARD_PALETTE[Math.floor(Math.random() * VIVID_CARD_PALETTE.length)];
  const id = `${zone}-${index}-${Math.random().toString(36).slice(2, 7)}`;

  switch (mode) {
    case 'colors':
      return {
        id,
        backBg: palette.bg,
        backFg: palette.fg,
        label: '',
      };
    case 'emojis':
      return {
        id,
        backBg: palette.bg,
        backFg: palette.fg,
        label: randomPick(EMOJI_POOL),
      };
    case 'numbers': {
      const n = String(Math.floor(Math.random() * 100)).padStart(2, '0');
      return {
        id,
        backBg: palette.bg,
        backFg: palette.fg,
        label: n,
      };
    }
    case 'chars':
      return {
        id,
        backBg: palette.bg,
        backFg: palette.fg,
        label: randomPick(CHAR_POOL),
      };
    case 'binary': {
      const bit = Math.random() < 0.5 ? '0' : '1';
      return {
        id,
        backBg: bit === '1' ? '#2563EB' : '#0F172A',
        backFg: bit === '1' ? '#FFFFFF' : '#38BDF8',
        label: bit,
      };
    }
    case 'letters':
      return {
        id,
        backBg: palette.bg,
        backFg: palette.fg,
        label: randomPick(LETTERS_POOL),
      };
    case 'alphanumeric': {
      const code = `${randomPick(LETTERS_POOL)}${randomPick(DIGITS_POOL)}`;
      return {
        id,
        backBg: palette.bg,
        backFg: palette.fg,
        label: code,
      };
    }
    case 'playing-cards': {
      const suit = randomPick(SUITS);
      const rank = randomPick(RANKS);
      return {
        id,
        backBg: suit.bg,
        backFg: suit.fg,
        label: `${rank}`,
        subLabel: suit.symbol,
      };
    }
  }
}

export function generateFlipCardPool(
  mode: FlipCardContentMode,
  count = 420
): FlipCardItem[] {
  return Array.from({ length: count }, (_, idx) =>
    generateFlipCardItem(mode, idx, 'tile')
  );
}

export function generateFlipCardDeck(
  mode: FlipCardContentMode,
  countPerSide = 6
): { left: FlipCardItem[]; right: FlipCardItem[] } {
  return {
    left: Array.from({ length: countPerSide }, (_, idx) =>
      generateFlipCardItem(mode, idx, 'left')
    ),
    right: Array.from({ length: countPerSide }, (_, idx) =>
      generateFlipCardItem(mode, idx, 'right')
    ),
  };
}
