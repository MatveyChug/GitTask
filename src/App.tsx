import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ContributionHeatmap } from './components/ContributionHeatmap';
import { CountdownFormValues } from './components/CountdownModal';
import { DayNotesCard } from './components/DayNotesCard';
import { HabitFormValues } from './components/HabitEditorModal';
import { HabitsTimelineCard } from './components/HabitsTimelineCard';
import { HabitsTrackerView } from './components/HabitsTrackerView';
import { HeaderBar, NavSectionKey, SyncStatus } from './components/HeaderBar';
import { HeroKpiRow } from './components/HeroKpiRow';
import { HomeDashboard } from './components/HomeDashboard';
import { LoginScreen } from './components/LoginScreen';
import { LunarHorizon } from './components/LunarHorizon';
import {
  OnboardingResult,
  OnboardingWizardModal,
} from './components/OnboardingWizardModal';
import { QuickLinkFormValues } from './components/QuickLinkModal';
import { StarfieldBackground } from './components/StarfieldBackground';
import { StorageSettingsModal } from './components/StorageSettingsModal';
import { TaskWorkspace } from './components/TaskWorkspace';
import {
  CountdownItem,
  CurrencyTicker,
  HabitDefinition,
  HeaderWidgetsData,
  ProductivityStore,
  QuickLinkEntry,
  TaskCategory,
  TaskItem,
  TrackedHabit,
  WeatherLocationConfig,
} from './types/productivity';
import {
  checkApiHealth,
  fetchAuthStatus,
  fetchHeaderWidgets,
  fetchServerStore,
  loginWithPassword,
  logoutSession,
  saveServerStore,
  saveServerUrl,
  UnauthorizedError,
} from './utils/apiClient';
import {
  detectBrowserGeolocation,
  fetchClientWidgets,
  getSavedWeatherPreference,
  saveWeatherPreference,
} from './utils/clientWidgets';
import { normalizeSelectedCurrencies } from './utils/currencies';
import {
  formatDateKey,
  parseDateKey,
  startOfLocalDay,
} from './utils/dateUtils';
import { importHabitKitExport } from './utils/habitKitImport';
import {
  clearLocalPin,
  hasLocalPin,
  setLocalPin,
  verifyLocalPin,
} from './utils/localPinAuth';
import {
  loadLocalStore,
  resolveInitialStorageMode,
  saveLocalStore,
  saveStorageModePreference,
  StorageMode,
} from './utils/storageAdapter';
import {
  cloneDefaultWeeklySchedule,
  computeDayActivity,
  computeKpiStats,
  createCleanEmptyStore,
  createTasksFromWeekdayTemplate,
  generate30DayDemoHistory,
  generateCountdownId,
  generateDemoStore,
  generateHabitId,
  generateHabitNoteId,
  generateQuickLinkId,
  generateTaskId,
  generateTrackedHabitId,
  getDefaultCountdowns,
  getDefaultQuickLinks,
  getTasksForDate,
  validateImportedStore,
} from './utils/storageAndSeed';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error';
}

export default function App() {
  const [now, setNow] = useState<Date>(() => new Date());
  const today = useMemo(
    () => startOfLocalDay(now),
    [now.getFullYear(), now.getMonth(), now.getDate()]
  );
  const todayKey = useMemo(() => formatDateKey(today), [today]);

  const [storageMode, setStorageMode] = useState<StorageMode>('local');
  const [modeReady, setModeReady] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  const [store, setStore] = useState<ProductivityStore | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced');

  const [selectedDateKey, setSelectedDateKey] = useState<string>(() =>
    formatDateKey(startOfLocalDay(new Date()))
  );
  const [activeNav, setActiveNav] = useState<NavSectionKey>('home');
  const [widgets, setWidgets] = useState<HeaderWidgetsData | null>(null);
  const [weatherConfig, setWeatherConfig] = useState<WeatherLocationConfig>(() =>
    getSavedWeatherPreference()
  );
  const [storageSettingsOpen, setStorageSettingsOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [localPinLocked, setLocalPinLocked] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const storeRef = useRef<ProductivityStore | null>(null);
  const revisionRef = useRef<number | null>(null);
  const dirtyRef = useRef(false);
  const forceNextSaveRef = useRef(false);
  const savingInFlightRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const localUnlockedInSessionRef = useRef(false);
  const autoOnboardingCheckedRef = useRef(false);
  const modalOpenRef = useRef(false);
  modalOpenRef.current = storageSettingsOpen || onboardingOpen;

  const handleCloseStorageSettings = useCallback(() => {
    setStorageSettingsOpen(false);
  }, []);

  const showToast = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const loadFromServer = useCallback(
    async (options: { incremental?: boolean; notifyOnUpdate?: boolean } = {}) => {
      try {
        const since = options.incremental ? (revisionRef.current ?? undefined) : undefined;
        const res = await fetchServerStore(since);
        if (!res.unchanged) {
          if (
            options.incremental &&
            (dirtyRef.current || savingInFlightRef.current || modalOpenRef.current)
          ) {
            return;
          }
          storeRef.current = res.store;
          revisionRef.current = res.revision;
          dirtyRef.current = false;
          setStore(res.store);
          if (!autoOnboardingCheckedRef.current) {
            autoOnboardingCheckedRef.current = true;
            if (res.store.onboardingCompleted === false) {
              setOnboardingOpen(true);
            }
          }
          if (options.notifyOnUpdate) {
            showToast('Данные обновлены с сервера');
          }
        }
        setSyncStatus('synced');
        setLoadError(null);
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          setAuthRequired(true);
          setAuthenticated(false);
          setStore(null);
          return;
        }
        setSyncStatus('error');
        if (!storeRef.current) {
          setLoadError(
            err instanceof Error ? err.message : 'Не удалось подключиться к серверу'
          );
        }
      }
    },
    [showToast]
  );

  const activateLocalMode = useCallback(() => {
    const localData = loadLocalStore();
    const needsPin = !localUnlockedInSessionRef.current && hasLocalPin();
    storeRef.current = localData;
    revisionRef.current = null;
    dirtyRef.current = false;
    setStorageMode('local');
    setLocalPinLocked(needsPin);
    setAuthRequired(false);
    setAuthenticated(true);
    setAuthChecked(true);
    setLoadError(null);
    setSyncStatus('synced');
    setStore(localData);
    if (!autoOnboardingCheckedRef.current) {
      autoOnboardingCheckedRef.current = true;
      if (localData.onboardingCompleted === false) {
        setOnboardingOpen(true);
      }
    }
    if (localData.weatherLocation) {
      setWeatherConfig(localData.weatherLocation);
      saveWeatherPreference(localData.weatherLocation);
    }
    setModeReady(true);
  }, []);

  const connectToServer = useCallback(
    async (
      allowAutoFallback: boolean,
      options: { skipHealthCheck?: boolean } = {}
    ): Promise<void> => {
      setStorageMode('server');

      if (!options.skipHealthCheck) {
        const health = await checkApiHealth(1500);
        if (!health.ok) {
          if (allowAutoFallback) {
            saveStorageModePreference('local');
            activateLocalMode();
            return;
          }
          setAuthRequired(false);
          setAuthenticated(false);
          setAuthChecked(true);
          setModeReady(true);
          setLoadError(
            'Бэкенд /api/health не отвечает. Проверьте, запущен ли сервер, или переключитесь в локальный режим.'
          );
          return;
        }
      }

      try {
        const status = await fetchAuthStatus();
        if (status.fallbackToLocal) {
          activateLocalMode();
          return;
        }
        setAuthRequired(status.authRequired);
        setAuthenticated(status.authenticated);
        setAuthChecked(true);
        setModeReady(true);
        setLoadError(null);
        if (status.authenticated) {
          await loadFromServer();
        }
      } catch {
        if (allowAutoFallback) {
          saveStorageModePreference('local');
          activateLocalMode();
          return;
        }
        setAuthChecked(true);
        setModeReady(true);
        setLoadError(
          'Не удалось подключиться к серверу авторизации. Проверьте бэкенд или переключитесь в локальный режим.'
        );
      }
    },
    [activateLocalMode, loadFromServer]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const resolved = await resolveInitialStorageMode();
      if (cancelled) return;

      if (resolved.mode === 'local') {
        activateLocalMode();
        return;
      }

      if (!resolved.serverAvailable) {
        setStorageMode('server');
        setAuthRequired(false);
        setAuthenticated(false);
        setAuthChecked(true);
        setModeReady(true);
        setLoadError(
          'Бэкенд /api/health не отвечает. Проверьте, запущен ли сервер, или переключитесь в локальный режим.'
        );
        return;
      }

      await connectToServer(!resolved.explicitServer, { skipHealthCheck: true });
    })();
    return () => {
      cancelled = true;
    };
  }, [activateLocalMode, connectToServer]);

  const flushSave = useCallback(
    async (keepalive = false) => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (
        storageMode !== 'server' ||
        !dirtyRef.current ||
        !storeRef.current ||
        savingInFlightRef.current
      ) {
        return;
      }

      const snapshot = storeRef.current;
      const baseRevision = revisionRef.current ?? undefined;
      const force = forceNextSaveRef.current;
      dirtyRef.current = false;
      forceNextSaveRef.current = false;
      savingInFlightRef.current = true;
      setSyncStatus('saving');

      try {
        const res = await saveServerStore(snapshot, {
          baseRevision,
          force,
          keepalive,
        });

        if (res.ok) {
          revisionRef.current = res.revision;
          setSyncStatus('synced');
        } else {
          // Конфликт ревизий: другое устройство уже обновило данные
          storeRef.current = res.store;
          revisionRef.current = res.revision;
          dirtyRef.current = false;
          setStore(res.store);
          setSyncStatus('synced');
          showToast('На сервере были более новые данные с другого устройства', 'error');
        }
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          setAuthRequired(true);
          setAuthenticated(false);
          setStore(null);
          return;
        }
        // Пометим снова dirty, чтобы можно было повторить отправку
        dirtyRef.current = true;
        setSyncStatus('error');
      } finally {
        savingInFlightRef.current = false;
        if (dirtyRef.current && !keepalive) {
          saveTimerRef.current = window.setTimeout(() => {
            void flushSave(false);
          }, 350);
        }
      }
    },
    [showToast, storageMode]
  );

  const commitStoreUpdate = useCallback(
    (
      updater: (prev: ProductivityStore) => ProductivityStore,
      options: { immediate?: boolean; force?: boolean } = {}
    ) => {
      setStore((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        if (next === prev) return prev;
        storeRef.current = next;

        if (storageMode === 'local') {
          saveLocalStore(next);
          dirtyRef.current = false;
          setSyncStatus('synced');
          return next;
        }

        dirtyRef.current = true;
        if (options.force) {
          forceNextSaveRef.current = true;
        }
        setSyncStatus('saving');

        if (saveTimerRef.current !== null) {
          window.clearTimeout(saveTimerRef.current);
        }
        if (options.immediate) {
          saveTimerRef.current = window.setTimeout(() => {
            void flushSave(false);
          }, 0);
        } else {
          saveTimerRef.current = window.setTimeout(() => {
            void flushSave(false);
          }, 350);
        }
        return next;
      });
    },
    [flushSave, storageMode]
  );

  // Периодическая синхронизация и обновление при возврате на вкладку (только в режиме VPS)
  useEffect(() => {
    if (storageMode !== 'server' || !authenticated) return;

    const syncNow = () => {
      if (dirtyRef.current || savingInFlightRef.current || modalOpenRef.current) return;
      void loadFromServer({ incremental: true, notifyOnUpdate: true });
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncNow();
      }
    }, 10_000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushSave(true);
      } else if (document.visibilityState === 'visible') {
        syncNow();
      }
    };

    const handleFocus = () => {
      syncNow();
    };

    const handlePageHide = () => {
      void flushSave(true);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [authenticated, flushSave, loadFromServer, storageMode]);

  // Синхронизация сохранённой в store локации погоды (при загрузке с сервера)
  useEffect(() => {
    if (store?.weatherLocation && !modalOpenRef.current) {
      setWeatherConfig(store.weatherLocation);
      saveWeatherPreference(store.weatherLocation);
    }
  }, [store?.weatherLocation]);

  // Мягкое автоопределение геопозиции один раз при auto-режиме (или если доступ уже разрешён)
  useEffect(() => {
    if (!modeReady || weatherConfig.mode !== 'auto') return;
    const GEO_ATTEMPT_KEY = 'gittask_geo_attempted_v1';
    let cancelled = false;

    const runAutoGeo = async () => {
      try {
        const alreadyAttempted = sessionStorage.getItem(GEO_ATTEMPT_KEY) === '1';
        if (alreadyAttempted) return;
        sessionStorage.setItem(GEO_ATTEMPT_KEY, '1');
      } catch {
        // ignore sessionStorage error
      }

      const detected = await detectBrowserGeolocation(4500);
      if (cancelled || !detected) return;
      const updated: WeatherLocationConfig = {
        mode: 'auto',
        city: detected.city,
        lat: detected.lat,
        lon: detected.lon,
      };
      setWeatherConfig(updated);
      saveWeatherPreference(updated);
    };

    void runAutoGeo();
    return () => {
      cancelled = true;
    };
  }, [modeReady, weatherConfig.mode]);

  const selectedCurrencies = useMemo(
    () => normalizeSelectedCurrencies(store?.settings?.currencies),
    [store?.settings?.currencies]
  );

  // Загрузка и фоновое обновление погоды (по настройке/геопозиции) и курсов валют/крипты
  useEffect(() => {
    if (!modeReady) return;
    if (storageMode === 'server' && !authenticated) {
      setWidgets(null);
      return;
    }

    let cancelled = false;
    const loadWidgets = async () => {
      if (storageMode === 'local') {
        const data = await fetchClientWidgets(weatherConfig, {
          currencies: selectedCurrencies,
        });
        if (!cancelled) {
          setWidgets(data);
        }
        return;
      }

      try {
        const data = await fetchHeaderWidgets({
          lat: weatherConfig.lat,
          lon: weatherConfig.lon,
          city: weatherConfig.city,
          currencies: selectedCurrencies,
        });
        if (!cancelled) {
          setWidgets(data);
        }
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          setAuthRequired(true);
          setAuthenticated(false);
          setStore(null);
        }
      }
    };

    void loadWidgets();
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadWidgets();
      }
    }, 15 * 60 * 1000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [authenticated, modeReady, selectedCurrencies, storageMode, weatherConfig]);

  const handleLogin = async (password: string): Promise<string | null> => {
    const res = await loginWithPassword(password);
    if (!res.ok) {
      return res.error;
    }
    setAuthenticated(true);
    await loadFromServer();
    return null;
  };

  const handleLocalPinUnlock = async (pin: string): Promise<string | null> => {
    const valid = await verifyLocalPin(pin);
    if (!valid) {
      return 'Неверный PIN-код или локальный пароль';
    }
    localUnlockedInSessionRef.current = true;
    setLocalPinLocked(false);
    return null;
  };

  const handleLogout = async () => {
    if (dirtyRef.current) {
      await flushSave(false);
    }
    await logoutSession();
    storeRef.current = null;
    revisionRef.current = null;
    dirtyRef.current = false;
    setStore(null);
    setAuthenticated(false);
  };

  const handleRetrySync = async () => {
    if (dirtyRef.current) {
      await flushSave(false);
      if (!dirtyRef.current) {
        showToast('Изменения сохранены на сервер');
      }
    } else {
      await loadFromServer({ incremental: true });
      showToast('Синхронизировано с сервером');
    }
  };

  const handleSelectNav = (nav: NavSectionKey) => {
    setActiveNav(nav);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeStore = store;

  const initialWizardSchedule = useMemo(
    () => activeStore?.weeklySchedule ?? cloneDefaultWeeklySchedule(),
    [activeStore?.weeklySchedule]
  );

  const initialWizardQuickLinks = useMemo(
    () => activeStore?.quickLinks ?? getDefaultQuickLinks(),
    [activeStore?.quickLinks]
  );

  const kpi = useMemo(
    () => (activeStore ? computeKpiStats(activeStore, today) : null),
    [activeStore, today]
  );

  const todayActivity = useMemo(
    () => (activeStore ? computeDayActivity(today, activeStore, today) : null),
    [activeStore, today]
  );

  const selectedDayActivity = useMemo(
    () =>
      activeStore
        ? computeDayActivity(parseDateKey(selectedDateKey), activeStore, today)
        : null,
    [selectedDateKey, activeStore, today]
  );

  const selectedTasks = useMemo(
    () => (activeStore ? getTasksForDate(activeStore, selectedDateKey) : []),
    [activeStore, selectedDateKey]
  );
  const selectedHabitLogs = activeStore?.habitLogsByDate[selectedDateKey] ?? [];
  const selectedNote = activeStore?.notesByDate[selectedDateKey] ?? '';
  const countdowns = useMemo(
    () => activeStore?.countdowns ?? getDefaultCountdowns(),
    [activeStore?.countdowns]
  );
  const quickLinks = useMemo(
    () => activeStore?.quickLinks ?? getDefaultQuickLinks(),
    [activeStore?.quickLinks]
  );

  const handleCreateCountdown = (values: CountdownFormValues) => {
    const newItem: CountdownItem = {
      id: generateCountdownId(),
      title: values.title,
      targetDate: values.targetDate,
      startDate: values.startDate,
      color: values.color,
      createdAt: Date.now(),
    };
    commitStoreUpdate(
      (prev) => ({
        ...prev,
        countdowns: [...(prev.countdowns ?? getDefaultCountdowns()), newItem],
        countdownsSeeded: true,
      }),
      { immediate: true }
    );
    showToast('Событие добавлено');
  };

  const handleUpdateCountdown = (id: string, values: CountdownFormValues) => {
    commitStoreUpdate(
      (prev) => ({
        ...prev,
        countdowns: (prev.countdowns ?? getDefaultCountdowns()).map((c) =>
          c.id === id
            ? {
                ...c,
                title: values.title,
                targetDate: values.targetDate,
                startDate: values.startDate,
                color: values.color,
              }
            : c
        ),
        countdownsSeeded: true,
      }),
      { immediate: true }
    );
    showToast('Событие обновлено');
  };

  const handleDeleteCountdown = (id: string) => {
    commitStoreUpdate(
      (prev) => ({
        ...prev,
        countdowns: (prev.countdowns ?? getDefaultCountdowns()).filter((c) => c.id !== id),
        countdownsSeeded: true,
      }),
      { immediate: true }
    );
    showToast('Событие удалено');
  };

  const handleCreateQuickLink = (values: QuickLinkFormValues) => {
    const newItem: QuickLinkEntry = {
      id: generateQuickLinkId(),
      title: values.title,
      url: values.url,
      accentColor: values.accentColor,
      createdAt: Date.now(),
    };
    commitStoreUpdate(
      (prev) => ({
        ...prev,
        quickLinks: [...(prev.quickLinks ?? getDefaultQuickLinks()), newItem],
        quickLinksSeeded: true,
      }),
      { immediate: true }
    );
    showToast('Ссылка добавлена');
  };

  const handleUpdateQuickLink = (id: string, values: QuickLinkFormValues) => {
    commitStoreUpdate(
      (prev) => ({
        ...prev,
        quickLinks: (prev.quickLinks ?? getDefaultQuickLinks()).map((q) =>
          q.id === id
            ? {
                ...q,
                title: values.title,
                url: values.url,
                accentColor: values.accentColor,
              }
            : q
        ),
        quickLinksSeeded: true,
      }),
      { immediate: true }
    );
    showToast('Ссылка обновлена');
  };

  const handleDeleteQuickLink = (id: string) => {
    commitStoreUpdate(
      (prev) => ({
        ...prev,
        quickLinks: (prev.quickLinks ?? getDefaultQuickLinks()).filter((q) => q.id !== id),
        quickLinksSeeded: true,
      }),
      { immediate: true }
    );
    showToast('Ссылка удалена');
  };

  const handleAddTask = (payload: {
    title: string;
    category: TaskCategory;
    timeSlot?: string;
    priority: boolean;
  }) => {
    const newTask: TaskItem = {
      id: generateTaskId(),
      title: payload.title,
      category: payload.category,
      timeSlot: payload.timeSlot,
      priority: payload.priority,
      completed: false,
      createdAt: Date.now(),
    };

    commitStoreUpdate(
      (prev) => {
        const currentTasks = getTasksForDate(prev, selectedDateKey);
        return {
          ...prev,
          tasksByDate: {
            ...prev.tasksByDate,
            [selectedDateKey]: [...currentTasks, newTask],
          },
        };
      },
      { immediate: true }
    );
  };

  const handleToggleTask = (taskId: string, dateKey: string = selectedDateKey) => {
    commitStoreUpdate(
      (prev) => {
        const currentTasks = getTasksForDate(prev, dateKey);
        return {
          ...prev,
          tasksByDate: {
            ...prev.tasksByDate,
            [dateKey]: currentTasks.map((task) =>
              task.id === taskId ? { ...task, completed: !task.completed } : task
            ),
          },
        };
      },
      { immediate: true }
    );
  };

  const handleEditTask = (
    taskId: string,
    updates: { title: string; category: TaskCategory; timeSlot?: string; priority: boolean }
  ) => {
    commitStoreUpdate(
      (prev) => {
        const currentTasks = getTasksForDate(prev, selectedDateKey);
        return {
          ...prev,
          tasksByDate: {
            ...prev.tasksByDate,
            [selectedDateKey]: currentTasks.map((task) =>
              task.id === taskId
                ? {
                    ...task,
                    title: updates.title,
                    category: updates.category,
                    timeSlot: updates.timeSlot,
                    priority: updates.priority,
                  }
                : task
            ),
          },
        };
      },
      { immediate: true }
    );
  };

  const handleDeleteTask = (taskId: string) => {
    commitStoreUpdate(
      (prev) => {
        const currentTasks = getTasksForDate(prev, selectedDateKey);
        return {
          ...prev,
          tasksByDate: {
            ...prev.tasksByDate,
            [selectedDateKey]: currentTasks.filter((task) => task.id !== taskId),
          },
        };
      },
      { immediate: true }
    );
  };

  const handleLoadScheduleTemplate = () => {
    const targetDate = parseDateKey(selectedDateKey);
    const customSchedule = storeRef.current?.weeklySchedule ?? activeStore?.weeklySchedule;
    const templateTasks = createTasksFromWeekdayTemplate(targetDate, 0, customSchedule);

    commitStoreUpdate(
      (prev) => {
        const existing = getTasksForDate(prev, selectedDateKey);
        const existingSignatures = new Set(
          existing.map((t) => `${t.title.trim()}::${t.timeSlot ?? ''}`)
        );

        const newItems = templateTasks.filter(
          (t) => !existingSignatures.has(`${t.title.trim()}::${t.timeSlot ?? ''}`)
        );

        if (newItems.length === 0) {
          showToast('Все блоки расписания для этого дня уже загружены');
          return prev;
        }

        showToast(`Добавлено блоков из шаблона: ${newItems.length}`);
        return {
          ...prev,
          tasksByDate: {
            ...prev.tasksByDate,
            [selectedDateKey]: [...existing, ...newItems],
          },
        };
      },
      { immediate: true }
    );
  };

  const handleMoveUnfinishedToToday = () => {
    if (selectedDateKey >= todayKey) return;

    commitStoreUpdate(
      (prev) => {
        const sourceTasks = getTasksForDate(prev, selectedDateKey);
        const unfinished = sourceTasks.filter((t) => !t.completed);
        if (unfinished.length === 0) return prev;

        const remainingSource = sourceTasks.filter((t) => t.completed);
        const todayTasks = getTasksForDate(prev, todayKey);
        const todayTitles = new Set(todayTasks.map((t) => t.title.trim()));

        const toTransfer = unfinished
          .filter((t) => !todayTitles.has(t.title.trim()))
          .map((t) => ({
            ...t,
            id: generateTaskId(),
            createdAt: Date.now(),
          }));

        showToast(
          toTransfer.length > 0
            ? `Перенесено задач на сегодня: ${toTransfer.length}`
            : 'Невыполненные задачи уже есть в плане на сегодня'
        );

        return {
          ...prev,
          tasksByDate: {
            ...prev.tasksByDate,
            [selectedDateKey]: remainingSource,
            [todayKey]: [...todayTasks, ...toTransfer],
          },
        };
      },
      { immediate: true }
    );

    setSelectedDateKey(todayKey);
  };

  const handleToggleHabit = (habitId: string) => {
    commitStoreUpdate(
      (prev) => {
        const current = prev.habitLogsByDate[selectedDateKey] ?? [];
        const exists = current.includes(habitId);
        const nextLogs = exists
          ? current.filter((id) => id !== habitId)
          : [...current, habitId];

        return {
          ...prev,
          habitLogsByDate: {
            ...prev.habitLogsByDate,
            [selectedDateKey]: nextLogs,
          },
        };
      },
      { immediate: true }
    );
  };

  const handleAddHabit = (title: string) => {
    const newHabit = {
      id: generateHabitId(),
      title,
      createdAt: Date.now(),
    };
    commitStoreUpdate(
      (prev) => ({
        ...prev,
        habits: [...prev.habits, newHabit],
      }),
      { immediate: true }
    );
  };

  const handleDeleteHabit = (habitId: string) => {
    commitStoreUpdate(
      (prev) => {
        const cleanedLogs: Record<string, string[]> = {};
        for (const [key, ids] of Object.entries(prev.habitLogsByDate)) {
          cleanedLogs[key] = ids.filter((id) => id !== habitId);
        }
        return {
          ...prev,
          habits: prev.habits.filter((h) => h.id !== habitId),
          habitLogsByDate: cleanedLogs,
        };
      },
      { immediate: true }
    );
  };

  const handleUpdateNote = (text: string) => {
    commitStoreUpdate((prev) => ({
      ...prev,
      notesByDate: {
        ...prev.notesByDate,
        [selectedDateKey]: text,
      },
    }));
  };

  const handleToggleTrackedHabitDate = (habitId: string, dateKey: string) => {
    commitStoreUpdate(
      (prev) => {
        const logs = prev.trackedHabitLogsByDate ?? {};
        const current = logs[dateKey] ?? [];
        const exists = current.includes(habitId);
        const nextForDate = exists
          ? current.filter((id) => id !== habitId)
          : [...current, habitId];

        const nextLogs = { ...logs };
        if (nextForDate.length === 0) {
          delete nextLogs[dateKey];
        } else {
          nextLogs[dateKey] = nextForDate;
        }

        return {
          ...prev,
          trackedHabitLogsByDate: nextLogs,
          trackedHabitsSeeded: true,
        };
      },
      { immediate: true }
    );
  };

  const handleCreateTrackedHabit = (values: HabitFormValues) => {
    commitStoreUpdate(
      (prev) => {
        const existing = prev.trackedHabits ?? [];
        const maxOrder = existing.reduce(
          (max, h) => Math.max(max, h.orderIndex),
          -1
        );
        const newHabit: TrackedHabit = {
          id: generateTrackedHabitId(),
          name: values.name,
          description: values.description,
          icon: values.icon,
          color: values.color,
          archived: false,
          orderIndex: maxOrder + 1,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          trackedHabits: [...existing, newHabit],
          trackedHabitsSeeded: true,
        };
      },
      { immediate: true }
    );
    showToast('Привычка добавлена');
  };

  const handleUpdateTrackedHabit = (habitId: string, values: HabitFormValues) => {
    commitStoreUpdate(
      (prev) => ({
        ...prev,
        trackedHabits: (prev.trackedHabits ?? []).map((h) =>
          h.id === habitId
            ? {
                ...h,
                name: values.name,
                description: values.description,
                icon: values.icon,
                color: values.color,
              }
            : h
        ),
        trackedHabitsSeeded: true,
      }),
      { immediate: true }
    );
    showToast('Привычка обновлена');
  };

  const handleToggleArchiveTrackedHabit = (habitId: string) => {
    commitStoreUpdate(
      (prev) => ({
        ...prev,
        trackedHabits: (prev.trackedHabits ?? []).map((h) =>
          h.id === habitId ? { ...h, archived: !h.archived } : h
        ),
        trackedHabitsSeeded: true,
      }),
      { immediate: true }
    );
  };

  const handleDeleteTrackedHabit = (habitId: string) => {
    commitStoreUpdate(
      (prev) => {
        const nextLogs: Record<string, string[]> = {};
        for (const [dateKey, ids] of Object.entries(prev.trackedHabitLogsByDate ?? {})) {
          const filtered = ids.filter((id) => id !== habitId);
          if (filtered.length > 0) {
            nextLogs[dateKey] = filtered;
          }
        }
        return {
          ...prev,
          trackedHabits: (prev.trackedHabits ?? []).filter((h) => h.id !== habitId),
          trackedHabitLogsByDate: nextLogs,
          trackedHabitsSeeded: true,
        };
      },
      { immediate: true }
    );
    showToast('Привычка удалена');
  };

  const handleAddTrackedHabitNote = (
    habitId: string,
    payload: { text: string; date: string }
  ) => {
    commitStoreUpdate(
      (prev) => ({
        ...prev,
        trackedHabits: (prev.trackedHabits ?? []).map((h) => {
          if (h.id !== habitId) return h;
          const nextNote = {
            id: generateHabitNoteId(),
            text: payload.text,
            date: payload.date,
            createdAt: new Date().toISOString(),
          };
          return {
            ...h,
            notes: [nextNote, ...(h.notes ?? [])],
          };
        }),
        trackedHabitsSeeded: true,
      }),
      { immediate: true }
    );
    showToast('Заметка сохранена');
  };

  const handleUpdateTrackedHabitNote = (
    habitId: string,
    noteId: string,
    updates: { text: string; date: string }
  ) => {
    commitStoreUpdate(
      (prev) => ({
        ...prev,
        trackedHabits: (prev.trackedHabits ?? []).map((h) => {
          if (h.id !== habitId) return h;
          return {
            ...h,
            notes: (h.notes ?? []).map((n) =>
              n.id === noteId ? { ...n, text: updates.text, date: updates.date } : n
            ),
          };
        }),
        trackedHabitsSeeded: true,
      }),
      { immediate: true }
    );
    showToast('Заметка обновлена');
  };

  const handleDeleteTrackedHabitNote = (habitId: string, noteId: string) => {
    commitStoreUpdate(
      (prev) => ({
        ...prev,
        trackedHabits: (prev.trackedHabits ?? []).map((h) => {
          if (h.id !== habitId) return h;
          const filtered = (h.notes ?? []).filter((n) => n.id !== noteId);
          return {
            ...h,
            notes: filtered,
          };
        }),
        trackedHabitsSeeded: true,
      }),
      { immediate: true }
    );
    showToast('Заметка удалена');
  };

  const handleMoveTrackedHabit = (habitId: string, direction: 'up' | 'down') => {
    commitStoreUpdate(
      (prev) => {
        const all = (prev.trackedHabits ?? []).slice().sort((a, b) => a.orderIndex - b.orderIndex);
        const active = all.filter((h) => !h.archived);
        const archived = all.filter((h) => h.archived);
        const idx = active.findIndex((h) => h.id === habitId);
        if (idx === -1) return prev;
        const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= active.length) return prev;

        const nextActive = active.slice();
        [nextActive[idx], nextActive[swapIdx]] = [nextActive[swapIdx], nextActive[idx]];

        const reindexed = [...nextActive, ...archived].map((h, i) => ({
          ...h,
          orderIndex: i,
        }));

        return {
          ...prev,
          trackedHabits: reindexed,
          trackedHabitsSeeded: true,
        };
      },
      { immediate: true }
    );
  };

  const handleImportHabitKitFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const imported = importHabitKitExport(parsed);
      if (!imported || imported.habits.length === 0) {
        showToast('Некорректный формат файла HabitKit', 'error');
        return;
      }

      commitStoreUpdate(
        (prev) => {
          const existingHabits = prev.trackedHabits ?? [];
          const byId = new Map(existingHabits.map((h) => [h.id, h]));
          let nextOrder = existingHabits.reduce((max, h) => Math.max(max, h.orderIndex), -1) + 1;

          for (const h of imported.habits) {
            if (!byId.has(h.id)) {
              byId.set(h.id, { ...h, orderIndex: nextOrder++ });
            }
          }

          const mergedLogs: Record<string, string[]> = {
            ...(prev.trackedHabitLogsByDate ?? {}),
          };
          for (const [dateKey, ids] of Object.entries(imported.logsByDate)) {
            const set = new Set(mergedLogs[dateKey] ?? []);
            ids.forEach((id) => set.add(id));
            mergedLogs[dateKey] = Array.from(set);
          }

          return {
            ...prev,
            trackedHabits: Array.from(byId.values()).sort((a, b) => a.orderIndex - b.orderIndex),
            trackedHabitLogsByDate: mergedLogs,
            trackedHabitsSeeded: true,
          };
        },
        { immediate: true }
      );
      showToast(`Импортировано привычек из HabitKit: ${imported.habits.length}`);
    } catch {
      showToast('Не удалось прочитать JSON-файл HabitKit', 'error');
    }
  };

  const handleExportJson = () => {
    if (!activeStore) return;
    const payload = JSON.stringify(activeStore, null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gittask-backup-${todayKey}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Резервная копия JSON скачана');
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const validated = validateImportedStore(parsed);
      if (!validated) {
        showToast('Некорректный формат JSON-файла', 'error');
        return;
      }
      commitStoreUpdate(() => validated, { immediate: true, force: true });
      showToast(
        storageMode === 'server'
          ? 'Данные успешно импортированы и отправлены на сервер'
          : 'Данные успешно импортированы локально'
      );
    } catch {
      showToast('Не удалось прочитать JSON-файл', 'error');
    }
  };

  const handleResetDemo = () => {
    const fresh = generateDemoStore(today);
    commitStoreUpdate(() => fresh, { immediate: true, force: true });
    setSelectedDateKey(todayKey);
    showToast('Чистый старт: сегодняшнее расписание и привычки восстановлены');
  };

  const handleClearDemoData = () => {
    const empty = createCleanEmptyStore(today, {
      keepQuickLinks: activeStore?.quickLinks,
      weatherLocation: activeStore?.weatherLocation,
    });
    commitStoreUpdate(() => empty, { immediate: true, force: true });
    setSelectedDateKey(todayKey);
    showToast('Демо-данные очищены');
  };

  const handleSwitchStorageMode = async (
    targetMode: StorageMode
  ): Promise<{ ok: boolean; error?: string }> => {
    if (targetMode === storageMode) return { ok: true };

    if (targetMode === 'local') {
      if (dirtyRef.current) {
        await flushSave(false);
      }
      saveStorageModePreference('local');
      activateLocalMode();
      showToast('Включён локальный режим (localStorage)');
      return { ok: true };
    }

    const health = await checkApiHealth(2000);
    if (!health.ok) {
      return {
        ok: false,
        error:
          'Сервер /api/health не отвечает. В статическом хостинге (GitHub Pages / Vercel) доступен только режим Local.',
      };
    }

    saveStorageModePreference('server');
    setStorageMode('server');
    storeRef.current = null;
    revisionRef.current = null;
    dirtyRef.current = false;
    setStore(null);

    try {
      const status = await fetchAuthStatus();
      setAuthRequired(status.authRequired);
      setAuthenticated(status.authenticated);
      setAuthChecked(true);
      if (status.authenticated) {
        await loadFromServer();
      }
      showToast('Переключено на серверный режим (VPS)');
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Не удалось подключиться к серверу авторизации',
      };
    }
  };

  const handleUpdateWeatherConfig = async (nextConfig: WeatherLocationConfig) => {
    setWeatherConfig(nextConfig);
    saveWeatherPreference(nextConfig);
    if (storeRef.current) {
      commitStoreUpdate(
        (prev) => ({
          ...prev,
          weatherLocation: nextConfig,
        }),
        { immediate: true, force: true }
      );
    }
    if (storageMode === 'local') {
      const freshWidgets = await fetchClientWidgets(nextConfig, {
        bypassCache: true,
        currencies: selectedCurrencies,
      });
      setWidgets(freshWidgets);
    } else if (authenticated) {
      try {
        const freshWidgets = await fetchHeaderWidgets({
          lat: nextConfig.lat,
          lon: nextConfig.lon,
          city: nextConfig.city,
          currencies: selectedCurrencies,
        });
        setWidgets(freshWidgets);
      } catch {
        // ignore transient refresh failure
      }
    }
    showToast(`Локация погоды: ${nextConfig.city}`);
  };

  const handleUpdateCurrencies = (nextCurrencies: CurrencyTicker[]) => {
    const normalized = normalizeSelectedCurrencies(nextCurrencies);
    commitStoreUpdate(
      (prev) => ({
        ...prev,
        settings: {
          ...(prev.settings ?? {}),
          currencies: normalized,
        },
      }),
      { immediate: true }
    );
  };

  const handleSkipOnboarding = () => {
    setOnboardingOpen(false);
    if (storeRef.current) {
      commitStoreUpdate(
        (prev) => ({
          ...prev,
          onboardingCompleted: true,
        }),
        { immediate: true, force: true }
      );
    }
  };

  const handleCompleteOnboarding = async (result: OnboardingResult) => {
    const nowIso = new Date().toISOString();
    const nextTrackedHabits: TrackedHabit[] = result.selectedHabits.map((h, idx) => ({
      id: generateTrackedHabitId(),
      name: h.name,
      description: h.description ?? null,
      icon: h.icon,
      color: h.color,
      archived: false,
      orderIndex: idx,
      createdAt: nowIso,
    }));

    const nextHabits: HabitDefinition[] = result.selectedHabits.map((h, idx) => ({
      id: generateHabitId(),
      title: h.name,
      createdAt: Date.now() + idx,
    }));

    const todayTasks = createTasksFromWeekdayTemplate(today, 0, result.weeklySchedule);
    const demoHistory = result.fillDemoHistory30Days
      ? generate30DayDemoHistory(
          result.weeklySchedule,
          nextHabits,
          nextTrackedHabits,
          today
        )
      : null;

    const normalizedCurrencies = normalizeSelectedCurrencies(result.selectedCurrencies);

    const buildNextStore = (baseStore: ProductivityStore): ProductivityStore => ({
      ...baseStore,
      tasksByDate: {
        ...(demoHistory ? demoHistory.tasksByDate : {}),
        [todayKey]: todayTasks,
      },
      habits: nextHabits,
      habitLogsByDate: demoHistory ? demoHistory.habitLogsByDate : {},
      trackedHabits: nextTrackedHabits,
      trackedHabitLogsByDate: demoHistory ? demoHistory.trackedHabitLogsByDate : {},
      trackedHabitsSeeded: true,
      quickLinks: result.quickLinks,
      quickLinksSeeded: true,
      settings: {
        ...(baseStore.settings ?? {}),
        currencies: normalizedCurrencies,
      },
      weeklySchedule: result.weeklySchedule,
      weatherLocation: result.weatherConfig,
      onboardingCompleted: true,
    });

    setWeatherConfig(result.weatherConfig);
    saveWeatherPreference(result.weatherConfig);

    if (result.storageMode === 'server') {
      const health = await checkApiHealth(2500, result.serverUrl);
      if (!health.ok) {
        throw new Error(
          'Сервер не отвечает по указанному адресу. Вернитесь на Шаг 1 и проверьте URL, либо выберите локальный режим.'
        );
      }

      const authStatus = await fetchAuthStatus(result.serverUrl);
      if (authStatus.authRequired && !authStatus.authenticated) {
        throw new Error(
          'Сервер защищён паролем. Вернитесь на Шаг 2 и выполните вход.'
        );
      }

      saveServerUrl(result.serverUrl);
      saveStorageModePreference('server');

      let baseStore = storeRef.current ?? loadLocalStore();
      let baseRevision: number | undefined;
      try {
        const fetched = await fetchServerStore();
        if (!fetched.unchanged) {
          baseStore = fetched.store;
          baseRevision = fetched.revision;
        }
      } catch {
        // Если на сервере ещё нет данных или произошёл первый сид, форсируем запись
      }

      const nextStore = buildNextStore(baseStore);
      const saved = await saveServerStore(nextStore, {
        baseRevision,
        force: true,
      });

      const finalStore = saved.ok ? nextStore : buildNextStore(saved.store);
      if (!saved.ok) {
        await saveServerStore(finalStore, { force: true });
      }

      storeRef.current = finalStore;
      revisionRef.current = saved.revision;
      dirtyRef.current = false;
      setStorageMode('server');
      setLocalPinLocked(false);
      setAuthRequired(authStatus.authRequired);
      setAuthenticated(true);
      setLoadError(null);
      setSyncStatus('synced');
      setStore(finalStore);

      try {
        const freshWidgets = await fetchHeaderWidgets({
          lat: result.weatherConfig.lat,
          lon: result.weatherConfig.lon,
          city: result.weatherConfig.city,
          currencies: normalizedCurrencies,
        });
        setWidgets(freshWidgets);
      } catch {
        // ignore transient refresh failure
      }
    } else {
      if (result.localPinAction === 'set' && result.localPinValue) {
        await setLocalPin(result.localPinValue);
        localUnlockedInSessionRef.current = true;
        setLocalPinLocked(false);
      } else if (result.localPinAction === 'clear') {
        clearLocalPin();
        setLocalPinLocked(false);
      }

      saveStorageModePreference('local');
      const baseStore =
        storageMode === 'local' && storeRef.current ? storeRef.current : loadLocalStore();
      const nextStore = buildNextStore(baseStore);
      saveLocalStore(nextStore);

      storeRef.current = nextStore;
      revisionRef.current = null;
      dirtyRef.current = false;
      setStorageMode('local');
      setAuthRequired(false);
      setAuthenticated(true);
      setLoadError(null);
      setSyncStatus('synced');
      setStore(nextStore);

      const freshWidgets = await fetchClientWidgets(result.weatherConfig, {
        bypassCache: true,
        currencies: normalizedCurrencies,
      });
      setWidgets(freshWidgets);
    }

    setSelectedDateKey(todayKey);
    setOnboardingOpen(false);
    showToast('Настройка завершена! Панель готова к работе');
  };

  if (!modeReady || !authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000000] text-sm text-[#8E929B]">
        Загрузка GitTask...
      </div>
    );
  }

  if (storageMode === 'local' && localPinLocked) {
    return <LoginScreen mode="local" onLogin={handleLocalPinUnlock} />;
  }

  if (storageMode === 'server' && loadError && !activeStore) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000000] px-4 text-[#F5F5F7]">
        <div className="w-full max-w-sm rounded-[24px] border border-white/[0.06] bg-[#121316] p-6 text-center">
          <p className="mb-2 text-base font-semibold">Ошибка загрузки с сервера</p>
          <p className="mb-5 text-xs leading-relaxed text-[#8E929B]">{loadError}</p>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => void connectToServer(false)}
              className="w-full rounded-2xl bg-[#1736FF] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_18px_rgba(23,54,255,0.35)] transition-colors hover:bg-[#4D66FF]"
            >
              Повторить
            </button>
            <button
              type="button"
              onClick={() => {
                saveStorageModePreference('local');
                activateLocalMode();
              }}
              className="w-full rounded-2xl border border-white/[0.08] bg-[#181A20] px-4 py-2.5 text-sm font-medium text-[#CBD5E1] transition-colors hover:text-white"
            >
              Переключиться в локальный режим (Local)
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (storageMode === 'server' && authRequired && !authenticated) {
    return (
      <LoginScreen
        mode="server"
        onLogin={handleLogin}
        onBack={() => {
          saveStorageModePreference('local');
          activateLocalMode();
        }}
      />
    );
  }

  if (!activeStore || !kpi || !selectedDayActivity) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000000] text-sm text-[#8E929B]">
        Загрузка данных...
      </div>
    );
  }

  void handleRetrySync;

  return (
    <div id="section-overview" className="relative flex min-h-screen flex-col bg-[#000000] text-[#F5F5F7]">
      <StarfieldBackground />

      <div className="relative z-10 flex min-h-screen flex-col">
        <HeaderBar
          activeNav={activeNav}
          authRequired={authRequired}
          storageMode={storageMode}
          syncStatus={syncStatus}
          onSelectNav={handleSelectNav}
          onOpenStorageSettings={() => setStorageSettingsOpen(true)}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          onResetDemo={handleResetDemo}
          onLogout={() => void handleLogout()}
        />

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 pt-3 pb-1 sm:px-6">
        {activeNav === 'home' ? (
          <HomeDashboard
            now={now}
            todayKey={todayKey}
            todayStats={todayActivity}
            widgets={widgets}
            selectedCurrencies={selectedCurrencies}
            countdowns={countdowns}
            quickLinks={quickLinks}
            onUpdateCurrencies={handleUpdateCurrencies}
            onCreateCountdown={handleCreateCountdown}
            onUpdateCountdown={handleUpdateCountdown}
            onDeleteCountdown={handleDeleteCountdown}
            onCreateQuickLink={handleCreateQuickLink}
            onUpdateQuickLink={handleUpdateQuickLink}
            onDeleteQuickLink={handleDeleteQuickLink}
            onOpenStorageSettings={() => setStorageSettingsOpen(true)}
          />
        ) : activeNav === 'tracker' ? (
          <HabitsTrackerView
            today={today}
            todayKey={todayKey}
            habits={activeStore.trackedHabits ?? []}
            logsByDate={activeStore.trackedHabitLogsByDate ?? {}}
            onToggleDate={handleToggleTrackedHabitDate}
            onCreateHabit={handleCreateTrackedHabit}
            onUpdateHabit={handleUpdateTrackedHabit}
            onToggleArchive={handleToggleArchiveTrackedHabit}
            onDeleteHabit={handleDeleteTrackedHabit}
            onMoveHabit={handleMoveTrackedHabit}
            onImportHabitKitFile={handleImportHabitKitFile}
            onAddHabitNote={handleAddTrackedHabitNote}
            onUpdateHabitNote={handleUpdateTrackedHabitNote}
            onDeleteHabitNote={handleDeleteTrackedHabitNote}
          />
        ) : (
          /* Мобильная лента (< 1024px): Карта -> KPI 2×2 -> Задачи -> Привычки -> Заметки
              Десктоп (>= 1024px): 65% слева (Карта + Панель дня + Задачи) / 35% справа (KPI 2×2 + Привычки + Заметки) */
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)] lg:gap-5">
            {/* Левая колонка (65% на десктопе) */}
            <div className="space-y-4 lg:space-y-5">
              <ContributionHeatmap
                today={today}
                store={activeStore}
                selectedDateKey={selectedDateKey}
                onSelectDate={setSelectedDateKey}
              />

              {/* Мобильная позиция 2×2 Bento KPI сразу под картой активности */}
              <div className="lg:hidden">
                <HeroKpiRow kpi={kpi} dayStats={selectedDayActivity} />
              </div>

              <TaskWorkspace
                selectedDateKey={selectedDateKey}
                todayKey={todayKey}
                now={now}
                tasks={selectedTasks}
                onAddTask={handleAddTask}
                onToggleTask={handleToggleTask}
                onEditTask={handleEditTask}
                onDeleteTask={handleDeleteTask}
                onLoadTemplate={handleLoadScheduleTemplate}
                onMoveUnfinishedToToday={handleMoveUnfinishedToToday}
              />
            </div>

            {/* Правая колонка (35% на десктопе): 2×2 Bento KPI + Привычки дня + Заметки дня */}
            <aside className="space-y-4 lg:space-y-5">
              <div className="hidden lg:block">
                <HeroKpiRow kpi={kpi} dayStats={selectedDayActivity} />
              </div>

              <HabitsTimelineCard
                habits={activeStore.habits}
                completedHabitIds={selectedHabitLogs}
                onToggleHabit={handleToggleHabit}
                onAddHabit={handleAddHabit}
                onDeleteHabit={handleDeleteHabit}
              />

              <DayNotesCard
                selectedDateKey={selectedDateKey}
                noteText={selectedNote}
                onUpdateNote={handleUpdateNote}
              />
            </aside>
          </div>
        )}
        </main>

        <LunarHorizon />
      </div>

      <StorageSettingsModal
        isOpen={storageSettingsOpen}
        storageMode={storageMode}
        syncStatus={syncStatus}
        weatherConfig={weatherConfig}
        onClose={handleCloseStorageSettings}
        onSwitchStorageMode={handleSwitchStorageMode}
        onUpdateWeatherConfig={handleUpdateWeatherConfig}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onClearDemoData={handleClearDemoData}
        onResetDemoData={handleResetDemo}
        onOpenOnboardingWizard={() => setOnboardingOpen(true)}
      />

      <OnboardingWizardModal
        isOpen={onboardingOpen}
        initialStorageMode={storageMode}
        initialWeatherConfig={weatherConfig}
        initialWeeklySchedule={initialWizardSchedule}
        initialCurrencies={selectedCurrencies}
        initialQuickLinks={initialWizardQuickLinks}
        onCloseSkip={handleSkipOnboarding}
        onComplete={handleCompleteOnboarding}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-5 bottom-5 z-50 rounded-full border px-4 py-2.5 text-xs font-medium shadow-2xl ${
            toast.tone === 'error'
              ? 'border-[#F87171]/40 bg-[#111216] text-[#FCA5A5]'
              : 'border-[#1736FF]/45 bg-[#111216] text-[#A8B6FF] shadow-[0_0_20px_rgba(23,54,255,0.28)]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
