'use client';

import Link from 'next/link';
import { useLanguage } from '@/components/LanguageProvider';

export function HomeContent({ signedIn }: { signedIn: boolean }) {
  const { t } = useLanguage();

  return (
    <div className="mx-auto max-w-2xl py-14 sm:py-20">
      <h1 className="font-serif-display text-4xl leading-[1.15] tracking-tight text-[var(--ink)] sm:text-5xl">
        {t.home.headline1}
        <br />
        {t.home.headline2}
      </h1>

      <p className="mt-5 max-w-lg text-base leading-relaxed text-[var(--muted)]">
        {t.home.sub}
      </p>

      <div className="mt-8 flex items-center gap-4">
        {signedIn ? (
          <Link
            href="/lobby"
            className="border border-[var(--ink)] bg-[var(--ink)] px-5 py-2.5 text-sm font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)]"
          >
            {t.home.ctaMatch}
          </Link>
        ) : (
          <Link
            href="/auth/register"
            className="border border-[var(--ink)] bg-[var(--ink)] px-5 py-2.5 text-sm font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)]"
          >
            {t.invite.ctaRegister}
          </Link>
        )}
        <Link
          href="/jury"
          className="border border-[var(--line-strong)] px-5 py-2.5 text-sm text-[var(--ink)] transition hover:border-[var(--ink)]"
        >
          {t.home.ctaJury}
        </Link>
      </div>

      <ol className="mt-16 divide-y divide-[var(--line)] border-y border-[var(--line)] text-sm">
        <li className="grid grid-cols-[64px_1fr] gap-4 py-4">
          <span className="font-mono-tabular text-xs text-[var(--muted)]">01</span>
          <span className="text-[var(--ink)]">{t.home.rule1}</span>
        </li>
        <li className="grid grid-cols-[64px_1fr] gap-4 py-4">
          <span className="font-mono-tabular text-xs text-[var(--muted)]">02</span>
          <span className="text-[var(--ink)]">{t.home.rule2}</span>
        </li>
        <li className="grid grid-cols-[64px_1fr] gap-4 py-4">
          <span className="font-mono-tabular text-xs text-[var(--muted)]">03</span>
          <span className="text-[var(--ink)]">{t.home.rule3}</span>
        </li>
      </ol>
    </div>
  );
}
