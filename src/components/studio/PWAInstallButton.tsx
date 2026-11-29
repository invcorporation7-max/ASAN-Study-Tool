import React, { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  return (
    <>
      {!isOnline && (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-medium whitespace-nowrap shrink-0">
          <WifiOff className="w-3.5 h-3.5" />
          Offline
        </span>
      )}

      {!isInstalled && isInstallable && (
        <button
          type="button"
          onClick={() => void install()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Install App
        </button>
      )}

      {!isInstalled && !isInstallable && isIOS && (
        <>
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-sky-500/30 bg-[#0d1628] text-sky-300 hover:bg-[#13213c] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Install
          </button>

          {showIOSGuide && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
              <div className="w-full max-w-sm rounded-xl bg-[#0c1322] border border-sky-500/30 p-5 text-slate-200 shadow-2xl">
                <h3 className="text-sm font-semibold text-white">Install Studio on iOS</h3>
                <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                  1. Tap the Share button in Safari.
                  <br />
                  2. Choose Add to Home Screen to launch ASAN-Study_tool as a standalone app.
                </p>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="mt-4 w-full rounded-lg bg-sky-600 hover:bg-sky-500 py-2 text-xs font-semibold text-white"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
};
