import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, QrCode, Smartphone, Wifi, WifiOff, X } from 'lucide-react';
import {
  compressSignalPayload,
  createPeerConnectionWithIceWait,
  decompressSignalPayload,
  waitForIceGathering,
} from '../utils/companionRtc';

interface Props {
  open: boolean;
  roomId: string;
  connectionMode: 'ws-relay' | 'webrtc-lan' | 'webrtc-offline';
  padConnected: boolean;
  onClose: () => void;
  onSwitchToPadMode: () => void;
  onAttachOfflineDataChannel: (dc: RTCDataChannel, pc: RTCPeerConnection) => void;
}

export const CompanionPairModal: React.FC<Props> = ({
  open,
  roomId,
  connectionMode,
  padConnected,
  onClose,
  onSwitchToPadMode,
  onAttachOfflineDataChannel,
}) => {
  const [padQrDataUrl, setPadQrDataUrl] = useState('');
  const [offerQrDataUrl, setOfferQrDataUrl] = useState('');
  const [offerString, setOfferString] = useState('');
  const [answerInput, setAnswerInput] = useState('');
  const [offlinePc, setOfflinePc] = useState<RTCPeerConnection | null>(null);
  const [statusMsg, setStatusMsg] = useState('');

  const baseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?asanPad=${encodeURIComponent(roomId)}` : '';

  useEffect(() => {
    if (!open || !baseUrl) return;
    void QRCode.toDataURL(baseUrl, { width: 220, margin: 1 }).then(setPadQrDataUrl).catch(() => {});
  }, [open, baseUrl]);

  if (!open) return null;

  const generateOfflineOffer = async () => {
    setStatusMsg('Generating compressed offline WebRTC offer...');
    try {
      const pc = createPeerConnectionWithIceWait([]);
      const dc = pc.createDataChannel('asan-pad', { ordered: true });
      dc.onopen = () => {
        onAttachOfflineDataChannel(dc, pc);
        setStatusMsg('Offline WebRTC P2P Connected!');
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIceGathering(pc, 1800);
      const token = await compressSignalPayload({
        s: pc.localDescription?.sdp || '',
        t: 'offer',
        r: roomId,
      });
      setOfflinePc(pc);
      setOfferString(token);
      const qr = await QRCode.toDataURL(token, { width: 240, margin: 1 });
      setOfferQrDataUrl(qr);
      setStatusMsg('Scan this Offer QR on phone, then paste the phone Answer code below.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to generate offline offer.');
    }
  };

  const applyOfflineAnswer = async () => {
    if (!offlinePc || !answerInput.trim()) return;
    try {
      const parsed = await decompressSignalPayload<{ s?: string; sdp?: string }>(answerInput.trim());
      const sdp = parsed?.s || parsed?.sdp;
      if (!sdp) {
        setStatusMsg('Invalid ASAN1Z/ASAN1P Answer code.');
        return;
      }
      await offlinePc.setRemoteDescription({ type: 'answer', sdp });
      setStatusMsg('Answer applied! Waiting for DataChannel handshake...');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to apply Answer.');
    }
  };

  return (
    <div className="fixed inset-0 z-[1100] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden text-slate-800">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-blue-600" />
            <h3 className="font-bold text-sm">Mobile Stylus Pad Pairing</h3>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                padConnected
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {connectionMode}
            </span>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div className="flex flex-col items-center p-3 rounded-xl border border-slate-200 bg-slate-50">
              {padQrDataUrl ? (
                <img src={padQrDataUrl} alt="Companion Pad QR" className="w-44 h-44 rounded" />
              ) : (
                <div className="w-44 h-44 flex items-center justify-center text-xs text-slate-500">Generating QR...</div>
              )}
              <div className="mt-2 text-[11px] font-medium text-slate-600 text-center">
                Scan on phone/tablet to open edge-to-edge Stylus Pad
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Wifi className="w-3.5 h-3.5 text-blue-600" />
                  Room Code & Direct Link
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    readOnly
                    value={baseUrl}
                    className="flex-1 border border-slate-300 rounded px-2 py-1.5 text-[11px] asan-font-mono bg-slate-50"
                  />
                  <button
                    type="button"
                    onClick={() => void navigator.clipboard?.writeText(baseUrl)}
                    className="px-2.5 py-1.5 rounded bg-slate-900 text-white font-medium inline-flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={onSwitchToPadMode}
                className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                Switch This Device to Stylus Pad Mode
              </button>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                Zero-Internet Offline QR P2P Handshake
              </div>
              <button
                type="button"
                onClick={() => void generateOfflineOffer()}
                className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-semibold inline-flex items-center gap-1"
              >
                <QrCode className="w-3.5 h-3.5" /> Generate Offer QR
              </button>
            </div>

            {offerQrDataUrl && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div className="flex flex-col items-center">
                  <img src={offerQrDataUrl} alt="Offline Offer QR" className="w-40 h-40" />
                  <textarea
                    readOnly
                    value={offerString}
                    rows={2}
                    className="w-full mt-2 text-[10px] asan-font-mono border border-slate-300 rounded p-1"
                  />
                </div>
                <div className="space-y-2 text-xs">
                  <div className="font-semibold">Paste Phone Answer (`ASAN1P:` / `ASAN1Z:`)</div>
                  <textarea
                    value={answerInput}
                    onChange={(e) => setAnswerInput(e.target.value)}
                    placeholder="Paste ASAN1Z:... or ASAN1P:... answer from phone"
                    rows={4}
                    className="w-full border border-slate-300 rounded p-2 text-[11px] asan-font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => void applyOfflineAnswer()}
                    className="w-full py-1.5 rounded bg-emerald-600 text-white font-semibold"
                  >
                    Connect Offline WebRTC
                  </button>
                </div>
              </div>
            )}

            {statusMsg && <div className="text-[11px] text-blue-700 font-medium">{statusMsg}</div>}
          </div>
        </div>
      </div>
    </div>
  );
};
