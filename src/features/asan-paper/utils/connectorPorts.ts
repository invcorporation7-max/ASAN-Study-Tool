import type { BoardElement } from '../types/board';
import { getSetupParam } from '../data/setupParams';

export interface ElementPortDef {
  id: string;
  label: string;
  rx: number; // normalized 0..1 inside element
  ry: number;
  kind?: 'rim' | 'axle' | 'mount' | 'terminal' | 'endpoint';
}

export interface WorldPort extends ElementPortDef {
  x: number;
  y: number;
}

export function getElementPorts(el: BoardElement): ElementPortDef[] {
  if (el.type === 'shape') {
    const sid = el.shapeId;
    if (sid === 'mech-pulley') {
      const r = getSetupParam('mech-pulley', el.params, 'radius');
      const mount = getSetupParam('mech-pulley', el.params, 'mountType');
      const cy = mount === 1 ? 108 : mount === 2 ? 92 : 100;
      const ports: ElementPortDef[] = [
        { id: 'L', label: 'Left Rim', rx: (100 - r) / 200, ry: cy / 200, kind: 'rim' },
        { id: 'R', label: 'Right Rim', rx: (100 + r) / 200, ry: cy / 200, kind: 'rim' },
        { id: 'T', label: 'Top Rim', rx: 0.5, ry: (cy - r) / 200, kind: 'rim' },
        { id: 'B', label: 'Bottom Rim', rx: 0.5, ry: (cy + r) / 200, kind: 'rim' },
        { id: 'C', label: 'Axle', rx: 0.5, ry: cy / 200, kind: 'axle' },
      ];
      if (mount === 1) {
        ports.push({ id: 'A', label: 'Ceiling Mount', rx: 0.5, ry: 0.09, kind: 'mount' });
      } else if (mount === 2) {
        ports.push({ id: 'A', label: 'Floor Mount', rx: 0.5, ry: 0.91, kind: 'mount' });
      }
      return ports;
    }
    if (sid === 'mech-weight') {
      const hasHook = getSetupParam('mech-weight', el.params, 'hasHook') === 1;
      return [
        { id: 'T', label: 'Top Hook', rx: 0.5, ry: hasHook ? 0.14 : 0.22, kind: 'endpoint' },
        { id: 'B', label: 'Bottom Hook', rx: 0.5, ry: 0.85, kind: 'endpoint' },
        { id: 'L', label: 'Left Hook', rx: 0.14, ry: 0.54, kind: 'endpoint' },
        { id: 'R', label: 'Right Hook', rx: 0.86, ry: 0.54, kind: 'endpoint' },
      ];
    }
    if (sid === 'mech-mass-multi') {
      return [
        { id: 'T', label: 'Top Center', rx: 0.5, ry: 0.08, kind: 'endpoint' },
        { id: 'TL', label: 'Top Left', rx: 0.26, ry: 0.08, kind: 'endpoint' },
        { id: 'TR', label: 'Top Right', rx: 0.74, ry: 0.08, kind: 'endpoint' },
        { id: 'B', label: 'Bottom Center', rx: 0.5, ry: 0.92, kind: 'endpoint' },
        { id: 'BL', label: 'Bottom Left', rx: 0.26, ry: 0.92, kind: 'endpoint' },
        { id: 'BR', label: 'Bottom Right', rx: 0.74, ry: 0.92, kind: 'endpoint' },
        { id: 'L', label: 'Left Center', rx: 0.06, ry: 0.5, kind: 'endpoint' },
        { id: 'LT', label: 'Left Upper', rx: 0.06, ry: 0.29, kind: 'endpoint' },
        { id: 'LB', label: 'Left Lower', rx: 0.06, ry: 0.71, kind: 'endpoint' },
        { id: 'R', label: 'Right Center', rx: 0.94, ry: 0.5, kind: 'endpoint' },
        { id: 'RT', label: 'Right Upper', rx: 0.94, ry: 0.29, kind: 'endpoint' },
        { id: 'RB', label: 'Right Lower', rx: 0.94, ry: 0.71, kind: 'endpoint' },
      ];
    }
    if (sid === 'mech-spring') {
      const ext = getSetupParam('mech-spring', el.params, 'extension');
      const span = 140 * (ext / 100);
      const x1 = (100 - span / 2) / 200;
      const x2 = (100 + span / 2) / 200;
      return [
        { id: 'L', label: 'Left End', rx: x1, ry: 0.5, kind: 'endpoint' },
        { id: 'R', label: 'Right End', rx: x2, ry: 0.5, kind: 'endpoint' },
      ];
    }
    if (sid === 'mech-string') {
      return [
        { id: 'A', label: 'End A', rx: 0.05, ry: 0.5, kind: 'endpoint' },
        { id: 'B', label: 'End B', rx: 0.95, ry: 0.5, kind: 'endpoint' },
      ];
    }
    if (sid === 'mech-rod') {
      const pivotPct = getSetupParam('mech-rod', el.params, 'pivotPos') / 100;
      return [
        { id: 'L', label: 'Left End', rx: 0.08, ry: 0.46, kind: 'endpoint' },
        { id: 'R', label: 'Right End', rx: 0.92, ry: 0.46, kind: 'endpoint' },
        { id: 'P', label: 'Fulcrum', rx: 0.08 + pivotPct * 0.84, ry: 0.46, kind: 'mount' },
      ];
    }
    if (sid === 'mech-wedge' || sid === 'mech-inclined-plane') {
      const deg = getSetupParam(sid, el.params, 'inclineAngle');
      const flipped = getSetupParam(sid, el.params, 'flipped') === 1;
      const rad = (Math.max(10, Math.min(70, deg)) * Math.PI) / 180;
      const baseY = 172;
      const xMin = 20;
      const xMax = 180;
      const h = Math.min(138, (xMax - xMin) * Math.tan(rad));
      const peakY = baseY - h;
      const runX = h / Math.max(0.1, Math.tan(rad));
      const peakX = flipped ? xMax : xMin;
      const toeX = flipped ? Math.max(xMin, xMax - runX) : Math.min(xMax, xMin + runX);
      const midX = (peakX + toeX) / 2;
      const midY = (peakY + baseY) / 2;
      const lowX = peakX + (toeX - peakX) * 0.78;
      const lowY = peakY + (baseY - peakY) * 0.78;
      return [
        { id: 'T', label: 'Apex / Pulley Mount', rx: peakX / 200, ry: peakY / 200, kind: 'mount' },
        { id: 'M', label: 'Slope Midpoint', rx: midX / 200, ry: midY / 200, kind: 'endpoint' },
        { id: 'S', label: 'Lower Slope', rx: lowX / 200, ry: lowY / 200, kind: 'endpoint' },
        { id: 'L', label: flipped ? 'Slope Base' : 'Right-Angle Corner', rx: (flipped ? toeX : peakX) / 200, ry: baseY / 200, kind: 'endpoint' },
        { id: 'R', label: flipped ? 'Right-Angle Corner' : 'Slope Base', rx: (flipped ? peakX : toeX) / 200, ry: baseY / 200, kind: 'endpoint' },
        { id: 'B', label: 'Base Center', rx: (peakX + toeX) / 400, ry: baseY / 200, kind: 'endpoint' },
      ];
    }
    if (sid === 'mech-anchor') {
      const side = getSetupParam('mech-anchor', el.params, 'mountSide');
      if (side === 1) {
        return [{ id: 'H', label: 'Floor Hook', rx: 0.5, ry: 0.24, kind: 'mount' }];
      }
      if (side === 2) {
        return [{ id: 'H', label: 'Wall Hook', rx: 0.78, ry: 0.5, kind: 'mount' }];
      }
      return [{ id: 'H', label: 'Ceiling Hook', rx: 0.5, ry: 0.76, kind: 'mount' }];
    }
    if (sid === 'mech-knot') {
      return [
        { id: 'C', label: 'Knot Center', rx: 0.5, ry: 0.5, kind: 'axle' },
        { id: 'T', label: 'Top', rx: 0.5, ry: 0.3, kind: 'endpoint' },
        { id: 'B', label: 'Bottom', rx: 0.5, ry: 0.7, kind: 'endpoint' },
        { id: 'L', label: 'Left', rx: 0.3, ry: 0.5, kind: 'endpoint' },
        { id: 'R', label: 'Right', rx: 0.7, ry: 0.5, kind: 'endpoint' },
      ];
    }
    if (sid === 'mech-fixed-support') {
      return [
        { id: 'P1', label: 'Mount 1', rx: 0.14, ry: 0.78, kind: 'mount' },
        { id: 'P2', label: 'Mount 2', rx: 0.32, ry: 0.78, kind: 'mount' },
        { id: 'P3', label: 'Mount 3', rx: 0.5, ry: 0.78, kind: 'mount' },
        { id: 'P4', label: 'Mount 4', rx: 0.68, ry: 0.78, kind: 'mount' },
        { id: 'P5', label: 'Mount 5', rx: 0.86, ry: 0.78, kind: 'mount' },
      ];
    }
    if (sid === 'elec-node') {
      return [
        { id: 'C', label: 'Node Center', rx: 0.5, ry: 0.5, kind: 'terminal' },
        { id: 'T', label: 'Top', rx: 0.5, ry: 0, kind: 'terminal' },
        { id: 'R', label: 'Right', rx: 1, ry: 0.5, kind: 'terminal' },
        { id: 'B', label: 'Bottom', rx: 0.5, ry: 1, kind: 'terminal' },
        { id: 'L', label: 'Left', rx: 0, ry: 0.5, kind: 'terminal' },
      ];
    }
    if (sid === 'elec-ground') {
      return [
        { id: 'T', label: 'Ground Pin', rx: 0.5, ry: 0, kind: 'terminal' },
      ];
    }
    if (sid === 'elec-antenna') {
      return [
        { id: 'B', label: 'Feed', rx: 0.5, ry: 1, kind: 'terminal' },
      ];
    }
    if (sid === 'elec-transformer') {
      return [
        { id: 'L1', label: 'Pri Top', rx: 0, ry: 0.17, kind: 'terminal' },
        { id: 'L2', label: 'Pri Bot', rx: 0, ry: 0.83, kind: 'terminal' },
        { id: 'R1', label: 'Sec Top', rx: 1, ry: 0.17, kind: 'terminal' },
        { id: 'R2', label: 'Sec Bot', rx: 1, ry: 0.83, kind: 'terminal' },
      ];
    }
    if (sid === 'elec-npn') {
      const W = Math.max(32, el.width || 96);
      const H = Math.max(24, el.height || 96);
      const r = Math.min(W, H) * 0.34;
      const rxTop = (W / 2 + r * 0.36) / W;
      return [
        { id: 'L', label: 'Base (B)', rx: 0, ry: 0.5, kind: 'terminal' },
        { id: 'T', label: 'Collector (C)', rx: rxTop, ry: 0, kind: 'terminal' },
        { id: 'B', label: 'Emitter (E)', rx: rxTop, ry: 1, kind: 'terminal' },
      ];
    }
    if (sid === 'elec-nmos' || sid === 'elec-pmos') {
      const W = Math.max(32, el.width || 96);
      const H = Math.max(24, el.height || 96);
      const r = Math.min(W, H) * 0.34;
      const rxDS = (W / 2 + r * 0.38) / W;
      return [
        { id: 'L', label: 'Gate (G)', rx: 0, ry: (H / 2 + r * 0.42) / H, kind: 'terminal' },
        { id: 'T', label: 'Drain (D)', rx: rxDS, ry: 0, kind: 'terminal' },
        { id: 'B', label: 'Source (S)', rx: rxDS, ry: 1, kind: 'terminal' },
      ];
    }
    if (sid === 'elec-opamp') {
      return [
        { id: 'IN1', label: 'Non-Inv (+)', rx: 0, ry: 0.34, kind: 'terminal' },
        { id: 'IN2', label: 'Inv (−)', rx: 0, ry: 0.66, kind: 'terminal' },
        { id: 'OUT', label: 'Output', rx: 1, ry: 0.5, kind: 'terminal' },
        { id: 'VP', label: 'V+', rx: 0.455, ry: 0, kind: 'terminal' },
        { id: 'VN', label: 'V−', rx: 0.455, ry: 1, kind: 'terminal' },
      ];
    }
    if (sid === 'elec-relay') {
      return [
        { id: 'L1', label: 'Coil +', rx: 0, ry: 0.24, kind: 'terminal' },
        { id: 'L2', label: 'Coil −', rx: 0, ry: 0.76, kind: 'terminal' },
        { id: 'T', label: 'Contact T', rx: 0.72, ry: 0, kind: 'terminal' },
        { id: 'B', label: 'Contact B', rx: 0.72, ry: 1, kind: 'terminal' },
      ];
    }
    if (sid === 'elec-gate-and' || sid === 'elec-gate-or' || sid === 'elec-gate-nand' || sid === 'elec-gate-xor') {
      return [
        { id: 'IN1', label: 'Input A', rx: 0, ry: 0.32, kind: 'terminal' },
        { id: 'IN2', label: 'Input B', rx: 0, ry: 0.68, kind: 'terminal' },
        { id: 'Y', label: 'Output Y', rx: 1, ry: 0.5, kind: 'terminal' },
      ];
    }
    if (sid === 'elec-pushbutton') {
      const H = Math.max(24, el.height || 64);
      const ry = (H / 2 + 4) / H;
      return [
        { id: 'L', label: 'Terminal L', rx: 0, ry, kind: 'terminal' },
        { id: 'R', label: 'Terminal R', rx: 1, ry, kind: 'terminal' },
      ];
    }
    if (sid === 'elec-rheostat') {
      const W = Math.max(32, el.width || 140);
      const H = Math.max(24, el.height || 76);
      const boxW = Math.min(W * 0.56, 86);
      const bx = W / 2 - boxW / 2;
      const wPct = Math.max(0.1, Math.min(0.9, (getSetupParam('elec-rheostat', el.params, 'wiperPos') || 50) / 100));
      const ry = (H / 2 + 6) / H;
      return [
        { id: 'L', label: 'Terminal L', rx: 0, ry, kind: 'terminal' },
        { id: 'R', label: 'Terminal R', rx: 1, ry, kind: 'terminal' },
        { id: 'W', label: 'Wiper', rx: (bx + wPct * boxW) / W, ry: 0, kind: 'terminal' },
      ];
    }
    if (sid.startsWith('elec-')) {
      return [
        { id: 'L', label: 'Terminal L', rx: 0, ry: 0.5, kind: 'terminal' },
        { id: 'R', label: 'Terminal R', rx: 1, ry: 0.5, kind: 'terminal' },
      ];
    }
    if (sid === 'chem-retort-stand') {
      const clampY = getSetupParam('chem-retort-stand', el.params, 'clampY') / 100;
      const armX = getSetupParam('chem-retort-stand', el.params, 'clampArm') / 100;
      return [
        { id: 'CL', label: 'Clamp Grip', rx: armX, ry: clampY, kind: 'mount' },
        { id: 'B', label: 'Base Plate', rx: 0.5, ry: 0.92, kind: 'mount' },
      ];
    }
    if (sid === 'chem-bunsen-burner') {
      return [
        { id: 'T', label: 'Flame Tip', rx: 0.5, ry: 0.08, kind: 'mount' },
        { id: 'G', label: 'Gas Inlet', rx: 0.88, ry: 0.82, kind: 'endpoint' },
      ];
    }
    if (sid === 'chem-tripod-gauze') {
      return [
        { id: 'T', label: 'Gauze Top', rx: 0.5, ry: 0.14, kind: 'mount' },
        { id: 'B', label: 'Burner Center', rx: 0.5, ry: 0.88, kind: 'mount' },
      ];
    }
    if (sid === 'chem-test-tube' || sid === 'chem-boiling-tube') {
      return [
        { id: 'T', label: 'Tube Mouth', rx: 0.5, ry: 0.08, kind: 'endpoint' },
        { id: 'S', label: 'Side / Delivery', rx: 0.68, ry: 0.18, kind: 'endpoint' },
        { id: 'C', label: 'Clamp Waist', rx: 0.5, ry: 0.42, kind: 'mount' },
      ];
    }
    if (sid === 'chem-separating-funnel') {
      return [
        { id: 'T', label: 'Funnel Top', rx: 0.5, ry: 0.06, kind: 'endpoint' },
        { id: 'B', label: 'Stem Tip', rx: 0.5, ry: 0.96, kind: 'endpoint' },
        { id: 'C', label: 'Clamp Collar', rx: 0.5, ry: 0.36, kind: 'mount' },
      ];
    }
    if (sid === 'chem-liebig-condenser') {
      return [
        { id: 'L', label: 'Vapor Inlet', rx: 0.04, ry: 0.5, kind: 'endpoint' },
        { id: 'R', label: 'Condensate Outlet', rx: 0.96, ry: 0.5, kind: 'endpoint' },
        { id: 'WI', label: 'Water In', rx: 0.72, ry: 0.9, kind: 'endpoint' },
        { id: 'WO', label: 'Water Out', rx: 0.28, ry: 0.1, kind: 'endpoint' },
        { id: 'C', label: 'Jacket Clamp', rx: 0.5, ry: 0.5, kind: 'mount' },
      ];
    }
    if (sid === 'chem-gas-jar') {
      const inv = getSetupParam('chem-gas-jar', el.params, 'inverted') === 1;
      return [
        { id: 'M', label: inv ? 'Jar Mouth (Bottom)' : 'Jar Mouth (Top)', rx: 0.5, ry: inv ? 0.94 : 0.06, kind: 'endpoint' },
        { id: 'C', label: 'Jar Clamp', rx: 0.5, ry: 0.48, kind: 'mount' },
      ];
    }
    if (sid === 'chem-water-trough') {
      return [
        { id: 'S', label: 'Beehive Delivery Slot', rx: 0.52, ry: 0.58, kind: 'endpoint' },
        { id: 'L', label: 'Left Rim', rx: 0.12, ry: 0.26, kind: 'endpoint' },
        { id: 'R', label: 'Right Rim', rx: 0.88, ry: 0.26, kind: 'endpoint' },
      ];
    }
    if (sid === 'titration-burette') {
      return [
        { id: 'T', label: 'Burette Top', rx: 0.38, ry: 0.07, kind: 'endpoint' },
        { id: 'B', label: 'Flask Base', rx: 0.38, ry: 0.94, kind: 'endpoint' },
        { id: 'CL', label: 'Stand Clamp', rx: 0.38, ry: 0.32, kind: 'mount' },
      ];
    }
    if (sid === 'conical-flask') {
      return [
        { id: 'T', label: 'Flask Neck', rx: 0.5, ry: 0.11, kind: 'endpoint' },
        { id: 'L', label: 'Side Port L', rx: 0.38, ry: 0.22, kind: 'endpoint' },
        { id: 'R', label: 'Side Port R', rx: 0.62, ry: 0.22, kind: 'endpoint' },
      ];
    }
    if (sid === 'round-bottom-flask') {
      return [
        { id: 'T', label: 'Flask Neck', rx: 0.5, ry: 0.09, kind: 'endpoint' },
        { id: 'S', label: 'Sidearm', rx: 0.6, ry: 0.22, kind: 'endpoint' },
        { id: 'B', label: 'Heating Base', rx: 0.5, ry: 0.72, kind: 'mount' },
      ];
    }
    if (sid === 'graduated-beaker' || sid === 'chem-measuring-cylinder' || sid === 'chem-evaporating-dish') {
      return [
        { id: 'T', label: 'Top Mouth', rx: 0.5, ry: 0.16, kind: 'endpoint' },
        { id: 'B', label: 'Base', rx: 0.5, ry: 0.88, kind: 'mount' },
      ];
    }
    if (sid === 'chem-thermometer') {
      return [
        { id: 'T', label: 'Top Stem', rx: 0.5, ry: 0.08, kind: 'endpoint' },
        { id: 'B', label: 'Bulb Tip', rx: 0.5, ry: 0.9, kind: 'endpoint' },
      ];
    }
  }

  return [
    { id: 'T', label: 'Top', rx: 0.5, ry: 0 },
    { id: 'R', label: 'Right', rx: 1, ry: 0.5 },
    { id: 'B', label: 'Bottom', rx: 0.5, ry: 1 },
    { id: 'L', label: 'Left', rx: 0, ry: 0.5 },
    { id: 'C', label: 'Center', rx: 0.5, ry: 0.5 },
  ];
}

export function getPortWorldPos(el: BoardElement, portId?: string): { x: number; y: number } {
  const ports = getElementPorts(el);
  const p = (portId && ports.find((pt) => pt.id === portId)) || ports[0] || { rx: 0.5, ry: 0.5 };
  const lx = (p.rx - 0.5) * el.width;
  const ly = (p.ry - 0.5) * el.height;
  const rad = ((el.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  return {
    x: cx + lx * cos - ly * sin,
    y: cy + lx * sin + ly * cos,
  };
}

export function getAllPortsWorld(el: BoardElement): WorldPort[] {
  return getElementPorts(el).map((p) => {
    const pos = getPortWorldPos(el, p.id);
    return { ...p, x: pos.x, y: pos.y };
  });
}

export function inferPreferredPort(
  fromEl: BoardElement,
  toEl: BoardElement,
  excludedPorts: Set<string> = new Set()
): { fromPortId: string; toPortId: string } {
  const fromPorts = getAllPortsWorld(fromEl).filter((p) => !excludedPorts.has(`${fromEl.id}:${p.id}`));
  const toPorts = getAllPortsWorld(toEl).filter((p) => !excludedPorts.has(`${toEl.id}:${p.id}`));
  const fList = fromPorts.length ? fromPorts : getAllPortsWorld(fromEl);
  const tList = toPorts.length ? toPorts : getAllPortsWorld(toEl);

  let bestFrom = fList[0]?.id || 'R';
  let bestTo = tList[0]?.id || 'L';
  let bestDist = Infinity;

  for (const fp of fList) {
    for (const tp of tList) {
      const d = Math.hypot(tp.x - fp.x, tp.y - fp.y);
      if (d < bestDist) {
        bestDist = d;
        bestFrom = fp.id;
        bestTo = tp.id;
      }
    }
  }
  return { fromPortId: bestFrom, toPortId: bestTo };
}
