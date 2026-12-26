import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Sprout } from 'lucide-react';
import { getCopy } from '../services/i18n';
import type { AppRole, Language, TabId } from '../types';

const SLIDE_IMAGES = [
  '/src/assets/images/hero_paddy_fields_1798201505296.jpg',
  '/src/assets/images/hero_farmer_scan_1798201504903.jpg',
  '/src/assets/images/hero_qr_produce_1798204188099.jpg',
  '/src/assets/images/hero_organic_harvest_1798201504904.jpg',
  '/src/assets/images/hero_agri_drone_1798204189900.jpg',
  '/src/assets/images/hero_b2b_marketplace_1798204190183.jpg',
];

export function HeroCarousel({
  lang,
  onNavigate,
}: {
  lang: Language;
  onNavigate: (tab: TabId, subTarget?: string, switchRole?: AppRole) => void;
}) {
  const slides = getCopy(lang).heroSlides;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActive((prev) => (prev + 1) % slides.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [paused, slides.length]);

  const go = (idx: number) => setActive((idx + slides.length) % slides.length);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    setPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(delta) > 40) go(delta < 0 ? active + 1 : active - 1);
    touchStartX.current = null;
    setPaused(false);
  };

  const current = slides[active];

  return (
    <section
      className="relative overflow-hidden rounded-3xl bg-[#0F3D2E] aspect-[4/3] sm:aspect-[16/8] lg:aspect-[21/8] min-h-[300px] sm:min-h-[350px] select-none"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      aria-label="Veylor highlights"
    >
      {SLIDE_IMAGES.map((src, idx) => (
        <div
          key={src}
          className={`absolute inset-0 transition-opacity duration-700 ${
            idx === active ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <img
            src={src}
            alt={slides[idx].headline}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F3D2E]/92 via-[#115E59]/60 to-[#0F3D2E]/18" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F3D2E]/88 via-transparent to-transparent" />
        </div>
      ))}

      <div className="relative z-10 flex h-full flex-col justify-end p-5 sm:p-8 lg:p-10 max-w-2xl">
        <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#84CC16] flex items-center gap-2">
          <Sprout className="w-4 h-4 shrink-0" />
          <span>{current.kicker}</span>
        </p>
        <h1 className="mt-2 font-display text-2xl sm:text-4xl lg:text-[2.55rem] font-extrabold leading-[1.12] text-[#FAF9F5] [text-wrap:balance]">
          {current.headline}
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-[#FAF9F5]/88 max-w-xl leading-relaxed">
          {current.sub}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            onClick={() => onNavigate(current.target, current.subTarget, current.role)}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#84CC16] px-5 py-2.5 text-sm font-bold text-[#0F3D2E] hover:bg-[#9ae02f] active:scale-[0.98] transition whitespace-nowrap cursor-pointer"
          >
            {current.cta}
            <ArrowRight className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-1.5 ml-auto sm:ml-2">
            {slides.map((s, idx) => (
              <button
                key={s.headline}
                onClick={() => go(idx)}
                aria-label={`Slide ${idx + 1}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === active ? 'w-7 bg-[#84CC16]' : 'w-2 bg-white/45 hover:bg-white/75'
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Desktop navigation arrows */}
      <div className="hidden sm:flex absolute right-6 bottom-6 z-10 items-center gap-2">
        <button
          onClick={() => go(active - 1)}
          aria-label="Previous slide"
          className="h-10 w-10 rounded-full bg-black/30 backdrop-blur-xs text-white flex items-center justify-center hover:bg-black/50 transition cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          onClick={() => go(active + 1)}
          aria-label="Next slide"
          className="h-10 w-10 rounded-full bg-black/30 backdrop-blur-xs text-white flex items-center justify-center hover:bg-black/50 transition cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </section>
  );
}
