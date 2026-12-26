import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  FlaskConical,
  Leaf,
  Loader2,
  Radio,
  Share2,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { getCropDisplayName } from '../data/cropsCatalog';
import { SAMPLE_DIAGNOSIS_PRESETS } from '../data/farmData';
import { useSpeechSynthesis } from '../hooks/useVoice';
import {
  addAnonymousPestAlert,
  clearCropScanHistory,
  deleteCropScanFromHistory,
  getCropScanHistory,
  openWhatsAppShare,
  saveCropScanToHistory,
  scanCropLeaf,
} from '../services/api';
import { INDIA_LANGUAGES, getCopy, getPestRadarLabels, getPolishLabels } from '../services/i18n';
import type { CropDiagnosis, IndiaLocation, Language, SelectedCrop } from '../types';
import { CropCatalogPicker } from './CropCatalogPicker';

const SAMPLE_LEAF_URL = '/src/assets/images/crop_chilli_leaf_1798201504355.jpg';

const MAX_FILE_BYTES = 7 * 1024 * 1024;

const SAMPLE_CHEMICAL_FALLBACK: Record<string, { product: string; dosage: string; instruction: string; safetyNote: string }[]> = {
  Chilli: [
    {
      product: 'Imidacloprid 17.8% SL or Fipronil 5% SC',
      dosage: '0.5 ml/L (Imidacloprid) or 2 ml/L (Fipronil)',
      instruction: 'Spray evenly on both upper and lower leaf surfaces during calm evening hours.',
      safetyNote: 'Wear gloves and mask. Do not spray against wind. Observe 10–14 day pre-harvest interval.',
    },
  ],
  Paddy: [
    {
      product: 'Tricyclazole 75% WP',
      dosage: '0.6 g/L water (120 g/acre)',
      instruction: 'Apply as fine foliar spray at early symptom spotting. Avoid mixing with alkaline products.',
      safetyNote: 'Wear protective mask and wash hands thoroughly. Follow 14-day pre-harvest waiting period.',
    },
  ],
};

interface DoctorLabels {
  uploadPhoto: string;
  organicTitle: string;
  chemicalTitle: string;
  safetyNoteLabel: string;
  saveHistory: string;
  savedToHistory: string;
  historyTitle: string;
  clearHistory: string;
  noHistory: string;
  severityLow: string;
  severityModerate: string;
  severityHigh: string;
  cropLabel: string;
  issueLabel: string;
  severityLabel: string;
  readyTitle: string;
  readyDesc: string;
  analyzingLangHint: string;
  tooLargeError: string;
}

const DOCTOR_LABELS: Record<Language, DoctorLabels> = {
  en: {
    uploadPhoto: 'Upload Photo',
    organicTitle: 'Organic / Natural Treatment Steps',
    chemicalTitle: 'Chemical Treatment Options (With Safety)',
    safetyNoteLabel: 'Safety note',
    saveHistory: 'Save to History',
    savedToHistory: 'Saved',
    historyTitle: 'Saved Scan History',
    clearHistory: 'Clear All',
    noHistory: 'No saved scans yet. Analyze a leaf photo and tap Save to History.',
    severityLow: 'Low',
    severityModerate: 'Moderate',
    severityHigh: 'High',
    cropLabel: 'Crop',
    issueLabel: 'Detected Issue',
    severityLabel: 'Severity',
    readyTitle: 'Take or upload a plant/leaf photo',
    readyDesc: 'Receive crop name, disease/pest, severity, and both organic & chemical treatment steps in your selected language.',
    analyzingLangHint: 'Preparing diagnosis strictly in',
    tooLargeError: 'Photo is larger than 7 MB. Please choose a smaller image.',
  },
  te: {
    uploadPhoto: 'ఫోటో అప్‌లోడ్',
    organicTitle: 'సహజ / సేంద్రీయ నివారణ చర్యలు',
    chemicalTitle: 'రసాయన నివారణ ఎంపికలు (భద్రతతో)',
    safetyNoteLabel: 'భద్రత సూచన',
    saveHistory: 'చరిత్రలో సేవ్ చేయండి',
    savedToHistory: 'సేవ్ అయింది',
    historyTitle: 'సేవ్ చేసిన స్కాన్ చరిత్ర',
    clearHistory: 'అన్నీ తొలగించు',
    noHistory: 'ఇంకా స్కాన్లు సేవ్ చేయలేదు. ఆకు ఫోటో స్కాన్ చేసి సేవ్ చేయండి.',
    severityLow: 'తక్కువ',
    severityModerate: 'మధ్యస్థం',
    severityHigh: 'ఎక్కువ',
    cropLabel: 'పంట',
    issueLabel: 'గుర్తించిన తెగులు / పురుగు',
    severityLabel: 'తీవ్రత',
    readyTitle: 'ఆకు లేదా మొక్క ఫోటో తీయండి / అప్‌లోడ్ చేయండి',
    readyDesc: 'మీరు ఎంచుకున్న భాషలో పంట పేరు, తెగులు, తీవ్రత, సహజ & రసాయన నివారణ చర్యలను పొందండి.',
    analyzingLangHint: 'ఫలితం సిద్ధం చేస్తున్న భాష:',
    tooLargeError: 'ఫోటో 7 MB కంటే పెద్దదిగా ఉంది. చిన్న ఫోటోను ఎంచుకోండి.',
  },
  hi: {
    uploadPhoto: 'फोटो अपलोड करें',
    organicTitle: 'जैविक / प्राकृतिक उपचार चरण',
    chemicalTitle: 'रासायनिक उपचार विकल्प (सुरक्षा सहित)',
    safetyNoteLabel: 'सुरक्षा सावधानी',
    saveHistory: 'हिस्ट्री में सहेजें',
    savedToHistory: 'सहेजा गया',
    historyTitle: 'सहेजे गए स्कैन इतिहास',
    clearHistory: 'सब हटाएं',
    noHistory: 'अभी कोई सहेजा गया स्कैन नहीं है। पत्ती की फोटो स्कैन करके सहेजें।',
    severityLow: 'कम',
    severityModerate: 'मध्यम',
    severityHigh: 'अधिक',
    cropLabel: 'फसल',
    issueLabel: 'पहचाना गया रोग / कीट',
    severityLabel: 'गंभीरता',
    readyTitle: 'पौधे या पत्ती की फोटो लें या अपलोड करें',
    readyDesc: 'अपनी चुनी हुई भाषा में फसल का नाम, रोग/कीट, गंभीरता और जैविक + रासायनिक उपचार पाएं।',
    analyzingLangHint: 'परिणाम तैयार हो रहा है:',
    tooLargeError: 'फोटो 7 MB से बड़ी है। कृपया छोटी छवि चुनें।',
  },
  ta: {
    uploadPhoto: 'புகைப்படம் பதிவேற்று',
    organicTitle: 'இயற்கை / அங்கக சிகிச்சை படிகள்',
    chemicalTitle: 'வேதியியல் சிகிச்சை விருப்பங்கள் (பாதுகாப்புடன்)',
    safetyNoteLabel: 'பாதுகாப்பு குறிப்பு',
    saveHistory: 'வரலாற்றில் சேமி',
    savedToHistory: 'சேமிக்கப்பட்டது',
    historyTitle: 'சேமிக்கப்பட்ட ஸ்கேன் வரலாறு',
    clearHistory: 'அனைத்தும் நீக்கு',
    noHistory: 'இன்னும் ஸ்கேன்கள் சேமிக்கப்படவில்லை.',
    severityLow: 'குறைவு',
    severityModerate: 'மிதமானது',
    severityHigh: 'அதிகம்',
    cropLabel: 'பயிர்',
    issueLabel: 'கண்டறியப்பட்ட நோய் / பூச்சி',
    severityLabel: 'தீவிரம்',
    readyTitle: 'செடி / இலை புகைப்படம் எடுக்கவும் அல்லது பதிவேற்றவும்',
    readyDesc: 'நீங்கள் தேர்ந்தெடுத்த மொழியில் இயற்கை மற்றும் வேதியியல் சிகிச்சை வழிமுறைகளைப் பெறுங்கள்.',
    analyzingLangHint: 'முடிவு தயாரிக்கப்படுகிறது:',
    tooLargeError: 'படம் 7 MB-ஐ விட பெரியது.',
  },
  kn: {
    uploadPhoto: 'ಫೋಟೋ ಅಪ್‌ಲೋಡ್',
    organicTitle: 'ಸಾವಯವ / ನೈಸರ್ಗಿಕ ಚಿಕಿತ್ಸಾ ಹಂತಗಳು',
    chemicalTitle: 'ರಾಸಾಯನಿಕ ಚಿಕಿತ್ಸಾ ಆಯ್ಕೆಗಳು (ಸುರಕ್ಷತೆಯೊಂದಿಗೆ)',
    safetyNoteLabel: 'ಸುರಕ್ಷತಾ ಸೂಚನೆ',
    saveHistory: 'ಇತಿಹಾಸದಲ್ಲಿ ಉಳಿಸಿ',
    savedToHistory: 'ಉಳಿಸಲಾಗಿದೆ',
    historyTitle: 'ಉಳಿಸಿದ ಸ್ಕ್ಯಾನ್ ಇತಿಹಾಸ',
    clearHistory: 'ಎಲ್ಲಾ ಅಳಿಸಿ',
    noHistory: 'ಇನ್ನೂ ಯಾವುದೇ ಸ್ಕ್ಯಾನ್ ಉಳಿಸಿಲ್ಲ.',
    severityLow: 'ಕಡಿಮೆ',
    severityModerate: 'ಮಧ್ಯಮ',
    severityHigh: 'ಹೆಚ್ಚು',
    cropLabel: 'ಬೆಳೆ',
    issueLabel: 'ಗುರುತಿಸಿದ ರೋಗ / ಕೀಟ',
    severityLabel: 'ತೀವ್ರತೆ',
    readyTitle: 'ಸಸ್ಯ / ಎಲೆ ಫೋಟೋ ತೆಗೆಯಿರಿ ಅಥವಾ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
    readyDesc: 'ನಿಮ್ಮ ಆಯ್ದ ಭಾಷೆಯಲ್ಲಿ ಬೆಳೆ ಹೆಸರು, ರೋಗ, ತೀವ್ರತೆ ಮತ್ತು ಸಾವಯವ + ರಾಸಾಯನಿಕ ಚಿಕಿತ್ಸೆ ಪಡೆಯಿರಿ.',
    analyzingLangHint: 'ಫಲಿತಾಂಶ ಸಿದ್ಧವಾಗುತ್ತಿದೆ:',
    tooLargeError: 'ಫೋಟೋ 7 MB ಗಿಂತ ದೊಡ್ಡದಾಗಿದೆ.',
  },
  ml: {
    uploadPhoto: 'ഫോട്ടോ അപ്‌ലോഡ്',
    organicTitle: 'ജൈവ / പ്രകൃതിദത്ത ചികിത്സാ ഘട്ടങ്ങൾ',
    chemicalTitle: 'രാസ ചികിത്സാ നിർദ്ദേശങ്ങൾ (സുരക്ഷയോടെ)',
    safetyNoteLabel: 'സുരക്ഷാ നിർദ്ദേശം',
    saveHistory: 'ചരിത്രത്തിൽ സേവ് ചെയ്യുക',
    savedToHistory: 'സേവ് ചെയ്തു',
    historyTitle: 'സേവ് ചെയ്ത സ്കാൻ ചരിത്രം',
    clearHistory: 'എല്ലാം മായ്ക്കുക',
    noHistory: 'സേവ് ചെയ്ത സ്കാനുകൾ ഇതുവരെയില്ല.',
    severityLow: 'കുറവ്',
    severityModerate: 'മിതമായത്',
    severityHigh: 'ഉയർന്നത്',
    cropLabel: 'വിള',
    issueLabel: 'കണ്ടെത്തിയ രോഗം / കീടം',
    severityLabel: 'തീവ്രത',
    readyTitle: 'ചെടി അല്ലെങ്കിൽ ഇല ഫോട്ടോ എടുക്കുക / അപ്‌ലോഡ് ചെയ്യുക',
    readyDesc: 'നിങ്ങൾ തിരഞ്ഞെടുത്ത ഭാഷയിൽ ജൈവ, രാസ ചികിത്സാ നിർദ്ദേശങ്ങൾ ലഭിക്കും.',
    analyzingLangHint: 'ഫലം തയ്യാറാക്കുന്നു:',
    tooLargeError: 'ചിത്രം 7 MB-യിൽ കൂടുതലാണ്.',
  },
  mr: {
    uploadPhoto: 'फोटो अपलोड करा',
    organicTitle: 'सेंद्रिय / नैसर्गिक उपचार टप्पे',
    chemicalTitle: 'रासायनिक उपचार पर्याय (सुरक्षेसह)',
    safetyNoteLabel: 'सुरक्षा सूचना',
    saveHistory: 'इतिहासात जतन करा',
    savedToHistory: 'जतन केले',
    historyTitle: 'जतन केलेला स्कॅन इतिहास',
    clearHistory: 'सर्व हटवा',
    noHistory: 'अजून कोणतेही स्कॅन जतन केलेले नाहीत.',
    severityLow: 'कमी',
    severityModerate: 'मध्यम',
    severityHigh: 'जास्त',
    cropLabel: 'पीक',
    issueLabel: 'आढळलेला रोग / कीड',
    severityLabel: 'तीव्रता',
    readyTitle: 'झाड किंवा पानाचा फोटो घ्या / अपलोड करा',
    readyDesc: 'तुमच्या निवडलेल्या भाषेत पिकाचे नाव, रोग, तीव्रता आणि सेंद्रिय + रासायनिक उपचार मिळवा.',
    analyzingLangHint: 'निदान तयार होत आहे:',
    tooLargeError: 'फोटो 7 MB पेक्षा मोठा आहे.',
  },
  bn: {
    uploadPhoto: 'ছবি আপলোড করুন',
    organicTitle: 'জৈব / প্রাকৃতিক চিকিৎসা ধাপ',
    chemicalTitle: 'রাসায়নিক চিকিৎসা বিকল্প (সুরক্ষাসহ)',
    safetyNoteLabel: 'সুরক্ষা নির্দেশনা',
    saveHistory: 'হিস্ট্রিতে সেভ করুন',
    savedToHistory: 'সেভ হয়েছে',
    historyTitle: 'সেভ করা স্ক্যান হিস্ট্রি',
    clearHistory: 'সব মুছুন',
    noHistory: 'এখনো কোনো স্ক্যান সেভ করা হয়নি।',
    severityLow: 'কম',
    severityModerate: 'মাঝারি',
    severityHigh: 'বেশি',
    cropLabel: 'ফসল',
    issueLabel: 'শনাক্ত রোগ / পোকা',
    severityLabel: 'তীব্রতা',
    readyTitle: 'গাছ বা পাতার ছবি তুলুন বা আপলোড করুন',
    readyDesc: 'আপনার নির্বাচিত ভাষায় ফসলের নাম, রোগ, তীব্রতা এবং জৈব + রাসায়নিক চিকিৎসা পান।',
    analyzingLangHint: 'ফলাফল তৈরি হচ্ছে:',
    tooLargeError: 'ছবিটি 7 MB-এর চেয়ে বড়।',
  },
  gu: {
    uploadPhoto: 'ફોટો અપલોડ કરો',
    organicTitle: 'સજીવ / કુદરતી ઉપચાર પગલાં',
    chemicalTitle: 'રાસાયણિક ઉપચાર વિકલ્પો (સુરક્ષા સાથે)',
    safetyNoteLabel: 'સુરક્ષા સૂચના',
    saveHistory: 'હિસ્ટ્રીમાં સાચવો',
    savedToHistory: 'સાચવ્યું',
    historyTitle: 'સાચવેલ સ્કેન હિસ્ટ્રી',
    clearHistory: 'બધું કાઢો',
    noHistory: 'હજી સુધી કોઈ સ્કેન સાચવેલ નથી.',
    severityLow: 'ઓછી',
    severityModerate: 'મધ્યમ',
    severityHigh: 'વધુ',
    cropLabel: 'પાક',
    issueLabel: 'ઓળખાયેલ રોગ / જીવાત',
    severityLabel: 'તીવ્રતા',
    readyTitle: 'છોડ અથવા પાનનો ફોટો લો / અપલોડ કરો',
    readyDesc: 'તમારી પસંદ કરેલી ભાષામાં પાકનું નામ, રોગ, તીવ્રતા અને સજીવ + રાસાયણિક ઉપચાર મેળવો.',
    analyzingLangHint: 'પરિણામ તૈયાર થઈ રહ્યું છે:',
    tooLargeError: 'ફોટો 7 MB કરતાં મોટો છે.',
  },
};

export function DoctorView({
  lang,
  location,
  selectedCrop,
  onCropChange,
  onLocationChange,
}: {
  lang: Language;
  location: IndiaLocation;
  selectedCrop: SelectedCrop;
  onCropChange: (crop: SelectedCrop) => void;
  onLocationChange: (loc: IndiaLocation) => void;
}) {
  const copy = getCopy(lang);
  const dl = DOCTOR_LABELS[lang] || DOCTOR_LABELS.en;
  const polish = getPolishLabels(lang);
  const activeLangMeta = INDIA_LANGUAGES.find((l) => l.code === lang) || INDIA_LANGUAGES[0];

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string>(SAMPLE_LEAF_URL);
  const [cropHint, setCropHint] = useState(() => getCropDisplayName(selectedCrop, 'en'));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [diagnosis, setDiagnosis] = useState<CropDiagnosis | null>(null);
  const [history, setHistory] = useState<CropDiagnosis[]>(() => getCropScanHistory());
  const [alertedIds, setAlertedIds] = useState<string[]>([]);

  const { isSpeaking, speak, stop } = useSpeechSynthesis();
  const radarLabels = getPestRadarLabels(lang);

  const isSaved = diagnosis ? history.some((h) => h.id === diagnosis.id) : false;
  const isAlerted = diagnosis ? alertedIds.includes(diagnosis.id) : false;

  const getCropText = (d: CropDiagnosis) =>
    d.cropName || (d.language === 'te' || lang === 'te' ? d.cropTe : d.crop);

  const getIssueText = (d: CropDiagnosis) =>
    d.issueName || (d.language === 'te' || lang === 'te' ? d.diseaseTe : d.diseaseEn);

  const getSymptomsText = (d: CropDiagnosis) =>
    d.symptoms || (d.language === 'te' || lang === 'te' ? d.symptomsTe : d.symptomsEn);

  const getPreventionText = (d: CropDiagnosis) =>
    d.prevention || (d.language === 'te' || lang === 'te' ? d.preventionTe : d.preventionEn);

  const getOrganicList = (d: CropDiagnosis) => {
    if (d.organicSteps && d.organicSteps.length > 0) return d.organicSteps;
    return d.naturalSteps.map((s) => ({
      remedy: lang === 'te' ? s.remedyTe : s.remedy,
      dosage: lang === 'te' ? s.dosageTe : s.dosage,
      instruction: lang === 'te' ? s.instructionTe : s.instruction,
      timing: lang === 'te' ? s.timingTe : s.timing,
    }));
  };

  const getChemicalList = (d: CropDiagnosis) => {
    if (d.chemicalSteps && d.chemicalSteps.length > 0) return d.chemicalSteps;
    if (d.source === 'sample-reference') {
      return SAMPLE_CHEMICAL_FALLBACK[d.crop] || SAMPLE_CHEMICAL_FALLBACK.Chilli;
    }
    return [];
  };

  const severityLabel = (s: CropDiagnosis['severity']) =>
    s === 'High' ? dl.severityHigh : s === 'Moderate' ? dl.severityModerate : dl.severityLow;

  const processFile = (file: File) => {
    setError('');
    setDiagnosis(null);
    stop();

    if (file.size > MAX_FILE_BYTES) {
      setError(dl.tooLargeError);
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      setPreviewUrl(dataUrl);
      setLoading(true);
      const result = await scanCropLeaf({
        imageBase64: dataUrl,
        mimeType: file.type || 'image/jpeg',
        cropHint: cropHint.trim() || undefined,
        lang,
        locationLabel: location.displayLabel || location.label,
      });
      setLoading(false);
      if (result.diagnosis) {
        setDiagnosis(result.diagnosis);
      } else {
        setError(result.error || 'Could not analyze this photo right now.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = '';
  };

  const runPreset = (preset: CropDiagnosis, imgUrl: string) => {
    setError('');
    stop();
    setPreviewUrl(imgUrl);
    setLoading(true);
    window.setTimeout(() => {
      const chemicalSteps = SAMPLE_CHEMICAL_FALLBACK[preset.crop] || SAMPLE_CHEMICAL_FALLBACK.Chilli;
      setDiagnosis({
        ...preset,
        id: `sample-${preset.crop.toLowerCase()}-${Date.now()}`,
        language: lang,
        locationLabel: location.displayLabel || location.label,
        cropName: lang === 'te' ? preset.cropTe : preset.crop,
        issueName: lang === 'te' ? preset.diseaseTe : preset.diseaseEn,
        symptoms: lang === 'te' ? preset.symptomsTe : preset.symptomsEn,
        prevention: lang === 'te' ? preset.preventionTe : preset.preventionEn,
        organicSteps: preset.naturalSteps.map((s) => ({
          remedy: lang === 'te' ? s.remedyTe : s.remedy,
          dosage: lang === 'te' ? s.dosageTe : s.dosage,
          instruction: lang === 'te' ? s.instructionTe : s.instruction,
          timing: lang === 'te' ? s.timingTe : s.timing,
        })),
        chemicalSteps,
        analyzedAt: new Date().toISOString(),
      });
      setLoading(false);
    }, 550);
  };

  const handleSaveHistory = () => {
    if (!diagnosis) return;
    const updated = saveCropScanToHistory(diagnosis);
    setHistory(updated);
  };

  const handleAlertNeighbors = () => {
    if (!diagnosis || isAlerted) return;
    addAnonymousPestAlert({
      pincode: location.pincode,
      district: location.district || location.area || 'India',
      cropName: getCropText(diagnosis),
      pestName: getIssueText(diagnosis),
      severity: diagnosis.severity,
    });
    setAlertedIds((prev) => [...prev, diagnosis.id]);
  };

  const handleDeleteHistoryItem = (id: string) => {
    setHistory(deleteCropScanFromHistory(id));
  };

  const handleClearHistory = () => {
    setHistory(clearCropScanHistory());
  };

  const handleListen = () => {
    if (!diagnosis) return;
    if (isSpeaking) {
      stop();
      return;
    }
    const organic = getOrganicList(diagnosis);
    const chemical = getChemicalList(diagnosis);
    const text = [
      `${dl.cropLabel}: ${getCropText(diagnosis)}.`,
      `${dl.issueLabel}: ${getIssueText(diagnosis)}.`,
      `${dl.severityLabel}: ${severityLabel(diagnosis.severity)}.`,
      getSymptomsText(diagnosis),
      `${dl.organicTitle}: ${organic.map((s, i) => `${i + 1}. ${s.remedy}. ${s.dosage}. ${s.instruction}`).join('. ')}`,
      chemical.length > 0
        ? `${dl.chemicalTitle}: ${chemical.map((s, i) => `${i + 1}. ${s.product}. ${s.dosage}. ${s.safetyNote}`).join('. ')}`
        : '',
    ]
      .filter(Boolean)
      .join(' ');
    speak(text, diagnosis.language || lang);
  };

  const handleWhatsAppShare = () => {
    if (!diagnosis) return;
    const organic = getOrganicList(diagnosis)
      .map((s, i) => `${i + 1}. ${s.remedy} (${s.dosage})`)
      .join('\n');
    const chemical = getChemicalList(diagnosis)
      .map((s, i) => `${i + 1}. ${s.product} (${s.dosage}) - ${s.safetyNote}`)
      .join('\n');
    openWhatsAppShare(
      `Veylor AI Crop Doctor\n${dl.cropLabel}: ${getCropText(diagnosis)}\n${dl.issueLabel}: ${getIssueText(diagnosis)}\n${dl.severityLabel}: ${severityLabel(diagnosis.severity)}\n\n${dl.organicTitle}:\n${organic}${chemical ? `\n\n${dl.chemicalTitle}:\n${chemical}` : ''}\n\n${copy.prevention}: ${getPreventionText(diagnosis)}`
    );
  };

  const severityBadgeClass =
    diagnosis?.severity === 'High'
      ? 'bg-[#EA580C]/15 text-[#C2410C] border-[#EA580C]/35'
      : diagnosis?.severity === 'Moderate'
        ? 'bg-amber-100 text-amber-900 border-amber-300'
        : 'bg-[#0F3D2E] text-[#84CC16] border-[#0F3D2E]';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-[#1C1917]">{copy.doctorTitle}</h1>
          <p className="text-sm sm:text-base text-[#57534E] mt-1">{dl.readyDesc}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3F1E8] px-3 py-1.5 text-xs font-bold text-[#0F3D2E] whitespace-nowrap">
          <Leaf className="w-3.5 h-3.5 text-[#84CC16]" />
          {activeLangMeta.native} · {activeLangMeta.code.toUpperCase()}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Upload / Camera Panel */}
        <div className="lg:col-span-5 rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 space-y-4">
          <div className="relative overflow-hidden rounded-2xl bg-[#F3F1E8] aspect-[4/3]">
            <img
              src={previewUrl}
              alt="Crop leaf preview"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            {loading && (
              <div
                className="absolute inset-0 bg-[#0F3D2E]/82 backdrop-blur-xs flex flex-col items-center justify-center gap-3 text-white p-5 text-center"
                role="status"
                aria-live="polite"
              >
                <Loader2 className="w-10 h-10 animate-spin text-[#84CC16]" />
                <p className="text-sm font-bold">{copy.analyzing}</p>
                <p className="text-xs text-[#FAF9F5]/80">
                  {dl.analyzingLangHint} {activeLangMeta.native} ({activeLangMeta.label})
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CropCatalogPicker
              lang={lang}
              selectedCrop={selectedCrop}
              location={location}
              onSelectCrop={(crop) => {
                onCropChange(crop);
                setCropHint(getCropDisplayName(crop, 'en'));
              }}
              onSelectLocation={onLocationChange}
              variant="modal-trigger"
            />
            <input
              type="text"
              value={cropHint}
              onChange={(e) => setCropHint(e.target.value)}
              placeholder={copy.doctorSubtitle}
              className="flex-1 min-w-[160px] min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]"
            />
          </div>

          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
          <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={handleFileChange} className="hidden" />

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              disabled={loading}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0F3D2E] px-4 py-3 text-sm font-bold text-[#FAF9F5] cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Camera className="w-4 h-4 text-[#84CC16]" />
              {copy.takePhoto}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#F3F1E8] px-4 py-3 text-sm font-bold text-[#1C1917] cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Upload className="w-4 h-4" />
              {dl.uploadPhoto}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => runPreset(SAMPLE_DIAGNOSIS_PRESETS[0], SAMPLE_LEAF_URL)}
              disabled={loading}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0F3D2E]/25 bg-[#FAF9F5] px-3 text-xs font-semibold text-[#0F3D2E] cursor-pointer disabled:opacity-60"
            >
              <Leaf className="w-3.5 h-3.5" />
              {copy.trySample}
            </button>
            <button
              type="button"
              onClick={() =>
                runPreset(
                  SAMPLE_DIAGNOSIS_PRESETS[1],
                  '/src/assets/images/hero_paddy_fields_1798201505296.jpg'
                )
              }
              disabled={loading}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#115E59]/25 bg-[#FAF9F5] px-3 text-xs font-semibold text-[#115E59] cursor-pointer disabled:opacity-60"
            >
              <Leaf className="w-3.5 h-3.5" />
              Paddy Leaf
            </button>
          </div>

          {error && (
            <div className="rounded-2xl bg-[#EA580C]/10 border border-[#EA580C]/25 p-3.5 text-xs sm:text-sm text-[#1C1917] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p>{error}</p>
                <p className="text-[11px] text-[#57534E]">{polish.permCameraSteps}</p>
              </div>
            </div>
          )}
        </div>

        {/* Diagnosis Result Panel */}
        <div className="lg:col-span-7 space-y-5">
          {!diagnosis ? (
            <div className="rounded-3xl bg-white border border-[#E4DFD3] p-8 sm:p-10 text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#0F3D2E]/8 text-[#0F3D2E] flex items-center justify-center">
                <Leaf className="w-8 h-8" />
              </div>
              <h2 className="font-display text-xl font-bold text-[#1C1917]">{dl.readyTitle}</h2>
              <p className="text-sm text-[#57534E] max-w-md mx-auto">{dl.readyDesc}</p>
              <button
                type="button"
                onClick={() => runPreset(SAMPLE_DIAGNOSIS_PRESETS[0], SAMPLE_LEAF_URL)}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#84CC16] px-6 py-2.5 text-sm font-bold text-[#0F3D2E] cursor-pointer"
              >
                {copy.trySample}
              </button>
            </div>
          ) : (
            <div className="rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-7 space-y-5">
              {/* Result Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#E4DFD3] pb-5">
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#115E59] bg-[#115E59]/10 rounded-lg px-2.5 py-1">
                      {dl.cropLabel}: {getCropText(diagnosis)}
                    </span>
                    <span className={`font-bold border rounded-lg px-2.5 py-1 ${severityBadgeClass}`}>
                      {dl.severityLabel}: {severityLabel(diagnosis.severity)}
                    </span>
                    <span className="text-[#57534E] tabular-nums font-medium">
                      {diagnosis.confidence}%
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#57534E]">{dl.issueLabel}</p>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917]">
                    {getIssueText(diagnosis)}
                  </h2>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleSaveHistory}
                    disabled={isSaved}
                    className={`min-h-[42px] inline-flex items-center gap-1.5 rounded-xl px-4 text-xs font-bold cursor-pointer whitespace-nowrap ${
                      isSaved
                        ? 'bg-[#84CC16]/25 text-[#0F3D2E]'
                        : 'bg-[#84CC16] text-[#0F3D2E] hover:bg-[#9ae02f]'
                    }`}
                  >
                    {isSaved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                    {isSaved ? dl.savedToHistory : dl.saveHistory}
                  </button>
                  <button
                    type="button"
                    onClick={handleListen}
                    className={`min-h-[42px] inline-flex items-center gap-1.5 rounded-xl px-4 text-xs font-bold cursor-pointer whitespace-nowrap ${
                      isSpeaking ? 'bg-[#EA580C] text-white' : 'bg-[#0F3D2E] text-white'
                    }`}
                  >
                    {isSpeaking ? (
                      <Square className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-[#84CC16]" />
                    )}
                    {isSpeaking ? copy.stopAudio : copy.listenDiagnosis}
                  </button>
                  <button
                    type="button"
                    onClick={handleWhatsAppShare}
                    className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#115E59] px-4 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                  >
                    <Share2 className="w-4 h-4" />
                    {copy.shareWhatsApp}
                  </button>
                  <button
                    type="button"
                    onClick={handleAlertNeighbors}
                    disabled={isAlerted}
                    className={`min-h-[42px] inline-flex items-center gap-1.5 rounded-xl px-4 text-xs font-bold cursor-pointer whitespace-nowrap ${
                      isAlerted
                        ? 'bg-[#DCFCE7] text-[#14532D]'
                        : 'bg-[#EA580C] text-white hover:bg-[#C2410C]'
                    }`}
                  >
                    {isAlerted ? <Check className="w-4 h-4" /> : <Radio className="w-4 h-4" />}
                    {isAlerted ? radarLabels.alertSent : radarLabels.alertBtn}
                  </button>
                </div>
              </div>

              {/* Symptoms */}
              <div className="rounded-2xl bg-[#FAF9F5] p-4 border border-[#E4DFD3]">
                <p className="text-xs font-bold text-[#0F3D2E]">{copy.symptoms}</p>
                <p className="text-sm text-[#1C1917] mt-1 leading-relaxed">{getSymptomsText(diagnosis)}</p>
              </div>

              {/* Organic Treatment Steps */}
              <div className="space-y-2.5">
                <h3 className="font-display text-base font-bold text-[#0F3D2E] flex items-center gap-2">
                  <Leaf className="w-4 h-4 text-[#84CC16]" />
                  {dl.organicTitle}
                </h3>
                <div className="divide-y divide-[#E4DFD3] rounded-2xl border border-[#0F3D2E]/20 overflow-hidden">
                  {getOrganicList(diagnosis).map((step, idx) => (
                    <div key={`${step.remedy}-${idx}`} className="p-4 bg-[#0F3D2E]/[0.03] space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-display text-sm sm:text-base font-bold text-[#0F3D2E]">
                          {idx + 1}. {step.remedy}
                        </p>
                        <span className="text-xs font-semibold text-[#115E59]">{step.timing}</span>
                      </div>
                      <p className="text-xs sm:text-sm font-semibold text-[#1C1917]">{step.dosage}</p>
                      <p className="text-xs sm:text-sm text-[#57534E]">{step.instruction}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Chemical Treatment Options (with Safety Note) */}
              {getChemicalList(diagnosis).length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="font-display text-base font-bold text-[#9A3412] flex items-center gap-2">
                    <FlaskConical className="w-4 h-4 text-[#EA580C]" />
                    {dl.chemicalTitle}
                  </h3>
                  <div className="divide-y divide-amber-200 rounded-2xl border border-amber-300/80 overflow-hidden">
                    {getChemicalList(diagnosis).map((step, idx) => (
                      <div key={`${step.product}-${idx}`} className="p-4 bg-amber-50/70 space-y-1.5">
                        <p className="font-display text-sm sm:text-base font-bold text-[#7C2D12]">
                          {idx + 1}. {step.product}
                        </p>
                        <p className="text-xs sm:text-sm font-semibold text-[#1C1917]">{step.dosage}</p>
                        <p className="text-xs sm:text-sm text-[#57534E]">{step.instruction}</p>
                        <p className="text-xs font-semibold text-[#C2410C] bg-[#EA580C]/10 rounded-lg px-2.5 py-1.5 inline-block">
                          {dl.safetyNoteLabel}: {step.safetyNote}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Prevention */}
              <div className="rounded-2xl bg-[#0F3D2E] p-4 text-[#FAF9F5] flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#84CC16] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-[#84CC16]">{copy.prevention}</p>
                  <p className="text-sm mt-1 leading-relaxed">{getPreventionText(diagnosis)}</p>
                </div>
              </div>

              <p className="text-[11px] text-[#57534E] leading-relaxed pt-2 border-t border-[#E4DFD3]">
                {polish.doctorDisclaimer}
              </p>
            </div>
          )}

          {/* Saved Scan History (localStorage) */}
          <div className="rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base sm:text-lg font-bold text-[#1C1917] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#115E59]" />
                {dl.historyTitle}
                <span className="text-xs font-semibold text-[#57534E]">({history.length})</span>
              </h3>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="text-xs font-semibold text-[#EA580C] hover:underline cursor-pointer"
                >
                  {dl.clearHistory}
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <p className="text-xs sm:text-sm text-[#57534E]">{dl.noHistory}</p>
            ) : (
              <div className="divide-y divide-[#E4DFD3] rounded-2xl border border-[#E4DFD3] overflow-hidden">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#FAF9F5] transition"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setDiagnosis(item);
                        setError('');
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="text-sm font-bold text-[#1C1917] truncate">
                        {getIssueText(item)}
                      </p>
                      <p className="text-xs text-[#57534E] truncate">
                        {getCropText(item)} · {severityLabel(item.severity)} ·{' '}
                        {new Date(item.analyzedAt).toLocaleDateString()}
                        {item.locationLabel ? ` · ${item.locationLabel}` : ''}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteHistoryItem(item.id)}
                      aria-label="Delete saved scan"
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-[#78716C] hover:text-[#EA580C] hover:bg-[#EA580C]/10 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
