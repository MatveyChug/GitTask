import type { CurrencyTicker } from '../types/productivity';

export interface CurrencyMetadata {
  code: CurrencyTicker;
  symbol: string;
  label: string;
  rowLabel: string;
  cbrValuteId?: string;
  coingeckoId?: string;
  isCrypto: boolean;
}

export const AVAILABLE_CURRENCIES: CurrencyMetadata[] = [
  {
    code: 'USD',
    symbol: '$',
    label: 'Доллар США',
    rowLabel: 'курс $',
    cbrValuteId: 'R01235',
    isCrypto: false,
  },
  {
    code: 'EUR',
    symbol: '€',
    label: 'Евро',
    rowLabel: 'курс €',
    cbrValuteId: 'R01239',
    isCrypto: false,
  },
  {
    code: 'CNY',
    symbol: '¥',
    label: 'Юань',
    rowLabel: 'курс ¥',
    cbrValuteId: 'R01375',
    isCrypto: false,
  },
  {
    code: 'GBP',
    symbol: '£',
    label: 'Фунт стерлингов',
    rowLabel: 'курс £',
    cbrValuteId: 'R01035',
    isCrypto: false,
  },
  {
    code: 'BTC',
    symbol: '₿',
    label: 'Bitcoin',
    rowLabel: 'BTC',
    coingeckoId: 'bitcoin',
    isCrypto: true,
  },
  {
    code: 'TON',
    symbol: 'TON',
    label: 'Toncoin',
    rowLabel: 'TON',
    coingeckoId: 'the-open-network',
    isCrypto: true,
  },
];

export const CURRENCY_META_MAP: Record<CurrencyTicker, CurrencyMetadata> =
  AVAILABLE_CURRENCIES.reduce(
    (acc, item) => {
      acc[item.code] = item;
      return acc;
    },
    {} as Record<CurrencyTicker, CurrencyMetadata>
  );

export const DEFAULT_CURRENCIES: CurrencyTicker[] = ['USD', 'EUR'];

const VALID_CURRENCY_SET = new Set<string>(AVAILABLE_CURRENCIES.map((c) => c.code));

export function normalizeSelectedCurrencies(raw: unknown): CurrencyTicker[] {
  if (!Array.isArray(raw)) {
    return [...DEFAULT_CURRENCIES];
  }
  const seen = new Set<CurrencyTicker>();
  const result: CurrencyTicker[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const upper = item.trim().toUpperCase();
      if (VALID_CURRENCY_SET.has(upper) && !seen.has(upper as CurrencyTicker)) {
        seen.add(upper as CurrencyTicker);
        result.push(upper as CurrencyTicker);
      }
    }
  }
  return result.length > 0 ? result : [...DEFAULT_CURRENCIES];
}
