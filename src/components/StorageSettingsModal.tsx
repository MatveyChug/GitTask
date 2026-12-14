import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Download,
  HardDrive,
  Loader2,
  MapPin,
  Navigation,
  RotateCcw,
  Search,
  Server,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { WeatherLocationConfig } from '../types/productivity';
import { checkApiHealth } from '../utils/apiClient';
import {
  DEFAULT_WEATHER_LOCATION,
  detectBrowserGeolocation,
  GeocodingCityResult,
  searchCityOpenMeteo,
} from '../utils/clientWidgets';
import type { StorageMode } from '../utils/storageAdapter';
import type { SyncStatus } from './HeaderBar';

interface StorageSettingsModalProps {
  isOpen: boolean;
  storageMode: StorageMode;
  syncStatus: SyncStatus;
  weatherConfig: WeatherLocationConfig;
  onClose: () => void;
  onSwitchStorageMode: (mode: StorageMode) => Promise<{ ok: boolean; error?: string }>;
  onUpdateWeatherConfig: (config: WeatherLocationConfig) => Promise<void>;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onClearDemoData: () => void;
  onResetDemoData: () => void;
  onOpenOnboardingWizard?: () => void;
}

export const StorageSettingsModal: React.FC<StorageSettingsModalProps> = ({
  isOpen,
  storageMode,
  syncStatus,
  weatherConfig,
  onClose,
  onSwitchStorageMode,
  onUpdateWeatherConfig,
  onExportJson,
  onImportJson,
  onClearDemoData,
  onResetDemoData,
  onOpenOnboardingWizard,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [serverProbe, setServerProbe] = useState<'checking' | 'online' | 'offline'>('checking');
  const [switchingMode, setSwitchingMode] = useState(false);
  const [modeError, setModeError] = useState<string | null>(null);

  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<GeocodingCityResult[]>([]);
  const [searchingCity, setSearchingCity] = useState(false);
  const [detectingGeo, setDetectingGeo] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const wasOpenRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }

    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      setModeError(null);
      setGeoNotice(null);
      setConfirmClear(false);
      setConfirmReset(false);
      setCityQuery('');
      setCityResults([]);
    }

    let cancelled = false;
    setServerProbe('checking');
    void checkApiHealth(1800).then((res) => {
      if (!cancelled) {
        setServerProbe(res.ok ? 'online' : 'offline');
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = cityQuery.trim();
    if (trimmed.length < 2) {
      setCityResults([]);
      setSearchingCity(false);
      return;
    }

    let cancelled = false;
    setSearchingCity(true);
    const timer = window.setTimeout(async () => {
      const results = await searchCityOpenMeteo(trimmed);
      if (!cancelled) {
        setCityResults(results);
        setSearchingCity(false);
      }
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cityQuery, isOpen]);

  if (!isOpen) return null;

  const handleSelectMode = async (target: StorageMode) => {
    if (target === storageMode || switchingMode) return;
    setModeError(null);
    setSwitchingMode(true);
    try {
      const result = await onSwitchStorageMode(target);
      if (!result.ok) {
        setModeError(result.error ?? 'Не удалось переключить режим хранилища');
      } else {
        onClose();
      }
    } finally {
      setSwitchingMode(false);
    }
  };

  const handleDetectGeolocation = async () => {
    setGeoNotice(null);
    setDetectingGeo(true);
    try {
      const detected = await detectBrowserGeolocation(6000);
      if (!detected) {
        setGeoNotice('Не удалось определить локацию автоматически. Выберите город вручную ниже.');
        return;
      }
      await onUpdateWeatherConfig({
        mode: 'auto',
        city: detected.city,
        lat: detected.lat,
        lon: detected.lon,
      });
      setGeoNotice(
        detected.source === 'ip'
          ? `Локация определена по IP: ${detected.city}`
          : `Локация обновлена: ${detected.city}`
      );
    } finally {
      setDetectingGeo(false);
    }
  };

  const handlePickCity = async (item: GeocodingCityResult) => {
    setGeoNotice(null);
    setCityQuery('');
    setCityResults([]);
    await onUpdateWeatherConfig({
      mode: 'custom',
      city: item.name,
      lat: item.latitude,
      lon: item.longitude,
    });
    setGeoNotice(`Выбран город: ${item.name}`);
  };

  const handleResetLocationDefault = async () => {
    setGeoNotice(null);
    setCityQuery('');
    setCityResults([]);
    await onUpdateWeatherConfig({ ...DEFAULT_WEATHER_LOCATION });
    setGeoNotice(`Сброшено на: ${DEFAULT_WEATHER_LOCATION.city}`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJson(file);
    }
    e.target.value = '';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="storage-settings-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/[0.08] bg-[#111216] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="storage-settings-title" className="text-base font-semibold text-[#F5F5F7]">
              Настройки GitTask и хранилища
            </h2>
            <p className="mt-0.5 text-xs text-[#8E929B]">
              Режим синхронизации, погода и управление данными
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно настроек"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.06] bg-[#181A20] text-[#8E929B] transition-colors hover:text-[#F5F5F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Секция 1: Режим хранения */}
        <section className="mt-5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#8E929B]">Хранилище данных</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#8E929B]">
              {serverProbe === 'checking' ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin text-[#8FA2FF]" />
                  <span>Проверка /api/health...</span>
                </>
              ) : serverProbe === 'online' ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
                  <span className="text-[#86EFAC]">VPS-бэкенд доступен</span>
                </>
              ) : (
                <>
                  <span className="h-2 w-2 rounded-full bg-[#64748B]" />
                  <span>Сервер не найден (static mode)</span>
                </>
              )}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={switchingMode}
              onClick={() => void handleSelectMode('local')}
              className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-all ${
                storageMode === 'local'
                  ? 'border-[#1736FF]/70 bg-[#1736FF]/12 shadow-[0_0_20px_rgba(23,54,255,0.18)]'
                  : 'border-white/[0.07] bg-[#16181D] hover:border-white/20'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <div className="flex items-center gap-2">
                  <HardDrive className="h-4 w-4 text-[#38BDF8]" />
                  <span className="text-sm font-semibold text-[#F5F5F7]">Local (браузер)</span>
                </div>
                {storageMode === 'local' && <Check className="h-4 w-4 text-[#8FA2FF]" />}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[#8E929B]">
                Сохраняется в localStorage этого устройства. Не требует сервера и пароля.
              </p>
            </button>

            <button
              type="button"
              disabled={switchingMode}
              onClick={() => void handleSelectMode('server')}
              className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-all ${
                storageMode === 'server'
                  ? 'border-[#1736FF]/70 bg-[#1736FF]/12 shadow-[0_0_20px_rgba(23,54,255,0.18)]'
                  : 'border-white/[0.07] bg-[#16181D] hover:border-white/20'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <div className="flex items-center gap-2">
                  <Server className="h-4 w-4 text-[#8FA2FF]" />
                  <span className="text-sm font-semibold text-[#F5F5F7]">VPS (свой сервер)</span>
                </div>
                {storageMode === 'server' ? (
                  <Check className="h-4 w-4 text-[#8FA2FF]" />
                ) : (
                  <Cloud className="h-3.5 w-3.5 text-[#8E929B]" />
                )}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[#8E929B]">
                Синхронизация между ПК и телефоном через Express API и защиту паролем.
              </p>
              {storageMode === 'server' && (
                <span className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-medium text-[#CBD5E1]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      syncStatus === 'error'
                        ? 'bg-[#F87171]'
                        : syncStatus === 'saving'
                        ? 'bg-[#4D66FF]'
                        : 'bg-[#22C55E]'
                    }`}
                  />
                  {syncStatus === 'error'
                    ? 'Ошибка синхронизации'
                    : syncStatus === 'saving'
                    ? 'Сохранение...'
                    : 'Синхронизировано'}
                </span>
              )}
            </button>
          </div>

          {modeError && (
            <p className="mt-2.5 rounded-xl border border-[#F87171]/30 bg-[#F87171]/10 px-3 py-2 text-xs text-[#FCA5A5]">
              {modeError}
            </p>
          )}
        </section>

        {/* Секция 2: Погода и геолокация */}
        <section className="mt-5 border-t border-white/[0.06] pt-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#8E929B]">Погода и локация</span>
            <span className="inline-flex items-center gap-1 text-[11px] text-[#CBD5E1]">
              <MapPin className="h-3 w-3 text-[#8FA2FF]" />
              <span>{weatherConfig.city}</span>
              <span className="font-mono text-[#8E929B]">
                ({weatherConfig.lat.toFixed(2)}, {weatherConfig.lon.toFixed(2)})
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleDetectGeolocation()}
              disabled={detectingGeo}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#1736FF]/40 bg-[#1736FF]/15 px-3.5 text-xs font-medium text-[#A8B6FF] transition-colors hover:bg-[#1736FF]/25 disabled:opacity-60"
            >
              {detectingGeo ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Navigation className="h-3.5 w-3.5" />
              )}
              <span>Определить по геопозиции</span>
            </button>

            <button
              type="button"
              onClick={() => void handleResetLocationDefault()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#181A20] px-3 text-xs font-medium text-[#8E929B] transition-colors hover:text-[#F5F5F7]"
            >
              <span>По умолчанию (Москва)</span>
            </button>
          </div>

          <div className="relative mt-2.5">
            <div className="flex items-center rounded-2xl border border-white/[0.08] bg-[#16181D] px-3.5 py-2 focus-within:border-[#1736FF]">
              <Search className="mr-2 h-3.5 w-3.5 shrink-0 text-[#8E929B]" />
              <input
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="Поиск города: Санкт-Петербург, Казань, London..."
                className="w-full bg-transparent text-xs text-[#F5F5F7] placeholder-[#8E929B]/60 focus:outline-none"
              />
              {searchingCity && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#8FA2FF]" />}
            </div>

            {cityResults.length > 0 && (
              <div className="mt-1.5 max-h-40 overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#16181D] p-1">
                {cityResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handlePickCity(item)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-[#F5F5F7] transition-colors hover:bg-white/[0.06]"
                  >
                    <span className="font-medium">
                      {item.name}
                      {item.admin1 ? `, ${item.admin1}` : ''}
                    </span>
                    <span className="text-[11px] text-[#8E929B]">{item.country}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {geoNotice && <p className="mt-2 text-[11px] text-[#8FA2FF]">{geoNotice}</p>}
        </section>

        {/* Секция 3: Резервная копия и управление данными */}
        <section className="mt-5 border-t border-white/[0.06] pt-4">
          <span className="mb-2.5 block text-xs font-medium text-[#8E929B]">
            Резервная копия и демо-данные
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#181A20] px-3.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:border-white/20 hover:bg-[#1F222A]"
            >
              <Download className="h-3.5 w-3.5 text-[#8FA2FF]" />
              <span>Экспорт JSON</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#181A20] px-3.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:border-white/20 hover:bg-[#1F222A]"
            >
              <Upload className="h-3.5 w-3.5 text-[#8FA2FF]" />
              <span>Импорт JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => {
                  setConfirmClear(true);
                  setConfirmReset(false);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#181A20] px-3.5 text-xs font-medium text-[#8E929B] transition-colors hover:border-[#F87171]/40 hover:text-[#F87171]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Очистить демо-данные</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClearDemoData();
                  setConfirmClear(false);
                  onClose();
                }}
                className="h-9 rounded-full border border-[#F87171]/45 bg-[#F87171]/15 px-3.5 text-xs font-semibold text-[#F87171] hover:bg-[#F87171]/25"
              >
                Подтвердить очистку
              </button>
            )}

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(true);
                  setConfirmClear(false);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#181A20] px-3.5 text-xs font-medium text-[#8E929B] transition-colors hover:text-[#F5F5F7]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Сбросить к шаблону</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onResetDemoData();
                  setConfirmReset(false);
                  onClose();
                }}
                className="h-9 rounded-full border border-[#1736FF]/50 bg-[#1736FF]/20 px-3.5 text-xs font-semibold text-[#A8B6FF] hover:bg-[#1736FF]/30"
              >
                Восстановить шаблон
              </button>
            )}
          </div>

          {onOpenOnboardingWizard && (
            <div className="mt-4 border-t border-white/[0.06] pt-4">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenOnboardingWizard();
                }}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-2xl border border-[#FF5C77]/45 bg-[#FF5C77]/12 px-4 text-xs font-semibold text-[#FF9BAE] transition-colors hover:bg-[#FF5C77]/22"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#FF5C77]" />
                <span>Запустить мастер настройки</span>
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
