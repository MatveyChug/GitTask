export const RUSSIAN_MONTHS_SHORT = [
  'Янв',
  'Фев',
  'Мар',
  'Апр',
  'Май',
  'Июн',
  'Июл',
  'Авг',
  'Сен',
  'Окт',
  'Ноя',
  'Дек',
];

export const RUSSIAN_MONTHS_GENITIVE = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

export const RUSSIAN_WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export const RUSSIAN_WEEKDAYS_SINGLE = ['П', 'В', 'С', 'Ч', 'П', 'С', 'В'];

export const RUSSIAN_WEEKDAYS_FULL = [
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
  'Воскресенье',
];

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** 0 = Понедельник ... 6 = Воскресенье */
export function getWeekdayMon0(date: Date): number {
  return (date.getDay() + 6) % 7;
}

export function formatRussianDateLong(date: Date): string {
  const day = date.getDate();
  const month = RUSSIAN_MONTHS_GENITIVE[date.getMonth()];
  const year = date.getFullYear();
  const weekday = RUSSIAN_WEEKDAYS_FULL[getWeekdayMon0(date)].toLowerCase();
  return `${day} ${month} ${year} г., ${weekday}`;
}

export function formatRussianDateCompact(date: Date): string {
  const day = date.getDate();
  const month = RUSSIAN_MONTHS_GENITIVE[date.getMonth()];
  const weekday = RUSSIAN_WEEKDAYS_FULL[getWeekdayMon0(date)];
  return `${weekday}, ${day} ${month}`;
}

export function formatRussianDateShort(date: Date): string {
  const day = date.getDate();
  const month = RUSSIAN_MONTHS_SHORT[date.getMonth()].toLowerCase();
  const weekday = RUSSIAN_WEEKDAYS_SHORT[getWeekdayMon0(date)].toLowerCase();
  return `${day} ${month}, ${weekday}`;
}

export function formatRussianRangeDate(date: Date): string {
  const month = RUSSIAN_MONTHS_SHORT[date.getMonth()];
  const day = date.getDate();
  const year = date.getFullYear();
  return `${month} ${day}, ${year}`;
}

export function formatLiveClock(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export interface HeatmapWeekColumn {
  weekIndex: number;
  days: Date[];
  monthLabel?: string;
}

/**
 * Строит сетку из N недель (понедельник–воскресенье),
 * смещённую на offsetWeeks назад от недели, содержащей today.
 */
export function buildWeekGrid(
  today: Date,
  weeksCount = 12,
  offsetWeeks = 0
): HeatmapWeekColumn[] {
  const cleanToday = startOfLocalDay(today);
  const currentWeekMonday = addDays(cleanToday, -getWeekdayMon0(cleanToday));
  const endMonday = addDays(currentWeekMonday, -offsetWeeks * 7);
  const startMonday = addDays(endMonday, -(weeksCount - 1) * 7);

  const columns: HeatmapWeekColumn[] = [];
  let lastLabeledCol = -10;

  for (let weekIndex = 0; weekIndex < weeksCount; weekIndex++) {
    const days: Date[] = [];
    for (let row = 0; row < 7; row++) {
      days.push(addDays(startMonday, weekIndex * 7 + row));
    }

    let monthLabel: string | undefined;
    const firstOfMonth = days.find((d) => d.getDate() === 1);

    if (firstOfMonth) {
      if (weekIndex - lastLabeledCol >= 2) {
        monthLabel = RUSSIAN_MONTHS_SHORT[firstOfMonth.getMonth()];
        lastLabeledCol = weekIndex;
      }
    } else if (weekIndex === 0) {
      monthLabel = RUSSIAN_MONTHS_SHORT[days[0].getMonth()];
      lastLabeledCol = 0;
    }

    columns.push({ weekIndex, days, monthLabel });
  }

  return columns;
}

export function build53WeekGrid(today: Date): HeatmapWeekColumn[] {
  return buildWeekGrid(today, 53);
}

export function parseTimeSlotRange(
  timeSlot: string | undefined
): { startMin: number; endMin: number } | null {
  if (!timeSlot) return null;

  const rangeMatch = timeSlot.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
  if (rangeMatch) {
    return {
      startMin: Number(rangeMatch[1]) * 60 + Number(rangeMatch[2]),
      endMin: Number(rangeMatch[3]) * 60 + Number(rangeMatch[4]),
    };
  }

  const untilMatch = timeSlot.match(/До\s+(\d{1,2}):(\d{2})/i);
  if (untilMatch) {
    return {
      startMin: 0,
      endMin: Number(untilMatch[1]) * 60 + Number(untilMatch[2]),
    };
  }

  return null;
}

/**
 * Проверяет, попадает ли текущее время (в минутах с полуночи)
 * в интервал вида "14:30 – 16:00" или "До 10:30".
 */
export function isTimeSlotActiveNow(timeSlot: string | undefined, now: Date): boolean {
  const range = parseTimeSlotRange(timeSlot);
  if (!range) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return nowMinutes >= range.startMin && nowMinutes < range.endMin;
}
