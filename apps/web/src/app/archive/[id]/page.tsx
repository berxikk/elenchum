'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Download } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { invalidateCache } from '@/lib/swrCache';
import { useLanguage } from '@/components/LanguageProvider';
import { ReportButton } from '@/components/ReportButton';
import NotFound from '@/app/not-found';
import type { Debate, DebateMessage, DebateSource } from '@/types/database';

const COPY = {
  en: {
    back: 'Archive',
    sources: 'Cited sources',
    noSources: 'No sources cited.',
    transcript: 'Transcript',
    noMsgs: 'No messages.',
    upvote: 'Endorse',
    upvoted: 'Endorsed',
    save: 'Save',
    saved: 'Saved',
    exportMd: 'Export .md',
  },
  tr: {
    back: 'Arşiv',
    sources: 'Kullanılan kaynaklar',
    noSources: 'Eklenen kaynak yok.',
    transcript: 'Tartışma metni',
    noMsgs: 'Mesaj yok.',
    upvote: 'Beğen',
    upvoted: 'Beğenildi',
    save: 'Kaydet',
    saved: 'Kaydedildi',
    exportMd: 'İndir (.md)',
  },
  de: {
    back: 'Archiv',
    sources: 'Verwendete Quellen',
    noSources: 'Keine Quellen angegeben.',
    transcript: 'Protokoll',
    noMsgs: 'Keine Nachrichten.',
    upvote: 'Unterstützen',
    upvoted: 'Unterstützt',
    save: 'Speichern',
    saved: 'Gespeichert',
    exportMd: 'Export (.md)',
  },
};

export default function ArchiveDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: debateId } = use(params);
  const { lang, t } = useLanguage();
  const c = COPY[lang] ?? COPY.en;

  const [debate, setDebate] = useState<Debate | null>(null);
  const [messages, setMessages] = useState<DebateMessage[]>([]);
  const [sources, setSources] = useState<DebateSource[]>([]);
  const [upvotes, setUpvotes] = useState(0);
  const [voted, setVoted] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const [
        { data: authData },
        { data: debateRow },
        { data: msgRows },
        { data: srcRows },
        { data: voteRows },
      ] = await Promise.all([
        supabase.auth.getUser(),
        supabase
          .from('debates')
          .select('*, topics(*)')
          .eq('id', debateId)
          .maybeSingle(),
        supabase
          .from('debate_messages')
          .select('*')
          .eq('debate_id', debateId)
          .order('created_at', { ascending: true }),
        supabase
          .from('debate_sources')
          .select('*')
          .eq('debate_id', debateId)
          .order('created_at', { ascending: true }),
        supabase
          .from('archive_votes')
          .select('user_id')
          .eq('debate_id', debateId),
      ]);

      const uid = authData.user?.id ?? null;
      setUserId(uid);
      setDebate(debateRow as Debate | null);
      setMessages((msgRows as DebateMessage[]) || []);
      setSources((srcRows as DebateSource[]) || []);
      const votes = voteRows || [];
      setUpvotes(votes.length);
      setVoted(Boolean(uid && votes.some((v) => v.user_id === uid)));

      if (uid) {
        const { data: bm } = await supabase
          .from('archive_bookmarks')
          .select('debate_id')
          .eq('debate_id', debateId)
          .eq('user_id', uid)
          .maybeSingle();
        setBookmarked(Boolean(bm));
      }

      setLoading(false);
    }

    load();
  }, [debateId]);

  async function toggleVote() {
    if (!userId) return;
    const supabase = createClient();
    const nextVoted = !voted;
    setVoted(nextVoted);
    setUpvotes((n) => Math.max(0, n + (nextVoted ? 1 : -1)));

    if (nextVoted) {
      await supabase
        .from('archive_votes')
        .insert({ debate_id: debateId, user_id: userId });
    } else {
      await supabase
        .from('archive_votes')
        .delete()
        .eq('debate_id', debateId)
        .eq('user_id', userId);
    }
  }

  async function toggleBookmark() {
    if (!userId) return;
    const supabase = createClient();
    const nextSaved = !bookmarked;
    setBookmarked(nextSaved);
    invalidateCache('archive:');

    if (nextSaved) {
      await supabase
        .from('archive_bookmarks')
        .insert({ debate_id: debateId, user_id: userId });
    } else {
      await supabase
        .from('archive_bookmarks')
        .delete()
        .eq('debate_id', debateId)
        .eq('user_id', userId);
    }
  }

  function handleExportMarkdown() {
    if (!debate) return;
    const title = debate.topics?.title || 'Debate';
    const lines: string[] = [
      `# ${title}`,
      '',
      `- **Platform:** elenchum (https://elenchum.com/archive/${debate.id})`,
      debate.topics?.category ? `- **Category:** ${debate.topics.category}` : '',
      debate.winner_side ? `- **Winner:** ${debate.winner_side.toUpperCase()}` : '',
      '',
      `## ${t.debate.pro}`,
      debate.topics?.pro_position || '',
      '',
      `## ${t.debate.con}`,
      debate.topics?.con_position || '',
      '',
    ];

    if (sources.length > 0) {
      lines.push(`## ${c.sources}`, '');
      sources.forEach((s) => {
        lines.push(`- [${s.side.toUpperCase()}] [${s.title}](${s.url})`);
      });
      lines.push('');
    }

    lines.push(`## ${c.transcript}`, '');
    messages.forEach((m, idx) => {
      lines.push(`### ${String(idx + 1).padStart(2, '0')} · ${m.side.toUpperCase()}`);
      lines.push(m.body);
      lines.push('');
    });

    const blob = new Blob([lines.filter((l) => l !== undefined).join('\n')], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `elenchum-${debate.id.slice(0, 8)}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return <p className="py-12 text-sm text-[var(--muted)]">{t.debate.loading}</p>;
  }

  if (!debate) {
    return <NotFound />;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8 py-4">
      <div className="flex items-center justify-between">
        <Link
          href="/archive"
          className="text-xs text-[var(--muted)] underline underline-offset-4 hover:text-[var(--ink)]"
        >
          ← {c.back}
        </Link>
        <div className="flex flex-wrap items-center gap-2.5">
          {userId && (
            <ReportButton
              targetType="debate"
              targetId={debate.id}
              debateId={debate.id}
            />
          )}
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-1.5 border border-[var(--line-strong)] px-2.5 py-1 font-mono-tabular text-xs text-[var(--muted)] transition hover:border-[var(--ink)] hover:text-[var(--ink)]"
          >
            <Download className="h-3 w-3" />
            <span>{c.exportMd}</span>
          </button>
          {userId && (
            <button
              type="button"
              onClick={toggleBookmark}
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono-tabular text-xs transition ${
                bookmarked
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                  : 'border-[var(--line-strong)] text-[var(--ink)] hover:border-[var(--ink)]'
              }`}
            >
              <Bookmark className="h-3 w-3" />
              <span>{bookmarked ? c.saved : c.save}</span>
            </button>
          )}
          <button
            type="button"
            disabled={!userId}
            onClick={toggleVote}
            className={`border px-3 py-1 font-mono-tabular text-xs transition ${
              voted
                ? 'border-[var(--accent-pro)] text-[var(--accent-pro)]'
                : 'border-[var(--line-strong)] text-[var(--ink)] hover:border-[var(--ink)]'
            } disabled:opacity-45`}
          >
            ▲ {upvotes} · {voted ? c.upvoted : c.upvote}
          </button>
        </div>
      </div>

      <header className="space-y-4 border-b border-[var(--line)] pb-6">
        <div className="flex items-center gap-3 font-mono-tabular text-xs uppercase text-[var(--muted)]">
          <span>
            {debate.topics?.category ? t.categories[debate.topics.category] : ''}
          </span>
          {debate.winner_side && (
            <>
              <span>·</span>
              <span>
                {t.debate.winner}:{' '}
                {debate.winner_side === 'pro'
                  ? t.debate.pro
                  : debate.winner_side === 'con'
                  ? t.debate.con
                  : t.debate.draw}
              </span>
            </>
          )}
        </div>

        <h1 className="font-serif-display text-2xl leading-snug text-[var(--ink)] sm:text-3xl">
          {debate.topics?.title}
        </h1>

        <div className="grid gap-4 text-xs sm:grid-cols-2">
          <div className="border-l-2 border-[var(--accent-pro)] pl-3">
            <p className="font-mono-tabular uppercase text-[var(--accent-pro)]">
              {t.debate.pro}
            </p>
            <p className="mt-1 leading-relaxed text-[var(--muted)]">
              {debate.topics?.pro_position}
            </p>
          </div>
          <div className="border-l-2 border-[var(--accent-con)] pl-3">
            <p className="font-mono-tabular uppercase text-[var(--accent-con)]">
              {t.debate.con}
            </p>
            <p className="mt-1 leading-relaxed text-[var(--muted)]">
              {debate.topics?.con_position}
            </p>
          </div>
        </div>
      </header>

      {/* Kullanılan Kaynaklar */}
      <section className="space-y-3 border-b border-[var(--line)] pb-6">
        <h2 className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--muted)]">
          {c.sources} ({sources.length})
        </h2>
        {sources.length === 0 ? (
          <p className="text-xs text-[var(--muted)]">{c.noSources}</p>
        ) : (
          <ul className="space-y-2 text-xs">
            {sources.map((s) => (
              <li key={s.id} className="flex items-baseline gap-3">
                <span
                  className={`shrink-0 font-mono-tabular text-[10px] uppercase ${
                    s.side === 'pro'
                      ? 'text-[var(--accent-pro)]'
                      : 'text-[var(--accent-con)]'
                  }`}
                >
                  {s.side === 'pro' ? t.debate.pro : t.debate.con}
                </span>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="truncate text-[var(--ink)] underline underline-offset-2 hover:opacity-75"
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Tartışma Metni */}
      <section className="space-y-2">
        <h2 className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--muted)]">
          {c.transcript} ({messages.length})
        </h2>
        <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {messages.length === 0 ? (
            <p className="py-8 text-xs text-[var(--muted)]">{c.noMsgs}</p>
          ) : (
            messages.map((m) => (
              <article key={m.id} className="py-4">
                <div className="mb-1.5 flex items-center justify-between">
                  <p
                    className={`font-mono-tabular text-[11px] uppercase tracking-wider ${
                      m.side === 'pro'
                        ? 'text-[var(--accent-pro)]'
                        : 'text-[var(--accent-con)]'
                    }`}
                  >
                    {m.side === 'pro' ? t.debate.pro : t.debate.con}
                  </p>
                  {userId && (
                    <ReportButton
                      targetType="message"
                      targetId={m.id}
                      debateId={debate.id}
                      compact
                    />
                  )}
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink)]">
                  {m.body}
                </p>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
