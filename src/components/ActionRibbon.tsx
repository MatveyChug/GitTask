import React from 'react';
import {
  AlertCircle,
  ArrowRightCircle,
  Calendar,
  CalendarPlus,
  CheckCircle2,
} from 'lucide-react';
import { WEEKLY_SCHEDULE } from '../data/scheduleTemplate';
import { formatRussianDateCompact, getWeekdayMon0, parseDateKey } from '../utils/dateUtils';

interface ActionRibbonProps {
  selectedDateKey: string;
  todayKey: string;
  unfinishedCount: number;
  onJumpToToday: () => void;
  onMoveUnfinishedToToday: () => void;
  onLoadTemplate: () => void;
}

export const ActionRibbon: React.FC<ActionRibbonProps> = ({
  selectedDateKey,
  todayKey,
  unfinishedCount,
  onJumpToToday,
  onMoveUnfinishedToToday,
  onLoadTemplate,
}) => {
  const selectedDate = parseDateKey(selectedDateKey);
  const weekdayTemplate = WEEKLY_SCHEDULE[getWeekdayMon0(selectedDate)];
  const isToday = selectedDateKey === todayKey;
  const isPastDay = selectedDateKey < todayKey;

  return (
    <section
      aria-label="Выбранный день и быстрые действия"
      className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/[0.06] bg-[#111216] px-5 py-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]"
    >
      {/* Левая часть: дата и профиль дня */}
      <div className="flex min-w-0 items-center gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#181A20] text-[#4D66FF]">
          <Calendar className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[#F5F5F7]">
              {formatRussianDateCompact(selectedDate)}
            </span>
            <span className="font-mono text-xs text-[#8FA2FF] tabular-nums">
              {isToday ? '· Сегодня' : `· ${selectedDateKey}`}
            </span>
          </div>
          {weekdayTemplate && (
            <p className="truncate text-xs text-[#8E929B]">
              {weekdayTemplate.focusSummary}
            </p>
          )}
        </div>
      </div>

      {/* Правая часть: статус задач и действия */}
      <div className="flex flex-wrap items-center gap-2.5">
        {unfinishedCount > 0 ? (
          <div className="mr-1 inline-flex items-center gap-1.5 text-xs text-[#8E929B]">
            <AlertCircle className="h-3.5 w-3.5 text-[#4D66FF]" aria-hidden="true" />
            <span>
              Осталось:{' '}
              <strong className="font-mono text-[#F5F5F7] tabular-nums">
                {unfinishedCount}
              </strong>
            </span>
          </div>
        ) : (
          <div className="mr-1 inline-flex items-center gap-1.5 text-xs font-medium text-[#A8B6FF]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#4D66FF]" aria-hidden="true" />
            <span>День закрыт</span>
          </div>
        )}

        {!isToday && (
          <button
            type="button"
            onClick={onJumpToToday}
            className="min-h-[40px] rounded-full border border-white/[0.06] bg-[#181A20] px-4 py-2 text-xs font-medium text-[#F5F5F7] transition-colors hover:bg-[#1F222A] whitespace-nowrap shrink-0"
          >
            К сегодня
          </button>
        )}

        {isPastDay && unfinishedCount > 0 && (
          <button
            type="button"
            onClick={onMoveUnfinishedToToday}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/[0.06] bg-[#181A20] px-4 py-2 text-xs font-medium text-[#A8B6FF] transition-colors hover:bg-[#1F222A] whitespace-nowrap shrink-0"
          >
            <ArrowRightCircle className="h-3.5 w-3.5 text-[#4D66FF]" aria-hidden="true" />
            <span>Перенести на сегодня</span>
          </button>
        )}

        <button
          type="button"
          onClick={onLoadTemplate}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#1736FF] px-4 py-2 text-xs font-semibold text-[#FFFFFF] shadow-[0_0_18px_rgba(23,54,255,0.35)] transition-all hover:bg-[#4D66FF] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4D66FF]"
        >
          <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Загрузить шаблон расписания на день</span>
        </button>
      </div>
    </section>
  );
};
