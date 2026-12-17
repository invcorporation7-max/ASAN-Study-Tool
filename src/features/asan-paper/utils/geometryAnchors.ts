import type {
  GeometryToolState,
  PageData,
  ShapeElement,
} from '../types/board';
import { sampleCurvePathWorldPoints } from './curvePathEngine';

export interface EndpointAnchor {
  x: number;
  y: number;
  kind: 'paper' | 'tool' | 'stroke' | 'shape' | 'path';
  label?: string;
}

export function extractEndpointAnchors(
  page: PageData,
  geometryTools?: GeometryToolState
): EndpointAnchor[] {
  const anchors: EndpointAnchor[] = [
    { x: page.width / 2, y: page.height / 2, kind: 'paper', label: 'Center' },
    { x: 0, y: 0, kind: 'paper' },
    { x: page.width, y: 0, kind: 'paper' },
    { x: 0, y: page.height, kind: 'paper' },
    { x: page.width, y: page.height, kind: 'paper' },
  ];

  // Ink endpoints (straight lines & freehand endpoints)
  for (const s of page.strokes) {
    if (s.points.length >= 2) {
      anchors.push({ x: s.points[0].x, y: s.points[0].y, kind: 'stroke', label: 'Ink Pt' });
      const last = s.points[s.points.length - 1];
      anchors.push({ x: last.x, y: last.y, kind: 'stroke', label: 'Ink Pt' });
    }
  }

  // Board elements corners/centers + CurvePath endpoints
  for (const el of page.elements) {
    if (el.visible === false) continue;
    anchors.push({ x: el.x + el.width / 2, y: el.y + el.height / 2, kind: 'shape', label: 'Center' });
    if (el.type === 'shape') {
      const sh = el as ShapeElement;
      anchors.push(
        { x: sh.x, y: sh.y, kind: 'shape' },
        { x: sh.x + sh.width, y: sh.y, kind: 'shape' },
        { x: sh.x, y: sh.y + sh.height, kind: 'shape' },
        { x: sh.x + sh.width, y: sh.y + sh.height, kind: 'shape' }
      );
    } else if (el.type === 'curve-path') {
      const pts = sampleCurvePathWorldPoints(el, 40);
      if (pts.length >= 2) {
        anchors.push({ x: pts[0].x, y: pts[0].y, kind: 'path', label: 'Path Start' });
        anchors.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y, kind: 'path', label: 'Path End' });
      }
    }
  }

  if (geometryTools) {
    if (geometryTools.ruler.visible) {
      anchors.push({ x: geometryTools.ruler.x, y: geometryTools.ruler.y, kind: 'tool', label: 'Ruler 0' });
    }
    if (geometryTools.protractor.visible) {
      anchors.push({ x: geometryTools.protractor.x, y: geometryTools.protractor.y, kind: 'tool', label: 'Protractor O' });
    }
    if (geometryTools.setSquare.visible) {
      anchors.push({ x: geometryTools.setSquare.x, y: geometryTools.setSquare.y, kind: 'tool', label: 'SetSq 90°' });
    }
    if (geometryTools.setSquare3060.visible) {
      anchors.push({ x: geometryTools.setSquare3060.x, y: geometryTools.setSquare3060.y, kind: 'tool', label: '30-60 90°' });
    }
  }

  return anchors;
}

export function findNearestEndpointAnchor(
  px: number,
  py: number,
  anchors: EndpointAnchor[],
  threshold = 18
): EndpointAnchor | null {
  let best: EndpointAnchor | null = null;
  let bestD = threshold;
  for (const a of anchors) {
    const d = Math.hypot(a.x - px, a.y - py);
    if (d < bestD) {
      bestD = d;
      best = a;
    }
  }
  return best;
}
