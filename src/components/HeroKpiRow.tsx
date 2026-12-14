import React from 'react';
import { CheckCheck, Flame, Target, Trophy } from 'lucide-react';
import { DayActivityStats, KpiStats } from '../types/productivity';

interface HeroKpiRowProps {
  kpi: KpiStats;
  dayStats: DayActivityStats;
  sectionId?: string;
}

function pluralizeDays(n: number): string {
  const abs = Math.abs(n) % 100;
  const mod10 = abs % 10;
  if (abs >= 11 && abs <= 19) return 'дн.';
  if (mod10 === 1) return 'день';
  if (mod10 >= 2 && mod10 <= 4) return 'дня';
  return 'дн.';
}

const ACCENT_NUMBER_CLASS =
  'inline-block text-[#E2E8F0] text-4xl font-bold tracking-tight tabular-nums leading-none sm:text-[42px]';

const KPI_TILE_CLASS =
  'flex min-h-[146px] flex-col justify-between rounded-3xl border border-white/[0.06] bg-[#111216] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] transition-colors hover:bg-[#15171C]';

export const HeroKpiRow: React.FC<HeroKpiRowProps> = ({ kpi, dayStats, sectionId }) => {
  return (
    <section
      id={sectionId}
      aria-label="Ключевые показатели продуктивности"
      className="grid grid-cols-2 gap-3.5 sm:gap-4"
    >
      {/* Плитка 1: Текущая серия */}
      <article className={KPI_TILE_CLASS}>
        <div className="flex items-center gap-2 text-[#8E929B]">
          <Flame className="h-4 w-4 shrink-0 text-[#4D66FF]" aria-hidden="true" />
          <span className="truncate text-xs font-medium">Текущая серия</span>
        </div>

        <div className="my-2 flex items-baseline gap-1.5">
          <span className={ACCENT_NUMBER_CLASS}>{kpi.currentStreak}</span>
          <span className="text-xs font-medium text-[#8E929B]">
            {pluralizeDays(kpi.currentStreak)}
          </span>
        </div>

        <p className="truncate text-xs text-[#8E929B] tabular-nums">
          Рекорд: {kpi.longestStreak} {pluralizeDays(kpi.longestStreak)}
        </p>
      </article>

      {/* Плитка 2: Лучшая серия */}
      <article className={KPI_TILE_CLASS}>
        <div className="flex items-center gap-2 text-[#8E929B]">
          <Trophy className="h-4 w-4 shrink-0 text-[#8FA2FF]" aria-hidden="true" />
          <span className="truncate text-xs font-medium">Лучшая серия</span>
        </div>

        <div className="my-2 flex items-baseline gap-1.5">
          <span className={ACCENT_NUMBER_CLASS}>{kpi.longestStreak}</span>
          <span className="text-xs font-medium text-[#8E929B]">
            {pluralizeDays(kpi.longestStreak)}
          </span>
        </div>

        <p className="truncate text-xs text-[#8E929B]">Максимум без пропусков</p>
      </article>

      {/* Плитка 3: Выполнено за год */}
      <article className={KPI_TILE_CLASS}>
        <div className="flex items-center gap-2 text-[#8E929B]">
          <CheckCheck className="h-4 w-4 shrink-0 text-[#4D66FF]" aria-hidden="true" />
          <span className="truncate text-xs font-medium">Выполнено за год</span>
        </div>

        <div className="my-2">
          <span className={ACCENT_NUMBER_CLASS}>{kpi.yearlyCompleted}</span>
        </div>

        <p className="truncate text-xs text-[#8E929B]">Всего за год</p>
      </article>

      {/* Плитка 4: Прогресс дня с пилюлей-индикатором */}
      <article className={KPI_TILE_CLASS}>
        <div className="flex items-center justify-between gap-1.5 text-[#8E929B]">
          <div className="flex min-w-0 items-center gap-2">
            <Target className="h-4 w-4 shrink-0 text-[#8FA2FF]" aria-hidden="true" />
            <span className="truncate text-xs font-medium">Прогресс дня</span>
          </div>
          <span className="font-mono text-[11px] text-[#8E929B] tabular-nums shrink-0">
            {dayStats.completedCount}/{dayStats.totalPlanned}
          </span>
        </div>

        <div className="my-2">
          <span className="inline-block text-4xl font-bold tracking-tight text-[#8FA2FF] tabular-nums leading-none sm:text-[42px]">
            {dayStats.percentage}%
          </span>
        </div>

        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.07]"
          role="progressbar"
          aria-valuenow={dayStats.percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Прогресс выбранного дня"
        >
          <div
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#1736FF] to-[#4D66FF] shadow-[0_0_12px_rgba(23,54,255,0.45)] transition-transform duration-200 ease-out"
            style={{
              transform: `scaleX(${Math.max(0, Math.min(1, dayStats.percentage / 100))})`,
            }}
          />
        </div>
      </article>
    </section>
  );
};
