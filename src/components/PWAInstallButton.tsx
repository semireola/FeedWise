import React, { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';

function IOSInstallModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-title"
    >
      <div className="w-full max-w-sm rounded-2xl bg-[#151E18] border border-[#2C5A3E] p-6 shadow-2xl text-[#EEF3EE]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#173322] border border-[#2C5A3E] text-[#68D391] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <h3 id="ios-install-title" className="text-base font-bold text-[#EEF3EE]">
              Install on iPhone / iPad
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close instructions"
            className="min-h-[36px] min-w-[36px] rounded-lg border border-[#314336] bg-[#101712] text-[#A4B5A8] hover:text-[#EEF3EE] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ol className="mt-4 space-y-2.5 text-sm text-[#D6E2D8] leading-relaxed">
          <li className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-[#173322] text-[#68D391] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              1
            </span>
            <span>
              Tap the <strong className="text-[#EEF3EE] inline-flex items-center gap-1">Share <Share className="w-3.5 h-3.5 inline" /></strong> button in the Safari toolbar.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-[#173322] text-[#68D391] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              2
            </span>
            <span>
              Scroll down and tap <strong className="text-[#EEF3EE]">Add to Home Screen</strong>, then confirm <strong className="text-[#EEF3EE]">Add</strong>.
            </span>
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full min-h-[44px] rounded-xl bg-[#2E8B57] hover:bg-[#369F65] text-sm font-semibold text-white transition-colors"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="min-h-[40px] px-3 py-2 rounded-xl bg-[#2E8B57] hover:bg-[#369F65] text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors shadow-sm"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[40px] px-3 py-2 rounded-xl border border-[#2C5A3E] bg-[#173322] hover:bg-[#1E422C] text-xs font-semibold text-[#8CE0AC] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>Install</span>
        </button>
        {showIOSGuide && <IOSInstallModal onClose={() => setShowIOSGuide(false)} />}
      </>
    );
  }

  return null;
};

export const PWAInstallSettingsCard: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  return (
    <section className="bg-[#151E18] border border-[#26342A] rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#EEF3EE]">App Installation &amp; Offline Mode</h2>
          <p className="mt-1 text-sm text-[#A4B5A8]">
            Install FeedWise on your phone or desktop home screen for quick launch and cached access when signal is weak at the farm.
          </p>
        </div>
        <span
          className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
            isOnline
              ? 'bg-[#173322] border-[#2C5A3E] text-[#8CE0AC]'
              : 'bg-[#2E2411] border-[#6B501D] text-[#F5C56B]'
          }`}
        >
          {isOnline ? 'Online' : 'Offline'}
        </span>
      </div>

      {isInstalled ? (
        <div className="p-3.5 rounded-xl bg-[#173322] border border-[#2C5A3E] text-sm text-[#8CE0AC] flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>FeedWise is installed and running in standalone app mode.</span>
        </div>
      ) : isInstallable ? (
        <button
          type="button"
          onClick={install}
          className="min-h-[48px] px-5 rounded-xl bg-[#2E8B57] hover:bg-[#369F65] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
        >
          <Download className="w-4 h-4" />
          <span>Install FeedWise App</span>
        </button>
      ) : isIOS ? (
        <>
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="min-h-[48px] px-5 rounded-xl border border-[#2C5A3E] bg-[#173322] hover:bg-[#1E422C] text-[#8CE0AC] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <Smartphone className="w-4 h-4" />
            <span>How to Install on iPhone / iPad</span>
          </button>
          {showIOSGuide && <IOSInstallModal onClose={() => setShowIOSGuide(false)} />}
        </>
      ) : (
        <p className="text-xs sm:text-sm text-[#96A89A]">
          To install manually, open your browser menu and choose <strong className="text-[#D6E2D8]">Install app</strong> or <strong className="text-[#D6E2D8]">Add to Home screen</strong>.
        </p>
      )}
    </section>
  );
};
