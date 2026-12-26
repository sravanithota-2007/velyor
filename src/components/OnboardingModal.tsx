import { useState } from 'react';
import { Globe, MapPin, Sprout, X } from 'lucide-react';
import { ALL_CROPS_CATALOG, toSelectedCrop } from '../data/cropsCatalog';
import { INDIA_LANGUAGES, getSetupRestoreLabels } from '../services/i18n';
import type { IndiaLocation, Language, SelectedCrop } from '../types';
import { BrandMark } from './BrandMark';
import { CropCatalogPicker } from './CropCatalogPicker';
import { LocationSearchPicker } from './LocationSearchPicker';

export const ONBOARDED_KEY = 'veylor_onboarded_v1';

interface OnboardingModalProps {
  open: boolean;
  lang: Language;
  location: IndiaLocation;
  selectedCrop: SelectedCrop;
  onLangChange: (lang: Language) => void;
  onLocationChange: (loc: IndiaLocation) => void;
  onCropChange: (crop: SelectedCrop) => void;
  onFinish: () => void;
}

const FEATURED_CROP_IDS = ['Paddy', 'Chilli', 'Cotton', 'Tomato', 'Turmeric', 'Wheat', 'Maize', 'Groundnut'];

export function OnboardingModal({
  open,
  lang,
  location,
  selectedCrop,
  onLangChange,
  onLocationChange,
  onCropChange,
  onFinish,
}: OnboardingModalProps) {
  const labels = getSetupRestoreLabels(lang);
  const [draftLang, setDraftLang] = useState<Language>(lang);
  const [draftLocation, setDraftLocation] = useState<IndiaLocation>(location);
  const [draftCrop, setDraftCrop] = useState<SelectedCrop>(selectedCrop);

  if (!open) return null;

  const activeLabels = getSetupRestoreLabels(draftLang);
  const quickCrops = FEATURED_CROP_IDS.map((id) =>
    ALL_CROPS_CATALOG.find((c) => c.id.toLowerCase() === id.toLowerCase())
  ).filter((c): c is (typeof ALL_CROPS_CATALOG)[number] => Boolean(c));

  const handleLangSelect = (next: Language) => {
    setDraftLang(next);
    onLangChange(next);
  };

  const handleSave = () => {
    onLangChange(draftLang);
    onLocationChange(draftLocation);
    onCropChange(draftCrop);
    try {
      window.localStorage.setItem(ONBOARDED_KEY, '1');
    } catch {
      // ignore storage errors
    }
    onFinish();
  };

  const handleSkip = () => {
    try {
      window.localStorage.setItem(ONBOARDED_KEY, '1');
    } catch {
      // ignore storage errors
    }
    onFinish();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1917]/65 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-modal-title"
    >
      <div className="w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#FAF9F5] border border-[#E4DFD3] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E4DFD3] bg-[#0F3D2E] px-5 py-5 text-[#FAF9F5] rounded-t-3xl sm:rounded-t-3xl">
          <div className="flex items-start gap-3 min-w-0">
            <BrandMark className="w-10 h-10 shrink-0 rounded-xl ring-1 ring-white/20" />
            <div className="min-w-0 space-y-1">
              <span className="inline-block rounded-md bg-[#84CC16] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0F3D2E]">
                {activeLabels.onboardBadge}
              </span>
              <h2
                id="onboarding-modal-title"
                className="font-display text-lg sm:text-xl font-extrabold leading-tight text-white"
              >
                {activeLabels.onboardTitle}
              </h2>
              <p className="text-xs text-[#FAF9F5]/80 leading-snug">
                {activeLabels.onboardSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSkip}
            aria-label={labels.skipBtn}
            className="h-9 w-9 rounded-xl flex items-center justify-center text-[#FAF9F5]/75 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {/* Step 1: Language */}
          <div className="space-y-2.5">
            <p className="text-xs sm:text-sm font-extrabold text-[#1C1917] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#115E59]" />
              {activeLabels.stepLang}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {INDIA_LANGUAGES.map((item) => {
                const selected = item.code === draftLang;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => handleLangSelect(item.code)}
                    className={`min-h-[44px] rounded-xl px-2 py-2 text-center border transition cursor-pointer ${
                      selected
                        ? 'bg-[#0F3D2E] border-[#0F3D2E] text-[#84CC16]'
                        : 'bg-white border-[#E4DFD3] text-[#1C1917] hover:border-[#115E59]'
                    }`}
                  >
                    <p className="text-xs sm:text-sm font-bold leading-tight">{item.native}</p>
                    <p
                      className={`text-[10px] leading-tight mt-0.5 ${
                        selected ? 'text-[#FAF9F5]/75' : 'text-[#78716C]'
                      }`}
                    >
                      {item.label}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: India Location */}
          <div className="space-y-2.5">
            <p className="text-xs sm:text-sm font-extrabold text-[#1C1917] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#EA580C]" />
              {activeLabels.stepLocation}
            </p>
            <LocationSearchPicker
              lang={draftLang}
              value={draftLocation}
              onSelect={setDraftLocation}
              variant="inline"
            />
          </div>

          {/* Step 3: Primary Crop */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-extrabold text-[#1C1917] flex items-center gap-2">
                <Sprout className="w-4 h-4 text-[#16A34A]" />
                {activeLabels.stepCrop}
              </p>
              <CropCatalogPicker
                lang={draftLang}
                selectedCrop={draftCrop}
                location={draftLocation}
                onSelectCrop={setDraftCrop}
                onSelectLocation={setDraftLocation}
                variant="modal-trigger"
                showSavePreference={false}
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {quickCrops.map((crop) => {
                const selected = draftCrop.id === crop.id;
                const displayName = crop.names[draftLang] || crop.names.en;
                return (
                  <button
                    key={crop.id}
                    type="button"
                    onClick={() => setDraftCrop(toSelectedCrop(crop, draftLang))}
                    className={`min-h-[42px] rounded-xl px-2.5 py-2 text-xs font-bold border transition cursor-pointer truncate ${
                      selected
                        ? 'bg-[#0F3D2E] border-[#0F3D2E] text-[#84CC16]'
                        : 'bg-white border-[#E4DFD3] text-[#1C1917] hover:border-[#115E59]'
                    }`}
                  >
                    {displayName}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E4DFD3]">
            <button
              type="button"
              onClick={handleSkip}
              className="min-h-[44px] rounded-xl px-4 text-xs sm:text-sm font-bold text-[#57534E] hover:bg-[#EAE6DA] transition cursor-pointer"
            >
              {activeLabels.skipBtn}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="min-h-[46px] flex-1 sm:flex-none rounded-xl bg-[#0F3D2E] px-6 text-sm font-extrabold text-[#84CC16] hover:bg-[#165440] transition cursor-pointer"
            >
              {activeLabels.startBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
