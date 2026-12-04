'use client';

import { useEffect, useState } from 'react';
import { Monitor } from 'lucide-react';
import type { AppLanguage } from '@/types/database';

const COPY: Record<
  AppLanguage,
  {
    eyebrow: string;
    title: string;
    body: string;
    soon: string;
    url: string;
  }
> = {
  en: {
    eyebrow: 'Desktop Only',
    title: 'elenchum is available on desktop computers only.',
    body: 'Structured, AI-free debates require a desktop browser with our verification extension. Open elenchum.com on your computer to join.',
    soon: 'A dedicated mobile app is coming soon.',
    url: 'elenchum.com',
  },
  tr: {
    eyebrow: 'Yalnızca Masaüstü',
    title: 'elenchum şu an yalnızca masaüstü bilgisayarlarda kullanılabilir.',
    body: 'Yapay zekasız ve kaynak odaklı münazaralar masaüstü tarayıcı eklentisi gerektirir. Katılmak için bilgisayarından elenchum.com adresini aç.',
    soon: 'Telefonlara özel mobil uygulamamız yakında geliyor.',
    url: 'elenchum.com',
  },
  de: {
    eyebrow: 'Nur für Desktop',
    title: 'elenchum ist derzeit nur am Desktop verfügbar.',
    body: 'Strukturierte, KI-freie Debatten erfordern einen Desktop-Browser mit unserer Erweiterung. Öffne elenchum.com am Computer.',
    soon: 'Eine eigene Mobile-App folgt bald.',
    url: 'elenchum.com',
  },
};

const LANGS: AppLanguage[] = ['en', 'tr', 'de'];

export function MobileBlockedScreen({
  initialLang = 'en',
}: {
  initialLang?: AppLanguage;
}) {
  const [lang, setLang] = useState<AppLanguage>(initialLang);
  const c = COPY[lang] ?? COPY.en;

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[var(--paper)] px-6 py-10 text-[var(--ink)]">
      <div className="flex items-center justify-between border-b border-[var(--line)] pb-4">
        <span className="font-serif-display text-xl tracking-tight">elenchum</span>
        <div className="flex items-center gap-2 font-mono-tabular text-[11px] uppercase">
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLang(l)}
              className={
                lang === l
                  ? 'text-[var(--ink)] underline underline-offset-4'
                  : 'text-[var(--muted)]'
              }
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto my-auto max-w-sm py-12">
        <div className="inline-flex items-center gap-2 font-mono-tabular text-[11px] uppercase tracking-widest text-[var(--muted)]">
          <Monitor className="h-3.5 w-3.5 stroke-[1.75]" />
          <span>{c.eyebrow}</span>
        </div>

        <h1 className="font-serif-display mt-4 text-3xl leading-snug text-[var(--ink)]">
          {c.title}
        </h1>

        <p className="mt-4 text-sm leading-relaxed text-[var(--muted)]">
          {c.body}
        </p>

        <p className="mt-6 border-l-2 border-[var(--ink)] pl-3 text-xs font-medium text-[var(--ink)]">
          {c.soon}
        </p>
      </div>

      <div className="border-t border-[var(--line)] pt-4 font-mono-tabular text-[11px] text-[var(--muted)]">
        {c.url}
      </div>
    </div>
  );
}

export function MobileGate({
  initialLang,
  children,
}: {
  initialLang: AppLanguage;
  children: React.ReactNode;
}) {
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const check = () => {
      const ua = navigator.userAgent || '';
      const phoneUa =
        /iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile|Opera Mini|BlackBerry|webOS/i.test(
          ua
        );
      const touchPhone =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse) and (max-width: 767px)').matches;
      setBlocked(phoneUa || touchPhone);
    };

    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  if (blocked) {
    return <MobileBlockedScreen initialLang={initialLang} />;
  }

  return <>{children}</>;
}
