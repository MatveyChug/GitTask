import React, { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { HabitDefinition } from '../types/productivity';

interface HabitsTimelineCardProps {
  habits: HabitDefinition[];
  completedHabitIds: string[];
  onToggleHabit: (habitId: string) => void;
  onAddHabit: (title: string) => void;
  onDeleteHabit: (habitId: string) => void;
}

export const HabitsTimelineCard: React.FC<HabitsTimelineCardProps> = ({
  habits,
  completedHabitIds,
  onToggleHabit,
  onAddHabit,
  onDeleteHabit,
}) => {
  const [newHabitTitle, setNewHabitTitle] = useState('');

  const completedCount = habits.filter((h) => completedHabitIds.includes(h.id)).length;
  const allDone = habits.length > 0 && completedCount === habits.length;

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newHabitTitle.trim();
    if (!trimmed) return;
    onAddHabit(trimmed);
    setNewHabitTitle('');
  };

  return (
    <section
      id="section-habits"
      aria-label="Привычки дня"
      className="flex flex-col justify-between rounded-3xl border border-white/[0.06] bg-[#111216] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] sm:p-6"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[#F5F5F7]">
              Привычки дня
            </h2>
            <p className="mt-0.5 text-xs text-[#8E929B]">Регулярные ритуалы дня</p>
          </div>
          <span
            className={`font-mono text-xs font-semibold tabular-nums ${
              allDone ? 'text-[#A8B6FF]' : 'text-[#8FA2FF]'
            }`}
          >
            {completedCount} / {habits.length}
          </span>
        </div>

        {habits.length === 0 ? (
          <p className="mt-5 text-xs text-[#8E929B]">
            Список привычек пуст. Добавьте первую привычку ниже.
          </p>
        ) : (
          <ul className="relative mt-5 space-y-3.5">
            {habits.length > 1 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-3 bottom-3 left-[11px] w-px border-l border-dashed border-white/10"
              />
            )}

            {habits.map((habit) => {
              const checked = completedHabitIds.includes(habit.id);
              return (
                <li
                  key={habit.id}
                  className="group relative flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => onToggleHabit(habit.id)}
                    aria-pressed={checked}
                    className="flex min-h-[36px] min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none"
                  >
                    <span
                      className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                        checked
                          ? 'bg-[#1736FF] text-[#ffffff] shadow-[0_0_12px_rgba(23,54,255,0.4)]'
                          : 'border border-white/20 bg-[#111216] group-hover:border-[#4D66FF]'
                      }`}
                    >
                      {checked ? (
                        <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                      ) : (
                        <span className="h-1.5 w-1.5 rounded-full bg-white/25 group-hover:bg-[#4D66FF]" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <span
                        className={`block truncate text-xs font-medium transition-colors ${
                          checked ? 'text-[#8E929B] line-through' : 'text-[#F5F5F7]'
                        }`}
                      >
                        {habit.title}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteHabit(habit.id)}
                    aria-label={`Удалить привычку: ${habit.title}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#8E929B] opacity-65 transition-opacity hover:bg-[#F87171]/15 hover:text-[#F87171] group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <form
        onSubmit={handleAddHabit}
        className="mt-5 flex items-center gap-2 border-t border-white/5 pt-4"
      >
        <input
          type="text"
          value={newHabitTitle}
          onChange={(e) => setNewHabitTitle(e.target.value)}
          placeholder="Новая привычка..."
          aria-label="Название новой привычки"
          className="min-h-[40px] min-w-0 flex-1 rounded-full border border-white/[0.06] bg-[#16181D] px-4 py-2 text-xs text-[#F5F5F7] placeholder-[#8E929B] focus:border-[#1736FF] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!newHabitTitle.trim()}
          aria-label="Добавить привычку"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1736FF] text-[#ffffff] shadow-[0_0_18px_rgba(23,54,255,0.35)] transition-colors hover:bg-[#4D66FF] disabled:cursor-not-allowed disabled:bg-[#181A20] disabled:text-[#8E929B] disabled:opacity-45 disabled:shadow-none"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </section>
  );
};
