'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[elenchum] route error:', error);
  }, [error]);

  return (
    <div className="mx-auto max-w-md py-20 space-y-5">
      <p className="font-mono-tabular text-xs uppercase tracking-widest text-[var(--muted)]">
        elenchum · error
      </p>
      <h1 className="font-serif-display text-3xl text-[var(--ink)]">
        Something went wrong.
      </h1>
      <p className="text-sm leading-relaxed text-[var(--muted)]">
        An unexpected error interrupted this page. You can try reloading it or
        return to the home page.
      </p>
      <div className="flex items-center gap-3 pt-2">
        <button
          type="button"
          onClick={reset}
          className="border border-[var(--ink)] bg-[var(--ink)] px-4 py-2 text-xs font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)]"
        >
          Try again
        </button>
        <Link
          href="/"
          className="border border-[var(--line-strong)] px-4 py-2 text-xs text-[var(--ink)] transition hover:border-[var(--ink)]"
        >
          Home
        </Link>
      </div>
    </div>
  );
}
