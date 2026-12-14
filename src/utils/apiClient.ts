import type { CurrencyTicker, HeaderWidgetsData, ProductivityStore } from '../types/productivity';

export class UnauthorizedError extends Error {
  constructor(message = 'Требуется авторизация') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export interface AuthStatusResponse {
  authRequired: boolean;
  authenticated: boolean;
  canSetupPassword?: boolean;
  fallbackToLocal?: boolean;
}

export const STORAGE_MODE_KEY = 'gittask_storage_mode';
export const LEGACY_STORAGE_MODE_KEY = 'gittask_storage_mode_pref_v1';
export const SERVER_URL_STORAGE_KEY = 'gittask_server_url_v1';

export function normalizeServerBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed === '/' || trimmed === '/api' || trimmed === '/api/') {
    return '';
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return '';
      }
      let pathname = parsed.pathname.replace(/\/+$/, '');
      if (pathname.endsWith('/api')) {
        pathname = pathname.slice(0, -4);
      }
      return `${parsed.origin}${pathname}`;
    } catch {
      return '';
    }
  }

  if (trimmed.startsWith('/')) {
    let clean = trimmed.replace(/\/+$/, '');
    if (clean.endsWith('/api')) {
      clean = clean.slice(0, -4);
    }
    return clean;
  }

  return '';
}

export function getSavedServerUrlInput(): string {
  try {
    const raw = localStorage.getItem(SERVER_URL_STORAGE_KEY);
    if (raw && raw.trim()) return raw.trim();
  } catch {
    // ignore
  }
  return '/api';
}

export function getSavedServerBaseUrl(): string {
  return normalizeServerBaseUrl(getSavedServerUrlInput());
}

export function saveServerUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const normalized = normalizeServerBaseUrl(trimmed);
  try {
    if (!normalized) {
      localStorage.setItem(SERVER_URL_STORAGE_KEY, '/api');
    } else {
      localStorage.setItem(SERVER_URL_STORAGE_KEY, normalized);
    }
  } catch {
    // ignore
  }
  return normalized;
}

export function buildApiUrl(endpointPath: string, overrideUrl?: string): string {
  const base =
    typeof overrideUrl === 'string'
      ? normalizeServerBaseUrl(overrideUrl)
      : getSavedServerBaseUrl();
  return `${base}${endpointPath}`;
}

function getCredentialsMode(overrideUrl?: string): RequestCredentials {
  const base =
    typeof overrideUrl === 'string'
      ? normalizeServerBaseUrl(overrideUrl)
      : getSavedServerBaseUrl();
  return /^https?:\/\//i.test(base) ? 'include' : 'same-origin';
}

function isExplicitServerMode(): boolean {
  try {
    const raw =
      localStorage.getItem(STORAGE_MODE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_MODE_KEY);
    return raw === 'server';
  } catch {
    return false;
  }
}

function persistLocalFallbackMode(): void {
  try {
    localStorage.setItem(STORAGE_MODE_KEY, 'local');
  } catch {
    // ignore storage access issues
  }
}

export type FetchStoreResponse =
  | {
      unchanged: true;
      revision: number;
      updatedAt: number;
    }
  | {
      unchanged: false;
      store: ProductivityStore;
      revision: number;
      updatedAt: number;
      isInitialSeed: boolean;
    };

export type SaveStoreResponse =
  | {
      ok: true;
      revision: number;
      updatedAt: number;
    }
  | {
      ok: false;
      conflict: true;
      store: ProductivityStore;
      revision: number;
      updatedAt: number;
      isInitialSeed: boolean;
    };

let memorySessionToken: string | null = null;

function getStoredToken(): string | null {
  return memorySessionToken;
}

function setStoredToken(token: string | null): void {
  memorySessionToken = token;
}

function buildAuthHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getStoredToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : extra;
}

export async function fetchAuthStatus(overrideUrl?: string): Promise<AuthStatusResponse> {
  const explicitServer = isExplicitServerMode();

  try {
    const res = await fetch(buildApiUrl('/api/auth/status', overrideUrl), {
      method: 'GET',
      credentials: getCredentialsMode(overrideUrl),
      cache: 'no-store',
      headers: buildAuthHeaders(),
    });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const isJson = contentType.includes('application/json');

    if (!res.ok || !isJson) {
      if (!explicitServer && !overrideUrl) {
        persistLocalFallbackMode();
        return { authRequired: false, authenticated: true, fallbackToLocal: true };
      }
      throw new Error(`Ошибка проверки авторизации (${res.status})`);
    }

    return (await res.json()) as AuthStatusResponse;
  } catch (err) {
    if (!explicitServer && !overrideUrl) {
      persistLocalFallbackMode();
      return { authRequired: false, authenticated: true, fallbackToLocal: true };
    }
    throw err;
  }
}

export async function setupServerPassword(
  password: string,
  rememberDevice = true,
  overrideUrl?: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch(buildApiUrl('/api/auth/setup-password', overrideUrl), {
      method: 'POST',
      credentials: getCredentialsMode(overrideUrl),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password, rememberDevice }),
    });

    if (res.ok) {
      try {
        const data = (await res.json()) as { token?: string };
        if (typeof data.token === 'string' && data.token.length > 0) {
          setStoredToken(data.token);
        }
      } catch {
        // ignore
      }
      return { ok: true };
    }

    let message = 'Не удалось задать пароль на сервере';
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // ignore
    }
    return { ok: false, error: message };
  } catch {
    return { ok: false, error: 'Сервер недоступен при сохранении пароля' };
  }
}

export async function loginWithPassword(
  password: string,
  rememberDevice = true,
  overrideUrl?: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await fetch(buildApiUrl('/api/auth/login', overrideUrl), {
    method: 'POST',
    credentials: getCredentialsMode(overrideUrl),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password, rememberDevice }),
  });

  if (res.ok) {
    try {
      const data = (await res.json()) as { token?: string };
      if (typeof data.token === 'string' && data.token.length > 0) {
        setStoredToken(data.token);
      }
    } catch {
      // ignore
    }
    return { ok: true };
  }

  let message = 'Не удалось войти';
  try {
    const data = (await res.json()) as { error?: string; retryAfterSec?: number };
    if (data.error) {
      message =
        typeof data.retryAfterSec === 'number'
          ? `${data.error} (${data.retryAfterSec} сек.)`
          : data.error;
    }
  } catch {
    // ignore
  }
  return { ok: false, error: message };
}

export async function logoutSession(): Promise<void> {
  setStoredToken(null);
  await fetch(buildApiUrl('/api/auth/logout'), {
    method: 'POST',
    credentials: getCredentialsMode(),
  });
}

export async function fetchServerStore(
  sinceRevision?: number
): Promise<FetchStoreResponse> {
  const query =
    typeof sinceRevision === 'number' ? `?since=${encodeURIComponent(sinceRevision)}` : '';
  const res = await fetch(buildApiUrl(`/api/store${query}`), {
    method: 'GET',
    credentials: getCredentialsMode(),
    cache: 'no-store',
    headers: buildAuthHeaders(),
  });

  if (res.status === 401) {
    setStoredToken(null);
    throw new UnauthorizedError();
  }
  if (!res.ok) {
    throw new Error(`Ошибка загрузки данных с сервера (${res.status})`);
  }
  return (await res.json()) as FetchStoreResponse;
}

export async function saveServerStore(
  store: ProductivityStore,
  options: { baseRevision?: number; force?: boolean; keepalive?: boolean } = {}
): Promise<SaveStoreResponse> {
  const res = await fetch(buildApiUrl('/api/store'), {
    method: 'PUT',
    credentials: getCredentialsMode(),
    keepalive: Boolean(options.keepalive),
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      store,
      baseRevision: options.baseRevision,
      force: options.force,
    }),
  });

  if (res.status === 401) {
    setStoredToken(null);
    throw new UnauthorizedError();
  }

  if (res.status === 409) {
    const conflictData = (await res.json()) as {
      store: ProductivityStore;
      revision: number;
      updatedAt: number;
      isInitialSeed: boolean;
    };
    return {
      ok: false,
      conflict: true,
      ...conflictData,
    };
  }

  if (!res.ok) {
    throw new Error(`Ошибка сохранения на сервер (${res.status})`);
  }

  return (await res.json()) as SaveStoreResponse;
}

export interface ApiHealthResult {
  ok: boolean;
  authRequired?: boolean;
  canSetupPassword?: boolean;
  revision?: number;
}

export async function checkApiHealth(
  timeoutMs = 1500,
  overrideUrl?: string
): Promise<ApiHealthResult> {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(buildApiUrl('/api/health', overrideUrl), {
      method: 'GET',
      credentials: getCredentialsMode(overrideUrl),
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok || res.status !== 200) {
      return { ok: false };
    }
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return { ok: false };
    }
    const data = (await res.json()) as {
      ok?: unknown;
      authRequired?: unknown;
      canSetupPassword?: unknown;
      revision?: unknown;
    } | null;
    if (!data || typeof data !== 'object' || data.ok !== true) {
      return { ok: false };
    }
    return {
      ok: true,
      authRequired: Boolean(data.authRequired),
      canSetupPassword: Boolean(data.canSetupPassword),
      revision: typeof data.revision === 'number' ? data.revision : undefined,
    };
  } catch {
    return { ok: false };
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}

export async function fetchHeaderWidgets(location?: {
  lat?: number;
  lon?: number;
  city?: string;
  currencies?: CurrencyTicker[];
}): Promise<HeaderWidgetsData> {
  const params = new URLSearchParams();
  if (
    typeof location?.lat === 'number' &&
    Number.isFinite(location.lat) &&
    typeof location?.lon === 'number' &&
    Number.isFinite(location.lon)
  ) {
    params.set('lat', String(location.lat));
    params.set('lon', String(location.lon));
    if (location.city?.trim()) {
      params.set('city', location.city.trim().slice(0, 60));
    }
  }
  if (location?.currencies && location.currencies.length > 0) {
    params.set('currencies', location.currencies.join(','));
  }
  const qs = params.toString();
  const res = await fetch(buildApiUrl(`/api/widgets${qs ? `?${qs}` : ''}`), {
    method: 'GET',
    credentials: getCredentialsMode(),
    cache: 'no-store',
    headers: buildAuthHeaders(),
  });

  if (res.status === 401) {
    setStoredToken(null);
    throw new UnauthorizedError();
  }
  if (!res.ok) {
    throw new Error(`Ошибка загрузки виджетов (${res.status})`);
  }
  return (await res.json()) as HeaderWidgetsData;
}
