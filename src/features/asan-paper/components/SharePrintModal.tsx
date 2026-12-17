import React, { useState } from 'react';
import { Cloud, Copy, Download, Printer, RefreshCw, Share2, X } from 'lucide-react';
import type { BoardDocument } from '../types/board';
import { exportBoardAsFile } from '../utils/storageSync';
import { exportBoardToPdf, triggerDirectPrint } from '../utils/pdfExporter';

interface Props {
  open: boolean;
  roomId: string;
  board: BoardDocument;
  connected: boolean;
  hasPendingOffline: boolean;
  userName: string;
  userColor: string;
  onClose: () => void;
  onSwitchRoom: (roomId: string) => void;
  onUpdateProfile: (name: string, color: string) => void;
  onForceSync: () => Promise<boolean>;
}

export const SharePrintModal: React.FC<Props> = ({
  open,
  roomId,
  board,
  connected,
  hasPendingOffline,
  userName,
  userColor,
  onClose,
  onSwitchRoom,
  onUpdateProfile,
  onForceSync,
}) => {
  const [roomDraft, setRoomDraft] = useState(roomId);
  const [nameDraft, setNameDraft] = useState(userName);
  const [colorDraft, setColorDraft] = useState(userColor);
  const [syncMsg, setSyncMsg] = useState('');

  if (!open) return null;

  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?room=${encodeURIComponent(roomId)}` : '';

  return (
    <div className="fixed inset-0 z-[1100] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden text-slate-800">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-blue-600" />
            <h3 className="font-bold text-sm">Room, Collaboration & Export</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div>
            <div className="font-semibold mb-1">Share Room Link</div>
            <div className="flex gap-1.5">
              <input
                readOnly
                value={shareUrl}
                className="flex-1 border border-slate-300 rounded px-2 py-1.5 asan-font-mono text-[11px] bg-slate-50"
              />
              <button
                type="button"
                onClick={() => void navigator.clipboard?.writeText(shareUrl)}
                className="px-2.5 py-1.5 rounded bg-slate-900 text-white font-medium inline-flex items-center gap-1"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
            </div>
          </div>

          <div>
            <div className="font-semibold mb-1">Switch Notebook Room ID</div>
            <div className="flex gap-1.5">
              <input
                value={roomDraft}
                onChange={(e) => setRoomDraft(e.target.value)}
                className="flex-1 border border-slate-300 rounded px-2 py-1.5 asan-font-mono"
              />
              <button
                type="button"
                onClick={() => {
                  if (roomDraft.trim()) {
                    onSwitchRoom(roomDraft.trim());
                    onClose();
                  }
                }}
                className="px-3 py-1.5 rounded bg-blue-600 text-white font-semibold"
              >
                Join
              </button>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3 space-y-2">
            <div className="font-semibold">Collaborator Identity</div>
            <div className="flex items-center gap-2">
              <input
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="flex-1 border border-slate-300 rounded px-2 py-1.5"
                placeholder="Display name"
              />
              <input
                type="color"
                value={colorDraft}
                onChange={(e) => setColorDraft(e.target.value)}
                className="w-9 h-8 rounded border border-slate-300 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => onUpdateProfile(nameDraft.trim() || 'Student', colorDraft)}
                className="px-2.5 py-1.5 rounded bg-slate-100 hover:bg-slate-200 font-semibold"
              >
                Save
              </button>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Cloud className={`w-4 h-4 ${connected ? 'text-emerald-600' : 'text-amber-600'}`} />
              <span>{connected ? 'Live Cloud Synced' : 'Offline Mode (Local Saved)'}</span>
              {hasPendingOffline && (
                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                  Pending Sync
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={async () => {
                const ok = await onForceSync();
                setSyncMsg(ok ? 'Synced cleanly to server.' : 'Server unavailable; kept safe locally.');
              }}
              className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 font-medium inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" /> Sync Now
            </button>
          </div>
          {syncMsg && <div className="text-[11px] text-blue-700">{syncMsg}</div>}

          <div className="border-t border-slate-200 pt-3 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => exportBoardAsFile(board)}
              className="py-2 rounded-lg border border-slate-200 hover:bg-slate-100 font-medium inline-flex items-center justify-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> .asan.json
            </button>
            <button
              type="button"
              onClick={() => void exportBoardToPdf(board)}
              className="py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center justify-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> Export PDF
            </button>
            <button
              type="button"
              onClick={() => void triggerDirectPrint(board)}
              className="py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold inline-flex items-center justify-center gap-1"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
