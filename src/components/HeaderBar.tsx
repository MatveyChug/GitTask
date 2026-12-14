import React, { useRef, useState } from 'react';
import {
  BarChart3,
  Download,
  HardDrive,
  Home,
  LogOut,
  RotateCcw,
  Server,
  TrendingUp,
  Upload,
} from 'lucide-react';
import type { StorageMode } from '../utils/storageAdapter';

export type NavSectionKey = 'home' | 'activity' | 'tracker';
export type SyncStatus = 'synced' | 'saving' | 'error';

interface HeaderBarProps {
  activeNav: NavSectionKey;
  authRequired: boolean;
  storageMode: StorageMode;
  syncStatus: SyncStatus;
  onSelectNav: (nav: NavSectionKey) => void;
  onOpenStorageSettings: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onResetDemo: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: {
  key: NavSectionKey;
  label: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { key: 'home', label: 'Главная', Icon: Home },
  { key: 'activity', label: 'Активность', Icon: BarChart3 },
  { key: 'tracker', label: 'Трекер', Icon: TrendingUp },
];

export const HeaderBar: React.FC<HeaderBarProps> = ({
  activeNav,
  authRequired,
  storageMode,
  syncStatus,
  onSelectNav,
  onOpenStorageSettings,
  onExportJson,
  onImportJson,
  onResetDemo,
  onLogout,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJson(file);
    }
    e.target.value = '';
  };

  return (
    <header className="pt-5 pb-3 sm:pt-7 sm:pb-4">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8">
        {/* Зона 1: Только белый логотип GitTask без плашек и рамок */}
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect x="2" y="2" width="9" height="9" rx="2.3" fill="#FFFFFF" />
            <path
              d="M13 2 Q17.5 5.9 22 2 Q18.1 6.5 22 11 Q17.5 7.1 13 11 Q16.9 6.5 13 2 Z"
              fill="#FFFFFF"
            />
            <rect x="2" y="13" width="9" height="9" rx="2.3" fill="#FFFFFF" />
            <rect x="13" y="13" width="9" height="9" rx="2.3" fill="#FFFFFF" />
          </svg>
          <span className="text-lg font-semibold tracking-tight text-[#FFFFFF]">GitTask</span>
        </div>

        {/* Зона 2: Центр — тёмный переключатель вкладок (rounded pill) с иконками */}
        <nav
          aria-label="Разделы дашборда"
          className="hidden items-center gap-1 rounded-full border border-white/[0.06] bg-[#121316] p-1 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] md:flex"
        >
          {NAV_ITEMS.map(({ key, label, Icon }) => {
            const isActive = activeNav === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectNav(key)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#20222A] text-[#FFFFFF] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_8px_rgba(0,0,0,0.45)]'
                    : 'text-[#8E929B] hover:text-[#F5F5F7]'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isActive ? 'text-[#FFFFFF]' : 'text-[#8E929B]'
                  }`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Зона 3: Индикатор хранилища + компактные круглые кнопки действий */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenStorageSettings}
            title={
              storageMode === 'local'
                ? 'Хранилище: Local (браузер) — нажмите для настроек'
                : 'Хранилище: VPS (свой сервер) — нажмите для настроек'
            }
            aria-label={`Настройки хранилища: ${storageMode === 'local' ? 'Local' : 'VPS'}`}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/[0.06] bg-[#121316] px-3 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-white/20 hover:bg-[#1B1D23] hover:text-[#FFFFFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1736FF]"
          >
            {storageMode === 'local' ? (
              <>
                <HardDrive className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span>Local</span>
                <span className="h-1.5 w-1.5 rounded-full bg-[#38BDF8]" aria-hidden="true" />
              </>
            ) : (
              <>
                <Server className="h-3.5 w-3.5 text-[#8FA2FF]" aria-hidden="true" />
                <span>VPS</span>
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    syncStatus === 'error'
                      ? 'bg-[#F87171]'
                      : syncStatus === 'saving'
                      ? 'animate-pulse bg-[#4D66FF]'
                      : 'bg-[#22C55E]'
                  }`}
                  aria-hidden="true"
                />
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onExportJson}
            title="Экспорт JSON"
            aria-label="Экспорт JSON"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.05] bg-[#121316] text-[#8E929B] transition-colors hover:bg-[#1B1D23] hover:text-[#F5F5F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Импорт JSON"
            aria-label="Импорт JSON"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.05] bg-[#121316] text-[#8E929B] transition-colors hover:bg-[#1B1D23] hover:text-[#F5F5F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Импортировать резервную копию JSON"
          />

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              title="Начать заново"
              aria-label="Начать заново"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.05] bg-[#121316] text-[#8E929B] transition-colors hover:bg-[#1B1D23] hover:text-[#F5F5F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <div className="flex h-10 items-center gap-1 rounded-full border border-[#F87171]/40 bg-[#111216] px-2">
              <button
                type="button"
                onClick={() => {
                  onResetDemo();
                  setConfirmReset(false);
                }}
                className="rounded-full px-2.5 py-1 text-xs font-semibold text-[#F87171] hover:bg-[#EF4444]/15 whitespace-nowrap"
              >
                Сброс
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-full px-2 py-1 text-xs text-[#8E929B] hover:text-[#F5F5F7] whitespace-nowrap"
              >
                Нет
              </button>
            </div>
          )}

          {storageMode === 'server' && authRequired && (
            <button
              type="button"
              onClick={onLogout}
              title="Выйти"
              aria-label="Выйти"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.05] bg-[#121316] text-[#8E929B] transition-colors hover:bg-[#1B1D23] hover:text-[#F5F5F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Мобильный переключатель вкладок */}
      <div className="mx-auto mt-3 flex max-w-[1360px] justify-center px-4 md:hidden">
        <nav
          aria-label="Мобильная навигация"
          className="inline-flex items-center gap-1 rounded-full border border-white/[0.06] bg-[#121316] p-1"
        >
          {NAV_ITEMS.map(({ key, label, Icon }) => {
            const isActive = activeNav === key;
            return (
              <button
                key={`mob-${key}`}
                type="button"
                onClick={() => onSelectNav(key)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-all shrink-0 ${
                  isActive
                    ? 'bg-[#20222A] text-[#FFFFFF] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                    : 'text-[#8E929B] hover:text-[#F5F5F7]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
