import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { CROP_CATEGORIES, filterCropsCatalog } from './src/data/cropsCatalog';
import {
  CROPS,
  INITIAL_B2B_LOTS,
  INITIAL_COMMUNITY_POSTS,
  INITIAL_DIARY_ENTRIES,
  SEED_CERTIFICATES,
  buildFallbackWeather,
  buildMandiData,
} from './src/data/farmData';
import type {
  B2BBid,
  CommunityPost,
  CropCategory,
  CropId,
  DiaryEntry,
  DistrictId,
  DroneBooking,
  IndiaLocation,
  Language,
  TrustCertificate,
  WeatherData,
} from './src/types';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '12mb' }));

// In-memory backing stores (client mirrors to localStorage + Offline Queue Manager)
const communityPosts: CommunityPost[] = [...INITIAL_COMMUNITY_POSTS];
const diaryEntries: DiaryEntry[] = [...INITIAL_DIARY_ENTRIES];
const certificates: TrustCertificate[] = [...SEED_CERTIFICATES];
const b2bBids: B2BBid[] = [];
const droneBookings: DroneBooking[] = [];

// Helper: safe fetch with timeout against strictly allowlisted external HTTPS origins
async function safeJsonFetch<T>(url: string, headers?: Record<string, string>, timeoutMs = 7000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...headers,
      },
    });
    if (!res.ok) {
      throw new Error(`Upstream HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

function formatLocationLabel(name: string, district: string, state: string, pincode?: string): string {
  const parts = [name];
  if (district && district.toLowerCase() !== name.toLowerCase()) parts.push(district);
  if (state && state.toLowerCase() !== district.toLowerCase() && state.toLowerCase() !== name.toLowerCase()) {
    parts.push(state);
  }
  const base = parts.filter(Boolean).join(', ');
  return pincode ? `${base} · ${pincode}` : base;
}

const SUPPORTED_LANGS = new Set(['en', 'te', 'hi', 'ta', 'kn', 'ml', 'mr', 'bn', 'gu']);

function normalizeLangParam(raw: unknown): string {
  const code = String(raw || 'en').toLowerCase().slice(0, 2);
  return SUPPORTED_LANGS.has(code) ? code : 'en';
}

function buildAcceptLanguage(lang: string): string {
  if (lang === 'en') return 'en-IN,en;q=0.9';
  return `${lang}-IN,${lang};q=0.95,en-IN;q=0.8,en;q=0.7`;
}

const LOCATION_CACHE_MAX = 500;
const LOCATION_CACHE_TTL_MS = 30 * 60 * 1000;
const locationServerCache = new Map<string, { results: IndiaLocation[]; expiresAt: number }>();

function getServerLocationCache(key: string): IndiaLocation[] | null {
  const entry = locationServerCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    locationServerCache.delete(key);
    return null;
  }
  return entry.results;
}

function setServerLocationCache(key: string, results: IndiaLocation[]): void {
  if (locationServerCache.size >= LOCATION_CACHE_MAX) {
    const oldestKey = locationServerCache.keys().next().value;
    if (oldestKey !== undefined) locationServerCache.delete(oldestKey);
  }
  locationServerCache.set(key, { results, expiresAt: Date.now() + LOCATION_CACHE_TTL_MS });
}

// 1a. All-India 6-Digit PIN Code Lookup via India Post API (api.postalpincode.in)
app.get('/api/location/pincode', async (req: Request, res: Response) => {
  const code = String(req.query.code || '').trim();
  const lang = normalizeLangParam(req.query.lang);
  if (!/^[1-9]\d{5}$/.test(code)) {
    res.status(400).json({ error: 'Enter a valid 6-digit Indian PIN code (starting with 1–9).', results: [] });
    return;
  }
  const cacheKey = `${lang}:pin:${code}`;
  const cached = getServerLocationCache(cacheKey);
  if (cached) {
    res.json({ results: cached, provider: 'india-post', lang, cached: true });
    return;
  }
  try {
    const payload = await safeJsonFetch<
      {
        Status?: string;
        Message?: string;
        PostOffice?: {
          Name?: string;
          Block?: string;
          District?: string;
          Division?: string;
          Region?: string;
          State?: string;
          Country?: string;
          Pincode?: string;
        }[] | null;
      }[]
    >(`https://api.postalpincode.in/pincode/${encodeURIComponent(code)}`);

    const first = Array.isArray(payload) ? payload[0] : undefined;
    if (!first || first.Status !== 'Success' || !Array.isArray(first.PostOffice) || first.PostOffice.length === 0) {
      res.status(404).json({ error: `No Indian post office found for PIN code ${code}.`, results: [] });
      return;
    }

    const seen = new Set<string>();
    const results: IndiaLocation[] = [];
    for (const po of first.PostOffice) {
      const area = String(po.Name || po.Block || po.District || code).trim();
      const district = String(po.District || po.Division || area).trim();
      const state = String(po.State || 'India').trim();
      const pincode = String(po.Pincode || code).trim();
      const key = `${area.toLowerCase()}|${district.toLowerCase()}|${state.toLowerCase()}|${pincode}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const displayLabel = formatLocationLabel(area, district, state, pincode);
      results.push({
        id: `pin-${pincode}-${results.length}`,
        name: area,
        area,
        district,
        state,
        pincode,
        displayLabel,
        label: displayLabel,
        country: 'IN',
        source: 'india-post',
      });
    }

    setServerLocationCache(cacheKey, results);
    res.json({ results, provider: 'india-post', lang });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to reach India Post PIN API.';
    console.error('[Veylor /api/location/pincode error]:', msg);
    res.status(502).json({ error: 'PIN code service temporarily unavailable. Please try again.', results: [] });
  }
});

// 1b. All-India Place Search (States, UTs, Districts, Cities, Towns, Villages) restricted strictly to IN
app.get('/api/location/search', async (req: Request, res: Response) => {
  const q = String(req.query.q || '').trim().slice(0, 100);
  const lang = normalizeLangParam(req.query.lang);
  if (q.length < 2) {
    res.json({ results: [] });
    return;
  }

  const cacheKey = `${lang}:q:${q.toLowerCase()}`;
  const cached = getServerLocationCache(cacheKey);
  if (cached) {
    res.json({ results: cached, provider: 'nominatim-in', lang, cached: true });
    return;
  }

  try {
    const searchUrl =
      `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=in&limit=10&q=${encodeURIComponent(q)}`;
    const items = await safeJsonFetch<
      {
        place_id?: number;
        name?: string;
        display_name?: string;
        lat?: string;
        lon?: string;
        address?: {
          village?: string;
          hamlet?: string;
          town?: string;
          city?: string;
          suburb?: string;
          county?: string;
          state_district?: string;
          city_district?: string;
          state?: string;
          region?: string;
          postcode?: string;
          country_code?: string;
        };
      }[]
    >(searchUrl, {
      'User-Agent': 'VeylorAgriPWA/1.0 (contact: support@veylor.example)',
      'Accept-Language': buildAcceptLanguage(lang),
    });

    const seen = new Set<string>();
    const results: IndiaLocation[] = [];

    for (const item of Array.isArray(items) ? items : []) {
      const addr = item.address || {};
      if (addr.country_code && addr.country_code.toLowerCase() !== 'in') continue;

      const area = String(
        addr.village ||
          addr.hamlet ||
          addr.town ||
          addr.city ||
          addr.suburb ||
          item.name ||
          (item.display_name ? item.display_name.split(',')[0] : q)
      ).trim();
      const district = String(
        addr.state_district || addr.city_district || addr.county || addr.city || addr.town || area
      )
        .replace(/\s+District$/i, '')
        .trim();
      const state = String(addr.state || addr.region || 'India').trim();
      const rawPin = String(addr.postcode || '').trim();
      const pincode = /^[1-9]\d{5}$/.test(rawPin) ? rawPin : undefined;
      const lat = item.lat ? Number(item.lat) : undefined;
      const lon = item.lon ? Number(item.lon) : undefined;

      const key = `${area.toLowerCase()}|${district.toLowerCase()}|${state.toLowerCase()}|${pincode || ''}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const displayLabel = formatLocationLabel(area, district, state, pincode);
      results.push({
        id: `in-${item.place_id || results.length}`,
        name: area,
        area,
        district,
        state,
        pincode,
        displayLabel,
        label: displayLabel,
        country: 'IN',
        lat: Number.isFinite(lat) ? lat : undefined,
        lon: Number.isFinite(lon) ? lon : undefined,
        source: 'nominatim',
      });
    }

    setServerLocationCache(cacheKey, results);
    res.json({ results, provider: 'nominatim-in', lang });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Place search failed.';
    console.error('[Veylor /api/location/search error]:', msg);
    res.status(502).json({ error: 'Place search temporarily unavailable. Please try again.', results: [] });
  }
});

// 1c. Reverse Geocode Coordinates to Indian Location (GPS button)
app.get('/api/location/reverse', async (req: Request, res: Response) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  const lang = normalizeLangParam(req.query.lang);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    res.status(400).json({ error: 'Invalid coordinates.' });
    return;
  }
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}`;
    const item = await safeJsonFetch<{
      place_id?: number;
      name?: string;
      display_name?: string;
      address?: {
        village?: string;
        hamlet?: string;
        town?: string;
        city?: string;
        suburb?: string;
        county?: string;
        state_district?: string;
        city_district?: string;
        state?: string;
        postcode?: string;
        country_code?: string;
      };
    }>(url, {
      'User-Agent': 'VeylorAgriPWA/1.0 (contact: support@veylor.example)',
      'Accept-Language': buildAcceptLanguage(lang),
    });

    const addr = item.address || {};
    if (addr.country_code && addr.country_code.toLowerCase() !== 'in') {
      res.status(400).json({ error: 'Detected location is outside India. Please search an Indian place or PIN code.' });
      return;
    }

    const area = String(addr.village || addr.hamlet || addr.town || addr.city || addr.suburb || item.name || 'My Location').trim();
    const district = String(addr.state_district || addr.city_district || addr.county || addr.city || area)
      .replace(/\s+District$/i, '')
      .trim();
    const state = String(addr.state || 'India').trim();
    const rawPin = String(addr.postcode || '').trim();
    const pincode = /^[1-9]\d{5}$/.test(rawPin) ? rawPin : undefined;
    const displayLabel = formatLocationLabel(area, district, state, pincode);

    const location: IndiaLocation = {
      id: `gps-${item.place_id || Date.now()}`,
      name: area,
      area,
      district,
      state,
      pincode,
      displayLabel,
      label: displayLabel,
      country: 'IN',
      lat,
      lon,
      source: 'geolocation',
    };
    res.json({ location, lang });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Reverse geocode failed.';
    console.error('[Veylor /api/location/reverse error]:', msg);
    res.status(502).json({ error: 'Could not resolve your GPS location. Please search manually.' });
  }
});

const COORDS_CACHE_MAX = 300;
const coordsCache = new Map<string, { lat: number; lon: number; expiresAt: number }>();
const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;
const weatherCache = new Map<string, { data: WeatherData; expiresAt: number }>();

async function resolveIndianCoords(name: string, district: string, state: string, pincode?: string): Promise<{ lat: number; lon: number } | null> {
  const key = `${pincode || ''}|${name}|${district}|${state}`.toLowerCase();
  const cached = coordsCache.get(key);
  if (cached && Date.now() <= cached.expiresAt) {
    return { lat: cached.lat, lon: cached.lon };
  }
  const queryText = pincode && /^[1-9]\d{5}$/.test(pincode)
    ? `${pincode}, India`
    : [district || name, state !== 'India' ? state : '', 'India'].filter(Boolean).join(', ');
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&limit=1&q=${encodeURIComponent(queryText)}`;
    const items = await safeJsonFetch<{ lat?: string; lon?: string }[]>(url, {
      'User-Agent': 'VeylorAgriPWA/1.0 (contact: support@veylor.example)',
      'Accept-Language': 'en',
    }, 5000);
    const first = Array.isArray(items) ? items[0] : undefined;
    const lat = first?.lat ? Number(first.lat) : NaN;
    const lon = first?.lon ? Number(first.lon) : NaN;
    if (Number.isFinite(lat) && Number.isFinite(lon) && lat >= 5 && lat <= 38 && lon >= 67 && lon <= 98) {
      if (coordsCache.size >= COORDS_CACHE_MAX) {
        const oldest = coordsCache.keys().next().value;
        if (oldest !== undefined) coordsCache.delete(oldest);
      }
      coordsCache.set(key, { lat, lon, expiresAt: Date.now() + 24 * 60 * 60 * 1000 });
      return { lat, lon };
    }
  } catch {
    // ignore geocode failure and fall back
  }
  return null;
}

function computeSpraySuitability(rainChance: number, windKmh: number, isThunder: boolean, isRain: boolean): 'Safe' | 'Caution' | 'Avoid' {
  if (isThunder || isRain || rainChance >= 60 || windKmh >= 20) return 'Avoid';
  if (rainChance >= 30 || windKmh >= 12) return 'Caution';
  return 'Safe';
}

// 1d. Live Weather, Safety Alerts & Village Pest Radar API (Works for ALL of India via Open-Meteo)
app.get('/api/weather', async (req: Request, res: Response) => {
  const district = String(req.query.district || 'Guntur').trim().slice(0, 80);
  const name = String(req.query.name || district).trim().slice(0, 80);
  const state = String(req.query.state || 'India').trim().slice(0, 60);
  const pincode = req.query.pincode ? String(req.query.pincode).trim().slice(0, 6) : undefined;
  let lat = req.query.lat !== undefined ? Number(req.query.lat) : NaN;
  let lon = req.query.lon !== undefined ? Number(req.query.lon) : NaN;

  const fallback = buildFallbackWeather(name, district, state, pincode);

  // If coordinates are missing (e.g. India Post PIN selection), geocode within India to fetch real Open-Meteo data
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 5 || lat > 38 || lon < 67 || lon > 98) {
    const resolved = await resolveIndianCoords(name, district, state, pincode);
    if (resolved) {
      lat = resolved.lat;
      lon = resolved.lon;
    }
  }

  if (Number.isFinite(lat) && Number.isFinite(lon) && lat >= 5 && lat <= 38 && lon >= 67 && lon <= 98) {
    const wKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
    const cachedWeather = weatherCache.get(wKey);
    if (cachedWeather && Date.now() <= cachedWeather.expiresAt) {
      res.json({
        ...cachedWeather.data,
        district,
        locationName: name,
        state,
        pincode,
      });
      return;
    }

    try {
      const meteoUrl =
        `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(String(lat))}&longitude=${encodeURIComponent(String(lon))}` +
        `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&hourly=precipitation_probability&daily=precipitation_sum&past_days=3&forecast_days=2&timezone=Asia%2FKolkata`;
      const data = await safeJsonFetch<{
        current?: {
          temperature_2m?: number;
          relative_humidity_2m?: number;
          wind_speed_10m?: number;
          weather_code?: number;
        };
        hourly?: {
          precipitation_probability?: number[];
        };
        daily?: {
          precipitation_sum?: (number | null)[];
        };
      }>(meteoUrl);

      if (data.current) {
        const tempC = Math.round(data.current.temperature_2m ?? fallback.tempC);
        const humidity = Math.round(data.current.relative_humidity_2m ?? fallback.humidity);
        const windKmh = Math.round(data.current.wind_speed_10m ?? fallback.windKmh);
        const probs = data.hourly?.precipitation_probability || [];
        const todaySlice = probs.length >= 84 ? probs.slice(72, 84) : probs.slice(0, 12);
        const validProbs = todaySlice.filter((v) => typeof v === 'number' && Number.isFinite(v));
        const rainChance = validProbs.length > 0 ? Math.max(...validProbs) : fallback.rainChance;

        const dailyRain = Array.isArray(data.daily?.precipitation_sum)
          ? data.daily.precipitation_sum.map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0))
          : [];
        const recentRainMm =
          dailyRain.length >= 3
            ? Number((dailyRain[0] + dailyRain[1] + dailyRain[2]).toFixed(1))
            : 0;
        const forecastRainMm =
          dailyRain.length >= 5
            ? Number((dailyRain[3] + dailyRain[4]).toFixed(1))
            : dailyRain.length >= 4
              ? Number(dailyRain[3].toFixed(1))
              : 0;

        const code = data.current.weather_code ?? 0;

        const isThunder = code >= 95;
        const isRain = code >= 51 && code <= 82;
        const spraySuitability = computeSpraySuitability(rainChance, windKmh, isThunder, isRain);
        const sprayQuality: WeatherData['sprayQuality'] =
          spraySuitability === 'Avoid' ? 'Wait' : spraySuitability === 'Caution' ? 'Caution' : 'Optimal';

        const safetyLevel: WeatherData['safetyAlert']['level'] =
          isThunder || rainChance >= 70
            ? 'Warning'
            : isRain || windKmh >= 20 || tempC >= 38
              ? 'Watch'
              : 'Safe';

        const payload: WeatherData = {
          ...fallback,
          lat,
          lon,
          tempC,
          humidity,
          windKmh,
          rainChance,
          recentRainMm,
          forecastRainMm,
          sprayQuality,
          spraySuitability,
          condition: isThunder
            ? { en: 'Thunderstorm Active', te: 'ఉరుములు · మెరుపుల వర్షం' }
            : isRain
              ? { en: 'Rain Showers', te: 'వర్షపు జల్లులు' }
              : code >= 2
                ? { en: 'Partly Cloudy', te: 'పాక్షిక మేఘాలు' }
                : { en: 'Clear Sky', te: 'నిర్మలమైన ఆకాశం' },
          safetyAlert: {
            level: safetyLevel,
            title:
              safetyLevel === 'Warning'
                ? { en: 'Lightning & Storm Warning', te: 'పిడుగుల & తుఫాను హెచ్చరిక' }
                : safetyLevel === 'Watch'
                  ? { en: 'Weather Advisory Watch', te: 'వాతావరణ జాగ్రత్త సూచన' }
                  : { en: 'Field Conditions Safe', te: 'పొలం పనులకు సురక్షితం' },
            message:
              safetyLevel === 'Warning'
                ? {
                    en: `Active thunderstorm risk around ${name}. Pause spraying, drone flights, and stay indoors.`,
                    te: `${name} వద్ద పిడుగుల ప్రమాదం ఉంది. పొలం పనులు ఆపి సురక్షిత ప్రాంతానికి వెళ్లండి.`,
                  }
                : safetyLevel === 'Watch'
                  ? {
                      en: `Rain, wind (${windKmh} km/h), or heat (${tempC}°C) watch in ${name}. Schedule bio-sprays carefully.`,
                      te: `${name} వద్ద వర్షం, గాలి లేదా ఎండ జాగ్రత్త సూచన. సాయంత్రం మాత్రమే పిచికారీ చేయండి.`,
                    }
                  : {
                      en: `Calm live weather across ${name}, ${state}. No lightning alerts detected.`,
                      te: `${name} ప్రాంతంలో లైవ్ వాతావరణం సురక్షితంగా ఉంది.`,
                    },
            voiceWarning:
              safetyLevel === 'Warning'
                ? {
                    en: `Urgent warning for ${name}, ${state}. Thunderstorm risk detected. Avoid open fields and tall trees.`,
                    te: `${name} రైతులకు హెచ్చరిక. ఉరుములు మరియు పిడుగుల అవకాశం ఉంది. చెట్ల కింద నిలబడవద్దు.`,
                  }
                : {
                    en: `Live weather in ${name} is ${tempC} degrees with ${windKmh} km per hour wind and ${rainChance} percent rain chance.`,
                    te: `${name} లో ఉష్ణోగ్రత ${tempC} డిగ్రీలు, గాలి వేగం గంటకు ${windKmh} కిలోమీటర్లు, వర్షం అవకాశం ${rainChance} శాతం.`,
                  },
          },
          sprayAdvisory: {
            en:
              spraySuitability === 'Avoid'
                ? `Avoid spraying right now in ${name} due to high rain probability (${rainChance}%) or strong wind (${windKmh} km/h).`
                : spraySuitability === 'Caution'
                  ? `Use caution spraying in ${name} (rain ${rainChance}%, wind ${windKmh} km/h). Prefer calm evening hours.`
                  : `Ideal conditions in ${name} for Neem Oil (3 ml/L) or Panchagavya spray during ${fallback.sprayWindow.en}.`,
            te:
              spraySuitability === 'Avoid'
                ? `${name} లో వర్షం (${rainChance}%) లేదా గాలి (${windKmh} కి.మీ./గం.) ఎక్కువగా ఉన్నందున ఇప్పుడే పిచికారీ మానుకోండి.`
                : spraySuitability === 'Caution'
                  ? `${name} లో పిచికారీ చేసేటప్పుడు జాగ్రత్త వహించండి. ప్రశాంత సాయంత్రం వేళ ఎంచుకోండి.`
                  : `${name} లో ${fallback.sprayWindow.te} మధ్య వేప నూనె లేదా పంచగవ్య పిచికారీకి అనుకూలం.`,
          },
          updatedAt: new Date().toISOString(),
          provider: 'open-meteo-live',
        };

        if (weatherCache.size >= COORDS_CACHE_MAX) {
          const oldest = weatherCache.keys().next().value;
          if (oldest !== undefined) weatherCache.delete(oldest);
        }
        weatherCache.set(wKey, { data: payload, expiresAt: Date.now() + WEATHER_CACHE_TTL_MS });
        res.json(payload);
        return;
      }
    } catch {
      // gracefully fall through to fallback
    }
  }

  const fallbackSuitability = computeSpraySuitability(fallback.rainChance, fallback.windKmh, false, false);
  res.json({
    ...fallback,
    spraySuitability: fallbackSuitability,
    updatedAt: new Date().toISOString(),
    provider: 'veylor-all-india-advisory',
  });
});

const LANG_FULL_NAME: Record<Language, string> = {
  en: 'English',
  te: 'Telugu (తెలుగు)',
  hi: 'Hindi (हिन्दी)',
  ta: 'Tamil (தமிழ்)',
  kn: 'Kannada (ಕನ್ನಡ)',
  ml: 'Malayalam (മലയാളം)',
  mr: 'Marathi (मराठी)',
  bn: 'Bengali (বাংলা)',
  gu: 'Gujarati (ગુજરાતી)',
};

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

// 2. AI Crop Doctor — Real Gemini Vision API (Organic + Chemical guidance strictly in active app language)
app.post('/api/scan-crop', async (req: Request, res: Response) => {
  const { imageBase64, mimeType, cropHint, lang: rawLang, locationLabel } = req.body as {
    imageBase64?: string;
    mimeType?: string;
    cropHint?: string;
    lang?: string;
    locationLabel?: string;
  };

  if (!imageBase64 || typeof imageBase64 !== 'string') {
    res.status(400).json({ error: 'Please upload a clear crop leaf photo to analyze.' });
    return;
  }

  const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
  if (!cleanBase64 || cleanBase64.length > 10_500_000) {
    res.status(400).json({ error: 'Image is too large or invalid. Please upload a photo under 7 MB.' });
    return;
  }

  const safeMime = mimeType && ALLOWED_IMAGE_MIMES.has(mimeType.toLowerCase()) ? mimeType.toLowerCase() : 'image/jpeg';
  const lang = normalizeLangParam(rawLang) as Language;
  const targetLangName = LANG_FULL_NAME[lang] || 'English';
  const safeCropHint = typeof cropHint === 'string' ? cropHint.trim().slice(0, 80) : '';
  const safeLocation = typeof locationLabel === 'string' ? locationLabel.trim().slice(0, 120) : '';

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error: 'AI Vision key is not attached yet. Configure GEMINI_API_KEY in Settings > Secrets, or preview a sample leaf below.',
      code: 'KEY_NOT_CONFIGURED',
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are Veylor AI Crop Doctor, a practical plant pathologist and agronomist advising farmers across India. Inspect the uploaded plant/leaf photo carefully and respond STRICTLY in ${targetLangName}. Every human-readable string field in the JSON output (cropName, issueName, symptoms, organicSteps, chemicalSteps, prevention) MUST be written naturally in ${targetLangName} — do NOT mix English explanations unless writing a universally recognized active ingredient name in parentheses. Only keep the enum value "severity" as one of "Low", "Moderate", or "High". Provide BOTH: (1) 2 to 3 practical organic/natural treatment steps (e.g., Cold-Pressed Neem Oil, Jeevamrutham, Panchagavya, Agniastram, Trichoderma, sticky traps, sour buttermilk) and (2) 1 to 2 practical, standard Indian agricultural chemical treatment options with accurate dosage and a clear safetyNote (protective gear, wind/rain timing, pre-harvest interval). If the plant looks healthy, state that clearly and give preventive care steps.`,
      input: [
        { type: 'image', mime_type: safeMime, data: cleanBase64 },
        {
          type: 'text',
          text: `Analyze this plant/leaf photo${safeCropHint ? ` (farmer crop hint: ${safeCropHint})` : ''}${safeLocation ? ` from ${safeLocation}` : ''}. Identify the crop name, detected disease or pest, severity, visible symptoms, practical organic treatment steps, practical chemical treatment steps (with safety precautions), and prevention advice. Write strictly in ${targetLangName}.`,
        },
      ],
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            cropName: { type: 'string' },
            issueName: { type: 'string' },
            severity: { type: 'string', enum: ['Low', 'Moderate', 'High'] },
            confidence: { type: 'integer' },
            symptoms: { type: 'string' },
            organicSteps: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  remedy: { type: 'string' },
                  dosage: { type: 'string' },
                  instruction: { type: 'string' },
                  timing: { type: 'string' },
                },
                required: ['remedy', 'dosage', 'instruction', 'timing'],
              },
            },
            chemicalSteps: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  product: { type: 'string' },
                  dosage: { type: 'string' },
                  instruction: { type: 'string' },
                  safetyNote: { type: 'string' },
                },
                required: ['product', 'dosage', 'instruction', 'safetyNote'],
              },
            },
            prevention: { type: 'string' },
          },
          required: [
            'cropName',
            'issueName',
            'severity',
            'confidence',
            'symptoms',
            'organicSteps',
            'chemicalSteps',
            'prevention',
          ],
        },
      },
    });

    const text = interaction.output_text?.trim();
    if (!text) throw new Error('Empty diagnosis returned from AI model.');
    const parsed = JSON.parse(text) as {
      cropName?: string;
      issueName?: string;
      severity?: 'Low' | 'Moderate' | 'High';
      confidence?: number;
      symptoms?: string;
      organicSteps?: { remedy: string; dosage: string; instruction: string; timing: string }[];
      chemicalSteps?: { product: string; dosage: string; instruction: string; safetyNote: string }[];
      prevention?: string;
    };

    const organicSteps = Array.isArray(parsed.organicSteps) ? parsed.organicSteps : [];
    const chemicalSteps = Array.isArray(parsed.chemicalSteps) ? parsed.chemicalSteps : [];
    const cropName = String(parsed.cropName || safeCropHint || 'Crop').trim();
    const issueName = String(parsed.issueName || 'Issue Detected').trim();
    const symptoms = String(parsed.symptoms || '').trim();
    const prevention = String(parsed.prevention || '').trim();
    const severity: 'Low' | 'Moderate' | 'High' =
      parsed.severity === 'High' || parsed.severity === 'Moderate' || parsed.severity === 'Low'
        ? parsed.severity
        : 'Moderate';
    const confidence = Math.max(0, Math.min(100, Math.round(Number(parsed.confidence) || 82)));

    res.json({
      id: `diag-${Date.now()}`,
      language: lang,
      locationLabel: safeLocation || undefined,
      cropName,
      issueName,
      severity,
      confidence,
      symptoms,
      prevention,
      organicSteps,
      chemicalSteps,
      // Legacy bilingual fields populated cleanly for backwards compatibility
      crop: cropName,
      cropTe: cropName,
      diseaseEn: issueName,
      diseaseTe: issueName,
      symptomsEn: symptoms,
      symptomsTe: symptoms,
      preventionEn: prevention,
      preventionTe: prevention,
      naturalSteps: organicSteps.map((s) => ({
        remedy: s.remedy,
        remedyTe: s.remedy,
        dosage: s.dosage,
        dosageTe: s.dosage,
        instruction: s.instruction,
        instructionTe: s.instruction,
        timing: s.timing,
        timingTe: s.timing,
      })),
      source: 'gemini-vision',
      analyzedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to analyze leaf photo right now.';
    console.error('[Veylor /api/scan-crop error]:', message);
    res.status(500).json({ error: message });
  }
});

// 2b. Voice-First Zero-Type Assistant — Gemini Q&A with saved crop, India location & weather context
app.post('/api/voice-assistant', async (req: Request, res: Response) => {
  const { question, lang: rawLang, location, crop, weather } = req.body as {
    question?: string;
    lang?: string;
    location?: { area?: string; district?: string; state?: string; pincode?: string };
    crop?: { name?: string; category?: string };
    weather?: {
      tempC?: number;
      rainChance?: number;
      windKmh?: number;
      humidity?: number;
      spraySuitability?: string;
      sprayWindow?: string;
    };
  };

  const safeQuestion = typeof question === 'string' ? question.trim().slice(0, 400) : '';
  if (!safeQuestion) {
    res.status(400).json({ error: 'Please ask a farming question first.' });
    return;
  }

  const lang = normalizeLangParam(rawLang) as Language;
  const targetLangName = LANG_FULL_NAME[lang] || 'English';

  const locParts = [
    typeof location?.area === 'string' ? location.area.trim().slice(0, 60) : '',
    typeof location?.district === 'string' ? location.district.trim().slice(0, 60) : '',
    typeof location?.state === 'string' ? location.state.trim().slice(0, 60) : '',
  ].filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx);
  const locStr = locParts.join(', ') || 'India';
  const pinStr =
    typeof location?.pincode === 'string' && /^[1-9]\d{5}$/.test(location.pincode.trim())
      ? ` (PIN ${location.pincode.trim()})`
      : '';
  const cropName =
    typeof crop?.name === 'string' && crop.name.trim() ? crop.name.trim().slice(0, 80) : 'general crops';

  const weatherLines: string[] = [];
  if (weather && typeof weather === 'object') {
    if (typeof weather.tempC === 'number' && Number.isFinite(weather.tempC)) {
      weatherLines.push(`Temperature: ${Math.round(weather.tempC)}°C`);
    }
    if (typeof weather.rainChance === 'number' && Number.isFinite(weather.rainChance)) {
      weatherLines.push(`Rain chance: ${Math.round(weather.rainChance)}%`);
    }
    if (typeof weather.windKmh === 'number' && Number.isFinite(weather.windKmh)) {
      weatherLines.push(`Wind: ${Math.round(weather.windKmh)} km/h`);
    }
    if (typeof weather.humidity === 'number' && Number.isFinite(weather.humidity)) {
      weatherLines.push(`Humidity: ${Math.round(weather.humidity)}%`);
    }
    if (typeof weather.spraySuitability === 'string' && weather.spraySuitability.trim()) {
      weatherLines.push(`Spray suitability: ${weather.spraySuitability.trim().slice(0, 20)}`);
    }
    if (typeof weather.sprayWindow === 'string' && weather.sprayWindow.trim()) {
      weatherLines.push(`Best spray window: ${weather.sprayWindow.trim().slice(0, 60)}`);
    }
  }
  const weatherContext = weatherLines.length > 0 ? weatherLines.join(', ') : 'Not available';

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error: 'Gemini voice assistant key is not configured yet.',
      code: 'KEY_NOT_CONFIGURED',
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are Veylor, a warm, practical voice farming assistant for farmers across India. Respond STRICTLY in ${targetLangName} using simple, everyday spoken language that a farmer can understand easily when read aloud. Every single field in the JSON output (headline, answer, actionTips) MUST be written naturally in ${targetLangName}. Keep "headline" very short (3 to 7 words). Keep "answer" short, clear, and conversational (2 to 3 concise sentences, under 65 words, NO markdown, NO bullet symbols, NO emojis) so it sounds natural via text-to-speech. Include 2 to 3 ultra-short practical "actionTips" (each under 12 words). Prefer safe, practical, zero-chemical/organic advice where effective and always factor in the farmer's current crop, India location, and live weather/spray suitability.`,
      input: `Farmer's spoken question: "${safeQuestion}"

Farmer Context:
- Location: ${locStr}${pinStr}
- Saved Crop: ${cropName}
- Current Weather: ${weatherContext}

Give a short, practical, farmer-friendly voice answer strictly in ${targetLangName}.`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: { type: 'string' },
            answer: { type: 'string' },
            actionTips: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['headline', 'answer', 'actionTips'],
        },
      },
    });

    const text = interaction.output_text?.trim();
    if (!text) throw new Error('Empty answer returned from AI model.');
    const parsed = JSON.parse(text) as {
      headline?: string;
      answer?: string;
      actionTips?: string[];
    };

    const headline = String(parsed.headline || '').trim();
    const answer = String(parsed.answer || '').trim();
    const actionTips = Array.isArray(parsed.actionTips)
      ? parsed.actionTips
          .map((t) => String(t || '').trim())
          .filter(Boolean)
          .slice(0, 3)
      : [];

    if (!answer) throw new Error('No spoken answer returned.');

    res.json({
      headline,
      answer,
      actionTips,
      language: lang,
      source: 'gemini-voice',
      answeredAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to answer right now.';
    console.error('[Veylor /api/voice-assistant error]:', message);
    res.status(500).json({ error: message });
  }
});

// 2c. Smart Spray Dose — Gemini Vision Bottle Label Extractor
app.post('/api/extract-label-dose', async (req: Request, res: Response) => {
  const { imageBase64, mimeType, lang: rawLang } = req.body as {
    imageBase64?: string;
    mimeType?: string;
    lang?: string;
  };

  if (!imageBase64 || typeof imageBase64 !== 'string') {
    res.status(400).json({ error: 'Please upload a clear photo of the bottle label.' });
    return;
  }

  const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
  if (!cleanBase64 || cleanBase64.length > 10_500_000) {
    res.status(400).json({ error: 'Image is too large or invalid. Please upload a photo under 7 MB.' });
    return;
  }

  const safeMime = mimeType && ALLOWED_IMAGE_MIMES.has(mimeType.toLowerCase()) ? mimeType.toLowerCase() : 'image/jpeg';
  const lang = normalizeLangParam(rawLang) as Language;
  const targetLangName = LANG_FULL_NAME[lang] || 'English';

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error: 'AI label scanner key is not configured yet. Enter the dosage per litre manually below.',
      code: 'KEY_NOT_CONFIGURED',
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are Veylor Spray Label Reader helping Indian farmers safely read pesticide, fungicide, fertilizer, or bio-input bottle labels. Inspect the uploaded label image carefully and extract ONLY values clearly printed or strongly supported by the label. Do NOT guess dangerously high chemical doses. If a numeric value is not visible or unreadable, return 0 for that number. Keep "unit" strictly as "ml" (for liquids) or "g" (for powders/granules). Write "productName" and "safetyNote" strictly in ${targetLangName}. In "safetyNote", always remind the farmer to follow the manufacturer label and wear protective safety gear (gloves, mask, goggles) while mixing and spraying.`,
      input: [
        { type: 'image', mime_type: safeMime, data: cleanBase64 },
        {
          type: 'text',
          text: `Read this pesticide/fertilizer/bio-input bottle label and extract: productName, dosePerLitre (ml or g per litre of water; 0 if not shown), dosePerAcre (ml or g per acre; 0 if not shown), waterPerAcreLitres (recommended spray water per acre in litres; 0 if not shown), unit ("ml" or "g"), phiDays (Pre-Harvest Interval / safe waiting days before harvest; 0 if not shown), safetyNote (short practical note in ${targetLangName}), and confidence (0-100).`,
        },
      ],
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            productName: { type: 'string' },
            dosePerLitre: { type: 'number' },
            dosePerAcre: { type: 'number' },
            waterPerAcreLitres: { type: 'number' },
            unit: { type: 'string', enum: ['ml', 'g'] },
            phiDays: { type: 'integer' },
            safetyNote: { type: 'string' },
            confidence: { type: 'integer' },
          },
          required: [
            'productName',
            'dosePerLitre',
            'dosePerAcre',
            'waterPerAcreLitres',
            'unit',
            'phiDays',
            'safetyNote',
            'confidence',
          ],
        },
      },
    });

    const text = interaction.output_text?.trim();
    if (!text) throw new Error('Empty response from label reader.');
    const parsed = JSON.parse(text) as {
      productName?: string;
      dosePerLitre?: number;
      dosePerAcre?: number;
      waterPerAcreLitres?: number;
      unit?: string;
      phiDays?: number;
      safetyNote?: string;
      confidence?: number;
    };

    const unit: 'ml' | 'g' = parsed.unit === 'g' ? 'g' : 'ml';
    const waterPerAcreLitres =
      typeof parsed.waterPerAcreLitres === 'number' && parsed.waterPerAcreLitres > 0
        ? Math.round(parsed.waterPerAcreLitres)
        : null;
    const rawDosePerLitre =
      typeof parsed.dosePerLitre === 'number' && parsed.dosePerLitre > 0
        ? Number(parsed.dosePerLitre.toFixed(2))
        : null;
    const rawDosePerAcre =
      typeof parsed.dosePerAcre === 'number' && parsed.dosePerAcre > 0
        ? Number(parsed.dosePerAcre.toFixed(2))
        : null;

    // Derive dosePerLitre only if dosePerAcre and waterPerAcre are explicitly printed
    const dosePerLitre =
      rawDosePerLitre !== null
        ? rawDosePerLitre
        : rawDosePerAcre !== null && waterPerAcreLitres !== null
          ? Number((rawDosePerAcre / waterPerAcreLitres).toFixed(2))
          : null;

    res.json({
      productName: String(parsed.productName || '').trim() || 'Bottle Label',
      dosePerLitre,
      dosePerAcre: rawDosePerAcre,
      waterPerAcreLitres,
      unit,
      phiDays:
        typeof parsed.phiDays === 'number' && parsed.phiDays > 0
          ? Math.round(parsed.phiDays)
          : null,
      safetyNote: String(parsed.safetyNote || '').trim(),
      confidence: Math.max(0, Math.min(100, Math.round(Number(parsed.confidence) || 75))),
      language: lang,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to read bottle label right now.';
    console.error('[Veylor /api/extract-label-dose error]:', message);
    res.status(500).json({ error: message });
  }
});

// 3. QR Traceability Verification API
app.get('/api/qr-verify', (req: Request, res: Response) => {
  const batchId = String(req.query.batchId || '').trim().toUpperCase();
  const cert = certificates.find((c) => c.id.toUpperCase() === batchId);
  if (!cert) {
    res.status(404).json({ error: 'Batch ID not found.' });
    return;
  }
  res.json({ certificate: cert });
});

// 4. B2B Bulk Harvest Lots & Buyer Bids API
app.get('/api/b2b-orders', (_req: Request, res: Response) => {
  res.json({ lots: INITIAL_B2B_LOTS, bids: b2bBids });
});

app.post('/api/b2b-orders', (req: Request, res: Response) => {
  const { lotId, batchId, cropLabel, companyName, contactPhone, quantityQuintals, bidPricePerQtl, note } = req.body || {};
  if (!companyName || !contactPhone || !lotId) {
    res.status(400).json({ error: 'Company name, phone, and lot are required.' });
    return;
  }
  const bid: B2BBid = {
    id: `bid-${Date.now()}`,
    lotId: String(lotId),
    batchId: String(batchId || ''),
    cropLabel: String(cropLabel || ''),
    companyName: String(companyName).slice(0, 80),
    contactPhone: String(contactPhone).slice(0, 20),
    quantityQuintals: Math.max(1, Number(quantityQuintals) || 1),
    bidPricePerQtl: Math.max(100, Number(bidPricePerQtl) || 0),
    note: String(note || '').slice(0, 300),
    createdAt: new Date().toISOString(),
    status: 'Submitted',
  };
  b2bBids.unshift(bid);
  res.status(201).json({ bid });
});

// 5. Carbon Credit Estimator API
app.get('/api/carbon-credits', (req: Request, res: Response) => {
  const acres = Math.max(0.5, Number(req.query.acres) || 2);
  const cropId = (req.query.crop as CropId) || 'Paddy';
  const years = Math.max(1, Number(req.query.years) || 1);
  const cropSpec = CROPS.find((c) => c.id === cropId) || CROPS[1];
  const maturityBonus = Math.min(1.45, 0.85 + years * 0.15);
  const co2TonnesPerYear = Number((acres * cropSpec.carbonFactorTonnes * maturityBonus).toFixed(2));
  const creditPriceInr = 1650; // indicative voluntary carbon credit price per tCO2e
  const estimatedAnnualIncomeInr = Math.round(co2TonnesPerYear * creditPriceInr);
  res.json({ acres, crop: cropId, years, co2TonnesPerYear, creditPriceInr, estimatedAnnualIncomeInr });
});

// 6. Agri-Drone Bio-Spraying Booking API
app.post('/api/drone-bookings', (req: Request, res: Response) => {
  const { farmerName, village, district, state, pincode, acres, bioInput, date, slot, phone, estimatedCost } = req.body || {};
  if (!farmerName || !village || !phone) {
    res.status(400).json({ error: 'Farmer name, village, and phone are required.' });
    return;
  }
  const booking: DroneBooking = {
    id: `drn-${Date.now()}`,
    farmerName: String(farmerName).slice(0, 80),
    village: String(village).slice(0, 80),
    district: String(district || 'Guntur').slice(0, 80),
    state: state ? String(state).slice(0, 60) : undefined,
    pincode: pincode ? String(pincode).slice(0, 6) : undefined,
    acres: Math.max(0.5, Number(acres) || 1),
    bioInput: bioInput || 'Neem Oil',
    date: String(date || new Date().toISOString().slice(0, 10)),
    slot: String(slot || '6:00 AM – 8:00 AM'),
    phone: String(phone).slice(0, 20),
    estimatedCost: Number(estimatedCost) || 0,
    status: 'Confirmed',
    createdAt: new Date().toISOString(),
  };
  droneBookings.unshift(booking);
  res.status(201).json({ booking });
});

// 6b. All Crops Catalog API (offline-first mirror of bundled catalog)
const VALID_CROP_CATEGORIES = new Set<string>([
  'all', 'cereals', 'millets', 'pulses', 'oilseeds', 'cash', 'vegetables', 'fruits', 'spices', 'plantation', 'other',
]);

app.get('/api/crops', (req: Request, res: Response) => {
  const q = String(req.query.q || '').trim().slice(0, 80);
  const rawCat = String(req.query.category || 'all').toLowerCase();
  const category = (VALID_CROP_CATEGORIES.has(rawCat) ? rawCat : 'all') as CropCategory | 'all';
  const lang = normalizeLangParam(req.query.lang) as Language;
  const crops = filterCropsCatalog(q, category, lang);
  res.json({
    categories: CROP_CATEGORIES,
    crops,
    total: crops.length,
    lang,
  });
});

// 7. Organic vs Regular Mandi Rates API (All-India & All Crops, no hardcoded city/crop allowlist)
app.get('/api/mandi-rates', (req: Request, res: Response) => {
  const district = String(req.query.district || 'Guntur').trim().slice(0, 80);
  const state = req.query.state ? String(req.query.state).trim().slice(0, 60) : undefined;
  const crop = (String(req.query.crop || 'Chilli').trim().slice(0, 60) || 'Chilli') as CropId;
  res.json(buildMandiData(district || 'India', crop, state));
});

// 8. Village Organic Connect API
app.get('/api/community-posts', (_req: Request, res: Response) => {
  res.json({ posts: communityPosts });
});

app.post('/api/community-posts', (req: Request, res: Response) => {
  const { category, title, description, priceLabel, village, district, state, pincode, sellerName, phone } = req.body || {};
  if (!title || !sellerName || !phone || !village) {
    res.status(400).json({ error: 'Title, seller name, village, and phone are required.' });
    return;
  }
  const newPost: CommunityPost = {
    id: `c-${Date.now()}`,
    category: category || 'Seeds',
    title: String(title).slice(0, 120),
    description: String(description || '').slice(0, 400),
    priceLabel: String(priceLabel || 'Contact for price').slice(0, 80),
    village: String(village).slice(0, 60),
    district: (district as DistrictId) || 'Guntur',
    state: state ? String(state).slice(0, 60) : undefined,
    pincode: pincode ? String(pincode).slice(0, 6) : undefined,
    sellerName: String(sellerName).slice(0, 60),
    phone: String(phone).slice(0, 20),
    createdAt: new Date().toISOString(),
  };
  communityPosts.unshift(newPost);
  res.status(201).json({ post: newPost });
});

// 9. Voice Crop Diary (Khata) API
app.get('/api/diary', (_req: Request, res: Response) => {
  res.json({ entries: diaryEntries });
});

app.post('/api/diary', (req: Request, res: Response) => {
  const { date, type, category, description, amount, acres, rawTranscript } = req.body || {};
  if (!description) {
    res.status(400).json({ error: 'Description is required.' });
    return;
  }
  const entry: DiaryEntry = {
    id: `d-${Date.now()}`,
    date: date || new Date().toISOString().slice(0, 10),
    type: type || 'expense',
    category: category || 'Other',
    description: String(description).slice(0, 160),
    amount: Math.max(0, Number(amount) || 0),
    acres: acres ? Number(acres) : undefined,
    rawTranscript: rawTranscript ? String(rawTranscript).slice(0, 240) : undefined,
    syncStatus: 'synced',
  };
  diaryEntries.unshift(entry);
  res.status(201).json({ entry });
});

app.delete('/api/diary/:id', (req: Request, res: Response) => {
  const idx = diaryEntries.findIndex((e) => e.id === req.params.id);
  if (idx !== -1) diaryEntries.splice(idx, 1);
  res.json({ ok: true });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, '.');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Veylor server listening on http://localhost:${PORT}`);
  });
}

startServer();
