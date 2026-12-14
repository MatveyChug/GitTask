import type { ProductivityStore } from '../types/productivity';
import { checkApiHealth, LEGACY_STORAGE_MODE_KEY, STORAGE_MODE_KEY } from './apiClient';
import { loadStore as loadLocalFromStorage, saveStore as saveLocalToStorage } from './storageAndSeed';

export type StorageMode = 'local' | 'server';
export type StorageModePreference = 'auto' | 'local' | 'server';

export const STORAGE_MODE_PREF_KEY = STORAGE_MODE_KEY;

export function getSavedStorageModePreference(): StorageModePreference {
  try {
    const raw =
      localStorage.getItem(STORAGE_MODE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_MODE_KEY);
    if (raw === 'local' || raw === 'server' || raw === 'auto') {
      return raw;
    }
  } catch {
    // ignore storage access issues
  }
  return 'auto';
}

export function saveStorageModePreference(pref: StorageModePreference): void {
  try {
    localStorage.setItem(STORAGE_MODE_KEY, pref);
    localStorage.removeItem(LEGACY_STORAGE_MODE_KEY);
  } catch {
    // ignore storage access issues
  }
}

export async function resolveInitialStorageMode(): Promise<{
  mode: StorageMode;
  serverAvailable: boolean;
  explicitServer: boolean;
}> {
  const pref = getSavedStorageModePreference();

  if (pref === 'local') {
    return { mode: 'local', serverAvailable: false, explicitServer: false };
  }

  const health = await checkApiHealth(1500);

  if (pref === 'server') {
    return { mode: 'server', serverAvailable: health.ok, explicitServer: true };
  }

  if (health.ok) {
    return { mode: 'server', serverAvailable: true, explicitServer: false };
  }

  saveStorageModePreference('local');
  return { mode: 'local', serverAvailable: false, explicitServer: false };
}

export function loadLocalStore(): ProductivityStore {
  return loadLocalFromStorage();
}

export function saveLocalStore(store: ProductivityStore): void {
  saveLocalToStorage(store);
}
