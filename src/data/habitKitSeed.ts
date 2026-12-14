export interface HabitKitRawHabit {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  color: string;
  archived?: boolean;
  orderIndex?: number;
  createdAt: string;
}

export interface HabitKitRawCompletion {
  id: string;
  date: string;
  habitId: string;
  timezoneOffsetInMinutes: number;
  amountOfCompletions: number;
  note?: string | null;
  capturedAt?: string;
}

export interface HabitKitExportPayload {
  formatVersion?: number;
  habits: HabitKitRawHabit[];
  completions: HabitKitRawCompletion[];
}

export const HABITKIT_SEED_EXPORT: HabitKitExportPayload = {
  formatVersion: 2,
  habits: [
    {
      id: 'demo-habit-deep-work',
      name: 'Глубокая работа 2ч',
      description: 'Фокусная сессия без отвлечений',
      icon: 'code',
      color: 'sky',
      archived: false,
      orderIndex: 0,
      createdAt: '2026-01-01T09:00:00.000Z',
    },
    {
      id: 'demo-habit-reading',
      name: 'Чтение 30 мин',
      description: 'Книги, статьи и документация',
      icon: 'book',
      color: 'emerald',
      archived: false,
      orderIndex: 1,
      createdAt: '2026-01-01T09:01:00.000Z',
    },
    {
      id: 'demo-habit-workout',
      name: 'Тренировка',
      description: 'Силовая, пробежка или активная прогулка',
      icon: 'dumbbell',
      color: 'orange',
      archived: false,
      orderIndex: 2,
      createdAt: '2026-01-01T09:02:00.000Z',
    },
  ],
  completions: [],
};
