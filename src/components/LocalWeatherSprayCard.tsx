import {
  AlertTriangle,
  CheckCircle2,
  CloudLightning,
  CloudRain,
  Droplets,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Thermometer,
  Volume2,
  Wind,
} from 'lucide-react';
import { getWeatherLabels, tBi } from '../services/i18n';
import type { IndiaLocation, Language, SpraySuitability, WeatherData } from '../types';
import { LocationSearchPicker } from './LocationSearchPicker';

interface LocalWeatherSprayCardProps {
  lang: Language;
  location: IndiaLocation;
  weather: WeatherData | null;
  loading?: boolean;
  onRefresh?: () => void;
  onLocationChange: (loc: IndiaLocation) => void;
  isSpeaking: boolean;
  onSpeak: (text: string) => void;
  onStopSpeaking: () => void;
}

function getSuitability(weather: WeatherData): SpraySuitability {
  if (weather.spraySuitability) return weather.spraySuitability;
  if (weather.rainChance >= 60 || weather.windKmh >= 20 || weather.sprayQuality === 'Wait') {
    return 'Avoid';
  }
  if (weather.rainChance >= 30 || weather.windKmh >= 12 || weather.sprayQuality === 'Caution') {
    return 'Caution';
  }
  return 'Safe';
}

export function LocalWeatherSprayCard({
  lang,
  location,
  weather,
  loading = false,
  onRefresh,
  onLocationChange,
  isSpeaking,
  onSpeak,
  onStopSpeaking,
}: LocalWeatherSprayCardProps) {
  const wl = getWeatherLabels(lang);
  const safety = weather?.safetyAlert;
  const suitability = weather ? getSuitability(weather) : null;

  const badgeStyles: Record<SpraySuitability, string> = {
    Safe: 'bg-[#0F3D2E] text-[#84CC16] border-[#0F3D2E]',
    Caution: 'bg-amber-100 text-amber-900 border-amber-300',
    Avoid: 'bg-[#EA580C]/15 text-[#C2410C] border-[#EA580C]/40',
  };

  const badgeLabel = (s: SpraySuitability) =>
    s === 'Safe' ? wl.safe : s === 'Caution' ? wl.caution : wl.avoid;

  const badgeDesc = (s: SpraySuitability) =>
    s === 'Safe' ? wl.safeDesc : s === 'Caution' ? wl.cautionDesc : wl.avoidDesc;

  const safetyLevelLabel = (level: 'Safe' | 'Watch' | 'Warning') =>
    level === 'Warning' ? wl.safetyWarning : level === 'Watch' ? wl.safetyWatch : wl.safetySafe;

  return (
    <div className="lg:col-span-6 rounded-3xl bg-white border border-[#E4DFD3] p-6 flex flex-col justify-between gap-4">
      <div className="space-y-4">
        {/* Header + Location Picker */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-xs text-[#57534E] font-semibold">{wl.cardTitle}</p>
              {weather && (
                <span className="text-[10px] font-bold text-[#115E59]">
                  {weather.provider === 'open-meteo-live' ? wl.liveForecast : wl.estimatedAdvisory}
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1C1917] mt-0.5 truncate">
              {location.area || location.name}
            </h2>
            <p className="text-xs text-[#57534E] truncate">
              {[location.district, location.state].filter(Boolean).join(', ')}
              {location.pincode ? ` · ${location.pincode}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                title={wl.refresh}
                aria-label={wl.refresh}
                className="h-10 w-10 rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] text-[#0F3D2E] flex items-center justify-center hover:border-[#115E59] transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            )}
            <LocationSearchPicker
              lang={lang}
              value={location}
              onSelect={onLocationChange}
              variant="compact"
            />
          </div>
        </div>

        {/* Loading state */}
        {loading && !weather && (
          <div className="flex items-center gap-2 rounded-2xl bg-[#FAF9F5] p-5 text-xs font-medium text-[#115E59]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{wl.loading}</span>
          </div>
        )}

        {/* Prominent Spray Suitability Badge */}
        {weather && suitability && (
          <div
            className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
              suitability === 'Safe'
                ? 'bg-[#0F3D2E]/5 border-[#0F3D2E]/20'
                : suitability === 'Caution'
                  ? 'bg-amber-50 border-amber-300/70'
                  : 'bg-[#EA580C]/10 border-[#EA580C]/35'
            }`}
          >
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-bold text-[#1C1917]">{wl.spraySuitability}</p>
              <p className="text-xs text-[#57534E] leading-snug">{badgeDesc(suitability)}</p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0 ${badgeStyles[suitability]}`}
            >
              {suitability === 'Safe' ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : suitability === 'Caution' ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <ShieldAlert className="w-4 h-4" />
              )}
              {badgeLabel(suitability)}
            </span>
          </div>
        )}

        {/* 4 Key Metrics: Temp, Rain Probability, Wind Speed, Humidity */}
        {weather && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-[#FAF9F5] p-3.5">
              <Thermometer className="w-4 h-4 text-[#EA580C]" />
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#1C1917]">
                {weather.tempC}°C
              </p>
              <p className="text-xs text-[#57534E]">{wl.temperature}</p>
            </div>
            <div className="rounded-2xl bg-[#FAF9F5] p-3.5">
              <CloudRain className="w-4 h-4 text-[#0F3D2E]" />
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#1C1917]">
                {weather.rainChance}%
              </p>
              <p className="text-xs text-[#57534E]">{wl.rainProbability}</p>
            </div>
            <div className="rounded-2xl bg-[#FAF9F5] p-3.5">
              <Wind className="w-4 h-4 text-[#57534E]" />
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#1C1917]">
                {weather.windKmh}
                <span className="text-[11px] font-normal text-[#57534E]"> {wl.kmh}</span>
              </p>
              <p className="text-xs text-[#57534E]">{wl.windSpeed}</p>
            </div>
            <div className="rounded-2xl bg-[#FAF9F5] p-3.5">
              <Droplets className="w-4 h-4 text-[#115E59]" />
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#1C1917]">
                {weather.humidity}%
              </p>
              <p className="text-xs text-[#57534E]">{wl.humidity}</p>
            </div>
          </div>
        )}

        {/* Lightning & Extreme Weather Safety Alert */}
        {safety && (
          <div
            className={`rounded-2xl p-4 flex items-start justify-between gap-3 border ${
              safety.level === 'Warning'
                ? 'bg-[#EA580C]/12 border-[#EA580C]/35 text-[#1C1917]'
                : safety.level === 'Watch'
                  ? 'bg-amber-50 border-amber-300/70 text-[#1C1917]'
                  : 'bg-[#115E59]/8 border-[#115E59]/20 text-[#1C1917]'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <CloudLightning
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  safety.level === 'Warning'
                    ? 'text-[#EA580C]'
                    : safety.level === 'Watch'
                      ? 'text-amber-700'
                      : 'text-[#115E59]'
                }`}
              />
              <div className="min-w-0">
                <p className="text-xs font-bold">
                  {tBi(safety.title, lang)} · {safetyLevelLabel(safety.level)}
                </p>
                <p className="text-xs sm:text-sm text-[#1C1917]/85 mt-0.5 leading-snug">
                  {tBi(safety.message, lang)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                isSpeaking ? onStopSpeaking() : onSpeak(tBi(safety.voiceWarning, lang))
              }
              aria-label="Play weather safety warning"
              className="shrink-0 h-10 w-10 rounded-xl bg-white border border-[#E4DFD3] text-[#0F3D2E] flex items-center justify-center hover:bg-[#F3F1E8] transition cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Best Spray Window Footer */}
        {weather && (
          <div className="rounded-2xl bg-[#F3F1E8] p-4 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0F3D2E]">{wl.bestWindow}</span>
            <span className="text-xs font-semibold tabular-nums text-[#EA580C]">
              {tBi(weather.sprayWindow, lang)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
