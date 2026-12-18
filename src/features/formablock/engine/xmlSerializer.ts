import type { Edge } from '@xyflow/react';
import {
  BlockNode,
  CustomReferenceFrame,
  FixedCameraGazeState,
  GeneratorSource,
  ObjectEditAttachment,
  ObjectOverride,
  ReferenceFrameState,
  SceneObjectSpec,
  SlicePlaneState,
} from '../types/studio';
import { StudioFlowNode } from './nodeGraphEngine';

export interface StudioSnapshot {
  version: string;
  activePresetId?: string;
  generatorSource?: GeneratorSource;
  blocks: BlockNode[];
  objects?: SceneObjectSpec[];
  nodes?: StudioFlowNode[];
  edges?: Edge[];
  flowNodes?: StudioFlowNode[];
  flowEdges?: Edge[];
  sliceObjects?: SceneObjectSpec[];
  manualObjects?: SceneObjectSpec[];
  overrides: Record<string, ObjectOverride>;
  objectScripts?: Record<string, BlockNode[]>;
  objectAttachments?: Record<string, ObjectEditAttachment[]>;
  deletedIds?: string[];
  slicePlane: SlicePlaneState;
  referenceFrame?: ReferenceFrameState;
  frames: CustomReferenceFrame[];
  activeFrameId: string;
  cameraFrameId: string | null;
  boundaryRadius: number;
  simTime?: number;
  timeSpeed?: number;
  isPlaying?: boolean;
  zoomScale?: number;
  showMotionCurves?: boolean;
  fixedCameraGaze?: FixedCameraGazeState | boolean;
  savedAt?: string;
}

export function serializeStudioToXML(state: StudioSnapshot): string {
  const json = JSON.stringify(state);
  const safeCdata = json.replace(/]]>/g, ']]]]><![CDATA[>');
  const objCount =
    (state.objects?.length ?? 0) +
    (state.sliceObjects?.length ?? 0) +
    (state.manualObjects?.length ?? 0);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<FormaBlockProject version="1.0" exportedAt="${new Date().toISOString()}">`,
    `  <Meta presetId="${state.activePresetId || 'custom'}" generatorSource="${state.generatorSource || 'blocks'}" objects="${objCount}" />`,
    `  <StudioStatePayload><![CDATA[${safeCdata}]]></StudioStatePayload>`,
    '</FormaBlockProject>',
  ].join('\n');
}

export function downloadStudioXML(state: StudioSnapshot, filename = 'formablock-scene.xml') {
  const xml = serializeStudioToXML(state);
  const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseStudioFromXML(xmlText: string): StudioSnapshot | null {
  try {
    const startTag = '<StudioStatePayload><![CDATA[';
    const endTag = ']]></StudioStatePayload>';
    const s = xmlText.indexOf(startTag);
    const e = xmlText.lastIndexOf(endTag);
    if (s !== -1 && e !== -1 && e > s) {
      const payload = xmlText
        .slice(s + startTag.length, e)
        .replace(/]]]]><!\[CDATA\[>/g, ']]>');
      return JSON.parse(payload) as StudioSnapshot;
    }
    // Try direct JSON fallback
    const trimmed = xmlText.trim();
    if (trimmed.startsWith('{')) {
      return JSON.parse(trimmed) as StudioSnapshot;
    }
    return null;
  } catch {
    return null;
  }
}
