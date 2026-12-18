import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CornerDownLeft, Delete, Keyboard, Space, X } from 'lucide-react';
import { GREEK_SYMBOL_DEFS, type GreekSymbolDef } from '../engine/greekSymbols';

type KeyboardTab = 'math' | 'greek' | 'english' | 'chem-vec';
type ScriptMode = 'normal' | 'super' | 'sub';
type SubStyle = 'underscore' | 'unicode';

const SUP_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '(': '⁽',
  ')': '⁾',
  a: 'ᵃ',
  b: 'ᵇ',
  c: 'ᶜ',
  d: 'ᵈ',
  e: 'ᵉ',
  f: 'ᶠ',
  g: 'ᵍ',
  h: 'ʰ',
  i: 'ⁱ',
  j: 'ʲ',
  k: 'ᵏ',
  l: 'ˡ',
  m: 'ᵐ',
  n: 'ⁿ',
  o: 'ᵒ',
  p: 'ᵖ',
  r: 'ʳ',
  s: 'ˢ',
  t: 'ᵗ',
  u: 'ᵘ',
  v: 'ᵛ',
  w: 'ʷ',
  x: 'ˣ',
  y: 'ʸ',
  z: 'ᶻ',
};

const SUB_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  a: 'ₐ',
  e: 'ₑ',
  h: 'ₕ',
  i: 'ᵢ',
  j: 'ⱼ',
  k: 'ₖ',
  l: 'ₗ',
  m: 'ₘ',
  n: 'ₙ',
  o: 'ₒ',
  p: 'ₚ',
  r: 'ᵣ',
  s: 'ₛ',
  t: 'ₜ',
  u: 'ᵤ',
  v: 'ᵥ',
  x: 'ₓ',
};

interface KeyDef {
  label: string;
  insert: string;
  caretBack?: number;
  tone?: 'cyan' | 'emerald' | 'amber' | 'neutral';
  bypassScript?: boolean;
}

const MATH_ROWS: KeyDef[][] = [
  [
    { label: '7', insert: '7' },
    { label: '8', insert: '8' },
    { label: '9', insert: '9' },
    { label: '÷', insert: '/' },
    { label: '×', insert: '*' },
    { label: '−', insert: '-' },
    { label: '+', insert: '+' },
    { label: '=', insert: ' = ', tone: 'cyan', bypassScript: true },
    { label: ',', insert: ', ', tone: 'cyan', bypassScript: true },
    { label: '_', insert: '_', bypassScript: true },
  ],
  [
    { label: '4', insert: '4' },
    { label: '5', insert: '5' },
    { label: '6', insert: '6' },
    { label: '(', insert: '(' },
    { label: ')', insert: ')' },
    { label: '^', insert: '^', bypassScript: true },
    { label: 'x²', insert: '²', bypassScript: true },
    { label: 'x³', insert: '³', bypassScript: true },
    { label: '√()', insert: 'sqrt()', caretBack: 1, bypassScript: true },
    { label: '|x|', insert: 'abs()', caretBack: 1, bypassScript: true },
  ],
  [
    { label: '1', insert: '1' },
    { label: '2', insert: '2' },
    { label: '3', insert: '3' },
    { label: '0', insert: '0' },
    { label: '.', insert: '.' },
    { label: 'π', insert: 'π', tone: 'emerald', bypassScript: true },
    { label: 'e', insert: 'e' },
    { label: 'i', insert: 'i' },
    { label: 't', insert: 't' },
    { label: 'x', insert: 'x' },
  ],
  [
    { label: 'sin()', insert: 'sin()', caretBack: 1, bypassScript: true },
    { label: 'cos()', insert: 'cos()', caretBack: 1, bypassScript: true },
    { label: 'tan()', insert: 'tan()', caretBack: 1, bypassScript: true },
    { label: 'asin()', insert: 'asin()', caretBack: 1, bypassScript: true },
    { label: 'ln()', insert: 'ln()', caretBack: 1, bypassScript: true },
    { label: 'log()', insert: 'log()', caretBack: 1, bypassScript: true },
    { label: 'exp()', insert: 'exp()', caretBack: 1, bypassScript: true },
    { label: 'd/dt', insert: 'd()/dt', caretBack: 4, tone: 'amber', bypassScript: true },
    { label: 'd/dx', insert: 'd()/dx', caretBack: 4, tone: 'amber', bypassScript: true },
    { label: '∫', insert: 'int(, t)', caretBack: 4, tone: 'amber', bypassScript: true },
  ],
];

const CHEM_VEC_ROWS: KeyDef[][] = [
  [
    { label: '→', insert: ' -> ', tone: 'emerald', bypassScript: true },
    { label: '⇌', insert: ' <=> ', tone: 'emerald', bypassScript: true },
    { label: '(g)', insert: '(g)', bypassScript: true },
    { label: '(aq)', insert: '(aq)', bypassScript: true },
    { label: '(l)', insert: '(l)', bypassScript: true },
    { label: '(s)', insert: '(s)', bypassScript: true },
    { label: '⁺', insert: '⁺', bypassScript: true },
    { label: '⁻', insert: '⁻', bypassScript: true },
    { label: '²⁺', insert: '²⁺', bypassScript: true },
    { label: '³⁺', insert: '³⁺', bypassScript: true },
  ],
  [
    { label: '²⁻', insert: '²⁻', bypassScript: true },
    { label: '³⁻', insert: '³⁻', bypassScript: true },
    { label: 'H⁺', insert: 'H+(aq)', bypassScript: true },
    { label: 'OH⁻', insert: 'OH-(aq)', bypassScript: true },
    { label: 'H₂O', insert: 'H2O(l)', bypassScript: true },
    { label: 'MnO₄⁻', insert: 'MnO4-(aq)', bypassScript: true },
    { label: 'Cr₂O₇²⁻', insert: 'Cr2O7^2-(aq)', bypassScript: true },
    { label: 'SO₄²⁻', insert: 'SO4^2-(aq)', bypassScript: true },
    { label: 'NH₃', insert: 'NH3(g)', bypassScript: true },
    { label: 'CO₂', insert: 'CO2(g)', bypassScript: true },
  ],
  [
    { label: 'i', insert: 'x̂', bypassScript: true },
    { label: 'j', insert: 'ŷ', bypassScript: true },
    { label: 'k', insert: 'ẑ', bypassScript: true },
    { label: '_1', insert: '_1', bypassScript: true },
    { label: '_2', insert: '_2', bypassScript: true },
    { label: '_3', insert: '_3', bypassScript: true },
    { label: '_ab', insert: '_ab', bypassScript: true },
    { label: '_cm', insert: '_cm', bypassScript: true },
    { label: '_max', insert: '_max', bypassScript: true },
    { label: '_0', insert: '_0', bypassScript: true },
  ],
];

const QWERTY_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', '='],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/'],
];

function convertToSuperscript(raw: string): string {
  const chars = raw.split('');
  if (chars.every((c) => SUP_MAP[c.toLowerCase()])) {
    return chars.map((c) => SUP_MAP[c.toLowerCase()]).join('');
  }
  return `^${raw}`;
}

function convertToSubscript(raw: string, style: SubStyle, beforeCaret: string): string {
  if (style === 'unicode') {
    return raw
      .split('')
      .map((c) => SUB_MAP[c.toLowerCase()] || c)
      .join('');
  }
  const hasTokenBefore = /[a-zA-Z0-9α-ωΑ-Ω]$/.test(beforeCaret) && !/_[a-zA-Z0-9]*$/.test(beforeCaret);
  return hasTokenBefore ? `_${raw}` : raw;
}

function setNativeInputValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  nextVal: string,
  caretPos: number
) {
  const proto =
    el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  descriptor?.set?.call(el, nextVal);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  requestAnimationFrame(() => {
    try {
      el.focus();
      el.setSelectionRange(caretPos, caretPos);
    } catch {
      // ignore non-selectable inputs
    }
  });
}

export const VirtualKeyboard: React.FC<{ defaultTargetId?: string }> = ({
  defaultTargetId = 'ues-input-params',
}) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<KeyboardTab>('math');
  const [scriptMode, setScriptMode] = useState<ScriptMode>('normal');
  const [subStyle, setSubStyle] = useState<SubStyle>('underscore');
  const [greekMode, setGreekMode] = useState<'symbol' | 'ascii'>('symbol');
  const [shift, setShift] = useState(false);
  const [activeGreek, setActiveGreek] = useState<GreekSymbolDef>(GREEK_SYMBOL_DEFS[0]);
  const [targetLabel, setTargetLabel] = useState('Input Parameters');
  const lastTargetRef = React.useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const t = e.target;
      if (t instanceof HTMLTextAreaElement) {
        lastTargetRef.current = t;
        setTargetLabel(t.getAttribute('aria-label') || t.placeholder?.slice(0, 26) || 'Text Box');
      } else if (t instanceof HTMLInputElement) {
        if (['checkbox', 'radio', 'range', 'button', 'submit', 'file', 'color'].includes(t.type)) {
          return;
        }
        lastTargetRef.current = t;
        setTargetLabel(t.getAttribute('aria-label') || t.placeholder?.slice(0, 26) || 'Input Field');
      }
    };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, []);

  const getTarget = (): HTMLInputElement | HTMLTextAreaElement | null => {
    if (lastTargetRef.current && document.body.contains(lastTargetRef.current)) {
      return lastTargetRef.current;
    }
    const fallback = document.getElementById(defaultTargetId);
    if (fallback instanceof HTMLInputElement || fallback instanceof HTMLTextAreaElement) {
      return fallback;
    }
    return null;
  };

  const insertText = (raw: string, caretBack = 0, bypassScript = false) => {
    const el = getTarget();
    if (!el) return;
    const val = el.value ?? '';
    const start = el.selectionStart ?? val.length;
    const end = el.selectionEnd ?? val.length;
    const before = val.slice(0, start);
    const after = val.slice(end);

    let text = raw;
    if (!bypassScript) {
      if (scriptMode === 'super') text = convertToSuperscript(raw);
      else if (scriptMode === 'sub') text = convertToSubscript(raw, subStyle, before);
    }

    const nextVal = `${before}${text}${after}`;
    const caret = Math.max(0, start + text.length - caretBack);
    setNativeInputValue(el, nextVal, caret);
  };

  const handleScriptModeClick = (mode: ScriptMode) => {
    const el = getTarget();
    if (el && mode !== 'normal') {
      const start = el.selectionStart ?? 0;
      const end = el.selectionEnd ?? 0;
      if (end > start) {
        const selected = el.value.slice(start, end);
        const before = el.value.slice(0, start);
        const after = el.value.slice(end);
        const converted =
          mode === 'super'
            ? convertToSuperscript(selected)
            : convertToSubscript(selected, subStyle, before);
        setNativeInputValue(el, `${before}${converted}${after}`, start + converted.length);
        return;
      }
    }
    setScriptMode((prev) => (prev === mode ? 'normal' : mode));
  };

  const moveCaret = (delta: number) => {
    const el = getTarget();
    if (!el) return;
    const pos = Math.max(0, Math.min(el.value.length, (el.selectionStart ?? el.value.length) + delta));
    el.focus();
    try {
      el.setSelectionRange(pos, pos);
    } catch {
      // ignore
    }
  };

  const handleBackspace = () => {
    const el = getTarget();
    if (!el) return;
    const val = el.value ?? '';
    const start = el.selectionStart ?? val.length;
    const end = el.selectionEnd ?? val.length;
    if (end > start) {
      setNativeInputValue(el, val.slice(0, start) + val.slice(end), start);
    } else if (start > 0) {
      setNativeInputValue(el, val.slice(0, start - 1) + val.slice(start), start - 1);
    }
  };

  const handleClear = () => {
    const el = getTarget();
    if (!el) return;
    setNativeInputValue(el, '', 0);
  };

  const handleEnter = () => {
    const el = getTarget();
    if (!el) return;
    if (el.form && typeof el.form.requestSubmit === 'function') {
      el.form.requestSubmit();
      return;
    }
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  };

  if (!open) {
    return (
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-md border border-cyan-500/45 bg-[#111827]/95 hover:bg-[#182235] px-3.5 py-2 text-xs font-semibold text-cyan-200 shadow-xl backdrop-blur-sm whitespace-nowrap"
      >
        <Keyboard className="w-4 h-4 text-cyan-400" />
        On-Screen Keyboard (xⁿ · xₙ · α)
      </button>
    );
  }

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 p-2 sm:p-3 pointer-events-none">
      <div
        onMouseDown={(e) => e.preventDefault()}
        className="pointer-events-auto max-w-[1040px] mx-auto rounded-xl border border-slate-700 bg-[#0D1320]/98 backdrop-blur-md shadow-2xl p-3 space-y-2.5"
      >
        {/* Top Control Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['math', 'Math & Calc'],
                ['greek', 'Greek (α–Ω)'],
                ['english', 'English (QWERTY)'],
                ['chem-vec', 'Chem & Vectors'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setTab(id)}
                className={`px-2.5 py-1 text-xs font-medium rounded border whitespace-nowrap ${
                  tab === id
                    ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-[#090D16] text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-400 mr-1 hidden sm:inline">
              Target: <strong className="text-slate-200">{targetLabel}</strong>
            </span>
            {(
              [
                ['normal', 'Normal'],
                ['super', 'xⁿ Super'],
                ['sub', 'xₙ Sub'],
              ] as const
            ).map(([m, lbl]) => (
              <button
                key={m}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleScriptModeClick(m)}
                className={`px-2 py-1 text-[11px] font-semibold rounded border whitespace-nowrap ${
                  scriptMode === m
                    ? 'border-purple-400 bg-purple-500/20 text-purple-200'
                    : 'border-slate-800 bg-[#090D16] text-slate-400 hover:text-slate-200'
                }`}
              >
                {lbl}
              </button>
            ))}
            {scriptMode === 'sub' && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setSubStyle((s) => (s === 'underscore' ? 'unicode' : 'underscore'))}
                className="px-2 py-1 text-[10px] font-mono rounded border border-slate-700 bg-[#090D16] text-emerald-300"
              >
                {subStyle === 'underscore' ? 'v_ab / v_1' : 'v₁ / H₂O'}
              </button>
            )}
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setOpen(false)}
              aria-label="Hide on-screen keyboard"
              className="p-1.5 rounded border border-slate-800 bg-[#090D16] text-slate-400 hover:text-slate-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Quick Exp & Compare Sub Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#090D16] border border-slate-800/80 rounded px-2.5 py-1.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-slate-500 mr-1">Exp:</span>
            {[
              ['x²', '²'],
              ['x³', '³'],
              ['x⁻¹', '⁻¹'],
              ['x⁻²', '⁻²'],
              ['xⁿ', 'ⁿ'],
              ['10⁻³', '10⁻³'],
              ['10⁶', '10⁶'],
            ].map(([lbl, ins]) => (
              <button
                key={lbl}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertText(ins, 0, true)}
                className="px-1.5 py-0.5 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-mono"
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-slate-500 mr-1">Sub:</span>
            {[
              [subStyle === 'underscore' ? '_1' : '₁', subStyle === 'underscore' ? '_1' : '₁'],
              [subStyle === 'underscore' ? '_2' : '₂', subStyle === 'underscore' ? '_2' : '₂'],
              [subStyle === 'underscore' ? '_3' : '₃', subStyle === 'underscore' ? '_3' : '₃'],
              [subStyle === 'underscore' ? '_0' : '₀', subStyle === 'underscore' ? '_0' : '₀'],
              ['_ab', '_ab'],
              [subStyle === 'underscore' ? '_i' : 'ᵢ', subStyle === 'underscore' ? '_i' : 'ᵢ'],
              ['_f', '_f'],
            ].map(([lbl, ins]) => (
              <button
                key={lbl}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertText(ins, 0, true)}
                className="px-1.5 py-0.5 rounded bg-slate-800/80 hover:bg-slate-700 text-cyan-200 font-mono"
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* Main Keys Area */}
        {tab === 'math' && (
          <div className="space-y-1.5">
            {MATH_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="grid grid-cols-10 gap-1">
                {row.map((k) => (
                  <button
                    key={k.label}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => insertText(k.insert, k.caretBack || 0, Boolean(k.bypassScript))}
                    className={`py-2 rounded border text-xs font-mono font-medium transition-colors ${
                      k.tone === 'cyan'
                        ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20'
                        : k.tone === 'emerald'
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                          : k.tone === 'amber'
                            ? 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                            : 'border-slate-800 bg-[#111827] text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {k.label}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}

        {tab === 'greek' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[#090D16] border border-slate-800 rounded px-2.5 py-1.5">
              <div className="text-slate-300 truncate">
                <span className="text-cyan-300 font-mono font-bold mr-1.5">{activeGreek.symbol}</span>
                <span className="text-slate-400">({activeGreek.ascii}):</span>{' '}
                <span>{activeGreek.jeeMeanings.map((m) => m.meaning).join(' · ')}</span>
              </div>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setGreekMode((m) => (m === 'symbol' ? 'ascii' : 'symbol'))}
                className="px-2 py-0.5 rounded border border-slate-700 bg-slate-800 text-cyan-200 shrink-0"
              >
                Insert: {greekMode === 'symbol' ? 'Symbol (θ)' : 'Name (theta)'}
              </button>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1">
              {GREEK_SYMBOL_DEFS.map((g) => (
                <button
                  key={g.ascii}
                  type="button"
                  onMouseEnter={() => setActiveGreek(g)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setActiveGreek(g);
                    insertText(greekMode === 'symbol' ? g.symbol : g.ascii, 0, true);
                  }}
                  title={`${g.symbol} (${g.ascii}) — ${g.shortMeaning}`}
                  className="py-1.5 px-1 rounded border border-slate-800 bg-[#111827] hover:border-cyan-500/50 hover:bg-slate-800 flex flex-col items-center leading-tight"
                >
                  <span className="text-sm font-mono text-cyan-200">{g.symbol}</span>
                  <span className="text-[9px] text-slate-400 truncate max-w-full">{g.ascii}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'english' && (
          <div className="space-y-1.5">
            {QWERTY_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="grid grid-cols-10 gap-1">
                {row.map((ch) => {
                  const val = shift && /^[a-z]$/.test(ch) ? ch.toUpperCase() : ch;
                  return (
                    <button
                      key={ch}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => insertText(val)}
                      className="py-2 rounded border border-slate-800 bg-[#111827] hover:bg-slate-800 text-xs font-mono text-slate-200"
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
            ))}
            <div className="flex gap-1.5">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setShift((s) => !s)}
                className={`px-3 py-1.5 rounded border text-xs font-semibold ${
                  shift
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-800 bg-[#111827] text-slate-300'
                }`}
              >
                Shift {shift ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertText('(', 0)}
                className="px-3 py-1.5 rounded border border-slate-800 bg-[#111827] text-xs font-mono text-slate-200"
              >
                (
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertText(')', 0)}
                className="px-3 py-1.5 rounded border border-slate-800 bg-[#111827] text-xs font-mono text-slate-200"
              >
                )
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertText('[', 0)}
                className="px-3 py-1.5 rounded border border-slate-800 bg-[#111827] text-xs font-mono text-slate-200"
              >
                [
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertText(']', 0)}
                className="px-3 py-1.5 rounded border border-slate-800 bg-[#111827] text-xs font-mono text-slate-200"
              >
                ]
              </button>
            </div>
          </div>
        )}

        {tab === 'chem-vec' && (
          <div className="space-y-1.5">
            {CHEM_VEC_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="grid grid-cols-5 sm:grid-cols-10 gap-1">
                {row.map((k) => (
                  <button
                    key={k.label}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => insertText(k.insert, 0, true)}
                    className={`py-2 rounded border text-xs font-mono transition-colors ${
                      k.tone === 'emerald'
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                        : 'border-slate-800 bg-[#111827] text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {k.label}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* Shared Bottom Editing Row */}
        <div className="grid grid-cols-6 gap-1.5 pt-1 border-t border-slate-800">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => moveCaret(-1)}
            className="py-1.5 rounded border border-slate-800 bg-[#111827] hover:bg-slate-800 text-xs text-slate-300 inline-flex items-center justify-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Move -1
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => moveCaret(1)}
            className="py-1.5 rounded border border-slate-800 bg-[#111827] hover:bg-slate-800 text-xs text-slate-300 inline-flex items-center justify-center gap-1"
          >
            Move +1 <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insertText(' ', 0, true)}
            className="py-1.5 rounded border border-slate-800 bg-[#111827] hover:bg-slate-800 text-xs text-slate-200 inline-flex items-center justify-center gap-1"
          >
            <Space className="w-3.5 h-3.5" /> Space
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleBackspace}
            className="py-1.5 rounded border border-slate-800 bg-[#111827] hover:bg-slate-800 text-xs text-amber-300 inline-flex items-center justify-center gap-1"
          >
            <Delete className="w-3.5 h-3.5" /> Backspace
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClear}
            className="py-1.5 rounded border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-xs text-rose-300"
          >
            Clear
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleEnter}
            className="py-1.5 rounded border border-cyan-500/50 bg-cyan-500/20 hover:bg-cyan-500/30 text-xs font-semibold text-cyan-200 inline-flex items-center justify-center gap-1"
          >
            <CornerDownLeft className="w-3.5 h-3.5" /> Enter
          </button>
        </div>
      </div>
    </div>
  );
};
