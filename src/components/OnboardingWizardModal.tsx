import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Globe,
  HardDrive,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  MapPin,
  Navigation,
  Plus,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_LIST, CATEGORY_STYLES } from '../data/scheduleTemplate';
import type {
  CurrencyTicker,
  HabitColorKey,
  HabitIconKey,
  QuickLinkEntry,
  ScheduleBlockTemplate,
  TaskCategory,
  WeatherLocationConfig,
  WeekdayTemplate,
} from '../types/productivity';
import {
  checkApiHealth,
  fetchAuthStatus,
  getSavedServerUrlInput,
  loginWithPassword,
  setupServerPassword,
} from '../utils/apiClient';
import {
  DEFAULT_WEATHER_LOCATION,
  detectBrowserGeolocation,
  GeocodingCityResult,
  searchCityOpenMeteo,
} from '../utils/clientWidgets';
import {
  AVAILABLE_CURRENCIES,
  DEFAULT_CURRENCIES,
  normalizeSelectedCurrencies,
} from '../utils/currencies';
import {
  HABIT_COLOR_LIST,
  HABIT_COLOR_THEMES,
  HABIT_ICON_LABELS,
  HABIT_ICON_LIST,
} from '../utils/habitKitImport';
import { hasLocalPin } from '../utils/localPinAuth';
import type { StorageMode } from '../utils/storageAdapter';
import {
  cloneDefaultWeeklySchedule,
  generateQuickLinkId,
  getDefaultQuickLinks,
} from '../utils/storageAndSeed';
import { HabitIcon } from './HabitIcon';
import { extractDomainFromUrl, normalizeQuickLinkUrl } from './QuickLinkModal';

export interface OnboardingHabitChoice {
  id: string;
  name: string;
  description?: string | null;
  icon: HabitIconKey;
  color: HabitColorKey;
  selected: boolean;
}

export interface OnboardingResult {
  storageMode: StorageMode;
  serverUrl: string;
  localPinAction: 'keep' | 'set' | 'clear';
  localPinValue?: string;
  weatherConfig: WeatherLocationConfig;
  selectedHabits: OnboardingHabitChoice[];
  selectedCurrencies: CurrencyTicker[];
  quickLinks: QuickLinkEntry[];
  weeklySchedule: WeekdayTemplate[];
  fillDemoHistory30Days: boolean;
}

interface OnboardingWizardModalProps {
  isOpen: boolean;
  initialStorageMode: StorageMode;
  initialWeatherConfig: WeatherLocationConfig;
  initialWeeklySchedule?: WeekdayTemplate[];
  initialCurrencies?: CurrencyTicker[];
  initialQuickLinks?: QuickLinkEntry[];
  onCloseSkip: () => Promise<void> | void;
  onComplete: (result: OnboardingResult) => Promise<void>;
}

const QUICK_LINK_ACCENTS = ['#1736FF', '#38BDF8', '#34D399', '#FBBF24', '#FF5C77', '#F5F5F7'];

const WEEKDAY_SHORT_TABS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

const DEFAULT_WIZARD_HABITS: OnboardingHabitChoice[] = [
  {
    id: 'starter-deep-work',
    name: 'Глубокая работа 2ч',
    description: 'Фокусная сессия без уведомлений и отвлечений',
    icon: 'code',
    color: 'sky',
    selected: true,
  },
  {
    id: 'starter-reading',
    name: 'Чтение 30 мин',
    description: 'Книги, документация или технические статьи',
    icon: 'book',
    color: 'emerald',
    selected: true,
  },
  {
    id: 'starter-workout',
    name: 'Тренировка',
    description: 'Зал, пробежка, разминка или прогулка',
    icon: 'dumbbell',
    color: 'orange',
    selected: true,
  },
  {
    id: 'starter-plan',
    name: 'План на завтра',
    description: 'Вечерний обзор итогов и 3 главных приоритета',
    icon: 'target',
    color: 'pink',
    selected: true,
  },
];

function cloneSchedule(source?: WeekdayTemplate[]): WeekdayTemplate[] {
  const base =
    source && source.length === 7 ? source : cloneDefaultWeeklySchedule();
  return base.map((day, idx) => ({
    weekdayIndex: idx,
    dayName: day.dayName,
    focusSummary: day.focusSummary,
    blocks: day.blocks.map((b) => ({ ...b })),
  }));
}

export const OnboardingWizardModal: React.FC<OnboardingWizardModalProps> = ({
  isOpen,
  initialStorageMode,
  initialWeatherConfig,
  initialWeeklySchedule,
  initialCurrencies,
  initialQuickLinks,
  onCloseSkip,
  onComplete,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [submitting, setSubmitting] = useState(false);

  const wasOpenRef = useRef(false);

  // Шаг 1: Хранилище и подключение
  const [selectedMode, setSelectedMode] = useState<StorageMode>(initialStorageMode);
  const [serverUrl, setServerUrl] = useState<string>(() => {
    const saved = getSavedServerUrlInput();
    return saved === '/api' ? '' : saved;
  });
  const [healthStatus, setHealthStatus] = useState<
    'idle' | 'checking' | 'online' | 'offline'
  >('idle');
  const [healthInfo, setHealthInfo] = useState<string | null>(null);

  // Шаг 2: Безопасность
  const [serverAuthLoading, setServerAuthLoading] = useState(false);
  const [serverAuthState, setServerAuthState] = useState<{
    reachable: boolean;
    authRequired: boolean;
    authenticated: boolean;
    canSetupPassword: boolean;
  } | null>(null);
  const [serverPassword, setServerPassword] = useState('');
  const [serverPasswordConfirm, setServerPasswordConfirm] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const [serverAuthSubmitting, setServerAuthSubmitting] = useState(false);
  const [serverAuthMessage, setServerAuthMessage] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  const [existingLocalPin, setExistingLocalPin] = useState(false);
  const [localPinChoice, setLocalPinChoice] = useState<'none' | 'keep' | 'set'>('none');
  const [localPinValue, setLocalPinValue] = useState('');
  const [localPinConfirm, setLocalPinConfirm] = useState('');
  const [stepError, setStepError] = useState<string | null>(null);

  // Шаг 3: Погода, привычки, валюты и быстрые ссылки
  const [weatherConfig, setWeatherConfig] =
    useState<WeatherLocationConfig>(initialWeatherConfig);
  const [detectingGeo, setDetectingGeo] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<GeocodingCityResult[]>([]);
  const [searchingCity, setSearchingCity] = useState(false);

  const [habits, setHabits] = useState<OnboardingHabitChoice[]>(() =>
    DEFAULT_WIZARD_HABITS.map((h) => ({ ...h }))
  );
  const [showCustomHabitForm, setShowCustomHabitForm] = useState(false);
  const [customHabitName, setCustomHabitName] = useState('');
  const [customHabitIcon, setCustomHabitIcon] = useState<HabitIconKey>('sparkles');
  const [customHabitColor, setCustomHabitColor] = useState<HabitColorKey>('purple');

  const [selectedCurrencies, setSelectedCurrencies] = useState<CurrencyTicker[]>(() =>
    normalizeSelectedCurrencies(initialCurrencies ?? DEFAULT_CURRENCIES)
  );
  const [quickLinks, setQuickLinks] = useState<QuickLinkEntry[]>(() =>
    initialQuickLinks ? initialQuickLinks.map((q) => ({ ...q })) : getDefaultQuickLinks()
  );
  const [newLinkTitle, setNewLinkTitle] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkAccent, setNewLinkAccent] = useState('#1736FF');

  // Шаг 4: Конструктор недели
  const [weeklySchedule, setWeeklySchedule] = useState<WeekdayTemplate[]>(() =>
    cloneSchedule(initialWeeklySchedule)
  );
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);
  const [fillDemoHistory30Days, setFillDemoHistory30Days] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) {
      return;
    }
    wasOpenRef.current = true;

    setStep(1);
    setSubmitting(false);
    setSelectedMode(initialStorageMode);
    const savedUrl = getSavedServerUrlInput();
    setServerUrl(savedUrl === '/api' ? '' : savedUrl);
    setHealthStatus('idle');
    setHealthInfo(null);
    setServerAuthState(null);
    setServerPassword('');
    setServerPasswordConfirm('');
    setRememberDevice(true);
    setServerAuthMessage(null);

    const hasPin = hasLocalPin();
    setExistingLocalPin(hasPin);
    setLocalPinChoice(hasPin ? 'keep' : 'none');
    setLocalPinValue('');
    setLocalPinConfirm('');
    setStepError(null);

    setWeatherConfig(initialWeatherConfig);
    setGeoNotice(null);
    setCityQuery('');
    setCityResults([]);

    setHabits(DEFAULT_WIZARD_HABITS.map((h) => ({ ...h })));
    setShowCustomHabitForm(false);
    setCustomHabitName('');
    setCustomHabitIcon('sparkles');
    setCustomHabitColor('purple');

    setSelectedCurrencies(
      normalizeSelectedCurrencies(initialCurrencies ?? DEFAULT_CURRENCIES)
    );
    setQuickLinks(
      initialQuickLinks ? initialQuickLinks.map((q) => ({ ...q })) : getDefaultQuickLinks()
    );
    setNewLinkTitle('');
    setNewLinkUrl('');
    setNewLinkAccent('#1736FF');

    setWeeklySchedule(cloneSchedule(initialWeeklySchedule));
    setActiveDayIdx(0);
    setCopiedNotice(null);
    setFillDemoHistory30Days(false);
  }, [
    isOpen,
    initialStorageMode,
    initialWeatherConfig,
    initialWeeklySchedule,
    initialCurrencies,
    initialQuickLinks,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        void onCloseSkip();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCloseSkip, submitting]);

  // Поиск города (Шаг 3)
  useEffect(() => {
    if (!isOpen || step !== 3) return;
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
  }, [cityQuery, isOpen, step]);

  const probeServerAuth = async (targetUrl: string) => {
    setServerAuthLoading(true);
    setServerAuthMessage(null);
    try {
      const health = await checkApiHealth(2200, targetUrl);
      if (!health.ok) {
        setServerAuthState({
          reachable: false,
          authRequired: false,
          authenticated: false,
          canSetupPassword: false,
        });
        return;
      }
      const status = await fetchAuthStatus(targetUrl);
      setServerAuthState({
        reachable: true,
        authRequired: status.authRequired,
        authenticated: status.authenticated,
        canSetupPassword: Boolean(status.canSetupPassword),
      });
    } catch {
      setServerAuthState({
        reachable: false,
        authRequired: false,
        authenticated: false,
        canSetupPassword: false,
      });
    } finally {
      setServerAuthLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && step === 2 && selectedMode === 'server') {
      void probeServerAuth(serverUrl);
    }
  }, [isOpen, step, selectedMode, serverUrl]);

  if (!isOpen) return null;

  const handleCheckConnection = async () => {
    setHealthStatus('checking');
    setHealthInfo(null);
    setStepError(null);
    const res = await checkApiHealth(2500, serverUrl);
    if (res.ok) {
      setHealthStatus('online');
      setHealthInfo(
        res.canSetupPassword
          ? 'Подключено • Пароль ещё не задан'
          : res.authRequired
          ? 'Подключено • Требуется вход по паролю'
          : 'Подключено • Сервер готов к синхронизации'
      );
    } else {
      setHealthStatus('offline');
      setHealthInfo(
        'Сервер не отвечает. Проверьте адрес или запуск бэкенда — вы всё равно можете продолжить настройку.'
      );
    }
  };

  const handleSetupServerPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerAuthMessage(null);
    if (serverPassword.trim().length < 4) {
      setServerAuthMessage({
        tone: 'error',
        text: 'Пароль должен содержать минимум 4 символа',
      });
      return;
    }
    if (serverPassword !== serverPasswordConfirm) {
      setServerAuthMessage({
        tone: 'error',
        text: 'Пароли не совпадают',
      });
      return;
    }
    setServerAuthSubmitting(true);
    try {
      const res = await setupServerPassword(serverPassword, rememberDevice, serverUrl);
      if (!res.ok) {
        setServerAuthMessage({ tone: 'error', text: res.error });
        return;
      }
      setServerPassword('');
      setServerPasswordConfirm('');
      setServerAuthMessage({
        tone: 'success',
        text: 'Пароль сервера сохранён, устройство авторизовано',
      });
      await probeServerAuth(serverUrl);
    } finally {
      setServerAuthSubmitting(false);
    }
  };

  const handleLoginServerPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerAuthMessage(null);
    if (!serverPassword.trim()) {
      setServerAuthMessage({ tone: 'error', text: 'Введите пароль сервера' });
      return;
    }
    setServerAuthSubmitting(true);
    try {
      const res = await loginWithPassword(serverPassword, rememberDevice, serverUrl);
      if (!res.ok) {
        setServerAuthMessage({ tone: 'error', text: res.error });
        return;
      }
      setServerPassword('');
      setServerAuthMessage({
        tone: 'success',
        text: 'Вход выполнен успешно',
      });
      await probeServerAuth(serverUrl);
    } catch {
      setServerAuthMessage({
        tone: 'error',
        text: 'Ошибка соединения при проверке пароля',
      });
    } finally {
      setServerAuthSubmitting(false);
    }
  };

  const handleNext = () => {
    setStepError(null);

    if (step === 1) {
      setStep(2);
      return;
    }

    if (step === 2) {
      if (selectedMode === 'local' && localPinChoice === 'set') {
        if (localPinValue.trim().length < 4) {
          setStepError('Локальный PIN / пароль должен быть не короче 4 символов.');
          return;
        }
        if (localPinValue !== localPinConfirm) {
          setStepError('Введённые PIN-коды не совпадают.');
          return;
        }
      }
      setStep(3);
      return;
    }

    if (step === 3) {
      setStep(4);
    }
  };

  const handleFinish = async () => {
    setStepError(null);
    setSubmitting(true);
    try {
      const sanitizedSchedule = weeklySchedule.map((day, idx) => ({
        weekdayIndex: idx,
        dayName: day.dayName,
        focusSummary: day.focusSummary.trim() || 'Продуктивный день',
        blocks: day.blocks
          .filter((b) => b.title.trim().length > 0)
          .map((b) => ({
            timeSlot: b.timeSlot.trim() || '09:00 – 10:00',
            title: b.title.trim(),
            category: b.category,
            priority: Boolean(b.priority),
          })),
      }));

      await onComplete({
        storageMode: selectedMode,
        serverUrl: serverUrl.trim() || '/api',
        localPinAction:
          selectedMode === 'local'
            ? localPinChoice === 'set'
              ? 'set'
              : localPinChoice === 'keep'
              ? 'keep'
              : 'clear'
            : 'keep',
        localPinValue: localPinChoice === 'set' ? localPinValue.trim() : undefined,
        weatherConfig,
        selectedHabits: habits.filter((h) => h.selected),
        selectedCurrencies,
        quickLinks,
        weeklySchedule: sanitizedSchedule,
        fillDemoHistory30Days,
      });
    } catch (err) {
      setStepError(
        err instanceof Error ? err.message : 'Не удалось сохранить настройки мастера'
      );
      setSubmitting(false);
    }
  };

  // Хелперы для Шага 3
  const handleDetectGeolocation = async () => {
    setGeoNotice(null);
    setDetectingGeo(true);
    try {
      const detected = await detectBrowserGeolocation(6000);
      if (!detected) {
        setGeoNotice('Не удалось определить локацию автоматически. Выберите город вручную.');
        return;
      }
      setWeatherConfig({
        mode: 'auto',
        city: detected.city,
        lat: detected.lat,
        lon: detected.lon,
      });
      setGeoNotice(
        detected.source === 'ip'
          ? `Город определён по IP: ${detected.city}`
          : `Город определён: ${detected.city}`
      );
    } finally {
      setDetectingGeo(false);
    }
  };

  const handlePickCity = (item: GeocodingCityResult) => {
    setWeatherConfig({
      mode: 'custom',
      city: item.name,
      lat: item.latitude,
      lon: item.longitude,
    });
    setCityQuery('');
    setCityResults([]);
    setGeoNotice(`Выбран город: ${item.name}`);
  };

  const handleAddCustomHabit = () => {
    const trimmed = customHabitName.trim();
    if (!trimmed) return;
    setHabits((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        description: null,
        icon: customHabitIcon,
        color: customHabitColor,
        selected: true,
      },
    ]);
    setCustomHabitName('');
    setShowCustomHabitForm(false);
  };

  const handleToggleCurrency = (code: CurrencyTicker) => {
    setSelectedCurrencies((prev) => {
      if (prev.includes(code)) {
        if (prev.length <= 1) return prev;
        return prev.filter((item) => item !== code);
      }
      return [...prev, code];
    });
  };

  const handleAddQuickLink = () => {
    const trimmedTitle = newLinkTitle.trim();
    const normalizedUrl = normalizeQuickLinkUrl(newLinkUrl);
    const domain = extractDomainFromUrl(newLinkUrl);
    if (!trimmedTitle || !domain) return;

    setQuickLinks((prev) => [
      ...prev,
      {
        id: generateQuickLinkId(),
        title: trimmedTitle.slice(0, 40),
        url: normalizedUrl,
        accentColor: newLinkAccent,
        createdAt: Date.now(),
      },
    ]);
    setNewLinkTitle('');
    setNewLinkUrl('');
  };

  // Хелперы для Шага 4 (конструктор недели)
  const activeDay = weeklySchedule[activeDayIdx] ?? weeklySchedule[0];

  const updateActiveDayFocus = (focusSummary: string) => {
    setWeeklySchedule((prev) =>
      prev.map((day, idx) => (idx === activeDayIdx ? { ...day, focusSummary } : day))
    );
  };

  const updateBlock = (
    blockIdx: number,
    patch: Partial<ScheduleBlockTemplate>
  ) => {
    setWeeklySchedule((prev) =>
      prev.map((day, idx) =>
        idx === activeDayIdx
          ? {
              ...day,
              blocks: day.blocks.map((b, i) => (i === blockIdx ? { ...b, ...patch } : b)),
            }
          : day
      )
    );
  };

  const addBlockToActiveDay = () => {
    setWeeklySchedule((prev) =>
      prev.map((day, idx) =>
        idx === activeDayIdx
          ? {
              ...day,
              blocks: [
                ...day.blocks,
                {
                  timeSlot: '18:00 – 19:00',
                  title: 'Новый блок фокуса',
                  category: 'Проект' as TaskCategory,
                  priority: false,
                },
              ],
            }
          : day
      )
    );
  };

  const removeBlockFromActiveDay = (blockIdx: number) => {
    setWeeklySchedule((prev) =>
      prev.map((day, idx) =>
        idx === activeDayIdx
          ? {
              ...day,
              blocks: day.blocks.filter((_, i) => i !== blockIdx),
            }
          : day
      )
    );
  };

  const handleCopyToWeekdays = () => {
    const templateDay = weeklySchedule[activeDayIdx];
    if (!templateDay) return;
    setWeeklySchedule((prev) =>
      prev.map((day, idx) =>
        idx >= 0 && idx <= 4
          ? {
              ...day,
              focusSummary: templateDay.focusSummary,
              blocks: templateDay.blocks.map((b) => ({ ...b })),
            }
          : day
      )
    );
    setCopiedNotice(`Расписание «${templateDay.dayName}» скопировано на Пн–Пт`);
    window.setTimeout(() => setCopiedNotice(null), 2600);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-wizard-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-md sm:p-5"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-[#121316] shadow-[0_24px_80px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.06)]">
        {/* Шапка мастера */}
        <div className="border-b border-white/[0.06] px-5 pt-5 pb-4 sm:px-7">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#FF5C77]/35 bg-[#FF5C77]/12 text-[#FF5C77] shadow-[0_0_20px_rgba(255,92,119,0.18)]">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="onboarding-wizard-title"
                    className="text-base font-bold tracking-tight text-[#F5F5F7] sm:text-lg"
                  >
                    Настройка GitTask
                  </h2>
                  <span className="rounded-full border border-[#FF5C77]/35 bg-[#FF5C77]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#FF8FA3]">
                    Шаг {step} из 4
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#8E929B]">
                  {step === 1 && 'Выберите место хранения данных и подключение'}
                  {step === 2 && 'Настройте защиту доступа к вашей панели'}
                  {step === 3 && 'Укажите город для погоды и стартовые привычки'}
                  {step === 4 && 'Настройте шаблон недельного расписания Пн–Вс'}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void onCloseSkip()}
              aria-label="Закрыть мастер настройки"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.07] bg-[#181A20] text-[#8E929B] transition-colors hover:text-[#F5F5F7] disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Прогресс-бар 4 шагов */}
          <div className="mt-4 grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((num) => (
              <div
                key={num}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  num <= step
                    ? 'bg-[#FF5C77] shadow-[0_0_10px_rgba(255,92,119,0.45)]'
                    : 'bg-white/[0.07]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Основное содержимое шага */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          {/* ШАГ 1: Хранилище */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMode('local');
                    setStepError(null);
                  }}
                  className={`flex flex-col items-start rounded-3xl border p-5 text-left transition-all ${
                    selectedMode === 'local'
                      ? 'border-[#FF5C77]/75 bg-[#FF5C77]/10 shadow-[0_0_24px_rgba(255,92,119,0.16)]'
                      : 'border-white/[0.07] bg-[#17191E] hover:border-white/20'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.06] text-[#38BDF8]">
                        <HardDrive className="h-4 w-4" />
                      </div>
                      <div>
                        <span className="block text-sm font-semibold text-[#F5F5F7]">
                          Локально в этом браузере
                        </span>
                        <span className="text-[11px] font-medium text-[#8E929B]">
                          localStorage
                        </span>
                      </div>
                    </div>
                    {selectedMode === 'local' && (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FF5C77] text-[#0B0C0E]">
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                      </span>
                    )}
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-[#A1A6B0]">
                    Идеально для быстрого старта на одном устройстве без настройки сервера.
                    Данные хранятся только у вас, доступен экспорт в JSON.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedMode('server');
                    setStepError(null);
                  }}
                  className={`flex flex-col items-start rounded-3xl border p-5 text-left transition-all ${
                    selectedMode === 'server'
                      ? 'border-[#FF5C77]/75 bg-[#FF5C77]/10 shadow-[0_0_24px_rgba(255,92,119,0.16)]'
                      : 'border-white/[0.07] bg-[#17191E] hover:border-white/20'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.06] text-[#FF8FA3]">
                        <Server className="h-4 w-4" />
                      </div>
                      <div>
                        <span className="block text-sm font-semibold text-[#F5F5F7]">
                          Свой сервер
                        </span>
                        <span className="text-[11px] font-medium text-[#8E929B]">
                          Self-hosted VPS / Docker
                        </span>
                      </div>
                    </div>
                    {selectedMode === 'server' && (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FF5C77] text-[#0B0C0E]">
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                      </span>
                    )}
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-[#A1A6B0]">
                    Синхронизация между ПК и телефоном через ваш собственный бэкенд и файл{' '}
                    <code className="text-[#CBD5E1]">gittask-store.json</code>.
                  </p>
                </button>
              </div>

              {selectedMode === 'server' && (
                <div className="rounded-3xl border border-white/[0.08] bg-[#17191E] p-4 transition-all sm:p-5">
                  <label
                    htmlFor="wizard-server-url"
                    className="mb-1.5 block text-xs font-medium text-[#CBD5E1]"
                  >
                    URL сервера
                  </label>
                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <input
                      id="wizard-server-url"
                      type="text"
                      value={serverUrl}
                      onChange={(e) => {
                        setServerUrl(e.target.value);
                        setHealthStatus('idle');
                        setHealthInfo(null);
                      }}
                      placeholder="https://tasks.example.com или http://192.168.1.100:3000"
                      className="flex-1 rounded-2xl border border-white/[0.08] bg-[#111216] px-4 py-2.5 text-sm text-[#F5F5F7] placeholder-[#6B707B] focus:border-[#FF5C77] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCheckConnection()}
                      disabled={healthStatus === 'checking'}
                      className="inline-flex h-[42px] shrink-0 items-center justify-center gap-2 rounded-2xl border border-[#FF5C77]/45 bg-[#FF5C77]/15 px-4 text-xs font-semibold text-[#FF9BAE] transition-colors hover:bg-[#FF5C77]/25 disabled:opacity-60"
                    >
                      {healthStatus === 'checking' ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Server className="h-4 w-4" />
                      )}
                      <span>Проверить подключение</span>
                    </button>
                  </div>

                  <p className="mt-2 text-[11px] leading-relaxed text-[#8E929B]">
                    Оставьте пустым, если открыли панель со своего VPS / Docker, или укажите адрес
                    внешнего бэкенда (например,{' '}
                    <code className="text-[#CBD5E1]">https://your-domain.com</code>)
                  </p>

                  {healthInfo && (
                    <div
                      className={`mt-3 flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
                        healthStatus === 'online'
                          ? 'border-[#22C55E]/35 bg-[#22C55E]/10 text-[#86EFAC]'
                          : 'border-[#F87171]/35 bg-[#F87171]/10 text-[#FCA5A5]'
                      }`}
                    >
                      <span
                        className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                          healthStatus === 'online' ? 'bg-[#22C55E]' : 'bg-[#F87171]'
                        }`}
                      />
                      <span className="leading-relaxed">{healthInfo}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ШАГ 2: Безопасность */}
          {step === 2 && (
            <div className="space-y-4">
              {selectedMode === 'server' ? (
                <div className="rounded-3xl border border-white/[0.08] bg-[#17191E] p-5">
                  {serverAuthLoading ? (
                    <div className="flex items-center gap-2.5 py-4 text-xs text-[#8E929B]">
                      <Loader2 className="h-4 w-4 animate-spin text-[#FF5C77]" />
                      <span>Проверка статуса авторизации на сервере...</span>
                    </div>
                  ) : !serverAuthState?.reachable ? (
                    <div className="space-y-3">
                      <p className="text-sm font-medium text-[#FCA5A5]">
                        Сервер пока не отвечает
                      </p>
                      <p className="text-xs text-[#8E929B]">
                        Вы можете вернуться назад и изменить адрес, нажать «Проверить снова» или
                        нажать «Далее» для настройки погоды и расписания.
                      </p>
                      <button
                        type="button"
                        onClick={() => void probeServerAuth(serverUrl)}
                        className="rounded-full border border-white/[0.1] bg-[#111216] px-4 py-2 text-xs font-medium text-[#F5F5F7] hover:border-white/25"
                      >
                        Проверить снова
                      </button>
                    </div>
                  ) : serverAuthState.canSetupPassword ? (
                    <form onSubmit={handleSetupServerPassword} className="space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FF5C77]/15 text-[#FF5C77]">
                          <KeyRound className="h-4 w-4" />
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold text-[#F5F5F7]">
                            Задать пароль для сервера
                          </h3>
                          <p className="mt-0.5 text-xs text-[#8E929B]">
                            Пароль защитит ваши данные на VPS. Вы также можете оставить сервер
                            без пароля, если он работает только в закрытой сети.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#8E929B]">
                            Новый пароль (от 4 символов)
                          </label>
                          <input
                            type="password"
                            value={serverPassword}
                            onChange={(e) => setServerPassword(e.target.value)}
                            placeholder="Введите пароль"
                            className="w-full rounded-2xl border border-white/[0.08] bg-[#111216] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder-[#6B707B] focus:border-[#FF5C77] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#8E929B]">
                            Повторите пароль
                          </label>
                          <input
                            type="password"
                            value={serverPasswordConfirm}
                            onChange={(e) => setServerPasswordConfirm(e.target.value)}
                            placeholder="Повторите пароль"
                            className="w-full rounded-2xl border border-white/[0.08] bg-[#111216] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder-[#6B707B] focus:border-[#FF5C77] focus:outline-none"
                          />
                        </div>
                      </div>

                      <label className="flex cursor-pointer items-center gap-2 text-xs text-[#CBD5E1]">
                        <input
                          type="checkbox"
                          checked={rememberDevice}
                          onChange={(e) => setRememberDevice(e.target.checked)}
                          className="h-4 w-4 rounded border-white/20 bg-[#111216] accent-[#FF5C77]"
                        />
                        <span>Запомнить это устройство на 30 дней</span>
                      </label>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="submit"
                          disabled={serverAuthSubmitting}
                          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#FF5C77] px-5 text-xs font-semibold text-[#0B0C0E] transition-opacity hover:opacity-90 disabled:opacity-50"
                        >
                          {serverAuthSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          <span>Установить пароль и войти</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setStep(3)}
                          className="h-10 rounded-full border border-white/[0.1] bg-[#111216] px-4 text-xs font-medium text-[#8E929B] hover:text-[#F5F5F7]"
                        >
                          Продолжить без пароля
                        </button>
                      </div>
                    </form>
                  ) : serverAuthState.authRequired && !serverAuthState.authenticated ? (
                    <form onSubmit={handleLoginServerPassword} className="space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FF5C77]/15 text-[#FF5C77]">
                          <Lock className="h-4 w-4" />
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold text-[#F5F5F7]">
                            Сервер защищён паролем
                          </h3>
                          <p className="mt-0.5 text-xs text-[#8E929B]">
                            Введите пароль от вашего сервера для синхронизации настроек.
                          </p>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#8E929B]">
                          Пароль сервера
                        </label>
                        <input
                          type="password"
                          value={serverPassword}
                          onChange={(e) => setServerPassword(e.target.value)}
                          placeholder="Введите пароль"
                          className="w-full rounded-2xl border border-white/[0.08] bg-[#111216] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder-[#6B707B] focus:border-[#FF5C77] focus:outline-none"
                        />
                      </div>

                      <label className="flex cursor-pointer items-center gap-2 text-xs text-[#CBD5E1]">
                        <input
                          type="checkbox"
                          checked={rememberDevice}
                          onChange={(e) => setRememberDevice(e.target.checked)}
                          className="h-4 w-4 rounded border-white/20 bg-[#111216] accent-[#FF5C77]"
                        />
                        <span>Запомнить устройство</span>
                      </label>

                      <button
                        type="submit"
                        disabled={serverAuthSubmitting}
                        className="inline-flex h-10 items-center gap-2 rounded-full bg-[#FF5C77] px-5 text-xs font-semibold text-[#0B0C0E] transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        {serverAuthSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>Войти</span>
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center gap-3 py-2 text-[#86EFAC]">
                      <CheckCircle2 className="h-5 w-5 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold">
                          Устройство авторизовано на сервере
                        </p>
                        <p className="mt-0.5 text-xs text-[#A1A6B0]">
                          Доступ к хранилищу открыт. Можно переходить к следующему шагу.
                        </p>
                      </div>
                    </div>
                  )}

                  {serverAuthMessage && (
                    <p
                      className={`mt-3 rounded-2xl border px-3.5 py-2 text-xs ${
                        serverAuthMessage.tone === 'success'
                          ? 'border-[#22C55E]/35 bg-[#22C55E]/10 text-[#86EFAC]'
                          : 'border-[#F87171]/35 bg-[#F87171]/10 text-[#FCA5A5]'
                      }`}
                    >
                      {serverAuthMessage.text}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3 rounded-3xl border border-white/[0.08] bg-[#17191E] p-5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FF5C77]/15 text-[#FF5C77]">
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[#F5F5F7]">
                        Локальная защита экрана (опционально)
                      </h3>
                      <p className="mt-0.5 text-xs text-[#8E929B]">
                        Вы можете задать PIN-код или пароль, чтобы панель запрашивала его при
                        открытии в этом браузере. Хэш хранится локально.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLocalPinChoice('none');
                        setStepError(null);
                      }}
                      className={`rounded-2xl border p-3.5 text-left transition-all ${
                        localPinChoice === 'none'
                          ? 'border-[#FF5C77]/75 bg-[#FF5C77]/10'
                          : 'border-white/[0.07] bg-[#111216] hover:border-white/20'
                      }`}
                    >
                      <span className="block text-xs font-semibold text-[#F5F5F7]">
                        Без пароля
                      </span>
                      <span className="mt-1 block text-[11px] text-[#8E929B]">
                        Мгновенный вход без ввода PIN-кода
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setLocalPinChoice('set');
                        setStepError(null);
                      }}
                      className={`rounded-2xl border p-3.5 text-left transition-all ${
                        localPinChoice === 'set'
                          ? 'border-[#FF5C77]/75 bg-[#FF5C77]/10'
                          : 'border-white/[0.07] bg-[#111216] hover:border-white/20'
                      }`}
                    >
                      <span className="block text-xs font-semibold text-[#F5F5F7]">
                        {existingLocalPin ? 'Задать новый PIN / пароль' : 'Установить PIN / пароль'}
                      </span>
                      <span className="mt-1 block text-[11px] text-[#8E929B]">
                        Блокировка экрана при открытии вкладки
                      </span>
                    </button>
                  </div>

                  {existingLocalPin && (
                    <button
                      type="button"
                      onClick={() => {
                        setLocalPinChoice('keep');
                        setStepError(null);
                      }}
                      className={`w-full rounded-2xl border px-3.5 py-2.5 text-left text-xs transition-all ${
                        localPinChoice === 'keep'
                          ? 'border-[#22C55E]/60 bg-[#22C55E]/10 text-[#86EFAC]'
                          : 'border-white/[0.07] bg-[#111216] text-[#CBD5E1] hover:border-white/20'
                      }`}
                    >
                      Оставить текущий установленный локальный PIN-код без изменений
                    </button>
                  )}

                  {localPinChoice === 'set' && (
                    <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#8E929B]">
                          PIN-код или пароль (от 4 символов)
                        </label>
                        <input
                          type="password"
                          value={localPinValue}
                          onChange={(e) => setLocalPinValue(e.target.value)}
                          placeholder="Например: 4829"
                          className="w-full rounded-2xl border border-white/[0.08] bg-[#111216] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder-[#6B707B] focus:border-[#FF5C77] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#8E929B]">
                          Повторите PIN / пароль
                        </label>
                        <input
                          type="password"
                          value={localPinConfirm}
                          onChange={(e) => setLocalPinConfirm(e.target.value)}
                          placeholder="Повторите"
                          className="w-full rounded-2xl border border-white/[0.08] bg-[#111216] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder-[#6B707B] focus:border-[#FF5C77] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ШАГ 3: Погода и привычки */}
          {step === 3 && (
            <div className="space-y-5">
              {/* Блок Погода */}
              <div className="rounded-3xl border border-white/[0.08] bg-[#17191E] p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F5F5F7]">
                    Город для виджета погоды
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#111216] px-3 py-1 text-[11px] text-[#CBD5E1]">
                    <MapPin className="h-3 w-3 text-[#FF5C77]" />
                    <span>{weatherConfig.city}</span>
                    <span className="font-mono text-[#8E929B]">
                      ({weatherConfig.lat.toFixed(2)}, {weatherConfig.lon.toFixed(2)})
                    </span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={detectingGeo}
                    onClick={() => void handleDetectGeolocation()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#FF5C77]/45 bg-[#FF5C77]/15 px-3.5 text-xs font-medium text-[#FF9BAE] transition-colors hover:bg-[#FF5C77]/25 disabled:opacity-60"
                  >
                    {detectingGeo ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Navigation className="h-3.5 w-3.5" />
                    )}
                    <span>Определить автоматически</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWeatherConfig({ ...DEFAULT_WEATHER_LOCATION });
                      setGeoNotice(`Выбрано по умолчанию: ${DEFAULT_WEATHER_LOCATION.city}`);
                    }}
                    className="h-9 rounded-full border border-white/[0.08] bg-[#111216] px-3 text-xs font-medium text-[#8E929B] hover:text-[#F5F5F7]"
                  >
                    Москва (по умолчанию)
                  </button>
                </div>

                <div className="relative mt-3">
                  <div className="flex items-center rounded-2xl border border-white/[0.08] bg-[#111216] px-3.5 py-2.5 focus-within:border-[#FF5C77]">
                    <Search className="mr-2 h-3.5 w-3.5 shrink-0 text-[#8E929B]" />
                    <input
                      type="text"
                      value={cityQuery}
                      onChange={(e) => setCityQuery(e.target.value)}
                      placeholder="Поиск города: Санкт-Петербург, Минск, Алматы, Berlin..."
                      className="w-full bg-transparent text-xs text-[#F5F5F7] placeholder-[#6B707B] focus:outline-none"
                    />
                    {searchingCity && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF5C77]" />}
                  </div>

                  {cityResults.length > 0 && (
                    <div className="mt-1.5 max-h-36 overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#111216] p-1">
                      {cityResults.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handlePickCity(item)}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-[#F5F5F7] hover:bg-white/[0.06]"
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

                {geoNotice && (
                  <p className="mt-2 text-[11px] text-[#FF9BAE]">{geoNotice}</p>
                )}
              </div>

              {/* Блок Стартовые привычки */}
              <div className="rounded-3xl border border-white/[0.08] bg-[#17191E] p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-[#F5F5F7]">
                      Стартовые привычки (Трекер и Активность)
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#8E929B]">
                      Выберите шаблоны или добавьте свои привычки
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setHabits((prev) => prev.map((h) => ({ ...h, selected: false })))
                      }
                      className="rounded-full border border-white/[0.08] bg-[#111216] px-3 py-1 text-[11px] font-medium text-[#8E929B] hover:text-[#F5F5F7]"
                    >
                      Начать с чистого листа
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCustomHabitForm((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#FF5C77]/45 bg-[#FF5C77]/15 px-3 py-1 text-[11px] font-semibold text-[#FF9BAE] hover:bg-[#FF5C77]/25"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Своя привычка</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {habits.map((habit) => {
                    const theme = HABIT_COLOR_THEMES[habit.color];
                    return (
                      <button
                        key={habit.id}
                        type="button"
                        onClick={() =>
                          setHabits((prev) =>
                            prev.map((h) =>
                              h.id === habit.id ? { ...h, selected: !h.selected } : h
                            )
                          )
                        }
                        className={`flex items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-all ${
                          habit.selected
                            ? 'border-[#FF5C77]/65 bg-[#111216]'
                            : 'border-white/[0.06] bg-[#111216]/60 opacity-65 hover:opacity-95'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            style={{ backgroundColor: theme.iconBg }}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.06]"
                          >
                            <HabitIcon
                              icon={habit.icon}
                              className="h-4 w-4"
                              color={theme.accent}
                            />
                          </div>
                          <div className="min-w-0">
                            <span className="block truncate text-xs font-semibold text-[#F5F5F7]">
                              {habit.name}
                            </span>
                            {habit.description && (
                              <span className="block truncate text-[10px] text-[#8E929B]">
                                {habit.description}
                              </span>
                            )}
                          </div>
                        </div>

                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            habit.selected
                              ? 'border-[#FF5C77] bg-[#FF5C77] text-[#0B0C0E]'
                              : 'border-white/20 bg-transparent'
                          }`}
                        >
                          {habit.selected && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {showCustomHabitForm && (
                  <div className="mt-3 space-y-3 rounded-2xl border border-white/[0.08] bg-[#111216] p-3.5">
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={customHabitName}
                        onChange={(e) => setCustomHabitName(e.target.value)}
                        placeholder="Название привычки, например: Английский 20 мин"
                        maxLength={60}
                        className="flex-1 rounded-xl border border-white/[0.08] bg-[#17191E] px-3 py-2 text-xs text-[#F5F5F7] placeholder-[#6B707B] focus:border-[#FF5C77] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomHabit}
                        disabled={!customHabitName.trim()}
                        className="h-9 rounded-xl bg-[#FF5C77] px-4 text-xs font-semibold text-[#0B0C0E] disabled:opacity-45"
                      >
                        Добавить
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {HABIT_COLOR_LIST.map((cKey) => {
                          const t = HABIT_COLOR_THEMES[cKey];
                          const selected = customHabitColor === cKey;
                          return (
                            <button
                              key={cKey}
                              type="button"
                              onClick={() => setCustomHabitColor(cKey)}
                              title={t.label}
                              style={{ backgroundColor: t.accent }}
                              className={`h-5 w-5 rounded-full ${
                                selected
                                  ? 'ring-2 ring-white ring-offset-2 ring-offset-[#111216]'
                                  : 'opacity-70 hover:opacity-100'
                              }`}
                            />
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        {HABIT_ICON_LIST.slice(0, 8).map((iKey) => {
                          const selected = customHabitIcon === iKey;
                          return (
                            <button
                              key={iKey}
                              type="button"
                              onClick={() => setCustomHabitIcon(iKey)}
                              title={HABIT_ICON_LABELS[iKey]}
                              className={`flex h-7 w-7 items-center justify-center rounded-lg border ${
                                selected
                                  ? 'border-[#FF5C77] bg-[#FF5C77]/15 text-[#FF9BAE]'
                                  : 'border-white/[0.06] bg-[#17191E] text-[#8E929B] hover:text-white'
                              }`}
                            >
                              <HabitIcon icon={iKey} className="h-3.5 w-3.5" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Блок Валюты в виджете */}
              <div className="rounded-3xl border border-white/[0.08] bg-[#17191E] p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Coins className="h-4 w-4 text-[#FF5C77]" />
                    <div>
                      <h3 className="text-xs font-semibold text-[#F5F5F7]">
                        Валюты и криптоактивы в виджете
                      </h3>
                      <p className="mt-0.5 text-[11px] text-[#8E929B]">
                        Выберите котировки для карточки «Курсы валют»
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] text-[#8E929B]">
                    Выбрано: {selectedCurrencies.length}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {AVAILABLE_CURRENCIES.map((cur) => {
                    const active = selectedCurrencies.includes(cur.code);
                    return (
                      <button
                        key={cur.code}
                        type="button"
                        onClick={() => handleToggleCurrency(cur.code)}
                        aria-pressed={active}
                        className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-all ${
                          active
                            ? 'border-[#FF5C77]/75 bg-[#FF5C77]/15 text-[#FF9BAE]'
                            : 'border-white/[0.08] bg-[#111216] text-[#8E929B] hover:border-white/20 hover:text-[#F5F5F7]'
                        }`}
                      >
                        {active && <Check className="h-3.5 w-3.5 text-[#FF5C77]" />}
                        <span>
                          {cur.code}
                          {cur.code !== 'TON' ? ` (${cur.symbol})` : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Блок Быстрые ссылки */}
              <div className="rounded-3xl border border-white/[0.08] bg-[#17191E] p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Link2 className="h-4 w-4 text-[#FF5C77]" />
                    <div>
                      <h3 className="text-xs font-semibold text-[#F5F5F7]">Быстрые ссылки</h3>
                      <p className="mt-0.5 text-[11px] text-[#8E929B]">
                        Добавьте нужные сайты или удалите лишние
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {quickLinks.length === 0 ? (
                    <span className="text-xs text-[#6B707B]">
                      Список пуст — добавьте ссылки ниже или позже кнопкой «+» на дашборде
                    </span>
                  ) : (
                    quickLinks.map((link) => {
                      const domain = extractDomainFromUrl(link.url);
                      const faviconUrl = domain
                        ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`
                        : null;
                      return (
                        <div
                          key={link.id}
                          className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#111216] py-1.5 pr-2 pl-3 text-xs text-[#F5F5F7]"
                        >
                          {faviconUrl ? (
                            <img
                              src={faviconUrl}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="h-3.5 w-3.5 shrink-0 rounded-[3px] object-contain"
                            />
                          ) : (
                            <Globe
                              className="h-3.5 w-3.5 shrink-0"
                              style={{ color: link.accentColor ?? '#8FA2FF' }}
                            />
                          )}
                          <span className="max-w-[140px] truncate font-medium">{link.title}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setQuickLinks((prev) => prev.filter((q) => q.id !== link.id))
                            }
                            aria-label={`Удалить ссылку ${link.title}`}
                            className="flex h-5 w-5 items-center justify-center rounded-full text-[#8E929B] transition-colors hover:bg-[#F87171]/20 hover:text-[#FCA5A5]"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="mt-3 flex flex-col gap-2 rounded-2xl border border-white/[0.06] bg-[#111216] p-3">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={newLinkTitle}
                      onChange={(e) => setNewLinkTitle(e.target.value)}
                      placeholder="Название (напр. Notion)"
                      maxLength={40}
                      className="rounded-xl border border-white/[0.08] bg-[#17191E] px-3 py-2 text-xs text-[#F5F5F7] placeholder-[#6B707B] focus:border-[#FF5C77] focus:outline-none sm:w-40"
                    />
                    <input
                      type="text"
                      value={newLinkUrl}
                      onChange={(e) => setNewLinkUrl(e.target.value)}
                      placeholder="URL (напр. notion.so)"
                      className="min-w-0 flex-1 rounded-xl border border-white/[0.08] bg-[#17191E] px-3 py-2 text-xs text-[#F5F5F7] placeholder-[#6B707B] focus:border-[#FF5C77] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddQuickLink}
                      disabled={!newLinkTitle.trim() || !extractDomainFromUrl(newLinkUrl)}
                      className="inline-flex h-9 shrink-0 items-center justify-center gap-1 rounded-xl bg-[#FF5C77] px-3.5 text-xs font-semibold text-[#0B0C0E] disabled:opacity-45"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Добавить</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[#8E929B]">Цвет иконки:</span>
                    <div className="flex items-center gap-1.5">
                      {QUICK_LINK_ACCENTS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setNewLinkAccent(hex)}
                          style={{ backgroundColor: hex }}
                          aria-label={`Выбрать цвет ${hex}`}
                          className={`h-4 w-4 rounded-full ${
                            newLinkAccent === hex
                              ? 'ring-2 ring-white ring-offset-2 ring-offset-[#111216]'
                              : 'opacity-70 hover:opacity-100'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ШАГ 4: Конструктор недельного расписания */}
          {step === 4 && activeDay && (
            <div className="space-y-4">
              {/* Табы дней недели Пн..Вс */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {WEEKDAY_SHORT_TABS.map((label, idx) => {
                    const active = idx === activeDayIdx;
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setActiveDayIdx(idx)}
                        className={`h-9 min-w-[42px] rounded-2xl border px-3 text-xs font-semibold transition-all ${
                          active
                            ? 'border-[#FF5C77] bg-[#FF5C77] text-[#0B0C0E] shadow-[0_0_16px_rgba(255,92,119,0.35)]'
                            : 'border-white/[0.07] bg-[#17191E] text-[#8E929B] hover:border-white/20 hover:text-[#F5F5F7]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleCopyToWeekdays}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#17191E] px-3.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#FF5C77]/50 hover:text-white"
                >
                  <Copy className="h-3.5 w-3.5 text-[#FF5C77]" />
                  <span>Скопировать на все будни (Пн–Пт)</span>
                </button>
              </div>

              {copiedNotice && (
                <p className="rounded-2xl border border-[#22C55E]/35 bg-[#22C55E]/10 px-3.5 py-2 text-xs text-[#86EFAC]">
                  {copiedNotice}
                </p>
              )}

              <div className="rounded-3xl border border-white/[0.08] bg-[#17191E] p-4">
                <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-xs font-semibold text-[#F5F5F7]">
                    {activeDay.dayName} — Фокус дня
                  </span>
                  <span className="text-[11px] text-[#8E929B]">
                    Блоков: {activeDay.blocks.length}
                  </span>
                </div>

                <input
                  type="text"
                  value={activeDay.focusSummary}
                  onChange={(e) => updateActiveDayFocus(e.target.value)}
                  placeholder="Например: Глубокая работа и основной проект"
                  maxLength={120}
                  className="mb-4 w-full rounded-2xl border border-white/[0.08] bg-[#111216] px-3.5 py-2 text-xs text-[#F5F5F7] placeholder-[#6B707B] focus:border-[#FF5C77] focus:outline-none"
                />

                <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                  {activeDay.blocks.map((block, bIdx) => {
                    const catStyle = CATEGORY_STYLES[block.category];
                    return (
                      <div
                        key={bIdx}
                        className="flex flex-col gap-2 rounded-2xl border border-white/[0.06] bg-[#111216] p-2.5 sm:flex-row sm:items-center"
                      >
                        <input
                          type="text"
                          value={block.timeSlot}
                          onChange={(e) => updateBlock(bIdx, { timeSlot: e.target.value })}
                          placeholder="09:00 – 11:00"
                          className="w-full shrink-0 rounded-xl border border-white/[0.07] bg-[#17191E] px-2.5 py-1.5 font-mono text-[11px] text-[#CBD5E1] focus:border-[#FF5C77] focus:outline-none sm:w-28"
                        />

                        <input
                          type="text"
                          value={block.title}
                          onChange={(e) => updateBlock(bIdx, { title: e.target.value })}
                          placeholder="Название задачи"
                          className="min-w-0 flex-1 rounded-xl border border-white/[0.07] bg-[#17191E] px-2.5 py-1.5 text-xs text-[#F5F5F7] focus:border-[#FF5C77] focus:outline-none"
                        />

                        <div className="flex items-center justify-between gap-1.5 sm:justify-end">
                          <select
                            value={block.category}
                            onChange={(e) =>
                              updateBlock(bIdx, {
                                category: e.target.value as TaskCategory,
                              })
                            }
                            className={`rounded-xl border px-2 py-1.5 text-[11px] font-medium focus:outline-none ${catStyle.bg} ${catStyle.border} ${catStyle.text}`}
                          >
                            {CATEGORY_LIST.map((cat) => (
                              <option key={cat} value={cat} className="bg-[#111216] text-white">
                                {cat}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => updateBlock(bIdx, { priority: !block.priority })}
                            title="Приоритетный блок"
                            aria-label="Приоритетный блок"
                            className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-colors ${
                              block.priority
                                ? 'border-[#FF5C77]/50 bg-[#FF5C77]/15 text-[#FF5C77]'
                                : 'border-white/[0.06] bg-[#17191E] text-[#6B707B] hover:text-[#CBD5E1]'
                            }`}
                          >
                            <Star className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => removeBlockFromActiveDay(bIdx)}
                            title="Удалить блок"
                            aria-label="Удалить блок"
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.06] bg-[#17191E] text-[#6B707B] transition-colors hover:border-[#F87171]/40 hover:text-[#F87171]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={addBlockToActiveDay}
                  className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.09] bg-[#111216] px-3.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-white/25 hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5 text-[#FF5C77]" />
                  <span>Добавить блок расписания</span>
                </button>
              </div>

              {/* Переключатель 30-дневной демо-истории */}
              <div className="flex items-center justify-between gap-4 rounded-3xl border border-white/[0.08] bg-[#17191E] px-4 py-3.5">
                <div
                  className="cursor-pointer"
                  onClick={() => setFillDemoHistory30Days((v) => !v)}
                >
                  <span className="block text-xs font-semibold text-[#F5F5F7]">
                    Заполнить демо-историю за последние 30 дней
                  </span>
                  <span className="mt-0.5 block text-[11px] text-[#8E929B]">
                    Полезно для знакомства с тепловой картой активности и графиками серий
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label="Заполнить демо-историю за последние 30 дней"
                  aria-checked={fillDemoHistory30Days}
                  onClick={() => setFillDemoHistory30Days((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    fillDemoHistory30Days ? 'bg-[#FF5C77]' : 'bg-white/[0.12]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      fillDemoHistory30Days ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {stepError && (
            <p
              role="alert"
              className="mt-4 rounded-2xl border border-[#F87171]/35 bg-[#F87171]/10 px-4 py-2.5 text-xs text-[#FCA5A5]"
            >
              {stepError}
            </p>
          )}
        </div>

        {/* Нижняя панель навигации */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] bg-[#101114] px-5 py-4 sm:px-7">
          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setStepError(null);
                  setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s));
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#181A20] px-4 text-xs font-medium text-[#CBD5E1] transition-colors hover:text-white disabled:opacity-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Назад</span>
              </button>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={() => void onCloseSkip()}
              className="h-10 rounded-full px-3.5 text-xs font-medium text-[#8E929B] transition-colors hover:text-[#F5F5F7] disabled:opacity-50"
            >
              Пропустить
            </button>
          </div>

          <div>
            {step < 4 ? (
              <button
                type="button"
                onClick={() => void handleNext()}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#FF5C77] px-5 text-xs font-semibold text-[#0B0C0E] shadow-[0_0_20px_rgba(255,92,119,0.3)] transition-opacity hover:opacity-95"
              >
                <span>Далее</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFinish()}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#FF5C77] px-5 text-xs font-semibold text-[#0B0C0E] shadow-[0_0_24px_rgba(255,92,119,0.4)] transition-opacity hover:opacity-95 disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Завершить и открыть панель</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
