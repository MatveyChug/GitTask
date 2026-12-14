import { HABITKIT_SEED_EXPORT, HabitKitExportPayload } from '../data/habitKitSeed';
import { HabitColorKey, HabitIconKey, TrackedHabit } from '../types/productivity';
import { addDays, formatDateKey, startOfLocalDay } from './dateUtils';

export interface HabitColorTheme {
  key: HabitColorKey;
  label: string;
  accent: string;
  accentSoft: string;
  iconBg: string;
  emptyCellBg: string;
  cardBackground: string;
  cardBorder: string;
  checkboxActiveBg: string;
  checkboxActiveBorder: string;
  glow: string;
}

export const HABIT_COLOR_THEMES: Record<HabitColorKey, HabitColorTheme> = {
  orange: {
    key: 'orange',
    label: 'Оранжевый',
    accent: '#FB923C',
    accentSoft: '#FDBA74',
    iconBg: 'rgba(251, 146, 60, 0.16)',
    emptyCellBg: 'rgba(251, 146, 60, 0.08)',
    cardBackground:
      'linear-gradient(180deg, rgba(251, 146, 60, 0.11) 0%, #141417 52%, #111215 100%)',
    cardBorder: 'rgba(251, 146, 60, 0.16)',
    checkboxActiveBg: '#FB923C',
    checkboxActiveBorder: '#FB923C',
    glow: 'rgba(251, 146, 60, 0.35)',
  },
  red: {
    key: 'red',
    label: 'Красный',
    accent: '#F87171',
    accentSoft: '#FCA5A5',
    iconBg: 'rgba(248, 113, 113, 0.16)',
    emptyCellBg: 'rgba(248, 113, 113, 0.08)',
    cardBackground:
      'linear-gradient(180deg, rgba(248, 113, 113, 0.11) 0%, #141316 52%, #111215 100%)',
    cardBorder: 'rgba(248, 113, 113, 0.16)',
    checkboxActiveBg: '#F87171',
    checkboxActiveBorder: '#F87171',
    glow: 'rgba(248, 113, 113, 0.35)',
  },
  sky: {
    key: 'sky',
    label: 'Голубой',
    accent: '#38BDF8',
    accentSoft: '#7DD3FC',
    iconBg: 'rgba(56, 189, 248, 0.16)',
    emptyCellBg: 'rgba(56, 189, 248, 0.08)',
    cardBackground:
      'linear-gradient(180deg, rgba(56, 189, 248, 0.11) 0%, #121519 52%, #111215 100%)',
    cardBorder: 'rgba(56, 189, 248, 0.16)',
    checkboxActiveBg: '#38BDF8',
    checkboxActiveBorder: '#38BDF8',
    glow: 'rgba(56, 189, 248, 0.35)',
  },
  emerald: {
    key: 'emerald',
    label: 'Изумрудный',
    accent: '#34D399',
    accentSoft: '#6EE7B7',
    iconBg: 'rgba(52, 211, 153, 0.16)',
    emptyCellBg: 'rgba(52, 211, 153, 0.08)',
    cardBackground:
      'linear-gradient(180deg, rgba(52, 211, 153, 0.11) 0%, #121615 52%, #111215 100%)',
    cardBorder: 'rgba(52, 211, 153, 0.16)',
    checkboxActiveBg: '#34D399',
    checkboxActiveBorder: '#34D399',
    glow: 'rgba(52, 211, 153, 0.35)',
  },
  purple: {
    key: 'purple',
    label: 'Фиолетовый',
    accent: '#C084FC',
    accentSoft: '#D8B4FE',
    iconBg: 'rgba(192, 132, 252, 0.16)',
    emptyCellBg: 'rgba(192, 132, 252, 0.08)',
    cardBackground:
      'linear-gradient(180deg, rgba(192, 132, 252, 0.11) 0%, #151319 52%, #111215 100%)',
    cardBorder: 'rgba(192, 132, 252, 0.16)',
    checkboxActiveBg: '#C084FC',
    checkboxActiveBorder: '#C084FC',
    glow: 'rgba(192, 132, 252, 0.35)',
  },
  amber: {
    key: 'amber',
    label: 'Янтарный',
    accent: '#FBBF24',
    accentSoft: '#FDE68A',
    iconBg: 'rgba(251, 191, 36, 0.16)',
    emptyCellBg: 'rgba(251, 191, 36, 0.08)',
    cardBackground:
      'linear-gradient(180deg, rgba(251, 191, 36, 0.11) 0%, #161512 52%, #111215 100%)',
    cardBorder: 'rgba(251, 191, 36, 0.16)',
    checkboxActiveBg: '#FBBF24',
    checkboxActiveBorder: '#FBBF24',
    glow: 'rgba(251, 191, 36, 0.35)',
  },
  pink: {
    key: 'pink',
    label: 'Розовый',
    accent: '#FF5C77',
    accentSoft: '#FFB3C1',
    iconBg: 'rgba(255, 92, 119, 0.16)',
    emptyCellBg: 'rgba(255, 92, 119, 0.08)',
    cardBackground:
      'linear-gradient(180deg, rgba(255, 92, 119, 0.11) 0%, #171214 52%, #111215 100%)',
    cardBorder: 'rgba(255, 92, 119, 0.16)',
    checkboxActiveBg: '#FF5C77',
    checkboxActiveBorder: '#FF5C77',
    glow: 'rgba(255, 92, 119, 0.35)',
  },
  indigo: {
    key: 'indigo',
    label: 'Индиго',
    accent: '#818CF8',
    accentSoft: '#A5B4FC',
    iconBg: 'rgba(129, 140, 248, 0.16)',
    emptyCellBg: 'rgba(129, 140, 248, 0.08)',
    cardBackground:
      'linear-gradient(180deg, rgba(129, 140, 248, 0.11) 0%, #13141A 52%, #111215 100%)',
    cardBorder: 'rgba(129, 140, 248, 0.16)',
    checkboxActiveBg: '#818CF8',
    checkboxActiveBorder: '#818CF8',
    glow: 'rgba(129, 140, 248, 0.35)',
  },
};

export const HABIT_COLOR_LIST: HabitColorKey[] = [
  'orange',
  'red',
  'sky',
  'emerald',
  'purple',
  'amber',
  'pink',
  'indigo',
];

export const HABIT_ICON_LABELS: Record<HabitIconKey, string> = {
  brain: 'Мозг',
  book: 'Книга',
  code: 'Код',
  laptopMobile: 'Устройства',
  target: 'Цель',
  flame: 'Серия',
  dumbbell: 'Спорт',
  sparkles: 'Фокус',
  music: 'Музыка',
  pen: 'Заметки',
  heart: 'Здоровье',
  terminal: 'Терминал',
};

export const HABIT_ICON_LIST: HabitIconKey[] = [
  'brain',
  'book',
  'code',
  'laptopMobile',
  'target',
  'flame',
  'dumbbell',
  'sparkles',
  'music',
  'pen',
  'heart',
  'terminal',
];

const VALID_COLORS = new Set<string>(HABIT_COLOR_LIST);
const VALID_ICONS = new Set<string>(HABIT_ICON_LIST);

export function normalizeHabitColor(color: unknown): HabitColorKey {
  if (typeof color === 'string' && VALID_COLORS.has(color)) {
    return color as HabitColorKey;
  }
  return 'emerald';
}

export function normalizeHabitIcon(icon: unknown): HabitIconKey {
  if (typeof icon === 'string' && VALID_ICONS.has(icon)) {
    return icon as HabitIconKey;
  }
  return 'target';
}

/**
 * Конвертирует ISO-дату из HabitKit (UTC) с учётом timezoneOffsetInMinutes
 * в локальную календарную дату YYYY-MM-DD, не зависящую от таймзоны среды выполнения.
 */
export function convertHabitKitDateToKey(
  isoDate: string,
  timezoneOffsetInMinutes = 0
): string | null {
  const timestamp = Date.parse(isoDate);
  if (Number.isNaN(timestamp)) return null;

  const offsetMs =
    (typeof timezoneOffsetInMinutes === 'number' && Number.isFinite(timezoneOffsetInMinutes)
      ? timezoneOffsetInMinutes
      : 0) * 60_000;

  const shifted = new Date(timestamp + offsetMs);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Парсит JSON-экспорт HabitKit в структуру TrackedHabit[] и карту логов dateKey -> habitId[].
 */
export function importHabitKitExport(raw: unknown): {
  habits: TrackedHabit[];
  logsByDate: Record<string, string[]>;
} | null {
  if (!raw || typeof raw !== 'object') return null;
  const payload = raw as Partial<HabitKitExportPayload>;
  if (!Array.isArray(payload.habits) || !Array.isArray(payload.completions)) {
    return null;
  }

  // При одинаковом orderIndex (0) карточки сортируются от более новых к более старым.
  const validRawHabits = payload.habits
    .filter(
      (h) =>
        Boolean(h) &&
        typeof h === 'object' &&
        typeof h.id === 'string' &&
        typeof h.name === 'string'
    )
    .slice()
    .sort((a, b) => {
      const orderA = typeof a.orderIndex === 'number' ? a.orderIndex : 0;
      const orderB = typeof b.orderIndex === 'number' ? b.orderIndex : 0;
      if (orderA !== orderB) return orderA - orderB;
      return Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '');
    });

  const habits: TrackedHabit[] = validRawHabits.map((h, index) => ({
    id: h.id,
    name: h.name.trim() || 'Привычка',
    description: typeof h.description === 'string' && h.description.trim() ? h.description.trim() : null,
    icon: normalizeHabitIcon(h.icon),
    color: normalizeHabitColor(h.color),
    archived: Boolean(h.archived),
    orderIndex: index,
    createdAt: typeof h.createdAt === 'string' ? h.createdAt : new Date().toISOString(),
  }));

  const habitIds = new Set(habits.map((h) => h.id));
  const logsByDateSets: Record<string, Set<string>> = {};

  for (const item of payload.completions) {
    if (!item || typeof item !== 'object') continue;
    if (typeof item.amountOfCompletions !== 'number' || item.amountOfCompletions <= 0) {
      continue;
    }
    if (typeof item.habitId !== 'string' || !habitIds.has(item.habitId)) {
      continue;
    }
    if (typeof item.date !== 'string') continue;

    const dateKey = convertHabitKitDateToKey(item.date, item.timezoneOffsetInMinutes);
    if (!dateKey) continue;

    if (!logsByDateSets[dateKey]) {
      logsByDateSets[dateKey] = new Set<string>();
    }
    logsByDateSets[dateKey].add(item.habitId);
  }

  const logsByDate: Record<string, string[]> = {};
  for (const [dateKey, set] of Object.entries(logsByDateSets)) {
    logsByDate[dateKey] = Array.from(set);
  }

  return { habits, logsByDate };
}

export function getSeededTrackedHabitsState(todayInput: Date = new Date()): {
  trackedHabits: TrackedHabit[];
  trackedHabitLogsByDate: Record<string, string[]>;
  trackedHabitsSeeded: true;
} {
  const imported = importHabitKitExport(HABITKIT_SEED_EXPORT);
  const habits = imported?.habits ?? [];
  const logsByDate: Record<string, string[]> = {};

  if (habits.length > 0) {
    const today = startOfLocalDay(todayInput);
    const deepWorkId = habits[0]?.id;
    const readingId = habits[1]?.id;
    const workoutId = habits[2]?.id;

    // Небольшая демонстрационная история за последние 14 дней относительно текущей даты
    const deepWorkOffsets = [1, 2, 3, 5, 6, 8, 9, 11, 12, 13];
    const readingOffsets = [1, 2, 4, 5, 7, 8, 10, 12];
    const workoutOffsets = [1, 3, 5, 7, 9, 11, 13];

    const appendOffset = (offset: number, habitId?: string) => {
      if (!habitId) return;
      const dateKey = formatDateKey(addDays(today, -offset));
      if (!logsByDate[dateKey]) {
        logsByDate[dateKey] = [];
      }
      if (!logsByDate[dateKey].includes(habitId)) {
        logsByDate[dateKey].push(habitId);
      }
    };

    deepWorkOffsets.forEach((offset) => appendOffset(offset, deepWorkId));
    readingOffsets.forEach((offset) => appendOffset(offset, readingId));
    workoutOffsets.forEach((offset) => appendOffset(offset, workoutId));
  }

  return {
    trackedHabits: habits,
    trackedHabitLogsByDate: logsByDate,
    trackedHabitsSeeded: true,
  };
}
