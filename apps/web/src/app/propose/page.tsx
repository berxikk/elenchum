'use client';

import { useEffect, useState } from 'react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useLanguage } from '@/components/LanguageProvider';
import { LANGUAGE_LABELS } from '@/lib/i18n';
import { containsProfanity } from '@/lib/profanity';
import type { AppLanguage, TopicCategory, TopicProposal } from '@/types/database';

const LANGUAGES: AppLanguage[] = ['en', 'tr', 'de'];
const CATEGORIES: Exclude<TopicCategory, 'rastgele'>[] = [
  'teknoloji',
  'felsefe',
  'toplum',
  'ekonomi',
  'bilim',
];

export default function ProposeTopicPage() {
  const { lang, t } = useLanguage();
  const [language, setLanguage] = useState<AppLanguage>(lang);
  const [category, setCategory] =
    useState<Exclude<TopicCategory, 'rastgele'>>('teknoloji');
  const [title, setTitle] = useState('');
  const [proPosition, setProPosition] = useState('');
  const [conPosition, setConPosition] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [myProposals, setMyProposals] = useState<TopicProposal[]>([]);

  useEffect(() => {
    setLanguage(lang);
  }, [lang]);

  async function loadMyProposals() {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from('topic_proposals')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20);

    setMyProposals((data as TopicProposal[]) || []);
  }

  useEffect(() => {
    loadMyProposals();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!isSupabaseConfigured()) {
      setError(t.auth.errEnv);
      return;
    }

    if (
      containsProfanity(title) ||
      containsProfanity(proPosition) ||
      containsProfanity(conPosition)
    ) {
      setError(t.debate.profanityBlocked);
      return;
    }

    setSubmitting(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setSubmitting(false);
      return;
    }

    const { error: insertError } = await supabase
      .from('topic_proposals')
      .insert({
        user_id: user.id,
        language,
        category,
        title: title.trim(),
        pro_position: proPosition.trim(),
        con_position: conPosition.trim(),
      });

    setSubmitting(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    setTitle('');
    setProPosition('');
    setConPosition('');
    setSuccess(t.propose.submitted);
    loadMyProposals();
  }

  const statusLabel = (s: TopicProposal['status']) =>
    s === 'approved'
      ? t.propose.approved
      : s === 'rejected'
      ? t.propose.rejected
      : t.propose.pending;

  return (
    <div className="mx-auto max-w-xl space-y-10 py-4">
      <header className="border-b border-[var(--line)] pb-4">
        <h1 className="font-serif-display text-3xl text-[var(--ink)]">
          {t.propose.title}
        </h1>
        <p className="mt-1 text-xs text-[var(--muted)]">{t.propose.sub}</p>
      </header>

      {error && (
        <p className="border-l-2 border-[var(--accent-con)] pl-3 text-sm text-[var(--accent-con)]">
          {error}
        </p>
      )}

      {success && (
        <p className="border-l-2 border-[var(--accent-pro)] pl-3 text-sm text-[var(--accent-pro)]">
          {success}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-2 block text-xs uppercase tracking-wider text-[var(--muted)]">
              {t.propose.language}
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as AppLanguage)}
              className="w-full border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
            >
              {LANGUAGES.map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_LABELS[code]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-xs uppercase tracking-wider text-[var(--muted)]">
              {t.propose.category}
            </label>
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as Exclude<TopicCategory, 'rastgele'>)
              }
              className="w-full border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t.categories[c]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs text-[var(--muted)]">
            {t.propose.topicTitle}
          </label>
          <input
            type="text"
            required
            minLength={10}
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1.5 w-full border-b border-[var(--line-strong)] bg-transparent py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
          />
        </div>

        <div>
          <label className="block text-xs text-[var(--accent-pro)]">
            {t.propose.proPosition}
          </label>
          <textarea
            rows={2}
            required
            minLength={10}
            maxLength={400}
            value={proPosition}
            onChange={(e) => setProPosition(e.target.value)}
            className="mt-1.5 w-full resize-none border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
          />
        </div>

        <div>
          <label className="block text-xs text-[var(--accent-con)]">
            {t.propose.conPosition}
          </label>
          <textarea
            rows={2}
            required
            minLength={10}
            maxLength={400}
            value={conPosition}
            onChange={(e) => setConPosition(e.target.value)}
            className="mt-1.5 w-full resize-none border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full border border-[var(--ink)] bg-[var(--ink)] py-2.5 text-sm font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)] disabled:opacity-40"
        >
          {submitting ? t.auth.wait : t.propose.submit}
        </button>
      </form>

      <section className="space-y-3 border-t border-[var(--line)] pt-8">
        <h2 className="text-xs uppercase tracking-wider text-[var(--muted)]">
          {t.propose.myProposals}
        </h2>
        {myProposals.length === 0 ? (
          <p className="text-xs text-[var(--muted)]">{t.propose.none}</p>
        ) : (
          <ul className="divide-y divide-[var(--line)] border-b border-[var(--line)] text-sm">
            {myProposals.map((p) => (
              <li
                key={p.id}
                className="flex items-baseline justify-between gap-4 py-3"
              >
                <span className="text-[var(--ink)]">{p.title}</span>
                <span
                  className={`shrink-0 font-mono-tabular text-xs ${
                    p.status === 'approved'
                      ? 'text-[var(--accent-pro)]'
                      : p.status === 'rejected'
                      ? 'text-[var(--accent-con)]'
                      : 'text-[var(--muted)]'
                  }`}
                >
                  {p.language.toUpperCase()} · {statusLabel(p.status)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
