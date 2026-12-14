import React, { useEffect, useState } from 'react';
import { Calendar, Trash2, X } from 'lucide-react';
import { CountdownColorKey, CountdownItem } from '../types/productivity';
import { COUNTDOWN_COLOR_LIST } from '../utils/storageAndSeed';

export interface CountdownFormValues {
  title: string;
  targetDate: string;
  startDate: string;
  color: CountdownColorKey;
}

export const COUNTDOWN_COLOR_THEMES: Record<
  CountdownColorKey,
  { label: string; accent: string; glow: string }
> = {
  orange: {
    label: 'Оранжевый',
    accent: '#FB923C',
    glow: 'rgba(251, 146, 60, 0.45)',
  },
  blue: {
    label: 'Голубой',
    accent: '#38BDF8',
    glow: 'rgba(56, 189, 248, 0.45)',
  },
  red: {
    label: 'Алый',
    accent: '#F87171',
    glow: 'rgba(248, 113, 113, 0.45)',
  },
  indigo: {
    label: 'Электрик',
    accent: '#4D66FF',
    glow: 'rgba(23, 54, 255, 0.5)',
  },
  emerald: {
    label: 'Изумрудный',
    accent: '#34D399',
    glow: 'rgba(52, 211, 153, 0.45)',
  },
  purple: {
    label: 'Фиолетовый',
    accent: '#C084FC',
    glow: 'rgba(192, 132, 252, 0.45)',
  },
};

interface CountdownModalProps {
  isOpen: boolean;
  todayKey: string;
  editingItem: CountdownItem | null;
  onClose: () => void;
  onSave: (values: CountdownFormValues) => void;
  onDelete?: (id: string) => void;
}

export const CountdownModal: React.FC<CountdownModalProps> = ({
  isOpen,
  todayKey,
  editingItem,
  onClose,
  onSave,
  onDelete,
}) => {
  const [title, setTitle] = useState('');
  const [targetDate, setTargetDate] = useState(todayKey);
  const [startDate, setStartDate] = useState(todayKey);
  const [color, setColor] = useState<CountdownColorKey>('blue');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingItem) {
      setTitle(editingItem.title);
      setTargetDate(editingItem.targetDate);
      setStartDate(editingItem.startDate);
      setColor(editingItem.color);
    } else {
      setTitle('');
      setTargetDate(todayKey);
      setStartDate(todayKey);
      setColor('blue');
    }
    setConfirmDelete(false);
  }, [isOpen, editingItem, todayKey]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isValid =
    title.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(targetDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    onSave({
      title: title.trim(),
      targetDate,
      startDate: /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? startDate : todayKey,
      color,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="countdown-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-white/[0.08] bg-[#111216] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="countdown-modal-title" className="text-base font-semibold text-[#F5F5F7]">
              {editingItem ? 'Редактировать событие' : 'Новый обратный отсчёт'}
            </h2>
            <p className="mt-0.5 text-xs text-[#8E929B]">
              {editingItem
                ? 'Обновите дату, название или цветовой акцент'
                : 'Отслеживайте дни до важного экзамена или цели'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.06] bg-[#181A20] text-[#8E929B] transition-colors hover:text-[#F5F5F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="countdown-title-input"
              className="mb-1.5 block text-xs font-medium text-[#8E929B]"
            >
              Название события
            </label>
            <input
              id="countdown-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например: Запуск пет-проекта"
              autoFocus
              maxLength={80}
              className="w-full rounded-2xl border border-white/[0.08] bg-[#16181D] px-4 py-2.5 text-sm text-[#F5F5F7] placeholder-[#8E929B]/60 focus:border-[#1736FF] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="countdown-target-date"
                className="mb-1.5 block text-xs font-medium text-[#8E929B]"
              >
                Целевая дата
              </label>
              <div className="relative flex items-center rounded-2xl border border-white/[0.08] bg-[#16181D] px-3 py-2 focus-within:border-[#1736FF]">
                <Calendar className="mr-2 h-3.5 w-3.5 shrink-0 text-[#8E929B]" aria-hidden="true" />
                <input
                  id="countdown-target-date"
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full bg-transparent font-mono text-xs text-[#F5F5F7] focus:outline-none [color-scheme:dark]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="countdown-start-date"
                className="mb-1.5 block text-xs font-medium text-[#8E929B]"
              >
                Дата начала (шкала)
              </label>
              <div className="relative flex items-center rounded-2xl border border-white/[0.08] bg-[#16181D] px-3 py-2 focus-within:border-[#1736FF]">
                <Calendar className="mr-2 h-3.5 w-3.5 shrink-0 text-[#8E929B]" aria-hidden="true" />
                <input
                  id="countdown-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-transparent font-mono text-xs text-[#F5F5F7] focus:outline-none [color-scheme:dark]"
                />
              </div>
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-[#8E929B]">Цвет прогресса</span>
            <div className="flex flex-wrap items-center gap-2.5">
              {COUNTDOWN_COLOR_LIST.map((key) => {
                const theme = COUNTDOWN_COLOR_THEMES[key];
                const selected = color === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setColor(key)}
                    aria-label={theme.label}
                    aria-pressed={selected}
                    title={theme.label}
                    style={{
                      backgroundColor: theme.accent,
                      boxShadow: selected ? `0 0 12px ${theme.glow}` : undefined,
                    }}
                    className={`h-7 w-7 rounded-full transition-transform ${
                      selected
                        ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#111216]'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-4">
            {editingItem && onDelete ? (
              !confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Удалить событие"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#181A20] px-3 text-xs font-medium text-[#8E929B] transition-colors hover:border-[#F87171]/40 hover:text-[#F87171]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Удалить</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(editingItem.id);
                    onClose();
                  }}
                  className="h-9 rounded-full border border-[#F87171]/40 bg-[#F87171]/15 px-3.5 text-xs font-semibold text-[#F87171] hover:bg-[#F87171]/25"
                >
                  Подтвердить удаление
                </button>
              )
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-full border border-white/[0.08] bg-[#181A20] px-4 text-xs font-medium text-[#8E929B] transition-colors hover:text-[#F5F5F7]"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={!isValid}
                className="h-9 rounded-full bg-[#1736FF] px-5 text-xs font-semibold text-white shadow-[0_0_18px_rgba(23,54,255,0.35)] transition-colors hover:bg-[#4D66FF] disabled:cursor-not-allowed disabled:bg-[#181A20] disabled:text-[#8E929B] disabled:opacity-50 disabled:shadow-none"
              >
                {editingItem ? 'Сохранить' : 'Добавить'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
