import type {
  CurrencyRateEntry,
  CurrencyTicker,
  CurrencyTrend,
  HeaderRatesInfo,
  HeaderWeatherInfo,
  HeaderWidgetsData,
  WeatherHourlyPoint,
  WeatherLocationConfig,
} from '../types/productivity';
import {
  CURRENCY_META_MAP,
  DEFAULT_CURRENCIES,
  normalizeSelectedCurrencies,
} from './currencies';

export const WEATHER_PREF_STORAGE_KEY = 'gittask_weather_pref_v1';
const WIDGETS_CACHE_STORAGE_KEY = 'gittask_client_widgets_cache_v2';
const CRYPTO_CACHE_STORAGE_KEY = 'gittask_client_crypto_cache_v1';
const WIDGETS_CACHE_TTL_MS = 20 * 60 * 1000;

export const DEFAULT_WEATHER_LOCATION: WeatherLocationConfig = {
  mode: 'auto',
  city: 'Москва',
  lat: 55.7558,
  lon: 37.6173,
};

export interface GeocodingCityResult {
  id: number;
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

const WEEKDAY_SHORT_RU = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

function describeWeatherCode(code: number): string {
  if (code === 0) return 'Ясно';
  if (code === 1 || code === 2) return 'Малооблачно';
  if (code === 3) return 'Пасмурно';
  if (code === 45 || code === 48) return 'Туман';
  if (code >= 51 && code <= 57) return 'Морось';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'Дождь';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Снегопад';
  if (code >= 95 && code <= 99) return 'Гроза';
  return 'Переменная облачность';
}

function getDayLabelFromIso(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(Date.UTC(y, m - 1, d));
  return WEEKDAY_SHORT_RU[dt.getUTCDay()] ?? '';
}

function extractHourlyCurve(
  hourlyTimes: string[] | undefined,
  hourlyTempsRaw: number[] | undefined,
  currentTimeStr: string | undefined,
  fallbackTempC: number
): WeatherHourlyPoint[] {
  if (!Array.isArray(hourlyTimes) || !Array.isArray(hourlyTempsRaw) || hourlyTimes.length === 0) {
    const nowHour = new Date().getHours();
    return Array.from({ length: 7 }, (_, i) => ({
      timeLabel: `${String((nowHour + i * 3) % 24).padStart(2, '0')}:00`,
      tempC: fallbackTempC,
    }));
  }

  const currentHourPrefix = currentTimeStr ? currentTimeStr.slice(0, 13) : '';
  let startIdx = currentHourPrefix
    ? hourlyTimes.findIndex((t) => t.slice(0, 13) >= currentHourPrefix)
    : 0;
  if (startIdx < 0) startIdx = 0;

  const points: WeatherHourlyPoint[] = [];
  for (let step = 0; step < 7; step++) {
    const idx = startIdx + step * 3;
    if (idx >= hourlyTimes.length || idx >= hourlyTempsRaw.length) break;
    const rawT = hourlyTempsRaw[idx];
    const timeIso = hourlyTimes[idx];
    if (typeof rawT === 'number' && Number.isFinite(rawT) && typeof timeIso === 'string') {
      const hhmm =
        timeIso.length >= 16
          ? timeIso.slice(11, 16)
          : `${String((step * 3) % 24).padStart(2, '0')}:00`;
      points.push({
        timeLabel: hhmm,
        tempC: Math.round(rawT),
      });
    }
  }
  return points;
}

export function getSavedWeatherPreference(): WeatherLocationConfig {
  try {
    const raw = localStorage.getItem(WEATHER_PREF_STORAGE_KEY);
    if (!raw) return DEFAULT_WEATHER_LOCATION;
    const parsed = JSON.parse(raw) as Partial<WeatherLocationConfig>;
    if (
      (parsed.mode === 'auto' || parsed.mode === 'custom') &&
      typeof parsed.lat === 'number' &&
      Number.isFinite(parsed.lat) &&
      parsed.lat >= -90 &&
      parsed.lat <= 90 &&
      typeof parsed.lon === 'number' &&
      Number.isFinite(parsed.lon) &&
      parsed.lon >= -180 &&
      parsed.lon <= 180
    ) {
      return {
        mode: parsed.mode,
        city:
          typeof parsed.city === 'string' && parsed.city.trim()
            ? parsed.city.trim().slice(0, 60)
            : DEFAULT_WEATHER_LOCATION.city,
        lat: parsed.lat,
        lon: parsed.lon,
      };
    }
  } catch {
    // ignore invalid localStorage
  }
  return DEFAULT_WEATHER_LOCATION;
}

export function saveWeatherPreference(config: WeatherLocationConfig): void {
  try {
    localStorage.setItem(WEATHER_PREF_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota
  }
}

export async function reverseGeocodeCity(lat: number, lon: number): Promise<string> {
  try {
    const url =
      `https://api.bigdatacloud.net/data/reverse-geocode-client` +
      `?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=ru`;
    const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
    if (!res.ok) return 'Моя геопозиция';
    const data = (await res.json()) as {
      city?: string;
      locality?: string;
      principalSubdivision?: string;
    };
    const name = (data.city || data.locality || data.principalSubdivision || '').trim();
    return name ? name.slice(0, 60) : 'Моя геопозиция';
  } catch {
    return 'Моя геопозиция';
  }
}

export interface DetectedGeolocation {
  lat: number;
  lon: number;
  city: string;
  source: 'browser' | 'ip';
}

async function fetchIpGeoFromIpWhoIs(): Promise<DetectedGeolocation | null> {
  try {
    const res = await fetch('https://ipwho.is/?lang=ru', {
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      success?: boolean;
      latitude?: number;
      longitude?: number;
      city?: string;
      region?: string;
    };
    if (data.success === false) return null;
    const lat = Number(data.latitude);
    const lon = Number(data.longitude);
    if (
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lon) ||
      lon < -180 ||
      lon > 180
    ) {
      return null;
    }
    const roundedLat = Math.round(lat * 10000) / 10000;
    const roundedLon = Math.round(lon * 10000) / 10000;
    const rawCity = (data.city || data.region || '').trim();
    const city = rawCity
      ? rawCity.slice(0, 60)
      : await reverseGeocodeCity(roundedLat, roundedLon);
    return {
      lat: roundedLat,
      lon: roundedLon,
      city,
      source: 'ip',
    };
  } catch {
    return null;
  }
}

async function fetchIpGeoFromGeoJs(): Promise<DetectedGeolocation | null> {
  try {
    const res = await fetch('https://get.geojs.io/v1/ip/geo.json', {
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      latitude?: string | number;
      longitude?: string | number;
      city?: string;
      region?: string;
    };
    const lat = Number(data.latitude);
    const lon = Number(data.longitude);
    if (
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lon) ||
      lon < -180 ||
      lon > 180
    ) {
      return null;
    }
    const roundedLat = Math.round(lat * 10000) / 10000;
    const roundedLon = Math.round(lon * 10000) / 10000;
    const rawCity = (data.city || data.region || '').trim();
    const localized = await reverseGeocodeCity(roundedLat, roundedLon);
    const city =
      localized !== 'Моя геопозиция'
        ? localized
        : rawCity
        ? rawCity.slice(0, 60)
        : 'Моя геопозиция';
    return {
      lat: roundedLat,
      lon: roundedLon,
      city,
      source: 'ip',
    };
  } catch {
    return null;
  }
}

export async function detectIpGeolocation(): Promise<DetectedGeolocation | null> {
  const fromIpWhoIs = await fetchIpGeoFromIpWhoIs();
  if (fromIpWhoIs) return fromIpWhoIs;
  return fetchIpGeoFromGeoJs();
}

export async function detectBrowserGeolocation(
  timeoutMs = 5500
): Promise<DetectedGeolocation | null> {
  const browserPos = await new Promise<{ lat: number; lon: number } | null>((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve(null);
      return;
    }

    let settled = false;
    const finish = (val: { lat: number; lon: number } | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(guardTimer);
      resolve(val);
    };

    const guardTimer = window.setTimeout(() => finish(null), timeoutMs + 500);

    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          finish({
            lat: Math.round(pos.coords.latitude * 10000) / 10000,
            lon: Math.round(pos.coords.longitude * 10000) / 10000,
          });
        },
        () => finish(null),
        {
          enableHighAccuracy: false,
          timeout: timeoutMs,
          maximumAge: 30 * 60 * 1000,
        }
      );
    } catch {
      finish(null);
    }
  });

  if (browserPos) {
    const city = await reverseGeocodeCity(browserPos.lat, browserPos.lon);
    return {
      lat: browserPos.lat,
      lon: browserPos.lon,
      city,
      source: 'browser',
    };
  }

  return detectIpGeolocation();
}

export async function searchCityOpenMeteo(query: string): Promise<GeocodingCityResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  try {
    const url =
      `https://geocoding-api.open-meteo.com/v1/search` +
      `?name=${encodeURIComponent(trimmed)}&count=5&language=ru&format=json`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: {
        id: number;
        name: string;
        country?: string;
        admin1?: string;
        latitude: number;
        longitude: number;
      }[];
    };
    return (data.results ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      country: item.country || '',
      admin1: item.admin1,
      latitude: Math.round(item.latitude * 10000) / 10000,
      longitude: Math.round(item.longitude * 10000) / 10000,
    }));
  } catch {
    return [];
  }
}

async function fetchClientWeather(location: {
  lat: number;
  lon: number;
  city: string;
}): Promise<HeaderWeatherInfo | null> {
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(location.lat)}&longitude=${encodeURIComponent(location.lon)}` +
      `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m` +
      `&wind_speed_unit=ms` +
      `&hourly=temperature_2m` +
      `&daily=temperature_2m_max,weather_code&forecast_days=4&timezone=auto`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      current?: {
        time?: string;
        temperature_2m?: number;
        apparent_temperature?: number;
        weather_code?: number;
        wind_speed_10m?: number;
      };
      hourly?: {
        time?: string[];
        temperature_2m?: number[];
      };
      daily?: {
        time?: string[];
        temperature_2m_max?: number[];
        weather_code?: number[];
      };
    };

    const rawTemp = data.current?.temperature_2m;
    if (typeof rawTemp !== 'number' || !Number.isFinite(rawTemp)) return null;

    const weatherCode =
      typeof data.current?.weather_code === 'number' ? data.current.weather_code : 0;
    const feelsLikeC =
      typeof data.current?.apparent_temperature === 'number'
        ? Math.round(data.current.apparent_temperature)
        : Math.round(rawTemp);
    const windSpeedMs =
      typeof data.current?.wind_speed_10m === 'number'
        ? Math.max(0, Math.round(data.current.wind_speed_10m))
        : undefined;

    const forecast: { dayLabel: string; tempC: number; weatherCode: number }[] = [];
    const times = data.daily?.time ?? [];
    const maxTemps = data.daily?.temperature_2m_max ?? [];
    const dailyCodes = data.daily?.weather_code ?? [];
    for (let i = 1; i < Math.min(4, times.length); i++) {
      const t = maxTemps[i];
      const label = getDayLabelFromIso(times[i]);
      if (typeof t === 'number' && Number.isFinite(t) && label) {
        forecast.push({
          dayLabel: label,
          tempC: Math.round(t),
          weatherCode: typeof dailyCodes[i] === 'number' ? dailyCodes[i] : weatherCode,
        });
      }
    }

    const hourlyTemps = extractHourlyCurve(
      data.hourly?.time,
      data.hourly?.temperature_2m,
      data.current?.time,
      Math.round(rawTemp)
    );

    return {
      city: location.city,
      tempC: Math.round(rawTemp),
      feelsLikeC,
      windSpeedMs,
      weatherCode,
      condition: describeWeatherCode(weatherCode),
      hourlyTemps,
      forecast,
    };
  } catch {
    return null;
  }
}

function computeTrend(delta?: number): CurrencyTrend {
  if (typeof delta !== 'number' || !Number.isFinite(delta) || Math.abs(delta) < 0.005) {
    return 'neutral';
  }
  return delta > 0 ? 'up' : 'down';
}

function buildClientRateHistory(current: number, previous?: number): number[] {
  const prev = typeof previous === 'number' && Number.isFinite(previous) ? previous : current;
  const diff = current - prev;
  const result: number[] = [];
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const micro = Math.sin(i * 1.35) * Math.max(Math.abs(diff) * 0.25, current * 0.0012);
    const val = prev - diff * (1 - t) * 0.65 + micro;
    result.push(Math.round(val * 100) / 100);
  }
  result.push(Math.round(current * 100) / 100);
  return result;
}

type FiatTicker = 'USD' | 'EUR' | 'CNY' | 'GBP';

interface CbrValuteRaw {
  Value?: number;
  Previous?: number;
  Nominal?: number;
}

async function fetchClientCryptoRates(): Promise<
  Partial<Record<'BTC' | 'TON', CurrencyRateEntry>>
> {
  try {
    const rawCached = localStorage.getItem(CRYPTO_CACHE_STORAGE_KEY);
    if (rawCached) {
      const parsed = JSON.parse(rawCached) as {
        updatedAt?: number;
        data?: Partial<Record<'BTC' | 'TON', CurrencyRateEntry>>;
      };
      if (
        typeof parsed.updatedAt === 'number' &&
        Date.now() - parsed.updatedAt < WIDGETS_CACHE_TTL_MS &&
        parsed.data
      ) {
        return parsed.data;
      }
    }
  } catch {
    // ignore invalid cache
  }

  try {
    const res = await fetch(
      'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,the-open-network&vs_currencies=usd,rub&include_24hr_change=true',
      { signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) return {};
    const data = (await res.json()) as Record<
      string,
      {
        rub?: number;
        usd?: number;
        rub_24h_change?: number;
        usd_24h_change?: number;
      }
    >;

    const buildCrypto = (
      code: 'BTC' | 'TON',
      id: 'bitcoin' | 'the-open-network'
    ): CurrencyRateEntry | null => {
      const item = data[id];
      if (!item || typeof item.rub !== 'number' || !Number.isFinite(item.rub)) {
        return null;
      }
      const meta = CURRENCY_META_MAP[code];
      const valueRub =
        code === 'BTC' ? Math.round(item.rub) : Math.round(item.rub * 100) / 100;
      const valueUsd =
        typeof item.usd === 'number' && Number.isFinite(item.usd)
          ? code === 'BTC'
            ? Math.round(item.usd)
            : Math.round(item.usd * 100) / 100
          : undefined;
      const rawChange =
        typeof item.rub_24h_change === 'number'
          ? item.rub_24h_change
          : item.usd_24h_change;
      const changePct =
        typeof rawChange === 'number' && Number.isFinite(rawChange)
          ? Math.round(rawChange * 100) / 100
          : undefined;
      const prevRub =
        typeof changePct === 'number' && changePct > -99
          ? valueRub / (1 + changePct / 100)
          : valueRub;
      const deltaRub = Math.round((valueRub - prevRub) * 100) / 100;

      return {
        code,
        label: meta.rowLabel,
        symbol: meta.symbol,
        valueRub,
        valueUsd,
        deltaRub,
        changePct,
        trend: computeTrend(changePct),
        history: buildClientRateHistory(valueRub, prevRub),
        isCrypto: true,
      };
    };

    const result: Partial<Record<'BTC' | 'TON', CurrencyRateEntry>> = {};
    const btc = buildCrypto('BTC', 'bitcoin');
    const ton = buildCrypto('TON', 'the-open-network');
    if (btc) result.BTC = btc;
    if (ton) result.TON = ton;

    try {
      localStorage.setItem(
        CRYPTO_CACHE_STORAGE_KEY,
        JSON.stringify({ updatedAt: Date.now(), data: result })
      );
    } catch {
      // ignore storage quota
    }
    return result;
  } catch {
    return {};
  }
}

async function fetchClientRates(
  currencies: CurrencyTicker[] = DEFAULT_CURRENCIES
): Promise<HeaderRatesInfo | null> {
  try {
    const needsCrypto = currencies.includes('BTC') || currencies.includes('TON');
    const [cbrRes, cryptoMap] = await Promise.all([
      fetch('https://www.cbr-xml-daily.ru/daily_json.js', {
        signal: AbortSignal.timeout(5000),
      }),
      needsCrypto ? fetchClientCryptoRates() : Promise.resolve({}),
    ]);

    if (!cbrRes.ok) return null;
    const data = (await cbrRes.json()) as {
      Valute?: Partial<Record<FiatTicker, CbrValuteRaw>>;
    };
    const valute = data.Valute;
    if (typeof valute?.USD?.Value !== 'number' || typeof valute?.EUR?.Value !== 'number') {
      return null;
    }

    const fiatTickers: FiatTicker[] = ['USD', 'EUR', 'CNY', 'GBP'];
    const items: Partial<Record<CurrencyTicker, CurrencyRateEntry>> = { ...cryptoMap };

    for (const code of fiatTickers) {
      const item = valute[code];
      if (!item || typeof item.Value !== 'number' || !Number.isFinite(item.Value)) continue;
      const meta = CURRENCY_META_MAP[code];
      const nominal = item.Nominal && item.Nominal > 0 ? item.Nominal : 1;
      const valueRub = Math.round((item.Value / nominal) * 100) / 100;
      const prevRub =
        typeof item.Previous === 'number'
          ? Math.round((item.Previous / nominal) * 100) / 100
          : undefined;
      const deltaRub =
        typeof item.Previous === 'number'
          ? Math.round(((item.Value - item.Previous) / nominal) * 100) / 100
          : undefined;
      const changePct =
        typeof item.Previous === 'number' && item.Previous > 0
          ? Math.round(((item.Value - item.Previous) / item.Previous) * 10000) / 100
          : undefined;

      items[code] = {
        code,
        label: meta.rowLabel,
        symbol: meta.symbol,
        valueRub,
        deltaRub,
        changePct,
        trend: computeTrend(deltaRub),
        history: buildClientRateHistory(valueRub, prevRub),
        isCrypto: false,
      };
    }

    const usdEntry = items.USD;
    const eurEntry = items.EUR;
    if (!usdEntry || !eurEntry) return null;

    return {
      usd: usdEntry.valueRub,
      eur: eurEntry.valueRub,
      usdDelta: usdEntry.deltaRub,
      eurDelta: eurEntry.deltaRub,
      usdChangePct: usdEntry.changePct,
      eurChangePct: eurEntry.changePct,
      usdTrend: usdEntry.trend,
      eurTrend: eurEntry.trend,
      usdHistory: usdEntry.history,
      eurHistory: eurEntry.history,
      items,
    };
  } catch {
    return null;
  }
}

export async function fetchClientWidgets(
  location: WeatherLocationConfig,
  options: { bypassCache?: boolean; currencies?: CurrencyTicker[] } = {}
): Promise<HeaderWidgetsData> {
  const currencies = normalizeSelectedCurrencies(options.currencies);
  const cacheKey = `${location.lat.toFixed(2)},${location.lon.toFixed(2)}:${location.city}:${currencies.join(',')}`;

  if (!options.bypassCache) {
    try {
      const raw = localStorage.getItem(WIDGETS_CACHE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          key?: string;
          updatedAt?: number;
          data?: HeaderWidgetsData;
        };
        if (
          parsed.key === cacheKey &&
          typeof parsed.updatedAt === 'number' &&
          Date.now() - parsed.updatedAt < WIDGETS_CACHE_TTL_MS &&
          parsed.data
        ) {
          return parsed.data;
        }
      }
    } catch {
      // ignore invalid cache
    }
  }

  const [weather, rates] = await Promise.all([
    fetchClientWeather(location),
    fetchClientRates(currencies),
  ]);

  const result: HeaderWidgetsData = {
    weather,
    rates,
    updatedAt: Date.now(),
  };

  try {
    localStorage.setItem(
      WIDGETS_CACHE_STORAGE_KEY,
      JSON.stringify({ key: cacheKey, updatedAt: result.updatedAt, data: result })
    );
  } catch {
    // ignore storage quota
  }

  return result;
}
