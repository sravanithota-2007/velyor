import { DEFAULT_SELECTED_CROP } from '../data/cropsCatalog';
import {
  DEFAULT_LOCATION,
  INITIAL_B2B_LOTS,
  INITIAL_COMMUNITY_POSTS,
  INITIAL_DIARY_ENTRIES,
  SEED_CERTIFICATES,
  buildFallbackWeather,
  buildMandiData,
} from '../data/farmData';
import type {
  AnonymousPestAlert,
  AppRole,
  B2BBid,
  B2BLot,
  CommunityPost,
  CropDiagnosis,
  CropId,
  CropLocationProfile,
  DiaryEntry,
  DistrictId,
  DroneBooking,
  IndiaLocation,
  LabelDoseResult,
  Language,
  MandiRateData,
  OfflineQueueItem,
  PhiRecord,
  SelectedCrop,
  TrustCertificate,
  VoiceAssistantResponse,
  WeatherData,
} from '../types';

const KEYS = {
  diary: 'veylor_diary_v2',
  posts: 'veylor_community_v2',
  certs: 'veylor_trust_certs_v2',
  bids: 'veylor_b2b_bids_v2',
  drones: 'veylor_drone_bookings_v2',
  queue: 'veylor_offline_queue_v2',
  location: 'veylor_location_v2',
  district: 'veylor_district_v1',
  lang: 'veylor_lang_v1',
  role: 'veylor_role_v1',
  savedAnnual: 'veylor_annual_savings_v1',
  pwaDismissed: 'veylor_pwa_dismissed_v1',
  selectedCrop: 'veylor_selected_crop_v1',
  cropLocationProfiles: 'veylor_crop_location_prefs_v1',
};

function readLS<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS<T>(key: string, value: T): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

// Offline Queue Manager
const queueListeners = new Set<(items: OfflineQueueItem[]) => void>();

function notifyQueue() {
  const items = getPendingQueue();
  queueListeners.forEach((cb) => cb(items));
}

export function subscribeQueue(cb: (items: OfflineQueueItem[]) => void): () => void {
  queueListeners.add(cb);
  cb(getPendingQueue());
  return () => {
    queueListeners.delete(cb);
  };
}

export function getPendingQueue(): OfflineQueueItem[] {
  return readLS<OfflineQueueItem[]>(KEYS.queue, []);
}

export function enqueueOfflineAction(
  kind: OfflineQueueItem['kind'],
  label: string,
  payload: unknown
): OfflineQueueItem {
  const item: OfflineQueueItem = {
    id: `q-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    kind,
    label,
    payload,
    createdAt: new Date().toISOString(),
  };
  const next = [item, ...getPendingQueue()];
  writeLS(KEYS.queue, next);
  notifyQueue();
  return item;
}

export async function syncPendingQueue(): Promise<{ syncedCount: number; remaining: number }> {
  const items = getPendingQueue();
  if (items.length === 0) return { syncedCount: 0, remaining: 0 };

  let synced = 0;
  const remaining: OfflineQueueItem[] = [];

  for (const item of items) {
    try {
      let ok = false;
      if (item.kind === 'diary') {
        const res = await fetch('/api/diary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item.payload),
        });
        ok = res.ok;
      } else if (item.kind === 'b2b-bid') {
        const res = await fetch('/api/b2b-orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item.payload),
        });
        ok = res.ok;
      } else if (item.kind === 'drone') {
        const res = await fetch('/api/drone-bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item.payload),
        });
        ok = res.ok;
      } else if (item.kind === 'community') {
        const res = await fetch('/api/community-posts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item.payload),
        });
        ok = res.ok;
      } else if (item.kind === 'qr') {
        ok = true;
      }
      if (ok) synced++;
      else remaining.push(item);
    } catch {
      remaining.push(item);
    }
  }

  writeLS(KEYS.queue, remaining);
  // Mark local items synced
  if (synced > 0) {
    const diary = readLS<DiaryEntry[]>(KEYS.diary, INITIAL_DIARY_ENTRIES).map((d) => ({
      ...d,
      syncStatus: 'synced' as const,
    }));
    writeLS(KEYS.diary, diary);
    const bids = readLS<B2BBid[]>(KEYS.bids, []).map((b) => ({
      ...b,
      status: 'Submitted' as const,
    }));
    writeLS(KEYS.bids, bids);
    const drones = readLS<DroneBooking[]>(KEYS.drones, []).map((b) => ({
      ...b,
      status: 'Confirmed' as const,
    }));
    writeLS(KEYS.drones, drones);
    const certs = readLS<TrustCertificate[]>(KEYS.certs, SEED_CERTIFICATES).map((c) => ({
      ...c,
      syncStatus: 'synced' as const,
    }));
    writeLS(KEYS.certs, certs);
  }
  notifyQueue();
  return { syncedCount: synced, remaining: remaining.length };
}

const VALID_LANGS: readonly ('en' | 'te' | 'hi' | 'ta' | 'kn' | 'ml' | 'mr' | 'bn' | 'gu')[] = [
  'en', 'te', 'hi', 'ta', 'kn', 'ml', 'mr', 'bn', 'gu',
];

type ValidLang = (typeof VALID_LANGS)[number];

const SAVED_LOCATIONS_KEY = 'saved_india_locations_v1';

export function getRecentLocations(): IndiaLocation[] {
  const saved = readLS<unknown>(SAVED_LOCATIONS_KEY, []);
  if (!Array.isArray(saved)) return [];
  return saved.filter(
    (item): item is IndiaLocation =>
      Boolean(item && typeof item === 'object' && typeof (item as IndiaLocation).label === 'string')
  );
}

export function saveRecentLocation(loc: IndiaLocation): IndiaLocation[] {
  const existing = getRecentLocations();
  const filtered = existing.filter((item) => item.label !== loc.label);
  const updated = [loc, ...filtered].slice(0, 5);
  writeLS(SAVED_LOCATIONS_KEY, updated);
  return updated;
}

export function getSavedCrop(): SelectedCrop {
  const saved = readLS<Partial<SelectedCrop> | null>(KEYS.selectedCrop, null);
  if (saved && saved.id && saved.name && saved.category) {
    return {
      id: String(saved.id),
      name: String(saved.name),
      category: saved.category,
      isCustom: Boolean(saved.isCustom),
      unit: saved.unit || '₹/qtl',
    };
  }
  return DEFAULT_SELECTED_CROP;
}

export function setSavedCrop(crop: SelectedCrop): void {
  writeLS(KEYS.selectedCrop, crop);
}

export function getCropLocationProfiles(): CropLocationProfile[] {
  const saved = readLS<unknown>(KEYS.cropLocationProfiles, []);
  if (!Array.isArray(saved)) return [];
  return saved.filter(
    (p): p is CropLocationProfile =>
      Boolean(p && typeof p === 'object' && (p as CropLocationProfile).crop?.id && (p as CropLocationProfile).location?.label)
  );
}

export function saveCropLocationProfile(
  crop: SelectedCrop,
  location: IndiaLocation,
  lang: ValidLang
): CropLocationProfile[] {
  const existing = getCropLocationProfiles();
  const key = `${crop.id.toLowerCase()}::${location.district.toLowerCase()}::${location.pincode || location.area.toLowerCase()}`;
  const filtered = existing.filter((p) => {
    const pKey = `${p.crop.id.toLowerCase()}::${p.location.district.toLowerCase()}::${p.location.pincode || p.location.area.toLowerCase()}`;
    return pKey !== key;
  });
  const profile: CropLocationProfile = {
    id: `clp-${Date.now()}`,
    crop,
    location,
    lang,
    savedAt: new Date().toISOString(),
  };
  const updated = [profile, ...filtered].slice(0, 12);
  writeLS(KEYS.cropLocationProfiles, updated);
  writeLS(KEYS.selectedCrop, crop);
  return updated;
}

export function removeCropLocationProfile(id: string): CropLocationProfile[] {
  const updated = getCropLocationProfiles().filter((p) => p.id !== id);
  writeLS(KEYS.cropLocationProfiles, updated);
  return updated;
}

export const prefs = {
  getLocation: (): IndiaLocation => {
    const saved = readLS<Partial<IndiaLocation> | null>(KEYS.location, null);
    if (saved && (saved.area || saved.name) && saved.country === 'IN') {
      const area = String(saved.area || saved.name || 'Guntur').trim();
      const district = String(saved.district || area).trim();
      const state = String(saved.state || 'India').trim();
      const displayLabel =
        saved.displayLabel ||
        saved.label ||
        [area, district !== area ? district : '', state].filter(Boolean).join(', ') +
          (saved.pincode ? ` · ${saved.pincode}` : '');
      return {
        id: saved.id || `loc-${area.toLowerCase()}`,
        name: area,
        area,
        district,
        state,
        pincode: saved.pincode,
        displayLabel,
        label: displayLabel,
        country: 'IN',
        lat: saved.lat,
        lon: saved.lon,
        source: saved.source || 'manual',
      };
    }
    const legacy = readLS<string | null>(KEYS.district, null);
    if (legacy && typeof legacy === 'string' && legacy.trim()) {
      const area = legacy.trim();
      return {
        id: `legacy-${area.toLowerCase()}`,
        name: area,
        area,
        district: area,
        state: 'India',
        displayLabel: area,
        label: area,
        country: 'IN',
        source: 'manual',
      };
    }
    return DEFAULT_LOCATION;
  },
  setLocation: (loc: IndiaLocation) => {
    writeLS(KEYS.location, loc);
    writeLS(KEYS.district, loc.district || loc.area || loc.name);
    saveRecentLocation(loc);
  },
  getDistrict: (): DistrictId => prefs.getLocation().district,
  setDistrict: (d: DistrictId) => {
    const current = prefs.getLocation();
    const displayLabel = current.state ? `${d}, ${current.state}` : d;
    prefs.setLocation({ ...current, district: d, name: d, area: d, displayLabel, label: displayLabel });
  },
  getLang: (): ValidLang => {
    const raw = readLS<string>(KEYS.lang, 'en');
    return (VALID_LANGS as readonly string[]).includes(raw) ? (raw as ValidLang) : 'en';
  },
  setLang: (l: ValidLang) => writeLS(KEYS.lang, l),
  getRole: (): AppRole => readLS<AppRole>(KEYS.role, 'farmer'),
  setRole: (r: AppRole) => writeLS(KEYS.role, r),
  getSavings: (): number => readLS<number>(KEYS.savedAnnual, 18500),
  setSavings: (amt: number) => writeLS(KEYS.savedAnnual, amt),
  getPwaDismissed: (): boolean => readLS<boolean>(KEYS.pwaDismissed, false),
  setPwaDismissed: (v: boolean) => writeLS(KEYS.pwaDismissed, v),
};

// All-India Location Services (PIN code via India Post API + Place search restricted to IN)
// Uses a bounded in-memory Map cache keyed by `${lang}:${query}` to avoid repeat requests.
const LOCATION_CACHE_MAX = 200;
const LOCATION_CACHE_TTL_MS = 30 * 60 * 1000;
const locationCache = new Map<string, { results: IndiaLocation[]; expiresAt: number }>();

function getCachedLocations(key: string): IndiaLocation[] | null {
  const entry = locationCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    locationCache.delete(key);
    return null;
  }
  return entry.results;
}

function setCachedLocations(key: string, results: IndiaLocation[]): void {
  if (locationCache.size >= LOCATION_CACHE_MAX) {
    const oldestKey = locationCache.keys().next().value;
    if (oldestKey !== undefined) locationCache.delete(oldestKey);
  }
  locationCache.set(key, { results, expiresAt: Date.now() + LOCATION_CACHE_TTL_MS });
}

export async function lookupIndiaPincode(
  pin: string,
  lang: ValidLang = 'en',
  signal?: AbortSignal
): Promise<{ results: IndiaLocation[]; error?: string }> {
  const clean = pin.trim();
  if (!/^[1-9]\d{5}$/.test(clean)) {
    return { results: [], error: 'Enter a valid 6-digit Indian PIN code.' };
  }
  const cacheKey = `${lang}:${clean}`;
  const cached = getCachedLocations(cacheKey);
  if (cached) return { results: cached };

  try {
    const params = new URLSearchParams({ code: clean, lang });
    const res = await fetch(`/api/location/pincode?${params.toString()}`, { signal });
    const data = (await res.json()) as { results?: IndiaLocation[]; error?: string };
    if (!res.ok) {
      return { results: [], error: data.error || `No location found for PIN ${clean}.` };
    }
    const results = Array.isArray(data.results) ? data.results : [];
    setCachedLocations(cacheKey, results);
    return { results };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { results: [] };
    }
    return { results: [], error: 'Unable to reach PIN code lookup right now. Check connection.' };
  }
}

export async function searchIndiaLocations(
  query: string,
  lang: ValidLang = 'en',
  signal?: AbortSignal
): Promise<{ results: IndiaLocation[]; error?: string }> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return { results: [] };

  if (/^\d{6}$/.test(trimmed)) {
    return lookupIndiaPincode(trimmed, lang, signal);
  }

  const cacheKey = `${lang}:${trimmed.toLowerCase()}`;
  const cached = getCachedLocations(cacheKey);
  if (cached) return { results: cached };

  try {
    const params = new URLSearchParams({ q: trimmed, lang });
    const res = await fetch(`/api/location/search?${params.toString()}`, { signal });
    const data = (await res.json()) as { results?: IndiaLocation[]; error?: string };
    if (!res.ok) {
      return { results: [], error: data.error || 'Place search unavailable.' };
    }
    const results = Array.isArray(data.results) ? data.results : [];
    setCachedLocations(cacheKey, results);
    return { results };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { results: [] };
    }
    return { results: [], error: 'Unable to search Indian places right now. Check connection.' };
  }
}

export async function reverseGeocodeIndia(
  lat: number,
  lon: number,
  lang: ValidLang = 'en'
): Promise<{ location?: IndiaLocation; error?: string }> {
  try {
    const params = new URLSearchParams({ lat: String(lat), lon: String(lon), lang });
    const res = await fetch(`/api/location/reverse?${params.toString()}`);
    const data = (await res.json()) as { location?: IndiaLocation; error?: string };
    if (!res.ok || !data.location) {
      return { error: data.error || 'Could not resolve GPS location in India.' };
    }
    return { location: data.location };
  } catch {
    return { error: 'Network unavailable while detecting location.' };
  }
}

export function getCurrentIndiaLocation(
  lang: ValidLang = 'en'
): Promise<IndiaLocation & { lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation not supported'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const result = await reverseGeocodeIndia(latitude, longitude, lang);
        if (!result.location) {
          reject(new Error(result.error || 'Could not resolve GPS location in India.'));
          return;
        }
        resolve({
          ...result.location,
          lat: latitude,
          lon: longitude,
          lng: longitude,
        });
      },
      (err) => {
        reject(new Error(err?.message || 'Location permission denied.'));
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
}

export async function fetchWeather(location: IndiaLocation): Promise<WeatherData> {
  try {
    const params = new URLSearchParams({
      name: location.name || location.district,
      district: location.district || location.name,
      state: location.state || 'India',
    });
    if (location.pincode) params.set('pincode', location.pincode);
    if (typeof location.lat === 'number' && Number.isFinite(location.lat)) params.set('lat', String(location.lat));
    if (typeof location.lon === 'number' && Number.isFinite(location.lon)) params.set('lon', String(location.lon));

    const res = await fetch(`/api/weather?${params.toString()}`);
    if (!res.ok) throw new Error('Weather unavailable');
    return (await res.json()) as WeatherData;
  } catch {
    return buildFallbackWeather(location.name, location.district, location.state, location.pincode);
  }
}

const SCAN_HISTORY_KEY = 'veylor_crop_scan_history_v1';
const SCAN_HISTORY_MAX = 20;

export function getCropScanHistory(): CropDiagnosis[] {
  const saved = readLS<unknown>(SCAN_HISTORY_KEY, []);
  if (!Array.isArray(saved)) return [];
  return saved.filter(
    (item): item is CropDiagnosis =>
      Boolean(item && typeof item === 'object' && typeof (item as CropDiagnosis).id === 'string')
  );
}

export function saveCropScanToHistory(diagnosis: CropDiagnosis): CropDiagnosis[] {
  const existing = getCropScanHistory();
  const filtered = existing.filter((d) => d.id !== diagnosis.id);
  const updated = [diagnosis, ...filtered].slice(0, SCAN_HISTORY_MAX);
  writeLS(SCAN_HISTORY_KEY, updated);
  return updated;
}

export function deleteCropScanFromHistory(id: string): CropDiagnosis[] {
  const updated = getCropScanHistory().filter((d) => d.id !== id);
  writeLS(SCAN_HISTORY_KEY, updated);
  return updated;
}

export function clearCropScanHistory(): CropDiagnosis[] {
  writeLS(SCAN_HISTORY_KEY, []);
  return [];
}

export async function scanCropLeaf(payload: {
  imageBase64: string;
  mimeType: string;
  cropHint?: string;
  lang: ValidLang;
  locationLabel?: string;
}): Promise<{ diagnosis?: CropDiagnosis; error?: string; code?: string }> {
  try {
    const res = await fetch('/api/scan-crop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      return { error: data.error || 'Could not analyze image.', code: data.code };
    }
    return { diagnosis: data as CropDiagnosis };
  } catch {
    return {
      error: 'Network unavailable. Check your connection or preview a sample leaf preset below.',
      code: 'OFFLINE',
    };
  }
}

export async function fetchMandiRates(
  district: DistrictId,
  crop: CropId,
  state?: string
): Promise<MandiRateData> {
  try {
    const params = new URLSearchParams({ district, crop });
    if (state) params.set('state', state);
    const res = await fetch(`/api/mandi-rates?${params.toString()}`);
    if (!res.ok) throw new Error('Mandi unavailable');
    return (await res.json()) as MandiRateData;
  } catch {
    return buildMandiData(district, crop, state);
  }
}

// Traceability & QR Verification
export function getSavedCertificates(): TrustCertificate[] {
  return readLS<TrustCertificate[]>(KEYS.certs, SEED_CERTIFICATES);
}

export function saveCertificate(cert: TrustCertificate): TrustCertificate {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const record: TrustCertificate = { ...cert, syncStatus: isOnline ? 'synced' : 'pending' };
  const existing = getSavedCertificates();
  writeLS(KEYS.certs, [record, ...existing]);
  if (!isOnline) {
    enqueueOfflineAction('qr', `QR Batch ${cert.id}`, record);
  }
  return record;
}

export async function verifyBatchById(batchId: string): Promise<TrustCertificate | null> {
  const clean = batchId.trim().toUpperCase();
  if (!clean) return null;
  const localMatch = getSavedCertificates().find((c) => c.id.toUpperCase() === clean);
  if (localMatch) return localMatch;
  try {
    const res = await fetch(`/api/qr-verify?batchId=${encodeURIComponent(clean)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { certificate?: TrustCertificate };
    return data.certificate || null;
  } catch {
    return null;
  }
}

// B2B Portal & Bulk Bids
export async function fetchB2BLots(): Promise<B2BLot[]> {
  try {
    const res = await fetch('/api/b2b-orders');
    if (!res.ok) return INITIAL_B2B_LOTS;
    const data = (await res.json()) as { lots?: B2BLot[] };
    return data.lots && data.lots.length > 0 ? data.lots : INITIAL_B2B_LOTS;
  } catch {
    return INITIAL_B2B_LOTS;
  }
}

export function getSavedBids(): B2BBid[] {
  return readLS<B2BBid[]>(KEYS.bids, []);
}

export async function submitB2BBid(
  input: Omit<B2BBid, 'id' | 'createdAt' | 'status'>
): Promise<B2BBid> {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  let status: B2BBid['status'] = isOnline ? 'Submitted' : 'Pending Sync';
  if (isOnline) {
    try {
      const res = await fetch('/api/b2b-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!res.ok) status = 'Pending Sync';
    } catch {
      status = 'Pending Sync';
    }
  }
  const bid: B2BBid = {
    ...input,
    id: `bid-${Date.now()}`,
    createdAt: new Date().toISOString(),
    status,
  };
  writeLS(KEYS.bids, [bid, ...getSavedBids()]);
  if (status === 'Pending Sync') {
    enqueueOfflineAction('b2b-bid', `B2B Bid: ${input.companyName}`, input);
  }
  return bid;
}

// Drone Spraying Booking
export function getDroneBookings(): DroneBooking[] {
  return readLS<DroneBooking[]>(KEYS.drones, []);
}

export async function createDroneBooking(
  input: Omit<DroneBooking, 'id' | 'createdAt' | 'status'>
): Promise<DroneBooking> {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  let status: DroneBooking['status'] = isOnline ? 'Confirmed' : 'Pending Sync';
  if (isOnline) {
    try {
      const res = await fetch('/api/drone-bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!res.ok) status = 'Pending Sync';
    } catch {
      status = 'Pending Sync';
    }
  }
  const booking: DroneBooking = {
    ...input,
    id: `drn-${Date.now()}`,
    createdAt: new Date().toISOString(),
    status,
  };
  writeLS(KEYS.drones, [booking, ...getDroneBookings()]);
  if (status === 'Pending Sync') {
    enqueueOfflineAction('drone', `Drone Slot: ${input.acres} ac`, input);
  }
  return booking;
}

// Community Posts
export async function fetchCommunityPosts(): Promise<CommunityPost[]> {
  const local = readLS<CommunityPost[]>(KEYS.posts, INITIAL_COMMUNITY_POSTS);
  try {
    const res = await fetch('/api/community-posts');
    if (!res.ok) return local;
    const data = (await res.json()) as { posts: CommunityPost[] };
    const mergedMap = new Map<string, CommunityPost>();
    [...local, ...data.posts].forEach((p) => mergedMap.set(p.id, p));
    const merged = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    writeLS(KEYS.posts, merged);
    return merged;
  } catch {
    return local;
  }
}

export async function createCommunityPost(
  input: Omit<CommunityPost, 'id' | 'createdAt'>
): Promise<CommunityPost> {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const optimistic: CommunityPost = {
    ...input,
    id: `c-${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  let saved = optimistic;
  let queued = false;
  if (isOnline) {
    try {
      const res = await fetch('/api/community-posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (res.ok) {
        const data = (await res.json()) as { post: CommunityPost };
        saved = data.post;
      } else {
        queued = true;
      }
    } catch {
      queued = true;
    }
  } else {
    queued = true;
  }
  const existing = readLS<CommunityPost[]>(KEYS.posts, INITIAL_COMMUNITY_POSTS);
  writeLS(KEYS.posts, [saved, ...existing]);
  if (queued) enqueueOfflineAction('community', `Listing: ${input.title}`, input);
  return saved;
}

// Diary (Khata)
export async function fetchDiaryEntries(): Promise<DiaryEntry[]> {
  const local = readLS<DiaryEntry[]>(KEYS.diary, INITIAL_DIARY_ENTRIES);
  try {
    const res = await fetch('/api/diary');
    if (!res.ok) return local;
    const data = (await res.json()) as { entries: DiaryEntry[] };
    if (local.length === 0 && data.entries.length > 0) {
      writeLS(KEYS.diary, data.entries);
      return data.entries;
    }
    return local;
  } catch {
    return local;
  }
}

export async function saveDiaryEntry(entry: Omit<DiaryEntry, 'id'>): Promise<DiaryEntry> {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  let syncStatus: 'synced' | 'pending' = isOnline ? 'synced' : 'pending';
  let saved: DiaryEntry = { ...entry, id: `d-${Date.now()}`, syncStatus };
  if (isOnline) {
    try {
      const res = await fetch('/api/diary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
      });
      if (res.ok) {
        const data = (await res.json()) as { entry: DiaryEntry };
        saved = { ...data.entry, syncStatus: 'synced' };
      } else {
        syncStatus = 'pending';
        saved.syncStatus = 'pending';
      }
    } catch {
      syncStatus = 'pending';
      saved.syncStatus = 'pending';
    }
  }
  const list = readLS<DiaryEntry[]>(KEYS.diary, INITIAL_DIARY_ENTRIES);
  writeLS(KEYS.diary, [saved, ...list]);
  if (syncStatus === 'pending') {
    enqueueOfflineAction('diary', `Khata: ${entry.description.slice(0, 28)}`, entry);
  }
  return saved;
}

export async function removeDiaryEntry(id: string): Promise<void> {
  const list = readLS<DiaryEntry[]>(KEYS.diary, INITIAL_DIARY_ENTRIES);
  writeLS(
    KEYS.diary,
    list.filter((e) => e.id !== id)
  );
  try {
    await fetch(`/api/diary/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // ignore offline error
  }
}

export function parseVoiceKhataEntry(transcript: string): Omit<DiaryEntry, 'id'> {
  const text = transcript.trim();
  const lower = text.toLowerCase();
  let amount = 0;
  const rupeeMatch =
    text.match(/(?:₹|rs\.?|inr)\s*([\d,]+)/i) ||
    text.match(/([\d,]+)\s*(?:rupees|rs|₹|kharchu|రూపాయలు|ఖర్చు)/i);
  if (rupeeMatch) {
    amount = parseInt(rupeeMatch[1].replace(/,/g, ''), 10) || 0;
  } else {
    const numbers = Array.from(text.matchAll(/\b(\d{2,7})\b/g)).map((m) => parseInt(m[1], 10));
    if (numbers.length > 0) amount = Math.max(...numbers);
  }

  let acres: number | undefined;
  const acreMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:acres?|acre|ఎకరాలు|ఎకరా|ekara)/i);
  if (acreMatch) acres = parseFloat(acreMatch[1]);

  const isIncome = /(sold|sell|income|earned|ammaka|ammanu|అమ్మాను|ఆదాయం|harvested|profit|లాభం)/i.test(lower);
  const type: DiaryEntry['type'] = isIncome ? 'income' : amount > 0 ? 'expense' : 'activity';

  let category: DiaryEntry['category'] = 'Other';
  if (/(neem|spray|panchagavya|agniastram|kottanu|కొట్టాను|పిచికారీ|వేప)/i.test(lower)) category = 'Spray';
  else if (/(seed|beejamrutham|sow|విత్తన|నారు)/i.test(lower)) category = 'Seed';
  else if (/(jeevamrutham|compost|manure|dung|urine|జీవామృతం|ఎరువు)/i.test(lower)) category = 'Input';
  else if (/(labor|labour|coolie|weed|కూలీ|కలుపు)/i.test(lower)) category = 'Labor';
  else if (isIncome || /(harvest|quintal|కోత)/i.test(lower)) category = 'Harvest';

  return {
    date: new Date().toISOString().slice(0, 10),
    type,
    category,
    description: text,
    amount,
    acres,
    rawTranscript: text,
  };
}

export function openWhatsAppShare(message: string): void {
  try {
    const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  } catch {
    // ignore if blocked in sandbox
  }
}

export async function askVoiceAssistant(params: {
  question: string;
  lang: Language;
  location: IndiaLocation;
  crop: SelectedCrop;
  weather: WeatherData | null;
}): Promise<VoiceAssistantResponse> {
  const { question, lang, location, crop, weather } = params;
  const sprayWindow = weather
    ? lang === 'te'
      ? weather.sprayWindow.te
      : weather.sprayWindow.en
    : undefined;

  const res = await fetch('/api/voice-assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      lang,
      location: {
        area: location.area || location.name,
        district: location.district,
        state: location.state,
        pincode: location.pincode,
      },
      crop: {
        name: crop.name,
        category: crop.category,
      },
      weather: weather
        ? {
            tempC: weather.tempC,
            rainChance: weather.rainChance,
            windKmh: weather.windKmh,
            humidity: weather.humidity,
            spraySuitability: weather.spraySuitability || weather.sprayQuality,
            sprayWindow,
          }
        : undefined,
    }),
  });

  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) errMsg = body.error;
    } catch {
      // ignore json parse error
    }
    throw new Error(errMsg);
  }

  return (await res.json()) as VoiceAssistantResponse;
}

const PHI_STORAGE_KEY = 'veylor_phi_records_v1';

export async function extractSprayLabelDose(params: {
  imageBase64: string;
  mimeType: string;
  lang: Language;
}): Promise<LabelDoseResult> {
  const res = await fetch('/api/extract-label-dose', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    let errMsg = `Label read failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) errMsg = body.error;
    } catch {
      // ignore json parse error
    }
    throw new Error(errMsg);
  }
  return (await res.json()) as LabelDoseResult;
}

export function getPhiRecords(): PhiRecord[] {
  const records = readLS<PhiRecord[]>(PHI_STORAGE_KEY, []);
  return Array.isArray(records) ? records : [];
}

export function savePhiRecord(record: PhiRecord): PhiRecord[] {
  const existing = getPhiRecords();
  const next = [record, ...existing.filter((r) => r.id !== record.id)].slice(0, 30);
  writeLS(PHI_STORAGE_KEY, next);
  return next;
}

export function deletePhiRecord(id: string): PhiRecord[] {
  const next = getPhiRecords().filter((r) => r.id !== id);
  writeLS(PHI_STORAGE_KEY, next);
  return next;
}

const PEST_ALERTS_KEY = 'veylor_anonymous_pest_alerts_v1';
const PEST_ALERTS_INIT_KEY = 'veylor_anonymous_pest_alerts_init_v1';
const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

function seedDemoPestAlerts(): AnonymousPestAlert[] {
  const now = Date.now();
  return [
    {
      id: 'demo-pest-1',
      pincode: '522002',
      district: 'Guntur',
      cropName: 'Chilli',
      pestName: 'Thrips',
      severity: 'High',
      timestamp: new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'demo-pest-2',
      pincode: '522002',
      district: 'Guntur',
      cropName: 'Paddy',
      pestName: 'Brown Spot',
      severity: 'Moderate',
      timestamp: new Date(now - 5 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'demo-pest-3',
      pincode: '500001',
      district: 'Hyderabad',
      cropName: 'Tomato',
      pestName: 'Leaf Curl Virus',
      severity: 'Moderate',
      timestamp: new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ];
}

export function getAnonymousPestAlerts(): AnonymousPestAlert[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const initialized = window.localStorage.getItem(PEST_ALERTS_INIT_KEY);
    if (!initialized) {
      const seeded = seedDemoPestAlerts();
      writeLS(PEST_ALERTS_KEY, seeded);
      window.localStorage.setItem(PEST_ALERTS_INIT_KEY, '1');
      return seeded;
    }
  } catch {
    return [];
  }

  const cutoff = Date.now() - FOURTEEN_DAYS_MS;
  const raw = readLS<AnonymousPestAlert[]>(PEST_ALERTS_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((a) => {
      const ts = new Date(a.timestamp).getTime();
      return Number.isFinite(ts) && ts >= cutoff;
    })
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

export function addAnonymousPestAlert(input: {
  pincode?: string;
  district: string;
  cropName: string;
  pestName: string;
  severity: 'Low' | 'Moderate' | 'High';
}): AnonymousPestAlert {
  // Strictly non-personal payload only
  const alert: AnonymousPestAlert = {
    id: `anon-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    pincode: (input.pincode || '').replace(/\D/g, '').slice(0, 6),
    district: input.district.trim().slice(0, 80),
    cropName: input.cropName.trim().slice(0, 80),
    pestName: input.pestName.trim().slice(0, 100),
    severity:
      input.severity === 'High' || input.severity === 'Moderate' || input.severity === 'Low'
        ? input.severity
        : 'Moderate',
    timestamp: new Date().toISOString(),
  };

  const existing = getAnonymousPestAlerts();
  const next = [alert, ...existing].slice(0, 60);
  writeLS(PEST_ALERTS_KEY, next);
  try {
    window.localStorage.setItem(PEST_ALERTS_INIT_KEY, '1');
    window.dispatchEvent(new CustomEvent('veylor:pest-alerts-updated'));
  } catch {
    // ignore event errors
  }
  return alert;
}

export function getNearbyPestAlerts(
  pincode?: string,
  district?: string
): AnonymousPestAlert[] {
  const all = getAnonymousPestAlerts();
  const cleanPin = (pincode || '').replace(/\D/g, '').slice(0, 6);
  const cleanDist = (district || '').trim().toLowerCase();
  if (!cleanPin && !cleanDist) return all.slice(0, 5);

  return all.filter((a) => {
    const pinMatch = cleanPin.length === 6 && a.pincode === cleanPin;
    const distMatch = cleanDist.length >= 2 && a.district.trim().toLowerCase() === cleanDist;
    return pinMatch || distMatch;
  });
}



