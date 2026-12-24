import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { normalizeApkDownloadUrl } from '../lib/utils';
import { StorePaymentSettings } from '../types/store';

interface AppDownloadShareModalProps {
  open: boolean;
  settings: StorePaymentSettings;
  onClose: () => void;
}

export function AppDownloadShareModal({
  open,
  settings,
  onClose,
}: AppDownloadShareModalProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [copiedKey, setCopiedKey] = useState<'apk' | 'app' | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  if (!open) return null;

  const storeName = settings.storeName || 'BICHITRA';
  const apkUrl = normalizeApkDownloadUrl(settings.apkDownloadUrl || '');
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const appDownloadPageUrl = `${origin}/?app=download`;
  const primaryShareUrl = apkUrl || appDownloadPageUrl;

  const shareText = apkUrl
    ? `Download the ${storeName} Android APK & shop directly:\n${apkUrl}\n\nOr open the store app:\n${appDownloadPageUrl}`
    : `Install & open the ${storeName} Shopping App on your phone:\n${appDownloadPageUrl}`;

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  const handleCopy = async (text: string, key: 'apk' | 'app') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setShareFeedback(null);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setShareFeedback('Could not copy automatically. Please copy the link below.');
    }
  };

  const handleNativeShare = async () => {
    setShareFeedback(null);
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${storeName} Shopping App`,
          text: apkUrl
            ? `Download the ${storeName} Android APK:`
            : `Open & install the ${storeName} Shopping App:`,
          url: primaryShareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await handleCopy(primaryShareUrl, apkUrl ? 'apk' : 'app');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Download and Share ${storeName} App`}
    >
      <div className="bg-white border border-black/15 max-w-lg w-full max-h-[92vh] overflow-y-auto">
        {/* Header with Gold Shield APK Logo */}
        <div className="px-6 py-5 bg-[#151515] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt={`${storeName} App Icon`}
              className="w-12 h-12 object-cover border border-white/15 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-amber-300/90 font-medium">
                Mobile App &amp; APK Share
              </p>
              <h2 className="font-[var(--font-display)] text-xl font-semibold truncate">
                {storeName} App Download
              </h2>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close app download dialog"
            onClick={onClose}
            className="p-2 text-white/80 hover:text-white border border-white/20 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Option 1: Direct Android APK Download (if configured by owner) */}
          {apkUrl && (
            <div className="bg-[#F7F7F5] border border-[#0F5132]/30 p-4 space-y-3">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0F5132]">
                  Android APK Package
                </span>
                <p className="text-xs text-[#52504B]">
                  Download the Android APK directly or share this APK link with customers.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <a
                  href={apkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="flex-1 py-3 px-4 bg-[#0F5132] hover:bg-[#0B3D26] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Android APK</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                </a>

                <button
                  type="button"
                  onClick={() => void handleCopy(apkUrl, 'apk')}
                  className="py-3 px-4 bg-white border border-black/15 hover:border-black/40 text-xs font-medium text-[#141413] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === 'apk' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                      <span>APK Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy APK Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Option 2: Direct Phone Installation (PWA) */}
          <div className="border border-black/10 p-4 space-y-3">
            <div className="flex items-start gap-3">
              <Smartphone className="w-5 h-5 text-[#0F5132] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[#141413]">
                  {apkUrl ? 'Or Install Directly Without APK' : 'Install BICHITRA App on Your Phone'}
                </h3>
                <p className="text-xs text-[#52504B] leading-relaxed">
                  {isInstalled
                    ? 'BICHITRA is already installed as an app on this device.'
                    : isIOS
                      ? 'On iPhone / iPad Safari: tap Share, then select "Add to Home Screen".'
                      : isInstallable
                        ? 'Tap below to install BICHITRA directly onto your Android home screen with your store icon.'
                        : 'Open this link in Chrome on Android, tap the 3-dot menu (⋮), and choose "Install app" or "Add to Home screen".'}
                </p>
              </div>
            </div>

            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={() => void install()}
                className="w-full py-2.5 px-4 bg-[#141413] hover:bg-[#0F5132] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Install {storeName} App Now</span>
              </button>
            )}
          </div>

          {/* Shareable Link Section */}
          <div className="bg-[#F7F7F5] border border-black/10 p-4 space-y-3">
            <div className="space-y-1">
              <span className="block text-xs font-semibold text-[#141413]">
                {apkUrl ? 'Share APK & App Download Link' : 'Shareable App Download Link'}
              </span>
              <p className="text-[11px] text-[#66645E]">
                Anyone who opens this link can install or download {storeName}.
              </p>
            </div>

            <div className="bg-white border border-black/10 px-3 py-2 flex items-center justify-between gap-2">
              <span className="font-[var(--font-mono)] text-[11px] text-[#141413] truncate">
                {primaryShareUrl}
              </span>
              <button
                type="button"
                onClick={() => void handleCopy(primaryShareUrl, apkUrl ? 'apk' : 'app')}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F7F7F5] border border-black/15 hover:border-black/40 text-[11px] font-medium text-[#141413] shrink-0 cursor-pointer"
              >
                {copiedKey ? (
                  <>
                    <Check className="w-3 h-3 text-[#0F5132]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            {shareFeedback && <p className="text-[11px] text-amber-800">{shareFeedback}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2.5 px-4 bg-[#128C7E] hover:bg-[#0E7065] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Share on WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="py-2.5 px-4 bg-white border border-black/20 hover:border-black/40 text-xs font-semibold text-[#141413] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>Share Link</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
