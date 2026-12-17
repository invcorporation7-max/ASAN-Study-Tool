import type { WebRtcSignalPayload } from '../types/board';

const CHUNK_SIZE = 14000;

export async function compressSignalPayload(obj: unknown, prefix: 'ASAN1Z:' | 'ASAN1P:' = 'ASAN1Z:'): Promise<string> {
  const json = JSON.stringify(obj);
  try {
    if (typeof CompressionStream !== 'undefined') {
      const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      const buf = await new Response(stream).arrayBuffer();
      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      return `${prefix}${b64}`;
    }
  } catch {
    // fallback uncompressed
  }
  const utf8 = unescape(encodeURIComponent(json));
  const b64 = btoa(utf8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `ASAN1P:${b64}`;
}

export async function decompressSignalPayload<T = unknown>(raw: string): Promise<T | null> {
  const trimmed = raw.trim();
  const isCompressed = trimmed.startsWith('ASAN1Z:');
  const isPlain = trimmed.startsWith('ASAN1P:');
  if (!isCompressed && !isPlain) {
    try {
      return JSON.parse(trimmed) as T;
    } catch {
      return null;
    }
  }
  const payload = trimmed.slice(7).replace(/-/g, '+').replace(/_/g, '/');
  const pad = payload.length % 4 ? '='.repeat(4 - (payload.length % 4)) : '';
  const bin = atob(payload + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

  if (isCompressed && typeof DecompressionStream !== 'undefined') {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const txt = await new Response(stream).text();
    return JSON.parse(txt) as T;
  }
  const json = decodeURIComponent(escape(bin));
  return JSON.parse(json) as T;
}

export function createPeerConnectionWithIceWait(
  iceServers: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }]
): RTCPeerConnection {
  return new RTCPeerConnection({ iceServers });
}

export async function waitForIceGathering(pc: RTCPeerConnection, timeoutMs = 1800): Promise<void> {
  if (pc.iceGatheringState === 'complete') return;
  await new Promise<void>((resolve) => {
    const timer = window.setTimeout(() => {
      pc.removeEventListener('icegatheringstatechange', onChange);
      resolve();
    }, timeoutMs);
    const onChange = () => {
      if (pc.iceGatheringState === 'complete') {
        window.clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onChange);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', onChange);
  });
}

export function sendChunkedOverDataChannel(dc: RTCDataChannel, messageObj: unknown) {
  if (dc.readyState !== 'open') return;
  const raw = JSON.stringify(messageObj);
  if (raw.length <= CHUNK_SIZE) {
    dc.send(raw);
    return;
  }
  const id = `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const total = Math.ceil(raw.length / CHUNK_SIZE);
  for (let idx = 0; idx < total; idx++) {
    const data = raw.slice(idx * CHUNK_SIZE, (idx + 1) * CHUNK_SIZE);
    dc.send(JSON.stringify({ __asanChunk: id, idx, total, data }));
  }
}

export class DataChannelChunkAssembler {
  private buffers = new Map<string, { total: number; parts: string[] }>();

  feed(rawText: string): unknown | null {
    try {
      const parsed = JSON.parse(rawText) as {
        __asanChunk?: string;
        idx?: number;
        total?: number;
        data?: string;
      };
      if (!parsed || typeof parsed.__asanChunk !== 'string') {
        return parsed;
      }
      const id = parsed.__asanChunk;
      const total = parsed.total || 1;
      const idx = parsed.idx || 0;
      let entry = this.buffers.get(id);
      if (!entry) {
        entry = { total, parts: new Array(total).fill('') };
        this.buffers.set(id, entry);
      }
      entry.parts[idx] = parsed.data || '';
      if (entry.parts.every((p) => p.length > 0)) {
        this.buffers.delete(id);
        return JSON.parse(entry.parts.join(''));
      }
      return null;
    } catch {
      return null;
    }
  }
}

export type OfflineQrOfferPacket = {
  s: string; // offer SDP
  u: string; // sender userId
  a: number; // host indicator
  r: string; // roomId
};

export type OfflineQrAnswerPacket = {
  s: string; // answer SDP
  u: string;
  r: string;
};

export type { WebRtcSignalPayload };
