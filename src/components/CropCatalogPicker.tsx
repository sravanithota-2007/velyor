import { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  MapPin,
  Plus,
  Search,
  Sprout,
  Trash2,
  X,
} from 'lucide-react';
import {
  CROP_CATEGORIES,
  createCustomCrop,
  filterCropsCatalog,
  getCategoryLabel,
  getCropDisplayName,
  toSelectedCrop,
} from '../data/cropsCatalog';
import {
  getCropLocationProfiles,
  removeCropLocationProfile,
  saveCropLocationProfile,
} from '../services/api';
import type {
  CropCategory,
  CropLocationProfile,
  IndiaLocation,
  Language,
  SelectedCrop,
} from '../types';

interface CropCatalogPickerProps {
  lang: Language;
  selectedCrop: SelectedCrop;
  location: IndiaLocation;
  onSelectCrop: (crop: SelectedCrop) => void;
  onSelectLocation?: (location: IndiaLocation) => void;
  variant?: 'inline' | 'modal-trigger';
  showSavePreference?: boolean;
  label?: string;
}

const UI_TEXT: Partial<
  Record<
    Language,
    {
      allCrops: string;
      all: string;
      searchPlaceholder: string;
      customTitle: string;
      customPlaceholder: string;
      customAdd: string;
      saveCombo: string;
      savedToast: string;
      savedList: string;
      noMatches: string;
      changeCrop: string;
    }
  >
> = {
  en: {
    allCrops: 'All Crops Catalog',
    all: 'All',
    searchPlaceholder: 'Search any Indian crop (rice, mirchi, ragi, tur, mango…)',
    customTitle: 'Other / Custom Crop',
    customPlaceholder: 'Enter crop name (e.g., Dragon Fruit, Makhana, Saffron)',
    customAdd: 'Use Crop',
    saveCombo: 'Save Crop + Location',
    savedToast: 'Saved crop & location preference',
    savedList: 'Saved Crop + Location Preferences',
    noMatches: 'No listed crop matched. Add it below as a Custom Crop.',
    changeCrop: 'All Crops',
  },
  te: {
    allCrops: 'అన్ని పంటల జాబితా',
    all: 'అన్నీ',
    searchPlaceholder: 'ఏ పంటనైనా వెతకండి (వరి, మిరప, రాగులు, కందులు…)',
    customTitle: 'ఇతర / మీ పంట',
    customPlaceholder: 'పంట పేరు నమోదు చేయండి (ఉదా: డ్రాగన్ ఫ్రూట్, మఖానా)',
    customAdd: 'జోడించు',
    saveCombo: 'పంట + ప్రాంతాన్ని సేవ్ చేయండి',
    savedToast: 'పంట మరియు ప్రాంతం సేవ్ అయింది',
    savedList: 'సేవ్ చేసిన పంట + ప్రాంతాలు',
    noMatches: 'పంట కనిపించలేదు. క్రింద కస్టమ్ పంటగా జోడించండి.',
    changeCrop: 'అన్ని పంటలు',
  },
  hi: {
    allCrops: 'सभी फसलों की सूची',
    all: 'सभी',
    searchPlaceholder: 'कोई भी फसल खोजें (धान, गेहूं, मिर्च, रागी, अरहर…)',
    customTitle: 'अन्य / कस्टम फसल',
    customPlaceholder: 'फसल का नाम लिखें (जैसे: ड्रैगन फ्रूट, मखाना)',
    customAdd: 'चुनें',
    saveCombo: 'फसल + स्थान सहेजें',
    savedToast: 'फसल और स्थान सहेजा गया',
    savedList: 'सहेजी गई फसल + स्थान प्राथमिकताएं',
    noMatches: 'कोई फसल नहीं मिली। नीचे कस्टम फसल के रूप में जोड़ें।',
    changeCrop: 'सभी फसलें',
  },
  ta: {
    allCrops: 'அனைத்துப் பயிர்கள்',
    all: 'அனைத்தும்',
    searchPlaceholder: 'பயிரைத் தேடுங்கள் (நெல், மிளகாய், ராகி, மாம்பழம்…)',
    customTitle: 'மற்றவை / தனிப்பயன் பயிர்',
    customPlaceholder: 'பயிர் பெயரை உள்ளிடவும்',
    customAdd: 'பயன்படுத்து',
    saveCombo: 'பயிர் + இடத்தை சேமி',
    savedToast: 'பயிர் மற்றும் இடம் சேமிக்கப்பட்டது',
    savedList: 'சேமிக்கப்பட்ட பயிர் + இடங்கள்',
    noMatches: 'பயிர் கிடைக்கவில்லை. கீழே தனிப்பயன் பயிராக சேர்க்கவும்.',
    changeCrop: 'அனைத்துப் பயிர்கள்',
  },
  kn: {
    allCrops: 'ಎಲ್ಲಾ ಬೆಳೆಗಳ ಪಟ್ಟಿ',
    all: 'ಎಲ್ಲಾ',
    searchPlaceholder: 'ಯಾವುದೇ ಬೆಳೆ ಹುಡುಕಿ (ಭತ್ತ, ರಾಗಿ, ಮೆಣಸಿನಕಾಯಿ…)',
    customTitle: 'ಇತರೆ / ನಿಮ್ಮ ಬೆಳೆ',
    customPlaceholder: 'ಬೆಳೆಯ ಹೆಸರನ್ನು ನಮೂದಿಸಿ',
    customAdd: 'ಸೇರಿಸಿ',
    saveCombo: 'ಬೆಳೆ + ಸ್ಥಳ ಉಳಿಸಿ',
    savedToast: 'ಬೆಳೆ ಮತ್ತು ಸ್ಥಳ ಉಳಿಸಲಾಗಿದೆ',
    savedList: 'ಉಳಿಸಿದ ಬೆಳೆ + ಸ್ಥಳಗಳು',
    noMatches: 'ಬೆಳೆ ಸಿಗಲಿಲ್ಲ. ಕೆಳಗೆ ಕಸ್ಟಮ್ ಬೆಳೆಯಾಗಿ ಸೇರಿಸಿ.',
    changeCrop: 'ಎಲ್ಲಾ ಬೆಳೆಗಳು',
  },
  ml: {
    allCrops: 'എല്ലാ വിളകളും',
    all: 'എല്ലാം',
    searchPlaceholder: 'വിള തിരയുക (നെല്ല്, കുരുമുളക്, റാഗി, മാങ്ങ…)',
    customTitle: 'മറ്റുള്ളവ / കസ്റ്റം വിള',
    customPlaceholder: 'വിളയുടെ പേര് നൽകുക',
    customAdd: 'ചേർക്കുക',
    saveCombo: 'വിള + സ്ഥലം സേവ് ചെയ്യുക',
    savedToast: 'വിളയും സ്ഥലവും സേവ് ചെയ്തു',
    savedList: 'സേവ് ചെയ്ത വിള + സ്ഥലങ്ങൾ',
    noMatches: 'വിള കണ്ടെത്തിയില്ല. താഴെ കസ്റ്റം വിളയായി ചേർക്കുക.',
    changeCrop: 'എല്ലാ വിളകളും',
  },
  mr: {
    allCrops: 'सर्व पिकांची यादी',
    all: 'सर्व',
    searchPlaceholder: 'पीक शोधा (भात, कापूस, सोयाबीन, ऊस, कांदा…)',
    customTitle: 'इतर / स्वतःचे पीक',
    customPlaceholder: 'पिकाचे नाव लिहा',
    customAdd: 'वापरा',
    saveCombo: 'पीक + ठिकाण जतन करा',
    savedToast: 'पीक आणि ठिकाण जतन केले',
    savedList: 'जतन केलेली पिके व ठिकाणे',
    noMatches: 'पीक सापडले नाही. खाली कस्टम पीक जोडा.',
    changeCrop: 'सर्व पिके',
  },
  bn: {
    allCrops: 'সব ফসলের তালিকা',
    all: 'সব',
    searchPlaceholder: 'যেকোনো ফসল খুঁজুন (ধান, আলু, পাট, আম, মরিচ…)',
    customTitle: 'অন্যান্য / কাস্টম ফসল',
    customPlaceholder: 'ফসলের নাম লিখুন',
    customAdd: 'ব্যবহার করুন',
    saveCombo: 'ফসল + এলাকা সেভ করুন',
    savedToast: 'ফসল ও এলাকা সেভ হয়েছে',
    savedList: 'সেভ করা ফসল ও এলাকা',
    noMatches: 'কোনো ফসল মেলেনি। নিচে কাস্টম ফসল হিসেবে যোগ করুন।',
    changeCrop: 'সব ফসল',
  },
  gu: {
    allCrops: 'બધા પાકોની યાદી',
    all: 'બધા',
    searchPlaceholder: 'કોઈપણ પાક શોધો (કપાસ, મગફળી, ઘઉં, જીરું…)',
    customTitle: 'અન્ય / કસ્ટમ પાક',
    customPlaceholder: 'પાકનું નામ લખો',
    customAdd: 'ઉમેરો',
    saveCombo: 'પાક + સ્થળ સાચવો',
    savedToast: 'પાક અને સ્થળ સાચવવામાં આવ્યું',
    savedList: 'સાચવેલા પાક + સ્થળો',
    noMatches: 'કોઈ પાક મળ્યો નથી. નીચે કસ્ટમ પાક ઉમેરો.',
    changeCrop: 'બધા પાકો',
  },
};

export function CropCatalogPicker({
  lang,
  selectedCrop,
  location,
  onSelectCrop,
  onSelectLocation,
  variant = 'modal-trigger',
  showSavePreference = true,
  label,
}: CropCatalogPickerProps) {
  const txt = UI_TEXT[lang] || UI_TEXT.en!;
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<CropCategory | 'all'>('all');
  const [customName, setCustomName] = useState('');
  const [profiles, setProfiles] = useState<CropLocationProfile[]>(() => getCropLocationProfiles());
  const [saveFeedback, setSaveFeedback] = useState('');

  const filtered = useMemo(
    () => filterCropsCatalog(search, category === 'other' ? 'other' : category, lang),
    [search, category, lang]
  );

  const handleChooseCrop = (crop: SelectedCrop) => {
    onSelectCrop(crop);
    setSaveFeedback('');
    if (variant === 'modal-trigger') {
      setOpen(false);
    }
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customName.trim();
    if (!cleaned) return;
    const custom = createCustomCrop(cleaned);
    setCustomName('');
    handleChooseCrop(custom);
  };

  const handleSaveProfile = () => {
    const updated = saveCropLocationProfile(selectedCrop, location, lang);
    setProfiles(updated);
    setSaveFeedback(txt.savedToast);
    window.setTimeout(() => setSaveFeedback(''), 2600);
  };

  const handleRemoveProfile = (id: string) => {
    setProfiles(removeCropLocationProfile(id));
  };

  const handleApplyProfile = (profile: CropLocationProfile) => {
    onSelectCrop(profile.crop);
    if (onSelectLocation) onSelectLocation(profile.location);
    if (variant === 'modal-trigger') setOpen(false);
  };

  const activeName = getCropDisplayName(selectedCrop, lang);

  const renderBrowserBody = () => (
    <div className="space-y-4">
      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#57534E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={txt.searchPlaceholder}
          aria-label="Search crops"
          className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] pl-10 pr-10 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-lg flex items-center justify-center text-[#57534E] hover:bg-[#E4DFD3] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={`min-h-[36px] shrink-0 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap cursor-pointer transition ${
            category === 'all'
              ? 'bg-[#0F3D2E] text-[#84CC16]'
              : 'bg-[#F3F1E8] text-[#1C1917] hover:bg-[#E4DFD3]'
          }`}
        >
          {txt.all}
        </button>
        {CROP_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`min-h-[36px] shrink-0 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap cursor-pointer transition ${
              category === cat.id
                ? 'bg-[#0F3D2E] text-[#84CC16]'
                : 'bg-[#F3F1E8] text-[#1C1917] hover:bg-[#E4DFD3]'
            }`}
          >
            {cat.names[lang] || cat.names.en}
          </button>
        ))}
      </div>

      {/* Saved Crop + Location Profiles */}
      {showSavePreference && (
        <div className="rounded-2xl bg-[#FAF9F5] border border-[#E4DFD3] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 text-xs text-[#57534E]">
              <span className="font-bold text-[#0F3D2E]">{activeName}</span>
              <span className="mx-1.5">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3 h-3 text-[#115E59]" />
                {location.area || location.district}
                {location.pincode ? ` (${location.pincode})` : `, ${location.state}`}
              </span>
            </div>
            <button
              type="button"
              onClick={handleSaveProfile}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#115E59] px-3 text-xs font-bold text-white cursor-pointer hover:bg-[#0F3D2E] transition"
            >
              <Bookmark className="w-3.5 h-3.5" />
              {txt.saveCombo}
            </button>
          </div>
          {saveFeedback && (
            <p className="text-xs font-semibold text-[#0F3D2E] flex items-center gap-1">
              <Check className="w-3.5 h-3.5 text-[#84CC16]" />
              {saveFeedback}
            </p>
          )}
          {profiles.length > 0 && (
            <div className="space-y-1.5 pt-1 border-t border-[#E4DFD3]">
              <p className="text-[11px] font-bold text-[#57534E]">{txt.savedList}</p>
              <div className="flex flex-wrap gap-1.5">
                {profiles.map((p) => (
                  <div
                    key={p.id}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#E4DFD3] pl-2.5 pr-1 py-1 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => handleApplyProfile(p)}
                      className="font-semibold text-[#1C1917] hover:text-[#0F3D2E] cursor-pointer text-left"
                    >
                      {getCropDisplayName(p.crop, lang)} · {p.location.area || p.location.district}
                      {p.location.pincode ? ` (${p.location.pincode})` : ''}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveProfile(p.id)}
                      aria-label="Remove saved crop preference"
                      className="h-5 w-5 rounded flex items-center justify-center text-[#78716C] hover:text-[#EA580C] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Crops Grid */}
      {category !== 'other' && filtered.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
          {filtered.map((crop) => {
            const localizedName = crop.names[lang] || crop.names.en;
            const isSelected = !selectedCrop.isCustom && selectedCrop.id === crop.id;
            return (
              <button
                key={crop.id}
                type="button"
                onClick={() => handleChooseCrop(toSelectedCrop(crop, lang))}
                className={`rounded-2xl border p-3 text-left transition cursor-pointer ${
                  isSelected
                    ? 'border-[#0F3D2E] bg-[#0F3D2E] text-white'
                    : 'border-[#E4DFD3] bg-white hover:border-[#115E59] hover:bg-[#FAF9F5]'
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <p className="text-sm font-bold leading-snug line-clamp-2">{localizedName}</p>
                  {isSelected && <Check className="w-4 h-4 text-[#84CC16] shrink-0" />}
                </div>
                {lang !== 'en' && (
                  <p
                    className={`text-[11px] truncate mt-0.5 ${
                      isSelected ? 'text-white/75' : 'text-[#57534E]'
                    }`}
                  >
                    {crop.names.en}
                  </p>
                )}
                <p
                  className={`text-[10px] font-semibold mt-1.5 ${
                    isSelected ? 'text-[#84CC16]' : 'text-[#115E59]'
                  }`}
                >
                  {getCategoryLabel(crop.category, lang)} · {crop.season}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {category !== 'other' && filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#E4DFD3] p-5 text-center space-y-3 text-xs sm:text-sm text-[#57534E]">
          <p>{txt.noMatches}</p>
          {search.trim() && (
            <button
              type="button"
              onClick={() => handleChooseCrop(createCustomCrop(search.trim()))}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#84CC16] px-4 text-xs font-bold text-[#0F3D2E] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {txt.customAdd}: {search.trim().slice(0, 40)}
            </button>
          )}
        </div>
      )}

      {/* Other / Custom Crop Entry */}
      <form
        onSubmit={handleAddCustom}
        className="rounded-2xl border border-[#E4DFD3] bg-[#FAF9F5] p-3.5 space-y-2"
      >
        <p className="text-xs font-bold text-[#0F3D2E] flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5 text-[#84CC16]" />
          {txt.customTitle}
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder={txt.customPlaceholder}
            maxLength={60}
            className="flex-1 min-h-[42px] rounded-xl border border-[#E4DFD3] bg-white px-3.5 text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]"
          />
          <button
            type="submit"
            disabled={!customName.trim()}
            className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#84CC16] px-4 text-xs font-bold text-[#0F3D2E] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Sprout className="w-4 h-4" />
            {txt.customAdd}
          </button>
        </div>
      </form>
    </div>
  );

  if (variant === 'inline') {
    return (
      <section className="rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#1C1917] flex items-center gap-2">
            <Sprout className="w-5 h-5 text-[#0F3D2E]" />
            <span>{label || txt.allCrops}</span>
          </h2>
          <span className="text-xs font-semibold text-[#115E59]">
            {getCategoryLabel(selectedCrop.category, lang)} · {activeName}
          </span>
        </div>
        {renderBrowserBody()}
      </section>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setProfiles(getCropLocationProfiles());
          setOpen(true);
        }}
        className="inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#1C1917] hover:border-[#0F3D2E] transition cursor-pointer"
      >
        <Sprout className="w-4 h-4 text-[#0F3D2E] shrink-0" />
        <span className="truncate max-w-[160px] sm:max-w-[210px]">{activeName}</span>
        <span className="text-[10px] font-bold text-[#115E59] shrink-0">{txt.changeCrop}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={txt.allCrops}
        >
          <div className="w-full sm:max-w-3xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-[#E4DFD3] pb-3">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#1C1917]">
                  {txt.allCrops}
                </h2>
                <p className="text-xs text-[#57534E]">
                  {location.area || location.district}
                  {location.state ? `, ${location.state}` : ''}
                  {location.pincode ? ` · ${location.pincode}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close crops catalog"
                className="h-10 w-10 rounded-xl bg-[#F3F1E8] text-[#1C1917] flex items-center justify-center hover:bg-[#E4DFD3] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderBrowserBody()}
          </div>
        </div>
      )}
    </>
  );
}
