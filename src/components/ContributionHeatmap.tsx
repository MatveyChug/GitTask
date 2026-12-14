import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DayActivityStats, IntensityLevel, ProductivityStore } from '../types/productivity';
import {
  buildWeekGrid,
  formatDateKey,
  formatRussianDateLong,
  formatRussianRangeDate,
  getWeekdayMon0,
  RUSSIAN_WEEKDAYS_SHORT,
  RUSSIAN_WEEKDAYS_SINGLE,
} from '../utils/dateUtils';
import { computeDayActivity } from '../utils/storageAndSeed';

interface ContributionHeatmapProps {
  today: Date;
  store: ProductivityStore;
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
}

type HorizonWeeks = 12 | 26 | 53;

const LEVEL_HEX_STYLE: Record<IntensityLevel, string> = {
  0: 'rgba(255, 255, 255, 0.05)',
  1: '#0B1975',
  2: '#1736FF',
  3: '#4D66FF',
  4: '#A8B6FF',
};

const LEGEND_LEVELS: IntensityLevel[] = [0, 1, 2, 3, 4];

const HORIZON_OPTIONS: { weeks: HorizonWeeks; label: string }[] = [
  { weeks: 12, label: '12 нед.' },
  { weeks: 26, label: '26 нед.' },
  { weeks: 53, label: '53 нед.' },
];

interface TooltipState {
  stats: DayActivityStats;
  x: number;
  y: number;
}

export const ContributionHeatmap: React.FC<ContributionHeatmapProps> = ({
  today,
  store,
  selectedDateKey,
  onSelectDate,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [weeksCount, setWeeksCount] = useState<HorizonWeeks>(12);
  const [offsetWeeks, setOffsetWeeks] = useState<number>(0);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const columns = useMemo(
    () => buildWeekGrid(today, weeksCount, offsetWeeks),
    [today, weeksCount, offsetWeeks]
  );

  const weekData = useMemo(() => {
    return columns.map((col) => ({
      ...col,
      dayStats: col.days.map((d) => computeDayActivity(d, store, today)),
    }));
  }, [columns, store, today]);

  const { peakWeekdayLabel, dailyAverage, rangeLabel } = useMemo(() => {
    const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
    let totalCompleted = 0;
    let elapsedDays = 0;

    weekData.forEach((col) => {
      col.dayStats.forEach((day) => {
        if (!day.isFuture) {
          elapsedDays += 1;
          totalCompleted += day.completedCount;
          weekdayTotals[getWeekdayMon0(day.date)] += day.completedCount;
        }
      });
    });

    const maxWeekdayVal = Math.max(...weekdayTotals);
    const peakIndex = maxWeekdayVal > 0 ? weekdayTotals.indexOf(maxWeekdayVal) : -1;

    const firstDay = weekData[0]?.days[0] ?? today;
    const lastCol = weekData[weekData.length - 1];
    const lastDay = lastCol?.days[lastCol.days.length - 1] ?? today;

    return {
      peakWeekdayLabel: peakIndex >= 0 ? RUSSIAN_WEEKDAYS_SHORT[peakIndex] : '—',
      dailyAverage: elapsedDays > 0 ? (totalCompleted / elapsedDays).toFixed(1) : '0.0',
      rangeLabel: `${formatRussianRangeDate(firstDay)} — ${formatRussianRangeDate(lastDay)}`,
    };
  }, [weekData, today]);

  const handleChangeHorizon = (weeks: HorizonWeeks) => {
    setWeeksCount(weeks);
    setOffsetWeeks(0);
  };

  const handlePrevPeriod = () => {
    setOffsetWeeks((prev) => prev + weeksCount);
  };

  const handleNextPeriod = () => {
    setOffsetWeeks((prev) => Math.max(0, prev - weeksCount));
  };

  const handleMouseEnter = (e: React.MouseEvent<HTMLButtonElement>, stats: DayActivityStats) => {
    const container = containerRef.current;
    if (!container) return;
    const cellRect = e.currentTarget.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();

    const rawX = cellRect.left - containerRect.left + cellRect.width / 2;
    const clampedX = Math.max(125, Math.min(containerRect.width - 125, rawX));
    const y = cellRect.top - containerRect.top - 10;

    setTooltip({ stats, x: clampedX, y });
  };

  const isCompact12 = weeksCount === 12;
  const colTrackSize = weeksCount === 53 ? '13px' : '16px';

  return (
    <section
      id="section-analytics"
      ref={containerRef}
      aria-label="Аналитика и карта активности"
      style={{
        background:
          'linear-gradient(180deg, rgba(23, 54, 255, 0.14) 0%, rgba(10, 20, 80, 0.06) 100%)',
        borderColor: 'rgba(23, 54, 255, 0.22)',
      }}
      className="relative flex flex-col justify-between rounded-3xl border bg-[#111216] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] sm:p-6"
    >
      {/* Шапка карточки: заголовок, чистая текстовая мета-строка и переключатель периода */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-[#F5F5F7]">
            Карта активности
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#8E929B] tabular-nums">
            <span>Пик: {peakWeekdayLabel}</span>
            <span aria-hidden="true">·</span>
            <span>Среднее: {dailyAverage} / дн.</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[11px] text-[#8FA2FF]">
              {selectedDateKey === formatDateKey(today) ? 'Сегодня' : selectedDateKey}
            </span>
          </div>
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-full border border-white/[0.06] bg-[#16181D]/90 p-1"
          role="tablist"
          aria-label="Масштаб тепловой карты"
        >
          {HORIZON_OPTIONS.map((opt) => {
            const active = weeksCount === opt.weeks;
            return (
              <button
                key={opt.weeks}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleChangeHorizon(opt.weeks)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#1736FF] text-[#FFFFFF] shadow-[0_0_18px_rgba(23,54,255,0.35)]'
                    : 'text-[#8E929B] hover:text-[#F5F5F7]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Сетка квадратов 1:1 с однобуквенными подписями П–В слева */}
      <div className={`mt-5 ${isCompact12 ? '' : 'overflow-x-auto pb-1'}`}>
        <div className={isCompact12 ? 'mx-auto w-full max-w-[460px]' : 'w-max'}>
          {/* Подписи месяцев */}
          <div
            className={`mb-1.5 grid items-end gap-[4px] ${
              isCompact12 ? 'grid-cols-[16px_minmax(0,1fr)]' : 'grid-cols-[16px_auto]'
            }`}
          >
            <div />
            <div
              className="grid gap-[4px]"
              style={{
                gridTemplateColumns: isCompact12
                  ? 'repeat(12, minmax(0, 1fr))'
                  : `repeat(${weeksCount}, ${colTrackSize})`,
              }}
            >
              {weekData.map((col) => (
                <div
                  key={`month-${col.weekIndex}`}
                  className="h-3.5 text-[10px] font-medium leading-none text-[#8E929B]"
                >
                  {col.monthLabel ? (
                    <span className="whitespace-nowrap">{col.monthLabel}</span>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          {/* 7 строк дней недели П, В, С, Ч, П, С, В */}
          <div
            className={`grid gap-[4px] ${
              isCompact12 ? 'grid-cols-[16px_minmax(0,1fr)]' : 'grid-cols-[16px_auto]'
            }`}
          >
            <div className="grid grid-rows-7 gap-[4px]">
              {RUSSIAN_WEEKDAYS_SINGLE.map((label, idx) => (
                <div
                  key={`${label}-${idx}`}
                  className="flex items-center justify-center text-[10px] font-medium leading-none text-[#8E929B]"
                >
                  {label}
                </div>
              ))}
            </div>

            <div
              className="grid gap-[4px]"
              style={{
                gridTemplateColumns: isCompact12
                  ? 'repeat(12, minmax(0, 1fr))'
                  : `repeat(${weeksCount}, ${colTrackSize})`,
              }}
            >
              {weekData.map((col) => (
                <div key={`week-${col.weekIndex}`} className="grid grid-rows-7 gap-[4px]">
                  {col.dayStats.map((day) => {
                    const isSelected = day.dateKey === selectedDateKey;
                    const isFutureEmpty = day.isFuture && day.completedCount === 0;

                    return (
                      <button
                        key={day.dateKey}
                        type="button"
                        onClick={() => onSelectDate(day.dateKey)}
                        onMouseEnter={(e) => handleMouseEnter(e, day)}
                        onMouseLeave={() => setTooltip(null)}
                        onFocus={(e) =>
                          handleMouseEnter(
                            e as unknown as React.MouseEvent<HTMLButtonElement>,
                            day
                          )
                        }
                        onBlur={() => setTooltip(null)}
                        aria-label={`${formatRussianDateLong(day.date)}: выполнено ${day.completedCount} из ${day.totalPlanned} (${day.percentage}%)`}
                        aria-pressed={isSelected}
                        style={{
                          backgroundColor: LEVEL_HEX_STYLE[day.level],
                          boxShadow: isSelected
                            ? '0 0 14px rgba(23, 54, 255, 0.45)'
                            : undefined,
                        }}
                        className={`aspect-square w-full rounded-[4px] transition-transform duration-150 ease-out hover:scale-110 focus-visible:outline-none ${
                          isFutureEmpty ? 'opacity-45' : ''
                        } ${
                          isSelected
                            ? 'z-10 ring-2 ring-[#A8B6FF] ring-offset-1 ring-offset-[#111216]'
                            : day.isToday
                              ? 'ring-1 ring-[#4D66FF]'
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
      </div>

      {/* Нижняя панель навигации по периоду (< Сен 14, 2026 — Дек 6, 2026 >) + легенда */}
      <div className="mt-5 flex flex-col gap-3 border-t border-white/[0.08] pt-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handlePrevPeriod}
            aria-label="Предыдущий период"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.06] bg-[#16181D]/90 text-[#F5F5F7] transition-colors hover:border-[#4D66FF]/50 hover:text-[#A8B6FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1736FF]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <span className="text-center font-mono text-xs font-medium text-[#F5F5F7] tabular-nums">
            {rangeLabel}
          </span>

          <button
            type="button"
            onClick={handleNextPeriod}
            disabled={offsetWeeks === 0}
            aria-label="Следующий период"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.06] bg-[#16181D]/90 text-[#F5F5F7] transition-colors hover:border-[#4D66FF]/50 hover:text-[#A8B6FF] disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1736FF]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] text-[#8E929B]">
          <span>
            {offsetWeeks > 0 ? (
              <button
                type="button"
                onClick={() => setOffsetWeeks(0)}
                className="text-[#8FA2FF] transition-colors hover:text-[#A8B6FF]"
              >
                Вернуться к текущей неделе
              </button>
            ) : (
              'Нажмите на квадрат для просмотра дня'
            )}
          </span>

          <div className="flex items-center gap-1.5">
            <span>Меньше</span>
            <div className="flex items-center gap-1">
              {LEGEND_LEVELS.map((lvl) => (
                <span
                  key={lvl}
                  style={{ backgroundColor: LEVEL_HEX_STYLE[lvl] }}
                  className="inline-block h-3 w-3 rounded-[3px]"
                />
              ))}
            </div>
            <span>Больше</span>
          </div>
        </div>
      </div>

      {/* Всплывающая подсказка */}
      {tooltip && (
        <div
          role="tooltip"
          style={{
            left: `${tooltip.x}px`,
            top: `${tooltip.y}px`,
          }}
          className="pointer-events-none absolute z-30 w-60 -translate-x-1/2 -translate-y-full rounded-2xl border border-[#1736FF]/35 bg-[#111216] px-3.5 py-2.5 shadow-2xl"
        >
          <p className="text-xs font-semibold text-[#F5F5F7]">
            {formatRussianDateLong(tooltip.stats.date)}
          </p>
          <div className="mt-1 flex items-center justify-between font-mono text-xs tabular-nums">
            <span className="text-[#8FA2FF]">
              Выполнено: {tooltip.stats.completedCount} из {tooltip.stats.totalPlanned}
            </span>
            <span className="text-[#A8B6FF]">{tooltip.stats.percentage}%</span>
          </div>
          <p className="mt-0.5 font-mono text-[11px] text-[#8E929B] tabular-nums">
            Задачи: {tooltip.stats.completedTasks}/{tooltip.stats.totalTasks} · Привычки:{' '}
            {tooltip.stats.completedHabits}/{tooltip.stats.totalHabits}
          </p>
        </div>
      )}
    </section>
  );
};
