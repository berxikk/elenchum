'use client';

import Link from 'next/link';
import { useLanguage } from '@/components/LanguageProvider';

const COPY = {
  en: {
    heading: 'Nothing to debate here.',
    body: 'The page you requested does not exist or has been moved.',
    home: 'Home',
    jury: 'Jury',
  },
  tr: {
    heading: 'Burada tartışılacak bir şey yok.',
    body: 'Aradığın sayfa mevcut değil veya taşınmış.',
    home: 'Ana sayfa',
    jury: 'Jüri',
  },
  de: {
    heading: 'Hier gibt es nichts zu debattieren.',
    body: 'Die gesuchte Seite existiert nicht oder wurde verschoben.',
    home: 'Startseite',
    jury: 'Jury',
  },
};

export default function NotFound() {
  const { lang } = useLanguage();
  const c = COPY[lang] ?? COPY.en;

  return (
    <div className="mx-auto max-w-xl py-20 sm:py-28">
      <p className="font-mono-tabular text-xs uppercase tracking-widest text-[var(--muted)]">
        404
      </p>
      <h1 className="font-serif-display mt-3 text-4xl leading-tight text-[var(--ink)] sm:text-5xl">
        {c.heading}
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-[var(--muted)]">
        {c.body}
      </p>

      <div className="mt-8 flex items-center gap-4">
        <Link
          href="/"
          className="border border-[var(--ink)] bg-[var(--ink)] px-5 py-2.5 text-sm font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)]"
        >
          {c.home}
        </Link>
        <Link
          href="/jury"
          className="border border-[var(--line-strong)] px-5 py-2.5 text-sm text-[var(--ink)] transition hover:border-[var(--ink)]"
        >
          {c.jury}
        </Link>
      </div>
    </div>
  );
}
