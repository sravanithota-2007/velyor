export type Language = 'en' | 'te' | 'hi' | 'ta' | 'kn' | 'ml' | 'mr' | 'bn' | 'gu';

export type AppRole = 'farmer' | 'buyer';

export type DistrictId = string;

export interface IndiaLocation {
  id: string;
  name: string;
  area: string;
  district: string;
  state: string;
  pincode?: string;
  displayLabel: string;
  label: string;
  country: 'IN';
  lat?: number;
  lon?: number;
  source: 'india-post' | 'nominatim' | 'geolocation' | 'manual';
}

export type CropId = string;

export type CropCategory =
  | 'cereals'
  | 'millets'
  | 'pulses'
  | 'oilseeds'
  | 'cash'
  | 'vegetables'
  | 'fruits'
  | 'spices'
  | 'plantation'
  | 'other';

export interface CatalogCrop {
  id: string;
  category: CropCategory;
  names: Record<Language, string>;
  aliases?: string[];
  season: 'Kharif' | 'Rabi' | 'Zaid' | 'Perennial' | 'All Season';
  unit: string;
  baseRegPrice: number;
  baseOrgPrice: number;
  isCustom?: boolean;
}

export interface SelectedCrop {
  id: string;
  name: string;
  category: CropCategory;
  isCustom?: boolean;
  unit?: string;
}

export interface CropLocationProfile {
  id: string;
  crop: SelectedCrop;
  location: IndiaLocation;
  lang: Language;
  savedAt: string;
}

export type CompanionCropId = 'Chilli' | 'Paddy' | 'Cotton' | 'Tomato';

export type RemedyId = 'Jeevamrutham' | 'Beejamrutham' | 'Neemastra' | 'Brahmastra';

export type TabId = 'home' | 'doctor' | 'qr' | 'khata' | 'tools' | 'market' | 'b2b';

export type ToolSubTab =
  | 'kashayam'
  | 'spray-timer'
  | 'carbon'
  | 'drone'
  | 'transition'
  | 'companion'
  | 'moon';

export interface BilingualText {
  en: string;
  te: string;
}

export interface PestAlert {
  id: string;
  pest: BilingualText;
  crop: CropId;
  village: BilingualText;
  distanceKm: number;
  severity: 'High' | 'Moderate' | 'Low';
  angleDeg: number;
  radiusPct: number;
  preventiveAction: BilingualText;
  reportedAgo: BilingualText;
}

export interface SafetyAlert {
  level: 'Safe' | 'Watch' | 'Warning';
  title: BilingualText;
  message: BilingualText;
  voiceWarning: BilingualText;
}

export type SpraySuitability = 'Safe' | 'Caution' | 'Avoid';

export interface WeatherData {
  district: DistrictId;
  locationName?: string;
  state?: string;
  pincode?: string;
  provider?: string;
  lat?: number;
  lon?: number;
  updatedAt?: string;
  tempC: number;
  humidity: number;
  windKmh: number;
  rainChance: number;
  recentRainMm?: number;
  forecastRainMm?: number;
  condition: BilingualText;
  sprayWindow: BilingualText;
  sprayAdvisory: BilingualText;
  sprayQuality: 'Optimal' | 'Caution' | 'Wait';
  spraySuitability?: SpraySuitability;
  soilMoisture: BilingualText;
  safetyAlert: SafetyAlert;
  pestAlerts: PestAlert[];
}

export interface TreatmentStep {
  remedy: string;
  remedyTe: string;
  dosage: string;
  dosageTe: string;
  instruction: string;
  instructionTe: string;
  timing: string;
  timingTe: string;
}

export interface OrganicTreatmentStep {
  remedy: string;
  dosage: string;
  instruction: string;
  timing: string;
}

export interface ChemicalTreatmentStep {
  product: string;
  dosage: string;
  instruction: string;
  safetyNote: string;
}

export interface CropDiagnosis {
  id: string;
  language?: Language;
  locationLabel?: string;
  cropName?: string;
  issueName?: string;
  symptoms?: string;
  prevention?: string;
  organicSteps?: OrganicTreatmentStep[];
  chemicalSteps?: ChemicalTreatmentStep[];
  diseaseEn: string;
  diseaseTe: string;
  crop: string;
  cropTe: string;
  severity: 'Low' | 'Moderate' | 'High';
  confidence: number;
  symptomsEn: string;
  symptomsTe: string;
  naturalSteps: TreatmentStep[];
  preventionEn: string;
  preventionTe: string;
  source: 'gemini-vision' | 'sample-reference';
  analyzedAt: string;
}

export interface DiaryEntry {
  id: string;
  date: string;
  type: 'expense' | 'income' | 'activity';
  category: 'Spray' | 'Seed' | 'Input' | 'Labor' | 'Harvest' | 'Other';
  description: string;
  amount: number;
  acres?: number;
  rawTranscript?: string;
  syncStatus?: 'synced' | 'pending';
}

export interface TraceStep {
  stage: BilingualText;
  date: string;
  detail: BilingualText;
  verified: boolean;
}

export interface TrustCertificate {
  id: string;
  farmerName: string;
  cropName: string;
  village: string;
  district: DistrictId;
  state?: string;
  pincode?: string;
  acres: number;
  harvestDate: string;
  naturalInputs: string[];
  issuedAt: string;
  seedSource?: string;
  carbonSavedKg?: number;
  syncStatus?: 'synced' | 'pending';
  timeline?: TraceStep[];
}

export interface B2BLot {
  id: string;
  batchId: string;
  crop: CropId;
  variety: string;
  farmerOrFpo: string;
  village: string;
  district: DistrictId;
  state?: string;
  pincode?: string;
  quantityQuintals: number;
  expectedPricePerQtl: number;
  harvestDate: string;
  naturalInputs: string[];
  moisturePct: number;
  grade: 'A+' | 'A' | 'Export';
  verified: boolean;
}

export interface B2BBid {
  id: string;
  lotId: string;
  batchId: string;
  cropLabel: string;
  companyName: string;
  contactPhone: string;
  quantityQuintals: number;
  bidPricePerQtl: number;
  note: string;
  createdAt: string;
  status: 'Submitted' | 'Pending Sync';
}

export interface DroneBooking {
  id: string;
  farmerName: string;
  village: string;
  district: DistrictId;
  state?: string;
  pincode?: string;
  acres: number;
  bioInput: 'Neem Oil' | 'Jeevamrutham' | 'Panchagavya' | 'Agniastram';
  date: string;
  slot: string;
  phone: string;
  estimatedCost: number;
  status: 'Confirmed' | 'Pending Sync';
  createdAt: string;
}

export interface OfflineQueueItem {
  id: string;
  kind: 'diary' | 'qr' | 'b2b-bid' | 'drone' | 'community';
  label: string;
  payload: unknown;
  createdAt: string;
}

export interface MandiPoint {
  day: string;
  regular: number;
  organic: number;
}

export interface MandiRateData {
  district: DistrictId;
  state?: string;
  crop: CropId;
  unit: string;
  regularPrice: number;
  organicPrice: number;
  premiumPercent: number;
  signal: 'Sell' | 'Hold';
  reasonEn: string;
  reasonTe: string;
  marketNameEn: string;
  marketNameTe: string;
  trend: MandiPoint[];
}

export interface CommunityPost {
  id: string;
  category: 'Seeds' | 'Desi Cow Products' | 'Equipment Rental';
  title: string;
  description: string;
  priceLabel: string;
  village: string;
  district: DistrictId;
  state?: string;
  pincode?: string;
  sellerName: string;
  phone: string;
  createdAt: string;
}

export interface GovtScheme {
  id: string;
  nameEn: string;
  nameTe: string;
  benefitEn: string;
  benefitTe: string;
  eligibilityEn: string;
  eligibilityTe: string;
  helpline?: string;
  category: 'Income' | 'Organic' | 'Advisory' | 'Market';
}

export interface VoiceAssistantResponse {
  headline: string;
  answer: string;
  actionTips: string[];
  language: Language;
  source: 'gemini-voice' | 'offline-fallback';
  answeredAt: string;
}

export interface LabelDoseResult {
  productName: string;
  dosePerLitre: number | null;
  dosePerAcre: number | null;
  waterPerAcreLitres: number | null;
  unit: 'ml' | 'g';
  phiDays: number | null;
  safetyNote: string;
  confidence: number;
  language: Language;
}

export interface PhiRecord {
  id: string;
  labelName: string;
  sprayDate: string;
  waitingDays: number;
  safeHarvestDate: string;
  createdAt: string;
}

export interface AnonymousPestAlert {
  id: string;
  pincode: string;
  district: string;
  cropName: string;
  pestName: string;
  severity: 'Low' | 'Moderate' | 'High';
  timestamp: string;
}



