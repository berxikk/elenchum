'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, BookOpen, MessageSquare, Scale } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getCached, setCached } from '@/lib/swrCache';
import { useLanguage } from '@/components/LanguageProvider';
import type { TopicCategory } from '@/types/database';

interface JuryDocketItem {
  id: string;
  pro_user_id: string;
  con_user_id: string;
  topic_title: string;
  topic_category: Exclude<TopicCategory, 'rastgele'>;
  pro_position: string;
  con_position: string;
  mode: string;
  ended_at: string;
  vote_count: number;
  message_count: number;
  source_count: number;
  pro_excerpt: string | null;
  con_excerpt: string | null;
}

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
    eyebrow: 'Community Deliberation',
    sub: 'Unresolved debates are anonymized for impartial review. Five verified votes decide the verdict.',
    quorum: 'votes',
    turns: 'turns',
    sources: 'sources',
    review: 'Review & Vote',
    inspect: 'Inspect',
    voted: 'Voted',
    yours: 'Your debate',
    xpHint: '+5 Jury pts per verdict',
  },
  tr: {
    eyebrow: 'Topluluk Değerlendirmesi',
    sub: 'Süre sonunda sonuçlanmayan münazaralar anonim olarak burada oylanır. 5 doğrulanmış oy kararı belirler.',
    quorum: 'oy',
    turns: 'mesaj',
    sources: 'kaynak',
    review: 'İncele ve Oyla',
    inspect: 'İncele',
    voted: 'Oylandı',
    yours: 'Senin tartışman',
    xpHint: 'Oy başına +5 Jüri puanı',
  },
  de: {
    eyebrow: 'Community-Beratung',
    sub: 'Offene Debatten werden anonymisiert bewertet. Fünf verifizierte Stimmen entscheiden das Urteil.',
    quorum: 'Stimmen',
    turns: 'Beiträge',
    sources: 'Quellen',
    review: 'Prüfen & Abstimmen',
    inspect: 'Ansehen',
    voted: 'Abgestimmt',
    yours: 'Deine Debatte',
    xpHint: '+5 Jury-Punkte pro Urteil',
  },
};

export default function JuryFeedPage() {
  const { lang, t } = useLanguage();
  const c = COPY[lang] ?? COPY.en;

  const [category, setCategory] = useState<TopicCategory>('rastgele');
  const [items, setItems] = useState<JuryDocketItem[]>([]);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [myVotedIds, setMyVotedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    const supabase = createClient();
    const cacheKey = `jury:${lang}:${category}`;
    const cached = getCached<{
      items: JuryDocketItem[];
      myUserId: string | null;
      votedIds: string[];
    }>(cacheKey);

    if (cached) {
      setItems(cached.items);
      setMyUserId(cached.myUserId);
      setMyVotedIds(new Set(cached.votedIds));
      setLoading(false);
    }

    async function load() {
      if (!cached) setLoading(true);
      const [{ data: sessionData }, { data: docket }] = await Promise.all([
        supabase.auth.getSession(),
        supabase.rpc('get_jury_docket', {
          p_language: lang,
          p_category: category,
        }),
      ]);

      const uid = sessionData.session?.user?.id ?? null;
      const nextItems = (docket as JuryDocketItem[]) || [];
      setMyUserId(uid);
      setItems(nextItems);

      let votedIds: string[] = [];
      if (uid) {
        const { data: votes } = await supabase
          .from('jury_votes')
          .select('debate_id')
          .eq('voter_id', uid);
        votedIds = (votes || []).map((v) => v.debate_id as string);
        setMyVotedIds(new Set(votedIds));
      } else {
        setMyVotedIds(new Set());
      }

      setCached(cacheKey, { items: nextItems, myUserId: uid, votedIds });
      setLoading(false);
    }

    load();
  }, [lang, category]);

  return (
    <div className="space-y-8 py-4">
      {/* Üst Başlık */}
      <header className="space-y-4 border-b border-[var(--line)] pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-2 font-mono-tabular text-[11px] uppercase tracking-widest text-[var(--muted)]">
              <Scale className="h-3.5 w-3.5 stroke-[1.75]" />
              {c.eyebrow}
            </p>
            <h1 className="font-serif-display text-4xl tracking-tight text-[var(--ink)]">
              {t.jury.title}
            </h1>
          </div>

          <div className="flex items-center gap-4 font-mono-tabular text-xs text-[var(--muted)]">
            <span>
              <strong className="font-medium text-[var(--ink)]">{items.length}</strong>{' '}
              {t.jury.openCount}
            </span>
            <span className="text-[var(--line-strong)]">·</span>
            <span>{c.xpHint}</span>
          </div>
        </div>

        <p className="max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
          {c.sub}
        </p>

        {/* Kategori Filtresi */}
        <div className="flex flex-wrap gap-2 pt-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`border px-3 py-1 font-mono-tabular text-[11px] transition ${
                category === cat
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                  : 'border-[var(--line)] text-[var(--muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]'
              }`}
            >
              {t.categories[cat]}
            </button>
          ))}
        </div>
      </header>

      {/* İskelet Yükleme / Boş Durum / Dava Kartları */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-44 animate-pulse border border-[var(--line)] bg-[var(--surface)]/60"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="border border-[var(--line)] bg-[var(--surface)] px-6 py-16 text-center">
          <p className="font-serif-display text-xl text-[var(--ink)]">
            {t.jury.empty}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item, idx) => {
            const isMine =
              Boolean(myUserId) &&
              (item.pro_user_id === myUserId || item.con_user_id === myUserId);
            const hasVoted = myVotedIds.has(item.id);
            const votes = Math.min(5, Number(item.vote_count || 0));
            const dateStr = new Date(item.ended_at).toLocaleDateString(undefined, {
              day: '2-digit',
              month: 'short',
            });

            return (
              <Link
                key={item.id}
                href={`/jury/${item.id}`}
                className="group block border border-[var(--line)] bg-[var(--surface)] p-6 transition hover:border-[var(--ink)]"
              >
                {/* Üst Meta Satırı */}
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px] uppercase tracking-wider text-[var(--muted)]">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[var(--ink)]">
                      #{String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[var(--line-strong)]">/</span>
                    <span>{t.categories[item.topic_category]}</span>
                    <span className="text-[var(--line-strong)]">·</span>
                    <span>{dateStr}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isMine && (
                      <span className="border border-[var(--line-strong)] px-2 py-0.5 text-[10px] text-[var(--ink)]">
                        {c.yours}
                      </span>
                    )}
                    {hasVoted && (
                      <span className="border border-[var(--accent-pro)] px-2 py-0.5 text-[10px] text-[var(--accent-pro)]">
                        {c.voted}
                      </span>
                    )}
                  </div>
                </div>

                {/* Konu Başlığı */}
                <h2 className="font-serif-display mt-3 text-2xl leading-snug text-[var(--ink)] group-hover:underline underline-offset-4">
                  {item.topic_title}
                </h2>

                {/* İki Kutuplu Önizleme */}
                <div className="mt-4 grid gap-4 border-y border-[var(--line)] py-4 text-xs sm:grid-cols-2">
                  <div className="space-y-1 border-l-2 border-[var(--accent-pro)] pl-3">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-[var(--accent-pro)]">
                      {t.debate.pro}
                    </p>
                    <p className="line-clamp-2 leading-relaxed text-[var(--muted)]">
                      {item.pro_excerpt || item.pro_position}
                    </p>
                  </div>
                  <div className="space-y-1 border-l-2 border-[var(--accent-con)] pl-3">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-[var(--accent-con)]">
                      {t.debate.con}
                    </p>
                    <p className="line-clamp-2 leading-relaxed text-[var(--muted)]">
                      {item.con_excerpt || item.con_position}
                    </p>
                  </div>
                </div>

                {/* Alt İlerleme & Aksiyon Şeridi */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-5 font-mono-tabular text-[11px] text-[var(--muted)]">
                    {/* 5 Segmentli Jüri Yeter Sayısı Göstergesi */}
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((seg) => (
                          <span
                            key={seg}
                            className={`h-1.5 w-3.5 ${
                              seg <= votes
                                ? 'bg-[var(--ink)]'
                                : 'bg-[var(--line)]'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-[var(--ink)]">
                        {votes}/5 {c.quorum}
                      </span>
                    </div>

                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="h-3 w-3" />
                      {item.message_count} {c.turns}
                    </span>

                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="h-3 w-3" />
                      {item.source_count} {c.sources}
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-medium text-[var(--ink)]">
                    {isMine || hasVoted ? c.inspect : c.review}
                    <ArrowUpRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
