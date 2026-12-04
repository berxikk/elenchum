'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Monitor } from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';

export function useIsMobileDevice(): boolean {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent || '';
    const mobileUa = /Android|iPhone|iPad|iPod|IEMobile|Opera Mini|Mobile/i.test(ua);
    const coarseSmall =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse) and (max-width: 768px)').matches;
    setIsMobile(mobileUa || coarseSmall);
  }, []);

  return isMobile;
}

export function MobileDesktopNotice() {
  const isMobile = useIsMobileDevice();
  const { t } = useLanguage();

  if (!isMobile) return null;

  return (
    <div className="border border-[var(--line-strong)] bg-[var(--surface)] p-5">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[var(--muted)]">
        <Monitor className="h-3.5 w-3.5" />
        <span>{t.mobile.badge}</span>
      </div>
      <h2 className="font-serif-display mt-2 text-xl text-[var(--ink)]">
        {t.mobile.title}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
        {t.mobile.desc}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link
          href="/jury"
          className="border border-[var(--ink)] bg-[var(--ink)] px-4 py-2 text-xs font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)]"
        >
          {t.mobile.goJury}
        </Link>
        <Link
          href="/archive"
          className="border border-[var(--line-strong)] px-4 py-2 text-xs text-[var(--ink)] transition hover:border-[var(--ink)]"
        >
          {t.mobile.goArchive}
        </Link>
      </div>
    </div>
  );
}
