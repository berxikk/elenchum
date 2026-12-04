'use client';

import Link from 'next/link';
import { Moon, Sun } from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { useTheme } from '@/components/ThemeProvider';
import { BrandMark } from '@/components/BrandMark';
import type { AppLanguage } from '@/types/database';

const LANGS: AppLanguage[] = ['en', 'tr', 'de'];

export function Footer() {
  const { lang, setLang, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();

  return (
    <footer className="mt-20 border-t border-[var(--line)] bg-[var(--paper)]">
      <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
        <div className="grid gap-10 sm:grid-cols-2 md:grid-cols-4">
          {/* Brand + Theme Icon + Lang */}
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center">
              <BrandMark />
            </Link>
            <p className="text-xs leading-relaxed text-[var(--muted)]">
              {t.footer.tagline}
            </p>
            <div className="flex items-center gap-3 pt-1 font-mono-tabular text-[11px]">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? t.footer.light : t.footer.dark}
                title={theme === 'dark' ? t.footer.light : t.footer.dark}
                className="p-0.5 text-[var(--muted)] transition hover:text-[var(--ink)]"
              >
                {theme === 'dark' ? (
                  <Sun className="h-3.5 w-3.5 stroke-[1.75]" />
                ) : (
                  <Moon className="h-3.5 w-3.5 stroke-[1.75]" />
                )}
              </button>
              <span className="text-[var(--line-strong)]">·</span>
              <div className="flex items-center gap-1.5">
                {LANGS.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`uppercase ${
                      lang === code
                        ? 'text-[var(--ink)] underline underline-offset-4'
                        : 'text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Platform */}
          <div className="space-y-2.5 text-xs">
            <p className="font-mono-tabular uppercase tracking-wider text-[var(--muted)]">
              {t.footer.platform}
            </p>
            <ul className="space-y-2">
              <li>
                <Link
                  href="/lobby"
                  className="text-[var(--ink)] hover:underline underline-offset-4"
                >
                  {t.nav.lobby}
                </Link>
              </li>
              <li>
                <Link
                  href="/jury"
                  className="text-[var(--ink)] hover:underline underline-offset-4"
                >
                  {t.nav.jury}
                </Link>
              </li>
              <li>
                <Link
                  href="/archive"
                  className="text-[var(--ink)] hover:underline underline-offset-4"
                >
                  {t.nav.archive}
                </Link>
              </li>
              <li>
                <Link
                  href="/leaderboard"
                  className="text-[var(--ink)] hover:underline underline-offset-4"
                >
                  {t.nav.leaderboard}
                </Link>
              </li>
              <li>
                <Link
                  href="/propose"
                  className="text-[var(--ink)] hover:underline underline-offset-4"
                >
                  {t.nav.propose}
                </Link>
              </li>
              <li>
                <Link
                  href="/about"
                  className="text-[var(--ink)] hover:underline underline-offset-4"
                >
                  {t.footer.about}
                </Link>
              </li>
              <li>
                <Link
                  href="/rules"
                  className="text-[var(--ink)] hover:underline underline-offset-4"
                >
                  {t.footer.rules}
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div className="space-y-2.5 text-xs">
            <p className="font-mono-tabular uppercase tracking-wider text-[var(--muted)]">
              {t.footer.legal}
            </p>
            <ul className="space-y-2">
              <li>
                <Link
                  href="/legal/privacy"
                  className="text-[var(--ink)] hover:underline underline-offset-4"
                >
                  {t.footer.privacy}
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/terms"
                  className="text-[var(--ink)] hover:underline underline-offset-4"
                >
                  {t.footer.terms}
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/cookies"
                  className="text-[var(--ink)] hover:underline underline-offset-4"
                >
                  {t.footer.cookies}
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/guidelines"
                  className="text-[var(--ink)] hover:underline underline-offset-4"
                >
                  {t.footer.guidelines}
                </Link>
              </li>
            </ul>
          </div>

          {/* Social */}
          <div className="space-y-2.5 text-xs">
            <p className="font-mono-tabular uppercase tracking-wider text-[var(--muted)]">
              {t.footer.social}
            </p>
            <ul className="space-y-2">
              <li>
                <a
                  href="https://instagram.com/elenchum"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[var(--ink)] hover:underline underline-offset-4"
                >
                  Instagram
                </a>
              </li>
              <li>
                <a
                  href="https://x.com/elenchum"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[var(--ink)] hover:underline underline-offset-4"
                >
                  X (Twitter)
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/elenchum"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[var(--ink)] hover:underline underline-offset-4"
                >
                  GitHub
                </a>
              </li>
              <li>
                <a
                  href="mailto:hello@elenchum.com"
                  className="text-[var(--ink)] hover:underline underline-offset-4"
                >
                  hello@elenchum.com
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-6 font-mono-tabular text-[11px] text-[var(--muted)]">
          <span>© {new Date().getFullYear()} elenchum</span>
          <span>{t.footer.rights}</span>
        </div>
      </div>
    </footer>
  );
}
