import React, { useEffect, useMemo, useState } from 'react';
import { Globe, X } from 'lucide-react';
import { QuickLinkEntry } from '../types/productivity';

export interface QuickLinkFormValues {
  title: string;
  url: string;
  accentColor: string;
}

const ACCENT_SWATCHES = [
  { color: '#1736FF', label: 'Электрик' },
  { color: '#38BDF8', label: 'Голубой' },
  { color: '#34D399', label: 'Изумрудный' },
  { color: '#FBBF24', label: 'Янтарный' },
  { color: '#FB7185', label: 'Коралловый' },
  { color: '#F5F5F7', label: 'Белый' },
];

export function normalizeQuickLinkUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function extractDomainFromUrl(raw: string): string | null {
  const normalized = normalizeQuickLinkUrl(raw);
  if (!normalized) return null;
  try {
    const parsed = new URL(normalized);
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return parsed.hostname || null;
    }
    return parsed.hostname;
  } catch {
    return null;
  }
}

interface QuickLinkModalProps {
  isOpen: boolean;
  editingLink: QuickLinkEntry | null;
  onClose: () => void;
  onSave: (values: QuickLinkFormValues) => void;
}

export const QuickLinkModal: React.FC<QuickLinkModalProps> = ({
  isOpen,
  editingLink,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [accentColor, setAccentColor] = useState('#1736FF');
  const [faviconFailed, setFaviconFailed] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingLink) {
      setTitle(editingLink.title);
      setUrl(editingLink.url);
      setAccentColor(editingLink.accentColor ?? '#1736FF');
    } else {
      setTitle('');
      setUrl('');
      setAccentColor('#1736FF');
    }
    setFaviconFailed(false);
  }, [isOpen, editingLink]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const domain = useMemo(() => extractDomainFromUrl(url), [url]);
  const faviconUrl = domain
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`
    : null;

  useEffect(() => {
    setFaviconFailed(false);
  }, [faviconUrl]);

  if (!isOpen) return null;

  const normalizedUrl = normalizeQuickLinkUrl(url);
  const isValid = title.trim().length > 0 && Boolean(domain);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    onSave({
      title: title.trim(),
      url: normalizedUrl,
      accentColor,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-link-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-white/[0.08] bg-[#111216] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="quick-link-modal-title" className="text-base font-semibold text-[#F5F5F7]">
              {editingLink ? 'Редактировать ссылку' : 'Новая быстрая ссылка'}
            </h2>
            <p className="mt-0.5 text-xs text-[#8E929B]">
              Иконка сайта подтянется автоматически по домену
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
              htmlFor="qlink-title-input"
              className="mb-1.5 block text-xs font-medium text-[#8E929B]"
            >
              Название
            </label>
            <input
              id="qlink-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например: Stepik, ФИПИ, VPS"
              autoFocus
              maxLength={40}
              className="w-full rounded-2xl border border-white/[0.08] bg-[#16181D] px-4 py-2.5 text-sm text-[#F5F5F7] placeholder-[#8E929B]/60 focus:border-[#1736FF] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="qlink-url-input"
              className="mb-1.5 block text-xs font-medium text-[#8E929B]"
            >
              URL-адрес
            </label>
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/[0.08] bg-[#16181D]">
                {faviconUrl && !faviconFailed ? (
                  <img
                    src={faviconUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={() => setFaviconFailed(true)}
                    className="h-5 w-5 rounded-sm object-contain"
                  />
                ) : (
                  <Globe className="h-4 w-4" style={{ color: accentColor }} aria-hidden="true" />
                )}
              </div>

              <input
                id="qlink-url-input"
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="stepik.org или https://fipi.ru"
                className="min-w-0 flex-1 rounded-2xl border border-white/[0.08] bg-[#16181D] px-4 py-2.5 text-sm text-[#F5F5F7] placeholder-[#8E929B]/60 focus:border-[#1736FF] focus:outline-none"
              />
            </div>
            {url.trim() && !/^https?:\/\//i.test(url.trim()) && (
              <p className="mt-1.5 text-[11px] text-[#8E929B]">
                Будет сохранено как <span className="text-[#8FA2FF]">{normalizedUrl}</span>
              </p>
            )}
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-[#8E929B]">
              Резервный цвет иконки
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              {ACCENT_SWATCHES.map((swatch) => {
                const selected = accentColor.toLowerCase() === swatch.color.toLowerCase();
                return (
                  <button
                    key={swatch.color}
                    type="button"
                    onClick={() => setAccentColor(swatch.color)}
                    aria-label={swatch.label}
                    aria-pressed={selected}
                    title={swatch.label}
                    style={{ backgroundColor: swatch.color }}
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

          <div className="flex items-center justify-end gap-2 border-t border-white/[0.06] pt-4">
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
              {editingLink ? 'Сохранить' : 'Добавить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
