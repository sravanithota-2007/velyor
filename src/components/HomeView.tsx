import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  FlaskConical,
  Leaf,
  Plane,
  QrCode,
  Route,
  ShieldCheck,
  Sprout,
} from 'lucide-react';
import { getCropDisplayName } from '../data/cropsCatalog';
import { useSpeechSynthesis } from '../hooks/useVoice';
import { fetchWeather } from '../services/api';
import { getCopy, tBi } from '../services/i18n';
import type {
  AppRole,
  IndiaLocation,
  Language,
  PestAlert,
  SelectedCrop,
  TabId,
  WeatherData,
} from '../types';
import { CropCatalogPicker } from './CropCatalogPicker';
import { FieldMediaGallery } from './FieldMediaGallery';
import { FieldSoilMoistureCard } from './FieldSoilMoistureCard';
import { HeroCarousel } from './HeroCarousel';
import { LocalWeatherSprayCard } from './LocalWeatherSprayCard';
import { LocationSearchPicker } from './LocationSearchPicker';
import { NeighborhoodPestRadarCard } from './NeighborhoodPestRadarCard';
import { PWAInstallBanner } from './PWAInstallBanner';
import { VoiceFirstAssistantCard } from './VoiceFirstAssistantCard';

interface HomeViewProps {
  lang: Language;
  location: IndiaLocation;
  onLocationChange: (loc: IndiaLocation) => void;
  selectedCrop: SelectedCrop;
  onCropChange: (crop: SelectedCrop) => void;
  annualSavings: number;
  onNavigate: (tab: TabId, subTarget?: string, switchRole?: AppRole) => void;
}


export function HomeView({
  lang,
  location,
  onLocationChange,
  selectedCrop,
  onCropChange,
  annualSavings,
  onNavigate,
}: HomeViewProps) {
  const copy = getCopy(lang);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [selectedAlert, setSelectedAlert] = useState<PestAlert | null>(null);

  const { isSpeaking, speak, stop: stopSpeaking } = useSpeechSynthesis();

  useEffect(() => {
    let active = true;
    setWeatherLoading(true);
    fetchWeather(location)
      .then((data) => {
        if (!active) return;
        setWeather(data);
        setSelectedAlert(data.pestAlerts[0] || null);
      })
      .finally(() => {
        if (active) setWeatherLoading(false);
      });
    return () => {
      active = false;
    };
  }, [location, refreshTick]);

  const topAlert = weather?.pestAlerts[0];

  return (
    <div className="space-y-6">
      <PWAInstallBanner lang={lang} />

      <HeroCarousel lang={lang} onNavigate={onNavigate} />

      {/* Linked Crop + India Location Bar */}
      <section className="rounded-3xl bg-white border border-[#E4DFD3] px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex items-center gap-2.5">
          <div className="h-10 w-10 rounded-xl bg-[#0F3D2E] text-[#84CC16] flex items-center justify-center shrink-0">
            <Sprout className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#57534E]">
              {lang === 'te' ? 'మీ పంట & ప్రాంతం' : 'Active Crop & Location'}
            </p>
            <p className="text-sm font-bold text-[#1C1917] truncate">
              {getCropDisplayName(selectedCrop, lang)} · {location.area || location.district}
              {location.pincode ? ` (${location.pincode})` : ''}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CropCatalogPicker
            lang={lang}
            selectedCrop={selectedCrop}
            location={location}
            onSelectCrop={onCropChange}
            onSelectLocation={onLocationChange}
            variant="modal-trigger"
          />
          <LocationSearchPicker
            lang={lang}
            value={location}
            onSelect={onLocationChange}
            variant="compact"
          />
        </div>
      </section>

      {/* Impact Savings + Carbon Credits Banner + Speak to Veylor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 rounded-3xl bg-[#0F3D2E] p-6 text-[#FAF9F5] flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-[#84CC16] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>{copy.impactZeroLabel} · 4.2 tCO₂e</span>
            </p>
            <div className="mt-3 flex items-baseline gap-2.5 flex-wrap">
              <span className="font-display text-4xl sm:text-5xl font-extrabold tabular-nums tracking-tight text-white">
                ₹{annualSavings.toLocaleString('en-IN')}
              </span>
              <span className="text-sm font-medium text-[#FAF9F5]/80">
                {copy.impactSavedLabel}
              </span>
            </div>
            <p className="mt-2 text-xs sm:text-sm text-[#FAF9F5]/80">
              {copy.impactCarbonLabel}: <strong className="text-[#84CC16] tabular-nums">~₹6,930 / yr</strong>
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-white/15 flex items-center justify-between gap-3">
            <button
              onClick={() => onNavigate('tools', 'carbon')}
              className="inline-flex min-h-[38px] items-center gap-1 text-xs font-bold text-[#84CC16] hover:text-white transition whitespace-nowrap cursor-pointer"
            >
              {lang === 'te' ? 'కార్బన్ క్రెడిట్లు' : 'Carbon Credits'}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onNavigate('b2b', undefined, 'buyer')}
              className="inline-flex min-h-[38px] items-center gap-1 text-xs font-bold text-white hover:text-[#84CC16] transition whitespace-nowrap cursor-pointer"
            >
              {lang === 'te' ? 'B2B పోర్టల్' : 'Sell to Companies'}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Voice-First Zero-Type Assistant */}
        <VoiceFirstAssistantCard
          lang={lang}
          location={location}
          selectedCrop={selectedCrop}
          weather={weather}
        />
      </div>

      {/* Live Safety Weather (with Lightning Alert!) + Village Pest Radar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <LocalWeatherSprayCard
          lang={lang}
          location={location}
          weather={weather}
          loading={weatherLoading}
          onRefresh={() => setRefreshTick((t) => t + 1)}
          onLocationChange={onLocationChange}
          isSpeaking={isSpeaking}
          onSpeak={(text) => speak(text, lang)}
          onStopSpeaking={stopSpeaking}
        />

        {/* Village Pest Outbreak Radar */}
        <div className="lg:col-span-6 rounded-3xl bg-white border border-[#E4DFD3] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#EA580C] font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>{copy.radarAlertPrefix}</span>
                </p>
                <h2 className="font-display text-xl font-bold text-[#1C1917] mt-0.5">
                  {copy.radarTitle}
                </h2>
              </div>
              <span className="text-xs text-[#57534E] tabular-nums">{location.district}</span>
            </div>

            {topAlert && (
              <div className="mt-3 rounded-2xl bg-[#EA580C]/10 border border-[#EA580C]/25 px-4 py-3 text-sm text-[#1C1917]">
                <span className="font-bold text-[#EA580C]">{tBi(topAlert.pest, lang)}</span>{' '}
                {lang === 'te'
                  ? `${topAlert.distanceKm} కి.మీ. దూరంలో (${topAlert.village.te}) గుర్తించబడింది.`
                  : `detected ${topAlert.distanceKm} km away in ${topAlert.crop} (${topAlert.village.en}).`}
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-5 flex justify-center">
                <svg viewBox="0 0 220 220" className="w-48 h-48 sm:w-full sm:max-w-[200px]" role="img" aria-label="Village pest radar map">
                  <circle cx="110" cy="110" r="100" fill="#FAF9F5" stroke="#E4DFD3" strokeWidth="1.5" />
                  <circle cx="110" cy="110" r="68" fill="#115E59" fillOpacity="0.05" stroke="#E4DFD3" strokeDasharray="4 4" />
                  <circle cx="110" cy="110" r="36" fill="#0F3D2E" fillOpacity="0.06" stroke="#E4DFD3" strokeDasharray="3 3" />
                  <line x1="110" y1="10" x2="110" y2="210" stroke="#E4DFD3" strokeWidth="1" />
                  <line x1="10" y1="110" x2="210" y2="110" stroke="#E4DFD3" strokeWidth="1" />
                  <text x="110" y="23" textAnchor="middle" fontSize="9" fill="#57534E">15 km</text>
                  <text x="110" y="55" textAnchor="middle" fontSize="9" fill="#57534E">10 km</text>
                  <circle cx="110" cy="110" r="7" fill="#0F3D2E" />
                  <circle cx="110" cy="110" r="3" fill="#84CC16" />
                  {weather?.pestAlerts.map((alert) => {
                    const rad = (alert.angleDeg * Math.PI) / 180;
                    const dist = (alert.radiusPct / 100) * 92;
                    const cx = 110 + Math.cos(rad) * dist;
                    const cy = 110 + Math.sin(rad) * dist;
                    const fill = alert.severity === 'High' ? '#EA580C' : alert.severity === 'Moderate' ? '#D97706' : '#84CC16';
                    const isSel = selectedAlert?.id === alert.id;
                    return (
                      <g key={alert.id} onClick={() => setSelectedAlert(alert)} className="cursor-pointer">
                        <circle cx={cx} cy={cy} r={isSel ? 22 : 16} fill={fill} fillOpacity="0.22" />
                        <circle cx={cx} cy={cy} r={isSel ? 9 : 7} fill={fill} stroke={isSel ? '#1C1917' : '#FFFFFF'} strokeWidth="2" />
                      </g>
                    );
                  })}
                </svg>
              </div>
              <div className="sm:col-span-7 space-y-2.5">
                {selectedAlert && (
                  <div className="rounded-2xl bg-[#FAF9F5] p-4 border border-[#E4DFD3] space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[#57534E]">
                      <span>{tBi(selectedAlert.village, lang)} · {selectedAlert.distanceKm} km</span>
                      <span>{tBi(selectedAlert.reportedAgo, lang)}</span>
                    </div>
                    <p className="font-display text-base font-bold text-[#1C1917]">{tBi(selectedAlert.pest, lang)}</p>
                    <p className="text-xs font-semibold text-[#EA580C]">{selectedAlert.crop} · {selectedAlert.severity} risk</p>
                    <p className="text-xs sm:text-sm text-[#1C1917] leading-relaxed pt-1">{tBi(selectedAlert.preventiveAction, lang)}</p>
                  </div>
                )}
                {weather && weather.pestAlerts.length > 1 && (
                  <div className="flex flex-wrap gap-2">
                    {weather.pestAlerts.map((a) => (
                      <button
                        key={a.id}
                        onClick={() => setSelectedAlert(a)}
                        className={`min-h-[34px] rounded-xl px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                          selectedAlert?.id === a.id ? 'bg-[#0F3D2E] text-white' : 'bg-[#F3F1E8] text-[#1C1917]'
                        }`}
                      >
                        {tBi(a.village, lang)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Field Soil Moisture Meter (Estimate from Open-Meteo Rainfall & Temp) */}
      <FieldSoilMoistureCard lang={lang} weather={weather} />

      {/* Anonymous Neighborhood Pest Radar (14-day local demo mode) */}
      <NeighborhoodPestRadarCard
        lang={lang}
        location={location}
        selectedCrop={selectedCrop}
      />

      {/* Startup & Field Suite Quick Grid */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold text-[#1C1917]">{copy.quickToolsTitle}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { title: lang === 'te' ? 'QR ట్రేసబిలిటీ' : 'QR Trace & Scan', icon: QrCode, onClick: () => onNavigate('qr') },
            { title: lang === 'te' ? 'డ్రోన్ బుకింగ్' : 'Drone Booking', icon: Plane, onClick: () => onNavigate('tools', 'drone') },
            { title: lang === 'te' ? 'కార్బన్ క్రెడిట్' : 'Carbon Credits', icon: Sprout, onClick: () => onNavigate('tools', 'carbon') },
            { title: lang === 'te' ? 'B2B బయ్యర్లు' : 'B2B Portal', icon: Building2, onClick: () => onNavigate('b2b', undefined, 'buyer') },
            { title: lang === 'te' ? 'కషాయం & దిగుబడి' : 'Kashayam & Yield', icon: FlaskConical, onClick: () => onNavigate('tools', 'kashayam') },
            { title: lang === 'te' ? 'సేంద్రీయ ప్లానర్' : 'Transition Plan', icon: Route, onClick: () => onNavigate('tools', 'transition') },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.title}
                onClick={item.onClick}
                className="group text-left rounded-2xl bg-white border border-[#E4DFD3] p-4 hover:border-[#115E59] transition cursor-pointer flex flex-col justify-between min-h-[104px]"
              >
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-xl bg-[#115E59]/10 text-[#115E59] flex items-center justify-center group-hover:bg-[#0F3D2E] group-hover:text-[#84CC16] transition">
                    <Icon className="w-4 h-4" />
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#57534E]" />
                </div>
                <p className="font-display text-xs sm:text-sm font-bold text-[#1C1917] mt-3 leading-snug">
                  {item.title}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Videos & Photo Stories Gallery */}
      <FieldMediaGallery lang={lang} />

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4DFD3] pt-4 text-xs text-[#57534E]">
        <span className="inline-flex items-center gap-1.5 font-medium text-[#0F3D2E]">
          <Leaf className="w-3.5 h-3.5" />
          {copy.tagline}
        </span>
        <span>
          {lang === 'te' ? 'రసాయన రహితం · భారత్-విస్తార్: 155261' : 'Helpline: Bharat-VISTAAR 155261'}
        </span>
      </div>
    </div>
  );
}
