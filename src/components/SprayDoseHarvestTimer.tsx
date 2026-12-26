import { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Droplets,
  Loader2,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { SPEECH_LOCALE } from '../hooks/useVoice';
import {
  deletePhiRecord,
  extractSprayLabelDose,
  getPhiRecords,
  savePhiRecord,
} from '../services/api';
import { getPolishLabels, getSprayTimerLabels } from '../services/i18n';
import type { LabelDoseResult, Language, PhiRecord } from '../types';

function toLocalYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseLocalYmd(ymd: string): Date {
  const parts = ymd.split('-').map(Number);
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function addDaysYmd(ymd: string, days: number): string {
  const dt = parseLocalYmd(ymd);
  dt.setDate(dt.getDate() + Math.max(0, Math.round(days)));
  return toLocalYmd(dt);
}

function daysBetweenTodayAnd(targetYmd: string): number {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = parseLocalYmd(targetYmd);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function formatReadableDate(ymd: string, lang: Language): string {
  const dt = parseLocalYmd(ymd);
  const locale = SPEECH_LOCALE[lang] || 'en-IN';
  try {
    return dt.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return ymd;
  }
}

export function SprayDoseHarvestTimer({ lang }: { lang: Language }) {
  const labels = getSprayTimerLabels(lang);
  const polish = getPolishLabels(lang);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Tank / dose calculator state
  const [tankPreset, setTankPreset] = useState<'15' | '16' | '20' | 'custom'>('16');
  const [customTankLitres, setCustomTankLitres] = useState(25);
  const [acres, setAcres] = useState(1);
  const [waterPerAcre, setWaterPerAcre] = useState(200);
  const [dosePerLitre, setDosePerLitre] = useState(3);
  const [unit, setUnit] = useState<'ml' | 'g'>('ml');

  // Optional AI bottle label scan state
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [labelResult, setLabelResult] = useState<LabelDoseResult | null>(null);

  // Pre-Harvest Interval (PHI) countdown state
  const [phiRecords, setPhiRecords] = useState<PhiRecord[]>(() => getPhiRecords());
  const [phiLabelName, setPhiLabelName] = useState('');
  const [sprayDate, setSprayDate] = useState(() => toLocalYmd(new Date()));
  const [waitingDays, setWaitingDays] = useState(7);

  const tankLitres =
    tankPreset === 'custom' ? Math.max(1, customTankLitres) : Number(tankPreset);
  const safeAcres = Math.max(0.1, acres);
  const safeWaterPerAcre = Math.max(10, waterPerAcre);
  const safeDosePerLitre = Math.max(0, dosePerLitre);

  const totalWaterLitres = Math.round(safeAcres * safeWaterPerAcre);
  const exactPumps = totalWaterLitres / tankLitres;
  const totalPumps = Math.ceil(exactPumps);
  const dosePerPump = Number((tankLitres * safeDosePerLitre).toFixed(1));
  const totalProduct = Number((totalWaterLitres * safeDosePerLitre).toFixed(1));
  const unitLabel = unit === 'ml' ? labels.unitMl : labels.unitGrams;

  const handleLabelFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError('');
    setLabelResult(null);

    if (file.size > 7 * 1024 * 1024) {
      setScanError(labels.fileTooLarge);
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setPreviewUrl(dataUrl);
      setScanning(true);
      try {
        const result = await extractSprayLabelDose({
          imageBase64: dataUrl,
          mimeType: file.type || 'image/jpeg',
          lang,
        });
        setLabelResult(result);
        setUnit(result.unit);
        if (result.dosePerLitre !== null && result.dosePerLitre > 0) {
          setDosePerLitre(result.dosePerLitre);
        }
        if (result.waterPerAcreLitres !== null && result.waterPerAcreLitres >= 10) {
          setWaterPerAcre(result.waterPerAcreLitres);
        }
        if (result.productName && result.productName !== 'Bottle Label') {
          setPhiLabelName(result.productName);
        }
        if (result.phiDays !== null && result.phiDays > 0) {
          setWaitingDays(result.phiDays);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : labels.labelReadError;
        setScanError(msg || labels.labelReadError);
      } finally {
        setScanning(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSavePhi = (e: React.FormEvent) => {
    e.preventDefault();
    const safeWaiting = Math.max(0, Math.round(waitingDays));
    const safeHarvestDate = addDaysYmd(sprayDate, safeWaiting);
    const record: PhiRecord = {
      id: `phi-${Date.now()}`,
      labelName: phiLabelName.trim() || (labelResult?.productName ?? 'Spray Application'),
      sprayDate,
      waitingDays: safeWaiting,
      safeHarvestDate,
      createdAt: new Date().toISOString(),
    };
    const next = savePhiRecord(record);
    setPhiRecords(next);
    setPhiLabelName('');
  };

  const handleDeletePhi = (id: string) => {
    setPhiRecords(deletePhiRecord(id));
  };

  return (
    <div className="space-y-6">
      {/* Section 1: Smart Spray Dose Calculator */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Inputs */}
        <div className="lg:col-span-7 rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1C1917] flex items-center gap-2">
              <Droplets className="w-5 h-5 text-[#115E59]" />
              {labels.title}
            </h2>
            <p className="text-sm text-[#57534E]">{labels.subtitle}</p>
          </div>

          {/* Optional AI Bottle Label Scanner */}
          <div className="rounded-2xl bg-[#FAF9F5] border border-dashed border-[#115E59]/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Bottle label preview"
                  className="h-14 w-14 rounded-xl object-cover border border-[#E4DFD3] shrink-0"
                />
              ) : (
                <div className="h-12 w-12 rounded-xl bg-[#0F3D2E] text-[#84CC16] flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-bold text-[#1C1917]">{labels.labelScannerTitle}</p>
                <p className="text-xs text-[#57534E]">{labels.labelScannerHint}</p>
              </div>
            </div>

            <div className="shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleLabelFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={scanning}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F3D2E] px-4 text-xs sm:text-sm font-bold text-[#84CC16] cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {scanning ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {labels.readingLabel}
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4" />
                    {labels.uploadLabelBtn}
                  </>
                )}
              </button>
            </div>
          </div>

          {scanError && (
            <div className="space-y-1 text-xs font-semibold text-[#C2410C] bg-[#FFF7ED] border border-[#FDBA74] rounded-xl px-3.5 py-2.5">
              <p>{scanError}</p>
              <p className="text-[11px] font-normal text-[#7C2D12]">{polish.permCameraSteps}</p>
            </div>
          )}

          {labelResult && (
            <div className="rounded-2xl bg-[#F0FDF4] border border-[#86EFAC] p-3.5 space-y-1">
              <p className="text-xs font-extrabold text-[#15803D]">
                {labels.labelDetected}: {labelResult.productName} ({labelResult.confidence}%)
              </p>
              <p className="text-xs text-[#166534]">{labels.autoFilledNote}</p>
            </div>
          )}

          {/* Tank Capacity Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#1C1917]">
              {labels.tankCapacityLabel}
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(['15', '16', '20', 'custom'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setTankPreset(opt)}
                  className={`min-h-[44px] rounded-xl text-sm font-extrabold border transition cursor-pointer tabular-nums ${
                    tankPreset === opt
                      ? 'bg-[#0F3D2E] border-[#0F3D2E] text-[#84CC16]'
                      : 'bg-white border-[#E4DFD3] text-[#1C1917] hover:border-[#115E59]'
                  }`}
                >
                  {opt === 'custom' ? labels.customOption : `${opt} L`}
                </button>
              ))}
            </div>
            {tankPreset === 'custom' && (
              <input
                type="number"
                min={1}
                step={1}
                value={customTankLitres}
                placeholder={labels.customLitresPlaceholder}
                onChange={(e) => setCustomTankLitres(Math.max(1, Number(e.target.value) || 1))}
                className="w-full sm:w-44 min-h-[42px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3 text-sm font-bold tabular-nums text-[#1C1917]"
              />
            )}
          </div>

          {/* Acres, Water/Acre, Dose/Litre */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#1C1917]">
                {labels.totalAcresLabel}
              </label>
              <input
                type="number"
                min={0.1}
                step={0.5}
                value={acres}
                onChange={(e) => setAcres(Math.max(0.1, Number(e.target.value) || 0.1))}
                className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3 text-sm font-bold tabular-nums text-[#1C1917]"
              />
              <div className="flex flex-wrap gap-1.5">
                {[0.5, 1, 2, 5].map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setAcres(a)}
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-bold cursor-pointer tabular-nums ${
                      acres === a
                        ? 'bg-[#0F3D2E] text-[#84CC16]'
                        : 'bg-[#F3F1E8] text-[#57534E]'
                    }`}
                  >
                    {a} ac
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#1C1917]">
                {labels.waterPerAcreLabel}
              </label>
              <input
                type="number"
                min={10}
                step={10}
                value={waterPerAcre}
                onChange={(e) => setWaterPerAcre(Math.max(10, Number(e.target.value) || 10))}
                className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3 text-sm font-bold tabular-nums text-[#1C1917]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#1C1917]">
                {labels.dosePerLitreLabel}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={dosePerLitre}
                  onChange={(e) => setDosePerLitre(Math.max(0, Number(e.target.value) || 0))}
                  className="min-w-0 flex-1 min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3 text-sm font-bold tabular-nums text-[#1C1917]"
                />
                <div className="inline-flex p-1 rounded-xl bg-[#EAE6DA] shrink-0">
                  <button
                    type="button"
                    onClick={() => setUnit('ml')}
                    className={`px-2.5 min-h-[36px] rounded-lg text-xs font-extrabold cursor-pointer ${
                      unit === 'ml' ? 'bg-[#0F3D2E] text-[#84CC16]' : 'text-[#57534E]'
                    }`}
                  >
                    {labels.unitMl}
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnit('g')}
                    className={`px-2.5 min-h-[36px] rounded-lg text-xs font-extrabold cursor-pointer ${
                      unit === 'g' ? 'bg-[#0F3D2E] text-[#84CC16]' : 'text-[#57534E]'
                    }`}
                  >
                    {labels.unitGrams}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Live Calculation Results Card */}
        <div className="lg:col-span-5 rounded-3xl bg-[#0F3D2E] text-[#FAF9F5] p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3.5">
            <div className="rounded-2xl bg-white/10 p-4 space-y-1">
              <p className="text-xs font-bold text-[#84CC16]">{labels.perPumpResult}</p>
              <p className="font-display text-4xl font-extrabold tabular-nums text-white leading-tight">
                {dosePerPump.toLocaleString('en-IN')} {unitLabel}
              </p>
              <p className="text-xs text-[#FAF9F5]/75 tabular-nums">
                {tankLitres} L × {safeDosePerLitre} {unitLabel}/L
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 p-4 space-y-1">
              <p className="text-xs font-bold text-[#84CC16]">{labels.totalPumpsResult}</p>
              <p className="font-display text-4xl font-extrabold tabular-nums text-white leading-tight">
                {totalPumps}
              </p>
              <p className="text-xs text-[#FAF9F5]/75 tabular-nums">
                {labels.exactPumpsNote}: {exactPumps.toFixed(1)} × {tankLitres} L
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/15">
            <div>
              <p className="text-[11px] text-[#FAF9F5]/70">{labels.totalProductNeeded}</p>
              <p className="font-display text-xl font-extrabold tabular-nums text-[#84CC16]">
                {totalProduct.toLocaleString('en-IN')} {unitLabel}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#FAF9F5]/70">{labels.totalWaterNeeded}</p>
              <p className="font-display text-xl font-extrabold tabular-nums text-white">
                {totalWaterLitres.toLocaleString('en-IN')} L
              </p>
            </div>
          </div>

          {/* Mandatory Practical Safety Box */}
          <div className="rounded-2xl bg-[#FEF3C7] text-[#78350F] p-3.5 flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
            <p className="text-xs font-bold leading-relaxed">
              {labelResult?.safetyNote || labels.safetyGearBanner}
            </p>
          </div>
          {labelResult?.safetyNote && (
            <p className="text-[11px] font-semibold text-[#FEF08A]">
              {labels.safetyGearBanner}
            </p>
          )}
          <p className="text-[11px] text-[#FAF9F5]/80 leading-relaxed pt-2 border-t border-white/15">
            {polish.sprayDisclaimer}
          </p>
        </div>
      </section>

      {/* Section 2: Pre-Harvest Interval (PHI) Countdown Tracker */}
      <section className="rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-extrabold text-[#1C1917] flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#EA580C]" />
            {labels.phiTitle}
          </h2>
          <p className="text-sm text-[#57534E]">{labels.phiSubtitle}</p>
        </div>

        <form
          onSubmit={handleSavePhi}
          className="rounded-2xl bg-[#FAF9F5] border border-[#E4DFD3] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-5 space-y-1">
            <label className="block text-xs font-bold text-[#1C1917]">{labels.phiLabelInput}</label>
            <input
              type="text"
              value={phiLabelName}
              onChange={(e) => setPhiLabelName(e.target.value)}
              placeholder={labels.phiLabelPlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm text-[#1C1917]"
            />
          </div>
          <div className="sm:col-span-3 space-y-1">
            <label className="block text-xs font-bold text-[#1C1917]">{labels.sprayDateLabel}</label>
            <input
              type="date"
              required
              value={sprayDate}
              onChange={(e) => setSprayDate(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm font-semibold text-[#1C1917]"
            />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <label className="block text-xs font-bold text-[#1C1917]">
              {labels.waitingDaysLabel}
            </label>
            <input
              type="number"
              min={0}
              max={120}
              required
              value={waitingDays}
              onChange={(e) => setWaitingDays(Math.max(0, Number(e.target.value) || 0))}
              className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm font-bold tabular-nums text-[#1C1917]"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#0F3D2E] px-4 text-xs sm:text-sm font-bold text-[#84CC16] cursor-pointer whitespace-nowrap"
            >
              {labels.savePhiBtn}
            </button>
          </div>
        </form>

        <div className="space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#57534E]">
            {labels.savedListTitle}
          </h3>
          {phiRecords.length === 0 ? (
            <p className="text-sm text-[#57534E] rounded-2xl bg-[#FAF9F5] border border-[#E4DFD3] px-4 py-5 text-center">
              {labels.emptyPhiHint}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {phiRecords.map((rec) => {
                const remaining = daysBetweenTodayAnd(rec.safeHarvestDate);
                const isSafe = remaining <= 0;
                const elapsed = Math.max(0, rec.waitingDays - Math.max(0, remaining));
                const progressPct =
                  rec.waitingDays <= 0
                    ? 100
                    : Math.max(5, Math.min(100, Math.round((elapsed / rec.waitingDays) * 100)));

                return (
                  <article
                    key={rec.id}
                    className={`rounded-2xl border p-4 space-y-3 ${
                      isSafe
                        ? 'bg-[#F0FDF4] border-[#86EFAC]'
                        : 'bg-[#FAF9F5] border-[#E4DFD3]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-display text-base font-extrabold text-[#1C1917] truncate">
                          {rec.labelName}
                        </p>
                        <p className="text-xs text-[#57534E]">
                          {labels.sprayedOn}: {formatReadableDate(rec.sprayDate, lang)} ·{' '}
                          {rec.waitingDays} {labels.daysUnit}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePhi(rec.id)}
                        title={labels.deleteLabel}
                        aria-label={labels.deleteLabel}
                        className="h-8 w-8 rounded-lg flex items-center justify-center text-[#78716C] hover:text-[#DC2626] hover:bg-white cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                          isSafe
                            ? 'bg-[#15803D] text-white'
                            : 'bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]'
                        }`}
                      >
                        {isSafe ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#84CC16]" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        {isSafe
                          ? `${labels.safeNowBadge} (${formatReadableDate(rec.safeHarvestDate, lang)})`
                          : `${labels.safeToHarvestOn} ${formatReadableDate(rec.safeHarvestDate, lang)}`}
                      </span>
                      {!isSafe && (
                        <span className="text-xs font-extrabold text-[#C2410C] tabular-nums">
                          {remaining} {labels.daysLeft}
                        </span>
                      )}
                    </div>

                    <div className="h-2 w-full rounded-full bg-[#E4DFD3]/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isSafe ? 'bg-[#16A34A]' : 'bg-[#EA580C]'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
        <p className="text-[11px] text-[#57534E] leading-relaxed pt-3 border-t border-[#E4DFD3]">
          {polish.harvestDisclaimer}
        </p>
      </section>
    </div>
  );
}
