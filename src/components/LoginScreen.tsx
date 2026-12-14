import React, { useState } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';

interface LoginScreenProps {
  mode?: 'server' | 'local';
  onLogin: (password: string) => Promise<string | null>;
  onBack?: () => void;
  backLabel?: string;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  mode = 'server',
  onLogin,
  onBack,
  backLabel = 'Назад',
}) => {
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim() || submitting) return;

    setSubmitting(true);
    setError(null);
    const errMsg = await onLogin(password);
    if (errMsg) {
      setError(errMsg);
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#000000] px-4 text-[#F5F5F7]">
      <div className="w-full max-w-[380px] rounded-[24px] border border-white/[0.07] bg-[#111216] p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] sm:p-7">
        <div className="mb-6 flex items-center gap-3">
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect x="2" y="2" width="9" height="9" rx="2.3" fill="#FFFFFF" />
            <path
              d="M13 2 Q17.5 5.9 22 2 Q18.1 6.5 22 11 Q17.5 7.1 13 11 Q16.9 6.5 13 2 Z"
              fill="#FFFFFF"
            />
            <rect x="2" y="13" width="9" height="9" rx="2.3" fill="#FFFFFF" />
            <rect x="13" y="13" width="9" height="9" rx="2.3" fill="#FFFFFF" />
          </svg>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[#F5F5F7]">GitTask</h1>
            <p className="text-xs text-[#8E929B]">
              {mode === 'local'
                ? 'Локальная защита (PIN / пароль)'
                : 'Личный сервер синхронизации'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="gittask-password"
              className="mb-1.5 block text-xs font-medium text-[#8E929B]"
            >
              {mode === 'local' ? 'PIN-код или локальный пароль' : 'Пароль доступа'}
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8E929B]"
                aria-hidden="true"
              />
              <input
                id="gittask-password"
                type="password"
                autoComplete="current-password"
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'local' ? 'Введите PIN-код или пароль' : 'Введите пароль'}
                className="w-full rounded-2xl border border-white/[0.06] bg-[#181A20] py-3 pr-4 pl-10 text-sm text-[#F5F5F7] placeholder-[#6B707B] transition-colors focus:border-[#1736FF] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-[#F87171]/30 bg-[#F87171]/10 px-3 py-2 text-xs text-[#FCA5A5]"
            >
              {error}
            </p>
          )}

          <div className="space-y-2.5">
            <button
              type="submit"
              disabled={submitting || !password.trim()}
              className="w-full rounded-2xl bg-[#1736FF] px-4 py-3 text-sm font-semibold text-white shadow-[0_0_18px_rgba(23,54,255,0.35)] transition-colors hover:bg-[#4D66FF] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
            >
              {submitting ? 'Проверка...' : mode === 'local' ? 'Разблокировать' : 'Войти'}
            </button>

            {onBack && (
              <button
                type="button"
                onClick={onBack}
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-[#181A20] px-4 py-2.5 text-sm font-medium text-[#CBD5E1] transition-colors hover:border-white/[0.16] hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>{backLabel}</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
