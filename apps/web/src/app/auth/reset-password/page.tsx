'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useLanguage } from '@/components/LanguageProvider';

const WEAK_PATTERNS = [
  '123456',
  'qwerty',
  'password',
  'parola',
  'sifre',
  'admin',
  'abcdef',
  '000000',
  '111111',
];

function evaluatePassword(password: string) {
  const lower = password.toLowerCase();
  const checks = {
    minLength: password.length >= 8,
    upper: /[A-ZÇĞİÖŞÜÄÖÜ]/.test(password),
    lower: /[a-zçğıöşüäöüß]/.test(password),
    digit: /[0-9]/.test(password),
    special: /[^A-Za-zÇĞİÖŞÜçğıöşüÄÖÜäöüß0-9\s]/.test(password),
    noSpaces: !/\s/.test(password),
    noWeakPattern:
      password.length === 0 ||
      (!WEAK_PATTERNS.some((p) => lower.includes(p)) &&
        !/(.)\1{3,}/.test(password)),
  };

  const isStrong =
    checks.minLength &&
    checks.upper &&
    checks.lower &&
    checks.digit &&
    checks.special &&
    checks.noSpaces &&
    checks.noWeakPattern;

  return { checks, isStrong };
}

export default function ResetPasswordPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const { checks, isStrong } = useMemo(
    () => evaluatePassword(password),
    [password]
  );
  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isSupabaseConfigured()) {
      setError(t.auth.errEnv);
      return;
    }

    if (!isStrong) {
      setError(t.auth.errWeakPw);
      return;
    }

    if (!passwordsMatch) {
      setError(t.auth.errMismatch);
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setDone(true);
    setTimeout(() => {
      router.push('/lobby');
      router.refresh();
    }, 1200);
  }

  return (
    <div className="mx-auto max-w-sm py-12">
      <h1 className="font-serif-display text-3xl text-[var(--ink)]">
        {t.auth.resetTitle}
      </h1>

      {error && (
        <p className="mt-4 border-l-2 border-[var(--accent-con)] pl-3 text-sm text-[var(--accent-con)]">
          {error}
        </p>
      )}

      {done ? (
        <p className="mt-6 border-l-2 border-[var(--accent-pro)] pl-3 text-sm text-[var(--accent-pro)]">
          {t.auth.passwordUpdated}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label className="block text-xs text-[var(--muted)]">
              {t.auth.newPassword}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full border-b border-[var(--line-strong)] bg-transparent py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
            />
            <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 font-mono-tabular text-[11px]">
              <PasswordRule ok={checks.minLength} label={t.auth.pwMin} />
              <PasswordRule ok={checks.upper} label={t.auth.pwUpper} />
              <PasswordRule ok={checks.lower} label={t.auth.pwLower} />
              <PasswordRule ok={checks.digit} label={t.auth.pwDigit} />
              <PasswordRule ok={checks.special} label={t.auth.pwSpecial} />
              <PasswordRule
                ok={checks.noWeakPattern && checks.noSpaces}
                label={t.auth.pwSafe}
              />
            </ul>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs text-[var(--muted)]">
                {t.auth.confirmPassword}
              </label>
              {confirmPassword.length > 0 && !passwordsMatch && (
                <span className="font-mono-tabular text-[11px] text-[var(--accent-con)]">
                  {t.auth.mismatch}
                </span>
              )}
            </div>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1.5 w-full border-b border-[var(--line-strong)] bg-transparent py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !isStrong || !passwordsMatch}
            className="w-full border border-[var(--ink)] bg-[var(--ink)] py-2.5 text-sm font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)] disabled:opacity-35"
          >
            {loading ? t.auth.wait : t.auth.updatePassword}
          </button>
        </form>
      )}
    </div>
  );
}

function PasswordRule({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className={ok ? 'text-[var(--accent-pro)]' : 'text-[var(--muted)]'}>
      {ok ? '✓' : '·'} {label}
    </li>
  );
}
