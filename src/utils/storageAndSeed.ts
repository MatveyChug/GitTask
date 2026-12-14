import { CATEGORY_LIST, STARTER_HABITS, WEEKLY_SCHEDULE } from '../data/scheduleTemplate';
import {
  CountdownColorKey,
  CountdownItem,
  DayActivityStats,
  HabitDefinition,
  HabitNoteItem,
  IntensityLevel,
  KpiStats,
  ProductivityStore,
  QuickLinkEntry,
  TaskCategory,
  TaskItem,
  TrackedHabit,
  WeatherLocationConfig,
  WeekdayTemplate,
} from '../types/productivity';
import {
  addDays,
  formatDateKey,
  getWeekdayMon0,
  parseDateKey,
  startOfLocalDay,
} from './dateUtils';
import {
  getSeededTrackedHabitsState,
  normalizeHabitColor,
  normalizeHabitIcon,
} from './habitKitImport';
import { DEFAULT_CURRENCIES, normalizeSelectedCurrencies } from './currencies';

export const STORAGE_KEY = 'gittask_productivity_v2';

function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function cloneDefaultWeeklySchedule(): WeekdayTemplate[] {
  return WEEKLY_SCHEDULE.map((day) => ({
    weekdayIndex: day.weekdayIndex,
    dayName: day.dayName,
    focusSummary: day.focusSummary,
    blocks: day.blocks.map((block) => ({ ...block })),
  }));
}

export function createTasksFromWeekdayTemplate(
  date: Date,
  markCompletedRatio = 0,
  customSchedule?: WeekdayTemplate[]
): TaskItem[] {
  const weekday = getWeekdayMon0(date);
  const sourceSchedule =
    customSchedule && customSchedule.length === 7 ? customSchedule : WEEKLY_SCHEDULE;
  const template = sourceSchedule[weekday];
  if (!template) return [];

  const total = template.blocks.length;
  const targetCompleted = Math.round(total * markCompletedRatio);

  return template.blocks.map((block, index) => ({
    id: createId('task'),
    title: block.title,
    category: block.category,
    timeSlot: block.timeSlot,
    priority: Boolean(block.priority),
    completed: index < targetCompleted,
    createdAt: date.getTime() + index,
  }));
}

export const COUNTDOWN_COLOR_LIST: CountdownColorKey[] = [
  'orange',
  'blue',
  'red',
  'indigo',
  'emerald',
  'purple',
];

const VALID_COUNTDOWN_COLORS = new Set<string>(COUNTDOWN_COLOR_LIST);

export function normalizeCountdownColor(color: unknown): CountdownColorKey {
  if (typeof color === 'string' && VALID_COUNTDOWN_COLORS.has(color)) {
    return color as CountdownColorKey;
  }
  return 'blue';
}

export function getDefaultCountdowns(todayInput: Date = new Date()): CountdownItem[] {
  const today = startOfLocalDay(todayInput);
  const projectTarget = formatDateKey(addDays(today, 45));
  const projectStart = formatDateKey(addDays(today, -15));

  const currentYear = today.getFullYear();
  const isEndOfYear = today.getMonth() === 11 && today.getDate() >= 31;
  const targetYear = isEndOfYear ? currentYear + 1 : currentYear;

  return [
    {
      id: 'countdown-pet-project',
      title: 'Запуск пет-проекта',
      targetDate: projectTarget,
      startDate: projectStart,
      color: 'indigo',
      createdAt: 1,
    },
    {
      id: 'countdown-new-year',
      title: 'Новый год',
      targetDate: `${targetYear}-12-31`,
      startDate: `${targetYear}-01-01`,
      color: 'blue',
      createdAt: 2,
    },
  ];
}

export function getDefaultQuickLinks(): QuickLinkEntry[] {
  return [
    {
      id: 'qlink-github',
      title: 'GitHub',
      url: 'https://github.com',
      accentColor: '#F5F5F7',
      createdAt: 1,
    },
    {
      id: 'qlink-calendar',
      title: 'Google Календарь',
      url: 'https://calendar.google.com',
      accentColor: '#60A5FA',
      createdAt: 2,
    },
  ];
}

/**
 * Создаёт чистое стартовое состояние: без фейковой истории за прошлые дни,
 * со стартовыми привычками и расписанием на сегодняшний день, готовым к работе.
 */
export function generateDemoStore(todayInput: Date = new Date()): ProductivityStore {
  const today = startOfLocalDay(todayInput);
  const todayKey = formatDateKey(today);
  const habits: HabitDefinition[] = STARTER_HABITS.map((h) => ({ ...h }));
  const seededTracker = getSeededTrackedHabitsState(today);

  return {
    version: 2,
    tasksByDate: {
      [todayKey]: createTasksFromWeekdayTemplate(today, 0),
    },
    habits,
    habitLogsByDate: {},
    notesByDate: {},
    ...seededTracker,
    countdowns: getDefaultCountdowns(today),
    countdownsSeeded: true,
    quickLinks: getDefaultQuickLinks(),
    quickLinksSeeded: true,
    onboardingCompleted: false,
    weeklySchedule: cloneDefaultWeeklySchedule(),
    settings: {
      currencies: [...DEFAULT_CURRENCIES],
    },
  };
}

export function generate30DayDemoHistory(
  schedule: WeekdayTemplate[],
  habits: HabitDefinition[],
  trackedHabits: TrackedHabit[],
  todayInput: Date = new Date()
): {
  tasksByDate: Record<string, TaskItem[]>;
  habitLogsByDate: Record<string, string[]>;
  trackedHabitLogsByDate: Record<string, string[]>;
} {
  const today = startOfLocalDay(todayInput);
  const tasksByDate: Record<string, TaskItem[]> = {};
  const habitLogsByDate: Record<string, string[]> = {};
  const trackedHabitLogsByDate: Record<string, string[]> = {};

  for (let offset = 30; offset >= 1; offset--) {
    const d = addDays(today, -offset);
    const key = formatDateKey(d);
    // Детерминированный ритм продуктивности (от 40% до 100%, с редкими днями отдыха)
    const wave = (offset * 7 + d.getDay() * 3) % 10;
    const ratio = wave === 0 ? 0 : wave <= 2 ? 0.45 : wave <= 6 ? 0.75 : 1;
    tasksByDate[key] = createTasksFromWeekdayTemplate(d, ratio, schedule);

    if (habits.length > 0 && ratio > 0) {
      const count = Math.max(1, Math.round(habits.length * ratio));
      habitLogsByDate[key] = habits.slice(0, count).map((h) => h.id);
    }

    if (trackedHabits.length > 0 && ratio > 0) {
      const picked = trackedHabits
        .filter((_, idx) => ((offset + idx) % 4) !== 0)
        .map((h) => h.id);
      if (picked.length > 0) {
        trackedHabitLogsByDate[key] = picked;
      }
    }
  }

  return { tasksByDate, habitLogsByDate, trackedHabitLogsByDate };
}

/**
 * Создаёт полностью чистое пространство без демонстрационных задач, привычек и отсчётов.
 */
export function createCleanEmptyStore(
  todayInput: Date = new Date(),
  options: { keepQuickLinks?: QuickLinkEntry[]; weatherLocation?: WeatherLocationConfig } = {}
): ProductivityStore {
  const today = startOfLocalDay(todayInput);
  const todayKey = formatDateKey(today);

  return {
    version: 2,
    tasksByDate: {
      [todayKey]: [],
    },
    habits: [],
    habitLogsByDate: {},
    notesByDate: {},
    trackedHabits: [],
    trackedHabitLogsByDate: {},
    trackedHabitsSeeded: true,
    countdowns: [],
    countdownsSeeded: true,
    quickLinks: options.keepQuickLinks ?? getDefaultQuickLinks(),
    quickLinksSeeded: true,
    onboardingCompleted: true,
    settings: {
      currencies: [...DEFAULT_CURRENCIES],
    },
    ...(options.weatherLocation ? { weatherLocation: options.weatherLocation } : {}),
  };
}

export function loadStore(): ProductivityStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const demo = generateDemoStore();
      saveStore(demo);
      return demo;
    }
    const parsed = JSON.parse(raw) as Partial<ProductivityStore>;
    const validated = validateImportedStore(parsed);
    if (!validated) {
      const demo = generateDemoStore();
      saveStore(demo);
      return demo;
    }
    return validated;
  } catch {
    const demo = generateDemoStore();
    saveStore(demo);
    return demo;
  }
}

export function saveStore(store: ProductivityStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Игнорируем переполнение квоты в редких окружениях
  }
}

export function validateImportedStore(data: unknown): ProductivityStore | null {
  if (!data || typeof data !== 'object') return null;
  const candidate = data as Record<string, unknown>;

  if (
    !candidate.tasksByDate ||
    typeof candidate.tasksByDate !== 'object' ||
    !Array.isArray(candidate.habits)
  ) {
    return null;
  }

  const validCategories = new Set<TaskCategory>(CATEGORY_LIST);

  const validHabits: HabitDefinition[] = candidate.habits
    .filter(
      (h): h is HabitDefinition =>
        Boolean(h) &&
        typeof h === 'object' &&
        typeof (h as HabitDefinition).id === 'string' &&
        typeof (h as HabitDefinition).title === 'string'
    )
    .map((h) => ({
      id: h.id,
      title: h.title,
      createdAt: typeof h.createdAt === 'number' ? h.createdAt : Date.now(),
    }));

  const validTasksByDate: Record<string, TaskItem[]> = {};
  for (const [dateKey, list] of Object.entries(candidate.tasksByDate as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !Array.isArray(list)) continue;
    validTasksByDate[dateKey] = list
      .filter(
        (t): t is TaskItem =>
          Boolean(t) &&
          typeof t === 'object' &&
          typeof (t as TaskItem).id === 'string' &&
          typeof (t as TaskItem).title === 'string' &&
          typeof (t as TaskItem).completed === 'boolean'
      )
      .map((t) => ({
        id: t.id,
        title: t.title,
        category: validCategories.has(t.category) ? t.category : 'Личное',
        timeSlot: typeof t.timeSlot === 'string' && t.timeSlot.trim() ? t.timeSlot : undefined,
        priority: Boolean(t.priority),
        completed: t.completed,
        createdAt: typeof t.createdAt === 'number' ? t.createdAt : Date.now(),
      }));
  }

  const validHabitLogs: Record<string, string[]> = {};
  if (candidate.habitLogsByDate && typeof candidate.habitLogsByDate === 'object') {
    for (const [dateKey, ids] of Object.entries(candidate.habitLogsByDate as Record<string, unknown>)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && Array.isArray(ids)) {
        validHabitLogs[dateKey] = ids.filter((id): id is string => typeof id === 'string');
      }
    }
  }

  const validNotes: Record<string, string> = {};
  if (candidate.notesByDate && typeof candidate.notesByDate === 'object') {
    for (const [dateKey, text] of Object.entries(candidate.notesByDate as Record<string, unknown>)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && typeof text === 'string') {
        validNotes[dateKey] = text;
      }
    }
  }

  let validTrackedHabits: TrackedHabit[] = [];
  if (Array.isArray(candidate.trackedHabits)) {
    validTrackedHabits = candidate.trackedHabits
      .filter(
        (h): h is TrackedHabit =>
          Boolean(h) &&
          typeof h === 'object' &&
          typeof (h as TrackedHabit).id === 'string' &&
          typeof (h as TrackedHabit).name === 'string'
      )
      .map((h, index) => {
        const rawNotes = Array.isArray((h as TrackedHabit).notes)
          ? (h as TrackedHabit).notes
          : undefined;
        const validNotes: HabitNoteItem[] | undefined = rawNotes
          ? rawNotes
              .filter(
                (n): n is HabitNoteItem =>
                  Boolean(n) &&
                  typeof n === 'object' &&
                  typeof n.id === 'string' &&
                  typeof n.text === 'string' &&
                  n.text.trim().length > 0
              )
              .map((n) => {
                const createdAt =
                  typeof n.createdAt === 'string' && !Number.isNaN(Date.parse(n.createdAt))
                    ? n.createdAt
                    : new Date().toISOString();
                const date =
                  typeof n.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(n.date)
                    ? n.date
                    : createdAt.slice(0, 10);
                return {
                  id: n.id,
                  text: n.text,
                  date,
                  createdAt,
                };
              })
          : undefined;

        return {
          id: h.id,
          name: h.name,
          description:
            typeof h.description === 'string' && h.description.trim() ? h.description : null,
          icon: normalizeHabitIcon(h.icon),
          color: normalizeHabitColor(h.color),
          archived: Boolean(h.archived),
          orderIndex: typeof h.orderIndex === 'number' ? h.orderIndex : index,
          createdAt: typeof h.createdAt === 'string' ? h.createdAt : new Date().toISOString(),
          ...(validNotes && validNotes.length > 0 ? { notes: validNotes } : {}),
        };
      })
      .sort((a, b) => a.orderIndex - b.orderIndex);
  }

  const validTrackedHabitLogs: Record<string, string[]> = {};
  if (candidate.trackedHabitLogsByDate && typeof candidate.trackedHabitLogsByDate === 'object') {
    for (const [dateKey, ids] of Object.entries(
      candidate.trackedHabitLogsByDate as Record<string, unknown>
    )) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && Array.isArray(ids)) {
        validTrackedHabitLogs[dateKey] = Array.from(
          new Set(ids.filter((id): id is string => typeof id === 'string'))
        );
      }
    }
  }

  const alreadySeeded =
    candidate.trackedHabitsSeeded === true || validTrackedHabits.length > 0;

  const trackerState = alreadySeeded
    ? {
        trackedHabits: validTrackedHabits,
        trackedHabitLogsByDate: validTrackedHabitLogs,
        trackedHabitsSeeded: true,
      }
    : getSeededTrackedHabitsState();

  let validCountdowns: CountdownItem[] = [];
  if (Array.isArray(candidate.countdowns)) {
    validCountdowns = candidate.countdowns
      .filter(
        (c): c is CountdownItem =>
          Boolean(c) &&
          typeof c === 'object' &&
          typeof (c as CountdownItem).id === 'string' &&
          typeof (c as CountdownItem).title === 'string' &&
          typeof (c as CountdownItem).targetDate === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test((c as CountdownItem).targetDate)
      )
      .map((c, idx) => ({
        id: c.id,
        title: c.title.trim() || 'Событие',
        targetDate: c.targetDate,
        startDate:
          typeof c.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.startDate)
            ? c.startDate
            : '2026-09-01',
        color: normalizeCountdownColor(c.color),
        createdAt: typeof c.createdAt === 'number' ? c.createdAt : idx + 1,
      }));
  }

  const countdownsAlreadySeeded =
    candidate.countdownsSeeded === true || validCountdowns.length > 0;

  const countdownState = countdownsAlreadySeeded
    ? {
        countdowns: validCountdowns,
        countdownsSeeded: true,
      }
    : {
        countdowns: getDefaultCountdowns(),
        countdownsSeeded: true,
      };

  let validQuickLinks: QuickLinkEntry[] = [];
  if (Array.isArray(candidate.quickLinks)) {
    validQuickLinks = candidate.quickLinks
      .filter(
        (q): q is QuickLinkEntry =>
          Boolean(q) &&
          typeof q === 'object' &&
          typeof (q as QuickLinkEntry).id === 'string' &&
          typeof (q as QuickLinkEntry).title === 'string' &&
          typeof (q as QuickLinkEntry).url === 'string' &&
          (q as QuickLinkEntry).url.trim().length > 0
      )
      .map((q, idx) => {
        const rawUrl = q.url.trim();
        const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
        return {
          id: q.id,
          title: q.title.trim() || 'Ссылка',
          url: normalizedUrl,
          accentColor:
            typeof q.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(q.accentColor)
              ? q.accentColor
              : undefined,
          createdAt: typeof q.createdAt === 'number' ? q.createdAt : idx + 1,
        };
      });
  }

  const quickLinksAlreadySeeded =
    candidate.quickLinksSeeded === true || validQuickLinks.length > 0;

  const quickLinksState = quickLinksAlreadySeeded
    ? {
        quickLinks: validQuickLinks,
        quickLinksSeeded: true,
      }
    : {
        quickLinks: getDefaultQuickLinks(),
        quickLinksSeeded: true,
      };

  let validWeatherLocation: WeatherLocationConfig | undefined;
  if (candidate.weatherLocation && typeof candidate.weatherLocation === 'object') {
    const wl = candidate.weatherLocation as Partial<WeatherLocationConfig>;
    if (
      (wl.mode === 'auto' || wl.mode === 'custom') &&
      typeof wl.lat === 'number' &&
      Number.isFinite(wl.lat) &&
      wl.lat >= -90 &&
      wl.lat <= 90 &&
      typeof wl.lon === 'number' &&
      Number.isFinite(wl.lon) &&
      wl.lon >= -180 &&
      wl.lon <= 180
    ) {
      validWeatherLocation = {
        mode: wl.mode,
        city:
          typeof wl.city === 'string' && wl.city.trim()
            ? wl.city.trim().slice(0, 60)
            : 'Москва',
        lat: wl.lat,
        lon: wl.lon,
      };
    }
  }

  let validWeeklySchedule: WeekdayTemplate[] | undefined;
  if (Array.isArray(candidate.weeklySchedule) && candidate.weeklySchedule.length === 7) {
    const defaultSchedule = cloneDefaultWeeklySchedule();
    const parsedDays: WeekdayTemplate[] = candidate.weeklySchedule.map((rawDay, idx) => {
      const fallbackDay = defaultSchedule[idx];
      if (!rawDay || typeof rawDay !== 'object') return fallbackDay;
      const d = rawDay as Partial<WeekdayTemplate>;
      const blocks = Array.isArray(d.blocks)
        ? d.blocks
            .filter(
              (b) =>
                Boolean(b) &&
                typeof b === 'object' &&
                typeof b.title === 'string' &&
                b.title.trim().length > 0
            )
            .map((b) => ({
              timeSlot:
                typeof b.timeSlot === 'string' && b.timeSlot.trim()
                  ? b.timeSlot.trim().slice(0, 40)
                  : '09:00 – 10:00',
              title: b.title.trim().slice(0, 140),
              category: validCategories.has(b.category) ? b.category : 'Личное',
              priority: Boolean(b.priority),
            }))
        : fallbackDay.blocks;

      return {
        weekdayIndex: idx,
        dayName:
          typeof d.dayName === 'string' && d.dayName.trim()
            ? d.dayName.trim()
            : fallbackDay.dayName,
        focusSummary:
          typeof d.focusSummary === 'string'
            ? d.focusSummary.trim().slice(0, 140)
            : fallbackDay.focusSummary,
        blocks,
      };
    });
    validWeeklySchedule = parsedDays;
  }

  const hasExistingUserData =
    validHabits.length > 0 ||
    Object.keys(validTasksByDate).length > 0 ||
    validTrackedHabits.length > 0 ||
    Object.keys(validHabitLogs).length > 0 ||
    Object.keys(validTrackedHabitLogs).length > 0 ||
    Object.keys(validNotes).length > 0;

  const onboardingCompleted =
    typeof candidate.onboardingCompleted === 'boolean'
      ? candidate.onboardingCompleted
      : hasExistingUserData
      ? true
      : false;

  const rawSettings =
    candidate.settings && typeof candidate.settings === 'object'
      ? (candidate.settings as Record<string, unknown>)
      : null;
  const validCurrencies = rawSettings?.currencies
    ? normalizeSelectedCurrencies(rawSettings.currencies)
    : undefined;

  return {
    version: typeof candidate.version === 'number' ? candidate.version : 2,
    tasksByDate: validTasksByDate,
    habits: validHabits,
    habitLogsByDate: validHabitLogs,
    notesByDate: validNotes,
    ...trackerState,
    ...countdownState,
    ...quickLinksState,
    ...(validWeatherLocation ? { weatherLocation: validWeatherLocation } : {}),
    ...(typeof onboardingCompleted === 'boolean' ? { onboardingCompleted } : {}),
    ...(validWeeklySchedule ? { weeklySchedule: validWeeklySchedule } : {}),
    ...(validCurrencies ? { settings: { currencies: validCurrencies } } : {}),
  };
}

export function getTasksForDate(store: ProductivityStore, dateKey: string): TaskItem[] {
  const existing = store.tasksByDate[dateKey];
  if (existing !== undefined) return existing;
  return createTasksFromWeekdayTemplate(parseDateKey(dateKey), 0, store.weeklySchedule);
}

export function getIntensityFromPercentage(percentage: number, completedCount: number): IntensityLevel {
  if (completedCount <= 0 || percentage <= 0) return 0;
  if (percentage <= 25) return 1;
  if (percentage <= 50) return 2;
  if (percentage <= 75) return 3;
  return 4;
}

export function computeDayActivity(
  date: Date,
  store: ProductivityStore,
  today: Date
): DayActivityStats {
  const cleanDate = startOfLocalDay(date);
  const cleanToday = startOfLocalDay(today);
  const dateKey = formatDateKey(cleanDate);

  const scheduleSource =
    store.weeklySchedule && store.weeklySchedule.length === 7
      ? store.weeklySchedule
      : WEEKLY_SCHEDULE;

  const explicitTasks = store.tasksByDate[dateKey];
  const completedTasks = explicitTasks
    ? explicitTasks.filter((t) => t.completed).length
    : 0;
  const totalTasks = explicitTasks
    ? explicitTasks.length
    : scheduleSource[getWeekdayMon0(cleanDate)]?.blocks.length ?? 0;

  const activeHabitIds = new Set(store.habits.map((h) => h.id));
  const loggedIds = store.habitLogsByDate[dateKey] ?? [];
  const completedHabits = loggedIds.filter((id) => activeHabitIds.has(id)).length;
  const totalHabits = store.habits.length;

  const completedCount = completedTasks + completedHabits;
  const totalPlanned = totalTasks + totalHabits;

  const percentage =
    completedCount === 0
      ? 0
      : totalPlanned > 0
      ? Math.min(100, Math.round((completedCount / totalPlanned) * 100))
      : 100;

  return {
    dateKey,
    date: cleanDate,
    completedTasks,
    totalTasks,
    completedHabits,
    totalHabits,
    completedCount,
    totalPlanned,
    percentage,
    level: getIntensityFromPercentage(percentage, completedCount),
    isToday: dateKey === formatDateKey(cleanToday),
    isFuture: cleanDate.getTime() > cleanToday.getTime(),
  };
}

export function computeKpiStats(store: ProductivityStore, todayInput: Date = new Date()): KpiStats {
  const today = startOfLocalDay(todayInput);
  const todayStats = computeDayActivity(today, store, today);

  // Выполнено за год (последние 365 дней по сегодняшний день включительно)
  let yearlyCompleted = 0;
  for (let i = 0; i < 365; i++) {
    const d = addDays(today, -i);
    const stats = computeDayActivity(d, store, today);
    yearlyCompleted += stats.completedCount;
  }

  // Текущая серия: если сегодня уже есть активность, считаем с сегодня;
  // если сегодня пока 0, серия сохраняется до вчерашнего дня включительно.
  let currentStreak = 0;
  const startOffset = todayStats.completedCount > 0 ? 0 : 1;
  for (let i = startOffset; i < 730; i++) {
    const d = addDays(today, -i);
    const stats = computeDayActivity(d, store, today);
    if (stats.completedCount > 0) {
      currentStreak += 1;
    } else {
      break;
    }
  }

  // Лучшая серия по всем известным датам + 365-дневному окну
  const allKeys = new Set<string>([
    ...Object.keys(store.tasksByDate),
    ...Object.keys(store.habitLogsByDate),
  ]);
  let earliest = addDays(today, -365);
  allKeys.forEach((k) => {
    const d = parseDateKey(k);
    if (d.getTime() < earliest.getTime()) earliest = d;
  });

  let longestStreak = 0;
  let running = 0;
  for (let d = new Date(earliest); d.getTime() <= today.getTime(); d = addDays(d, 1)) {
    const stats = computeDayActivity(d, store, today);
    if (stats.completedCount > 0) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  const recent7Completed: number[] = [];
  const recent7Percentages: number[] = [];
  const recent7TasksOnly: number[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = addDays(today, -offset);
    const s = computeDayActivity(d, store, today);
    recent7Completed.push(s.completedCount);
    recent7Percentages.push(s.percentage);
    recent7TasksOnly.push(s.completedTasks);
  }

  return {
    currentStreak,
    longestStreak,
    yearlyCompleted,
    todayPercentage: todayStats.percentage,
    todayCompleted: todayStats.completedCount,
    todayTotal: todayStats.totalPlanned,
    recent7Completed,
    recent7Percentages,
    recent7TasksOnly,
  };
}

export function generateTaskId(): string {
  return createId('task');
}

export function generateHabitId(): string {
  return createId('habit');
}

export function generateTrackedHabitId(): string {
  return createId('thabit');
}

export function generateHabitNoteId(): string {
  return createId('hnote');
}

export function generateCountdownId(): string {
  return createId('cdown');
}

export function generateQuickLinkId(): string {
  return createId('qlink');
}
