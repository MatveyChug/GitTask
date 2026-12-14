import { HabitDefinition, TaskCategory, WeekdayTemplate } from '../types/productivity';

export const CATEGORY_LIST: TaskCategory[] = ['Код', 'Учеба', 'Проект', 'Личное'];

export const CATEGORY_STYLES: Record<
  TaskCategory,
  {
    text: string;
    bg: string;
    dot: string;
    border: string;
  }
> = {
  Код: {
    text: 'text-[#8FA2FF]',
    bg: 'bg-[#1736FF]/20',
    dot: 'bg-[#4D66FF]',
    border: 'border-[#4D66FF]/35',
  },
  Учеба: {
    text: 'text-[#A8B6FF]',
    bg: 'bg-[#1736FF]/25',
    dot: 'bg-[#8FA2FF]',
    border: 'border-[#1736FF]/40',
  },
  Проект: {
    text: 'text-[#FDBA74]',
    bg: 'bg-[#F97316]/15',
    dot: 'bg-[#F97316]',
    border: 'border-[#F97316]/35',
  },
  Личное: {
    text: 'text-[#8E929B]',
    bg: 'bg-white/[0.06]',
    dot: 'bg-[#8E929B]',
    border: 'border-white/[0.08]',
  },
};

const WEEKDAY_WORK_BLOCKS = [
  { timeSlot: '08:00 – 08:45', title: 'Утренняя рутина, завтрак и план на день', category: 'Личное' as TaskCategory },
  {
    timeSlot: '09:00 – 11:00',
    title: 'Глубокая работа: ключевая задача дня',
    category: 'Код' as TaskCategory,
    priority: true,
  },
  { timeSlot: '11:00 – 11:30', title: 'Перерыв, разминка, отдых от экрана', category: 'Личное' as TaskCategory },
  {
    timeSlot: '11:30 – 13:30',
    title: 'Основной проект: разработка и задачи',
    category: 'Проект' as TaskCategory,
    priority: true,
  },
  { timeSlot: '13:30 – 14:30', title: 'Обед и прогулка', category: 'Личное' as TaskCategory },
  { timeSlot: '14:30 – 16:30', title: 'Обучение, чтение и практика', category: 'Учеба' as TaskCategory },
  { timeSlot: '17:00 – 18:00', title: 'Тренировка / физическая активность', category: 'Личное' as TaskCategory },
  { timeSlot: '18:30 – 21:30', title: 'Личное время, хобби и итоги дня', category: 'Личное' as TaskCategory },
];

// Индекс 0 = Понедельник ... 6 = Воскресенье
export const WEEKLY_SCHEDULE: WeekdayTemplate[] = [
  {
    weekdayIndex: 0,
    dayName: 'Понедельник',
    focusSummary: 'Планирование недели и глубокая работа',
    blocks: [
      ...WEEKDAY_WORK_BLOCKS.slice(0, 1),
      {
        timeSlot: '09:00 – 11:00',
        title: 'Стратегия недели и глубокая работа',
        category: 'Код',
        priority: true,
      },
      ...WEEKDAY_WORK_BLOCKS.slice(2),
    ],
  },
  {
    weekdayIndex: 1,
    dayName: 'Вторник',
    focusSummary: 'Фокус на проекте и обучении',
    blocks: WEEKDAY_WORK_BLOCKS.map((b) => ({ ...b })),
  },
  {
    weekdayIndex: 2,
    dayName: 'Среда',
    focusSummary: 'Середина недели: код и практика',
    blocks: WEEKDAY_WORK_BLOCKS.map((b) => ({ ...b })),
  },
  {
    weekdayIndex: 3,
    dayName: 'Четверг',
    focusSummary: 'Прогресс по пет-проекту и разбор задач',
    blocks: WEEKDAY_WORK_BLOCKS.map((b) => ({ ...b })),
  },
  {
    weekdayIndex: 4,
    dayName: 'Пятница',
    focusSummary: 'Закрытие задач недели и ревью',
    blocks: [
      ...WEEKDAY_WORK_BLOCKS.slice(0, 5),
      {
        timeSlot: '14:30 – 16:30',
        title: 'Подведение итогов недели и рефакторинг',
        category: 'Проект',
      },
      ...WEEKDAY_WORK_BLOCKS.slice(6),
    ],
  },
  {
    weekdayIndex: 5,
    dayName: 'Суббота',
    focusSummary: 'Спокойный ритм: пет-проект и чтение',
    blocks: [
      { timeSlot: '09:00 – 10:00', title: 'Неспешное утро и завтрак', category: 'Личное' },
      {
        timeSlot: '10:30 – 13:00',
        title: 'Пет-проект и эксперименты с новыми технологиями',
        category: 'Проект',
        priority: true,
      },
      { timeSlot: '13:00 – 14:30', title: 'Обед и прогулка на свежем воздухе', category: 'Личное' },
      { timeSlot: '15:00 – 16:30', title: 'Чтение книги или профильных статей', category: 'Учеба' },
      { timeSlot: '17:00 – 22:30', title: 'Отдых, встречи, восстановление сил', category: 'Личное' },
    ],
  },
  {
    weekdayIndex: 6,
    dayName: 'Воскресенье',
    focusSummary: 'Перезагрузка и подготовка к новой неделе',
    blocks: [
      { timeSlot: 'До 10:30', title: 'Спокойный подъём и утренний отдых', category: 'Личное' },
      { timeSlot: '11:30 – 13:00', title: 'Чтение, заметки и личное обучение', category: 'Учеба' },
      { timeSlot: '13:30 – 15:00', title: 'Прогулка и тренировка', category: 'Личное' },
      {
        timeSlot: '17:00 – 18:00',
        title: 'Лёгкий обзор целей на следующую неделю',
        category: 'Проект',
        priority: true,
      },
      { timeSlot: '18:00 – 22:30', title: 'Полноценный вечерний отдых', category: 'Личное' },
    ],
  },
];

export const STARTER_HABITS: HabitDefinition[] = [
  { id: 'habit-deep-work', title: 'Глубокая работа (2ч)', createdAt: 1 },
  { id: 'habit-reading', title: 'Чтение (30 мин)', createdAt: 2 },
  { id: 'habit-workout', title: 'Тренировка / прогулка', createdAt: 3 },
  { id: 'habit-plan', title: 'План на завтра', createdAt: 4 },
];
