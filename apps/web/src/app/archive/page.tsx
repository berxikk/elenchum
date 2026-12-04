'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, X } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getCached, setCached } from '@/lib/swrCache';
import { useLanguage } from '@/components/LanguageProvider';
import type { ArchiveFeedItem, TopicCategory } from '@/types/database';

type SortMode = 'hot' | 'top' | 'mind_changed' | 'new' | 'saved';

const CATEGORIES: TopicCategory[] = [
  'rastgele',
  'teknoloji',
  'felsefe',
  'toplum',
  'ekonomi',
  'bilim',
];

const COPY = {
  en: {
    title: 'Archive',
    sub: 'Ranked by community votes, cited sources, peer quality, and argument depth.',
    sortHot: 'Featured',
    sortTop: 'Top',
    sortMind: 'Mind changed',
    sortNew: 'New',
    sortSaved: 'Saved',
    searchPlaceholder: 'Search topics or arguments...',
    empty: 'No archived debates in this language yet.',
    conceded: 'Mind changed',
    completed: 'Jury verdict',
    jury: 'In jury',
    msgs: 'turns',
    sources: 'sources',
    read: 'Read debate',
  },
  tr: {
    title: 'Arşiv',
    sub: 'Topluluk oyları, eklenen kaynaklar, rakip değerlendirmesi ve tartışma derinliğine göre sıralanır.',
    sortHot: 'Öne çıkan',
    sortTop: 'En iyi',
    sortMind: 'İkna olanlar',
    sortNew: 'Yeni',
    sortSaved: 'Kaydedilenler',
    searchPlaceholder: 'Konu veya tez ara...',
    empty: 'Bu dilde arşivlenmiş münazara henüz yok.',
    conceded: 'İkna oldu',
    completed: 'Jüri kararı',
    jury: 'Jüride',
    msgs: 'mesaj',
    sources: 'kaynak',
    read: 'Tartışmayı oku',
  },
  de: {
    title: 'Archiv',
    sub: 'Sortiert nach Stimmen, Quellen, Bewertung und Argumentationstiefe.',
    sortHot: 'Empfohlen',
    sortTop: 'Top',
    sortMind: 'Überzeugt',
    sortNew: 'Neu',
    sortSaved: 'Gespeichert',
    searchPlaceholder: 'Themen oder Thesen suchen...',
    empty: 'Noch keine archivierten Debatten in dieser Sprache.',
    conceded: 'Überzeugt',
    completed: 'Jury-Urteil',
    jury: 'In der Jury',
    msgs: 'Beiträge',
    sources: 'Quellen',
    read: 'Debatte lesen',
  },
};

export default function ArchivePage() {
  const { lang, t } = useLanguage();
  const c = COPY[lang] ?? COPY.en;

  const [sort, setSort] = useState<SortMode>('hot');
  const [category, setCategory] = useState<TopicCategory>('rastgele');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [items, setItems] = useState<ArchiveFeedItem[]>([]);
  const [myVotes, setMyVotes] = useState<Set<string>>(new Set());
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    const supabase = createClient();
    const cacheKey = `archive:${lang}:${sort}:${category}:${searchQuery}`;
    const cached = getCached<{
      items: ArchiveFeedItem[];
      userId: string | null;
      votes: string[];
    }>(cacheKey);

    if (cached) {
      setItems(cached.items);
      setUserId(cached.userId);
      setMyVotes(new Set(cached.votes));
      setLoading(false);
    }

    async function load() {
      if (!cached) setLoading(true);
      const [{ data: sessionData }, { data: feedData }] = await Promise.all([
        supabase.auth.getSession(),
        supabase.rpc('get_archive_feed', {
          p_language: lang,
          p_sort: sort,
          p_category: category,
          p_limit: 40,
          p_search: searchQuery || null,
        }),
      ]);

      const uid = sessionData.session?.user?.id ?? null;
      const nextItems = (feedData as ArchiveFeedItem[]) || [];
      setUserId(uid);
      setItems(nextItems);

      let votes: string[] = [];
      if (uid) {
        const { data: voteRows } = await supabase
          .from('archive_votes')
          .select('debate_id')
          .eq('user_id', uid);
        votes = (voteRows || []).map((v) => v.debate_id as string);
        setMyVotes(new Set(votes));
      } else {
        setMyVotes(new Set());
      }

      setCached(cacheKey, { items: nextItems, userId: uid, votes });
      setLoading(false);
    }

    load();
  }, [lang, sort, category, searchQuery]);

  async function toggleUpvote(debateId: string) {
    if (!userId) return;
    const supabase = createClient();
    const already = myVotes.has(debateId);

    // Optimistic UI update
    const nextSet = new Set(myVotes);
    if (already) nextSet.delete(debateId);
    else nextSet.add(debateId);
    setMyVotes(nextSet);

    setItems((prev) =>
      prev.map((item) =>
        item.id === debateId
          ? { ...item, upvotes: Math.max(0, Number(item.upvotes) + (already ? -1 : 1)) }
          : item
      )
    );

    if (already) {
      await supabase
        .from('archive_votes')
        .delete()
        .eq('debate_id', debateId)
        .eq('user_id', userId);
    } else {
      await supabase
        .from('archive_votes')
        .insert({ debate_id: debateId, user_id: userId });
    }
  }

  return (
    <div className="space-y-8 py-4">
      <header className="space-y-2 border-b border-[var(--line)] pb-5">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h1 className="font-serif-display text-3xl text-[var(--ink)]">
            {c.title}
          </h1>
          <div className="flex flex-wrap items-center gap-4 font-mono-tabular text-xs">
            {(
              [
                ['hot', c.sortHot],
                ['top', c.sortTop],
                ['mind_changed', c.sortMind],
                ['new', c.sortNew],
                ...(userId ? ([['saved', c.sortSaved]] as [SortMode, string][]) : []),
              ] as [SortMode, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSort(key)}
                className={`transition ${
                  sort === key
                    ? 'text-[var(--ink)] underline underline-offset-8'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-[var(--muted)]">{c.sub}</p>
      </header>

      {/* Arama & Kategori Filtresi */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`border px-3 py-1 text-xs transition ${
                category === cat
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                  : 'border-[var(--line)] text-[var(--muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]'
              }`}
            >
              {t.categories[cat]}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute left-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={c.searchPlaceholder}
            className="w-full border-b border-[var(--line-strong)] bg-transparent py-1 pl-5 pr-5 text-xs text-[var(--ink)] placeholder:text-[var(--muted)]/70 outline-none focus:border-[var(--ink)]"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              aria-label="Clear search"
              className="absolute right-0 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--ink)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <p className="py-12 text-sm text-[var(--muted)]">{t.debate.loading}</p>
      ) : items.length === 0 ? (
        <p className="py-12 text-sm text-[var(--muted)]">{c.empty}</p>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {items.map((item) => {
            const voted = myVotes.has(item.id);
            const dateStr = new Date(item.ended_at).toLocaleDateString(undefined, {
              day: '2-digit',
              month: 'short',
            });
            const statusTag =
              item.status === 'conceded'
                ? c.conceded
                : item.status === 'completed'
                ? c.completed
                : c.jury;

            return (
              <article
                key={item.id}
                className="flex border border-[var(--line)] bg-[var(--surface)] transition hover:border-[var(--line-strong)]"
              >
                {/* Sol Reddit-Tarzı Oy Sütunu */}
                <div className="flex w-12 shrink-0 flex-col items-center justify-start border-r border-[var(--line)] py-4">
                  <button
                    type="button"
                    disabled={!userId}
                    onClick={() => toggleUpvote(item.id)}
                    title={userId ? 'Upvote' : t.nav.login}
                    className={`flex flex-col items-center gap-1 font-mono-tabular text-xs transition ${
                      voted
                        ? 'text-[var(--accent-pro)]'
                        : 'text-[var(--muted)] hover:text-[var(--ink)]'
                    } disabled:cursor-default disabled:opacity-50`}
                  >
                    <span className="text-sm leading-none">▲</span>
                    <span>{item.upvotes}</span>
                  </button>
                </div>

                {/* Kart Gövdesi */}
                <div className="flex min-w-0 flex-1 flex-col justify-between p-5">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px] uppercase tracking-wider text-[var(--muted)]">
                      <span>{t.categories[item.topic_category]}</span>
                      <span>
                        {statusTag} · {dateStr}
                      </span>
                    </div>

                    <Link href={`/archive/${item.id}`} className="group block">
                      <h2 className="font-serif-display text-xl leading-snug text-[var(--ink)] group-hover:underline underline-offset-4">
                        {item.topic_title}
                      </h2>
                    </Link>

                    {(item.pro_excerpt || item.con_excerpt) && (
                      <div className="space-y-2 pt-1 text-xs">
                        {item.pro_excerpt && (
                          <p className="line-clamp-2 border-l-2 border-[var(--accent-pro)] pl-2.5 text-[var(--muted)]">
                            {item.pro_excerpt}
                          </p>
                        )}
                        {item.con_excerpt && (
                          <p className="line-clamp-2 border-l-2 border-[var(--accent-con)] pl-2.5 text-[var(--muted)]">
                            {item.con_excerpt}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[var(--line)] pt-3 font-mono-tabular text-[11px] text-[var(--muted)]">
                    <div className="flex items-center gap-3">
                      <span>
                        {item.message_count} {c.msgs}
                      </span>
                      <span>
                        {item.source_count} {c.sources}
                      </span>
                      {Number(item.avg_quality) > 0 && (
                        <span>{item.avg_quality}/5</span>
                      )}
                    </div>
                    <Link
                      href={`/archive/${item.id}`}
                      className="text-[var(--ink)] hover:underline underline-offset-4"
                    >
                      {c.read} →
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
