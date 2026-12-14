import React, { useMemo, useState } from 'react';
import {
  ArrowRightCircle,
  BookOpen,
  CalendarPlus,
  Check,
  Code2,
  Flag,
  ListTodo,
  Pencil,
  Plus,
  Rocket,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { CATEGORY_LIST, CATEGORY_STYLES, WEEKLY_SCHEDULE } from '../data/scheduleTemplate';
import { TaskCategory, TaskItem } from '../types/productivity';
import {
  formatRussianDateCompact,
  getWeekdayMon0,
  isTimeSlotActiveNow,
  parseDateKey,
} from '../utils/dateUtils';

interface TaskWorkspaceProps {
  selectedDateKey: string;
  todayKey: string;
  now: Date;
  tasks: TaskItem[];
  onAddTask: (payload: {
    title: string;
    category: TaskCategory;
    timeSlot?: string;
    priority: boolean;
  }) => void;
  onToggleTask: (taskId: string) => void;
  onEditTask: (
    taskId: string,
    updates: { title: string; category: TaskCategory; timeSlot?: string; priority: boolean }
  ) => void;
  onDeleteTask: (taskId: string) => void;
  onLoadTemplate: () => void;
  onMoveUnfinishedToToday: () => void;
}

type StatusFilter = 'all' | 'active' | 'completed';

const CATEGORY_ICONS: Record<TaskCategory, React.FC<{ className?: string }>> = {
  Код: Code2,
  Учеба: BookOpen,
  Проект: Rocket,
  Личное: User,
};

export const TaskWorkspace: React.FC<TaskWorkspaceProps> = ({
  selectedDateKey,
  todayKey,
  now,
  tasks,
  onAddTask,
  onToggleTask,
  onEditTask,
  onDeleteTask,
  onLoadTemplate,
  onMoveUnfinishedToToday,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TaskCategory>('Учеба');
  const [timeSlot, setTimeSlot] = useState('');
  const [priority, setPriority] = useState(false);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<TaskCategory | 'all'>('all');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<TaskCategory>('Учеба');
  const [editTimeSlot, setEditTimeSlot] = useState('');
  const [editPriority, setEditPriority] = useState(false);

  const selectedDate = useMemo(() => parseDateKey(selectedDateKey), [selectedDateKey]);
  const weekdayTemplate = WEEKLY_SCHEDULE[getWeekdayMon0(selectedDate)];
  const isToday = selectedDateKey === todayKey;
  const isPastDay = selectedDateKey < todayKey;

  const unfinishedCount = useMemo(
    () => tasks.filter((t) => !t.completed).length,
    [tasks]
  );
  const completedCount = tasks.length - unfinishedCount;

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (statusFilter === 'active' && t.completed) return false;
      if (statusFilter === 'completed' && !t.completed) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      return true;
    });
  }, [tasks, statusFilter, categoryFilter]);

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAddTask({
      title: trimmed,
      category,
      timeSlot: timeSlot.trim() || undefined,
      priority,
    });
    setTitle('');
    setTimeSlot('');
    setPriority(false);
  };

  const startEdit = (task: TaskItem) => {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditCategory(task.category);
    setEditTimeSlot(task.timeSlot ?? '');
    setEditPriority(task.priority);
  };

  const handleSaveEdit = (e: React.FormEvent, taskId: string) => {
    e.preventDefault();
    const trimmed = editTitle.trim();
    if (!trimmed) return;
    onEditTask(taskId, {
      title: trimmed,
      category: editCategory,
      timeSlot: editTimeSlot.trim() || undefined,
      priority: editPriority,
    });
    setEditingId(null);
  };

  return (
    <section
      id="section-tasks"
      aria-label="Задачи и расписание дня"
      className="overflow-hidden rounded-3xl border border-white/[0.06] bg-[#111216] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]"
    >
      {/* Шапка секции задач */}
      <div className="border-b border-white/5 p-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#181A20] text-[#4D66FF]">
              <ListTodo className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[#F5F5F7]">
                Задачи дня · {formatRussianDateCompact(selectedDate)}
              </h2>
              {weekdayTemplate && (
                <p className="text-xs text-[#8E929B]">{weekdayTemplate.focusSummary}</p>
              )}
            </div>
          </div>

          {/* Сегментированный фильтр статуса */}
          <div
            className="inline-flex items-center gap-1 rounded-full border border-white/[0.06] bg-[#16181D] p-1"
            role="tablist"
            aria-label="Фильтр по статусу"
          >
            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'all'}
              onClick={() => setStatusFilter('all')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                statusFilter === 'all'
                  ? 'bg-[#1736FF] text-[#FFFFFF] shadow-[0_0_18px_rgba(23,54,255,0.35)]'
                  : 'text-[#8E929B] hover:text-[#F5F5F7]'
              }`}
            >
              <span>Все</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  statusFilter === 'all' ? 'text-white/90' : 'text-[#8E929B]'
                }`}
              >
                {tasks.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'active'}
              onClick={() => setStatusFilter('active')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                statusFilter === 'active'
                  ? 'bg-[#1736FF] text-[#FFFFFF] shadow-[0_0_18px_rgba(23,54,255,0.35)]'
                  : 'text-[#8E929B] hover:text-[#F5F5F7]'
              }`}
            >
              <span>Активные</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  statusFilter === 'active' ? 'text-white/90' : 'text-[#8E929B]'
                }`}
              >
                {unfinishedCount}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'completed'}
              onClick={() => setStatusFilter('completed')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                statusFilter === 'completed'
                  ? 'bg-[#1736FF] text-[#FFFFFF] shadow-[0_0_18px_rgba(23,54,255,0.35)]'
                  : 'text-[#8E929B] hover:text-[#F5F5F7]'
              }`}
            >
              <span>Готово</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  statusFilter === 'completed' ? 'text-white/90' : 'text-[#8E929B]'
                }`}
              >
                {completedCount}
              </span>
            </button>
          </div>
        </div>

        {/* Фильтр по категориям и кнопка переноса */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          <div
            className="inline-flex flex-wrap items-center gap-1"
            role="group"
            aria-label="Фильтр по категории"
          >
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === 'all'
                  ? 'bg-[#1736FF]/25 text-[#A8B6FF]'
                  : 'text-[#8E929B] hover:text-[#F5F5F7]'
              }`}
            >
              Все категории
            </button>
            {CATEGORY_LIST.map((cat) => {
              const Icon = CATEGORY_ICONS[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === cat
                      ? `bg-[#1736FF]/25 ${CATEGORY_STYLES[cat].text}`
                      : 'text-[#8E929B] hover:text-[#F5F5F7]'
                  }`}
                >
                  <Icon className="h-3 w-3" aria-hidden="true" />
                  <span>{cat}</span>
                </button>
              );
            })}
          </div>

          {isPastDay && unfinishedCount > 0 && (
            <button
              type="button"
              onClick={onMoveUnfinishedToToday}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#181A20] px-3 py-1 text-xs font-medium text-[#A8B6FF] transition-colors hover:bg-[#1F222A] whitespace-nowrap shrink-0"
            >
              <ArrowRightCircle className="h-3.5 w-3.5 text-[#4D66FF]" aria-hidden="true" />
              <span>Перенести на сегодня ({unfinishedCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Форма добавления новой задачи */}
      <form
        onSubmit={handleSubmitNew}
        className="border-b border-white/5 bg-[#16181D]/50 px-5 py-3.5 sm:px-6"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Добавить задачу или учебный блок..."
            aria-label="Название задачи"
            className="min-h-[40px] min-w-0 flex-1 rounded-full border border-white/[0.06] bg-[#16181D] px-4 py-2 text-sm text-[#F5F5F7] placeholder-[#8E929B] transition-colors focus:border-[#1736FF] focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value)}
              placeholder="19:00 – 20:00"
              aria-label="Временной слот (необязательно)"
              className="min-h-[40px] w-32 rounded-full border border-white/[0.06] bg-[#16181D] px-3.5 py-2 font-mono text-xs text-[#F5F5F7] placeholder-[#8E929B] transition-colors focus:border-[#1736FF] focus:outline-none"
            />

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TaskCategory)}
              aria-label="Категория задачи"
              className="min-h-[40px] rounded-full border border-white/[0.06] bg-[#16181D] px-3.5 py-2 text-xs font-medium text-[#F5F5F7] transition-colors focus:border-[#1736FF] focus:outline-none"
            >
              {CATEGORY_LIST.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setPriority((p) => !p)}
              aria-pressed={priority}
              title="Отметить высокий приоритет"
              className={`inline-flex min-h-[40px] items-center gap-1 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                priority
                  ? 'border-[#4D66FF]/60 bg-[#1736FF]/20 text-[#A8B6FF]'
                  : 'border-white/[0.06] bg-[#16181D] text-[#8E929B] hover:text-[#F5F5F7]'
              }`}
            >
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Приоритет</span>
            </button>

            <button
              type="submit"
              disabled={!title.trim()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#1736FF] px-4 py-2 text-xs font-semibold text-[#FFFFFF] shadow-[0_0_18px_rgba(23,54,255,0.35)] transition-all hover:bg-[#4D66FF] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4D66FF]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Добавить</span>
            </button>
          </div>
        </div>
      </form>

      {/* Список задач с разделителями border-white/5, круглыми чекбоксами и временем справа */}
      {tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <p className="text-sm font-medium text-[#F5F5F7]">
            На этот день задачи ещё не запланированы
          </p>
          <p className="mt-1 max-w-md text-xs text-[#8E929B]">
            Добавьте задачу вручную через форму выше или загрузите готовые блоки расписания для этого дня недели.
          </p>
          <button
            type="button"
            onClick={onLoadTemplate}
            className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#1736FF] px-5 py-2 text-xs font-semibold text-[#FFFFFF] shadow-[0_0_18px_rgba(23,54,255,0.35)] transition-all hover:bg-[#4D66FF]"
          >
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Загрузить шаблон расписания на день</span>
          </button>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm text-[#8E929B]">
            По выбранным фильтрам задачи не найдены.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-white/5">
          {filteredTasks.map((task) => {
            const catStyle = CATEGORY_STYLES[task.category] ?? CATEGORY_STYLES['Личное'];
            const CatIcon = CATEGORY_ICONS[task.category] ?? User;
            const isCurrentSlot =
              isToday && !task.completed && isTimeSlotActiveNow(task.timeSlot, now);

            if (editingId === task.id) {
              return (
                <li key={task.id} className="bg-[#16181D] px-5 py-3.5 sm:px-6">
                  <form
                    onSubmit={(e) => handleSaveEdit(e, task.id)}
                    className="flex flex-col gap-2 sm:flex-row sm:items-center"
                  >
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="min-h-[38px] min-w-0 flex-1 rounded-full border border-[#1736FF] bg-[#111216] px-3.5 py-1 text-sm text-[#F5F5F7] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={editTimeSlot}
                      onChange={(e) => setEditTimeSlot(e.target.value)}
                      placeholder="Время"
                      className="min-h-[38px] w-28 rounded-full border border-white/[0.06] bg-[#111216] px-3 py-1 font-mono text-xs text-[#F5F5F7] focus:border-[#1736FF] focus:outline-none"
                    />
                    <select
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value as TaskCategory)}
                      className="min-h-[38px] rounded-full border border-white/[0.06] bg-[#111216] px-3 py-1 text-xs text-[#F5F5F7] focus:border-[#1736FF] focus:outline-none"
                    >
                      {CATEGORY_LIST.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setEditPriority((p) => !p)}
                      className={`min-h-[38px] rounded-full border px-3 py-1 text-xs ${
                        editPriority
                          ? 'border-[#4D66FF]/60 bg-[#1736FF]/20 text-[#A8B6FF]'
                          : 'border-white/[0.06] text-[#8E929B]'
                      }`}
                    >
                      Важно
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="submit"
                        className="min-h-[38px] rounded-full bg-[#1736FF] px-3.5 py-1 text-xs font-semibold text-[#FFFFFF] shadow-[0_0_18px_rgba(23,54,255,0.35)] transition-all hover:bg-[#4D66FF]"
                      >
                        Сохранить
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-[#8E929B] hover:text-[#F5F5F7]"
                        aria-label="Отменить редактирование"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </form>
                </li>
              );
            }

            return (
              <li
                key={task.id}
                className={`group px-5 py-4 transition-colors hover:bg-[#16181D] sm:px-6 ${
                  isCurrentSlot ? 'bg-[#1736FF]/[0.09]' : ''
                }`}
              >
                <div className="flex items-start gap-3.5">
                  {/* Круглый электрический синий чекбокс */}
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    aria-pressed={task.completed}
                    aria-label={
                      task.completed
                        ? `Снять отметку выполнения: ${task.title}`
                        : `Отметить выполненной: ${task.title}`
                    }
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4D66FF] ${
                      task.completed
                        ? 'bg-[#1736FF] text-[#FFFFFF] shadow-[0_0_12px_rgba(23,54,255,0.4)] hover:bg-[#4D66FF]'
                        : 'border border-white/20 bg-transparent hover:border-[#4D66FF]'
                    }`}
                  >
                    {task.completed && <Check className="h-3.5 w-3.5 stroke-[2.75]" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    {/* Основная строка: название слева, время справа в приглушённом сером */}
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={`text-sm font-medium leading-snug transition-colors ${
                          task.completed
                            ? 'text-[#8E929B] line-through'
                            : 'text-[#F5F5F7]'
                        }`}
                      >
                        {task.title}
                      </span>

                      {task.timeSlot && (
                        <time className="shrink-0 pt-0.5 text-right font-mono text-xs text-[#8E929B] tabular-nums whitespace-nowrap">
                          {task.timeSlot}
                        </time>
                      )}
                    </div>

                    {/* Вторая строка: чистые метаданные без рамок + действия */}
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium ${catStyle.text}`}
                        >
                          <CatIcon className="h-3 w-3" aria-hidden="true" />
                          {task.category}
                        </span>

                        {task.priority && (
                          <>
                            <span aria-hidden="true" className="text-[#8E929B]/50">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A8B6FF]">
                              <Flag className="h-3 w-3 text-[#4D66FF]" aria-hidden="true" />
                              <span>Важно</span>
                            </span>
                          </>
                        )}

                        {isCurrentSlot && (
                          <>
                            <span aria-hidden="true" className="text-[#8E929B]/50">
                              ·
                            </span>
                            <span className="font-mono text-[11px] font-medium text-[#8FA2FF]">
                              Сейчас по графику
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1 opacity-75 transition-opacity group-hover:opacity-100 focus-within:opacity-100 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(task)}
                          aria-label={`Редактировать задачу: ${task.title}`}
                          className="flex h-7 w-7 items-center justify-center rounded-full text-[#8E929B] transition-colors hover:bg-white/[0.06] hover:text-[#8FA2FF]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label={`Удалить задачу: ${task.title}`}
                          className="flex h-7 w-7 items-center justify-center rounded-full text-[#8E929B] transition-colors hover:bg-[#F87171]/15 hover:text-[#F87171]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
