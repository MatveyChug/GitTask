export type TaskCategory = 'Код' | 'Учеба' | 'Проект' | 'Личное';

export interface TaskItem {
  id: string;
  title: string;
  category: TaskCategory;
  timeSlot?: string;
  priority: boolean;
  completed: boolean;
  createdAt: number;
}

export interface HabitDefinition {
  id: string;
  title: string;
  createdAt: number;
}

export interface ScheduleBlockTemplate {
  timeSlot: string;
  title: string;
  category: TaskCategory;
  priority?: boolean;
}

export interface WeekdayTemplate {
  weekdayIndex: number; // 0 = Понедельник ... 6 = Воскресенье
  dayName: string;
  focusSummary: string;
  blocks: ScheduleBlockTemplate[];
}

export type HabitColorKey =
  | 'orange'
  | 'red'
  | 'sky'
  | 'emerald'
  | 'purple'
  | 'amber'
  | 'pink'
  | 'indigo';

export type HabitIconKey =
  | 'brain'
  | 'book'
  | 'code'
  | 'laptopMobile'
  | 'target'
  | 'flame'
  | 'dumbbell'
  | 'sparkles'
  | 'music'
  | 'pen'
  | 'heart'
  | 'terminal';

export interface HabitNoteItem {
  id: string;
  text: string;
  date: string; // YYYY-MM-DD
  createdAt: string; // ISO timestamp
}

export interface TrackedHabit {
  id: string;
  name: string;
  description?: string | null;
  icon: HabitIconKey;
  color: HabitColorKey;
  archived: boolean;
  orderIndex: number;
  createdAt: string;
  notes?: HabitNoteItem[];
}

export type CountdownColorKey =
  | 'orange'
  | 'blue'
  | 'red'
  | 'indigo'
  | 'emerald'
  | 'purple';

export interface CountdownItem {
  id: string;
  title: string;
  targetDate: string; // YYYY-MM-DD
  startDate: string; // YYYY-MM-DD
  color: CountdownColorKey;
  createdAt: number;
}

export interface QuickLinkEntry {
  id: string;
  title: string;
  url: string;
  accentColor?: string;
  createdAt: number;
}

export interface WeatherLocationConfig {
  mode: 'auto' | 'custom';
  city: string;
  lat: number;
  lon: number;
}

export type CurrencyTicker = 'USD' | 'EUR' | 'CNY' | 'GBP' | 'BTC' | 'TON';

export interface ProductivitySettings {
  currencies?: CurrencyTicker[];
}

export interface ProductivityStore {
  version: number;
  tasksByDate: Record<string, TaskItem[]>;
  habits: HabitDefinition[];
  habitLogsByDate: Record<string, string[]>;
  notesByDate: Record<string, string>;
  trackedHabits?: TrackedHabit[];
  trackedHabitLogsByDate?: Record<string, string[]>;
  trackedHabitsSeeded?: boolean;
  countdowns?: CountdownItem[];
  countdownsSeeded?: boolean;
  quickLinks?: QuickLinkEntry[];
  quickLinksSeeded?: boolean;
  weatherLocation?: WeatherLocationConfig;
  onboardingCompleted?: boolean;
  weeklySchedule?: WeekdayTemplate[];
  settings?: ProductivitySettings;
}

export type IntensityLevel = 0 | 1 | 2 | 3 | 4;

export interface DayActivityStats {
  dateKey: string;
  date: Date;
  completedTasks: number;
  totalTasks: number;
  completedHabits: number;
  totalHabits: number;
  completedCount: number;
  totalPlanned: number;
  percentage: number;
  level: IntensityLevel;
  isToday: boolean;
  isFuture: boolean;
}

export interface WeatherForecastDay {
  dayLabel: string;
  tempC: number;
  weatherCode: number;
}

export interface WeatherHourlyPoint {
  timeLabel: string;
  tempC: number;
}

export interface HeaderWeatherInfo {
  city: string;
  tempC: number;
  feelsLikeC?: number;
  windSpeedMs?: number;
  weatherCode: number;
  condition: string;
  hourlyTemps?: WeatherHourlyPoint[];
  forecast?: WeatherForecastDay[];
}

export type CurrencyTrend = 'up' | 'down' | 'neutral';

export interface CurrencyRateEntry {
  code: CurrencyTicker;
  label: string;
  symbol: string;
  valueRub: number;
  valueUsd?: number;
  deltaRub?: number;
  changePct?: number;
  trend: CurrencyTrend;
  history: number[];
  isCrypto?: boolean;
}

export interface HeaderRatesInfo {
  usd: number;
  eur: number;
  usdDelta?: number;
  eurDelta?: number;
  usdChangePct?: number;
  eurChangePct?: number;
  usdTrend: CurrencyTrend;
  eurTrend: CurrencyTrend;
  usdHistory?: number[];
  eurHistory?: number[];
  items?: Partial<Record<CurrencyTicker, CurrencyRateEntry>>;
}

export interface HeaderWidgetsData {
  weather: HeaderWeatherInfo | null;
  rates: HeaderRatesInfo | null;
  updatedAt: number;
}

export interface KpiStats {
  currentStreak: number;
  longestStreak: number;
  yearlyCompleted: number;
  todayPercentage: number;
  todayCompleted: number;
  todayTotal: number;
  recent7Completed: number[];
  recent7Percentages: number[];
  recent7TasksOnly: number[];
}
