import React, { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, NotebookPen, Pencil, X } from 'lucide-react';
import { TrackedHabit } from '../types/productivity';
import {
  formatDateKey,
  formatRussianDateCompact,
  formatRussianDateLong,
  HeatmapWeekColumn,
  parseDateKey,
} from '../utils/dateUtils';
import { HABIT_COLOR_THEMES } from '../utils/habitKitImport';
import { HabitIcon } from './HabitIcon';

interface HabitTrackerCardProps {
  habit: TrackedHabit;
  completedDates: Set<string>;
  columns: HeatmapWeekColumn[];
  todayKey: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onToggleDate: (habitId: string, dateKey: string) => void;
  onEdit: (habit: TrackedHabit) => void;
  onOpenNotes: (habit: TrackedHabit) => void;
  onMove: (habitId: string, direction: 'up' | 'down') => void;
}

interface TooltipState {
  date: Date;
  dateKey: string;
  completed: boolean;
  x: number;
  y: number;
}

export const HabitTrackerCard: React.FC<HabitTrackerCardProps> = ({
  habit,
  completedDates,
  columns,
  todayKey,
  canMoveUp,
  canMoveDown,
  onToggleDate,
  onEdit,
  onOpenNotes,
  onMove,
}) => {
  const cardRef = useRef<HTMLElement | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [selectedCellKey, setSelectedCellKey] = useState<string | null>(null);

  const theme = HABIT_COLOR_THEMES[habit.color] ?? HABIT_COLOR_THEMES.emerald;
  const isDoneToday = completedDates.has(todayKey);
  const weeksCount = columns.length;
  const useFluidGrid = weeksCount <= 28;

  const totalCompletedCount = completedDates.size;
  const notesCount = habit.notes?.length ?? 0;

  const selectedDateObj = useMemo(
    () => (selectedCellKey ? parseDateKey(selectedCellKey) : null),
    [selectedCellKey]
  );

  const handleCellEnter = (
    e: React.MouseEvent<HTMLButtonElement>,
    date: Date,
    dateKey: string,
    completed: boolean
  ) => {
    const card = cardRef.current;
    if (!card) return;
    const cellRect = e.currentTarget.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const rawX = cellRect.left - cardRect.left + cellRect.width / 2;
    const clampedX = Math.max(105, Math.min(cardRect.width - 105, rawX));
    const y = cellRect.top - cardRect.top - 8;

    setTooltip({ date, dateKey, completed, x: clampedX, y });
  };

  const handleCellClick = (dateKey: string) => {
    if (dateKey > todayKey) return;
    if (selectedCellKey === dateKey) {
      onToggleDate(habit.id, dateKey);
      return;
    }
    setSelectedCellKey(dateKey);
  };

  return (
    <article
      ref={cardRef}
      style={{
        background: theme.cardBackground,
        borderColor: theme.cardBorder,
      }}
      className="group relative flex flex-col rounded-[24px] border p-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] transition-colors sm:p-5"
    >
      {/* Шапка карточки: иконка слева, название/описание по центру, чекбокс дня справа */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <button
            type="button"
            onClick={() => onEdit(habit)}
            title="Настроить привычку"
            aria-label={`Настроить привычку: ${habit.name}`}
            style={{ backgroundColor: theme.iconBg }}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border border-white/[0.06] transition-transform hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
          >
            <HabitIcon icon={habit.icon} className="h-5 w-5" color={theme.accent} />
          </button>

          <button
            type="button"
            onClick={() => onEdit(habit)}
            className="min-w-0 flex-1 text-left focus-visible:outline-none"
          >
            <div className="flex items-center gap-2">
              <h3 className="truncate text-[15px] font-bold tracking-tight text-[#F5F5F7] transition-colors group-hover:text-white">
                {habit.name}
              </h3>
              {habit.archived && (
                <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[10px] font-medium text-[#8E929B]">
                  Архив
                </span>
              )}
            </div>
            {habit.description ? (
              <p className="mt-0.5 truncate text-xs text-[#8E929B]">
                {habit.description}
              </p>
            ) : (
              <p className="mt-0.5 font-mono text-[11px] text-[#8E929B]/75 tabular-nums">
                Отметок: {totalCompletedCount}
              </p>
            )}
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* Кнопки сортировки и редактирования */}
          <div className="flex items-center gap-0.5 opacity-80 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
            {canMoveUp && (
              <button
                type="button"
                onClick={() => onMove(habit.id, 'up')}
                title="Переместить выше"
                aria-label={`Переместить привычку «${habit.name}» выше`}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-[#8E929B] transition-colors hover:bg-white/[0.06] hover:text-[#F5F5F7]"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
            )}
            {canMoveDown && (
              <button
                type="button"
                onClick={() => onMove(habit.id, 'down')}
                title="Переместить ниже"
                aria-label={`Переместить привычку «${habit.name}» ниже`}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-[#8E929B] transition-colors hover:bg-white/[0.06] hover:text-[#F5F5F7]"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onEdit(habit)}
              title="Редактировать"
              aria-label={`Редактировать привычку «${habit.name}»`}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-[#8E929B] transition-colors hover:bg-white/[0.06] hover:text-[#F5F5F7]"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Кнопка заметок и документации по привычке */}
          <button
            type="button"
            onClick={() => onOpenNotes(habit)}
            title={
              notesCount > 0
                ? `Заметки и логи (${notesCount})`
                : 'Открыть заметки по привычке'
            }
            aria-label={`Заметки по привычке «${habit.name}»${
              notesCount > 0 ? `: ${notesCount}` : ''
            }`}
            style={
              notesCount > 0
                ? { borderColor: theme.cardBorder, backgroundColor: theme.iconBg }
                : undefined
            }
            className={`inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-[14px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
              notesCount > 0
                ? 'px-3 text-[#F5F5F7] hover:brightness-110'
                : 'w-11 border-white/[0.08] bg-white/[0.03] text-[#8E929B] hover:border-white/20 hover:bg-white/[0.07] hover:text-[#F5F5F7]'
            }`}
          >
            <NotebookPen
              className="h-4 w-4 shrink-0"
              style={notesCount > 0 ? { color: theme.accent } : undefined}
              aria-hidden="true"
            />
            {notesCount > 0 && (
              <span className="font-mono text-xs font-semibold tabular-nums">
                {notesCount}
              </span>
            )}
          </button>

          {/* Кнопка-чекбокс выполнения за сегодня */}
          <button
            type="button"
            onClick={() => onToggleDate(habit.id, todayKey)}
            aria-pressed={isDoneToday}
            aria-label={
              isDoneToday
                ? `Снять отметку за сегодня: ${habit.name}`
                : `Отметить выполнение за сегодня: ${habit.name}`
            }
            title={isDoneToday ? 'Выполнено сегодня (нажмите, чтобы снять)' : 'Отметить за сегодня'}
            style={
              isDoneToday
                ? {
                    backgroundColor: theme.checkboxActiveBg,
                    borderColor: theme.checkboxActiveBorder,
                    boxShadow: `0 0 18px ${theme.glow}`,
                  }
                : undefined
            }
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
              isDoneToday
                ? 'text-[#0B0C0E]'
                : 'border-white/[0.1] bg-white/[0.04] text-[#8E929B] hover:border-white/25 hover:bg-white/[0.08] hover:text-[#F5F5F7]'
            }`}
          >
            <Check className="h-5 w-5 stroke-[2.5]" />
          </button>
        </div>
      </div>

      {/* Сетка активности (7 строк: Пн–Вс, столбцы: недели) */}
      <div className={`mt-4 ${useFluidGrid ? '' : 'overflow-x-auto pb-1'}`}>
        <div className={useFluidGrid ? 'w-full' : 'w-max'}>
          <div
            className="grid gap-[4px] sm:gap-[5px]"
            style={{
              gridTemplateColumns: useFluidGrid
                ? `repeat(${weeksCount}, minmax(0, 1fr))`
                : `repeat(${weeksCount}, 13px)`,
            }}
          >
            {columns.map((col) => (
              <div key={`col-${col.weekIndex}`} className="grid grid-rows-7 gap-[4px] sm:gap-[5px]">
                {col.days.map((day) => {
                  const dateKey = formatDateKey(day);
                  const isFuture = dateKey > todayKey;
                  const isToday = dateKey === todayKey;
                  const isCompleted = completedDates.has(dateKey);
                  const isSelected = selectedCellKey === dateKey;

                  return (
                    <button
                      key={dateKey}
                      type="button"
                      disabled={isFuture}
                      onClick={() => handleCellClick(dateKey)}
                      onMouseEnter={(e) => {
                        if (!isFuture) handleCellEnter(e, day, dateKey, isCompleted);
                      }}
                      onMouseLeave={() => setTooltip(null)}
                      onFocus={(e) => {
                        if (!isFuture) {
                          handleCellEnter(
                            e as unknown as React.MouseEvent<HTMLButtonElement>,
                            day,
                            dateKey,
                            isCompleted
                          );
                        }
                      }}
                      onBlur={() => setTooltip(null)}
                      aria-label={`${habit.name} — ${formatRussianDateLong(day)}: ${
                        isCompleted ? 'выполнено' : 'не отмечено'
                      }`}
                      aria-pressed={isCompleted}
                      style={{
                        backgroundColor: isCompleted ? theme.accent : theme.emptyCellBg,
                      }}
                      className={`aspect-square w-full rounded-[4px] transition-transform duration-150 focus-visible:outline-none ${
                        isFuture
                          ? 'cursor-default opacity-35'
                          : 'cursor-pointer hover:scale-110'
                      } ${
                        isSelected
                          ? 'z-10 ring-2 ring-white ring-offset-1 ring-offset-[#121316]'
                          : isToday && !isCompleted
                            ? 'ring-1 ring-white/25'
                            : ''
                      }`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Интерактивная строка выбранного дня для просмотра даты и переключения задним числом */}
      {selectedCellKey && selectedDateObj && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#0C0D10]/85 px-3 py-2 text-xs">
          <div className="flex items-center gap-2">
            <span
              style={{
                backgroundColor: completedDates.has(selectedCellKey)
                  ? theme.accent
                  : theme.emptyCellBg,
              }}
              className="inline-block h-2.5 w-2.5 rounded-[3px]"
            />
            <span className="font-medium text-[#F5F5F7]">
              {formatRussianDateCompact(selectedDateObj)}
            </span>
            <span className="text-[#8E929B]">
              {selectedDateObj.getFullYear()} ·{' '}
              {completedDates.has(selectedCellKey) ? 'Выполнено' : 'Нет отметки'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleDate(habit.id, selectedCellKey)}
              style={
                completedDates.has(selectedCellKey)
                  ? undefined
                  : { backgroundColor: theme.accent, color: '#0B0C0E' }
              }
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-opacity hover:opacity-90 ${
                completedDates.has(selectedCellKey)
                  ? 'border border-white/15 bg-white/[0.06] text-[#F5F5F7]'
                  : ''
              }`}
            >
              {completedDates.has(selectedCellKey) ? 'Снять отметку' : 'Отметить'}
            </button>
            <button
              type="button"
              onClick={() => setSelectedCellKey(null)}
              aria-label="Скрыть панель даты"
              className="flex h-6 w-6 items-center justify-center rounded-full text-[#8E929B] hover:bg-white/[0.08] hover:text-[#F5F5F7]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Всплывающая подсказка при наведении */}
      {tooltip && (
        <div
          role="tooltip"
          style={{ left: `${tooltip.x}px`, top: `${tooltip.y}px` }}
          className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-full rounded-2xl border border-white/10 bg-[#121316]/95 px-3 py-2 shadow-2xl backdrop-blur-sm"
        >
          <p className="whitespace-nowrap text-[11px] font-semibold text-[#F5F5F7]">
            {formatRussianDateLong(tooltip.date)}
          </p>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
            <span
              style={{
                backgroundColor: tooltip.completed ? theme.accent : theme.emptyCellBg,
              }}
              className="inline-block h-2 w-2 rounded-full"
            />
            <span style={{ color: tooltip.completed ? theme.accentSoft : '#8E929B' }}>
              {tooltip.completed ? 'Выполнено' : 'Не отмечено'}
            </span>
            <span className="text-[#8E929B]/70">· клик для выбора</span>
          </div>
        </div>
      )}
    </article>
  );
};
