import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
  Upload,
} from 'lucide-react';
import { TrackedHabit } from '../types/productivity';
import {
  buildWeekGrid,
  formatRussianRangeDate,
} from '../utils/dateUtils';
import { HabitEditorModal, HabitFormValues } from './HabitEditorModal';
import { HabitNotesModal } from './HabitNotesModal';
import { HabitTrackerCard } from './HabitTrackerCard';

interface HabitsTrackerViewProps {
  today: Date;
  todayKey: string;
  habits: TrackedHabit[];
  logsByDate: Record<string, string[]>;
  onToggleDate: (habitId: string, dateKey: string) => void;
  onCreateHabit: (values: HabitFormValues) => void;
  onUpdateHabit: (habitId: string, values: HabitFormValues) => void;
  onToggleArchive: (habitId: string) => void;
  onDeleteHabit: (habitId: string) => void;
  onMoveHabit: (habitId: string, direction: 'up' | 'down') => void;
  onImportHabitKitFile: (file: File) => void;
  onAddHabitNote: (habitId: string, payload: { text: string; date: string }) => void;
  onUpdateHabitNote: (
    habitId: string,
    noteId: string,
    updates: { text: string; date: string }
  ) => void;
  onDeleteHabitNote: (habitId: string, noteId: string) => void;
}

type TrackerHorizon = 21 | 26 | 53;

const HORIZON_OPTIONS: { weeks: TrackerHorizon; label: string }[] = [
  { weeks: 21, label: '21 нед.' },
  { weeks: 26, label: '26 нед.' },
  { weeks: 53, label: '53 нед.' },
];

export const HabitsTrackerView: React.FC<HabitsTrackerViewProps> = ({
  today,
  todayKey,
  habits,
  logsByDate,
  onToggleDate,
  onCreateHabit,
  onUpdateHabit,
  onToggleArchive,
  onDeleteHabit,
  onMoveHabit,
  onImportHabitKitFile,
  onAddHabitNote,
  onUpdateHabitNote,
  onDeleteHabitNote,
}) => {
  const [weeksCount, setWeeksCount] = useState<TrackerHorizon>(21);
  const [offsetWeeks, setOffsetWeeks] = useState<number>(0);
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<TrackedHabit | null>(null);
  const [notesHabitId, setNotesHabitId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const notesHabit = useMemo(
    () => (notesHabitId ? habits.find((h) => h.id === notesHabitId) ?? null : null),
    [habits, notesHabitId]
  );

  const columns = useMemo(
    () => buildWeekGrid(today, weeksCount, offsetWeeks),
    [today, weeksCount, offsetWeeks]
  );

  const rangeLabel = useMemo(() => {
    const firstDay = columns[0]?.days[0] ?? today;
    const lastCol = columns[columns.length - 1];
    const lastDay = lastCol?.days[lastCol.days.length - 1] ?? today;
    return `${formatRussianRangeDate(firstDay)} — ${formatRussianRangeDate(lastDay)}`;
  }, [columns, today]);

  const completedDatesByHabit = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const habit of habits) {
      map.set(habit.id, new Set<string>());
    }
    for (const [dateKey, ids] of Object.entries(logsByDate)) {
      for (const id of ids) {
        let set = map.get(id);
        if (!set) {
          set = new Set<string>();
          map.set(id, set);
        }
        set.add(dateKey);
      }
    }
    return map;
  }, [habits, logsByDate]);

  const sortedHabits = useMemo(
    () => habits.slice().sort((a, b) => a.orderIndex - b.orderIndex),
    [habits]
  );

  const activeHabits = useMemo(
    () => sortedHabits.filter((h) => !h.archived),
    [sortedHabits]
  );

  const archivedHabits = useMemo(
    () => sortedHabits.filter((h) => h.archived),
    [sortedHabits]
  );

  const visibleHabits = showArchived ? archivedHabits : activeHabits;

  const todayDoneCount = useMemo(() => {
    const todayIds = new Set(logsByDate[todayKey] ?? []);
    return activeHabits.filter((h) => todayIds.has(h.id)).length;
  }, [activeHabits, logsByDate, todayKey]);

  const handleOpenCreate = () => {
    setEditingHabit(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (habit: TrackedHabit) => {
    setEditingHabit(habit);
    setModalOpen(true);
  };

  const handleModalSave = (values: HabitFormValues) => {
    if (editingHabit) {
      onUpdateHabit(editingHabit.id, values);
    } else {
      onCreateHabit(values);
    }
  };

  const handleImportChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportHabitKitFile(file);
    }
    e.target.value = '';
  };

  return (
    <section aria-label="Трекер привычек" className="space-y-4 lg:space-y-5">
      {/* Верхняя панель управления */}
      <div className="flex flex-col gap-3 rounded-3xl border border-white/[0.06] bg-[#111216] p-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-[#F5F5F7]">
                Трекер привычек
              </h1>
              <span className="rounded-full border border-white/[0.08] bg-[#181A20] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#8E929B] tabular-nums">
                {todayDoneCount} / {activeHabits.length} сегодня
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#8E929B]">
              Отмечайте прогресс по направлениям и редактируйте историю по клику на ячейку
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {archivedHabits.length > 0 && (
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors ${
                  showArchived
                    ? 'border-white/25 bg-white/[0.08] text-[#F5F5F7]'
                    : 'border-white/[0.06] bg-[#181A20] text-[#8E929B] hover:text-[#F5F5F7]'
                }`}
              >
                <Archive className="h-3.5 w-3.5" />
                <span>Архив ({archivedHabits.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Импортировать JSON из HabitKit"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/[0.06] bg-[#181A20] px-3.5 text-xs font-medium text-[#8E929B] transition-colors hover:border-white/15 hover:text-[#F5F5F7]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Импорт HabitKit</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportChange}
              className="hidden"
              aria-label="Импортировать JSON-экспорт HabitKit"
            />

            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1736FF] px-4 text-xs font-semibold text-white shadow-[0_0_18px_rgba(23,54,255,0.35)] transition-colors hover:bg-[#4D66FF]"
            >
              <Plus className="h-4 w-4" />
              <span>Добавить привычку</span>
            </button>
          </div>
        </div>

        {/* Навигация по периоду сетки */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
          <div
            className="inline-flex items-center gap-1 rounded-full border border-white/[0.06] bg-[#181A20] p-1"
            role="tablist"
            aria-label="Горизонт сетки привычек"
          >
            {HORIZON_OPTIONS.map((opt) => {
              const active = weeksCount === opt.weeks;
              return (
                <button
                  key={opt.weeks}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setWeeksCount(opt.weeks);
                    setOffsetWeeks(0);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#1736FF] text-white shadow-[0_0_18px_rgba(23,54,255,0.35)]'
                      : 'text-[#8E929B] hover:text-[#F5F5F7]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {offsetWeeks > 0 && (
              <button
                type="button"
                onClick={() => setOffsetWeeks(0)}
                className="mr-1 text-xs font-medium text-[#8FA2FF] hover:text-[#A8B6FF]"
              >
                К текущей неделе
              </button>
            )}
            <button
              type="button"
              onClick={() => setOffsetWeeks((prev) => prev + weeksCount)}
              aria-label="Предыдущий период"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.06] bg-[#181A20] text-[#F5F5F7] transition-colors hover:border-white/20"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[155px] text-center font-mono text-[11px] font-medium text-[#8E929B] tabular-nums">
              {rangeLabel}
            </span>
            <button
              type="button"
              onClick={() => setOffsetWeeks((prev) => Math.max(0, prev - weeksCount))}
              disabled={offsetWeeks === 0}
              aria-label="Следующий период"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.06] bg-[#181A20] text-[#F5F5F7] transition-colors hover:border-white/20 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Сетка карточек привычек */}
      {visibleHabits.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/10 bg-[#111216]/70 px-6 py-14 text-center shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
          <Sparkles className="h-8 w-8 text-[#8E929B]" />
          <p className="mt-3 text-sm font-semibold text-[#F5F5F7]">
            {showArchived ? 'В архиве пока пусто' : 'Нет активных привычек'}
          </p>
          <p className="mt-1 max-w-sm text-xs text-[#8E929B]">
            {showArchived
              ? 'Архивированные привычки появятся здесь, и вы сможете вернуть их в любой момент.'
              : 'Создайте первую привычку с иконкой и цветом, чтобы начать отслеживать регулярность.'}
          </p>
          {!showArchived && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1736FF] px-5 text-xs font-semibold text-white shadow-[0_0_18px_rgba(23,54,255,0.35)] transition-colors hover:bg-[#4D66FF]"
            >
              <Plus className="h-4 w-4" />
              <span>Добавить привычку</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
          {visibleHabits.map((habit, idx) => (
            <HabitTrackerCard
              key={habit.id}
              habit={habit}
              completedDates={completedDatesByHabit.get(habit.id) ?? new Set<string>()}
              columns={columns}
              todayKey={todayKey}
              canMoveUp={!showArchived && idx > 0}
              canMoveDown={!showArchived && idx < visibleHabits.length - 1}
              onToggleDate={onToggleDate}
              onEdit={handleOpenEdit}
              onOpenNotes={(h) => setNotesHabitId(h.id)}
              onMove={onMoveHabit}
            />
          ))}
        </div>
      )}

      <HabitEditorModal
        isOpen={modalOpen}
        editingHabit={editingHabit}
        onClose={() => setModalOpen(false)}
        onSave={handleModalSave}
        onToggleArchive={onToggleArchive}
        onDelete={onDeleteHabit}
      />

      <HabitNotesModal
        habit={notesHabit}
        todayKey={todayKey}
        onClose={() => setNotesHabitId(null)}
        onAddNote={onAddHabitNote}
        onUpdateNote={onUpdateHabitNote}
        onDeleteNote={onDeleteHabitNote}
      />
    </section>
  );
};
