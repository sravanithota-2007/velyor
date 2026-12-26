import { useEffect, useMemo, useState } from 'react';
import { CloudRain, Droplets, Info, Thermometer, Timer } from 'lucide-react';
import { getSoilMoistureLabels } from '../services/i18n';
import type { Language, WeatherData } from '../types';

type SoilType = 'black' | 'red' | 'sandy' | 'loamy';
type CropStage = 'seedling' | 'vegetative' | 'flowering' | 'harvest';

interface SoilSettings {
  soilType: SoilType;
  cropStage: CropStage;
  lastIrrigationDate: string;
}

const STORAGE_KEY = 'veylor_soil_moisture_v1';

const SOIL_DECAY_PER_DAY: Record<SoilType, number> = {
  black: 5.5,
  loamy: 7.5,
  red: 10.0,
  sandy: 14.0,
};

const STAGE_MULTIPLIER: Record<CropStage, number> = {
  seedling: 0.85,
  vegetative: 1.05,
  flowering: 1.3,
  harvest: 0.65,
};

const STAGE_THRESHOLD: Record<CropStage, number> = {
  seedling: 40,
  vegetative: 40,
  flowering: 45,
  harvest: 25,
};

function toLocalYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function defaultLastIrrigationYmd(): string {
  const d = new Date();
  d.setDate(d.getDate() - 3);
  return toLocalYmd(d);
}

function daysSinceYmd(ymd: string): number {
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || !parts.every((n) => Number.isFinite(n))) return 3;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const then = new Date(parts[0], parts[1] - 1, parts[2]);
  return Math.max(0, Math.round((today.getTime() - then.getTime()) / 86400000));
}

function readSettings(): SoilSettings {
  const fallback: SoilSettings = {
    soilType: 'black',
    cropStage: 'vegetative',
    lastIrrigationDate: defaultLastIrrigationYmd(),
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SoilSettings>;
    return {
      soilType:
        parsed.soilType && parsed.soilType in SOIL_DECAY_PER_DAY
          ? parsed.soilType
          : fallback.soilType,
      cropStage:
        parsed.cropStage && parsed.cropStage in STAGE_MULTIPLIER
          ? parsed.cropStage
          : fallback.cropStage,
      lastIrrigationDate:
        typeof parsed.lastIrrigationDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.lastIrrigationDate)
          ? parsed.lastIrrigationDate
          : fallback.lastIrrigationDate,
    };
  } catch {
    return fallback;
  }
}

export function FieldSoilMoistureCard({
  lang,
  weather,
}: {
  lang: Language;
  weather: WeatherData | null;
}) {
  const labels = getSoilMoistureLabels(lang);
  const [settings, setSettings] = useState<SoilSettings>(() => readSettings());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore private browsing quota errors
    }
  }, [settings]);

  const estimate = useMemo(() => {
    const daysSince = daysSinceYmd(settings.lastIrrigationDate);
    const tempC = weather?.tempC ?? 30;
    const humidity = weather?.humidity ?? 55;
    const recentRainMm = weather?.recentRainMm ?? 0;
    const forecastRainMm = weather?.forecastRainMm ?? 0;

    const baseDecay = SOIL_DECAY_PER_DAY[settings.soilType];
    const stageMult = STAGE_MULTIPLIER[settings.cropStage];
    const tempFactor = tempC >= 36 ? 1.35 : tempC >= 32 ? 1.18 : tempC <= 22 ? 0.8 : 1.0;
    const humidityFactor = humidity >= 75 ? 0.88 : humidity <= 35 ? 1.15 : 1.0;
    const dailyLoss = baseDecay * stageMult * tempFactor * humidityFactor;

    const loss = daysSince * dailyLoss;
    const recentRainBoost = Math.min(45, recentRainMm * 2.2);
    const forecastRainBoost = Math.min(18, forecastRainMm * 0.9);
    const moisturePct = Math.max(
      5,
      Math.min(100, Math.round(95 - loss + recentRainBoost + forecastRainBoost))
    );

    const status: 'good' | 'soon' | 'now' =
      moisturePct >= 60 ? 'good' : moisturePct >= 35 ? 'soon' : 'now';

    const targetThreshold = STAGE_THRESHOLD[settings.cropStage];
    const daysUntilNext =
      moisturePct <= targetThreshold
        ? 0
        : Math.max(1, Math.round((moisturePct - targetThreshold) / Math.max(2, dailyLoss)));

    const filledBars =
      moisturePct >= 85
        ? 5
        : moisturePct >= 65
          ? 4
          : moisturePct >= 45
            ? 3
            : moisturePct >= 25
              ? 2
              : 1;

    return {
      daysSince,
      tempC,
      recentRainMm,
      forecastRainMm,
      moisturePct,
      status,
      daysUntilNext,
      filledBars,
    };
  }, [settings, weather]);

  const statusColor =
    estimate.status === 'good'
      ? {
          bar: 'bg-[#16A34A]',
          text: 'text-[#15803D]',
          badge: 'bg-[#DCFCE7] text-[#14532D] border-[#86EFAC]',
          label: labels.statusGood,
        }
      : estimate.status === 'soon'
        ? {
            bar: 'bg-[#EAB308]',
            text: 'text-[#A16207]',
            badge: 'bg-[#FEF9C3] text-[#713F12] border-[#FDE047]',
            label: labels.statusSoon,
          }
        : {
            bar: 'bg-[#DC2626]',
            text: 'text-[#B91C1C]',
            badge: 'bg-[#FEE2E2] text-[#7F1D1D] border-[#FCA5A5]',
            label: labels.statusNow,
          };

  const soilOptions: { id: SoilType; label: string }[] = [
    { id: 'black', label: labels.soilBlack },
    { id: 'red', label: labels.soilRed },
    { id: 'sandy', label: labels.soilSandy },
    { id: 'loamy', label: labels.soilLoamy },
  ];

  const stageOptions: { id: CropStage; label: string }[] = [
    { id: 'seedling', label: labels.stageSeedling },
    { id: 'vegetative', label: labels.stageVegetative },
    { id: 'flowering', label: labels.stageFlowering },
    { id: 'harvest', label: labels.stageHarvest },
  ];

  return (
    <section className="rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1C1917] flex items-center gap-2">
              <Droplets className="w-5 h-5 text-[#115E59]" />
              {labels.title}
            </h2>
            <span className="inline-flex items-center rounded-full bg-[#F3F1E8] border border-[#E4DFD3] px-2.5 py-0.5 text-[11px] font-bold text-[#57534E]">
              {labels.estimateBadge}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#57534E]">{labels.subtitle}</p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold ${statusColor.badge}`}
        >
          <span className={`h-2.5 w-2.5 rounded-full ${statusColor.bar}`} />
          {statusColor.label}
        </span>
      </div>

      {/* Battery Meter + Weather Inputs Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        {/* Battery-style Visual Meter */}
        <div className="lg:col-span-5 rounded-2xl bg-[#FAF9F5] border border-[#E4DFD3] p-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-5">
          {/* Segmented Horizontal Battery Graphic */}
          <div className="flex items-center shrink-0" role="img" aria-label={`${estimate.moisturePct}% soil moisture estimate`}>
            <div className="w-40 h-20 rounded-2xl border-[3px] border-[#1C1917] bg-white p-1.5 flex items-stretch gap-1.5">
              {[1, 2, 3, 4, 5].map((seg) => (
                <div
                  key={seg}
                  className={`flex-1 rounded-lg transition-colors duration-300 ${
                    seg <= estimate.filledBars ? statusColor.bar : 'bg-[#EAE6DA]'
                  }`}
                />
              ))}
            </div>
            <div className="w-2.5 h-8 rounded-r-md bg-[#1C1917]" />
          </div>

          <div className="text-center sm:text-left lg:text-center xl:text-left space-y-1">
            <p className={`font-display text-4xl sm:text-5xl font-extrabold tabular-nums leading-none ${statusColor.text}`}>
              {estimate.moisturePct}%
            </p>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C1917] pt-1">
              <Timer className="w-4 h-4 text-[#115E59]" />
              <span>
                {labels.nextIrrigationLabel}:{' '}
                <strong className={statusColor.text}>
                  {estimate.daysUntilNext === 0
                    ? labels.irrigateNowAction
                    : `${labels.inDaysPrefix}${estimate.daysUntilNext} ${labels.daysUnit}`}
                </strong>
              </span>
            </div>
            <div className="flex flex-wrap justify-center sm:justify-start lg:justify-center xl:justify-start gap-x-3 gap-y-1 text-[11px] font-semibold text-[#57534E] pt-1 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <CloudRain className="w-3.5 h-3.5 text-[#115E59]" />
                {labels.recentRainLabel}: {estimate.recentRainMm} mm
              </span>
              <span>
                {labels.forecastRainLabel}: {estimate.forecastRainMm} mm
              </span>
              <span className="inline-flex items-center gap-1">
                <Thermometer className="w-3.5 h-3.5 text-[#EA580C]" />
                {labels.tempLabel}: {estimate.tempC}°C
              </span>
            </div>
          </div>
        </div>

        {/* Inputs Panel */}
        <div className="lg:col-span-7 space-y-4">
          {/* Soil Type */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#1C1917]">{labels.soilTypeLabel}</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {soilOptions.map((opt) => {
                const active = settings.soilType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSettings((s) => ({ ...s, soilType: opt.id }))}
                    className={`min-h-[42px] rounded-xl px-2.5 text-xs font-bold border transition cursor-pointer ${
                      active
                        ? 'bg-[#0F3D2E] border-[#0F3D2E] text-[#84CC16]'
                        : 'bg-white border-[#E4DFD3] text-[#1C1917] hover:border-[#115E59]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Crop Stage + Last Irrigation Date */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-8 space-y-1.5">
              <label className="block text-xs font-bold text-[#1C1917]">
                {labels.cropStageLabel}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {stageOptions.map((opt) => {
                  const active = settings.cropStage === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSettings((s) => ({ ...s, cropStage: opt.id }))}
                      className={`min-h-[40px] rounded-xl px-2 text-xs font-bold border transition cursor-pointer ${
                        active
                          ? 'bg-[#115E59] border-[#115E59] text-white'
                          : 'bg-[#FAF9F5] border-[#E4DFD3] text-[#1C1917] hover:border-[#115E59]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-4 space-y-1.5">
              <label className="flex items-center justify-between text-xs font-bold text-[#1C1917]">
                <span>{labels.lastIrrigationLabel}</span>
                <span className="text-[11px] font-semibold text-[#57534E] tabular-nums">
                  {estimate.daysSince === 0
                    ? labels.irrigatedToday
                    : `${estimate.daysSince} ${labels.daysAgoSuffix}`}
                </span>
              </label>
              <input
                type="date"
                max={toLocalYmd(new Date())}
                value={settings.lastIrrigationDate}
                onChange={(e) =>
                  e.target.value &&
                  setSettings((s) => ({ ...s, lastIrrigationDate: e.target.value }))
                }
                className="w-full min-h-[42px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3 text-xs sm:text-sm font-semibold text-[#1C1917]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Estimate Disclaimer */}
      <p className="text-[11px] text-[#57534E] flex items-center gap-1.5 pt-1 border-t border-[#E4DFD3]">
        <Info className="w-3.5 h-3.5 shrink-0 text-[#115E59]" />
        <span>{labels.estimateDisclaimer}</span>
      </p>
    </section>
  );
}
