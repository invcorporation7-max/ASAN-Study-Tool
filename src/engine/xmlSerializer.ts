import type { Edge } from '@xyflow/react';
import {
  BlockNode,
  GeneratorSource,
  ObjectEditAttachment,
  ObjectOverride,
  ReferenceFrameSpec,
  SceneObjectSpec,
  SlicePlaneState,
} from '../types/studio';
import { StudioFlowNode } from './nodeGraphEngine';

export interface StudioXMLPayload {
  activePresetId: string;
  generatorSource: GeneratorSource;
  blocks: BlockNode[];
  flowNodes: StudioFlowNode[];
  flowEdges: Edge[];
  sliceObjects: SceneObjectSpec[];
  manualObjects: SceneObjectSpec[];
  overrides: Record<string, ObjectOverride>;
  objectAttachments: Record<string, ObjectEditAttachment[]>;
  deletedIds: string[];
  slicePlane: SlicePlaneState;
  simTime: number;
  timeSpeed: number;
  isPlaying: boolean;
  zoomScale: number;
  showMotionCurves: boolean;
  showReferenceFrames?: boolean;
  hiddenFrameIds?: string[];
  customFrames?: ReferenceFrameSpec[];
  allObjects: SceneObjectSpec[];
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function serializeStudioToXML(payload: StudioXMLPayload): string {
  const jsonState = JSON.stringify(payload);
  const cdataSafe = jsonState.replace(/]]>/g, ']]]]><![CDATA[>');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<ASANStudio3D version="2.1" exportedAt="${new Date().toISOString()}" generator="${escapeXml(payload.generatorSource)}" objectCount="${payload.allObjects.length}">`,
    `  <SlicePlane position="${payload.slicePlane.position.join(',')}" rotation="${payload.slicePlane.rotation.join(',')}" clipEnabled="${payload.slicePlane.clipEnabled}" />`,
    '  <ObjectsSummary>',
    ...payload.allObjects.map(
      (obj) =>
        `    <Object id="${escapeXml(obj.id)}" name="${escapeXml(obj.name)}" shape="${escapeXml(obj.shapeKind)}" source="${escapeXml(obj.source)}" position="${obj.basePosition.join(',')}" color="${escapeXml(obj.material.color)}" />`
    ),
    '  </ObjectsSummary>',
    `  <StudioProjectJSON><![CDATA[${cdataSafe}]]></StudioProjectJSON>`,
    '</ASANStudio3D>',
  ].join('\n');
}

export function downloadStudioXML(payload: StudioXMLPayload, filenamePrefix = 'asan-3d-studio') {
  const xml = serializeStudioToXML(payload);
  const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenamePrefix}-${Date.now()}.xml`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseStudioFromXML(xmlText: string): Partial<StudioXMLPayload> | null {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'application/xml');
    const jsonNode = doc.querySelector('StudioProjectJSON');
    if (jsonNode?.textContent) {
      const parsed = JSON.parse(jsonNode.textContent);
      if (parsed && typeof parsed === 'object') {
        return parsed as Partial<StudioXMLPayload>;
      }
    }
    return null;
  } catch {
    return null;
  }
}
