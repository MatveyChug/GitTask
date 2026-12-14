import type {
  CurrencyRateEntry,
  CurrencyTicker,
  CurrencyTrend,
  HeaderRatesInfo,
  HeaderWeatherInfo,
  HeaderWidgetsData,
  WeatherHourlyPoint,
} from '../src/types/productivity';
import {
  CURRENCY_META_MAP,
  DEFAULT_CURRENCIES,
  normalizeSelectedCurrencies,
} from '../src/utils/currencies';

const DEFAULT_CITY = 'Москва';
const DEFAULT_LAT = 55.7558;
const DEFAULT_LON = 37.6173;
const WEATHER_TTL_MS = 15 * 60 * 1000;
const RATES_TTL_MS = 30 * 60 * 1000;
const CRYPTO_TTL_MS = 20 * 60 * 1000;
const FETCH_TIMEOUT_MS = 5000;
const MAX_WEATHER_CACHE_ENTRIES = 20;

export interface WeatherQueryLocation {
  lat?: number;
  lon?: number;
  city?: string;
}

interface CachedEntry<T> {
  value: T;
  fetchedAt: number;
}

type FiatTicker = 'USD' | 'EUR' | 'CNY' | 'GBP';

interface CbrValuteItem {
  Value?: number;
  Previous?: number;
  Nominal?: number;
}

const weatherCache = new Map<string, CachedEntry<HeaderWeatherInfo>>();
const weatherInFlight = new Map<string, Promise<HeaderWeatherInfo | null>>();
let fiatRatesCache: CachedEntry<Partial<Record<FiatTicker, CurrencyRateEntry>>> | null = null;
let fiatRatesInFlight: Promise<Partial<Record<FiatTicker, CurrencyRateEntry>> | null> | null = null;
const historyCache = new Map<string, CachedEntry<number[]>>();
let cryptoRatesCache: CachedEntry<Partial<Record<'BTC' | 'TON', CurrencyRateEntry>>> | null = null;
let cryptoRatesInFlight: Promise<Partial<Record<'BTC' | 'TON', CurrencyRateEntry>> | null> | null = null;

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

function buildFallbackHourlyTemps(baseTempC: number, nextDayTempC?: number): WeatherHourlyPoint[] {
  const nowHour = new Date().getHours();
  const targetEnd = typeof nextDayTempC === 'number' ? nextDayTempC : baseTempC;
  const points: WeatherHourlyPoint[] = [];
  for (let i = 0; i < 7; i++) {
    const h = (nowHour + i * 3) % 24;
    const progress = i / 6;
    const wave = Math.sin(progress * Math.PI) * 1.5;
    const interpolated = Math.round(baseTempC + (targetEnd - baseTempC) * progress - wave);
    points.push({
      timeLabel: `${String(h).padStart(2, '0')}:00`,
      tempC: interpolated,
    });
  }
  return points;
}

function extractHourlyCurve(
  hourlyTimes: string[] | undefined,
  hourlyTempsRaw: number[] | undefined,
  currentTimeStr: string | undefined,
  fallbackTempC: number,
  nextDayTempC?: number
): WeatherHourlyPoint[] {
  if (!Array.isArray(hourlyTimes) || !Array.isArray(hourlyTempsRaw) || hourlyTimes.length === 0) {
    return buildFallbackHourlyTemps(fallbackTempC, nextDayTempC);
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

  if (points.length < 4) {
    return buildFallbackHourlyTemps(fallbackTempC, nextDayTempC);
  }
  return points;
}

function resolveLocation(input?: WeatherQueryLocation): {
  lat: number;
  lon: number;
  city: string;
  cacheKey: string;
} {
  const hasValidLat =
    typeof input?.lat === 'number' &&
    Number.isFinite(input.lat) &&
    input.lat >= -90 &&
    input.lat <= 90;
  const hasValidLon =
    typeof input?.lon === 'number' &&
    Number.isFinite(input.lon) &&
    input.lon >= -180 &&
    input.lon <= 180;

  const lat = hasValidLat && hasValidLon ? (input!.lat as number) : DEFAULT_LAT;
  const lon = hasValidLat && hasValidLon ? (input!.lon as number) : DEFAULT_LON;

  const rawCity = typeof input?.city === 'string' ? input.city.trim().slice(0, 60) : '';
  const city = rawCity || (hasValidLat && hasValidLon ? 'Выбранный регион' : DEFAULT_CITY);
  const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}:${city}`;

  return { lat, lon, city, cacheKey };
}

function setWeatherCacheEntry(key: string, value: HeaderWeatherInfo): void {
  if (weatherCache.size >= MAX_WEATHER_CACHE_ENTRIES) {
    const oldestKey = weatherCache.keys().next().value;
    if (typeof oldestKey === 'string') {
      weatherCache.delete(oldestKey);
    }
  }
  weatherCache.set(key, { value, fetchedAt: Date.now() });
}

async function fetchWeatherForLocation(
  location?: WeatherQueryLocation
): Promise<HeaderWeatherInfo | null> {
  const { lat, lon, city, cacheKey } = resolveLocation(location);
  const now = Date.now();
  const cached = weatherCache.get(cacheKey);
  if (cached && now - cached.fetchedAt < WEATHER_TTL_MS) {
    return cached.value;
  }

  const existingInFlight = weatherInFlight.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const promise = (async () => {
    try {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}` +
        `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m` +
        `&wind_speed_unit=ms` +
        `&hourly=temperature_2m` +
        `&daily=temperature_2m_max,weather_code&forecast_days=4&timezone=auto`;
      const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (!res.ok) {
        throw new Error(`Open-Meteo HTTP ${res.status}`);
      }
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
      const rawFeels = data.current?.apparent_temperature;
      const rawCode = data.current?.weather_code;
      const rawWind = data.current?.wind_speed_10m;
      if (typeof rawTemp !== 'number' || !Number.isFinite(rawTemp)) {
        throw new Error('Invalid Open-Meteo payload');
      }
      const weatherCode = typeof rawCode === 'number' && Number.isFinite(rawCode) ? rawCode : 0;
      const feelsLikeC =
        typeof rawFeels === 'number' && Number.isFinite(rawFeels)
          ? Math.round(rawFeels)
          : Math.round(rawTemp);
      const windSpeedMs =
        typeof rawWind === 'number' && Number.isFinite(rawWind)
          ? Math.max(0, Math.round(rawWind))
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
        Math.round(rawTemp),
        forecast[0]?.tempC
      );

      const value: HeaderWeatherInfo = {
        city,
        tempC: Math.round(rawTemp),
        feelsLikeC,
        windSpeedMs,
        weatherCode,
        condition: describeWeatherCode(weatherCode),
        hourlyTemps,
        forecast,
      };
      setWeatherCacheEntry(cacheKey, value);
      return value;
    } catch {
      return weatherCache.get(cacheKey)?.value ?? null;
    } finally {
      weatherInFlight.delete(cacheKey);
    }
  })();

  weatherInFlight.set(cacheKey, promise);
  return promise;
}

function computeTrend(delta?: number): CurrencyTrend {
  if (typeof delta !== 'number' || !Number.isFinite(delta) || Math.abs(delta) < 0.005) {
    return 'neutral';
  }
  return delta > 0 ? 'up' : 'down';
}

function parseCbrXmlValute(xml: string, id: string): number | null {
  const blockMatch = xml.match(new RegExp(`<Valute\\s+ID="${id}"[^>]*>([\\s\\S]*?)</Valute>`, 'i'));
  if (!blockMatch) return null;
  const block = blockMatch[1];
  const nominalMatch = block.match(/<Nominal>([\d.,]+)<\/Nominal>/i);
  const valueMatch = block.match(/<Value>([\d.,]+)<\/Value>/i);
  if (!valueMatch) return null;
  const nominal = nominalMatch ? Number(nominalMatch[1].replace(',', '.')) : 1;
  const value = Number(valueMatch[1].replace(',', '.'));
  if (!Number.isFinite(value) || !Number.isFinite(nominal) || nominal <= 0) {
    return null;
  }
  return Math.round((value / nominal) * 100) / 100;
}

function formatCbrDateParam(d: Date): string {
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function buildFallbackRateHistory(current: number, previous?: number): number[] {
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

async function fetchCbr7DayHistory(
  valuteId: string,
  currentValue: number,
  previousValue?: number
): Promise<number[]> {
  const cached = historyCache.get(valuteId);
  if (cached && Date.now() - cached.fetchedAt < RATES_TTL_MS) {
    return cached.value;
  }

  try {
    const end = new Date();
    const start = new Date(end.getTime() - 16 * 24 * 60 * 60 * 1000);
    const url =
      `https://www.cbr.ru/scripts/XML_dynamic.asp?date_req1=${formatCbrDateParam(start)}` +
      `&date_req2=${formatCbrDateParam(end)}&VAL_NM_RQ=${valuteId}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) {
      throw new Error(`CBR XML dynamic HTTP ${res.status}`);
    }
    const xml = await res.text();
    const values: number[] = [];
    const recordRegex = /<Record[^>]*>([\s\S]*?)<\/Record>/gi;
    let match: RegExpExecArray | null;
    while ((match = recordRegex.exec(xml)) !== null) {
      const recordXml = match[1];
      const nominalMatch = recordXml.match(/<Nominal>([\d.,]+)<\/Nominal>/i);
      const valueMatch = recordXml.match(/<Value>([\d.,]+)<\/Value>/i);
      if (!valueMatch) continue;
      const nominal = nominalMatch ? Number(nominalMatch[1].replace(',', '.')) : 1;
      const val = Number(valueMatch[1].replace(',', '.'));
      if (Number.isFinite(val) && Number.isFinite(nominal) && nominal > 0) {
        values.push(Math.round((val / nominal) * 100) / 100);
      }
    }
    if (values.length >= 2) {
      const recent = values.slice(-7);
      const last = recent[recent.length - 1];
      if (Math.abs(last - currentValue) > 0.009) {
        recent[recent.length - 1] = currentValue;
      }
      historyCache.set(valuteId, { value: recent, fetchedAt: Date.now() });
      return recent;
    }
  } catch {
    // Graceful fallback below
  }
  return buildFallbackRateHistory(currentValue, previousValue);
}

function buildFiatEntry(
  code: FiatTicker,
  item: CbrValuteItem,
  history: number[]
): CurrencyRateEntry | null {
  if (typeof item.Value !== 'number' || !Number.isFinite(item.Value)) return null;
  const meta = CURRENCY_META_MAP[code];
  const nominal = item.Nominal && item.Nominal > 0 ? item.Nominal : 1;
  const valueRub = Math.round((item.Value / nominal) * 100) / 100;
  const deltaRub =
    typeof item.Previous === 'number'
      ? Math.round(((item.Value - item.Previous) / nominal) * 100) / 100
      : undefined;
  const changePct =
    typeof item.Previous === 'number' && item.Previous > 0
      ? Math.round(((item.Value - item.Previous) / item.Previous) * 10000) / 100
      : undefined;

  return {
    code,
    label: meta.rowLabel,
    symbol: meta.symbol,
    valueRub,
    deltaRub,
    changePct,
    trend: computeTrend(deltaRub),
    history,
    isCrypto: false,
  };
}

async function fetchFiatRates(): Promise<Partial<Record<FiatTicker, CurrencyRateEntry>> | null> {
  const now = Date.now();
  if (fiatRatesCache && now - fiatRatesCache.fetchedAt < RATES_TTL_MS) {
    return fiatRatesCache.value;
  }
  if (fiatRatesInFlight) {
    return fiatRatesInFlight;
  }

  fiatRatesInFlight = (async () => {
    const fiatTickers: FiatTicker[] = ['USD', 'EUR', 'CNY', 'GBP'];
    try {
      const res = await fetch('https://www.cbr-xml-daily.ru/daily_json.js', {
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) {
        throw new Error(`CBR JSON HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        Valute?: Partial<Record<FiatTicker, CbrValuteItem>>;
      };
      const valute = data.Valute;
      if (!valute?.USD?.Value || !valute?.EUR?.Value) {
        throw new Error('Invalid CBR JSON payload');
      }

      const histories = await Promise.all(
        fiatTickers.map(async (code) => {
          const item = valute[code];
          const meta = CURRENCY_META_MAP[code];
          if (typeof item?.Value !== 'number' || !meta.cbrValuteId) return [];
          const nominal = item.Nominal && item.Nominal > 0 ? item.Nominal : 1;
          const currentVal = Math.round((item.Value / nominal) * 100) / 100;
          const prevVal =
            typeof item.Previous === 'number'
              ? Math.round((item.Previous / nominal) * 100) / 100
              : undefined;
          return fetchCbr7DayHistory(meta.cbrValuteId, currentVal, prevVal);
        })
      );

      const map: Partial<Record<FiatTicker, CurrencyRateEntry>> = {};
      fiatTickers.forEach((code, idx) => {
        const item = valute[code];
        if (!item) return;
        const entry = buildFiatEntry(code, item, histories[idx]);
        if (entry) map[code] = entry;
      });

      fiatRatesCache = { value: map, fetchedAt: Date.now() };
      return map;
    } catch {
      try {
        const xmlRes = await fetch('https://www.cbr.ru/scripts/XML_daily.asp', {
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        });
        if (!xmlRes.ok) {
          throw new Error(`CBR XML HTTP ${xmlRes.status}`);
        }
        const xmlText = await xmlRes.text();
        const map: Partial<Record<FiatTicker, CurrencyRateEntry>> = {};
        const prevMap = fiatRatesCache?.value;

        await Promise.all(
          fiatTickers.map(async (code) => {
            const meta = CURRENCY_META_MAP[code];
            if (!meta.cbrValuteId) return;
            const val = parseCbrXmlValute(xmlText, meta.cbrValuteId);
            if (val === null) return;
            const prevVal = prevMap?.[code]?.valueRub;
            const deltaRub =
              typeof prevVal === 'number' && prevVal !== val
                ? Math.round((val - prevVal) * 100) / 100
                : prevMap?.[code]?.deltaRub;
            const history = await fetchCbr7DayHistory(meta.cbrValuteId, val, prevVal);
            map[code] = {
              code,
              label: meta.rowLabel,
              symbol: meta.symbol,
              valueRub: val,
              deltaRub,
              trend: computeTrend(deltaRub),
              history,
              isCrypto: false,
            };
          })
        );

        if (map.USD && map.EUR) {
          fiatRatesCache = { value: map, fetchedAt: Date.now() };
          return map;
        }
        return fiatRatesCache?.value ?? null;
      } catch {
        return fiatRatesCache?.value ?? null;
      }
    } finally {
      fiatRatesInFlight = null;
    }
  })();

  return fiatRatesInFlight;
}

async function fetchCryptoRates(): Promise<Partial<Record<'BTC' | 'TON', CurrencyRateEntry>> | null> {
  const now = Date.now();
  if (cryptoRatesCache && now - cryptoRatesCache.fetchedAt < CRYPTO_TTL_MS) {
    return cryptoRatesCache.value;
  }
  if (cryptoRatesInFlight) {
    return cryptoRatesInFlight;
  }

  cryptoRatesInFlight = (async () => {
    try {
      const url =
        'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,the-open-network&vs_currencies=usd,rub&include_24hr_change=true';
      const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (!res.ok) {
        throw new Error(`CoinGecko HTTP ${res.status}`);
      }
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
          history: buildFallbackRateHistory(valueRub, prevRub),
          isCrypto: true,
        };
      };

      const result: Partial<Record<'BTC' | 'TON', CurrencyRateEntry>> = {};
      const btc = buildCrypto('BTC', 'bitcoin');
      const ton = buildCrypto('TON', 'the-open-network');
      if (btc) result.BTC = btc;
      if (ton) result.TON = ton;

      cryptoRatesCache = { value: result, fetchedAt: Date.now() };
      return result;
    } catch {
      return cryptoRatesCache?.value ?? null;
    } finally {
      cryptoRatesInFlight = null;
    }
  })();

  return cryptoRatesInFlight;
}

async function fetchCurrencyRates(
  currencies: CurrencyTicker[] = DEFAULT_CURRENCIES
): Promise<HeaderRatesInfo | null> {
  const needsCrypto = currencies.includes('BTC') || currencies.includes('TON');
  const [fiatMap, cryptoMap] = await Promise.all([
    fetchFiatRates(),
    needsCrypto ? fetchCryptoRates() : Promise.resolve(null),
  ]);

  if (!fiatMap?.USD || !fiatMap?.EUR) {
    return null;
  }

  const items: Partial<Record<CurrencyTicker, CurrencyRateEntry>> = {
    ...(fiatMap ?? {}),
    ...(cryptoMap ?? {}),
  };

  return {
    usd: fiatMap.USD.valueRub,
    eur: fiatMap.EUR.valueRub,
    usdDelta: fiatMap.USD.deltaRub,
    eurDelta: fiatMap.EUR.deltaRub,
    usdChangePct: fiatMap.USD.changePct,
    eurChangePct: fiatMap.EUR.changePct,
    usdTrend: fiatMap.USD.trend,
    eurTrend: fiatMap.EUR.trend,
    usdHistory: fiatMap.USD.history,
    eurHistory: fiatMap.EUR.history,
    items,
  };
}

export async function getHeaderWidgetsData(
  location?: WeatherQueryLocation,
  rawCurrencies?: CurrencyTicker[]
): Promise<HeaderWidgetsData> {
  const currencies = normalizeSelectedCurrencies(rawCurrencies);
  const [weather, rates] = await Promise.all([
    fetchWeatherForLocation(location),
    fetchCurrencyRates(currencies),
  ]);

  return {
    weather,
    rates,
    updatedAt: Date.now(),
  };
}
