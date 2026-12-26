import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Languages } from 'lucide-react';
import { INDIA_LANGUAGES } from '../services/i18n';
import type { Language } from '../types';

interface LanguageSwitcherProps {
  lang: Language;
  onChange: (lang: Language) => void;
}

export function LanguageSwitcher({ lang, onChange }: LanguageSwitcherProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const current = INDIA_LANGUAGES.find((l) => l.code === lang) || INDIA_LANGUAGES[0];

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Select language"
        aria-expanded={open}
        aria-haspopup="listbox"
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-2.5 sm:px-3 py-1.5 text-xs font-bold text-[#FAF9F5] cursor-pointer whitespace-nowrap hover:bg-[#165440] transition"
      >
        <Languages className="w-3.5 h-3.5 text-[#84CC16] shrink-0" />
        <span className="hidden sm:inline">{current.native}</span>
        <span className="sm:hidden">{current.code.toUpperCase()}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-[#FAF9F5]/80 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Language options"
          className="absolute right-0 top-full z-50 mt-2 w-48 rounded-2xl border border-[#E4DFD3] bg-white p-1.5 shadow-2xl"
        >
          {INDIA_LANGUAGES.map((opt) => {
            const active = opt.code === lang;
            return (
              <button
                key={opt.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.code);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[#0F3D2E] text-white'
                    : 'text-[#1C1917] hover:bg-[#F3F1E8]'
                }`}
              >
                <div className="min-w-0">
                  <span className="block truncate">{opt.native}</span>
                  <span
                    className={`block text-[10px] font-medium ${
                      active ? 'text-[#84CC16]' : 'text-[#57534E]'
                    }`}
                  >
                    {opt.label} · {opt.code.toUpperCase()}
                  </span>
                </div>
                {active && <Check className="w-3.5 h-3.5 text-[#84CC16] shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
