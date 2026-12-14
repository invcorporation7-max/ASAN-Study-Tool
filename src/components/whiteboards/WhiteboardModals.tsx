import React, { useEffect, useState } from 'react';
import { Check, CloudUpload, Copy, Eye, Mail, Pencil, Printer, Send, Share2, Users, X } from 'lucide-react';
import QRCode from 'qrcode';
import { apiFetch } from '../../lib/api';
import type { WhiteboardSharePermission } from '../../types';

export const CollaborateShareModal: React.FC<{
  open: boolean;
  roomId: string;
  boardTitle: string;
  displayName: string;
  pageCount: number;
  collaborators: { userId: string; name: string; color: string }[];
  isSignedIn: boolean;
  onChangeDisplayName: (name: string) => void;
  onJoinRoom: (nextRoomId: string) => void;
  onSharePdf: () => Promise<void>;
  onSavePdfToMasterDrive: () => Promise<void>;
  onDirectPrint: () => void;
  onClose: () => void;
}> = ({
  open,
  roomId,
  boardTitle,
  displayName,
  pageCount,
  collaborators,
  isSignedIn,
  onChangeDisplayName,
  onJoinRoom,
  onSharePdf,
  onSavePdfToMasterDrive,
  onDirectPrint,
  onClose,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [joinInput, setJoinInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [accessMode, setAccessMode] = useState<WhiteboardSharePermission>('collab');
  const [mailRecipient, setMailRecipient] = useState('');
  const [mailNote, setMailNote] = useState('');
  const [mailPermission, setMailPermission] = useState<WhiteboardSharePermission>('collab');
  const [mailBusy, setMailBusy] = useState(false);
  const [mailFeedback, setMailFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const liveLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?room=${encodeURIComponent(roomId)}&access=${accessMode}`
      : `/?room=${encodeURIComponent(roomId)}&access=${accessMode}`;

  useEffect(() => {
    if (!open) return;
    void QRCode.toDataURL(liveLink, { width: 172, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [open, liveLink]);

  if (!open) return null;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(liveLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const shareLink = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `ASAN Paper · ${boardTitle}`,
          text:
            accessMode === 'view'
              ? `View-only whiteboard link for room ${roomId}`
              : `Join collaborative whiteboard room ${roomId}`,
          url: liveLink,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await copyLink();
    setStatusMsg(
      accessMode === 'view'
        ? 'View-only whiteboard link copied to clipboard.'
        : 'Collaborative link copied to clipboard.'
    );
  };

  const sendViaToolMail = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = mailRecipient.trim();
    if (!target) {
      setMailFeedback({ kind: 'err', text: 'Enter recipient @username, UID, or email.' });
      return;
    }
    setMailBusy(true);
    setMailFeedback(null);
    try {
      const modeLabel = mailPermission === 'view' ? 'View Only' : 'Collaborate (Edit)';
      const cleanTitle = boardTitle.trim() || 'Shared Whiteboard';
      await apiFetch('/api/messages', {
        method: 'POST',
        body: JSON.stringify({
          recipients: [target],
          visibility: 'direct',
          subject: `Whiteboard Share (${modeLabel}): ${cleanTitle}`,
          body: `${displayName || 'A teammate'} shared the whiteboard "${cleanTitle}" (Room: ${roomId}) with ${modeLabel} access.${
            mailNote.trim() ? `\n\nNote: ${mailNote.trim()}` : ''
          }`,
          questionSpec: {
            kind: 'whiteboard_share',
            roomId,
            boardTitle: cleanTitle,
            permission: mailPermission,
          },
        }),
      });
      setMailFeedback({
        kind: 'ok',
        text: `Sent ${modeLabel} whiteboard invite to ${target} via Tool Mail.`,
      });
      setMailRecipient('');
      setMailNote('');
    } catch (err) {
      setMailFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to send Tool Mail invite.',
      });
    } finally {
      setMailBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/65 p-3 sm:p-5 no-print">
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-slate-100">
            <Users className="w-4 h-4 text-blue-600" />
            <span>Collaborate, Share &amp; Print</span>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
            <span>
              Room ID: <strong className="font-mono text-blue-600">{roomId}</strong> · {pageCount} A4 page(s)
            </span>
            <span className="font-mono">{collaborators.length} active collaborator(s)</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
            <div className="sm:col-span-2 space-y-3">
              <div>
                <label className="block text-slate-500 mb-1">Your Display Name</label>
                <input
                  value={displayName}
                  onChange={(e) => onChangeDisplayName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-slate-500">Share Link Access</label>
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950">
                    <button
                      type="button"
                      onClick={() => setAccessMode('collab')}
                      className={`px-2 py-0.5 rounded-md inline-flex items-center gap-1 font-medium ${
                        accessMode === 'collab'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Pencil className="w-3 h-3" /> Collaborate
                    </button>
                    <button
                      type="button"
                      onClick={() => setAccessMode('view')}
                      className={`px-2 py-0.5 rounded-md inline-flex items-center gap-1 font-medium ${
                        accessMode === 'view'
                          ? 'bg-amber-600 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Eye className="w-3 h-3" /> View Only
                    </button>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <input
                    readOnly
                    value={liveLink}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => void copyLink()}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-medium inline-flex items-center gap-1"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>
            <div className="flex flex-col items-center justify-center p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="Join Room QR" className="w-32 h-32" />
              ) : (
                <div className="w-32 h-32 flex items-center justify-center text-slate-400">QR</div>
              )}
              <span className="mt-1 text-[10px] font-mono text-slate-500">
                {accessMode === 'view' ? 'Scan · View Only' : 'Scan · Collaborate'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <button
              type="button"
              onClick={() => void shareLink()}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 font-medium inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Share2 className="w-3.5 h-3.5" /> Share Link
            </button>
            <button
              type="button"
              onClick={async () => {
                setStatusMsg('Preparing A4 PDF...');
                await onSharePdf();
                setStatusMsg('PDF shared / exported.');
              }}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 font-medium inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Share2 className="w-3.5 h-3.5 text-blue-600" /> Share PDF
            </button>
            <button
              type="button"
              disabled={!isSignedIn}
              onClick={async () => {
                setStatusMsg('Uploading PDF to Master Drive...');
                try {
                  await onSavePdfToMasterDrive();
                  setStatusMsg('Saved PDF to your Master Drive folder!');
                } catch (err) {
                  setStatusMsg(err instanceof Error ? err.message : 'Drive upload failed.');
                }
              }}
              className="px-3 py-2 rounded-lg bg-blue-600 text-white font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-blue-700 disabled:opacity-50"
            >
              <CloudUpload className="w-3.5 h-3.5" /> Save to Drive
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                setTimeout(onDirectPrint, 80);
              }}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 font-medium inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Printer className="w-3.5 h-3.5" /> Direct Print
            </button>
          </div>

          {statusMsg && (
            <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{statusMsg}</div>
          )}

          {/* Share via Tool Mail */}
          <form
            onSubmit={sendViaToolMail}
            className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <Mail className="w-3.5 h-3.5 text-blue-600" />
                <span>Share Whiteboard via Tool Mail</span>
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => setMailPermission('collab')}
                  className={`px-2 py-0.5 rounded-md inline-flex items-center gap-1 font-medium ${
                    mailPermission === 'collab'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Pencil className="w-3 h-3" /> Collaborate (Edit)
                </button>
                <button
                  type="button"
                  onClick={() => setMailPermission('view')}
                  className={`px-2 py-0.5 rounded-md inline-flex items-center gap-1 font-medium ${
                    mailPermission === 'view'
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Eye className="w-3 h-3" /> View Only
                </button>
              </div>
            </div>

            {!isSignedIn ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Sign in to send direct whiteboard collaboration or view-only invites through Tool Mail.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={mailRecipient}
                    onChange={(e) => setMailRecipient(e.target.value)}
                    placeholder="Recipient @username, UID, or email..."
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                  />
                  <input
                    value={mailNote}
                    onChange={(e) => setMailNote(e.target.value)}
                    placeholder="Optional message note..."
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {mailPermission === 'view'
                      ? 'Recipient can open and read all pages & copy to own board, without editing yours.'
                      : 'Recipient can edit strokes, diagrams, and pages live with you.'}
                  </span>
                  <button
                    type="submit"
                    disabled={mailBusy}
                    className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {mailBusy ? 'Sending...' : 'Send Invite'}
                  </button>
                </div>
                {mailFeedback && (
                  <div
                    className={`text-[11px] font-medium ${
                      mailFeedback.kind === 'ok'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {mailFeedback.text}
                  </div>
                )}
              </>
            )}
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (joinInput.trim()) {
                onJoinRoom(joinInput.trim());
                setJoinInput('');
              }
            }}
            className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
          >
            <input
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)}
              placeholder="Switch or Join Room Code (e.g. physics-101)..."
              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-white dark:text-slate-900 text-white font-semibold">
              Join
            </button>
          </form>

          {collaborators.length > 0 && (
            <div className="pt-1">
              <div className="text-[11px] font-semibold text-slate-500 mb-1">Active Collaborators</div>
              <div className="flex flex-wrap gap-2 text-[11px]">
                {collaborators.map((c) => (
                  <span key={c.userId} className="inline-flex items-center gap-1.5 font-medium">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                    {c.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

