import React from 'react';
import { NotebookPen } from 'lucide-react';

interface DayNotesCardProps {
  selectedDateKey: string;
  noteText: string;
  onUpdateNote: (text: string) => void;
}

export const DayNotesCard: React.FC<DayNotesCardProps> = ({
  selectedDateKey,
  noteText,
  onUpdateNote,
}) => {
  return (
    <section
      aria-label="Заметки дня"
      className="flex flex-col justify-between rounded-3xl border border-white/[0.06] bg-[#111216] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] sm:p-6"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#181A20] text-[#8FA2FF]">
            <NotebookPen className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[#F5F5F7]">
              Заметки дня
            </h2>
            <span className="font-mono text-[11px] text-[#8E929B] tabular-nums">
              {noteText.length > 0 ? `${noteText.length} симв. · Сохранено` : selectedDateKey}
            </span>
          </div>
        </div>
      </div>

      <textarea
        value={noteText}
        onChange={(e) => onUpdateNote(e.target.value)}
        rows={4}
        placeholder="Мысли, итоги дня или темы на повторение..."
        aria-label="Текст заметки за выбранный день"
        className="mt-4 w-full resize-y rounded-2xl border border-white/[0.06] bg-[#16181D] p-3.5 text-xs leading-relaxed text-[#F5F5F7] placeholder-[#8E929B] transition-colors focus:border-[#1736FF] focus:outline-none"
      />
    </section>
  );
};
