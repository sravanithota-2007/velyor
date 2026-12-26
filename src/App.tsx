import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Building2,
  Cloud,
  CloudOff,
  Compass,
  Home,
  QrCode,
  RefreshCw,
  Settings,
  Stethoscope,
  Store,
} from 'lucide-react';
import { B2BPortalView } from './components/B2BPortalView';
import { BrandMark } from './components/BrandMark';
import { DoctorView } from './components/DoctorView';
import { HomeView } from './components/HomeView';
import { KhataView } from './components/KhataView';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { MarketView } from './components/MarketView';
import { ONBOARDED_KEY, OnboardingModal } from './components/OnboardingModal';
import { OfflineBanner } from './components/PWAInstallBanner';
import { QrTraceabilityView } from './components/QrTraceabilityView';
import { SettingsBackupModal } from './components/SettingsBackupModal';
import { ToolsView } from './components/ToolsView';
import {
  getSavedCrop,
  prefs,
  setSavedCrop,
  subscribeQueue,
  syncPendingQueue,
} from './services/api';
import { getCopy, getPolishLabels } from './services/i18n';
import type {
  AppRole,
  IndiaLocation,
  Language,
  OfflineQueueItem,
  SelectedCrop,
  TabId,
  ToolSubTab,
} from './types';

export default function App() {
  const [lang, setLang] = useState<Language>(() => prefs.getLang());
  const [role, setRole] = useState<AppRole>(() => prefs.getRole());
  const [location, setLocation] = useState<IndiaLocation>(() => prefs.getLocation());
  const [selectedCrop, setSelectedCrop] = useState<SelectedCrop>(() => getSavedCrop());
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [toolSubTab, setToolSubTab] = useState<ToolSubTab>('kashayam');
  const [qrBatchLookup, setQrBatchLookup] = useState<string | undefined>(undefined);
  const [annualSavings, setAnnualSavings] = useState<number>(() => prefs.getSavings());
  const [pendingQueue, setPendingQueue] = useState<OfflineQueueItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(() => {
    try {
      return window.localStorage.getItem(ONBOARDED_KEY) !== '1';
    } catch {
      return false;
    }
  });

  const copy = getCopy(lang);
  const polish = getPolishLabels(lang);

  useEffect(() => {
    prefs.setLang(lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    prefs.setRole(role);
  }, [role]);

  useEffect(() => {
    prefs.setLocation(location);
  }, [location]);

  useEffect(() => {
    setSavedCrop(selectedCrop);
  }, [selectedCrop]);

  useEffect(() => {
    const unsub = subscribeQueue(setPendingQueue);
    const onOnline = () => {
      syncPendingQueue().catch(() => {});
    };
    window.addEventListener('online', onOnline);
    return () => {
      unsub();
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const handleManualSync = async () => {
    setSyncing(true);
    await syncPendingQueue();
    setSyncing(false);
  };

  const handleSavingsUpdate = useCallback((amt: number) => {
    setAnnualSavings(amt);
    prefs.setSavings(amt);
  }, []);

  const handleNavigate = useCallback(
    (tab: TabId, subTarget?: string, switchRole?: AppRole) => {
      if (switchRole) setRole(switchRole);
      setActiveTab(tab);
      if (
        tab === 'tools' &&
        (subTarget === 'kashayam' ||
          subTarget === 'spray-timer' ||
          subTarget === 'carbon' ||
          subTarget === 'drone' ||
          subTarget === 'transition' ||
          subTarget === 'companion' ||
          subTarget === 'moon')
      ) {
        setToolSubTab(subTarget);
      }
      if (tab === 'qr') {
        setQrBatchLookup(subTarget);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const switchRoleMode = (nextRole: AppRole) => {
    setRole(nextRole);
    setActiveTab(nextRole === 'buyer' ? 'b2b' : 'home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const farmerNav: { id: TabId; label: string; icon: typeof Home }[] = [
    { id: 'home', label: copy.tabs.home, icon: Home },
    { id: 'doctor', label: copy.tabs.doctor, icon: Stethoscope },
    { id: 'qr', label: copy.tabs.qr, icon: QrCode },
    { id: 'tools', label: copy.tabs.tools, icon: Compass },
    { id: 'market', label: copy.tabs.market, icon: Store },
  ];

  const buyerNav: { id: TabId; label: string; icon: typeof Home }[] = [
    { id: 'b2b', label: copy.tabs.b2b, icon: Building2 },
    { id: 'qr', label: copy.tabs.qr, icon: QrCode },
    { id: 'market', label: copy.tabs.market, icon: Store },
    { id: 'khata', label: copy.tabs.khata, icon: BookOpen },
    { id: 'home', label: copy.tabs.home, icon: Home },
  ];

  const activeNav = role === 'buyer' ? buyerNav : farmerNav;

  return (
    <div className={`min-h-screen bg-[#FAF9F5] text-[#1C1917] ${lang === 'te' ? 'lang-te' : ''}`}>
      {/* Sticky Top Bar: Logo | Role Switcher + Desktop Nav | Offline Sync + Bilingual Toggle */}
      <header className="no-print sticky top-0 z-40 border-b border-[#E4DFD3] bg-[#FAF9F5]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 sm:gap-6 px-3 sm:px-6 lg:px-8">
          <button
            onClick={() => handleNavigate('home', undefined, 'farmer')}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandMark className="w-8 h-8 shrink-0" />
            <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#0F3D2E]">
              Veylor
            </span>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-5 text-sm font-semibold" aria-label="Desktop navigation">
            {activeNav.map((item) => (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id ? 'text-[#0F3D2E]' : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {item.label}
                {activeTab === item.id && (
                  <span className="absolute left-0 right-0 -bottom-[17px] h-0.5 rounded-full bg-[#84CC16]" />
                )}
              </button>
            ))}
            {role === 'farmer' && (
              <button
                onClick={() => handleNavigate('khata')}
                className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'khata' ? 'text-[#0F3D2E]' : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {copy.tabs.khata}
              </button>
            )}
          </nav>

          {/* Controls: Role Switcher, Offline Sync Pill, Telugu/English Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="inline-flex items-center p-0.5 rounded-xl bg-[#F3F1E8] border border-[#E4DFD3]">
              <button
                onClick={() => switchRoleMode('farmer')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer ${
                  role === 'farmer' ? 'bg-[#0F3D2E] text-[#84CC16]' : 'text-[#57534E]'
                }`}
              >
                {copy.farmerMode}
              </button>
              <button
                onClick={() => switchRoleMode('buyer')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer ${
                  role === 'buyer' ? 'bg-[#115E59] text-white' : 'text-[#57534E]'
                }`}
              >
                {copy.buyerMode}
              </button>
            </div>

            <button
              onClick={handleManualSync}
              title={pendingQueue.length > 0 ? 'Sync pending offline changes' : 'All changes synced'}
              className={`hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                pendingQueue.length > 0
                  ? 'bg-[#EA580C]/15 text-[#EA580C]'
                  : 'bg-[#F3F1E8] text-[#115E59]'
              }`}
            >
              {syncing ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : pendingQueue.length > 0 ? (
                <CloudOff className="w-3.5 h-3.5" />
              ) : (
                <Cloud className="w-3.5 h-3.5" />
              )}
              <span>
                {pendingQueue.length > 0
                  ? `${copy.syncPending} (${pendingQueue.length})`
                  : copy.syncedLabel}
              </span>
            </button>

            <LanguageSwitcher lang={lang} onChange={setLang} />

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title={polish.settingsBtn}
              aria-label={polish.settingsBtn}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E4DFD3] bg-[#F3F1E8] text-[#1C1917] hover:border-[#0F3D2E] hover:text-[#0F3D2E] transition cursor-pointer shrink-0"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <OfflineBanner lang={lang} onRetry={handleManualSync} retrying={syncing} />

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5 pb-24 lg:pb-12">
        {activeTab === 'home' && (
          <HomeView
            lang={lang}
            location={location}
            onLocationChange={setLocation}
            selectedCrop={selectedCrop}
            onCropChange={setSelectedCrop}
            annualSavings={annualSavings}
            onNavigate={handleNavigate}
          />
        )}
        {activeTab === 'doctor' && (
          <DoctorView
            lang={lang}
            location={location}
            selectedCrop={selectedCrop}
            onCropChange={setSelectedCrop}
            onLocationChange={setLocation}
          />
        )}
        {activeTab === 'qr' && (
          <QrTraceabilityView
            lang={lang}
            location={location}
            initialBatchLookup={qrBatchLookup}
          />
        )}
        {activeTab === 'khata' && <KhataView lang={lang} />}
        {activeTab === 'tools' && (
          <ToolsView
            lang={lang}
            location={location}
            initialSubTab={toolSubTab}
            onSavingsUpdate={handleSavingsUpdate}
          />
        )}
        {activeTab === 'market' && (
          <MarketView
            lang={lang}
            location={location}
            onLocationChange={setLocation}
            selectedCrop={selectedCrop}
            onCropChange={setSelectedCrop}
          />
        )}
        {activeTab === 'b2b' && (
          <B2BPortalView
            lang={lang}
            onInspectBatch={(batchId) => handleNavigate('qr', batchId)}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#E4DFD3] bg-[#FAF9F5]/95 backdrop-blur-md pb-safe"
        aria-label="Mobile bottom navigation"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {activeNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] gap-1 cursor-pointer ${
                  active ? 'text-[#0F3D2E]' : 'text-[#57534E]'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : 'stroke-[1.9]'}`} />
                <span className={`text-[10px] leading-none truncate max-w-full px-1 ${active ? 'font-bold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <SettingsBackupModal
        lang={lang}
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenOnboarding={() => setOnboardingOpen(true)}
      />
      <OnboardingModal
        open={onboardingOpen}
        lang={lang}
        location={location}
        selectedCrop={selectedCrop}
        onLangChange={setLang}
        onLocationChange={setLocation}
        onCropChange={setSelectedCrop}
        onFinish={() => setOnboardingOpen(false)}
      />
    </div>
  );
}
