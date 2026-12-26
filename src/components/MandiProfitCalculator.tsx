import { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Check,
  Copy,
  MapPin,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  TrendingUp,
  Trophy,
  Truck,
} from 'lucide-react';
import { getCropDisplayName } from '../data/cropsCatalog';
import { getMandiCalcLabels } from '../services/i18n';
import type { IndiaLocation, Language, MandiRateData, SelectedCrop } from '../types';

interface MandiProfitCalculatorProps {
  lang: Language;
  location: IndiaLocation;
  selectedCrop: SelectedCrop;
  mandi: MandiRateData | null;
}

type VehicleId = 'auto' | 'tractor' | 'mini_truck' | 'lorry';
type TransportMode = 'per_km' | 'manual';

interface MandiOptionInput {
  id: string;
  name: string;
  distanceKm: number;
  ratePerQtl: number;
  mandiFeePct: number;
}

interface ComputedMandi extends MandiOptionInput {
  grossIncome: number;
  transportCost: number;
  loadingCost: number;
  mandiFeeCost: number;
  totalCost: number;
  netProfit: number;
  netPerQtl: number;
}

interface SavedCalcPrefs {
  quantityQtl: number;
  transportMode: TransportMode;
  vehicleId: VehicleId;
  costPerKm: number;
  manualTransportCost: number;
  roundTrip: boolean;
  loadingPerQtl: number;
  defaultMandiFeePct: number;
}

const STORAGE_KEY = 'veylor_mandi_calc_v1';

const VEHICLE_DEFAULTS: Record<VehicleId, number> = {
  auto: 14,
  tractor: 22,
  mini_truck: 30,
  lorry: 45,
};

function readSavedPrefs(): SavedCalcPrefs {
  const fallback: SavedCalcPrefs = {
    quantityQtl: 20,
    transportMode: 'per_km',
    vehicleId: 'mini_truck',
    costPerKm: VEHICLE_DEFAULTS.mini_truck,
    manualTransportCost: 1800,
    roundTrip: true,
    loadingPerQtl: 40,
    defaultMandiFeePct: 1,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SavedCalcPrefs>;
    const vehicleId: VehicleId =
      parsed.vehicleId && parsed.vehicleId in VEHICLE_DEFAULTS
        ? parsed.vehicleId
        : fallback.vehicleId;
    return {
      quantityQtl:
        typeof parsed.quantityQtl === 'number' && parsed.quantityQtl > 0
          ? parsed.quantityQtl
          : fallback.quantityQtl,
      transportMode: parsed.transportMode === 'manual' ? 'manual' : 'per_km',
      vehicleId,
      costPerKm:
        typeof parsed.costPerKm === 'number' && parsed.costPerKm >= 0
          ? parsed.costPerKm
          : VEHICLE_DEFAULTS[vehicleId],
      manualTransportCost:
        typeof parsed.manualTransportCost === 'number' && parsed.manualTransportCost >= 0
          ? parsed.manualTransportCost
          : fallback.manualTransportCost,
      roundTrip: typeof parsed.roundTrip === 'boolean' ? parsed.roundTrip : fallback.roundTrip,
      loadingPerQtl:
        typeof parsed.loadingPerQtl === 'number' && parsed.loadingPerQtl >= 0
          ? parsed.loadingPerQtl
          : fallback.loadingPerQtl,
      defaultMandiFeePct:
        typeof parsed.defaultMandiFeePct === 'number' && parsed.defaultMandiFeePct >= 0
          ? parsed.defaultMandiFeePct
          : fallback.defaultMandiFeePct,
    };
  } catch {
    return fallback;
  }
}

function safeNumber(value: string, min = 0): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, num);
}

function formatINR(value: number): string {
  const rounded = Math.round(value);
  const abs = Math.abs(rounded).toLocaleString('en-IN');
  return rounded < 0 ? `-₹${abs}` : `₹${abs}`;
}

function buildDefaultMandis(
  location: IndiaLocation,
  mandi: MandiRateData | null,
  defaultFeePct: number
): MandiOptionInput[] {
  const area = (location.area || location.name || 'Local').trim();
  const district = (location.district || area).trim();
  const state = (location.state || 'India').trim();
  const baseRate = mandi?.regularPrice && mandi.regularPrice > 0 ? mandi.regularPrice : 4500;
  const orgRate =
    mandi?.organicPrice && mandi.organicPrice > baseRate
      ? mandi.organicPrice
      : Math.round(baseRate * 1.15);

  // Give realistic step differences so one mandi clearly stands out after logistics
  const localRate = Math.round(baseRate);
  const districtRate = Math.round(baseRate + Math.max(180, baseRate * 0.065));
  const regionalRate = Math.round(Math.min(orgRate, baseRate + Math.max(260, baseRate * 0.095)));

  const localName =
    area.toLowerCase() === district.toLowerCase() ? `${area} Local Yard` : `${area} Mandi`;
  const districtName = `${district} APMC`;
  const hubName = state && state !== 'India' ? `${state} Regional Hub` : 'District Major Yard';

  return [
    {
      id: 'm1',
      name: localName,
      distanceKm: 12,
      ratePerQtl: localRate,
      mandiFeePct: defaultFeePct,
    },
    {
      id: 'm2',
      name: districtName,
      distanceKm: 38,
      ratePerQtl: districtRate,
      mandiFeePct: defaultFeePct,
    },
    {
      id: 'm3',
      name: hubName,
      distanceKm: 95,
      ratePerQtl: regionalRate,
      mandiFeePct: Math.max(0, Number((defaultFeePct + 0.5).toFixed(1))),
    },
  ];
}

export function MandiProfitCalculator({
  lang,
  location,
  selectedCrop,
  mandi,
}: MandiProfitCalculatorProps) {
  const labels = getMandiCalcLabels(lang);
  const cropName = getCropDisplayName(selectedCrop, lang);
  const locationText = [location.area || location.name, location.district, location.state]
    .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
    .join(', ');

  const initialPrefs = useMemo(() => readSavedPrefs(), []);
  const [quantityQtl, setQuantityQtl] = useState<number>(initialPrefs.quantityQtl);
  const [transportMode, setTransportMode] = useState<TransportMode>(initialPrefs.transportMode);
  const [vehicleId, setVehicleId] = useState<VehicleId>(initialPrefs.vehicleId);
  const [costPerKm, setCostPerKm] = useState<number>(initialPrefs.costPerKm);
  const [manualTransportCost, setManualTransportCost] = useState<number>(
    initialPrefs.manualTransportCost
  );
  const [roundTrip, setRoundTrip] = useState<boolean>(initialPrefs.roundTrip);
  const [loadingPerQtl, setLoadingPerQtl] = useState<number>(initialPrefs.loadingPerQtl);
  const [defaultMandiFeePct, setDefaultMandiFeePct] = useState<number>(
    initialPrefs.defaultMandiFeePct
  );

  const [mandis, setMandis] = useState<MandiOptionInput[]>(() =>
    buildDefaultMandis(location, mandi, initialPrefs.defaultMandiFeePct)
  );
  const [copied, setCopied] = useState(false);

  const contextKey = `${selectedCrop.id}:${selectedCrop.name}:${location.area}:${location.district}:${location.state}:${mandi?.regularPrice ?? 0}`;

  useEffect(() => {
    setMandis((prev) => {
      const defaults = buildDefaultMandis(location, mandi, defaultMandiFeePct);
      // Preserve whether user trimmed down to 2 mandis or kept 3
      return prev.length === 2 ? defaults.slice(0, 2) : defaults;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contextKey]);

  useEffect(() => {
    try {
      const payload: SavedCalcPrefs = {
        quantityQtl,
        transportMode,
        vehicleId,
        costPerKm,
        manualTransportCost,
        roundTrip,
        loadingPerQtl,
        defaultMandiFeePct,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota issues in private browsing
    }
  }, [
    quantityQtl,
    transportMode,
    vehicleId,
    costPerKm,
    manualTransportCost,
    roundTrip,
    loadingPerQtl,
    defaultMandiFeePct,
  ]);

  const vehicles: { id: VehicleId; label: string; rate: number }[] = [
    { id: 'auto', label: labels.vehicleAuto, rate: VEHICLE_DEFAULTS.auto },
    { id: 'tractor', label: labels.vehicleTractor, rate: VEHICLE_DEFAULTS.tractor },
    { id: 'mini_truck', label: labels.vehicleMiniTruck, rate: VEHICLE_DEFAULTS.mini_truck },
    { id: 'lorry', label: labels.vehicleLorry, rate: VEHICLE_DEFAULTS.lorry },
  ];

  const handleSelectVehicle = (id: VehicleId) => {
    setVehicleId(id);
    setCostPerKm(VEHICLE_DEFAULTS[id]);
  };

  const handleDefaultFeeChange = (nextFee: number) => {
    setDefaultMandiFeePct(nextFee);
    setMandis((prev) => prev.map((m) => ({ ...m, mandiFeePct: nextFee })));
  };

  const updateMandi = (id: string, patch: Partial<MandiOptionInput>) => {
    setMandis((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const handleAddMandi = () => {
    if (mandis.length >= 3) return;
    const defaults = buildDefaultMandis(location, mandi, defaultMandiFeePct);
    const third = defaults[2] || {
      id: `m-${Date.now()}`,
      name: `${location.state || 'Regional'} Hub`,
      distanceKm: 85,
      ratePerQtl: Math.round((mandi?.regularPrice || 4500) * 1.08),
      mandiFeePct: defaultMandiFeePct,
    };
    setMandis((prev) => [...prev, { ...third, id: `m-${Date.now()}` }]);
  };

  const handleRemoveMandi = (id: string) => {
    if (mandis.length <= 2) return;
    setMandis((prev) => prev.filter((m) => m.id !== id));
  };

  const handleResetDefaults = () => {
    const defaults = buildDefaultMandis(location, mandi, defaultMandiFeePct);
    setMandis(mandis.length === 2 ? defaults.slice(0, 2) : defaults);
  };

  const computed: ComputedMandi[] = useMemo(() => {
    const qty = Math.max(0.1, quantityQtl);
    return mandis.map((m) => {
      const grossIncome = m.ratePerQtl * qty;
      const distanceMultiplier = roundTrip ? 2 : 1;
      const transportCost =
        transportMode === 'manual'
          ? manualTransportCost
          : m.distanceKm * costPerKm * distanceMultiplier;
      const loadingCost = loadingPerQtl * qty;
      const mandiFeeCost = grossIncome * (m.mandiFeePct / 100);
      const totalCost = transportCost + loadingCost + mandiFeeCost;
      const netProfit = grossIncome - totalCost;
      const netPerQtl = qty > 0 ? netProfit / qty : 0;
      return {
        ...m,
        grossIncome,
        transportCost,
        loadingCost,
        mandiFeeCost,
        totalCost,
        netProfit,
        netPerQtl,
      };
    });
  }, [mandis, quantityQtl, transportMode, manualTransportCost, costPerKm, roundTrip, loadingPerQtl]);

  const maxProfit = Math.max(...computed.map((c) => c.netProfit));
  const minProfit = Math.min(...computed.map((c) => c.netProfit));
  const winners = computed.filter((c) => Math.abs(c.netProfit - maxProfit) < 0.5);
  const isTie = winners.length > 1;
  const best = winners[0] ?? computed[0];
  const others = computed
    .filter((c) => c.id !== best.id)
    .sort((a, b) => b.netProfit - a.netProfit);
  const nextBest = others[0];
  const maxBarRef = Math.max(1, maxProfit, Math.abs(minProfit));

  const formatExtraLine = (other: ComputedMandi) => {
    const diff = Math.round(best.netProfit - other.netProfit);
    const otherName = other.name || 'Mandi';
    if (lang === 'te') {
      return `+${formatINR(diff)} అదనంగా (${otherName} కంటే)`;
    }
    return `+${formatINR(diff)} ${labels.extraVs} ${otherName}`;
  };

  const shareText = useMemo(() => {
    const lines: string[] = [
      `${labels.shareHeader}`,
      `${cropName} · ${quantityQtl} ${labels.quintalsUnit}`,
      `${locationText}`,
      '',
    ];
    computed.forEach((c) => {
      const isBest = best && c.id === best.id && !isTie;
      lines.push(
        `${isBest ? '🏆 ' : '• '}${c.name} (${c.distanceKm} ${labels.kmUnit}) @ ${formatINR(c.ratePerQtl)}/${labels.quintalsUnit}`
      );
      lines.push(
        `  ${labels.grossIncome}: ${formatINR(c.grossIncome)} | ${labels.totalCost}: ${formatINR(c.totalCost)} | ${labels.netProfit}: ${formatINR(c.netProfit)}`
      );
    });
    if (best && nextBest && !isTie) {
      lines.push('');
      lines.push(
        `✅ ${labels.bestChoiceLabel}: ${best.name} (${formatExtraLine(nextBest)})`
      );
    }
    return lines.join('\n');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labels, cropName, quantityQtl, locationText, computed, best, nextBest, isTie]);

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[#115E59]">
            <Calculator className="w-4 h-4" />
            <span>{labels.showingFor}</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1C1917]">
            {labels.sectionTitle}
          </h2>
          <p className="text-sm text-[#57534E]">{labels.sectionSubtitle}</p>
          <p className="text-xs font-semibold text-[#57534E] inline-flex items-center gap-1.5 flex-wrap pt-0.5">
            <span className="text-[#0F3D2E] font-bold">{cropName}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#115E59]" />
              {locationText}
              {location.pincode ? ` (${location.pincode})` : ''}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3.5 text-xs font-bold text-[#0F3D2E] hover:border-[#115E59] transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {labels.resetDefaults}
          </button>
          {mandis.length < 3 && (
            <button
              type="button"
              onClick={handleAddMandi}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-3.5 text-xs font-bold text-[#84CC16] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {labels.addMandi}
            </button>
          )}
        </div>
      </div>

      {/* Inputs Grid */}
      <div className="rounded-2xl bg-[#FAF9F5] border border-[#E4DFD3] p-4 sm:p-5 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Quantity */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#1C1917]">
              {labels.quantityLabel} ({labels.quintalsUnit})
            </label>
            <input
              type="number"
              min={0.5}
              step={0.5}
              value={quantityQtl}
              onChange={(e) => setQuantityQtl(safeNumber(e.target.value, 0.5))}
              className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm font-bold tabular-nums text-[#1C1917] focus:outline-none focus:border-[#0F3D2E]"
            />
            <div className="flex flex-wrap gap-1.5">
              {[5, 10, 25, 50].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setQuantityQtl(preset)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-bold tabular-nums cursor-pointer transition ${
                    quantityQtl === preset
                      ? 'bg-[#0F3D2E] text-[#84CC16]'
                      : 'bg-white border border-[#E4DFD3] text-[#57534E] hover:border-[#0F3D2E]'
                  }`}
                >
                  {preset} qtl
                </button>
              ))}
            </div>
          </div>

          {/* Loading / Hamali */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#1C1917]">{labels.loadingLabel}</label>
            <input
              type="number"
              min={0}
              step={5}
              value={loadingPerQtl}
              onChange={(e) => setLoadingPerQtl(safeNumber(e.target.value, 0))}
              className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm font-bold tabular-nums text-[#1C1917] focus:outline-none focus:border-[#0F3D2E]"
            />
            <p className="text-[11px] text-[#57534E] tabular-nums">
              {labels.totalCost}: {formatINR(loadingPerQtl * quantityQtl)}
            </p>
          </div>

          {/* Default Mandi Fee */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#1C1917]">{labels.mandiFeeLabel}</label>
            <input
              type="number"
              min={0}
              max={10}
              step={0.25}
              value={defaultMandiFeePct}
              onChange={(e) => handleDefaultFeeChange(safeNumber(e.target.value, 0))}
              className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm font-bold tabular-nums text-[#1C1917] focus:outline-none focus:border-[#0F3D2E]"
            />
            <div className="flex flex-wrap gap-1.5">
              {[0, 1, 1.5, 2].map((fee) => (
                <button
                  key={fee}
                  type="button"
                  onClick={() => handleDefaultFeeChange(fee)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-bold tabular-nums cursor-pointer transition ${
                    defaultMandiFeePct === fee
                      ? 'bg-[#0F3D2E] text-[#84CC16]'
                      : 'bg-white border border-[#E4DFD3] text-[#57534E] hover:border-[#0F3D2E]'
                  }`}
                >
                  {fee}%
                </button>
              ))}
            </div>
          </div>

          {/* Transport Mode Toggle */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#1C1917]">
              {labels.transportModeLabel}
            </label>
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#EAE6DA]">
              <button
                type="button"
                onClick={() => setTransportMode('per_km')}
                className={`min-h-[36px] rounded-lg text-xs font-bold transition cursor-pointer ${
                  transportMode === 'per_km'
                    ? 'bg-[#0F3D2E] text-[#FAF9F5]'
                    : 'text-[#57534E]'
                }`}
              >
                {labels.modePerKm}
              </button>
              <button
                type="button"
                onClick={() => setTransportMode('manual')}
                className={`min-h-[36px] rounded-lg text-xs font-bold transition cursor-pointer ${
                  transportMode === 'manual'
                    ? 'bg-[#0F3D2E] text-[#FAF9F5]'
                    : 'text-[#57534E]'
                }`}
              >
                {labels.modeManual}
              </button>
            </div>
            <p className="text-[11px] text-[#57534E]">
              {transportMode === 'per_km' ? labels.perKmFormulaNote : labels.manualFormulaNote}
            </p>
          </div>
        </div>

        {/* Vehicle / Manual Transport Controls */}
        {transportMode === 'per_km' ? (
          <div className="pt-4 border-t border-[#E4DFD3] grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-6 space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#1C1917]">
                <Truck className="w-3.5 h-3.5 text-[#115E59]" />
                {labels.vehicleLabel}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {vehicles.map((v) => {
                  const active = vehicleId === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => handleSelectVehicle(v.id)}
                      className={`min-h-[44px] rounded-xl px-2.5 py-2 text-left border transition cursor-pointer ${
                        active
                          ? 'bg-[#0F3D2E] border-[#0F3D2E] text-[#FAF9F5]'
                          : 'bg-white border-[#E4DFD3] text-[#1C1917] hover:border-[#115E59]'
                      }`}
                    >
                      <p className="text-xs font-bold truncate">{v.label}</p>
                      <p
                        className={`text-[11px] tabular-nums ${
                          active ? 'text-[#84CC16]' : 'text-[#57534E]'
                        }`}
                      >
                        ₹{v.rate}/{labels.kmUnit}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-3 space-y-1.5">
              <label className="block text-xs font-bold text-[#1C1917]">
                {labels.costPerKmLabel}
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={costPerKm}
                onChange={(e) => setCostPerKm(safeNumber(e.target.value, 0))}
                className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm font-bold tabular-nums text-[#1C1917] focus:outline-none focus:border-[#0F3D2E]"
              />
            </div>

            <div className="lg:col-span-3 space-y-1.5">
              <label className="block text-xs font-bold text-[#1C1917]">
                {labels.tripTypeLabel}
              </label>
              <div className="grid grid-cols-2 p-1 rounded-xl bg-[#EAE6DA]">
                <button
                  type="button"
                  onClick={() => setRoundTrip(false)}
                  className={`min-h-[36px] rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    !roundTrip ? 'bg-[#0F3D2E] text-[#FAF9F5]' : 'text-[#57534E]'
                  }`}
                >
                  {labels.oneWay}
                </button>
                <button
                  type="button"
                  onClick={() => setRoundTrip(true)}
                  className={`min-h-[36px] rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    roundTrip ? 'bg-[#0F3D2E] text-[#FAF9F5]' : 'text-[#57534E]'
                  }`}
                >
                  {labels.roundTrip}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="pt-4 border-t border-[#E4DFD3] max-w-sm space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#1C1917]">
              <Truck className="w-3.5 h-3.5 text-[#115E59]" />
              {labels.manualTransportLabel}
            </label>
            <input
              type="number"
              min={0}
              step={100}
              value={manualTransportCost}
              onChange={(e) => setManualTransportCost(safeNumber(e.target.value, 0))}
              className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm font-bold tabular-nums text-[#1C1917] focus:outline-none focus:border-[#0F3D2E]"
            />
          </div>
        )}
      </div>

      {/* Best Mandi Highlight Banner */}
      {best && (
        <div className="rounded-2xl bg-[#0F3D2E] text-[#FAF9F5] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 shrink-0 rounded-2xl bg-[#84CC16] text-[#0F3D2E] flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#84CC16]">
                <TrendingUp className="w-3.5 h-3.5" />
                {isTie ? labels.tiedBest : labels.highestNetProfit}
              </span>
              <p className="font-display text-lg sm:text-xl font-extrabold leading-tight">
                {best.name}{' '}
                <span className="text-[#84CC16] tabular-nums">({formatINR(best.netProfit)})</span>
              </p>
              {!isTie && others.length > 0 && (
                <p className="text-xs sm:text-sm text-[#FAF9F5]/85 flex flex-wrap gap-x-3 gap-y-1">
                  {others.map((other) => (
                    <span key={other.id} className="font-semibold text-[#BBF7D0]">
                      {formatExtraLine(other)}
                    </span>
                  ))}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 text-xs font-bold text-[#FAF9F5] transition cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-[#84CC16]" /> : <Copy className="w-4 h-4" />}
              {copied ? labels.copied : labels.copySummary}
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#1FB857] px-4 text-xs sm:text-sm font-extrabold text-[#052E16] transition"
            >
              <Share2 className="w-4 h-4" />
              {labels.shareWhatsApp}
            </a>
          </div>
        </div>
      )}

      {/* Editable Mandi Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-[#1C1917]">{labels.compareTitle}</h3>
          <span className="text-xs font-semibold text-[#57534E] tabular-nums">
            {mandis.length} / 3
          </span>
        </div>

        <div
          className={`grid grid-cols-1 gap-4 ${
            computed.length === 2 ? 'lg:grid-cols-2' : 'lg:grid-cols-3'
          }`}
        >
          {computed.map((item) => {
            const isWinner = Math.abs(item.netProfit - maxProfit) < 0.5;
            const diffVsBest = Math.round(maxProfit - item.netProfit);
            return (
              <article
                key={item.id}
                className={`rounded-2xl border-2 p-4 sm:p-5 flex flex-col justify-between gap-4 transition ${
                  isWinner
                    ? 'border-[#16A34A] bg-[#F0FDF4]'
                    : 'border-[#E4DFD3] bg-[#FAF9F5]'
                }`}
              >
                <div className="space-y-3">
                  {/* Top Badge + Remove */}
                  <div className="flex items-center justify-between gap-2 min-h-[26px]">
                    {isWinner ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#15803D] px-3 py-1 text-[11px] font-extrabold text-white">
                        <Trophy className="w-3.5 h-3.5 text-[#84CC16]" />
                        {isTie ? labels.tiedBest : labels.highestNetProfit}
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-[#B45309] tabular-nums">
                        -{formatINR(diffVsBest)} {labels.lessThanBest}
                      </span>
                    )}

                    {mandis.length > 2 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMandi(item.id)}
                        title={labels.removeMandi}
                        aria-label={labels.removeMandi}
                        className="h-8 w-8 rounded-lg flex items-center justify-center text-[#78716C] hover:text-[#DC2626] hover:bg-white transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Editable Fields */}
                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                        {labels.mandiNameLabel}
                      </label>
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => updateMandi(item.id, { name: e.target.value })}
                        className="w-full min-h-[40px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm font-bold text-[#1C1917] focus:outline-none focus:border-[#0F3D2E]"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#57534E] mb-1 truncate">
                          {labels.distanceLabel} ({labels.kmUnit})
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={item.distanceKm}
                          onChange={(e) =>
                            updateMandi(item.id, { distanceKm: safeNumber(e.target.value, 0) })
                          }
                          className="w-full min-h-[40px] rounded-xl border border-[#E4DFD3] bg-white px-2.5 text-sm font-bold tabular-nums text-[#1C1917] focus:outline-none focus:border-[#0F3D2E]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#57534E] mb-1 truncate">
                          {labels.perQtlUnit}
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={50}
                          value={item.ratePerQtl}
                          onChange={(e) =>
                            updateMandi(item.id, { ratePerQtl: safeNumber(e.target.value, 0) })
                          }
                          className="w-full min-h-[40px] rounded-xl border border-[#E4DFD3] bg-white px-2.5 text-sm font-bold tabular-nums text-[#1C1917] focus:outline-none focus:border-[#0F3D2E]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#57534E] mb-1 truncate">
                          {labels.feePctShort}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={10}
                          step={0.25}
                          value={item.mandiFeePct}
                          onChange={(e) =>
                            updateMandi(item.id, { mandiFeePct: safeNumber(e.target.value, 0) })
                          }
                          className="w-full min-h-[40px] rounded-xl border border-[#E4DFD3] bg-white px-2.5 text-sm font-bold tabular-nums text-[#1C1917] focus:outline-none focus:border-[#0F3D2E]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Cost & Income Breakdown */}
                  <div className="pt-3 border-t border-[#E4DFD3]/90 space-y-1.5 text-xs">
                    <div className="flex justify-between text-[#1C1917] font-semibold">
                      <span>{labels.grossIncome}</span>
                      <span className="tabular-nums">{formatINR(item.grossIncome)}</span>
                    </div>
                    <div className="flex justify-between text-[#57534E]">
                      <span>{labels.transportCost}</span>
                      <span className="tabular-nums">-{formatINR(item.transportCost)}</span>
                    </div>
                    <div className="flex justify-between text-[#57534E]">
                      <span>{labels.loadingHamali}</span>
                      <span className="tabular-nums">-{formatINR(item.loadingCost)}</span>
                    </div>
                    <div className="flex justify-between text-[#57534E]">
                      <span>
                        {labels.mandiFeeCost} ({item.mandiFeePct}%)
                      </span>
                      <span className="tabular-nums">-{formatINR(item.mandiFeeCost)}</span>
                    </div>
                    <div className="flex justify-between text-[#C2410C] font-bold pt-1 border-t border-dashed border-[#D6D3C8]">
                      <span>{labels.totalCost}</span>
                      <span className="tabular-nums">-{formatINR(item.totalCost)}</span>
                    </div>
                  </div>
                </div>

                {/* Net Profit Total */}
                <div
                  className={`rounded-xl p-3.5 ${
                    isWinner
                      ? 'bg-[#15803D] text-white'
                      : 'bg-white border border-[#E4DFD3] text-[#1C1917]'
                  }`}
                >
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <p
                        className={`text-[11px] font-bold ${
                          isWinner ? 'text-[#DCFCE7]' : 'text-[#57534E]'
                        }`}
                      >
                        {labels.netProfit}
                      </p>
                      <p className="font-display text-2xl font-extrabold tabular-nums leading-tight">
                        {formatINR(item.netProfit)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p
                        className={`text-[10px] font-semibold ${
                          isWinner ? 'text-[#DCFCE7]' : 'text-[#57534E]'
                        }`}
                      >
                        {labels.netPerQtl}
                      </p>
                      <p className="text-xs font-extrabold tabular-nums">
                        {formatINR(item.netPerQtl)}
                      </p>
                    </div>
                  </div>
                  {isWinner && !isTie && nextBest && (
                    <p className="mt-2 pt-2 border-t border-white/20 text-[11px] font-bold text-[#FEF08A]">
                      {formatExtraLine(nextBest)}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Visual Profit Comparison Bars */}
      <div className="rounded-2xl bg-[#FAF9F5] border border-[#E4DFD3] p-4 space-y-3">
        <p className="text-xs font-bold text-[#1C1917]">{labels.profitBarTitle}</p>
        <div className="space-y-2.5">
          {computed.map((item) => {
            const isWinner = Math.abs(item.netProfit - maxProfit) < 0.5;
            const widthPct =
              item.netProfit <= 0
                ? 4
                : Math.max(8, Math.min(100, Math.round((item.netProfit / maxBarRef) * 100)));
            return (
              <div key={`bar-${item.id}`} className="space-y-1">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span
                    className={`font-bold truncate ${
                      isWinner ? 'text-[#15803D]' : 'text-[#1C1917]'
                    }`}
                  >
                    {item.name}
                  </span>
                  <span
                    className={`font-extrabold tabular-nums shrink-0 ${
                      isWinner ? 'text-[#15803D]' : 'text-[#57534E]'
                    }`}
                  >
                    {formatINR(item.netProfit)}
                  </span>
                </div>
                <div className="h-3 w-full rounded-full bg-[#E4DFD3]/70 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isWinner
                        ? 'bg-[#16A34A]'
                        : item.netProfit < 0
                          ? 'bg-[#DC2626]'
                          : 'bg-[#0F3D2E]/55'
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
