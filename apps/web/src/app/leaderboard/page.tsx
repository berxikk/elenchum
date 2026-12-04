'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getCached, setCached } from '@/lib/swrCache';
import { useLanguage } from '@/components/LanguageProvider';
import { getBadgeById } from '@/lib/badges';
import type { Profile } from '@/types/database';

type BoardTab = 'persuasion' | 'open_mindedness' | 'jury';

const COPY = {
  en: {
    title: 'Rankings',
    empty: 'No ranked members yet.',
    debates: 'debates',
  },
  tr: {
    title: 'Sıralama',
    empty: 'Henüz sıralamada üye yok.',
    debates: 'münazara',
  },
  de: {
    title: 'Rangliste',
    empty: 'Noch keine Mitglieder in der Rangliste.',
    debates: 'Debatten',
  },
};

export default function LeaderboardPage() {
  const { lang, t } = useLanguage();
  const c = COPY[lang] ?? COPY.en;

  const [tab, setTab] = useState<BoardTab>('persuasion');
  const [rows, setRows] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    const supabase = createClient();
    const orderCol =
      tab === 'persuasion'
        ? 'persuasion_score'
        : tab === 'open_mindedness'
        ? 'open_mindedness_score'
        : 'jury_score';

    const cacheKey = `leaderboard:${tab}`;
    const cached = getCached<Profile[]>(cacheKey);
    if (cached) {
      setRows(cached);
      setLoading(false);
    }

    async function load() {
      if (!cached) setLoading(true);
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .order(orderCol, { ascending: false })
        .order('reliability_score', { ascending: false })
        .limit(30);

      const nextRows = (data as Profile[]) || [];
      setRows(nextRows);
      setCached(cacheKey, nextRows);
      setLoading(false);
    }

    load();
  }, [tab]);

  function primaryValue(p: Profile): number {
    if (tab === 'persuasion') return p.persuasion_score;
    if (tab === 'open_mindedness') return p.open_mindedness_score;
    return p.jury_score;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8 py-4">
      <header className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[var(--line)] pb-5">
        <h1 className="font-serif-display text-3xl text-[var(--ink)]">
          {c.title}
        </h1>

        <div className="flex items-center gap-4 font-mono-tabular text-xs">
          {(
            [
              ['persuasion', t.profile.persuasion],
              ['open_mindedness', t.profile.openMindedness],
              ['jury', t.profile.jury],
            ] as [BoardTab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`transition ${
                tab === key
                  ? 'text-[var(--ink)] underline underline-offset-8'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {loading ? (
        <p className="py-12 text-sm text-[var(--muted)]">{t.debate.loading}</p>
      ) : rows.length === 0 ? (
        <p className="py-12 text-sm text-[var(--muted)]">{c.empty}</p>
      ) : (
        <ol className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {rows.map((p, idx) => (
            <li key={p.id}>
              <Link
                href={`/profile/${p.username}`}
                className="group flex items-center justify-between gap-4 py-3.5"
              >
                <div className="flex min-w-0 items-baseline gap-4">
                  <span className="w-6 shrink-0 font-mono-tabular text-xs text-[var(--muted)]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-[var(--ink)] group-hover:underline underline-offset-4">
                        {p.display_name}
                      </span>
                      <span className="font-mono-tabular text-xs text-[var(--muted)]">
                        @{p.username}
                      </span>
                      {(p.pinned_badges || []).slice(0, 3).map((bid) => {
                        const b = getBadgeById(bid);
                        if (!b) return null;
                        return (
                          <span
                            key={bid}
                            title={b.name[lang]}
                            className="border border-[var(--line-strong)] px-1 font-mono-tabular text-[10px] text-[var(--muted)]"
                          >
                            {b.glyph}
                          </span>
                        );
                      })}
                    </div>
                    <p className="mt-0.5 font-mono-tabular text-[11px] text-[var(--muted)]">
                      {p.debates_completed} {c.debates} · %{p.reliability_score}
                    </p>
                  </div>
                </div>

                <span className="shrink-0 font-mono-tabular text-base font-medium text-[var(--ink)]">
                  {primaryValue(p)}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
