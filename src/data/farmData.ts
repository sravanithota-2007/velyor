import { findCatalogCrop } from './cropsCatalog';
import {
  B2BLot,
  CompanionCropId,
  CommunityPost,
  CropDiagnosis,
  CropId,
  DiaryEntry,
  DistrictId,
  GovtScheme,
  IndiaLocation,
  MandiRateData,
  RemedyId,
  TrustCertificate,
  WeatherData,
} from '../types';

export const DEFAULT_LOCATION: IndiaLocation = {
  id: 'default-guntur-in',
  name: 'Guntur',
  area: 'Guntur',
  district: 'Guntur',
  state: 'Andhra Pradesh',
  pincode: '522002',
  displayLabel: 'Guntur, Andhra Pradesh · 522002',
  label: 'Guntur, Andhra Pradesh · 522002',
  country: 'IN',
  lat: 16.3067,
  lon: 80.4365,
  source: 'manual',
};

export const CROPS: { id: CropId; en: string; te: string; yieldPerAcreQtl: number; carbonFactorTonnes: number }[] = [
  { id: 'Chilli', en: 'Chilli', te: 'మిరప', yieldPerAcreQtl: 18, carbonFactorTonnes: 1.4 },
  { id: 'Paddy', en: 'Paddy', te: 'వరి', yieldPerAcreQtl: 24, carbonFactorTonnes: 2.1 },
  { id: 'Cotton', en: 'Cotton', te: 'పత్తి', yieldPerAcreQtl: 11, carbonFactorTonnes: 1.2 },
  { id: 'Turmeric', en: 'Turmeric', te: 'పసుపు', yieldPerAcreQtl: 26, carbonFactorTonnes: 1.8 },
];

export const NATURAL_INPUT_OPTIONS: { id: string; en: string; te: string }[] = [
  { id: 'Jeevamrutham', en: 'Jeevamrutham', te: 'జీవామృతం' },
  { id: 'Beejamrutham', en: 'Beejamrutham', te: 'బీజామృతం' },
  { id: 'Neem Oil', en: 'Cold-Pressed Neem Oil', te: 'వేప నూనె' },
  { id: 'Panchagavya', en: 'Panchagavya', te: 'పంచగవ్య' },
  { id: 'Agniastram', en: 'Agniastram', te: 'అగ్నిఅస్త్రం' },
  { id: 'Neemastra', en: 'Neemastra', te: 'నీమాస్త్రం' },
  { id: 'Vermicompost', en: 'Vermicompost', te: 'వర్మీ కంపోస్ట్' },
  { id: 'Ghanajeevamrutham', en: 'Ghanajeevamrutham', te: 'ఘనజీవామృతం' },
];

function hashText(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function buildFallbackWeather(
  name: string,
  district: DistrictId,
  state = 'India',
  pincode?: string
): WeatherData {
  const place = name || district || 'India';
  const seed = hashText(`${place}-${district}-${state}-${pincode || ''}`);
  const tempC = 22 + (seed % 14);
  const humidity = 38 + ((seed >> 3) % 45);
  const windKmh = 6 + ((seed >> 5) % 14);
  const rainChance = (seed >> 7) % 65;

  const isStormRisk = rainChance >= 50;
  const isWatch = !isStormRisk && (rainChance >= 30 || tempC >= 34 || windKmh >= 15);
  const sprayQuality: WeatherData['sprayQuality'] =
    rainChance >= 45 || windKmh >= 16 ? 'Wait' : rainChance >= 28 || windKmh >= 13 ? 'Caution' : 'Optimal';

  const sprayWindowEn = windKmh >= 14 ? '5:15 PM – 6:45 PM' : '4:30 PM – 6:30 PM';
  const sprayWindowTe = windKmh >= 14 ? 'సా. 5:15 – 6:45 గం.' : 'సా. 4:30 – 6:30 గం.';

  const alertLevel: WeatherData['safetyAlert']['level'] = isStormRisk
    ? 'Warning'
    : isWatch
      ? 'Watch'
      : 'Safe';

  const safetyAlert: WeatherData['safetyAlert'] = isStormRisk
    ? {
        level: 'Warning',
        title: { en: 'Lightning & Rain Alert', te: 'పిడుగుల & వర్ష సూచన' },
        message: {
          en: `Convective rain clouds possible around ${place}. Pause open-field spraying and drone flights if thunder starts.`,
          te: `${place} పరిసరాల్లో ఉరుములతో వర్షం పడే అవకాశం ఉంది. పిడుగుల సమయంలో పొలం పనులు ఆపండి.`,
        },
        voiceWarning: {
          en: `Weather warning for ${place}, ${state}. Rain and lightning possible. Move indoors and avoid tall trees.`,
          te: `${place} రైతులకు జాగ్రత్త హెచ్చరిక: ఉరుములు మరియు వర్షం పడే అవకాశం ఉంది. సురక్షిత ప్రాంతానికి వెళ్లండి.`,
        },
      }
    : isWatch
      ? {
          level: 'Watch',
          title: { en: 'Weather Advisory Watch', te: 'వాతావరణ జాగ్రత్త సూచన' },
          message: {
            en:
              tempC >= 34
                ? `Warm conditions in ${place}. Hydrate well between 12 PM – 3 PM and schedule spraying for evening.`
                : `Breezy conditions in ${place}. Secure mulch sheets and spray bio-inputs only after winds calm.`,
            te: `${place} ప్రాంతంలో వేడి లేదా గాలులు ఎక్కువగా ఉన్నాయి. సాయంత్రం మాత్రమే పిచికారీ చేయండి.`,
          },
          voiceWarning: {
            en: `Advisory watch for ${place}, ${state}. Schedule natural spraying for calm evening hours.`,
            te: `${place} లో సాయంత్రం ప్రశాంత వాతావరణంలో మాత్రమే సహజ పిచికారీ చేయండి.`,
          },
        }
      : {
          level: 'Safe',
          title: { en: 'Field Conditions Safe', te: 'పొలం పనులకు సురక్షితం' },
          message: {
            en: `Calm conditions across ${place}${state ? `, ${state}` : ''}. No lightning or squall warnings.`,
            te: `${place} ప్రాంతంలో వాతావరణం సురక్షితంగా ఉంది. పిడుగుల హెచ్చరిక లేదు.`,
          },
          voiceWarning: {
            en: `Weather in ${place} is safe for field work and natural bio-spraying today.`,
            te: `${place} లో నేడు వాతావరణం సురక్షితంగా ఉంది.`,
          },
        };

  return {
    district: district || place,
    locationName: place,
    state,
    pincode,
    provider: 'veylor-all-india-advisory',
    tempC,
    humidity,
    windKmh,
    rainChance,
    condition: {
      en: rainChance >= 45 ? 'Cloudy & Showers Possible' : tempC >= 33 ? 'Warm & Sunny' : 'Partly Cloudy & Mild',
      te: rainChance >= 45 ? 'మేఘావృతం · జల్లుల అవకాశం' : tempC >= 33 ? 'వెచ్చని ఎండ వాతావరణం' : 'పాక్షిక మేఘాలు · అనుకూలం',
    },
    sprayWindow: { en: sprayWindowEn, te: sprayWindowTe },
    sprayAdvisory: {
      en:
        sprayQuality === 'Wait'
          ? `Hold off spraying right now in ${place}. Apply Neem oil or Jeevamrutham once rain/wind eases after 5:15 PM.`
          : `Good window in ${place} for Cold-Pressed Neem Oil (3 ml/L) or Panchagavya foliar spray during ${sprayWindowEn}.`,
      te:
        sprayQuality === 'Wait'
          ? `${place} లో ప్రస్తుతం పిచికారీ వాయిదా వేయండి. గాలి/వర్షం తగ్గిన తర్వాత వేప నూనె చల్లండి.`
          : `${place} లో ${sprayWindowTe} మధ్య వేప నూనె (3 మి.లీ./లీ.) లేదా పంచగవ్య పిచికారీకి మంచి సమయం.`,
    },
    sprayQuality,
    soilMoisture: {
      en: `${humidity >= 60 ? 'Good' : 'Moderate'} (${Math.min(88, Math.max(38, humidity - 2))}%)`,
      te: `${humidity >= 60 ? 'మంచి తేమ' : 'మధ్యస్థ తేమ'} (${Math.min(88, Math.max(38, humidity - 2))}%)`,
    },
    safetyAlert: { ...safetyAlert, level: alertLevel },
    pestAlerts: [
      {
        id: `p-${seed % 999}-1`,
        pest: { en: 'Sucking Pests / Thrips Watch', te: 'తామర / రసం పీల్చే పురుగుల సూచన' },
        crop: 'Chilli',
        village: { en: `${place} Block`, te: `${place} పరిసరాలు` },
        distanceKm: Number((4.2 + (seed % 90) / 10).toFixed(1)),
        severity: humidity >= 65 ? 'High' : 'Moderate',
        angleDeg: (seed * 37) % 360,
        radiusPct: 42 + (seed % 32),
        preventiveAction: {
          en: 'Install yellow/blue sticky traps and spray 3 ml/L Cold-Pressed Neem Oil preventively.',
          te: 'పసుపు/నీలం జిగురు అట్టలు పెట్టి, 3 మి.లీ./లీ. వేప నూనె ముందస్తుగా పిచికారీ చేయండి.',
        },
        reportedAgo: { en: `${1 + (seed % 4)}h ago`, te: `${1 + (seed % 4)} గం. క్రితం` },
      },
      {
        id: `p-${seed % 999}-2`,
        pest: { en: 'Early Leaf Spot / Fungal Stress', te: 'ఆకు మచ్చ తెగులు సూచన' },
        crop: 'Paddy',
        village: { en: `${district || place} Belt`, te: `${district || place} మండలం` },
        distanceKm: Number((9.5 + (seed % 120) / 10).toFixed(1)),
        severity: rainChance >= 40 ? 'Moderate' : 'Low',
        angleDeg: (seed * 89 + 140) % 360,
        radiusPct: 62 + (seed % 24),
        preventiveAction: {
          en: 'Apply sour buttermilk spray (1:10 water) or Panchagavya (30 ml/L) in cool hours.',
          te: 'పులిసిన మజ్జిగ (1:10 నీటిలో) లేదా పంచగవ్య (30 మి.లీ./లీ.) చల్లని వేళల్లో పిచికారీ చేయండి.',
        },
        reportedAgo: { en: `${3 + (seed % 5)}h ago`, te: `${3 + (seed % 5)} గం. క్రితం` },
      },
    ],
  };
}

export const SAMPLE_DIAGNOSIS: CropDiagnosis = {
  id: 'diag-sample-thrips',
  diseaseEn: 'Chilli Thrips & Upward Leaf Curl',
  diseaseTe: 'మిరప తామర పురుగు & పై ముడత',
  crop: 'Chilli',
  cropTe: 'మిరప',
  severity: 'Moderate',
  confidence: 94,
  symptomsEn: 'Upward curling of tender leaves with silvery scraping streaks and tiny dark insects visible along the midrib.',
  symptomsTe: 'లేత ఆకులు పైకి ముడుచుకుని, వెండి రంగు గీతలు మరియు నల్లని చిన్న పురుగులు ఈనెల వద్ద కనిపిస్తున్నాయి.',
  naturalSteps: [
    {
      remedy: 'Cold-Pressed Neem Oil Spray',
      remedyTe: 'వేప నూనె పిచికారీ',
      dosage: '3 ml Neem oil + 1 ml soap nut liquid per liter of water',
      dosageTe: 'లీటరు నీటికి 3 మి.లీ. వేప నూనె + 1 మి.లీ. కుంకుడుకాయ ద్రావణం',
      instruction: 'Spray thoroughly under leaf surfaces between 4:30 PM and 6:30 PM. Repeat after 5 days.',
      instructionTe: 'సాయంత్రం 4:30 నుండి 6:30 మధ్య ఆకుల అడుగు భాగంలో తడిసేలా చల్లండి. 5 రోజుల తర్వాత మళ్ళీ చల్లండి.',
      timing: 'Day 1 & Day 6',
      timingTe: '1వ & 6వ రోజు',
    },
    {
      remedy: 'Agniastram Botanical Extract',
      remedyTe: 'అగ్నిఅస్త్రం కషాయం',
      dosage: '30 ml per liter of water (6 L per acre)',
      dosageTe: 'లీటరు నీటికి 30 మి.లీ. (ఎకరానికి 6 లీటర్లు)',
      instruction: 'Garlic, green chilli, neem leaf & cow urine extract disrupts thrips larvae naturally with zero residue.',
      instructionTe: 'వెల్లుల్లి, పచ్చిమిర్చి, వేప ఆకులు & గోమూత్రంతో తయారైన ద్రావణం రసాయన అవశేషాలు లేకుండా పురుగును నివారిస్తుంది.',
      timing: 'Day 3 (if pest persists)',
      timingTe: '3వ రోజు (ఉధృతి ఉంటే)',
    },
    {
      remedy: 'Jeevamrutham Root Drench',
      remedyTe: 'జీవామృతం వేరు ద్రావణం',
      dosage: '200 L per acre through irrigation water',
      dosageTe: 'సాగునీటి ద్వారా ఎకరానికి 200 లీటర్లు',
      instruction: 'Boosts soil microbes and helps new shoots recover briskly after thrips feeding stress.',
      instructionTe: 'భూమిలో సూక్ష్మజీవులను పెంచి, కొత్త చిగుళ్లు బలంగా వచ్చేలా సహాయపడుతుంది.',
      timing: 'Day 4',
      timingTe: '4వ రోజు',
    },
    {
      remedy: 'Panchagavya Immunity Tonic',
      remedyTe: 'పంచగవ్య పోషక ద్రావణం',
      dosage: '30 ml per liter of water (foliar spray)',
      dosageTe: 'లీటరు నీటికి 30 మి.లీ. (పిచికారీ)',
      instruction: 'Strengthens leaf cuticle thickness so sucking pests struggle to pierce plant tissues.',
      instructionTe: 'ఆకులకు బలం చేకూర్చి, రసం పీల్చే పురుగుల దాడిని తగ్గిస్తుంది.',
      timing: 'Day 10',
      timingTe: '10వ రోజు',
    },
  ],
  preventionEn: 'Grow 2 border rows of Marigold & Castor plus place 15 blue sticky traps per acre.',
  preventionTe: 'చుట్టూ 2 వరుసలు బంతి & ఆముదం సాగు చేసి, ఎకరానికి 15 నీలం జిగురు అట్టలు అమర్చండి.',
  source: 'sample-reference',
  analyzedAt: new Date().toISOString(),
};

export const SAMPLE_DIAGNOSIS_PRESETS: CropDiagnosis[] = [
  SAMPLE_DIAGNOSIS,
  {
    id: 'diag-sample-paddy',
    diseaseEn: 'Paddy Brown Spot (Early Fungal Stress)',
    diseaseTe: 'వరి ఆకు మచ్చ తెగులు',
    crop: 'Paddy',
    cropTe: 'వరి',
    severity: 'Low',
    confidence: 91,
    symptomsEn: 'Small oval brown lesions with yellow halos on older paddy leaves during humid mornings.',
    symptomsTe: 'తేమ ఎక్కువగా ఉన్న ఉదయాల్లో వరి ఆకులపై పసుపు అంచులతో గోధుమ రంగు మచ్చలు కనిపిస్తాయి.',
    naturalSteps: [
      {
        remedy: 'Sour Buttermilk & Asafoetida Spray',
        remedyTe: 'పులిసిన మజ్జిగ + ఇంగువ పిచికారీ',
        dosage: '1 L sour buttermilk + 10 g hing in 10 L water',
        dosageTe: '10 లీటర్ల నీటికి 1 లీ. పులిసిన మజ్జిగ + 10 గ్రా. ఇంగువ',
        instruction: 'Beneficial lactic bacteria naturally suppress fungal spores on leaves.',
        instructionTe: 'మజ్జిగలోని సహజ బ్యాక్టీరియా శిలీంధ్రాలను నివారిస్తుంది.',
        timing: 'Day 1',
        timingTe: '1వ రోజు',
      },
      {
        remedy: 'Panchagavya Nutrient Boost',
        remedyTe: 'పంచగవ్య పోషకం',
        dosage: '30 ml per liter water',
        dosageTe: 'లీటరు నీటికి 30 మి.లీ.',
        instruction: 'Spray in cool morning hours to rebuild green leaf chlorophyll.',
        instructionTe: 'ఉదయం పూట పిచికారీ చేసి ఆకు పచ్చదనాన్ని పెంచండి.',
        timing: 'Day 5',
        timingTe: '5వ రోజు',
      },
    ],
    preventionEn: 'Ensure alternate wetting & drying and treat seeds with Beejamrutham before sowing.',
    preventionTe: 'విత్తనాలకు బీజామృతం శుద్ధి చేసి, నీటిని అప్పుడప్పుడు ఆరనివ్వండి.',
    source: 'sample-reference',
    analyzedAt: new Date().toISOString(),
  },
];

export const SEED_CERTIFICATES: TrustCertificate[] = [
  {
    id: 'VYL-2026-8419',
    farmerName: 'Srinivas Reddy',
    cropName: 'Guntur Teja Chilli',
    village: 'Tenali',
    district: 'Guntur',
    acres: 3,
    harvestDate: '2026-12-20',
    naturalInputs: ['Jeevamrutham', 'Cold-Pressed Neem Oil', 'Panchagavya'],
    issuedAt: '2026-12-20T09:00:00Z',
    carbonSavedKg: 4200,
    syncStatus: 'synced',
    timeline: [
      { stage: { en: 'Farm Registered', te: 'పొలం నమోదు' }, date: '2026-07-12', detail: { en: '3-acre natural plot geotagged in Tenali mandal.', te: 'తెనాలి మండలంలో 3 ఎకరాల సహజ పొలం నమోదు చేయబడింది.' }, verified: true },
      { stage: { en: 'Seed Check', te: 'విత్తన శుద్ధి' }, date: '2026-07-18', detail: { en: 'Untreated Teja seeds coated with Beejamrutham.', te: 'రసాయన రహిత తేజ విత్తనాలకు బీజామృతం శుద్ధి.' }, verified: true },
      { stage: { en: 'Natural Care', te: 'సహజ పోషణ' }, date: '2026-10-04', detail: { en: '6 rounds of Jeevamrutham + Neem oil bio-spray logged.', te: '6 సార్లు జీవామృతం & వేప నూనె పిచికారీ నమోదైంది.' }, verified: true },
      { stage: { en: 'Harvest', te: 'పంట కోత' }, date: '2026-12-20', detail: { en: 'Sun-dried naturally to 9.2% moisture content.', te: 'సహజంగా ఎండబెట్టి 9.2% తేమతో కోత పూర్తయింది.' }, verified: true },
      { stage: { en: 'Zero-Chemical Verified', te: 'రసాయన రహిత ధృవీకరణ' }, date: '2026-12-20', detail: { en: 'Batch VYL-2026-8419 sealed with QR Trust Badge.', te: 'QR ట్రస్ట్ బ్యాడ్జ్‌తో బ్యాచ్ VYL-2026-8419 ధృవీకరించబడింది.' }, verified: true },
    ],
  },
  {
    id: 'VYL-2026-5204',
    farmerName: 'Lakshmi Narayana',
    cropName: 'Telangana Sona Paddy',
    village: 'Parkal',
    district: 'Warangal',
    acres: 4.5,
    harvestDate: '2026-12-14',
    naturalInputs: ['Jeevamrutham', 'Azolla', 'Neemastra'],
    issuedAt: '2026-12-14T11:30:00Z',
    carbonSavedKg: 9450,
    syncStatus: 'synced',
  },
  {
    id: 'VYL-2026-3188',
    farmerName: 'Padmavathi Devi',
    cropName: 'Salem Golden Turmeric',
    village: 'Duggirala',
    district: 'Guntur',
    acres: 2,
    harvestDate: '2026-12-18',
    naturalInputs: ['Ghanajeevamrutham', 'Vermicompost', 'Panchagavya'],
    issuedAt: '2026-12-18T10:00:00Z',
    carbonSavedKg: 3600,
    syncStatus: 'synced',
  },
  {
    id: 'VYL-2026-7741',
    farmerName: 'Ramesh Goud',
    cropName: 'Organic Desi Cotton',
    village: 'Narsampet',
    district: 'Warangal',
    acres: 5,
    harvestDate: '2026-12-10',
    naturalInputs: ['Beejamrutham', 'Brahmastra', 'Neem Oil'],
    issuedAt: '2026-12-10T14:20:00Z',
    carbonSavedKg: 6000,
    syncStatus: 'synced',
  },
];

export const INITIAL_B2B_LOTS: B2BLot[] = [
  {
    id: 'lot-1',
    batchId: 'VYL-2026-8419',
    crop: 'Chilli',
    variety: 'Guntur Teja (Stemless)',
    farmerOrFpo: 'Tenali Prakruthi FPO',
    village: 'Tenali',
    district: 'Guntur',
    quantityQuintals: 42,
    expectedPricePerQtl: 22400,
    harvestDate: '2026-12-20',
    naturalInputs: ['Jeevamrutham', 'Cold-Pressed Neem Oil', 'Panchagavya'],
    moisturePct: 9.2,
    grade: 'Export',
    verified: true,
  },
  {
    id: 'lot-2',
    batchId: 'VYL-2026-5204',
    crop: 'Paddy',
    variety: 'Telangana Sona (Low GI)',
    farmerOrFpo: 'Parkal Natural Farmers Co-op',
    village: 'Parkal',
    district: 'Warangal',
    quantityQuintals: 120,
    expectedPricePerQtl: 3480,
    harvestDate: '2026-12-14',
    naturalInputs: ['Jeevamrutham', 'Azolla', 'Neemastra'],
    moisturePct: 12.8,
    grade: 'A+',
    verified: true,
  },
  {
    id: 'lot-3',
    batchId: 'VYL-2026-3188',
    crop: 'Turmeric',
    variety: 'Duggirala High-Curcumin (4.8%)',
    farmerOrFpo: 'Padmavathi Organic Collective',
    village: 'Duggirala',
    district: 'Guntur',
    quantityQuintals: 35,
    expectedPricePerQtl: 17900,
    harvestDate: '2026-12-18',
    naturalInputs: ['Ghanajeevamrutham', 'Vermicompost', 'Panchagavya'],
    moisturePct: 8.6,
    grade: 'Export',
    verified: true,
  },
  {
    id: 'lot-4',
    batchId: 'VYL-2026-7741',
    crop: 'Cotton',
    variety: 'Long-Staple Natural Cotton',
    farmerOrFpo: 'Narsampet Zero-Chem Growers',
    village: 'Narsampet',
    district: 'Warangal',
    quantityQuintals: 58,
    expectedPricePerQtl: 8950,
    harvestDate: '2026-12-10',
    naturalInputs: ['Beejamrutham', 'Brahmastra', 'Neem Oil'],
    moisturePct: 8.1,
    grade: 'A',
    verified: true,
  },
];

export const GOVT_SCHEMES: GovtScheme[] = [
  {
    id: 'sch-vistaar',
    nameEn: 'Bharat-VISTAAR Agri Helpline',
    nameTe: 'భారత్-విస్తార్ రైతు సహాయ కేంద్రం',
    benefitEn: '24/7 free voice advisory on crop pests, natural inputs, weather alerts & subsidies.',
    benefitTe: 'పంట తెగుళ్లు, సహజ ఎరువులు, వాతావరణ హెచ్చరికలు మరియు సబ్సిడీలపై ఉచిత ఫోన్ సలహా.',
    eligibilityEn: 'All farmers across India (toll-free).',
    eligibilityTe: 'భారతదేశంలోని రైతులందరికీ (టోల్ ఫ్రీ).',
    helpline: '155261',
    category: 'Advisory',
  },
  {
    id: 'sch-pmkisan',
    nameEn: 'PM-KISAN Samman Nidhi',
    nameTe: 'పీఎం-కిసాన్ సమ్మాన్ నిధి',
    benefitEn: '₹6,000 per year directly into farmer bank accounts in three ₹2,000 installments.',
    benefitTe: 'ఏటా ₹6,000 నేరుగా రైతు బ్యాంకు ఖాతాలో మూడు విడతలుగా జమ అవుతుంది.',
    eligibilityEn: 'Small & marginal landholding farmer families with e-KYC completed.',
    eligibilityTe: 'ఈ-కేవైసీ పూర్తి చేసిన భూమి గల రైతు కుటుంబాలు.',
    category: 'Income',
  },
  {
    id: 'sch-pkvy',
    nameEn: 'PKVY & PGS-India Organic Subsidy',
    nameTe: 'పీకేవీవై & పీజీఎస్-ఇండియా సేంద్రీయ సబ్సిడీ',
    benefitEn: 'Up to ₹31,500/hectare over 3 years for bio-inputs, training & free PGS organic certification.',
    benefitTe: '3 ఏళ్లలో హెక్టారుకు ₹31,500 వరకు సాయం + ఉచిత పీజీఎస్ సేంద్రీయ ధృవీకరణ.',
    eligibilityEn: 'Farmer clusters of 20+ acres practicing zero-chemical natural farming.',
    eligibilityTe: '20 ఎకరాలకు పైబడిన సహజ వ్యవసాయ రైతు సంఘాలు.',
    category: 'Organic',
  },
  {
    id: 'sch-enam',
    nameEn: 'e-NAM Direct National Market',
    nameTe: 'ఈ-నామ్ జాతీయ మార్కెట్ వేదిక',
    benefitEn: 'Sell graded organic lots online directly to institutional buyers across India.',
    benefitTe: 'గ్రేడింగ్ చేసిన సేంద్రీయ పంటలను దేశవ్యాప్తంగా కంపెనీలకు ఆన్‌లైన్‌లో నేరుగా అమ్మవచ్చు.',
    eligibilityEn: 'Registered farmers and FPOs with valid Aadhaar & bank account.',
    eligibilityTe: 'ఆధార్ మరియు బ్యాంకు ఖాతా గల నమోదిత రైతులు, ఎఫ్‌పీఓలు.',
    category: 'Market',
  },
];

export const TRANSITION_ROADMAP = [
  {
    year: 1,
    titleEn: 'Year 1 — Soil Detox & 50% Reduction',
    titleTe: 'సంవత్సరం 1 — నేల శుద్ధి & 50% రసాయన తగ్గింపు',
    yieldSafetyEn: 'Expected yield stability: 95–100% (no sudden drop)',
    yieldSafetyTe: 'దిగుబడి స్థిరత్వం: 95–100% (హఠాత్తుగా తగ్గదు)',
    actionsEn: [
      'Start every crop with Beejamrutham seed treatment & 200 L/acre Jeevamrutham monthly.',
      'Replace chemical sucking-pest sprays with Cold-Pressed Neem Oil + yellow/blue sticky traps.',
      'Plant border crops (Marigold / Castor / Red Gram) and stop burning crop residues.',
      'Register your farm plot in PGS-India "In-Conversion Year 1" via local cluster.',
    ],
    actionsTe: [
      'ప్రతి పంటకు బీజామృతం విత్తన శుద్ధి మరియు నెలకొకసారి ఎకరానికి 200 లీ. జీవామృతం ఇవ్వండి.',
      'రసాయన పురుగుమందులకు బదులు వేప నూనె + జిగురు అట్టలు వాడండి.',
      'గట్లపై బంతి, ఆముదం, కంది వేసి, పంట అవశేషాలను కాల్చడం ఆపండి.',
      'స్థానిక రైతు సంఘం ద్వారా పీజీఎస్-ఇండియా "మొదటి ఏడాది"లో నమోదు చేసుకోండి.',
    ],
  },
  {
    year: 2,
    titleEn: 'Year 2 — Living Microbes & Zero Synthetic Sprays',
    titleTe: 'సంవత్సరం 2 — సూక్ష్మజీవుల పెరుగుదల & రసాయనాల నిలుపుదల',
    yieldSafetyEn: 'Expected income uplift: +10% from lower input bills',
    yieldSafetyTe: 'ఆదాయ పెరుగుదల: ఖర్చులు తగ్గి +10% అదనపు లాభం',
    actionsEn: [
      'Eliminate urea/DAP completely using Ghanajeevamrutham + composted farmyard manure.',
      'Shift to Agniastram & Brahmastra botanical extracts for caterpillar/borer outbreaks.',
      'Adopt full organic mulching to cut irrigation water demand by 30%.',
      'Pass Year 2 peer inspection and log every input in Veylor Voice Khata.',
    ],
    actionsTe: [
      'యూరియా, డీఏపీ పూర్తిగా ఆపి ఘనజీవామృతం, పశువుల ఎరువు వాడండి.',
      'మొండి పురుగులకు అగ్నిఅస్త్రం, బ్రహ్మాస్త్రం కషాయాలు వాడండి.',
      'మల్చింగ్ ద్వారా నీటి అవసరాన్ని 30% తగ్గించుకోండి.',
      'వేలర్ వాయిస్ ఖాతాలో ప్రతి సహజ ఇన్‌పుట్‌ను నమోదు చేయండి.',
    ],
  },
  {
    year: 3,
    titleEn: 'Year 3 — Certified Organic & Premium B2B Exports',
    titleTe: 'సంవత్సరం 3 — పీజీఎస్ ధృవీకరణ & కంపెనీ ప్రీమియం అమ్మకాలు',
    yieldSafetyEn: 'Premium gain: +25% to +42% over regular mandi rates',
    yieldSafetyTe: 'ప్రీమియం ధర: సాధారణ మండి కంటే +25% నుండి +42% ఎక్కువ',
    actionsEn: [
      'Receive full PGS-India Organic Green Status certificate.',
      'Generate Veylor Verified QR Trust Badges for every harvested bag/lot.',
      'List bulk harvest directly inside the Veylor B2B Buyer Portal.',
      'Claim eligible Carbon Credit rewards for verified zero-chemical acreage.',
    ],
    actionsTe: [
      'పూర్తి స్థాయి పీజీఎస్-ఇండియా సేంద్రీయ ధృవీకరణ పత్రం పొందండి.',
      'ప్రతి పంట బ్యాచ్‌కు వేలర్ QR ట్రస్ట్ బ్యాడ్జ్ రూపొందించండి.',
      'వేలర్ B2B బయ్యర్ పోర్టల్‌లో నేరుగా కంపెనీలకు అమ్మండి.',
      'ధృవీకరించబడిన రసాయన రహిత ఎకరాలపై కార్బన్ క్రెడిట్ ఆదాయం పొందండి.',
    ],
  },
];

export const REMEDY_RECIPES: Record<
  RemedyId,
  {
    nameEn: string;
    nameTe: string;
    purposeEn: string;
    purposeTe: string;
    fermentDays: string;
    fermentDaysTe: string;
    ingredients: {
      nameEn: string;
      nameTe: string;
      perAcre: number;
      unitEn: string;
      unitTe: string;
    }[];
    stepsEn: string[];
    stepsTe: string[];
  }
> = {
  Jeevamrutham: {
    nameEn: 'Jeevamrutham',
    nameTe: 'జీవామృతం',
    purposeEn: 'Living microbial soil tonic — replaces urea & DAP',
    purposeTe: 'సహజ సూక్ష్మజీవుల భూమి పోషకం — యూరియా, డీఏపీకి ప్రత్యామ్నాయం',
    fermentDays: '48 hours in shade',
    fermentDaysTe: 'నీడలో 48 గంటలు పులియబెట్టాలి',
    ingredients: [
      { nameEn: 'Water', nameTe: 'నీరు', perAcre: 200, unitEn: 'L', unitTe: 'లీ.' },
      { nameEn: 'Desi Cow Dung', nameTe: 'దేశీ ఆవు పేడ', perAcre: 10, unitEn: 'kg', unitTe: 'కిలోలు' },
      { nameEn: 'Desi Cow Urine', nameTe: 'దేశీ ఆవు మూత్రం', perAcre: 10, unitEn: 'L', unitTe: 'లీ.' },
      { nameEn: 'Organic Jaggery', nameTe: 'నల్ల బెల్లం', perAcre: 2, unitEn: 'kg', unitTe: 'కిలోలు' },
      { nameEn: 'Pulse Flour (Besan)', nameTe: 'శనగపిండి', perAcre: 2, unitEn: 'kg', unitTe: 'కిలోలు' },
      { nameEn: 'Living Bund Soil', nameTe: 'పుట్ట / గట్టు మట్టి', perAcre: 0.5, unitEn: 'kg', unitTe: 'కిలో' },
    ],
    stepsEn: [
      'Pour water into a shaded plastic drum (never use metal drums).',
      'Mix fresh desi cow dung, urine, powdered jaggery, gram flour, and living bund soil.',
      'Stir clockwise 3 times daily for 2 minutes using a wooden stick.',
      'Cover with wet jute cloth. Ready in 48 hours; apply within 7 days via irrigation.',
    ],
    stepsTe: [
      'నీడలో ఉన్న ప్లాస్టిక్ డ్రమ్ములో నీరు పోయండి.',
      'తాజా దేశీ ఆవు పేడ, గోమూత్రం, బెల్లం పొడి, శనగపిండి, మరియు గట్టు మట్టి వేసి కలపండి.',
      'రోజుకు 3 సార్లు కర్రతో సవ్యదిశలో (కుడి వైపు) తిప్పండి.',
      'తడి గోనెసంచితో కప్పండి. 48 గంటల్లో సిద్ధమవుతుంది; 7 రోజులలోపు నీటితో పారించండి.',
    ],
  },
  Beejamrutham: {
    nameEn: 'Beejamrutham',
    nameTe: 'బీజామృతం',
    purposeEn: 'Natural seed treatment — protects sprouts from soil fungi',
    purposeTe: 'సహజ విత్తన శుద్ధి — వేరుకుళ్లు తెగుళ్ల నుండి రక్షణ',
    fermentDays: '24 hours soak',
    fermentDaysTe: '24 గంటలు నానబెట్టాలి',
    ingredients: [
      { nameEn: 'Water', nameTe: 'నీరు', perAcre: 20, unitEn: 'L', unitTe: 'లీ.' },
      { nameEn: 'Desi Cow Dung', nameTe: 'దేశీ ఆవు పేడ', perAcre: 5, unitEn: 'kg', unitTe: 'కిలోలు' },
      { nameEn: 'Desi Cow Urine', nameTe: 'దేశీ ఆవు మూత్రం', perAcre: 5, unitEn: 'L', unitTe: 'లీ.' },
      { nameEn: 'Slaked Lime (Chuna)', nameTe: 'సున్నం', perAcre: 50, unitEn: 'g', unitTe: 'గ్రా.' },
      { nameEn: 'Living Bund Soil', nameTe: 'పుట్ట / గట్టు మట్టి', perAcre: 0.25, unitEn: 'kg', unitTe: 'కిలో' },
    ],
    stepsEn: [
      'Tie cow dung in a cotton cloth bundle and suspend in water overnight.',
      'Dissolve lime separately in 1 L water and let stand overnight.',
      'Squeeze dung bundle into the water, then add cow urine, lime water, and bund soil.',
      'Coat seeds gently before sowing and dry them in cool shade for 30 minutes.',
    ],
    stepsTe: [
      'ఆవు పేడను నూలు గుడ్డలో కట్టి రాత్రంతా నీటిలో వేలాడదీయండి.',
      'సున్నాన్ని విడిగా లీటరు నీటిలో నానబెట్టండి.',
      'ఉదయం పేడ మూటను పిండి, గోమూత్రం, సున్నపు తేట, మట్టి కలిపి తిప్పండి.',
      'విత్తే ముందు విత్తనాలకు పట్టించి, నీడలో 30 నిమిషాలు ఆరనివ్వండి.',
    ],
  },
  Neemastra: {
    nameEn: 'Neemastra',
    nameTe: 'నీమాస్త్రం',
    purposeEn: 'Preventive shield against sucking pests, aphids & small worms',
    purposeTe: 'రసంపీల్చే పురుగులు, పేనుబంక, చిన్న లద్దెపురుగుల నివారణ',
    fermentDays: '48 hours rest',
    fermentDaysTe: '48 గంటలు ఉంచాలి',
    ingredients: [
      { nameEn: 'Water', nameTe: 'నీరు', perAcre: 100, unitEn: 'L', unitTe: 'లీ.' },
      { nameEn: 'Crushed Neem Leaves', nameTe: 'దంచిన వేప ఆకులు', perAcre: 5, unitEn: 'kg', unitTe: 'కిలోలు' },
      { nameEn: 'Desi Cow Urine', nameTe: 'దేశీ ఆవు మూత్రం', perAcre: 5, unitEn: 'L', unitTe: 'లీ.' },
      { nameEn: 'Desi Cow Dung', nameTe: 'దేశీ ఆవు పేడ', perAcre: 1, unitEn: 'kg', unitTe: 'కిలో' },
    ],
    stepsEn: [
      'Crush fresh neem leaves (or neem seed kernels) into a coarse paste.',
      'Add cow urine, cow dung, and water in a shaded drum.',
      'Stir with a wooden stick twice daily for 48 hours.',
      'Strain through fine cotton cloth and spray directly without further dilution.',
    ],
    stepsTe: [
      'తాజా వేప ఆకులను (లేదా వేప గింజలను) మెత్తగా దంచండి.',
      'డ్రమ్ములోని నీటిలో వేప ముద్ద, గోమూత్రం, ఆవు పేడ కలపండి.',
      'రోజుకు రెండుసార్లు కర్రతో తిప్పుతూ 48 గంటలు నీడలో ఉంచండి.',
      'వడపోసి, నీరు కలపకుండా నేరుగా ఆకులపై పిచికారీ చేయండి.',
    ],
  },
  Brahmastra: {
    nameEn: 'Brahmastra',
    nameTe: 'బ్రహ్మాస్త్రం',
    purposeEn: 'Strong broad-spectrum botanical spray for stubborn borers & pests',
    purposeTe: 'కాయ తొలుచు పురుగులు, మొండి తెగుళ్లకు శక్తివంతమైన సహజ అస్త్రం',
    fermentDays: 'Boil + 48h cool',
    fermentDaysTe: 'మరిగించి 48 గంటలు ఉంచాలి',
    ingredients: [
      { nameEn: 'Desi Cow Urine', nameTe: 'దేశీ ఆవు మూత్రం', perAcre: 10, unitEn: 'L', unitTe: 'లీ.' },
      { nameEn: 'Neem Leaf Paste', nameTe: 'వేప ఆకుల ముద్ద', perAcre: 3, unitEn: 'kg', unitTe: 'కిలోలు' },
      { nameEn: 'Custard Apple Leaves', nameTe: 'సీతాఫలం ఆకులు', perAcre: 2, unitEn: 'kg', unitTe: 'కిలోలు' },
      { nameEn: 'Papaya / Castor Leaves', nameTe: 'బొప్పాయి / ఆముదం ఆకులు', perAcre: 2, unitEn: 'kg', unitTe: 'కిలోలు' },
      { nameEn: 'Water (for spraying)', nameTe: 'పిచికారీకి నీరు', perAcre: 100, unitEn: 'L', unitTe: 'లీ.' },
    ],
    stepsEn: [
      'Combine crushed bitter leaves (neem, custard apple, papaya/castor) with cow urine.',
      'Simmer gently until it reaches 4 rolling boils, then remove from heat.',
      'Let it cool covered in shade for 48 hours and strain thoroughly.',
      'Mix 2.5–3 L extract into 100 L water and spray late evening.',
    ],
    stepsTe: [
      'దంచిన వేప, సీతాఫలం, బొప్పాయి లేదా ఆముదం ఆకులను గోమూత్రంలో వేయండి.',
      '4 పొంగులు వచ్చే వరకు మరగబెట్టి దింపండి.',
      '48 గంటలు నీడలో చల్లారనిచ్చి, గుడ్డతో వడపోయండి.',
      '100 లీటర్ల నీటిలో 2.5–3 లీటర్ల ద్రావణం కలిపి సాయంత్రం పిచికారీ చేయండి.',
    ],
  },
};

export interface CompanionGuide {
  crop: CompanionCropId;
  nameEn: string;
  nameTe: string;
  layoutHintEn: string;
  layoutHintTe: string;
  companions: {
    nameEn: string;
    nameTe: string;
    roleEn: string;
    roleTe: string;
    ratio: string;
    color: string;
  }[];
  avoidEn: string;
  avoidTe: string;
  voiceSummaryEn: string;
  voiceSummaryTe: string;
}

export const COMPANION_GUIDES: Record<CompanionCropId, CompanionGuide> = {
  Chilli: {
    crop: 'Chilli',
    nameEn: 'Chilli',
    nameTe: 'మిరప',
    layoutHintEn: 'Border with marigold & castor; intercrop 1 row coriander per 4 rows chilli.',
    layoutHintTe: 'గట్టు చుట్టూ బంతి & ఆముదం; ప్రతి 4 మిరప వరుసలకు 1 వరుస కొత్తిమీర వేయండి.',
    companions: [
      {
        nameEn: 'Marigold',
        nameTe: 'బంతి పూలు',
        roleEn: 'Repels root-knot nematodes & attracts beneficial bees for fruit set.',
        roleTe: 'వేరు నులిపురుగులను నివారిస్తుంది మరియు తేనెటీగలను ఆకర్షిస్తుంది.',
        ratio: 'Border + 1:6',
        color: '#EA580C',
      },
      {
        nameEn: 'Castor',
        nameTe: 'ఆముదం',
        roleEn: 'Trap crop for Spodoptera caterpillars — keeps main chilli safe.',
        roleTe: 'లద్దెపురుగులను తనవైపు ఆకర్షించి మిరపను కాపాడుతుంది.',
        ratio: 'Outer border',
        color: '#0F3D2E',
      },
      {
        nameEn: 'Coriander',
        nameTe: 'కొత్తిమీర',
        roleEn: 'Draws ladybugs that naturally eat aphids and whiteflies.',
        roleTe: 'పేనుబంక, తెల్లదోమను తినే మిత్రపురుగులను ఆకర్షిస్తుంది.',
        ratio: '1 row / 4 rows',
        color: '#84CC16',
      },
    ],
    avoidEn: 'Avoid planting next to Tomato or Potato to stop shared blight spread.',
    avoidTe: 'టమాటా లేదా బంగాళాదుంప పక్కన వేయడం మానుకోండి.',
    voiceSummaryEn: 'For Chilli, plant Marigold and Castor on the borders and Coriander between rows. Marigold stops nematodes and draws bees, while Castor traps caterpillars naturally.',
    voiceSummaryTe: 'మిరప సాగులో పొలం చుట్టూ బంతి, ఆముదం వేసి మధ్యలో కొత్తిమీర వేయండి. బంతి నులిపురుగులను ఆపుతుంది, ఆముదం లద్దెపురుగులకు ఎర పంటగా పనిచేస్తుంది.',
  },
  Paddy: {
    crop: 'Paddy',
    nameEn: 'Paddy',
    nameTe: 'వరి',
    layoutHintEn: 'Grow red gram & cowpea on bunds plus Azolla inside paddy water.',
    layoutHintTe: 'గట్లపై కంది, అలసంద వేసి, నీటిలో అజోల్లా పెంచండి.',
    companions: [
      {
        nameEn: 'Azolla Fern',
        nameTe: 'అజోల్లా',
        roleEn: 'Fixes atmospheric nitrogen naturally and cuts weed growth by 40%.',
        roleTe: 'గాలిలోని నత్రజనిని స్థిరీకరించి కలుపును 40% తగ్గిస్తుంది.',
        ratio: 'Floating mat',
        color: '#84CC16',
      },
      {
        nameEn: 'Red Gram (Bunds)',
        nameTe: 'కంది (గట్లపై)',
        roleEn: 'Adds bonus pulse harvest & supports beneficial predatory wasps.',
        roleTe: 'అదనపు దిగుబడి ఇచ్చి మిత్రపురుగులకు ఆశ్రయం ఇస్తుంది.',
        ratio: 'Bund edges',
        color: '#EA580C',
      },
      {
        nameEn: 'Marigold (Corners)',
        nameTe: 'బంతి (మూలల్లో)',
        roleEn: 'Encourages spiders & dragonflies that feed on leaf hoppers.',
        roleTe: 'సుడిదోమను తినే సాలీడులు, తూనీగలను ఆకర్షిస్తుంది.',
        ratio: 'Field corners',
        color: '#0F3D2E',
      },
    ],
    avoidEn: 'Avoid dense continuous flooding; alternate wetting and drying reduces BPH.',
    avoidTe: 'ఎప్పుడూ నీరు నిల్వ ఉంచవద్దు; అప్పుడప్పుడు ఆరనిస్తే సుడిదోమ రాదు.',
    voiceSummaryEn: 'In Paddy, grow Azolla in the standing water to fix free nitrogen, and plant Red Gram on the bunds to gain extra income and shelter beneficial insects.',
    voiceSummaryTe: 'వరిలో అజోల్లా పెంచితే సహజంగా నత్రజని లభిస్తుంది. గట్లపై కంది, మూలల్లో బంతి వేస్తే అదనపు ఆదాయంతో పాటు సుడిదోమ నియంత్రణ జరుగుతుంది.',
  },
  Cotton: {
    crop: 'Cotton',
    nameEn: 'Cotton',
    nameTe: 'పత్తి',
    layoutHintEn: 'Classic Telangana intercrop: 6 rows Cotton + 1 row Red Gram + border Maize.',
    layoutHintTe: 'తెలంగాణ మేలైన పంట జత: 6 వరుసల పత్తి + 1 వరుస కంది + చుట్టూ మొక్కజొన్న.',
    companions: [
      {
        nameEn: 'Red Gram',
        nameTe: 'కంది',
        roleEn: 'Enriches soil nitrogen and acts as a natural insurance crop.',
        roleTe: 'భూమిలో నత్రజనిని పెంచి అదనపు భరోసా పంటగా నిలుస్తుంది.',
        ratio: '1 row / 6 rows',
        color: '#EA580C',
      },
      {
        nameEn: 'Maize (Barrier)',
        nameTe: 'మొక్కజొన్న',
        roleEn: 'Forms a windbreak that blocks whitefly and hosts bird perches.',
        roleTe: 'తెల్లదోమను అడ్డుకుని పక్షులు వాలడానికి తోడ్పడుతుంది.',
        ratio: '2 border rows',
        color: '#84CC16',
      },
      {
        nameEn: 'Okra (Trap)',
        nameTe: 'బెండ',
        roleEn: 'Attracts pink bollworm earlier so you can remove infected flowers safely.',
        roleTe: 'గులాబీ రంగు పురుగును ముందుగానే ఆకర్షించి పత్తిని కాపాడుతుంది.',
        ratio: 'Outer line',
        color: '#0F3D2E',
      },
    ],
    avoidEn: 'Avoid monocrop cotton year after year; rotate with pulses or millets.',
    avoidTe: 'ఏటా ఒకే పత్తి వేయవద్దు; పప్పుధాన్యాలు లేదా చిరుధాన్యాలతో మార్పిడి చేయండి.',
    voiceSummaryEn: 'Pair Cotton with 1 row of Red Gram for every 6 rows, and border with Maize and Okra to stop whitefly and trap bollworms early.',
    voiceSummaryTe: 'ప్రతి 6 వరుసల పత్తికి 1 వరుస కంది వేయండి. చుట్టూ మొక్కజొన్న, బెండ వేస్తే తెల్లదోమ, గులాబీ పురుగు సహజంగా తగ్గుతాయి.',
  },
  Tomato: {
    crop: 'Tomato',
    nameEn: 'Tomato',
    nameTe: 'టమాటా',
    layoutHintEn: 'Pair Tomato with Marigold, Onion, and Basil for rich flavor & pest control.',
    layoutHintTe: 'టమాటాతో బంతి, ఉల్లి, తులసి కలిపి సాగు చేస్తే తెగుళ్లు రావు.',
    companions: [
      {
        nameEn: 'Marigold',
        nameTe: 'బంతి పూలు',
        roleEn: 'Releases root exudates that deter nematodes and whiteflies.',
        roleTe: 'వేర్ల నుండి విడుదలయ్యే రసాయనాలు నులిపురుగులను నివారిస్తాయి.',
        ratio: '1 row / 5 rows',
        color: '#EA580C',
      },
      {
        nameEn: 'Onion / Garlic',
        nameTe: 'ఉల్లి / వెల్లుల్లి',
        roleEn: 'Strong aroma masks tomato scent from fruit borers and aphids.',
        roleTe: 'వాసన ద్వారా కాయ తొలుచు పురుగు, పేనుబంకను దూరం చేస్తుంది.',
        ratio: 'Alternate edge',
        color: '#0F3D2E',
      },
      {
        nameEn: 'Sweet Basil',
        nameTe: 'తులసి',
        roleEn: 'Repels hornworms & improves pollination rates naturally.',
        roleTe: 'పురుగులను దూరం చేసి పరాగసంపర్కాన్ని పెంచుతుంది.',
        ratio: 'Between plants',
        color: '#84CC16',
      },
    ],
    avoidEn: 'Avoid planting beside Chilli or Eggplant in the same plot.',
    avoidTe: 'మిరప లేదా వంగ పక్కన టమాటాను ఒకేసారి వేయకండి.',
    voiceSummaryEn: 'Plant Tomato with Marigold, Onion, and Basil to naturally block nematodes, mask fruit borers, and boost pollination.',
    voiceSummaryTe: 'టమాటాతో బంతి, ఉల్లి, తులసి కలిపి సాగు చేయండి. ఇవి నులిపురుగులను, కాయ తొలుచు పురుగులను సహజంగా నివారిస్తాయి.',
  },
};

const BASE_MANDI: Record<CropId, { reg: number; org: number; unit: string; knownMarketsEn: Record<string, string>; knownMarketsTe: Record<string, string> }> = {
  Chilli: {
    reg: 16200,
    org: 21800,
    unit: '₹/qtl',
    knownMarketsEn: { Guntur: 'Guntur Mirchi Yard', Khammam: 'Khammam Mirchi Yard', Warangal: 'Enumamula Market' },
    knownMarketsTe: { Guntur: 'గుంటూరు మిర్చి యార్డ్', Khammam: 'ఖమ్మం మిర్చి యార్డ్', Warangal: 'ఎనుమాముల మార్కెట్' },
  },
  Paddy: {
    reg: 2320,
    org: 3450,
    unit: '₹/qtl',
    knownMarketsEn: { Guntur: 'Tenali Yard', Warangal: 'Enumamula Market', Karnal: 'Karnal Anaj Mandi' },
    knownMarketsTe: { Guntur: 'తెనాలి యార్డ్', Warangal: 'ఎనుమాముల మార్కెట్', Karnal: 'కర్నాల్ అనాజ్ మండి' },
  },
  Cotton: {
    reg: 7050,
    org: 8900,
    unit: '₹/qtl',
    knownMarketsEn: { Warangal: 'Enumamula Cotton Yard', Kurnool: 'Adoni Cotton Yard', Akola: 'Akola Cotton Mandi' },
    knownMarketsTe: { Warangal: 'ఎనుమాముల కాటన్ యార్డ్', Kurnool: 'ఆదోని కాటన్ యార్డ్', Akola: 'అకోలా కాటన్ మండి' },
  },
  Turmeric: {
    reg: 12400,
    org: 17600,
    unit: '₹/qtl',
    knownMarketsEn: { Guntur: 'Duggirala Yard', Nizamabad: 'Nizamabad Turmeric Yard', Erode: 'Erode Turmeric Market' },
    knownMarketsTe: { Guntur: 'దుగ్గిరాల యార్డ్', Nizamabad: 'నిజామాబాద్ పసుపు యార్డ్', Erode: 'ఈరోడ్ పసుపు మార్కెట్' },
  },
};

export function buildMandiData(district: DistrictId, crop: CropId, state?: string): MandiRateData {
  const cleanDistrict = (district || 'India').trim();
  const cleanCrop = (crop || 'Chilli').trim();
  const catalogMatch = findCatalogCrop(cleanCrop);
  const legacyBase = BASE_MANDI[cleanCrop];
  const base = legacyBase
    ? {
        reg: legacyBase.reg,
        org: legacyBase.org,
        unit: legacyBase.unit,
        knownMarketsEn: legacyBase.knownMarketsEn,
        knownMarketsTe: legacyBase.knownMarketsTe,
      }
    : catalogMatch
      ? {
          reg: catalogMatch.baseRegPrice,
          org: catalogMatch.baseOrgPrice,
          unit: catalogMatch.unit,
          knownMarketsEn: {} as Record<string, string>,
          knownMarketsTe: {} as Record<string, string>,
        }
      : {
          reg: 3800 + (hashText(cleanCrop) % 45) * 100,
          org: 5200 + (hashText(cleanCrop) % 60) * 100,
          unit: '₹/qtl',
          knownMarketsEn: {} as Record<string, string>,
          knownMarketsTe: {} as Record<string, string>,
        };

  const h = hashText(`${cleanDistrict}-${cleanCrop}`);
  const mult = 0.94 + (h % 13) / 100;
  const reg = Math.round((base.reg * mult) / 10) * 10;
  const org = Math.round((base.org * mult) / 10) * 10;
  const premiumPercent = Math.round(((org - reg) / reg) * 100);
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Today'];
  const deltas = [-0.04, -0.025, -0.03, -0.01, 0.005, 0.012, 0];
  const isRising = h % 2 === 0 || cleanCrop === 'Chilli' || cleanCrop === 'Turmeric';
  const trend = days.map((day, idx) => {
    const wave = isRising ? (idx - 6) * 0.012 : deltas[idx];
    return {
      day,
      regular: Math.round((reg * (1 + wave)) / 10) * 10,
      organic: Math.round((org * (1 + wave * 1.15)) / 10) * 10,
    };
  });

  const signal: 'Sell' | 'Hold' = isRising ? 'Hold' : 'Sell';
  return {
    district: cleanDistrict,
    state,
    crop: cleanCrop,
    unit: base.unit,
    regularPrice: reg,
    organicPrice: org,
    premiumPercent,
    signal,
    reasonEn: isRising
      ? `Demand from direct organic buyers is rising this week (+${Math.round(premiumPercent / 4)}%). Holding dry stock 5–7 days may add ₹400–₹700/qtl.`
      : `Organic premium is strong at +${premiumPercent}% over regular yard price. Good window to sell to FPO or direct buyers.`,
    reasonTe: isRising
      ? `ఈ వారం సేంద్రీయ కొనుగోలుదారుల డిమాండ్ పెరుగుతోంది. 5–7 రోజులు ఆగితే క్వింటాల్‌కు మరో ₹400–₹700 అదనంగా వచ్చే అవకాశం ఉంది.`
      : `సాధారణ ధర కంటే సేంద్రీయ ప్రీమియం +${premiumPercent}% అధికంగా ఉంది. ఎఫ్‌పీఓ లేదా నేరుగా అమ్మడానికి ఇది మంచి సమయం.`,
    marketNameEn: base.knownMarketsEn[cleanDistrict] || `${cleanDistrict} APMC Mandi`,
    marketNameTe: base.knownMarketsTe[cleanDistrict] || `${cleanDistrict} APMC మార్కెట్`,
    trend,
  };
}

export const INITIAL_DIARY_ENTRIES: DiaryEntry[] = [
  {
    id: 'd-1',
    date: '2026-12-22',
    type: 'expense',
    category: 'Spray',
    description: '2 acres ki cold-pressed neem oil spray',
    amount: 600,
    acres: 2,
    rawTranscript: '2 acres neem oil, 600 rupees',
    syncStatus: 'synced',
  },
  {
    id: 'd-2',
    date: '2026-12-18',
    type: 'expense',
    category: 'Input',
    description: 'Jeevamrutham jaggery & gram flour batch',
    amount: 420,
    acres: 2,
    syncStatus: 'synced',
  },
  {
    id: 'd-3',
    date: '2026-12-12',
    type: 'income',
    category: 'Harvest',
    description: 'Direct organic chilli harvest (1.5 qtl)',
    amount: 32500,
    acres: 1,
    syncStatus: 'synced',
  },
  {
    id: 'd-4',
    date: '2026-12-08',
    type: 'expense',
    category: 'Labor',
    description: 'Manual weeding & marigold border planting',
    amount: 1800,
    acres: 2,
    syncStatus: 'synced',
  },
];

export const INITIAL_COMMUNITY_POSTS: CommunityPost[] = [
  {
    id: 'c-1',
    category: 'Desi Cow Products',
    title: 'Fresh Ongole Desi Cow Urine & Dung (Jeevamrutham Ready)',
    description: 'Pure A2 Ongole cow farm. Weekly drum batches ready for local natural farmers. Bring your own cans.',
    priceLabel: '₹40 / L urine · ₹150 / bag dung',
    village: 'Tenali',
    district: 'Guntur',
    sellerName: 'Ramesh Reddy',
    phone: '9848012345',
    createdAt: '2026-12-24T08:00:00Z',
  },
  {
    id: 'c-2',
    category: 'Seeds',
    title: 'Untreated Heirloom Telangana Sona Paddy Seeds (50 kg)',
    description: 'Zero-chemical harvested seed lot, 92% germination tested. Ideal for Yasangi natural sowing.',
    priceLabel: '₹1,850 / 25 kg bag',
    village: 'Parkal',
    district: 'Warangal',
    sellerName: 'Lakshmi Narayana',
    phone: '9912345678',
    createdAt: '2026-12-23T14:30:00Z',
  },
  {
    id: 'c-3',
    category: 'Equipment Rental',
    title: 'Battery Sprayer & Power Weeder Rental (No Broker)',
    description: '45 HP tractor with rotavator and 16L battery sprayers available per hour for nearby mandals.',
    priceLabel: '₹750 / hr · ₹200 / day sprayer',
    village: 'Chevella',
    district: 'Hyderabad',
    sellerName: 'Srinivas Goud',
    phone: '9701122334',
    createdAt: '2026-12-22T10:15:00Z',
  },
  {
    id: 'c-4',
    category: 'Seeds',
    title: 'Organic Teja Chilli Seedlings (Tray Ready)',
    description: 'Raised on cocopeat + Beejamrutham + Trichoderma. Healthy virus-free plants ready to transplant.',
    priceLabel: '₹1.20 / seedling',
    village: 'Madhira',
    district: 'Khammam',
    sellerName: 'Venkat Rao',
    phone: '9866098765',
    createdAt: '2026-12-21T07:45:00Z',
  },
];

export function getLunarFarmingGuidance(date = new Date()) {
  const synodicMonth = 29.53058867;
  const refMs = Date.UTC(2026, 11, 9, 0, 52, 0);
  const diffDays = (date.getTime() - refMs) / (1000 * 60 * 60 * 24);
  const phaseDay = ((diffDays % synodicMonth) + synodicMonth) % synodicMonth;
  const illuminationPct = Math.round(((1 - Math.cos((phaseDay / synodicMonth) * 2 * Math.PI)) / 2) * 100);
  const thithiIdx = Math.floor((phaseDay / synodicMonth) * 30) % 30;
  const namesEn = ['Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Pournami'];
  const namesTe = ['పాడ్యమి', 'విదియ', 'తదియ', 'చవితి', 'పంచమి', 'షష్ఠి', 'సప్తమి', 'అష్టమి', 'నవమి', 'దశమి', 'ఏకాదశి', 'ద్వాదశి', 'త్రయోదశి', 'చతుర్దశి', 'పౌర్ణమి'];

  const isShukla = thithiIdx < 15;
  const localIdx = isShukla ? thithiIdx : thithiIdx - 15;
  const isPournami = thithiIdx === 14;
  const isAmavasya = thithiIdx === 29;
  const thithiEn = isAmavasya ? 'Amavasya' : isPournami ? 'Pournami' : namesEn[localIdx];
  const thithiTe = isAmavasya ? 'అమావాస్య' : isPournami ? 'పౌర్ణమి' : namesTe[localIdx];
  const pakshaEn = isShukla ? 'Shukla Paksha (Waxing Moon)' : 'Krishna Paksha (Waning Moon)';
  const pakshaTe = isShukla ? 'శుక్ల పక్షం (వెన్నెల కాలం)' : 'కృష్ణ పక్షం (చీకటి కాలం)';

  if (isPournami || (isShukla && localIdx >= 11)) {
    return {
      phaseDay: Math.round(phaseDay),
      illuminationPct,
      pakshaEn,
      pakshaTe,
      thithiEn,
      thithiTe,
      isMajor: (isPournami ? 'Pournami' : null) as 'Amavasya' | 'Pournami' | null,
      phaseLabelEn: isPournami ? 'Full Moon (Peak Sap)' : 'Rising Full Moon',
      phaseLabelTe: isPournami ? 'పౌర్ణమి (గరిష్ట రస ప్రవాహం)' : 'పౌర్ణమి వైపు పెరుగుతున్న చంద్రుడు',
      tasksEn: [
        { category: 'Sowing', title: 'Sow above-ground crops', detail: 'Ideal for Chilli, Tomato, Paddy, and leafy vegetables.' },
        { category: 'Tonic Spray', title: 'Spray Panchagavya (30 ml/L)', detail: 'Leaf pores absorb micronutrients faster during waxing lunar days.' },
        { category: 'Harvest', title: 'Harvest fresh produce', detail: 'Fruits and leaves hold maximum vitality right around Pournami.' },
      ],
      tasksTe: [
        { category: 'విత్తడం', title: 'పైకి పెరిగే పంటల విత్తడం', detail: 'మిరప, టమాటా, వరి, ఆకుకూరలు విత్తడానికి శుభ సమయం.' },
        { category: 'పోషక పిచికారీ', title: 'పంచగవ్య పిచికారీ (30 మి.లీ./లీ.)', detail: 'వెన్నెల రోజులలో ఆకులు పోషకాలను వేగంగా గ్రహిస్తాయి.' },
        { category: 'కోత', title: 'తాజా పంట కోత', detail: 'పౌర్ణమి సమయంలో కాయలలో తాజాదనం ఎక్కువగా ఉంటుంది.' },
      ],
      avoidEn: 'Avoid heavy pruning today — plant sap flows upward.',
      avoidTe: 'నేడు కొమ్మల కత్తిరింపు చేయకండి.',
    };
  }
  if (isAmavasya || (!isShukla && localIdx >= 11)) {
    return {
      phaseDay: Math.round(phaseDay),
      illuminationPct,
      pakshaEn,
      pakshaTe,
      thithiEn,
      thithiTe,
      isMajor: (isAmavasya ? 'Amavasya' : null) as 'Amavasya' | 'Pournami' | null,
      phaseLabelEn: isAmavasya ? 'New Moon (Deep Root Rest)' : 'Approaching New Moon',
      phaseLabelTe: isAmavasya ? 'అమావాస్య (వేర్ల బల సమయం)' : 'అమావాస్య వైపు తగ్గుతున్న చంద్రుడు',
      tasksEn: [
        { category: 'Soil Care', title: 'Apply Jeevamrutham & compost', detail: 'Microbes colonize roots rapidly around Amavasya.' },
        { category: 'Pest Care', title: 'Prune & spray Neemastra', detail: 'Checks egg-laying pests and fungal pressure.' },
        { category: 'Weeding', title: 'Clear bunds & mulching', detail: 'Weeds removed now regrow much slower.' },
      ],
      tasksTe: [
        { category: 'భూమి పోషణ', title: 'జీవామృతం & ఎరువులు ఇవ్వండి', detail: 'సూక్ష్మజీవులు వేర్లలో త్వరగా పెరుగుతాయి.' },
        { category: 'సస్యరక్షణ', title: 'కత్తిరింపు & నీమాస్త్రం చల్లడం', detail: 'పురుగుల గుడ్లను తగ్గించడానికి మంచి సమయం.' },
        { category: 'కలుపు', title: 'కలుపు నివారణ & మల్చింగ్', detail: 'తీసిన కలుపు మళ్లీ త్వరగా పెరగదు.' },
      ],
      avoidEn: 'Avoid sowing leafy or fruiting crops directly on Amavasya day.',
      avoidTe: 'అమావాస్య రోజున ఆకుకూరలు విత్తడం మానుకోండి.',
    };
  }
  if (isShukla) {
    return {
      phaseDay: Math.round(phaseDay),
      illuminationPct,
      pakshaEn,
      pakshaTe,
      thithiEn,
      thithiTe,
      isMajor: null as 'Amavasya' | 'Pournami' | null,
      phaseLabelEn: 'Waxing Moon — Shoot Growth',
      phaseLabelTe: 'శుక్ల పక్షం — మొక్క పెరుగుదల కాలం',
      tasksEn: [
        { category: 'Sowing', title: 'Transplant chilli & vegetable seedlings', detail: 'Upward lunar pull encourages quick establishment.' },
        { category: 'Tonic Spray', title: 'Apply diluted Panchagavya', detail: 'Supports lush canopy and flower retention.' },
        { category: 'Seed Prep', title: 'Treat seeds with Beejamrutham', detail: 'Builds strong germination vitality.' },
      ],
      tasksTe: [
        { category: 'నాట్లు', title: 'మిరప, కూరగాయల నారు నాటండి', detail: 'మొక్కలు త్వరగా నాటుకుని పూతకు వస్తాయి.' },
        { category: 'పిచికారీ', title: 'పంచగవ్య పిచికారీ', detail: 'మొక్కకు పచ్చదనం, పూత బలం పెరుగుతాయి.' },
        { category: 'విత్తన శుద్ధి', title: 'బీజామృతంతో విత్తన శుద్ధి', detail: 'మంచి మొలక శాతం కోసం విత్తనాలను సిద్ధం చేయండి.' },
      ],
      avoidEn: 'Avoid deep root digging while plants push energy into leaves.',
      avoidTe: 'ఆకుల పెరుగుదల సమయంలో వేర్ల వద్ద లోతుగా తవ్వకండి.',
    };
  }
  return {
    phaseDay: Math.round(phaseDay),
    illuminationPct,
    pakshaEn,
    pakshaTe,
    thithiEn,
    thithiTe,
    isMajor: null as 'Amavasya' | 'Pournami' | null,
    phaseLabelEn: 'Waning Moon — Root Strength',
    phaseLabelTe: 'కృష్ణ పక్షం — వేర్ల పటిష్ట కాలం',
    tasksEn: [
      { category: 'Root Crops', title: 'Plant Turmeric, Onion & Ginger', detail: 'Stimulates thick rhizomes and deep roots.' },
      { category: 'Soil Drench', title: 'Drench Ghanajeevamrutham', detail: 'Strengthens organic carbon and moisture retention.' },
      { category: 'Pruning', title: 'Trim infected leaves & branches', detail: 'Lower sap flow seals cuts cleanly.' },
    ],
    tasksTe: [
      { category: 'దుంప పంటలు', title: 'పసుపు, ఉల్లి, అల్లం నాటండి', detail: 'దుంపలు, వేర్లు బలంగా పెరుగుతాయి.' },
      { category: 'భూమి పోషణ', title: 'ఘనజీవామృతం వేయండి', detail: 'భూమిలో తేమ నిలుపుకునే శక్తి పెరుగుతుంది.' },
      { category: 'కత్తిరింపు', title: 'తెగులు ఆకులు తొలగించండి', detail: 'గాయాలు త్వరగా మానతాయి.' },
    ],
    avoidEn: 'Hold off on heavy foliar tonics late in Krishna Paksha.',
    avoidTe: 'కృష్ణ పక్షం చివరలో ఆకుల పెరుగుదల మందులు తగ్గించండి.',
  };
}
