export type FbdSceneKind =
  | 'incline'
  | 'horizontal-force'
  | 'pulley-atwood'
  | 'connected-blocks'
  | 'hanging-equilibrium'
  | 'elevator'
  | 'circular-banked'
  | 'vertical-motion';

export type FbdForceKind =
  | 'gravity'
  | 'normal'
  | 'tension'
  | 'friction'
  | 'applied'
  | 'centripetal'
  | 'component';

export interface FbdForceVector {
  id: string;
  symbol: string;
  label: string;
  magnitudeLabel: string;
  numericN?: number;
  angleDeg: number; // 0=+x, 90=+y, 180=-x, 270=-y
  color: string;
  kind: FbdForceKind;
  dashed?: boolean;
}

export interface FbdBodyModel {
  id: string;
  name: string;
  massKg: number;
  shape: 'block' | 'sphere' | 'hanging';
  axisTiltDeg: number;
  forces: FbdForceVector[];
  accelerationLabel?: string;
  accelerationDirDeg?: number;
}

export interface AnalyzedFbdResult {
  scene: FbdSceneKind;
  title: string;
  subtitle: string;
  bodies: FbdBodyModel[];
  equations: string[];
  results: { label: string; value: string }[];
  understanding: {
    bodies: string[];
    environment: string[];
    forcesIdentified: string[];
    targetsDetected: string[];
  };
  motionState: 'equilibrium' | 'accelerating' | 'decelerating' | 'free-fall';
}

function round(n: number, dp = 2): number {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
}

function extractNumbersWithUnits(text: string) {
  const masses: number[] = [];
  const angles: number[] = [];
  const forces: number[] = [];
  const accels: number[] = [];

  for (const m of text.matchAll(/(\d+(?:\.\d+)?)\s*kg\b/gi)) {
    masses.push(parseFloat(m[1]));
  }
  for (const m of text.matchAll(/\bm\s*=\s*(\d+(?:\.\d+)?)\b/gi)) {
    if (!masses.includes(parseFloat(m[1]))) masses.push(parseFloat(m[1]));
  }
  for (const m of text.matchAll(/(\d+(?:\.\d+)?)\s*(?:deg|degree|degrees|°)\b/gi)) {
    angles.push(parseFloat(m[1]));
  }
  for (const m of text.matchAll(/(\d+(?:\.\d+)?)\s*N\b/g)) {
    forces.push(parseFloat(m[1]));
  }
  for (const m of text.matchAll(/(?:accel(?:erating|eration)?|a)\s*(?:of|at|=)?\s*(\d+(?:\.\d+)?)\s*m\/s(?:\^2|²)?/gi)) {
    accels.push(parseFloat(m[1]));
  }

  const gMatch = text.match(/(?:take\s+)?g\s*=\s*(\d+(?:\.\d+)?)/i);
  const gVal = gMatch ? parseFloat(gMatch[1]) : 9.8;

  const muMatch = text.match(/(?:mu|μ|friction(?:\s+coeff(?:icient)?)?)\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?)/i);
  const muVal = muMatch ? parseFloat(muMatch[1]) : 0;

  const rMatch = text.match(/radius\s*(?:=|of)?\s*(\d+(?:\.\d+)?)\s*(km|m)/i);
  const radiusM = rMatch ? (rMatch[2].toLowerCase() === 'km' ? parseFloat(rMatch[1]) * 1000 : parseFloat(rMatch[1])) : 50;

  return { masses, angles, forces, accels, gVal, muVal, radiusM };
}

export function analyzePhysicsStatementForFbd(
  statement: string,
  overrides?: { g?: number; mu?: number; thetaDeg?: number }
): AnalyzedFbdResult {
  const raw = statement.trim();
  const s = raw.toLowerCase();
  const ext = extractNumbersWithUnits(raw);
  const g = overrides?.g ?? ext.gVal;
  const mu = overrides?.mu ?? (s.includes('smooth') || s.includes('frictionless') ? 0 : ext.muVal);

  const targets: string[] = [];
  if (/normal|reaction|apparent weight/.test(s)) targets.push('Normal reaction N');
  if (/tension/.test(s)) targets.push('String tension T');
  if (/friction/.test(s)) targets.push('Friction force f');
  if (/accel/.test(s)) targets.push('Acceleration a');
  if (/speed|velocity/.test(s)) targets.push('Design speed v');
  if (targets.length === 0) targets.push('Force balance & motion');

  // 1. Pulley / Atwood
  if (/pulley|atwood/.test(s) || (/hanging/.test(s) && /two masses|m1.*m2/.test(s))) {
    const m1 = ext.masses[0] ?? 3;
    const m2 = ext.masses[1] ?? 5;
    const a = (Math.abs(m2 - m1) * g) / (m1 + m2);
    const T = (2 * m1 * m2 * g) / (m1 + m2);
    const w1 = m1 * g;
    const w2 = m2 * g;
    const m1Up = m2 >= m1;
    return {
      scene: 'pulley-atwood',
      title: 'Atwood Pulley System (2 Hanging Masses)',
      subtitle: `m₁ = ${m1} kg, m₂ = ${m2} kg, g = ${g} m/s²`,
      motionState: Math.abs(a) < 1e-4 ? 'equilibrium' : 'accelerating',
      bodies: [
        {
          id: 'm1',
          name: `m₁ (${m1} kg)`,
          massKg: m1,
          shape: 'hanging',
          axisTiltDeg: 0,
          accelerationLabel: a > 1e-4 ? `a = ${round(a)} m/s² ${m1Up ? '↑' : '↓'}` : 'Equilibrium (a = 0)',
          accelerationDirDeg: m1Up ? 90 : 270,
          forces: [
            { id: 'T1', symbol: 'T', label: 'Tension', magnitudeLabel: `${round(T)} N`, numericN: T, angleDeg: 90, color: '#22d3ee', kind: 'tension' },
            { id: 'W1', symbol: 'm₁g', label: 'Weight', magnitudeLabel: `${round(w1)} N`, numericN: w1, angleDeg: 270, color: '#f43f5e', kind: 'gravity' },
          ],
        },
        {
          id: 'm2',
          name: `m₂ (${m2} kg)`,
          massKg: m2,
          shape: 'hanging',
          axisTiltDeg: 0,
          accelerationLabel: a > 1e-4 ? `a = ${round(a)} m/s² ${m1Up ? '↓' : '↑'}` : 'Equilibrium (a = 0)',
          accelerationDirDeg: m1Up ? 270 : 90,
          forces: [
            { id: 'T2', symbol: 'T', label: 'Tension', magnitudeLabel: `${round(T)} N`, numericN: T, angleDeg: 90, color: '#22d3ee', kind: 'tension' },
            { id: 'W2', symbol: 'm₂g', label: 'Weight', magnitudeLabel: `${round(w2)} N`, numericN: w2, angleDeg: 270, color: '#f43f5e', kind: 'gravity' },
          ],
        },
      ],
      equations: [
        m2 >= m1 ? `m₂g − T = m₂a  and  T − m₁g = m₁a` : `m₁g − T = m₁a  and  T − m₂g = m₂a`,
        `a = |m₂ − m₁|·g / (m₁ + m₂) = ${round(a)} m/s²`,
        `T = 2·m₁·m₂·g / (m₁ + m₂) = ${round(T)} N`,
      ],
      results: [
        { label: 'Acceleration a', value: `${round(a)} m/s²` },
        { label: 'String Tension T', value: `${round(T)} N` },
        { label: 'Net Driving Force', value: `${round(Math.abs(w2 - w1))} N` },
      ],
      understanding: {
        bodies: [`m₁ = ${m1} kg`, `m₂ = ${m2} kg`],
        environment: ['Ideal massless pulley', 'Inextensible string'],
        forcesIdentified: ['Upward tension T', 'Downward gravity m₁g, m₂g'],
        targetsDetected: targets,
      },
    };
  }

  // 2. Two-Rope Hanging Equilibrium
  if (/(rope|string|ceiling|lamp|suspended)/.test(s) && ext.angles.length >= 2) {
    const m = ext.masses[0] ?? 10;
    const th1 = ext.angles[0] ?? 30;
    const th2 = ext.angles[1] ?? 60;
    const r1 = (th1 * Math.PI) / 180;
    const r2 = (th2 * Math.PI) / 180;
    const denom = Math.sin(r1 + r2) || 1;
    const mg = m * g;
    const T1 = (mg * Math.cos(r2)) / denom;
    const T2 = (mg * Math.cos(r1)) / denom;
    return {
      scene: 'hanging-equilibrium',
      title: 'Two-Rope Static Equilibrium',
      subtitle: `m = ${m} kg, θ₁ = ${th1}°, θ₂ = ${th2}°, g = ${g} m/s²`,
      motionState: 'equilibrium',
      bodies: [
        {
          id: 'lamp',
          name: `Suspended Body (${m} kg)`,
          massKg: m,
          shape: 'hanging',
          axisTiltDeg: 0,
          accelerationLabel: 'Static Equilibrium (ΣF = 0)',
          forces: [
            { id: 'T1', symbol: 'T₁', label: `Rope 1 (${th1}°)`, magnitudeLabel: `${round(T1)} N`, numericN: T1, angleDeg: 180 - th1, color: '#22d3ee', kind: 'tension' },
            { id: 'T2', symbol: 'T₂', label: `Rope 2 (${th2}°)`, magnitudeLabel: `${round(T2)} N`, numericN: T2, angleDeg: th2, color: '#34d399', kind: 'tension' },
            { id: 'W', symbol: 'mg', label: 'Weight', magnitudeLabel: `${round(mg)} N`, numericN: mg, angleDeg: 270, color: '#f43f5e', kind: 'gravity' },
          ],
        },
      ],
      equations: [
        `ΣFx = 0  ⇒  T₂·cos(${th2}°) − T₁·cos(${th1}°) = 0`,
        `ΣFy = 0  ⇒  T₁·sin(${th1}°) + T₂·sin(${th2}°) = mg = ${round(mg)} N`,
        `Lami's Theorem: T₁/sin(90°+${th2}°) = T₂/sin(90°+${th1}°) = mg/sin(${th1 + th2}°)`,
      ],
      results: [
        { label: 'Tension T₁ (Left)', value: `${round(T1)} N` },
        { label: 'Tension T₂ (Right)', value: `${round(T2)} N` },
        { label: 'Weight mg', value: `${round(mg)} N` },
      ],
      understanding: {
        bodies: [`Mass m = ${m} kg`],
        environment: [`Two inclined ceiling supports (${th1}°, ${th2}°)`],
        forcesIdentified: ['Tension T₁', 'Tension T₂', 'Weight mg'],
        targetsDetected: targets,
      },
    };
  }

  // 3. Connected Blocks
  if (/connected|two blocks|m1.*m2/.test(s) && ext.masses.length >= 2) {
    const m1 = ext.masses[0] ?? 4;
    const m2 = ext.masses[1] ?? 6;
    const F = ext.forces[0] ?? 40;
    const f1Max = mu * m1 * g;
    const f2Max = mu * m2 * g;
    const fTotalMax = f1Max + f2Max;
    const sliding = F > fTotalMax;
    const a = sliding ? (F - fTotalMax) / (m1 + m2) : 0;
    const f1 = sliding ? f1Max : Math.min(f1Max, F * (m1 / (m1 + m2)));
    const f2 = sliding ? f2Max : Math.min(f2Max, F * (m2 / (m1 + m2)));
    const T = sliding ? m1 * a + f1 : Math.max(0, F - f2);
    return {
      scene: 'connected-blocks',
      title: 'Two Connected Blocks on Surface',
      subtitle: `m₁ = ${m1} kg, m₂ = ${m2} kg, F = ${F} N, μ = ${mu}`,
      motionState: sliding ? 'accelerating' : 'equilibrium',
      bodies: [
        {
          id: 'b1',
          name: `Block 1 (${m1} kg)`,
          massKg: m1,
          shape: 'block',
          axisTiltDeg: 0,
          accelerationLabel: sliding ? `a = ${round(a)} m/s² →` : 'Static (a = 0)',
          accelerationDirDeg: 0,
          forces: [
            { id: 'N1', symbol: 'N₁', label: 'Normal', magnitudeLabel: `${round(m1 * g)} N`, numericN: m1 * g, angleDeg: 90, color: '#34d399', kind: 'normal' },
            { id: 'W1', symbol: 'm₁g', label: 'Weight', magnitudeLabel: `${round(m1 * g)} N`, numericN: m1 * g, angleDeg: 270, color: '#f43f5e', kind: 'gravity' },
            { id: 'T1', symbol: 'T', label: 'String Tension', magnitudeLabel: `${round(T)} N`, numericN: T, angleDeg: 0, color: '#22d3ee', kind: 'tension' },
            ...(mu > 0
              ? [{ id: 'f1', symbol: 'f₁', label: 'Friction', magnitudeLabel: `${round(f1)} N`, numericN: f1, angleDeg: 180, color: '#fbbf24', kind: 'friction' as const }]
              : []),
          ],
        },
        {
          id: 'b2',
          name: `Block 2 (${m2} kg)`,
          massKg: m2,
          shape: 'block',
          axisTiltDeg: 0,
          accelerationLabel: sliding ? `a = ${round(a)} m/s² →` : 'Static (a = 0)',
          accelerationDirDeg: 0,
          forces: [
            { id: 'N2', symbol: 'N₂', label: 'Normal', magnitudeLabel: `${round(m2 * g)} N`, numericN: m2 * g, angleDeg: 90, color: '#34d399', kind: 'normal' },
            { id: 'W2', symbol: 'm₂g', label: 'Weight', magnitudeLabel: `${round(m2 * g)} N`, numericN: m2 * g, angleDeg: 270, color: '#f43f5e', kind: 'gravity' },
            { id: 'F2', symbol: 'F', label: 'Applied Force', magnitudeLabel: `${round(F)} N`, numericN: F, angleDeg: 0, color: '#a78bfa', kind: 'applied' },
            { id: 'T2', symbol: 'T', label: 'String Tension', magnitudeLabel: `${round(T)} N`, numericN: T, angleDeg: 180, color: '#22d3ee', kind: 'tension' },
            ...(mu > 0
              ? [{ id: 'f2', symbol: 'f₂', label: 'Friction', magnitudeLabel: `${round(f2)} N`, numericN: f2, angleDeg: 180, color: '#fbbf24', kind: 'friction' as const }]
              : []),
          ],
        },
      ],
      equations: [
        `System: F − (f₁ + f₂) = (m₁ + m₂)·a ⇒ a = ${round(a)} m/s²`,
        `Block 1: T − f₁ = m₁·a ⇒ T = ${round(T)} N`,
      ],
      results: [
        { label: 'Acceleration a', value: `${round(a)} m/s²` },
        { label: 'String Tension T', value: `${round(T)} N` },
        { label: 'Total Friction f₁ + f₂', value: `${round(f1 + f2)} N` },
      ],
      understanding: {
        bodies: [`m₁ = ${m1} kg`, `m₂ = ${m2} kg`],
        environment: [mu > 0 ? `Rough floor (μ = ${mu})` : 'Frictionless floor'],
        forcesIdentified: ['Applied F', 'Tension T', 'Normal N₁, N₂', ...(mu > 0 ? ['Friction f₁, f₂'] : [])],
        targetsDetected: targets,
      },
    };
  }

  // 4. Inclined Plane
  if (/incline|ramp|slope|wedge/.test(s)) {
    const m = ext.masses[0] ?? 5;
    const theta = overrides?.thetaDeg ?? ext.angles[0] ?? 30;
    const rad = (theta * Math.PI) / 180;
    const mg = m * g;
    const N = mg * Math.cos(rad);
    const mgSin = mg * Math.sin(rad);
    const fMax = mu * N;
    const slides = mgSin > fMax;
    const fActual = slides ? fMax : mgSin;
    const a = slides ? (mgSin - fActual) / m : 0;
    return {
      scene: 'incline',
      title: `Block on ${theta}° Inclined Plane`,
      subtitle: `m = ${m} kg, θ = ${theta}°, μ = ${mu}, g = ${g} m/s²`,
      motionState: slides ? 'accelerating' : 'equilibrium',
      bodies: [
        {
          id: 'incline_block',
          name: `Block (${m} kg)`,
          massKg: m,
          shape: 'block',
          axisTiltDeg: theta,
          accelerationLabel: slides ? `a = ${round(a)} m/s² down slope` : 'Static Equilibrium (a = 0)',
          accelerationDirDeg: 180 + theta,
          forces: [
            { id: 'N', symbol: 'N', label: 'Normal Reaction', magnitudeLabel: `${round(N)} N`, numericN: N, angleDeg: 90 + theta, color: '#34d399', kind: 'normal' },
            { id: 'W', symbol: 'mg', label: 'Weight', magnitudeLabel: `${round(mg)} N`, numericN: mg, angleDeg: 270, color: '#f43f5e', kind: 'gravity' },
            ...(mu > 0 || fActual > 0
              ? [{ id: 'f', symbol: 'f', label: 'Friction', magnitudeLabel: `${round(fActual)} N`, numericN: fActual, angleDeg: theta, color: '#fbbf24', kind: 'friction' as const }]
              : []),
            { id: 'Wsin', symbol: 'mg sinθ', label: 'Parallel Comp.', magnitudeLabel: `${round(mgSin)} N`, numericN: mgSin, angleDeg: 180 + theta, color: '#f43f5e', kind: 'component', dashed: true },
            { id: 'Wcos', symbol: 'mg cosθ', label: 'Normal Comp.', magnitudeLabel: `${round(N)} N`, numericN: N, angleDeg: 270 + theta, color: '#f43f5e', kind: 'component', dashed: true },
          ],
        },
      ],
      equations: [
        `⊥ to slope (y'): N = m·g·cos(${theta}°) = ${round(N)} N`,
        `f_max = μ·N = ${mu} × ${round(N)} = ${round(fMax)} N`,
        `∥ to slope (x'): m·g·sin(${theta}°) − f = m·a ⇒ a = ${round(a)} m/s²`,
      ],
      results: [
        { label: 'Normal Force N', value: `${round(N)} N` },
        { label: 'Friction Force f', value: `${round(fActual)} N (${slides ? 'Kinetic' : 'Static'})` },
        { label: 'Downslope Accel a', value: `${round(a)} m/s²` },
      ],
      understanding: {
        bodies: [`Block m = ${m} kg`],
        environment: [`${theta}° inclined plane`, mu > 0 ? `Rough (μ = ${mu})` : 'Smooth'],
        forcesIdentified: ['Normal N', 'Weight mg (split into mg sinθ & mg cosθ)', ...(mu > 0 ? ['Friction f'] : [])],
        targetsDetected: targets,
      },
    };
  }

  // 5. Elevator
  if (/elevator|lift|weighing scale|apparent weight/.test(s)) {
    const m = ext.masses[0] ?? 60;
    const isDown = /down|descend/.test(s);
    const a = /free fall|cable snaps/.test(s) ? g : ext.accels[0] ?? 2;
    const signedA = isDown ? -a : a;
    const N = Math.max(0, m * (g + signedA));
    return {
      scene: 'elevator',
      title: `Elevator Apparent Weight (${isDown ? 'Accelerating Down' : 'Accelerating Up'})`,
      subtitle: `m = ${m} kg, a = ${a} m/s² ${isDown ? '↓' : '↑'}, g = ${g} m/s²`,
      motionState: N === 0 ? 'free-fall' : 'accelerating',
      bodies: [
        {
          id: 'person',
          name: `Person (${m} kg)`,
          massKg: m,
          shape: 'block',
          axisTiltDeg: 0,
          accelerationLabel: `a = ${a} m/s² ${isDown ? '↓' : '↑'}`,
          accelerationDirDeg: isDown ? 270 : 90,
          forces: [
            { id: 'N', symbol: 'N', label: 'Apparent Weight', magnitudeLabel: `${round(N)} N`, numericN: N, angleDeg: 90, color: '#34d399', kind: 'normal' },
            { id: 'W', symbol: 'mg', label: 'True Weight', magnitudeLabel: `${round(m * g)} N`, numericN: m * g, angleDeg: 270, color: '#f43f5e', kind: 'gravity' },
          ],
        },
      ],
      equations: [
        isDown ? `mg − N = m·a  ⇒  N = m·(g − a) = ${round(N)} N` : `N − mg = m·a  ⇒  N = m·(g + a) = ${round(N)} N`,
      ],
      results: [
        { label: 'Apparent Weight N', value: `${round(N)} N (${round(N / g)} kgf)` },
        { label: 'True Weight mg', value: `${round(m * g)} N` },
      ],
      understanding: {
        bodies: [`Passenger mass m = ${m} kg`],
        environment: [`Non-inertial elevator frame (a = ${a} m/s²)`],
        forcesIdentified: ['Normal reaction N (Scale reading)', 'Gravity mg'],
        targetsDetected: targets,
      },
    };
  }

  // 6. Banked Road Curve
  if (/banked|curve|turn|centripetal/.test(s)) {
    const m = ext.masses[0] ?? 1200;
    const theta = overrides?.thetaDeg ?? ext.angles[0] ?? 37;
    const R = ext.radiusM || 50;
    const rad = (theta * Math.PI) / 180;
    const N = (m * g) / (Math.cos(rad) || 0.01);
    const vIdeal = Math.sqrt(R * g * Math.tan(rad));
    const Fc = N * Math.sin(rad);
    return {
      scene: 'circular-banked',
      title: `Banked Road Curve (θ = ${theta}°)`,
      subtitle: `m = ${m} kg, R = ${R} m, g = ${g} m/s²`,
      motionState: 'accelerating',
      bodies: [
        {
          id: 'car',
          name: `Vehicle (${m} kg)`,
          massKg: m,
          shape: 'block',
          axisTiltDeg: theta,
          accelerationLabel: `a_c = v²/R = ${round(Fc / m)} m/s² (← Center)`,
          accelerationDirDeg: 180,
          forces: [
            { id: 'N', symbol: 'N', label: 'Normal Reaction', magnitudeLabel: `${round(N)} N`, numericN: N, angleDeg: 90 + theta, color: '#34d399', kind: 'normal' },
            { id: 'W', symbol: 'mg', label: 'Weight', magnitudeLabel: `${round(m * g)} N`, numericN: m * g, angleDeg: 270, color: '#f43f5e', kind: 'gravity' },
            { id: 'Nsin', symbol: 'N sinθ', label: 'Centripetal Fc', magnitudeLabel: `${round(Fc)} N`, numericN: Fc, angleDeg: 180, color: '#22d3ee', kind: 'centripetal', dashed: true },
            { id: 'Ncos', symbol: 'N cosθ', label: 'Vertical Support', magnitudeLabel: `${round(m * g)} N`, numericN: m * g, angleDeg: 90, color: '#34d399', kind: 'component', dashed: true },
          ],
        },
      ],
      equations: [
        `Vertical: N·cos(${theta}°) = m·g  ⇒  N = ${round(N)} N`,
        `Horizontal: N·sin(${theta}°) = m·v²/R  ⇒  v_ideal = √(R·g·tanθ) = ${round(vIdeal)} m/s`,
      ],
      results: [
        { label: 'Normal Reaction N', value: `${round(N)} N` },
        { label: 'Design Speed v_ideal', value: `${round(vIdeal)} m/s` },
        { label: 'Centripetal Force Fc', value: `${round(Fc)} N` },
      ],
      understanding: {
        bodies: [`Vehicle m = ${m} kg`],
        environment: [`Banked circular track (θ = ${theta}°, R = ${R} m)`],
        forcesIdentified: ['Tilted Normal N (N sinθ + N cosθ)', 'Weight mg'],
        targetsDetected: targets,
      },
    };
  }

  // 7. Horizontal Force (Angled Push/Pull or flat push)
  if (/floor|horizontal|pull|push|block/.test(s) || ext.forces.length > 0) {
    const m = ext.masses[0] ?? 10;
    const F = ext.forces[0] ?? 50;
    const alpha = overrides?.thetaDeg ?? ext.angles[0] ?? 0;
    const isPush = /push/.test(s) && alpha > 0;
    const rad = (alpha * Math.PI) / 180;
    const Fx = F * Math.cos(rad);
    const Fy = F * Math.sin(rad);
    const N = isPush ? m * g + Fy : Math.max(0, m * g - Fy);
    const fMax = mu * N;
    const slides = Fx > fMax;
    const fActual = slides ? fMax : Fx;
    const a = slides ? (Fx - fActual) / m : 0;
    return {
      scene: 'horizontal-force',
      title: alpha > 0 ? `Horizontal Floor (${isPush ? 'Push' : 'Pull'} at ${alpha}°)` : 'Horizontal Floor Force Analysis',
      subtitle: `m = ${m} kg, F = ${F} N${alpha > 0 ? ` at ${alpha}°` : ''}, μ = ${mu}, g = ${g} m/s²`,
      motionState: slides ? 'accelerating' : 'equilibrium',
      bodies: [
        {
          id: 'block',
          name: `Block (${m} kg)`,
          massKg: m,
          shape: 'block',
          axisTiltDeg: 0,
          accelerationLabel: slides ? `a = ${round(a)} m/s² →` : 'Static (a = 0)',
          accelerationDirDeg: 0,
          forces: [
            { id: 'N', symbol: 'N', label: 'Normal Force', magnitudeLabel: `${round(N)} N`, numericN: N, angleDeg: 90, color: '#34d399', kind: 'normal' },
            { id: 'W', symbol: 'mg', label: 'Weight', magnitudeLabel: `${round(m * g)} N`, numericN: m * g, angleDeg: 270, color: '#f43f5e', kind: 'gravity' },
            { id: 'F', symbol: 'F', label: isPush ? 'Applied Push' : 'Applied Pull', magnitudeLabel: `${round(F)} N`, numericN: F, angleDeg: isPush ? 360 - alpha : alpha, color: '#a78bfa', kind: 'applied' },
            ...(alpha > 0
              ? [
                  { id: 'Fx', symbol: 'F cosα', label: 'Horiz. Comp', magnitudeLabel: `${round(Fx)} N`, numericN: Fx, angleDeg: 0, color: '#a78bfa', kind: 'component' as const, dashed: true },
                  { id: 'Fy', symbol: 'F sinα', label: 'Vert. Comp', magnitudeLabel: `${round(Fy)} N`, numericN: Fy, angleDeg: isPush ? 270 : 90, color: '#a78bfa', kind: 'component' as const, dashed: true },
                ]
              : []),
            ...(mu > 0 || fActual > 0
              ? [{ id: 'f', symbol: 'f', label: 'Friction', magnitudeLabel: `${round(fActual)} N`, numericN: fActual, angleDeg: 180, color: '#fbbf24', kind: 'friction' as const }]
              : []),
          ],
        },
      ],
      equations: [
        `Vertical: N = ${isPush ? 'mg + F·sinα' : 'mg − F·sinα'} = ${round(N)} N`,
        `Horizontal: F·cosα − f = m·a ⇒ a = ${round(a)} m/s²`,
      ],
      results: [
        { label: 'Normal Reaction N', value: `${round(N)} N` },
        { label: 'Friction Force f', value: `${round(fActual)} N` },
        { label: 'Acceleration a', value: `${round(a)} m/s²` },
      ],
      understanding: {
        bodies: [`Block m = ${m} kg`],
        environment: [mu > 0 ? `Rough floor (μ = ${mu})` : 'Smooth floor'],
        forcesIdentified: ['Applied F', 'Normal N', 'Weight mg', ...(mu > 0 ? ['Friction f'] : [])],
        targetsDetected: targets,
      },
    };
  }

  // 8. Vertical Motion fallback
  const m = ext.masses[0] ?? 1;
  return {
    scene: 'vertical-motion',
    title: 'Free Fall / Vertical Gravity Motion',
    subtitle: `m = ${m} kg, g = ${g} m/s²`,
    motionState: 'free-fall',
    bodies: [
      {
        id: 'proj',
        name: `Body (${m} kg)`,
        massKg: m,
        shape: 'sphere',
        axisTiltDeg: 0,
        accelerationLabel: `a = −g = −${g} m/s² ↓`,
        accelerationDirDeg: 270,
        forces: [
          { id: 'W', symbol: 'mg', label: 'Gravity', magnitudeLabel: `${round(m * g)} N`, numericN: m * g, angleDeg: 270, color: '#f43f5e', kind: 'gravity' },
        ],
      },
    ],
    equations: [`ΣFy = −mg = m·a_y  ⇒  a_y = −g = −${g} m/s²`],
    results: [
      { label: 'Gravitational Weight mg', value: `${round(m * g)} N` },
      { label: 'Vertical Acceleration', value: `−${g} m/s²` },
    ],
    understanding: {
      bodies: [`Particle/Sphere m = ${m} kg`],
      environment: ['Vertical uniform gravitational field'],
      forcesIdentified: ['Gravity mg downwards'],
      targetsDetected: targets,
    },
  };
}
