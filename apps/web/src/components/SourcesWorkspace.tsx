'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useLanguage } from '@/components/LanguageProvider';
import { containsProfanity } from '@/lib/profanity';
import type { Debate, DebateSide, DebateSource } from '@/types/database';

interface SourcesWorkspaceProps {
  debate: Debate;
  mySide: DebateSide;
  myUserId: string;
  remainingSec: number;
  sources: DebateSource[];
  onReadyClicked: () => Promise<void>;
}

const COPY = {
  en: {
    heading: 'Cite your sources',
    sub: 'Add the articles, books, or links you used during research before the debate begins.',
    titleLabel: 'Source title',
    urlLabel: 'URL (https://...)',
    addBtn: 'Add source',
    yourSources: 'Your sources',
    empty: 'No sources added yet.',
    remove: 'Remove',
    readyBtn: 'Start debate',
    readyWaiting: 'Ready — waiting for opponent',
    invalidUrl: 'Enter a valid http:// or https:// URL.',
    oppReady: 'Opponent ready',
    oppAdding: 'Opponent adding sources',
  },
  tr: {
    heading: 'Kullandığın kaynakları ekle',
    sub: 'Tartışma başlamadan önce araştırmada yararlandığın makale, kitap veya bağlantıları ekle.',
    titleLabel: 'Kaynak başlığı',
    urlLabel: 'Bağlantı (https://...)',
    addBtn: 'Kaynak ekle',
    yourSources: 'Eklediğin kaynaklar',
    empty: 'Henüz kaynak eklenmedi.',
    remove: 'Sil',
    readyBtn: 'Tartışmaya hazırım',
    readyWaiting: 'Hazırsın — rakip bekleniyor',
    invalidUrl: 'Geçerli bir http:// veya https:// bağlantısı gir.',
    oppReady: 'Rakip hazır',
    oppAdding: 'Rakip kaynak ekliyor',
  },
  de: {
    heading: 'Quellen angeben',
    sub: 'Füge die Artikel oder Links hinzu, die du während der Recherche genutzt hast.',
    titleLabel: 'Quellentitel',
    urlLabel: 'URL (https://...)',
    addBtn: 'Quelle hinzufügen',
    yourSources: 'Deine Quellen',
    empty: 'Noch keine Quellen.',
    remove: 'Entfernen',
    readyBtn: 'Bereit für die Debatte',
    readyWaiting: 'Bereit — warte auf Gegner',
    invalidUrl: 'Gib eine gültige http:// oder https:// URL ein.',
    oppReady: 'Gegner bereit',
    oppAdding: 'Gegner fügt Quellen hinzu',
  },
};

export function SourcesWorkspace({
  debate,
  mySide,
  myUserId,
  remainingSec,
  sources,
  onReadyClicked,
}: SourcesWorkspaceProps) {
  const { lang, t } = useLanguage();
  const c = COPY[lang] ?? COPY.en;

  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittingReady, setSubmittingReady] = useState(false);

  const mySources = sources.filter((s) => s.user_id === myUserId);
  const myReady =
    mySide === 'pro' ? debate.pro_sources_ready : debate.con_sources_ready;
  const oppReady =
    mySide === 'pro' ? debate.con_sources_ready : debate.pro_sources_ready;

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanTitle = title.trim();
    let cleanUrl = url.trim();
    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      cleanUrl = `https://${cleanUrl}`;
    }

    try {
      const parsed = new URL(cleanUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setError(c.invalidUrl);
        return;
      }
    } catch {
      setError(c.invalidUrl);
      return;
    }

    if (containsProfanity(cleanTitle)) {
      setError(t.debate.profanityBlocked);
      return;
    }

    setAdding(true);
    const supabase = createClient();
    const { error: insertError } = await supabase
      .from('debate_sources')
      .insert({
        debate_id: debate.id,
        user_id: myUserId,
        side: mySide,
        title: cleanTitle,
        url: cleanUrl,
      });

    setAdding(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    setTitle('');
    setUrl('');
  }

  async function handleRemove(id: string) {
    const supabase = createClient();
    await supabase.from('debate_sources').delete().eq('id', id);
  }

  async function handleReady() {
    setSubmittingReady(true);
    try {
      await onReadyClicked();
    } finally {
      setSubmittingReady(false);
    }
  }

  const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secs = String(remainingSec % 60).padStart(2, '0');

  return (
    <div className="grid gap-10 lg:grid-cols-12">
      {/* Sol: Kaynak Ekleme Formu */}
      <div className="space-y-6 lg:col-span-6">
        <div className="flex items-baseline justify-between border-b border-[var(--line)] pb-3">
          <h2 className="font-serif-display text-2xl text-[var(--ink)]">
            {c.heading}
          </h2>
          <span
            className={`font-mono-tabular text-sm font-medium ${
              remainingSec <= 30 ? 'text-[var(--accent-con)]' : 'text-[var(--ink)]'
            }`}
          >
            {mins}:{secs}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-[var(--muted)]">{c.sub}</p>

        {error && (
          <p className="border-l-2 border-[var(--accent-con)] pl-3 text-xs text-[var(--accent-con)]">
            {error}
          </p>
        )}

        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="block text-xs text-[var(--muted)]">
              {c.titleLabel}
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 w-full border-b border-[var(--line-strong)] bg-transparent py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
            />
          </div>

          <div>
            <label className="block text-xs text-[var(--muted)]">
              {c.urlLabel}
            </label>
            <input
              type="text"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className="mt-1.5 w-full border-b border-[var(--line-strong)] bg-transparent py-2 font-mono-tabular text-xs text-[var(--ink)] outline-none focus:border-[var(--ink)]"
            />
          </div>

          <button
            type="submit"
            disabled={adding || !title.trim() || !url.trim()}
            className="border border-[var(--line-strong)] px-4 py-2 text-xs font-medium text-[var(--ink)] transition hover:border-[var(--ink)] disabled:opacity-40"
          >
            {adding ? '...' : c.addBtn}
          </button>
        </form>

        <div className="space-y-3 border-t border-[var(--line)] pt-5">
          <p className="font-mono-tabular text-xs text-[var(--muted)]">
            {oppReady ? c.oppReady : c.oppAdding}
          </p>
          <button
            type="button"
            disabled={myReady || submittingReady}
            onClick={handleReady}
            className={`w-full border py-2.5 text-sm font-medium transition ${
              myReady
                ? 'border-[var(--accent-pro)] text-[var(--accent-pro)]'
                : 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)] hover:bg-transparent hover:text-[var(--ink)]'
            } disabled:opacity-60`}
          >
            {myReady ? c.readyWaiting : submittingReady ? '...' : c.readyBtn}
          </button>
        </div>
      </div>

      {/* Sağ: Eklenen Kaynaklar */}
      <div className="border-t border-[var(--line)] pt-6 lg:col-span-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
        <div className="mb-3 flex items-center justify-between text-xs text-[var(--muted)]">
          <span className="uppercase tracking-wider">{c.yourSources}</span>
          <span className="font-mono-tabular">{mySources.length}</span>
        </div>

        {mySources.length === 0 ? (
          <p className="py-8 text-xs text-[var(--muted)]">{c.empty}</p>
        ) : (
          <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {mySources.map((s) => (
              <li
                key={s.id}
                className="flex items-start justify-between gap-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-[var(--ink)]">
                    {s.title}
                  </p>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate font-mono-tabular text-[11px] text-[var(--muted)] underline underline-offset-2 hover:text-[var(--ink)]"
                  >
                    {s.url}
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(s.id)}
                  className="shrink-0 text-xs text-[var(--muted)] hover:text-[var(--accent-con)]"
                >
                  {c.remove}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
