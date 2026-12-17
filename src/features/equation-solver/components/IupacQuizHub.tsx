import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, CheckCircle2, HelpCircle, RotateCcw, Sparkles } from 'lucide-react';
import {
  IUPAC_PRESETS,
  JEE_IUPAC_BANK,
  build2DStructure,
  build3DStructure,
  buildStereochemistry,
  computeFormulaMetrics,
  parseIupacName,
  toggleChiralConfig,
  validateAndCorrectIupacName,
} from '../engine/iupac';
import { generateCalculatorQuestion } from '../engine/unitParser';
import { VisualizationFrame } from './VisualizationFrame';

const WRONG_IUPAC_PRESETS = [
  { label: '2-ethylpentane', bad: '2-ethylpentane' },
  { label: '4-methylpent-1-ene', bad: '4-methylpent-1-ene' },
  { label: '3-chloro-2-bromobutane', bad: '3-chloro-2-bromobutane' },
  { label: '3-ethylpentane', bad: '3-ethylpentane' },
];

export const IupacQuizHub: React.FC = () => {
  const [subTab, setSubTab] = useState<'converter' | 'iupac-quiz' | 'calc-quiz'>('converter');
  const [iupacName, setIupacName] = useState('(2R,3S)-2,3-dihydroxybutanedioic acid');
  const [viewMode, setViewMode] = useState<'2d' | '3d' | 'stereo'>('2d');
  const [autoRotate, setAutoRotate] = useState(true);
  const [yaw, setYaw] = useState(0.5);
  const [pitch, setPitch] = useState(0.35);

  // Quiz State
  const [qIdx, setQIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);

  // Calc Quiz
  const [calcQuestion, setCalcQuestion] = useState(() => generateCalculatorQuestion());
  const [calcShowHint, setCalcShowHint] = useState(false);

  const canvas3dRef = useRef<HTMLCanvasElement | null>(null);
  const drag3dRef = useRef<{ active: boolean; lx: number; ly: number }>({ active: false, lx: 0, ly: 0 });

  const validation = useMemo(() => validateAndCorrectIupacName(iupacName), [iupacName]);
  const spec = useMemo(() => parseIupacName(iupacName), [iupacName]);
  const stereo = useMemo(() => buildStereochemistry(spec), [spec]);
  const s2d = useMemo(() => build2DStructure(spec, stereo), [spec, stereo]);
  const s3d = useMemo(() => build3DStructure(spec), [spec]);
  const metrics = useMemo(() => computeFormulaMetrics(spec), [spec]);

  // 3D Molecule Canvas loop
  useEffect(() => {
    if (viewMode !== '3d' && subTab !== 'converter') return;
    let raf = 0;
    const render = () => {
      const canvas = canvas3dRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const W = canvas.width;
          const H = canvas.height;
          ctx.fillStyle = '#060A12';
          ctx.fillRect(0, 0, W, H);

          const cy = Math.cos(yaw);
          const sy = Math.sin(yaw);
          const cp = Math.cos(pitch);
          const sp = Math.sin(pitch);

          const proj = s3d.atoms.map((a, idx) => {
            const x1 = a.x * cy - a.z * sy;
            const z1 = a.x * sy + a.z * cy;
            const y2 = a.y * cp - z1 * sp;
            const z2 = a.y * sp + z1 * cp;
            const persp = 48 / Math.max(4, 10 - z2);
            return {
              idx,
              atom: a,
              sx: W / 2 + x1 * persp * 9,
              sy: H / 2 - y2 * persp * 9,
              z: z2,
              r: a.radius * (persp / 4.8),
            };
          });

          const byIdx = new Map(proj.map((p) => [p.idx, p]));
          s3d.bonds.forEach((b) => {
            const p1 = byIdx.get(b.from);
            const p2 = byIdx.get(b.to);
            if (!p1 || !p2) return;
            ctx.strokeStyle = 'rgba(148,163,184,0.75)';
            ctx.lineWidth = b.order === 1 ? 3 : 2;
            ctx.beginPath();
            ctx.moveTo(p1.sx, p1.sy);
            ctx.lineTo(p2.sx, p2.sy);
            ctx.stroke();
            if (b.order >= 2) {
              ctx.beginPath();
              ctx.moveTo(p1.sx + 4, p1.sy + 4);
              ctx.lineTo(p2.sx + 4, p2.sy + 4);
              ctx.stroke();
            }
          });

          [...proj]
            .sort((a, b) => a.z - b.z)
            .forEach((p) => {
              const grad = ctx.createRadialGradient(p.sx - p.r * 0.3, p.sy - p.r * 0.3, p.r * 0.1, p.sx, p.sy, p.r);
              grad.addColorStop(0, '#ffffff');
              grad.addColorStop(0.4, p.atom.color);
              grad.addColorStop(1, '#0f172a');
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(p.sx, p.sy, Math.max(4, p.r), 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#0f172a';
              ctx.font = 'bold 10px monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              if (p.r > 9) ctx.fillText(p.atom.element, p.sx, p.sy);
            });
        }
      }
      if (autoRotate && !drag3dRef.current.active) {
        setYaw((y) => y + 0.012);
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [viewMode, subTab, s3d, autoRotate, yaw, pitch]);

  const currentQ = JEE_IUPAC_BANK[qIdx];

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex gap-1.5">
          {(
            [
              ['converter', 'IUPAC Name ↔ 2D / 3D / Stereo Workbench'],
              ['iupac-quiz', `JEE IUPAC Quiz (${JEE_IUPAC_BANK.length})`],
              ['calc-quiz', 'Formula Practice Generator'],
            ] as const
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3 py-1.5 rounded border font-medium ${
                subTab === id ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200' : 'border-slate-800 bg-[#0D1320] text-slate-400'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'converter' && (
        <div className="space-y-4">
          <div className="rounded-lg border border-slate-800 bg-[#111827] p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={iupacName}
                onChange={(e) => setIupacName(e.target.value)}
                placeholder="Enter IUPAC or common name (e.g. meso-tartaric acid, ethyl 3-oxobutanoate)..."
                className="flex-1 min-w-[260px] rounded border border-slate-700 bg-[#090D16] px-3 py-2 font-mono text-sm text-cyan-200"
              />
              <div className="flex gap-1">
                {(['2d', '3d', 'stereo'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setViewMode(m)}
                    className={`px-3 py-1.5 rounded border font-semibold uppercase ${
                      viewMode === m ? 'border-cyan-500 bg-cyan-500/20 text-cyan-200' : 'border-slate-800 bg-[#090D16] text-slate-400'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <span className="text-slate-500 py-1">Presets:</span>
              {IUPAC_PRESETS.map((p) => (
                <button key={p} type="button" onClick={() => setIupacName(p)} className="px-2 py-0.5 rounded border border-slate-800 bg-[#090D16] text-slate-300 hover:border-cyan-500/40">
                  {p}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              <span className="text-amber-300 py-1">Auto-Corrector Tests:</span>
              {WRONG_IUPAC_PRESETS.map((w) => (
                <button key={w.label} type="button" onClick={() => setIupacName(w.bad)} className="px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 text-amber-200">
                  Test &ldquo;{w.label}&rdquo;
                </button>
              ))}
            </div>

            {!validation.isValid && validation.reasons.length > 0 && (
              <div className="rounded border border-amber-500/45 bg-amber-500/10 p-2.5 space-y-1">
                <div className="font-semibold text-amber-200">
                  IUPAC P-44 Suggestion: <span className="font-mono text-emerald-300">{validation.correctedName}</span>
                </div>
                {validation.reasons.map((r, i) => (
                  <div key={i} className="text-[11px] text-slate-300">• {r}</div>
                ))}
                <button
                  type="button"
                  onClick={() => setIupacName(validation.correctedName)}
                  className="px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-500/50 text-emerald-200 font-semibold"
                >
                  Apply Corrected IUPAC Name
                </button>
              </div>
            )}
          </div>

          {/* Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 font-mono">
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">Formula: <strong className="text-cyan-300">{metrics.formula}</strong></div>
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">Mass: <strong>{metrics.molarMass} g/mol</strong></div>
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">IHD/DBE: <strong className="text-emerald-300">{metrics.ihd}</strong></div>
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">Bonds: <strong>{metrics.sigmaBonds}σ · {metrics.piBonds}π</strong></div>
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">Hybrid: <strong>sp³:{metrics.sp3Count} sp²:{metrics.sp2Count} sp:{metrics.spCount}</strong></div>
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5 truncate" title={metrics.condensed}>Condensed: <strong>{metrics.condensed}</strong></div>
          </div>

          {/* Visualizer */}
          {viewMode === '2d' && (
            <VisualizationFrame title="2D Skeletal Structure" subtitle={iupacName} exportName="iupac-2d">
              <svg viewBox="0 0 480 280" className="w-full h-auto max-h-[340px]">
                {s2d.aromaticRingCenter && (
                  <circle cx={s2d.aromaticRingCenter.x} cy={s2d.aromaticRingCenter.y} r={s2d.aromaticRingCenter.r} fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeDasharray="4 3" />
                )}
                {s2d.bonds.map((b, i) => {
                  const a1 = s2d.atoms.find((a) => a.id === b.from);
                  const a2 = s2d.atoms.find((a) => a.id === b.to);
                  if (!a1 || !a2) return null;
                  return (
                    <g key={i}>
                      <line x1={a1.x} y1={a1.y} x2={a2.x} y2={a2.y} stroke={b.stereo === 'wedge' ? '#22d3ee' : '#94a3b8'} strokeWidth={b.stereo === 'wedge' ? 5 : 2.2} strokeDasharray={b.stereo === 'dash' ? '4 3' : undefined} />
                      {b.order >= 2 && <line x1={a1.x} y1={a1.y + 4} x2={a2.x} y2={a2.y + 4} stroke="#94a3b8" strokeWidth="1.8" />}
                      {b.order === 3 && <line x1={a1.x} y1={a1.y - 4} x2={a2.x} y2={a2.y - 4} stroke="#94a3b8" strokeWidth="1.8" />}
                    </g>
                  );
                })}
                {s2d.atoms.map((a) => (
                  <g key={a.id}>
                    <circle cx={a.x} cy={a.y} r={a.locant ? 9 : 12} fill="#090D16" stroke={a.isChiral ? '#c084fc' : '#334155'} strokeWidth="1.5" />
                    <text x={a.x} y={a.y + 3.5} textAnchor="middle" fill={a.color} fontSize="10" fontWeight="bold" fontFamily="monospace">
                      {a.locant ? `C${a.locant}` : a.label}
                    </text>
                  </g>
                ))}
              </svg>
            </VisualizationFrame>
          )}

          {viewMode === '3d' && (
            <VisualizationFrame
              title="Interactive 3D Ball-and-Stick Model"
              subtitle="Drag to rotate"
              exportName="iupac-3d"
              toolbar={
                <div className="flex gap-2">
                  <button type="button" onClick={() => setAutoRotate((v) => !v)} className="px-2.5 py-1 rounded border border-slate-700 bg-[#090D16] text-cyan-300">
                    Auto-Rotate: {autoRotate ? 'On' : 'Off'}
                  </button>
                  <button type="button" onClick={() => { setYaw(0.5); setPitch(0.35); }} className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-700 bg-[#090D16] text-slate-300">
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                </div>
              }
            >
              <canvas
                ref={canvas3dRef}
                width={640}
                height={360}
                onPointerDown={(e) => { drag3dRef.current = { active: true, lx: e.clientX, ly: e.clientY }; }}
                onPointerMove={(e) => {
                  if (!drag3dRef.current.active) return;
                  const dx = e.clientX - drag3dRef.current.lx;
                  const dy = e.clientY - drag3dRef.current.ly;
                  drag3dRef.current.lx = e.clientX;
                  drag3dRef.current.ly = e.clientY;
                  setYaw((y) => y + dx * 0.012);
                  setPitch((p) => p + dy * 0.012);
                }}
                onPointerUp={() => { drag3dRef.current.active = false; }}
                className="w-full h-auto cursor-grab block"
              />
            </VisualizationFrame>
          )}

          {viewMode === 'stereo' && (
            <div className="space-y-3">
              {stereo.isMeso && stereo.mesoPlaneNote && (
                <div className="rounded border border-pink-500/45 bg-pink-500/10 p-3 text-pink-200 font-medium">
                  Meso Compound Detected — {stereo.mesoPlaneNote}
                </div>
              )}
              <VisualizationFrame title="Fischer & Stereochemical Centers" subtitle={stereo.centers.length ? `${stereo.centers.length} chiral center(s)` : 'Achiral'}>
                <svg viewBox="0 0 480 280" className="w-full h-auto max-h-[340px]">
                  <line x1="240" y1="30" x2="240" y2="250" stroke="#94a3b8" strokeWidth="2.5" />
                  {stereo.isMeso && (
                    <line x1="80" y1="140" x2="400" y2="140" stroke="#f472b6" strokeWidth="2" strokeDasharray="6 4" />
                  )}
                  {stereo.centers.map((c, idx) => {
                    const cy = 90 + idx * 90;
                    const leftG = c.groups[0]?.label || 'OH';
                    const rightG = c.groups[3]?.label || 'H';
                    return (
                      <g key={c.locant} onClick={() => setIupacName(toggleChiralConfig(spec, c.locant))} style={{ cursor: 'pointer' }}>
                        <line x1="150" y1={cy} x2="330" y2={cy} stroke="#22d3ee" strokeWidth="3" />
                        <circle cx="240" cy={cy} r="14" fill="#090D16" stroke="#c084fc" strokeWidth="2" />
                        <text x="240" y={cy + 4} textAnchor="middle" fill="#e9d5ff" fontSize="10" fontWeight="bold">
                          C{c.locant} ({c.config})
                        </text>
                        <text x="140" y={cy + 4} textAnchor="end" fill="#f87171" fontSize="12" fontFamily="monospace">{leftG}</text>
                        <text x="340" y={cy + 4} textAnchor="start" fill="#34d399" fontSize="12" fontFamily="monospace">{rightG}</text>
                      </g>
                    );
                  })}
                  {stereo.centers.length === 0 && (
                    <text x="240" y="140" textAnchor="middle" fill="#94a3b8" fontSize="12">
                      No chiral centers detected in this molecule.
                    </text>
                  )}
                </svg>
              </VisualizationFrame>
            </div>
          )}
        </div>
      )}

      {subTab === 'iupac-quiz' && currentQ && (
        <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-bold text-cyan-300 flex items-center gap-1.5">
              <Award className="w-4 h-4" /> Question {qIdx + 1} / {JEE_IUPAC_BANK.length} · {currentQ.level}
            </span>
            <span className="font-mono text-emerald-300">
              Score: {score} / {answeredCount}
            </span>
          </div>
          <div className="text-sm text-slate-200">
            Identify the correct IUPAC name for: <strong className="text-amber-300">{currentQ.hint}</strong>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {currentQ.options.map((opt) => {
              const chosen = selectedOpt === opt;
              const isCorrect = opt === currentQ.name;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={selectedOpt !== null}
                  onClick={() => {
                    setSelectedOpt(opt);
                    setAnsweredCount((c) => c + 1);
                    if (isCorrect) setScore((s) => s + 1);
                  }}
                  className={`p-3 rounded-lg border text-left font-mono transition-colors ${
                    selectedOpt === null
                      ? 'border-slate-700 bg-[#090D16] hover:border-cyan-500/50 text-slate-200'
                      : isCorrect
                        ? 'border-emerald-500 bg-emerald-500/20 text-emerald-200'
                        : chosen
                          ? 'border-rose-500 bg-rose-500/20 text-rose-200'
                          : 'border-slate-800 bg-[#090D16] text-slate-500'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {selectedOpt !== null && (
            <div className="rounded border border-cyan-500/35 bg-[#0D1320] p-3 space-y-2">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
                <CheckCircle2 className="w-4 h-4" /> {currentQ.explanation}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedOpt(null);
                  setQIdx((i) => (i + 1) % JEE_IUPAC_BANK.length);
                }}
                className="px-3 py-1.5 rounded bg-cyan-500/20 border border-cyan-500/50 text-cyan-200 font-semibold"
              >
                Next Question →
              </button>
            </div>
          )}
        </div>
      )}

      {subTab === 'calc-quiz' && (
        <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-bold text-purple-300 flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4" /> Procedural Physics &amp; Math Practice Problem
            </span>
            <button
              type="button"
              onClick={() => {
                setCalcQuestion(generateCalculatorQuestion());
                setCalcShowHint(false);
              }}
              className="inline-flex items-center gap-1 px-3 py-1 rounded border border-purple-500/50 bg-purple-500/15 text-purple-200"
            >
              <Sparkles className="w-3.5 h-3.5" /> New Question
            </button>
          </div>
          <div className="rounded border border-slate-800 bg-[#090D16] p-4 text-sm text-slate-100 leading-relaxed">
            {calcQuestion}
          </div>
          <button
            type="button"
            onClick={() => setCalcShowHint((v) => !v)}
            className="text-cyan-300 hover:underline"
          >
            {calcShowHint ? 'Hide Strategy Tip' : 'Show Strategy Tip'}
          </button>
          {calcShowHint && (
            <div className="rounded border border-cyan-500/30 bg-[#0D1320] p-3 text-slate-300">
              Copy this word problem directly into the Solver or Diagram Studio input bar to auto-extract SI units and solve step-by-step.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
