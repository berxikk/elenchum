'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useLanguage } from '@/components/LanguageProvider';

export default function LoginPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isSupabaseConfigured()) {
      setError(t.auth.errEnv);
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);

    if (authError) {
      setError(authError.message);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const nextPath = params.get('next');
    const safeNext =
      nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//')
        ? nextPath
        : '/lobby';
    router.push(safeNext);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-sm py-12">
      <h1 className="font-serif-display text-3xl text-[var(--ink)]">
        {t.auth.loginTitle}
      </h1>

      {error && (
        <p className="mt-4 border-l-2 border-[var(--accent-con)] pl-3 text-sm text-[var(--accent-con)]">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <div>
          <label className="block text-xs text-[var(--muted)]">{t.auth.email}</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 w-full border-b border-[var(--line-strong)] bg-transparent py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="block text-xs text-[var(--muted)]">
              {t.auth.password}
            </label>
            <Link
              href="/auth/forgot-password"
              className="text-xs text-[var(--muted)] hover:text-[var(--ink)] hover:underline underline-offset-4"
            >
              {t.auth.forgotPassword}
            </Link>
          </div>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 w-full border-b border-[var(--line-strong)] bg-transparent py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full border border-[var(--ink)] bg-[var(--ink)] py-2.5 text-sm font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)] disabled:opacity-40"
        >
          {loading ? t.auth.wait : t.auth.submitLogin}
        </button>
      </form>

      <p className="mt-8 text-xs text-[var(--muted)]">
        {t.auth.noAccount}{' '}
        <Link
          href="/auth/register"
          className="text-[var(--ink)] underline underline-offset-4"
        >
          {t.nav.register}
        </Link>
      </p>
    </div>
  );
}
