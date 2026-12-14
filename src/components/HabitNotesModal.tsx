import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, NotebookPen, Pencil, Plus, Trash2, X } from 'lucide-react';
import { HabitNoteItem, TrackedHabit } from '../types/productivity';
import { parseDateKey, RUSSIAN_MONTHS_SHORT } from '../utils/dateUtils';
import { HABIT_COLOR_THEMES } from '../utils/habitKitImport';
import { HabitIcon } from './HabitIcon';

interface HabitNotesModalProps {
  habit: TrackedHabit | null;
  todayKey: string;
  onClose: () => void;
  onAddNote: (habitId: string, payload: { text: string; date: string }) => void;
  onUpdateNote: (
    habitId: string,
    noteId: string,
    updates: { text: string; date: string }
  ) => void;
  onDeleteNote: (habitId: string, noteId: string) => void;
}

function formatNoteDateBadge(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const d = parseDateKey(dateKey);
  const day = d.getDate();
  const month = RUSSIAN_MONTHS_SHORT[d.getMonth()]?.toLowerCase() ?? '';
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

function renderTextWithLinks(text: string): React.ReactNode {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, idx) => {
    if (/^https?:\/\/[^\s]+$/.test(part)) {
      return (
        <a
          key={`link-${idx}`}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#8FA2FF] underline decoration-[#8FA2FF]/40 underline-offset-2 hover:text-[#A8B6FF]"
        >
          {part}
        </a>
      );
    }
    return <React.Fragment key={`txt-${idx}`}>{part}</React.Fragment>;
  });
}

export const HabitNotesModal: React.FC<HabitNotesModalProps> = ({
  habit,
  todayKey,
  onClose,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}) => {
  const [draftText, setDraftText] = useState('');
  const [draftDate, setDraftDate] = useState(todayKey);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editDate, setEditDate] = useState(todayKey);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!habit) return;
    setDraftText('');
    setDraftDate(todayKey);
    setEditingNoteId(null);
    setConfirmDeleteId(null);
  }, [habit?.id, todayKey]);

  useEffect(() => {
    if (!habit) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [habit, onClose]);

  const sortedNotes = useMemo<HabitNoteItem[]>(() => {
    const list = habit?.notes ?? [];
    return list.slice().sort((a, b) => {
      if (a.date !== b.date) {
        return b.date.localeCompare(a.date);
      }
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  }, [habit?.notes]);

  if (!habit) return null;

  const theme = HABIT_COLOR_THEMES[habit.color] ?? HABIT_COLOR_THEMES.emerald;

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftText.trim();
    if (!trimmed) return;
    onAddNote(habit.id, {
      text: trimmed,
      date: /^\d{4}-\d{2}-\d{2}$/.test(draftDate) ? draftDate : todayKey,
    });
    setDraftText('');
    setDraftDate(todayKey);
  };

  const handleStartEdit = (note: HabitNoteItem) => {
    setEditingNoteId(note.id);
    setEditText(note.text);
    setEditDate(note.date);
    setConfirmDeleteId(null);
  };

  const handleSaveEdit = (noteId: string) => {
    const trimmed = editText.trim();
    if (!trimmed) return;
    onUpdateNote(habit.id, noteId, {
      text: trimmed,
      date: /^\d{4}-\d{2}-\d{2}$/.test(editDate) ? editDate : todayKey,
    });
    setEditingNoteId(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="habit-notes-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[86vh] w-full max-w-xl flex-col rounded-3xl border border-white/[0.08] bg-[#111216] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] sm:p-6">
        {/* Шапка модального окна */}
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              style={{ backgroundColor: theme.iconBg }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.06]"
            >
              <HabitIcon icon={habit.icon} className="h-5 w-5" color={theme.accent} />
            </div>
            <div className="min-w-0">
              <h2
                id="habit-notes-modal-title"
                className="truncate text-base font-semibold text-[#F5F5F7]"
              >
                {habit.name}
              </h2>
              <p className="text-xs text-[#8E929B]">
                Заметки и логи ·{' '}
                <span className="font-mono tabular-nums">{sortedNotes.length}</span>{' '}
                {sortedNotes.length === 1
                  ? 'запись'
                  : sortedNotes.length >= 2 && sortedNotes.length <= 4
                  ? 'записи'
                  : 'записей'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть заметки"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.06] bg-[#181A20] text-[#8E929B] transition-colors hover:text-[#F5F5F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Форма быстрого добавления заметки */}
        <form
          onSubmit={handleAddSubmit}
          className="mt-4 shrink-0 rounded-2xl border border-white/[0.08] bg-[#16181D] p-3.5"
        >
          <textarea
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                handleAddSubmit(e);
              }
            }}
            rows={3}
            placeholder="Новая запись: конспект темы, балл пробника, полезная ссылка или план..."
            autoFocus
            className="w-full resize-none bg-transparent text-sm leading-relaxed text-[#F5F5F7] placeholder-[#8E929B]/60 focus:outline-none"
          />

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
            <label className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#121316] px-3 py-1 text-xs text-[#8E929B] focus-within:border-white/25">
              <Calendar className="h-3.5 w-3.5 text-[#8E929B]" aria-hidden="true" />
              <input
                type="date"
                value={draftDate}
                max={todayKey}
                onChange={(e) => setDraftDate(e.target.value)}
                aria-label="Дата заметки"
                className="bg-transparent font-mono text-xs text-[#F5F5F7] focus:outline-none [color-scheme:dark]"
              />
            </label>

            <button
              type="submit"
              disabled={!draftText.trim()}
              style={
                draftText.trim()
                  ? { backgroundColor: theme.accent, color: '#0B0C0E' }
                  : undefined
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-[#181A20] disabled:text-[#8E929B] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Добавить запись</span>
            </button>
          </div>
        </form>

        {/* Список заметок (обратная хронология: новые сверху) */}
        <div className="mt-4 min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
          {sortedNotes.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.08] bg-[#16181D]/40 px-4 py-10 text-center">
              <NotebookPen className="h-7 w-7 text-[#8E929B]/70" aria-hidden="true" />
              <p className="mt-2.5 text-sm font-medium text-[#F5F5F7]">
                Записей пока нет
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#8E929B]">
                Сохраняйте сюда конспекты, результаты пробников, ссылки на материалы и ключевые выводы.
              </p>
            </div>
          ) : (
            sortedNotes.map((note) => {
              const isEditing = editingNoteId === note.id;
              const isConfirmingDelete = confirmDeleteId === note.id;

              return (
                <div
                  key={note.id}
                  className="rounded-2xl border border-white/[0.06] bg-[#16181D]/90 p-3.5 transition-colors hover:border-white/[0.1]"
                >
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <textarea
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        rows={3}
                        autoFocus
                        className="w-full resize-none rounded-xl border border-white/[0.08] bg-[#121316] p-2.5 text-sm leading-relaxed text-[#F5F5F7] focus:border-white/25 focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#121316] px-3 py-1 text-xs text-[#8E929B]">
                          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            aria-label="Дата редактируемой заметки"
                            className="bg-transparent font-mono text-xs text-[#F5F5F7] focus:outline-none [color-scheme:dark]"
                          />
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingNoteId(null)}
                            className="h-8 rounded-full border border-white/[0.08] bg-[#181A20] px-3 text-xs text-[#8E929B] hover:text-[#F5F5F7]"
                          >
                            Отмена
                          </button>
                          <button
                            type="button"
                            disabled={!editText.trim()}
                            onClick={() => handleSaveEdit(note.id)}
                            style={
                              editText.trim()
                                ? { backgroundColor: theme.accent, color: '#0B0C0E' }
                                : undefined
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-full px-3.5 text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Сохранить</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#121316] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#8E929B] tabular-nums">
                          <Calendar className="h-3 w-3 text-[#8E929B]" aria-hidden="true" />
                          <span>{formatNoteDateBadge(note.date)}</span>
                        </span>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(note)}
                            title="Редактировать запись"
                            aria-label="Редактировать запись"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#8E929B] transition-colors hover:bg-white/[0.06] hover:text-[#F5F5F7]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>

                          {!isConfirmingDelete ? (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(note.id)}
                              title="Удалить запись"
                              aria-label="Удалить запись"
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#8E929B] transition-colors hover:bg-white/[0.06] hover:text-[#F87171]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteNote(habit.id, note.id);
                                setConfirmDeleteId(null);
                              }}
                              className="h-7 rounded-lg border border-[#F87171]/40 bg-[#F87171]/15 px-2 text-[11px] font-semibold text-[#F87171] hover:bg-[#F87171]/25"
                            >
                              Удалить
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="mt-2.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#F5F5F7]">
                        {renderTextWithLinks(note.text)}
                      </p>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
