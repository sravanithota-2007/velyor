import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import {
  getCurrentIndiaLocation,
  getRecentLocations,
  lookupIndiaPincode,
  saveRecentLocation,
  searchIndiaLocations,
} from '../services/api';
import { getCopy, getPolishLabels } from '../services/i18n';
import type { IndiaLocation, Language } from '../types';

interface LocationSearchPickerProps {
  lang: Language;
  value: IndiaLocation;
  onSelect: (location: IndiaLocation) => void;
  variant?: 'inline' | 'compact';
  className?: string;
}

const DEBOUNCE_MS = 350;

export function LocationSearchPicker({
  lang,
  value,
  onSelect,
  variant = 'compact',
  className = '',
}: LocationSearchPickerProps) {
  const copy = getCopy(lang);
  const polish = getPolishLabels(lang);
  const [open, setOpen] = useState(variant === 'inline');
  const [query, setQuery] = useState(variant === 'inline' ? value.displayLabel || value.label : '');
  const [results, setResults] = useState<IndiaLocation[]>([]);
  const [loading, setLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [recentLocations, setRecentLocations] = useState<IndiaLocation[]>(() => getRecentLocations());

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (variant === 'inline' && !isDirty) {
      setQuery(value.displayLabel || value.label);
    }
  }, [value.displayLabel, value.label, variant, isDirty]);

  // Close compact dropdown on outside click
  useEffect(() => {
    if (variant !== 'compact' || !open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [variant, open]);

  // Debounced (350ms) India-wide place search (restricted to IN) or 6-digit PIN lookup (India Post API)
  useEffect(() => {
    if (!isDirty) return;
    const trimmed = query.trim();
    setError('');

    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }

    if (!trimmed) {
      setResults([]);
      setLoading(false);
      setHasSearched(false);
      return;
    }

    const digitsOnly = /^\d+$/.test(trimmed);
    if (digitsOnly && trimmed.length < 6) {
      setResults([]);
      setLoading(false);
      setHasSearched(false);
      return;
    }

    if (!digitsOnly && trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      setHasSearched(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setHasSearched(true);

      const isPincode = /^[1-9]\d{5}$/.test(trimmed);
      const response = isPincode
        ? await lookupIndiaPincode(trimmed, lang, controller.signal)
        : digitsOnly
          ? {
              results: [],
              error:
                lang === 'te'
                  ? 'చెల్లుబాటు అయ్యే 6 అంకెల భారత పిన్ కోడ్ నమోదు చేయండి.'
                  : 'Enter a valid 6-digit Indian PIN code (starting with 1–9).',
            }
          : await searchIndiaLocations(trimmed, lang, controller.signal);

      if (controller.signal.aborted) return;
      setResults(response.results);
      setError(response.error || '');
      setLoading(false);
    }, DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [query, isDirty, lang]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleChoose = (loc: IndiaLocation) => {
    const updated = saveRecentLocation(loc);
    setRecentLocations(updated);
    onSelect(loc);
    setIsDirty(false);
    setResults([]);
    setError('');
    setHasSearched(false);
    if (variant === 'compact') {
      setQuery('');
      setOpen(false);
    } else {
      setQuery(loc.displayLabel || loc.label);
      setOpen(false);
    }
  };

  const handleUseGps = async () => {
    setError('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError(
        lang === 'te'
          ? 'ఈ బ్రౌజర్‌లో GPS అందుబాటులో లేదు. పేరు లేదా పిన్ కోడ్ ద్వారా వెతకండి.'
          : 'GPS is not available in this browser. Search by place name or PIN code.'
      );
      return;
    }
    setGpsLoading(true);
    try {
      const loc = await getCurrentIndiaLocation(lang);
      handleChoose(loc);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      setError(msg ? `${msg} ${polish.permLocationSteps}` : polish.permLocationSteps);
    } finally {
      setGpsLoading(false);
    }
  };

  const renderResults = () => {
    if (!open && variant === 'compact') return null;
    if (variant === 'inline' && !isDirty && !error && results.length === 0) return null;

    const showEmptyHint = !loading && !error && !hasSearched && query.trim().length === 0;
    const isPartialPin = /^\d{1,5}$/.test(query.trim());

    return (
      <div
        role="listbox"
        aria-label="India location suggestions"
        className="absolute left-0 right-0 top-full z-50 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-[#E4DFD3] bg-white p-2 shadow-2xl"
      >
        {showEmptyHint && (
          <div className="space-y-1">
            <div className="px-3 py-2.5 text-xs text-[#57534E] space-y-1">
              <p className="font-semibold text-[#0F3D2E]">
                {lang === 'te' ? 'భారతదేశం అంతటా ఎక్కడైనా వెతకండి' : 'All-India location search'}
              </p>
              <p>{copy.locationAllIndiaHint}</p>
            </div>
            {recentLocations.length > 0 && (
              <div className="border-t border-[#E4DFD3] pt-2">
                <p className="px-3 pb-1 text-[11px] font-bold text-[#57534E] flex items-center gap-1.5">
                  <Clock className="w-3 h-3" />
                  {lang === 'te' ? 'ఇటీవలి ప్రదేశాలు' : 'Recent Locations'}
                </p>
                <ul className="space-y-0.5">
                  {recentLocations.map((item) => (
                    <li key={item.label}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={item.label === value.label}
                        onClick={() => handleChoose(item)}
                        className="w-full rounded-xl px-3 py-2 text-left hover:bg-[#F3F1E8] transition flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#1C1917] truncate">
                            {item.area || item.name}
                          </p>
                          <p className="text-[11px] text-[#57534E] truncate">
                            {[item.district, item.state].filter(Boolean).join(', ')}
                            {item.pincode ? ` · ${item.pincode}` : ''}
                          </p>
                        </div>
                        <MapPin className="w-3.5 h-3.5 text-[#115E59] shrink-0" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {isPartialPin && (
          <p className="px-3 py-2.5 text-xs text-[#57534E]">
            {lang === 'te'
              ? `పిన్ కోడ్ పూర్తి చేయండి (${query.trim().length}/6 అంకెలు)…`
              : `Keep typing 6-digit PIN code (${query.trim().length}/6 digits)…`}
          </p>
        )}

        {loading && (
          <div className="flex items-center gap-2 px-3 py-3 text-xs font-medium text-[#115E59]">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>
              {/^\d{6}$/.test(query.trim()) ? copy.locationLookingPin : copy.locationSearchingPlaces}
            </span>
          </div>
        )}

        {!loading && error && (
          <p className="px-3 py-2.5 text-xs font-medium text-[#EA580C]">{error}</p>
        )}

        {!loading && !error && hasSearched && results.length === 0 && (
          <p className="px-3 py-2.5 text-xs text-[#57534E]">{copy.locationNoResults}</p>
        )}

        {!loading && results.length > 0 && (
          <ul className="space-y-1">
            {results.map((item) => {
              const selected =
                item.area === value.area &&
                item.district === value.district &&
                item.state === value.state &&
                (item.pincode || '') === (value.pincode || '');
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => handleChoose(item)}
                    className={`w-full rounded-xl px-3 py-2.5 text-left transition flex items-start justify-between gap-2 cursor-pointer ${
                      selected
                        ? 'bg-[#0F3D2E] text-white'
                        : 'hover:bg-[#F3F1E8] text-[#1C1917]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{item.area || item.name}</p>
                      <p
                        className={`text-xs truncate ${
                          selected ? 'text-white/80' : 'text-[#57534E]'
                        }`}
                      >
                        {[item.district, item.state].filter(Boolean).join(', ')}
                        {item.pincode ? ` · ${item.pincode}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                          selected
                            ? 'bg-[#84CC16] text-[#0F3D2E]'
                            : item.source === 'india-post'
                              ? 'bg-[#115E59]/12 text-[#115E59]'
                              : 'bg-[#F3F1E8] text-[#57534E]'
                        }`}
                      >
                        {item.source === 'india-post' ? 'PIN' : 'IN'}
                      </span>
                      {selected && <Check className="w-3.5 h-3.5 text-[#84CC16]" />}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  };

  if (variant === 'inline') {
    return (
      <div ref={containerRef} className={`relative ${className}`}>
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-[#57534E] absolute left-3 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onFocus={() => {
              setRecentLocations(getRecentLocations());
              setOpen(true);
              if (!isDirty) {
                setQuery('');
                setIsDirty(true);
              }
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsDirty(true);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setOpen(false);
                setIsDirty(false);
                setQuery(value.displayLabel || value.label);
              }
            }}
            placeholder={copy.locationSearchPlaceholder}
            aria-label="Search any Indian location or PIN code"
            className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] pl-9 pr-16 text-sm font-medium text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]"
          />
          <div className="absolute right-1.5 flex items-center gap-1">
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setIsDirty(true);
                  setResults([]);
                  setError('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear location search"
                className="h-7 w-7 rounded-lg flex items-center justify-center text-[#57534E] hover:bg-[#E4DFD3] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={handleUseGps}
              disabled={gpsLoading}
              title={copy.locationUseGps}
              aria-label={copy.locationUseGps}
              className="h-7 w-7 rounded-lg flex items-center justify-center text-[#115E59] hover:bg-[#115E59]/10 cursor-pointer"
            >
              {gpsLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
        {open && renderResults()}
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {!open ? (
        <button
          type="button"
          onClick={() => {
            setRecentLocations(getRecentLocations());
            setOpen(true);
            setIsDirty(false);
            setQuery('');
            setError('');
            window.setTimeout(() => inputRef.current?.focus(), 40);
          }}
          className="inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#1C1917] hover:border-[#115E59] transition cursor-pointer"
        >
          <MapPin className="w-4 h-4 text-[#0F3D2E] shrink-0" />
          <span className="truncate max-w-[190px] sm:max-w-[240px]">
            {value.area || value.name}
            {value.pincode ? ` · ${value.pincode}` : value.state ? `, ${value.state}` : ''}
          </span>
          <span className="text-[10px] font-bold text-[#115E59] shrink-0">
            {copy.locationChangeLabel}
          </span>
        </button>
      ) : (
        <div className="relative flex items-center min-w-[260px] sm:min-w-[320px] max-w-full">
          <Search className="w-4 h-4 text-[#57534E] absolute left-3 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsDirty(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false);
            }}
            placeholder={copy.locationSearchPlaceholder}
            aria-label="Search any Indian location or PIN code"
            className="w-full min-h-[44px] rounded-xl border-2 border-[#0F3D2E] bg-white pl-9 pr-16 text-sm font-medium text-[#1C1917] placeholder:text-[#78716C] focus:outline-none"
          />
          <div className="absolute right-1.5 flex items-center gap-1">
            <button
              type="button"
              onClick={handleUseGps}
              disabled={gpsLoading}
              title={copy.locationUseGps}
              aria-label={copy.locationUseGps}
              className="h-7 w-7 rounded-lg flex items-center justify-center text-[#115E59] hover:bg-[#115E59]/10 cursor-pointer"
            >
              {gpsLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setQuery('');
                setIsDirty(false);
                setError('');
              }}
              aria-label="Close location search"
              className="h-7 w-7 rounded-lg flex items-center justify-center text-[#57534E] hover:bg-[#F3F1E8] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
      {renderResults()}
    </div>
  );
}
