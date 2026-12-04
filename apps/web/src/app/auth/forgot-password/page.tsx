'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useLanguage } from '@/components/LanguageProvider';

export default function ForgotPasswordPage() {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isSupabaseConfigured()) {
      setError(t.auth.errEnv);
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
      }
    );
    setLoading(false);

    if (resetError) {
      setError(resetError.message);
      return;
    }

    setSent(true);
  }

  return (
    <div className="mx-auto max-w-sm py-12">
      <h1 className="font-serif-display text-3xl text-[var(--ink)]">
        {t.auth.forgotTitle}
      </h1>
      <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
        {t.auth.forgotSub}
      </p>

      {error && (
        <p className="mt-4 border-l-2 border-[var(--accent-con)] pl-3 text-sm text-[var(--accent-con)]">
          {error}
        </p>
      )}

      {sent ? (
        <p className="mt-6 border-l-2 border-[var(--accent-pro)] pl-3 text-sm text-[var(--accent-pro)]">
          {t.auth.resetLinkSent}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label className="block text-xs text-[var(--muted)]">
              {t.auth.email}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full border-b border-[var(--line-strong)] bg-transparent py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full border border-[var(--ink)] bg-[var(--ink)] py-2.5 text-sm font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)] disabled:opacity-40"
          >
            {loading ? t.auth.wait : t.auth.sendResetLink}
          </button>
        </form>
      )}

      <p className="mt-8 text-xs text-[var(--muted)]">
        <Link
          href="/auth/login"
          className="text-[var(--ink)] underline underline-offset-4"
        >
          {t.auth.backToLogin}
        </Link>
      </p>
    </div>
  );
}
