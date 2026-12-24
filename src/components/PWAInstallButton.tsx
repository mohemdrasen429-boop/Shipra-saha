import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5132] hover:underline cursor-pointer'
            : 'inline-flex items-center gap-2 px-5 py-3 border border-[#0F5132] text-[#0F5132] text-sm font-medium hover:bg-[#0F5132]/5 transition-colors whitespace-nowrap cursor-pointer'
        }
      >
        <Download className="w-4 h-4" />
        <span>Install BICHITRA App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            compact
              ? 'inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5132] hover:underline cursor-pointer'
              : 'inline-flex items-center gap-2 px-5 py-3 border border-[#0F5132] text-[#0F5132] text-sm font-medium hover:bg-[#0F5132]/5 transition-colors whitespace-nowrap cursor-pointer'
          }
        >
          <Smartphone className="w-4 h-4" />
          <span>Install App</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Install BICHITRA App on iPhone or iPad"
          >
            <div className="w-full max-w-sm bg-white border border-black/15 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-black/10 pb-3">
                <h3 className="text-base font-semibold text-[#141413]">
                  Install BICHITRA on iPhone / iPad
                </h3>
                <button
                  type="button"
                  aria-label="Close install instructions"
                  onClick={() => setShowGuide(false)}
                  className="p-1 text-[#52504B] hover:text-[#141413] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[#52504B] leading-relaxed">
                1. Tap the <strong className="text-[#141413]">Share</strong> button in Safari&apos;s toolbar.
                <br />
                2. Scroll down and tap{' '}
                <strong className="text-[#141413]">Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2.5 bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D26] cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-5 left-5 z-50 flex items-center gap-2 bg-amber-600 text-white px-3.5 py-2 text-xs font-medium shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline Mode — Showing cached storefront</span>
    </div>
  );
}
