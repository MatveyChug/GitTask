import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Globe,
  MapPin,
  Pencil,
  Plus,
  Settings,
  Snowflake,
  Sun,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  CountdownItem,
  CurrencyRateEntry,
  CurrencyTicker,
  CurrencyTrend,
  DayActivityStats,
  HeaderWidgetsData,
  QuickLinkEntry,
  WeatherHourlyPoint,
} from '../types/productivity';
import {
  AVAILABLE_CURRENCIES,
  CURRENCY_META_MAP,
  DEFAULT_CURRENCIES,
  normalizeSelectedCurrencies,
} from '../utils/currencies';
import {
  formatLiveClock,
  formatRussianDateLong,
  parseDateKey,
  startOfLocalDay,
} from '../utils/dateUtils';
import { COUNTDOWN_COLOR_THEMES, CountdownFormValues, CountdownModal } from './CountdownModal';
import { extractDomainFromUrl, QuickLinkFormValues, QuickLinkModal } from './QuickLinkModal';
import { StardustSphere } from './StardustSphere';

interface HomeDashboardProps {
  now: Date;
  todayKey: string;
  todayStats: DayActivityStats | null;
  widgets: HeaderWidgetsData | null;
  countdowns: CountdownItem[];
  quickLinks: QuickLinkEntry[];
  selectedCurrencies?: CurrencyTicker[];
  onUpdateCurrencies?: (currencies: CurrencyTicker[]) => void;
  onCreateCountdown: (values: CountdownFormValues) => void;
  onUpdateCountdown: (id: string, values: CountdownFormValues) => void;
  onDeleteCountdown: (id: string) => void;
  onCreateQuickLink: (values: QuickLinkFormValues) => void;
  onUpdateQuickLink: (id: string, values: QuickLinkFormValues) => void;
  onDeleteQuickLink: (id: string) => void;
  onOpenStorageSettings?: () => void;
}

const CARD_SURFACE_CLASS =
  'rounded-3xl border border-white/[0.06] bg-[#111216] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]';

const RUSSIAN_MONTHS_GENITIVE = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

function renderKnownBrandIcon(url: string): React.ReactNode | null {
  const host = (extractDomainFromUrl(url) ?? '').toLowerCase();
  if (host.includes('youtube.com') || host === 'youtu.be') {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
        <path
          fill="#FF0033"
          d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8Z"
        />
        <path fill="#FFFFFF" d="M9.6 15.6V8.4L15.9 12l-6.3 3.6Z" />
      </svg>
    );
  }
  if (host === 'github.com' || host.endsWith('.github.com')) {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-[#F5F5F7]" aria-hidden="true">
        <path d="M12 .5A11.5 11.5 0 0 0 .5 12a11.5 11.5 0 0 0 7.86 10.91c.58.11.79-.25.79-.55v-2.13c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.04 0 0 .97-.31 3.17 1.18a10.9 10.9 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.58.23 2.75.11 3.04.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.55A11.5 11.5 0 0 0 23.5 12 11.5 11.5 0 0 0 12 .5Z" />
      </svg>
    );
  }
  if (host.includes('gemini.google.com')) {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
        <defs>
          <linearGradient id="gemini-spark" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="50%" stopColor="#A78BFA" />
            <stop offset="100%" stopColor="#F472B6" />
          </linearGradient>
        </defs>
        <path
          fill="url(#gemini-spark)"
          d="M12 2c.6 5.2 4.8 9.4 10 10-5.2.6-9.4 4.8-10 10-.6-5.2-4.8-9.4-10-10 5.2-.6 9.4-4.8 10-10Z"
        />
      </svg>
    );
  }
  if (host.includes('chatgpt.com') || host.includes('openai.com')) {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-[#34D399]" aria-hidden="true">
        <path d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.52 2.9 5.98 5.98 0 0 0 4.5 2.01 6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.74-7.07ZM13.26 22.43a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.79.79 0 0 0 .4-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.05v5.58a4.5 4.5 0 0 1-4.5 4.5ZM3.6 18.3a4.47 4.47 0 0 1-.54-3.01l.14.08 4.78 2.76a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06L9.74 19.95a4.5 4.5 0 0 1-6.14-1.65ZM2.34 7.9a4.49 4.49 0 0 1 2.37-1.97V11.6a.77.77 0 0 0 .39.68l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0l-4.83-2.79A4.5 4.5 0 0 1 2.34 7.9Zm16.6 3.85L13.1 8.37l2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.5 4.5 0 0 1-.7 8.12v-5.67a.79.79 0 0 0-.38-.69Zm2.01-3.02-.14-.08-4.77-2.78a.78.78 0 0 0-.79 0L9.41 9.23V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66ZM8.31 12.86 6.29 11.7a.08.08 0 0 1-.04-.06V6.07a4.5 4.5 0 0 1 7.38-3.45l-.14.08-4.78 2.76a.79.79 0 0 0-.4.68Zm1.1-2.37 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5Z" />
      </svg>
    );
  }
  if (host.includes('pinterest.')) {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-[#E60023]" aria-hidden="true">
        <path d="M12 0a12 12 0 0 0-4.37 23.17c-.1-.94-.19-2.38.04-3.4.2-.92 1.32-5.6 1.32-5.6s-.34-.67-.34-1.67c0-1.56.91-2.73 2.04-2.73.96 0 1.42.72 1.42 1.59 0 .97-.62 2.41-.94 3.75-.27 1.12.56 2.04 1.67 2.04 2 0 3.55-2.11 3.55-5.15 0-2.69-1.94-4.58-4.7-4.58-3.2 0-5.08 2.4-5.08 4.88 0 .97.37 2.01.84 2.57.09.11.1.21.08.32-.09.35-.28 1.12-.31 1.28-.05.2-.17.25-.38.15-1.4-.65-2.27-2.7-2.27-4.35 0-3.54 2.57-6.79 7.42-6.79 3.9 0 6.93 2.78 6.93 6.49 0 3.87-2.44 6.99-5.83 6.99-1.14 0-2.21-.59-2.58-1.29l-.7 2.67c-.25.98-.94 2.2-1.4 2.95A12 12 0 1 0 12 0Z" />
      </svg>
    );
  }
  if (host.includes('mail.google.com')) {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
        <path fill="#EA4335" d="M24 5.46v13.08c0 .81-.66 1.46-1.46 1.46H19V9.8l-7 5.25L5 9.8V20H1.46A1.46 1.46 0 0 1 0 18.54V5.46C0 4.02 1.65 3.19 2.8 4.06L5 5.71 12 11l7-5.29 2.2-1.65C22.35 3.19 24 4.02 24 5.46Z" />
        <path fill="#34A853" d="M19 9.8V20h3.54c.8 0 1.46-.65 1.46-1.46V5.46c0-1.44-1.65-2.27-2.8-1.4L19 5.71V9.8Z" opacity="0.25" />
      </svg>
    );
  }
  return null;
}

const QuickLinkPill: React.FC<{
  item: QuickLinkEntry;
  onEdit: (item: QuickLinkEntry) => void;
  onDelete: (id: string) => void;
}> = ({ item, onEdit, onDelete }) => {
  const [faviconError, setFaviconError] = useState(false);

  const brandIcon = useMemo(() => renderKnownBrandIcon(item.url), [item.url]);
  const domain = useMemo(() => extractDomainFromUrl(item.url), [item.url]);
  const faviconUrl = domain
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`
    : null;

  useEffect(() => {
    setFaviconError(false);
  }, [faviconUrl]);

  return (
    <div className="group/qlink relative inline-flex shrink-0">
      <a
        href={item.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-white/[0.06] bg-[#181A20] px-4 py-1.5 text-xs font-medium text-[#F5F5F7] transition-colors hover:border-white/20 hover:bg-[#1F222A] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1736FF]"
      >
        {brandIcon ? (
          brandIcon
        ) : faviconUrl && !faviconError ? (
          <img
            src={faviconUrl}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setFaviconError(true)}
            className="h-3.5 w-3.5 shrink-0 rounded-[3px] object-contain"
          />
        ) : (
          <Globe
            className="h-3.5 w-3.5 shrink-0"
            style={{ color: item.accentColor ?? '#8FA2FF' }}
            aria-hidden="true"
          />
        )}
        <span>{item.title}</span>
      </a>

      <div className="pointer-events-none absolute -top-1.5 -right-1.5 z-20 flex items-center gap-1 opacity-0 transition-opacity duration-150 group-hover/qlink:pointer-events-auto group-hover/qlink:opacity-100 group-focus-within/qlink:pointer-events-auto group-focus-within/qlink:opacity-100">
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onEdit(item);
          }}
          title={`Редактировать: ${item.title}`}
          aria-label={`Редактировать ссылку: ${item.title}`}
          className="flex h-4 w-4 items-center justify-center rounded-full border border-white/20 bg-[#1B1D24] text-[#CBD5E1] shadow-md transition-colors hover:border-[#4D66FF] hover:bg-[#1736FF] hover:text-white"
        >
          <Pencil className="h-2.5 w-2.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onDelete(item.id);
          }}
          title={`Удалить: ${item.title}`}
          aria-label={`Удалить ссылку: ${item.title}`}
          className="flex h-4 w-4 items-center justify-center rounded-full border border-white/20 bg-[#1B1D24] text-[#CBD5E1] shadow-md transition-colors hover:border-[#F87171] hover:bg-[#EF4444] hover:text-white"
        >
          <X className="h-2.5 w-2.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

function renderWeatherVisual(code: number) {
  const cls = 'h-7 w-7 shrink-0';
  if (code === 0) return <Sun className={`${cls} text-[#FBBF24]`} aria-hidden="true" />;
  if (code === 1 || code === 2) {
    return <CloudSun className={`${cls} text-[#FBBF24]`} aria-hidden="true" />;
  }
  if (code === 45 || code === 48) {
    return <CloudFog className={`${cls} text-[#9CA3AF]`} aria-hidden="true" />;
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return <CloudRain className={`${cls} text-[#60A5FA]`} aria-hidden="true" />;
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return <Snowflake className={`${cls} text-[#BAE6FD]`} aria-hidden="true" />;
  }
  if (code >= 95 && code <= 99) {
    return <CloudLightning className={`${cls} text-[#F59E0B]`} aria-hidden="true" />;
  }
  return <Cloud className={`${cls} text-[#9CA3AF]`} aria-hidden="true" />;
}

function getWeatherAtmosphere(
  tempC?: number,
  code?: number
): { glowBackground: string; strokeColor: string; fillColor: string } {
  if (typeof tempC !== 'number' || typeof code !== 'number') {
    return {
      glowBackground:
        'radial-gradient(circle at 82% 18%, rgba(77, 102, 255, 0.16) 0%, rgba(23, 54, 255, 0.08) 45%, transparent 72%)',
      strokeColor: '#4D66FF',
      fillColor: '#4D66FF',
    };
  }
  if (tempC <= -2 || (code >= 71 && code <= 77) || code === 85 || code === 86) {
    return {
      glowBackground:
        'radial-gradient(circle at 82% 16%, rgba(77, 102, 255, 0.2) 0%, rgba(23, 54, 255, 0.1) 42%, transparent 72%)',
      strokeColor: '#8FA2FF',
      fillColor: '#4D66FF',
    };
  }
  if ((code === 0 || code === 1) && tempC > -2) {
    return {
      glowBackground:
        'radial-gradient(circle at 82% 16%, rgba(251, 191, 36, 0.16) 0%, rgba(245, 158, 11, 0.06) 44%, transparent 72%)',
      strokeColor: '#FBBF24',
      fillColor: '#FBBF24',
    };
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) {
    return {
      glowBackground:
        'radial-gradient(circle at 82% 16%, rgba(77, 102, 255, 0.18) 0%, rgba(23, 54, 255, 0.08) 44%, transparent 72%)',
      strokeColor: '#4D66FF',
      fillColor: '#4D66FF',
    };
  }
  return {
    glowBackground:
      'radial-gradient(circle at 82% 16%, rgba(143, 162, 255, 0.14) 0%, rgba(148, 163, 184, 0.06) 44%, transparent 72%)',
    strokeColor: '#8FA2FF',
    fillColor: '#8FA2FF',
  };
}

function buildCatmullRomPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  if (pts.length === 2) return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`;

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function buildFallbackClientHourly(
  now: Date,
  tempC: number,
  nextTempC?: number
): WeatherHourlyPoint[] {
  const baseH = now.getHours();
  const target = typeof nextTempC === 'number' ? nextTempC : tempC;
  const arr: WeatherHourlyPoint[] = [];
  for (let i = 0; i < 6; i++) {
    const h = (baseH + i * 3) % 24;
    const t = i / 5;
    const wave = Math.sin(t * Math.PI) * 1.4;
    arr.push({
      timeLabel: `${String(h).padStart(2, '0')}:00`,
      tempC: Math.round(tempC + (target - tempC) * t - wave),
    });
  }
  return arr;
}

const HourlyTempSpline: React.FC<{
  points: WeatherHourlyPoint[];
  strokeColor: string;
  fillColor: string;
}> = ({ points, strokeColor, fillColor }) => {
  const width = 320;
  const height = 74;
  const padX = 18;
  const topY = 20;
  const bottomY = 50;

  const coords = useMemo(() => {
    const temps = points.map((p) => p.tempC);
    const minT = Math.min(...temps);
    const maxT = Math.max(...temps);
    const span = Math.max(2, maxT - minT);

    return points.map((p, idx) => {
      const x =
        points.length === 1
          ? width / 2
          : padX + (idx / (points.length - 1)) * (width - padX * 2);
      const norm = (p.tempC - minT) / span;
      const y = bottomY - norm * (bottomY - topY);
      return { ...p, x, y };
    });
  }, [points]);

  const linePath = useMemo(() => buildCatmullRomPath(coords), [coords]);
  const areaPath = useMemo(() => {
    if (coords.length === 0) return '';
    const first = coords[0];
    const last = coords[coords.length - 1];
    return `${linePath} L ${last.x.toFixed(1)} 56 L ${first.x.toFixed(1)} 56 Z`;
  }, [coords, linePath]);

  return (
    <div className="my-2.5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[74px] w-full overflow-visible"
        role="img"
        aria-label="Почасовой график температуры"
      >
        <defs>
          <linearGradient id="hourly-temp-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={fillColor} stopOpacity="0.24" />
            <stop offset="100%" stopColor={fillColor} stopOpacity="0" />
          </linearGradient>
        </defs>

        {areaPath && <path d={areaPath} fill="url(#hourly-temp-fill)" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}

        {coords.map((pt, idx) => (
          <g key={`${pt.timeLabel}-${idx}`}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r="2.6"
              fill="#111216"
              stroke={strokeColor}
              strokeWidth="1.6"
            />
            <text
              x={pt.x}
              y={pt.y - 7}
              textAnchor="middle"
              fill="#E2E8F0"
              fontSize="9.5"
              fontWeight="600"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {pt.tempC}°
            </text>
            <text
              x={pt.x}
              y={70}
              textAnchor="middle"
              fill="#6B707B"
              fontSize="8.5"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {pt.timeLabel}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};

function formatSparkDayLabel(index: number, total: number): string {
  const daysAgo = total - 1 - index;
  if (daysAgo === 0) return 'Сегодня';
  if (daysAgo === 1) return 'Вчера';
  return `${daysAgo} дн. назад`;
}

const RateSparkline: React.FC<{
  values: number[];
  trend: CurrencyTrend;
  idSuffix: string;
}> = ({ values, trend, idSuffix }) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [chartWidth, setChartWidth] = useState(200);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const height = 38;
  const padX = 5;
  const padY = 6;

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const updateSize = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w >= 60) {
        setChartWidth(w);
      }
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const strokeColor =
    trend === 'up' ? '#4ADE80' : trend === 'down' ? '#F87171' : '#8FA2FF';
  const glowColor =
    trend === 'up'
      ? 'rgba(74, 222, 128, 0.45)'
      : trend === 'down'
      ? 'rgba(248, 113, 113, 0.45)'
      : 'rgba(143, 162, 255, 0.45)';

  const { pts, linePath, areaPath, lastPt } = useMemo(() => {
    const safe = values.length >= 2 ? values : [values[0] ?? 1, values[0] ?? 1];
    const min = Math.min(...safe);
    const max = Math.max(...safe);
    const span = Math.max(0.01, max - min);

    const points = safe.map((v, idx) => ({
      value: v,
      x: padX + (idx / (safe.length - 1)) * (chartWidth - padX * 2),
      y: height - padY - ((v - min) / span) * (height - padY * 2),
    }));

    const line = buildCatmullRomPath(points);
    const first = points[0];
    const last = points[points.length - 1];
    const area = `${line} L ${last.x.toFixed(1)} ${height} L ${first.x.toFixed(1)} ${height} Z`;

    return { pts: points, linePath: line, areaPath: area, lastPt: last };
  }, [values, chartWidth]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!wrapperRef.current || pts.length === 0) return;
    const rect = wrapperRef.current.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    let nearest = 0;
    let bestDist = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const d = Math.abs(pts[i].x - relX);
      if (d < bestDist) {
        bestDist = d;
        nearest = i;
      }
    }
    setHoverIdx(nearest);
  };

  const activePt = hoverIdx !== null && pts[hoverIdx] ? pts[hoverIdx] : null;
  const gradId = `rate-spark-${idSuffix}`;

  return (
    <div
      ref={wrapperRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHoverIdx(null)}
      className="relative mx-1.5 flex h-[38px] min-w-[84px] flex-1 items-center sm:mx-3"
    >
      <svg
        viewBox={`0 0 ${chartWidth} ${height}`}
        className="h-[38px] w-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.25" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
          </linearGradient>
        </defs>

        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinecap="round"
        />

        {activePt && (
          <>
            <line
              x1={activePt.x}
              y1={2}
              x2={activePt.x}
              y2={height - 2}
              stroke="rgba(255,255,255,0.16)"
              strokeDasharray="2 2"
              strokeWidth="1"
            />
            <circle
              cx={activePt.x}
              cy={activePt.y}
              r="3.8"
              fill="#111216"
              stroke={strokeColor}
              strokeWidth="2"
            />
          </>
        )}

        {/* Светящаяся точка на последнем актуальном значении */}
        <circle cx={lastPt.x} cy={lastPt.y} r="6.5" fill={glowColor} opacity="0.32" />
        <circle cx={lastPt.x} cy={lastPt.y} r="2.8" fill={strokeColor} />
      </svg>

      {activePt && hoverIdx !== null && (
        <div
          style={{
            left: `${Math.min(86, Math.max(14, (activePt.x / chartWidth) * 100))}%`,
          }}
          className="pointer-events-none absolute -top-8 z-20 -translate-x-1/2 rounded-lg border border-white/15 bg-[#0B0C10]/95 px-2 py-0.5 text-[10px] font-medium whitespace-nowrap text-[#F5F5F7] shadow-lg backdrop-blur-sm tabular-nums"
        >
          <span className="font-mono font-semibold">{activePt.value.toFixed(2)} ₽</span>
          <span className="ml-1 text-[#8E929B]">
            · {formatSparkDayLabel(hoverIdx, pts.length)}
          </span>
        </div>
      )}
    </div>
  );
};

function formatTemp(tempC: number): string {
  return `${tempC}°`;
}

function formatCurrencyPct(pct?: number, delta?: number): {
  text: string;
  tone: 'up' | 'down' | 'neutral';
} {
  if (typeof pct === 'number' && Number.isFinite(pct) && Math.abs(pct) >= 0.005) {
    if (pct > 0) {
      return { text: `▲ +${pct.toFixed(2)}%`, tone: 'up' };
    }
    return { text: `▼ ${pct.toFixed(2)}%`, tone: 'down' };
  }
  if (typeof delta === 'number' && Number.isFinite(delta) && Math.abs(delta) >= 0.005) {
    if (delta > 0) {
      return { text: `▲ +${delta.toFixed(2)} ₽`, tone: 'up' };
    }
    return { text: `▼ ${delta.toFixed(2)} ₽`, tone: 'down' };
  }
  return { text: '0.00%', tone: 'neutral' };
}

function formatRussianTargetDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const day = d.getDate();
  const month = RUSSIAN_MONTHS_GENITIVE[d.getMonth()] ?? '';
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

function formatNumberRub(value: number): string {
  return value.toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatUtcOffsetLabel(now: Date): string {
  const offsetMin = -now.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const absMin = Math.abs(offsetMin);
  const hours = Math.floor(absMin / 60);
  const mins = absMin % 60;
  return mins === 0
    ? `UTC${sign}${hours}`
    : `UTC${sign}${hours}:${String(mins).padStart(2, '0')}`;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  now,
  todayKey,
  todayStats,
  widgets,
  countdowns,
  quickLinks,
  selectedCurrencies,
  onUpdateCurrencies,
  onCreateCountdown,
  onUpdateCountdown,
  onDeleteCountdown,
  onCreateQuickLink,
  onUpdateQuickLink,
  onDeleteQuickLink,
  onOpenStorageSettings,
}) => {
  const weather = widgets?.weather ?? null;
  const rates = widgets?.rates ?? null;

  const activeCurrencies = useMemo(
    () => normalizeSelectedCurrencies(selectedCurrencies ?? DEFAULT_CURRENCIES),
    [selectedCurrencies]
  );

  const [countdownModalOpen, setCountdownModalOpen] = useState(false);
  const [editingCountdown, setEditingCountdown] = useState<CountdownItem | null>(null);

  const [quickLinkModalOpen, setQuickLinkModalOpen] = useState(false);
  const [editingQuickLink, setEditingQuickLink] = useState<QuickLinkEntry | null>(null);

  const [currencySettingsOpen, setCurrencySettingsOpen] = useState(false);
  const [activeConverter, setActiveConverter] = useState<CurrencyTicker | null>(null);
  const [converterInput, setConverterInput] = useState('100');

  const todayMidnightMs = useMemo(() => startOfLocalDay(now).getTime(), [now]);

  const utcLabel = useMemo(() => formatUtcOffsetLabel(now), [now]);

  const dayProgressPct = useMemo(() => {
    const elapsedSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    return Math.min(100, Math.max(0, Math.round((elapsedSec / 86400) * 100)));
  }, [now]);

  const atmosphere = useMemo(
    () => getWeatherAtmosphere(weather?.tempC, weather?.weatherCode),
    [weather?.tempC, weather?.weatherCode]
  );

  const hourlyPoints = useMemo(() => {
    if (!weather) return [];
    if (weather.hourlyTemps && weather.hourlyTemps.length >= 4) {
      return weather.hourlyTemps;
    }
    return buildFallbackClientHourly(now, weather.tempC, weather.forecast?.[0]?.tempC);
  }, [weather, now]);

  const rateEntries = useMemo(() => {
    if (!rates) return [] as CurrencyRateEntry[];

    return activeCurrencies
      .map((code): CurrencyRateEntry | null => {
        const fromItems = rates.items?.[code];
        if (fromItems) return fromItems;
        if (code === 'USD') {
          const prev = rates.usd - (rates.usdDelta ?? 0);
          return {
            code: 'USD',
            label: 'курс $',
            symbol: '$',
            valueRub: rates.usd,
            deltaRub: rates.usdDelta,
            changePct: rates.usdChangePct,
            trend: rates.usdTrend,
            history:
              rates.usdHistory && rates.usdHistory.length >= 2
                ? rates.usdHistory
                : [prev, rates.usd],
          };
        }
        if (code === 'EUR') {
          const prev = rates.eur - (rates.eurDelta ?? 0);
          return {
            code: 'EUR',
            label: 'курс €',
            symbol: '€',
            valueRub: rates.eur,
            deltaRub: rates.eurDelta,
            changePct: rates.eurChangePct,
            trend: rates.eurTrend,
            history:
              rates.eurHistory && rates.eurHistory.length >= 2
                ? rates.eurHistory
                : [prev, rates.eur],
          };
        }
        return null;
      })
      .filter((entry): entry is CurrencyRateEntry => entry !== null);
  }, [rates, activeCurrencies]);

  const parsedConverterAmount = useMemo(() => {
    const normalized = converterInput.replace(',', '.').trim();
    const num = Number(normalized);
    return Number.isFinite(num) && num >= 0 ? num : 0;
  }, [converterInput]);

  const activeConverterEntry = useMemo(
    () => rateEntries.find((entry) => entry.code === activeConverter) ?? null,
    [rateEntries, activeConverter]
  );

  const activeRate = activeConverterEntry?.valueRub ?? 0;

  const handleToggleConverter = (currency: CurrencyTicker) => {
    setActiveConverter((prev) => {
      if (prev === currency) return null;
      setConverterInput(currency === 'BTC' ? '1' : '100');
      return currency;
    });
  };

  const handleToggleActiveCurrency = (code: CurrencyTicker) => {
    if (!onUpdateCurrencies) return;
    if (activeCurrencies.includes(code)) {
      if (activeCurrencies.length <= 1) return;
      const next = activeCurrencies.filter((c) => c !== code);
      if (activeConverter === code) setActiveConverter(null);
      onUpdateCurrencies(next);
    } else {
      onUpdateCurrencies([...activeCurrencies, code]);
    }
  };

  const handleOpenAddCountdown = () => {
    setEditingCountdown(null);
    setCountdownModalOpen(true);
  };

  const handleOpenEditCountdown = (item: CountdownItem) => {
    setEditingCountdown(item);
    setCountdownModalOpen(true);
  };

  const handleSaveCountdown = (values: CountdownFormValues) => {
    if (editingCountdown) {
      onUpdateCountdown(editingCountdown.id, values);
    } else {
      onCreateCountdown(values);
    }
  };

  const handleOpenAddQuickLink = () => {
    setEditingQuickLink(null);
    setQuickLinkModalOpen(true);
  };

  const handleOpenEditQuickLink = (item: QuickLinkEntry) => {
    setEditingQuickLink(item);
    setQuickLinkModalOpen(true);
  };

  const handleSaveQuickLink = (values: QuickLinkFormValues) => {
    if (editingQuickLink) {
      onUpdateQuickLink(editingQuickLink.id, values);
    } else {
      onCreateQuickLink(values);
    }
  };

  return (
    <section
      aria-label="Главная панель"
      className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5"
    >
      {/* Блок 1 (Верхний левый, ~60%): Голографический радар + Часы + Телеметрия дня */}
      <article
        className={`${CARD_SURFACE_CLASS} relative flex flex-col items-center justify-between gap-5 overflow-hidden px-5 py-5 sm:flex-row sm:gap-6 sm:px-7 sm:py-6 lg:col-span-7`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -left-12 h-56 w-56 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(23, 54, 255, 0.12) 0%, transparent 70%)',
          }}
        />

        <div className="relative z-10 flex shrink-0 items-center justify-center">
          <StardustSphere />
        </div>

        <div className="relative z-10 flex min-w-0 flex-1 flex-col items-center text-center sm:items-end sm:text-right">
          {/* Статус-бейдж в стиле космического терминала */}
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#16181F] px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider text-[#A1A8B8] tabular-nums">
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22C55E] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#22C55E]" />
            </span>
            <span>ONLINE · {utcLabel}</span>
          </div>

          <p className="mt-2.5 text-xs font-medium text-[#8E929B] sm:text-sm">
            {formatRussianDateLong(now)}
          </p>

          <time
            dateTime={now.toISOString()}
            className="mt-1 font-mono text-4xl font-semibold tracking-tight text-[#F5F5F7] tabular-nums drop-shadow-[0_0_22px_rgba(23,54,255,0.22)] sm:text-5xl xl:text-[54px]"
          >
            {formatLiveClock(now)}
          </time>

          {/* Прогресс дня + пульс задач/привычек */}
          <div className="mt-3.5 w-full max-w-[340px]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-[#8E929B] tabular-nums">
              <span>
                День: <span className="font-mono font-semibold text-[#A8B6FF]">{dayProgressPct}%</span>
              </span>

              {todayStats && (
                <div className="flex items-center gap-2">
                  <span>
                    Задачи:{' '}
                    <span className="font-mono font-semibold text-[#F5F5F7]">
                      {todayStats.completedTasks}/{todayStats.totalTasks}
                    </span>
                  </span>
                  {todayStats.totalHabits > 0 && (
                    <>
                      <span aria-hidden="true" className="text-white/20">
                        ·
                      </span>
                      <span>
                        Привычки:{' '}
                        <span className="font-mono font-semibold text-[#F5F5F7]">
                          {todayStats.completedHabits}/{todayStats.totalHabits}
                        </span>
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>

            <div
              className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]"
              role="progressbar"
              aria-valuenow={dayProgressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Прогресс текущих суток: ${dayProgressPct}%`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#1736FF] to-[#4D66FF] shadow-[0_0_12px_rgba(23,54,255,0.45)] transition-all duration-500"
                style={{ width: `${dayProgressPct}%` }}
              />
            </div>
          </div>
        </div>
      </article>

      {/* Блок 2 (Верхний правый, ~40%): Атмосферная погода с почасовой кривой */}
      <article
        className={`${CARD_SURFACE_CLASS} relative flex flex-col justify-between overflow-hidden p-6 lg:col-span-5`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: atmosphere.glowBackground }}
        />

        <div className="relative z-10 flex items-center justify-between">
          <h2 className="text-xs font-medium tracking-wide text-[#8E929B]">погода</h2>
          {weather && (
            <span className="text-xs font-medium text-[#CBD5E1]">{weather.condition}</span>
          )}
        </div>

        {weather ? (
          <div className="relative z-10 flex flex-1 flex-col justify-between">
            <div className="mt-2.5 flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {renderWeatherVisual(weather.weatherCode)}
                <div>
                  <span className="text-4xl font-semibold tracking-tight text-[#F5F5F7] tabular-nums sm:text-[42px] sm:leading-none">
                    {weather.tempC}°C
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end text-right text-xs leading-relaxed text-[#8E929B]">
                {onOpenStorageSettings ? (
                  <button
                    type="button"
                    onClick={onOpenStorageSettings}
                    title="Настроить город или геолокацию"
                    className="inline-flex items-center gap-1 font-medium text-[#F5F5F7] transition-colors hover:text-[#8FA2FF]"
                  >
                    <MapPin className="h-3 w-3 text-[#8FA2FF]" aria-hidden="true" />
                    <span>{weather.city}</span>
                  </button>
                ) : (
                  <p className="font-medium text-[#F5F5F7]">{weather.city}</p>
                )}
                <p className="tabular-nums">
                  ощущается как {weather.feelsLikeC ?? weather.tempC}°C
                </p>
                {typeof weather.windSpeedMs === 'number' && (
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-[#CBD5E1] tabular-nums">
                    <Wind className="h-3 w-3 text-[#8FA2FF]" aria-hidden="true" />
                    <span>{weather.windSpeedMs} м/с</span>
                  </span>
                )}
              </div>
            </div>

            {hourlyPoints.length > 0 && (
              <HourlyTempSpline
                points={hourlyPoints}
                strokeColor={atmosphere.strokeColor}
                fillColor={atmosphere.fillColor}
              />
            )}

            {weather.forecast && weather.forecast.length > 0 && (
              <div className="flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-xs text-[#8E929B]">
                {weather.forecast.map((day, idx) => (
                  <div key={`${day.dayLabel}-${idx}`} className="flex items-center gap-1.5">
                    <span>{day.dayLabel}</span>
                    <span className="font-semibold text-[#F5F5F7] tabular-nums">
                      {formatTemp(day.tempC)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="relative z-10 my-4 space-y-3">
            <div className="flex items-center gap-3">
              <span className="h-7 w-7 animate-pulse rounded-full bg-white/[0.06]" />
              <span className="h-9 w-24 animate-pulse rounded-xl bg-white/[0.06]" />
            </div>
            <div className="h-12 w-full animate-pulse rounded-xl bg-white/[0.04]" />
            <div className="h-4 w-44 animate-pulse rounded-lg bg-white/[0.05]" />
          </div>
        )}
      </article>

      {/* Блок 3 (Средний левый, ~60%): Обратный отсчёт */}
      <article className={`${CARD_SURFACE_CLASS} flex flex-col justify-between p-6 lg:col-span-7`}>
        <div className="mb-3.5 flex items-center justify-between gap-3">
          <h2 className="text-xs font-medium tracking-wide text-[#8E929B]">
            обратный отсчёт
          </h2>
          <button
            type="button"
            onClick={handleOpenAddCountdown}
            title="Добавить событие"
            aria-label="Добавить обратный отсчёт"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1736FF] text-white shadow-[0_0_14px_rgba(23,54,255,0.4)] transition-colors hover:bg-[#4D66FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4D66FF]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {countdowns.length === 0 ? (
          <div className="flex flex-1 items-center justify-between py-4 text-xs text-[#8E929B]">
            <span>События обратного отсчёта ещё не добавлены.</span>
            <button
              type="button"
              onClick={handleOpenAddCountdown}
              className="font-medium text-[#8FA2FF] underline underline-offset-4 hover:text-[#A8B6FF]"
            >
              Добавить
            </button>
          </div>
        ) : (
          <ul className="space-y-4">
            {countdowns.map((item) => {
              const theme = COUNTDOWN_COLOR_THEMES[item.color] ?? COUNTDOWN_COLOR_THEMES.blue;
              const targetMs = parseDateKey(item.targetDate).getTime();
              const startMs = parseDateKey(item.startDate).getTime();
              const diffDays = Math.round((targetMs - todayMidnightMs) / 86_400_000);

              let progressPct = 0;
              if (diffDays <= 0) {
                progressPct = 100;
              } else if (targetMs > startMs && todayMidnightMs > startMs) {
                const rawPct = ((todayMidnightMs - startMs) / (targetMs - startMs)) * 100;
                progressPct = Math.max(4, Math.min(100, Math.round(rawPct)));
              } else {
                progressPct = 4;
              }

              const daysText =
                diffDays > 0
                  ? `${diffDays} дн.`
                  : diffDays === 0
                  ? 'Сегодня'
                  : 'Завершено';

              return (
                <li key={item.id} className="group">
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEditCountdown(item)}
                        className="truncate text-left text-sm font-medium text-[#F5F5F7] transition-colors hover:text-white focus-visible:outline-none focus-visible:underline"
                      >
                        {item.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenEditCountdown(item)}
                        aria-label={`Редактировать: ${item.title}`}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#8E929B] opacity-0 transition-opacity hover:bg-white/[0.06] hover:text-[#F5F5F7] group-hover:opacity-100 focus-visible:opacity-100"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex shrink-0 items-baseline gap-2.5 whitespace-nowrap">
                      <span className="text-[11px] text-[#6B707B] tabular-nums">
                        {formatRussianTargetDate(item.targetDate)}
                      </span>
                      <span className="font-mono text-sm font-semibold text-[#F5F5F7] tabular-nums sm:text-base">
                        {daysText}
                      </span>
                    </div>
                  </div>

                  <div
                    className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]"
                    role="progressbar"
                    aria-valuenow={progressPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${item.title}: прогресс ${progressPct}%`}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${progressPct}%`,
                        backgroundColor: theme.accent,
                        boxShadow: `0 0 10px ${theme.glow}`,
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </article>

      {/* Блок 4 (Средний правый, ~40%): Курсы валют со широкими графиками и мини-конвертером */}
      <article className={`${CARD_SURFACE_CLASS} flex flex-col justify-between p-6 lg:col-span-5`}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-medium tracking-wide text-[#8E929B]">курсы валют</h2>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-[#6B707B]">нажмите для расчёта</span>
            {onUpdateCurrencies && (
              <button
                type="button"
                onClick={() => setCurrencySettingsOpen((v) => !v)}
                aria-expanded={currencySettingsOpen}
                aria-label="Настроить валюты"
                title="Настроить отображаемые валюты"
                className={`flex h-6 w-6 items-center justify-center rounded-full border transition-colors ${
                  currencySettingsOpen
                    ? 'border-[#1736FF]/60 bg-[#1736FF]/20 text-[#8FA2FF]'
                    : 'border-white/[0.08] bg-white/[0.04] text-[#8E929B] hover:border-white/20 hover:text-[#F5F5F7]'
                }`}
              >
                <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {currencySettingsOpen && onUpdateCurrencies && (
          <div className="mt-3 rounded-2xl border border-white/[0.08] bg-[#16181D] p-2.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#8E929B]">
                Отображаемые валюты и активы
              </span>
              <button
                type="button"
                onClick={() => setCurrencySettingsOpen(false)}
                aria-label="Закрыть настройки валют"
                className="text-[#6B707B] hover:text-[#F5F5F7]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {AVAILABLE_CURRENCIES.map((cur) => {
                const enabled = activeCurrencies.includes(cur.code);
                return (
                  <button
                    key={cur.code}
                    type="button"
                    onClick={() => handleToggleActiveCurrency(cur.code)}
                    aria-pressed={enabled}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      enabled
                        ? 'border-[#1736FF]/70 bg-[#1736FF]/20 text-[#A8B6FF]'
                        : 'border-white/[0.08] bg-[#111216] text-[#8E929B] hover:border-white/20 hover:text-[#F5F5F7]'
                    }`}
                  >
                    {enabled ? '✓ ' : ''}
                    {cur.code}
                    {cur.code !== 'TON' ? ` (${cur.symbol})` : ''}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {rates ? (
          <div className="mt-2.5 flex flex-1 flex-col justify-between">
            <div className="divide-y divide-white/[0.05]">
              {rateEntries.map((entry) => {
                const pct = formatCurrencyPct(entry.changePct, entry.deltaRub);
                const series =
                  entry.history && entry.history.length >= 2
                    ? entry.history
                    : [entry.valueRub - (entry.deltaRub ?? 0), entry.valueRub];
                const formattedRub =
                  entry.valueRub >= 10_000
                    ? Math.round(entry.valueRub).toLocaleString('ru-RU')
                    : entry.valueRub.toFixed(2);

                return (
                  <button
                    key={entry.code}
                    type="button"
                    onClick={() => handleToggleConverter(entry.code)}
                    aria-expanded={activeConverter === entry.code}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-1.5 py-2.5 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1736FF] ${
                      activeConverter === entry.code ? 'bg-white/[0.04]' : ''
                    }`}
                  >
                    <div className="w-[68px] shrink-0">
                      <span className="block text-sm font-medium text-[#8E929B]">
                        {entry.label}
                      </span>
                      {entry.isCrypto && typeof entry.valueUsd === 'number' && (
                        <span className="block font-mono text-[10px] text-[#6B707B] tabular-nums">
                          ${entry.valueUsd.toLocaleString('en-US')}
                        </span>
                      )}
                    </div>

                    <RateSparkline
                      values={series}
                      trend={pct.tone}
                      idSuffix={entry.code.toLowerCase()}
                    />

                    <div className="flex shrink-0 items-baseline gap-2 whitespace-nowrap">
                      <span className="text-base font-semibold text-[#F5F5F7] tabular-nums sm:text-lg">
                        {formattedRub} ₽
                      </span>
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          pct.tone === 'up'
                            ? 'text-[#4ADE80]'
                            : pct.tone === 'down'
                            ? 'text-[#F87171]'
                            : 'text-[#8E929B]'
                        }`}
                      >
                        {pct.text}
                      </span>
                    </div>
                  </button>
                );
              })}

              {activeCurrencies.some((c) => !rateEntries.some((r) => r.code === c)) && (
                <div className="py-2 text-[11px] text-[#6B707B]">
                  Загрузка выбранных котировок...
                </div>
              )}
            </div>

            {activeConverter && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#16181D] px-3 py-2">
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={converterInput}
                    onChange={(e) => setConverterInput(e.target.value)}
                    aria-label="Сумма для конвертации"
                    className="w-20 rounded-xl border border-white/[0.08] bg-[#111216] px-2.5 py-1 font-mono text-xs font-semibold text-[#F5F5F7] tabular-nums focus:border-[#1736FF] focus:outline-none"
                  />
                  <span className="text-xs font-semibold text-[#8E929B]">
                    {CURRENCY_META_MAP[activeConverter]?.symbol ?? activeConverter}
                  </span>
                  <span className="text-xs text-[#6B707B]">=</span>
                  <span className="font-mono text-sm font-semibold text-[#8FA2FF] tabular-nums">
                    {formatNumberRub(parsedConverterAmount * activeRate)} ₽
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveConverter(null);
                    setConverterInput('100');
                  }}
                  aria-label="Закрыть конвертер"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[#8E929B] transition-colors hover:bg-white/[0.06] hover:text-[#F5F5F7]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="h-6 w-full animate-pulse rounded-lg bg-white/[0.05]" />
            <div className="h-6 w-full animate-pulse rounded-lg bg-white/[0.05]" />
          </div>
        )}
      </article>

      {/* Блок 5 (Нижний, 100% ширины): Настраиваемые быстрые ссылки */}
      <article className={`${CARD_SURFACE_CLASS} p-5 sm:px-6 sm:py-5 lg:col-span-12`}>
        <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <Zap className="h-3.5 w-3.5 text-[#FBBF24]" aria-hidden="true" />
              <h2 className="text-xs font-medium tracking-wide text-[#8E929B]">
                быстрые ссылки
              </h2>
            </div>

            <button
              type="button"
              onClick={handleOpenAddQuickLink}
              title="Добавить быструю ссылку"
              aria-label="Добавить быструю ссылку"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1736FF] text-white shadow-[0_0_14px_rgba(23,54,255,0.4)] transition-colors hover:bg-[#4D66FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4D66FF] sm:hidden"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {quickLinks.length === 0 ? (
              <button
                type="button"
                onClick={handleOpenAddQuickLink}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-dashed border-white/[0.15] bg-[#181A20]/60 px-4 py-1.5 text-xs font-medium text-[#8FA2FF] transition-colors hover:border-[#1736FF]/60 hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Добавить ссылку</span>
              </button>
            ) : (
              quickLinks.map((item) => (
                <QuickLinkPill
                  key={item.id}
                  item={item}
                  onEdit={handleOpenEditQuickLink}
                  onDelete={onDeleteQuickLink}
                />
              ))
            )}

            <button
              type="button"
              onClick={handleOpenAddQuickLink}
              title="Добавить быструю ссылку"
              aria-label="Добавить быструю ссылку"
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1736FF] text-white shadow-[0_0_14px_rgba(23,54,255,0.4)] transition-colors hover:bg-[#4D66FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4D66FF] sm:flex"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>

      <CountdownModal
        isOpen={countdownModalOpen}
        todayKey={todayKey}
        editingItem={editingCountdown}
        onClose={() => setCountdownModalOpen(false)}
        onSave={handleSaveCountdown}
        onDelete={onDeleteCountdown}
      />

      <QuickLinkModal
        isOpen={quickLinkModalOpen}
        editingLink={editingQuickLink}
        onClose={() => setQuickLinkModalOpen(false)}
        onSave={handleSaveQuickLink}
      />
    </section>
  );
};
