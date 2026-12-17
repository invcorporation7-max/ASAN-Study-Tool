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
        { id: 'B', label: 'Bottom', rx: 0.5, ry: 0.85, kind: 'endpoint' },
        { id: 'L', label: 'Left', rx: 0.14, ry: 0.54, kind: 'endpoint' },
        { id: 'R', label: 'Right', rx: 0.86, ry: 0.54, kind: 'endpoint' },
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
    if (sid === 'mech-wedge') {
      const flipped = getSetupParam('mech-wedge', el.params, 'flipped') === 1;
      return flipped
        ? [
            { id: 'T', label: 'Peak', rx: 0.82, ry: 0.24, kind: 'endpoint' },
            { id: 'L', label: 'Slope Base', rx: 0.12, ry: 0.86, kind: 'endpoint' },
            { id: 'R', label: 'Back Corner', rx: 0.88, ry: 0.86, kind: 'endpoint' },
            { id: 'M', label: 'Slope Mid', rx: 0.47, ry: 0.55, kind: 'endpoint' },
          ]
        : [
            { id: 'T', label: 'Peak', rx: 0.18, ry: 0.24, kind: 'endpoint' },
            { id: 'L', label: 'Back Corner', rx: 0.12, ry: 0.86, kind: 'endpoint' },
            { id: 'R', label: 'Slope Base', rx: 0.88, ry: 0.86, kind: 'endpoint' },
            { id: 'M', label: 'Slope Mid', rx: 0.53, ry: 0.55, kind: 'endpoint' },
          ];
    }
    if (sid.startsWith('elec-')) {
      const base: ElementPortDef[] = [
        { id: 'L', label: 'Terminal L', rx: 0.05, ry: 0.5, kind: 'terminal' },
        { id: 'R', label: 'Terminal R', rx: 0.95, ry: 0.5, kind: 'terminal' },
      ];
      if (sid === 'elec-rheostat') {
        const wPct = getSetupParam('elec-rheostat', el.params, 'wiperPos') / 100;
        base.push({ id: 'W', label: 'Wiper', rx: (42 + wPct * 116) / 200, ry: 0.27, kind: 'terminal' });
      }
      return base;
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
