import { useEffect, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useSpeechSynthesis } from '../hooks/useVoice';
import type { Language } from '../types';

interface ReelItem {
  id: string;
  durationSec: number;
  image: string;
  titleEn: string;
  titleTe: string;
  subtitleEn: string;
  subtitleTe: string;
  narrationEn: string;
  narrationTe: string;
  category: string;
}

interface PhotoItem {
  id: string;
  src: string;
  titleEn: string;
  titleTe: string;
  location: string;
}

const FIELD_REELS: ReelItem[] = [
  {
    id: 'reel-1',
    durationSec: 18,
    image: '/src/assets/images/hero_farmer_scan_1798201504903.jpg',
    category: 'AI Crop Care',
    titleEn: 'How to Scan Chilli Leaves for Thrips',
    titleTe: 'తామర పురుగు కోసం మిరప ఆకు స్కాన్ చేయడం ఎలా',
    subtitleEn: 'Hold camera 15 cm above curled tender leaves in bright shade.',
    subtitleTe: 'ముడుచుకున్న లేత ఆకుపై 15 సెం.మీ. దూరంలో ఫోన్ పెట్టి ఫోటో తీయండి.',
    narrationEn: 'Hold your smartphone 15 centimeters above curled chilli leaves in daylight. Veylor checks symptoms instantly and speaks natural Neem oil and Agniastram steps in Telugu and English.',
    narrationTe: 'పగటి వెలుతురులో ముడుచుకున్న మిరప ఆకుపై 15 సెంటీమీటర్ల దూరం నుండి ఫోటో తీయండి. వేలర్ వెంటనే లక్షణాలను గుర్తించి వేప నూనె మరియు అగ్నిఅస్త్రం మోతాదులను తెలుగులో వినిపిస్తుంది.',
  },
  {
    id: 'reel-2',
    durationSec: 20,
    image: '/src/assets/images/hero_agri_drone_1798204189900.jpg',
    category: 'Drone Spraying',
    titleEn: 'Precision Neem Oil Bio-Spraying by Drone',
    titleTe: 'డ్రోన్ ద్వారా వేప నూనె సహజ పిచికారీ',
    subtitleEn: 'Covers 1 acre in 8 minutes using 40% less water.',
    subtitleTe: 'కేవలం 8 నిమిషాల్లో ఎకరం పిచికారీ — 40% నీటి ఆదా.',
    narrationEn: 'Book a Veylor agri-drone slot early morning or late evening. Fine botanical mist coats both leaf sides uniformly while saving labor, water, and exposure.',
    narrationTe: 'ఉదయం లేదా సాయంత్రం వేళల్లో వేలర్ డ్రోన్ స్లాట్ బుక్ చేసుకోండి. తక్కువ నీటితో ఆకులన్నింటిపై వేప నూనె సమానంగా పడుతుంది.',
  },
  {
    id: 'reel-3',
    durationSec: 16,
    image: '/src/assets/images/hero_qr_produce_1798204188099.jpg',
    category: 'QR Traceability',
    titleEn: 'Earning Buyer Trust with QR Farm Badges',
    titleTe: 'QR బ్యాడ్జ్‌తో కొనుగోలుదారుల నమ్మకం పొందండి',
    subtitleEn: 'Attach printed batch QR tags directly onto harvest crates.',
    subtitleTe: 'పంట క్రేట్లపై QR ట్యాగ్ అతికించి నేరుగా ప్రీమియం ధర పొందండి.',
    narrationEn: 'Generate a unique QR Trust Badge for every harvest lot. Companies and families scan the tag to confirm zero chemical inputs and pay 25 to 40 percent premium.',
    narrationTe: 'ప్రతి పంట బ్యాచ్‌కు QR ట్రస్ట్ బ్యాడ్జ్ రూపొందించండి. కంపెనీలు మరియు కుటుంబాలు స్కాన్ చేసి రసాయన రహిత పంటగా నిర్ధారించి అధిక ధర చెల్లిస్తారు.',
  },
  {
    id: 'reel-4',
    durationSec: 18,
    image: '/src/assets/images/hero_b2b_marketplace_1798204190183.jpg',
    category: 'B2B Sales',
    titleEn: 'Selling Bulk Lots Direct to Organic Companies',
    titleTe: 'సేంద్రీయ కంపెనీలకు నేరుగా బల్క్ అమ్మకాలు',
    subtitleEn: 'Zero middlemen — receive verified price bids online.',
    subtitleTe: 'మధ్యవర్తులు లేకుండా నేరుగా కొనుగోలు ధరలు పొందండి.',
    narrationEn: 'List your graded chilli, paddy, cotton, or turmeric harvest inside Veylor B2B Portal. Verified supermarkets and exporters send direct price bids with full transparency.',
    narrationTe: 'మీ మిరప, వరి, పత్తి లేదా పసుపు బ్యాచ్‌లను B2B పోర్టల్‌లో ఉంచండి. సూపర్ మార్కెట్లు మరియు ఎగుమతి కంపెనీలు నేరుగా ధరలు కోట్ చేస్తాయి.',
  },
];

const FIELD_PHOTOS: PhotoItem[] = [
  {
    id: 'ph-1',
    src: '/src/assets/images/hero_paddy_fields_1798201505296.jpg',
    titleEn: 'Sunrise over Natural Paddy Fields',
    titleTe: 'సహజ వరి పొలాలలో సూర్యోదయం',
    location: 'Warangal, TS',
  },
  {
    id: 'ph-2',
    src: '/src/assets/images/hero_organic_harvest_1798201504904.jpg',
    titleEn: 'Zero-Chemical Harvest & Living Soil',
    titleTe: 'రసాయన రహిత పంట & సజీవ మట్టి',
    location: 'Guntur, AP',
  },
  {
    id: 'ph-3',
    src: '/src/assets/images/hero_agri_drone_1798204189900.jpg',
    titleEn: 'Drone Bio-Mist Over Green Plots',
    titleTe: 'డ్రోన్ సహజ పిచికారీ దృశ్యం',
    location: 'Khammam, TS',
  },
  {
    id: 'ph-4',
    src: '/src/assets/images/hero_qr_produce_1798204188099.jpg',
    titleEn: 'QR Verification Tag at Packhouse',
    titleTe: 'ప్యాక్‌హౌస్ వద్ద QR తనిఖీ',
    location: 'Tenali, AP',
  },
  {
    id: 'ph-5',
    src: '/src/assets/images/hero_b2b_marketplace_1798204190183.jpg',
    titleEn: 'Direct B2B Organic Crate Grading',
    titleTe: 'B2B సేంద్రీయ క్రేట్ల గ్రేడింగ్',
    location: 'Hyderabad, TS',
  },
  {
    id: 'ph-6',
    src: '/src/assets/images/crop_chilli_leaf_1798201504355.jpg',
    titleEn: 'Close-Up Chilli Leaf Thrips Check',
    titleTe: 'మిరప ఆకు తామర పురుగు పరిశీలన',
    location: 'Guntur, AP',
  },
];

export function FieldMediaGallery({ lang }: { lang: Language }) {
  const [mode, setMode] = useState<'videos' | 'photos'>('videos');
  const [activeReel, setActiveReel] = useState<ReelItem | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [audioOn, setAudioOn] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const { speak, stop } = useSpeechSynthesis();

  useEffect(() => {
    if (!activeReel || !isPlaying) return;
    const step = 100 / (activeReel.durationSec * 10);
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 100) {
          const idx = FIELD_REELS.findIndex((r) => r.id === activeReel.id);
          const next = FIELD_REELS[(idx + 1) % FIELD_REELS.length];
          setActiveReel(next);
          if (audioOn) speak(lang === 'te' ? next.narrationTe : next.narrationEn, lang);
          return 0;
        }
        return prev + step;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [activeReel, isPlaying, audioOn, lang, speak]);

  const openReel = (reel: ReelItem) => {
    setActiveReel(reel);
    setProgress(0);
    setIsPlaying(true);
    setAudioOn(false);
    stop();
  };

  const closeReel = () => {
    setActiveReel(null);
    setIsPlaying(false);
    setAudioOn(false);
    stop();
  };

  const toggleAudio = () => {
    if (!activeReel) return;
    if (audioOn) {
      stop();
      setAudioOn(false);
    } else {
      setAudioOn(true);
      speak(lang === 'te' ? activeReel.narrationTe : activeReel.narrationEn, lang);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917]">
            {lang === 'te' ? 'పొలం వీడియోలు & ఫోటో గ్యాలరీ' : 'Field Videos & Photo Stories'}
          </h2>
          <p className="text-xs sm:text-sm text-[#57534E]">
            {lang === 'te'
              ? 'సహజ వ్యవసాయం, డ్రోన్ పిచికారీ & QR ట్రేసబిలిటీ దృశ్య కథనాలు'
              : 'Interactive narrated guides & real organic farm photography across India'}
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-2xl bg-[#F3F1E8]">
          <button
            onClick={() => setMode('videos')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-4 text-xs sm:text-sm font-bold transition cursor-pointer ${
              mode === 'videos' ? 'bg-[#0F3D2E] text-[#FAF9F5]' : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            {lang === 'te' ? 'వీడియోలు' : 'Videos'}
          </button>
          <button
            onClick={() => setMode('photos')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-4 text-xs sm:text-sm font-bold transition cursor-pointer ${
              mode === 'photos' ? 'bg-[#0F3D2E] text-[#FAF9F5]' : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            {lang === 'te' ? 'ఫోటోలు' : 'Photos'}
          </button>
        </div>
      </div>

      {mode === 'videos' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FIELD_REELS.map((reel) => (
            <button
              key={reel.id}
              onClick={() => openReel(reel)}
              className="group relative overflow-hidden rounded-3xl bg-[#0F3D2E] aspect-[4/3] sm:aspect-[4/5] text-left cursor-pointer"
            >
              <img
                src={reel.image}
                alt={lang === 'te' ? reel.titleTe : reel.titleEn}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F3D2E]/92 via-[#0F3D2E]/25 to-transparent" />
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="h-12 w-12 rounded-full bg-[#84CC16] text-[#0F3D2E] flex items-center justify-center shadow-lg transition-transform group-hover:scale-110">
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                </span>
              </div>
              <div className="absolute bottom-0 left-0 right-0 p-4 text-[#FAF9F5] space-y-1">
                <p className="text-[11px] font-semibold text-[#84CC16]">
                  {reel.category} · 0:{reel.durationSec}
                </p>
                <p className="font-display text-sm sm:text-base font-bold leading-snug">
                  {lang === 'te' ? reel.titleTe : reel.titleEn}
                </p>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {FIELD_PHOTOS.map((photo, idx) => (
            <button
              key={photo.id}
              onClick={() => setLightboxIndex(idx)}
              className="group relative overflow-hidden rounded-3xl bg-[#F3F1E8] aspect-[4/3] text-left cursor-pointer"
            >
              <img
                src={photo.src}
                alt={lang === 'te' ? photo.titleTe : photo.titleEn}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-3.5 text-white">
                <p className="font-display text-xs sm:text-sm font-bold truncate">
                  {lang === 'te' ? photo.titleTe : photo.titleEn}
                </p>
                <p className="text-[11px] text-white/80">{photo.location}</p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Narrated Video Reel Modal Player */}
      {activeReel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-[#0F3D2E] text-[#FAF9F5] shadow-2xl">
            {/* Progress bar */}
            <div className="absolute top-0 left-0 right-0 z-20 h-1 bg-white/20">
              <div
                className="h-full bg-[#84CC16] transition-all duration-100"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="relative aspect-[16/10] overflow-hidden bg-black">
              <img
                src={activeReel.image}
                alt={activeReel.titleEn}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-1000 ease-out"
                style={{ transform: `scale(${1 + (progress / 100) * 0.1})` }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F3D2E] via-transparent to-black/35" />

              <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
                <button
                  onClick={toggleAudio}
                  aria-label="Toggle narration"
                  className="h-10 w-10 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 cursor-pointer"
                >
                  {audioOn ? <Volume2 className="w-4 h-4 text-[#84CC16]" /> : <VolumeX className="w-4 h-4" />}
                </button>
                <button
                  onClick={closeReel}
                  aria-label="Close video"
                  className="h-10 w-10 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <button
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="absolute inset-0 flex items-center justify-center cursor-pointer"
              >
                {!isPlaying && (
                  <span className="h-16 w-16 rounded-full bg-[#84CC16] text-[#0F3D2E] flex items-center justify-center shadow-xl">
                    <Play className="w-7 h-7 fill-current ml-1" />
                  </span>
                )}
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#84CC16]">{activeReel.category}</p>
                  <h3 className="font-display text-xl font-bold mt-0.5">
                    {lang === 'te' ? activeReel.titleTe : activeReel.titleEn}
                  </h3>
                  <p className="text-sm text-[#FAF9F5]/85 mt-1">
                    {lang === 'te' ? activeReel.subtitleTe : activeReel.subtitleEn}
                  </p>
                </div>
                <button
                  onClick={() => setIsPlaying((p) => !p)}
                  className="shrink-0 h-11 w-11 rounded-xl bg-[#84CC16] text-[#0F3D2E] flex items-center justify-center cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
                </button>
              </div>
              <p className="text-xs text-[#FAF9F5]/75 leading-relaxed border-t border-white/15 pt-3">
                {lang === 'te' ? activeReel.narrationTe : activeReel.narrationEn}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Photo Lightbox */}
      {lightboxIndex !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4">
          <button
            onClick={() => setLightboxIndex(null)}
            aria-label="Close photo"
            className="absolute top-4 right-4 h-11 w-11 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <button
            onClick={() =>
              setLightboxIndex((lightboxIndex - 1 + FIELD_PHOTOS.length) % FIELD_PHOTOS.length)
            }
            aria-label="Previous photo"
            className="absolute left-3 sm:left-6 h-11 w-11 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div className="max-w-4xl w-full text-center space-y-3">
            <img
              src={FIELD_PHOTOS[lightboxIndex].src}
              alt={FIELD_PHOTOS[lightboxIndex].titleEn}
              referrerPolicy="no-referrer"
              className="max-h-[75vh] w-auto mx-auto rounded-2xl object-contain"
            />
            <div className="text-white">
              <p className="font-display text-lg font-bold">
                {lang === 'te'
                  ? FIELD_PHOTOS[lightboxIndex].titleTe
                  : FIELD_PHOTOS[lightboxIndex].titleEn}
              </p>
              <p className="text-xs text-white/75">{FIELD_PHOTOS[lightboxIndex].location}</p>
            </div>
          </div>
          <button
            onClick={() => setLightboxIndex((lightboxIndex + 1) % FIELD_PHOTOS.length)}
            aria-label="Next photo"
            className="absolute right-3 sm:right-6 h-11 w-11 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 cursor-pointer"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </div>
      )}
    </section>
  );
}
