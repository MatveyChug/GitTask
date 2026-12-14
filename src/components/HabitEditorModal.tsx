import React, { useEffect, useState } from 'react';
import { Archive, ArchiveRestore, Trash2, X } from 'lucide-react';
import { HabitColorKey, HabitIconKey, TrackedHabit } from '../types/productivity';
import {
  HABIT_COLOR_LIST,
  HABIT_COLOR_THEMES,
  HABIT_ICON_LABELS,
  HABIT_ICON_LIST,
} from '../utils/habitKitImport';
import { HabitIcon } from './HabitIcon';

export interface HabitFormValues {
  name: string;
  description: string | null;
  icon: HabitIconKey;
  color: HabitColorKey;
}

interface HabitEditorModalProps {
  isOpen: boolean;
  editingHabit: TrackedHabit | null;
  onClose: () => void;
  onSave: (values: HabitFormValues) => void;
  onToggleArchive?: (habitId: string) => void;
  onDelete?: (habitId: string) => void;
}

export const HabitEditorModal: React.FC<HabitEditorModalProps> = ({
  isOpen,
  editingHabit,
  onClose,
  onSave,
  onToggleArchive,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState<HabitIconKey>('brain');
  const [color, setColor] = useState<HabitColorKey>('orange');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingHabit) {
      setName(editingHabit.name);
      setDescription(editingHabit.description ?? '');
      setIcon(editingHabit.icon);
      setColor(editingHabit.color);
    } else {
      setName('');
      setDescription('');
      setIcon('target');
      setColor('emerald');
    }
    setConfirmDelete(false);
  }, [isOpen, editingHabit]);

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

  const activeTheme = HABIT_COLOR_THEMES[color];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;
    const trimmedDesc = description.trim();
    onSave({
      name: trimmedName,
      description: trimmedDesc ? trimmedDesc : null,
      icon,
      color,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="habit-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-white/[0.08] bg-[#111216] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              style={{ backgroundColor: activeTheme.iconBg }}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.06]"
            >
              <HabitIcon icon={icon} className="h-5 w-5" color={activeTheme.accent} />
            </div>
            <div>
              <h2 id="habit-modal-title" className="text-base font-semibold text-[#F5F5F7]">
                {editingHabit ? 'Редактировать привычку' : 'Новая привычка'}
              </h2>
              <p className="text-xs text-[#8E929B]">
                {editingHabit ? 'Измените название, стиль или статус' : 'Настройте внешний вид и цель'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.06] bg-[#181A20] text-[#8E929B] transition-colors hover:text-[#F5F5F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="habit-name-input"
              className="mb-1.5 block text-xs font-medium text-[#8E929B]"
            >
              Название
            </label>
            <input
              id="habit-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Например: Глубокая работа 2ч"
              autoFocus
              maxLength={80}
              className="w-full rounded-2xl border border-white/[0.08] bg-[#16181D] px-4 py-2.5 text-sm text-[#F5F5F7] placeholder-[#8E929B]/60 focus:border-white/25 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="habit-desc-input"
              className="mb-1.5 block text-xs font-medium text-[#8E929B]"
            >
              Описание (необязательно)
            </label>
            <input
              id="habit-desc-input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Например: Фокусная сессия без отвлечений"
              maxLength={120}
              className="w-full rounded-2xl border border-white/[0.08] bg-[#16181D] px-4 py-2.5 text-sm text-[#F5F5F7] placeholder-[#8E929B]/60 focus:border-white/25 focus:outline-none"
            />
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-[#8E929B]">Цвет</span>
            <div className="flex flex-wrap items-center gap-2.5">
              {HABIT_COLOR_LIST.map((colorKey) => {
                const theme = HABIT_COLOR_THEMES[colorKey];
                const selected = color === colorKey;
                return (
                  <button
                    key={colorKey}
                    type="button"
                    onClick={() => setColor(colorKey)}
                    aria-label={theme.label}
                    aria-pressed={selected}
                    title={theme.label}
                    style={{
                      backgroundColor: theme.accent,
                      boxShadow: selected ? `0 0 12px ${theme.glow}` : undefined,
                    }}
                    className={`h-7 w-7 rounded-full transition-transform ${
                      selected
                        ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#121316]'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-[#8E929B]">Иконка</span>
            <div className="grid grid-cols-6 gap-2">
              {HABIT_ICON_LIST.map((iconKey) => {
                const selected = icon === iconKey;
                return (
                  <button
                    key={iconKey}
                    type="button"
                    onClick={() => setIcon(iconKey)}
                    aria-label={HABIT_ICON_LABELS[iconKey]}
                    aria-pressed={selected}
                    title={HABIT_ICON_LABELS[iconKey]}
                    style={
                      selected
                        ? {
                            backgroundColor: activeTheme.iconBg,
                            borderColor: activeTheme.cardBorder,
                          }
                        : undefined
                    }
                    className={`flex h-10 items-center justify-center rounded-xl border transition-colors ${
                      selected
                        ? 'text-[#F5F5F7]'
                        : 'border-white/[0.06] bg-[#16181D] text-[#8E929B] hover:border-white/15 hover:text-[#F5F5F7]'
                    }`}
                  >
                    <HabitIcon
                      icon={iconKey}
                      className="h-4 w-4"
                      color={selected ? activeTheme.accent : undefined}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-4">
            {editingHabit ? (
              <div className="flex items-center gap-1.5">
                {onToggleArchive && (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleArchive(editingHabit.id);
                      onClose();
                    }}
                    title={editingHabit.archived ? 'Вернуть из архива' : 'Архивировать'}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#181A20] px-3 text-xs font-medium text-[#8E929B] transition-colors hover:text-[#F5F5F7]"
                  >
                    {editingHabit.archived ? (
                      <>
                        <ArchiveRestore className="h-3.5 w-3.5" />
                        <span>Восстановить</span>
                      </>
                    ) : (
                      <>
                        <Archive className="h-3.5 w-3.5" />
                        <span>В архив</span>
                      </>
                    )}
                  </button>
                )}

                {onDelete &&
                  (!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      aria-label="Удалить привычку"
                      title="Удалить привычку"
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-[#181A20] text-[#8E929B] transition-colors hover:border-[#F87171]/40 hover:text-[#F87171]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(editingHabit.id);
                        onClose();
                      }}
                      className="h-9 rounded-full border border-[#F87171]/40 bg-[#F87171]/15 px-3 text-xs font-semibold text-[#F87171] hover:bg-[#F87171]/25"
                    >
                      Удалить навсегда
                    </button>
                  ))}
              </div>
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
                disabled={!name.trim()}
                style={
                  name.trim()
                    ? { backgroundColor: activeTheme.accent }
                    : undefined
                }
                className="h-9 rounded-full px-5 text-xs font-semibold text-[#0B0C0E] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-[#181A20] disabled:text-[#8E929B] disabled:opacity-50"
              >
                {editingHabit ? 'Сохранить' : 'Создать'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
