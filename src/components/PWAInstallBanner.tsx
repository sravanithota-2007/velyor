import { useState } from 'react';
import { Download, RefreshCw, Share, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { prefs } from '../services/api';
import { getCopy, getPolishLabels } from '../services/i18n';
import type { Language } from '../types';
import { BrandMark } from './BrandMark';

export function PWAInstallBanner({ lang }: { lang: Language }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(() => prefs.getPwaDismissed());
  const [showGuide, setShowGuide] = useState(false);
  const copy = getCopy(lang);

  if (isInstalled || dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    prefs.setPwaDismissed(true);
  };

  const handleAction = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <div className="no-print flex items-center justify-between gap-3 rounded-2xl bg-[#0F3D2E] px-4 py-3 text-[#FAF9F5]">
        <div className="flex items-center gap-3 min-w-0">
          <BrandMark className="w-9 h-9 shrink-0 ring-1 ring-white/15 rounded-xl" />
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">{copy.installTitle}</p>
            <p className="text-xs text-[#FAF9F5]/75 truncate">{copy.installSubtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleAction}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#84CC16] px-3.5 py-2 text-xs font-bold text-[#0F3D2E] hover:bg-[#99de2b] active:scale-[0.98] transition whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {copy.installBtn}
          </button>
          <button
            onClick={handleDismiss}
            aria-label={copy.dismiss}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#FAF9F5]/70 hover:bg-white/10 hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1917]/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#FAF9F5] p-6 text-[#1C1917] shadow-2xl border border-[#E4DFD3]">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">{copy.installTitle}</h3>
              <button
                onClick={() => setShowGuide(false)}
                className="h-9 w-9 rounded-xl flex items-center justify-center hover:bg-[#F3F1E8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {isIOS ? (
              <div className="mt-4 space-y-2.5 text-sm text-[#57534E]">
                <p className="flex items-center gap-2 font-medium text-[#1C1917]">
                  <Share className="w-4 h-4 text-[#0F3D2E]" />
                  {lang === 'te' ? 'iPhone / iPad Safari లో:' : 'On iPhone / iPad Safari:'}
                </p>
                <p>
                  {lang === 'te'
                    ? '1. కింద ఉన్న Share బటన్ నొక్కండి.'
                    : '1. Tap the Share button in the Safari toolbar.'}
                </p>
                <p>
                  {lang === 'te'
                    ? '2. కిందకి స్క్రోల్ చేసి "Add to Home Screen" ఎంచుకోండి.'
                    : '2. Scroll down and tap "Add to Home Screen".'}
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5 text-sm text-[#57534E]">
                <p className="font-medium text-[#1C1917]">
                  {lang === 'te' ? 'Android Chrome లో:' : 'On Android Chrome:'}
                </p>
                <p>
                  {lang === 'te'
                    ? '1. పైన కుడి మూలలోని 3 చుక్కల (⋮) మెనూ నొక్కండి.'
                    : '1. Tap the three-dot menu (⋮) in the top right.'}
                </p>
                <p>
                  {lang === 'te'
                    ? '2. "Add to Home screen" లేదా "Install app" నొక్కండి.'
                    : '2. Tap "Add to Home screen" or "Install app".'}
                </p>
              </div>
            )}
            <button
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-[#0F3D2E] text-sm font-semibold text-[#FAF9F5] hover:bg-[#165440] transition cursor-pointer"
            >
              {lang === 'te' ? 'సరే' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineBanner({
  lang,
  onRetry,
  retrying = false,
}: {
  lang: Language;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  const polish = getPolishLabels(lang);
  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print border-b border-[#FDBA74] bg-[#FFF7ED] text-[#7C2D12]"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6 lg:px-8 py-2">
        <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
          <WifiOff className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5 sm:mt-0" />
          <p className="text-xs leading-snug">
            <span className="font-extrabold">{polish.offlineBannerTitle}:</span>{' '}
            <span>{polish.offlineBannerBody}</span>
          </p>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-[#EA580C] px-3 text-[11px] font-bold text-white hover:bg-[#C2410C] cursor-pointer disabled:opacity-60 shrink-0"
          >
            <RefreshCw className={`w-3 h-3 ${retrying ? 'animate-spin' : ''}`} />
            {polish.retryBtn}
          </button>
        )}
      </div>
    </div>
  );
}
