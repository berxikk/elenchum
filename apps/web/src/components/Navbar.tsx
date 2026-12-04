'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useLanguage } from '@/components/LanguageProvider';
import { BrandMark } from '@/components/BrandMark';
import { NotificationBell } from '@/components/NotificationBell';
import type { Profile } from '@/types/database';

export function Navbar({
  initialProfile = null,
}: {
  initialProfile?: Profile | null;
}) {
  const pathname = usePathname();
  const { t } = useLanguage();
  const [profile, setProfile] = useState<Profile | null>(initialProfile);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    const supabase = createClient();

    async function loadUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();
        setProfile(data as Profile | null);
      } else {
        setProfile(null);
      }
      setLoading(false);
    }

    loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadUser();
    });

    return () => subscription.unsubscribe();
  }, []);

  const linkClass = (href: string) =>
    `text-sm transition ${
      pathname.startsWith(href)
        ? 'text-[var(--ink)] underline underline-offset-8 decoration-[var(--ink)]'
        : 'text-[var(--muted)] hover:text-[var(--ink)]'
    }`;

  return (
    <header className="border-b border-[var(--line)] bg-[var(--paper)]">
      <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="inline-flex items-center">
          <BrandMark />
        </Link>

        <nav className="flex items-center gap-5">
          {profile && (
            <Link href="/lobby" className={linkClass('/lobby')}>
              {t.nav.lobby}
            </Link>
          )}
          <Link href="/jury" className={linkClass('/jury')}>
            {t.nav.jury}
          </Link>
          <Link href="/archive" className={linkClass('/archive')}>
            {t.nav.archive}
          </Link>
          <Link href="/leaderboard" className={linkClass('/leaderboard')}>
            {t.nav.leaderboard}
          </Link>
          {profile?.is_admin && (
            <Link href="/admin/proposals" className={linkClass('/admin')}>
              {t.nav.admin}
            </Link>
          )}

          {!loading && profile ? (
            <div className="flex items-center gap-3 border-l border-[var(--line)] pl-4">
              <NotificationBell userId={profile.id} />
              <Link
                href={`/profile/${profile.username}`}
                className="text-sm text-[var(--ink)] hover:underline underline-offset-4"
              >
                {profile.username}
              </Link>
            </div>
          ) : !loading ? (
            <div className="flex items-center gap-4 border-l border-[var(--line)] pl-4">
              <Link href="/auth/login" className={linkClass('/auth/login')}>
                {t.nav.login}
              </Link>
              <Link
                href="/auth/register"
                className="border border-[var(--ink)] bg-[var(--ink)] px-3 py-1 text-xs font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)]"
              >
                {t.nav.register}
              </Link>
            </div>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
