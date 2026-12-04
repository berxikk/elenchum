'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useLanguage } from '@/components/LanguageProvider';
import type { TopicProposal } from '@/types/database';

export default function AdminProposalsPage() {
  const { t } = useLanguage();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [proposals, setProposals] = useState<TopicProposal[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      return;
    }

    const { data: prof } = await supabase
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .maybeSingle();

    if (!prof?.is_admin) {
      setIsAdmin(false);
      setLoading(false);
      return;
    }

    setIsAdmin(true);

    const { data } = await supabase
      .from('topic_proposals')
      .select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: true });

    setProposals((data as TopicProposal[]) || []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleReview(id: string, action: 'approve' | 'reject') {
    setBusyId(id);
    const supabase = createClient();
    const { error } = await supabase.rpc('review_topic_proposal', {
      p_proposal_id: id,
      p_action: action,
    });
    setBusyId(null);

    if (!error) {
      setProposals((prev) => prev.filter((p) => p.id !== id));
    }
  }

  if (loading) {
    return <p className="py-12 text-sm text-[var(--muted)]">{t.debate.loading}</p>;
  }

  if (!isAdmin) {
    return <p className="py-12 text-sm text-[var(--accent-con)]">{t.admin.denied}</p>;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8 py-4">
      <div className="flex items-baseline justify-between border-b border-[var(--line)] pb-4">
        <h1 className="font-serif-display text-3xl text-[var(--ink)]">
          {t.admin.title}
        </h1>
        <div className="flex items-center gap-4">
          <Link
            href="/admin/reports"
            className="text-xs text-[var(--muted)] underline underline-offset-4 hover:text-[var(--ink)]"
          >
            {t.report.adminTitle}
          </Link>
          <span className="font-mono-tabular text-xs text-[var(--muted)]">
            {proposals.length}
          </span>
        </div>
      </div>

      {proposals.length === 0 ? (
        <p className="py-12 text-sm text-[var(--muted)]">{t.admin.empty}</p>
      ) : (
        <ul className="divide-y divide-[var(--line)] border-b border-[var(--line)]">
          {proposals.map((p) => (
            <li key={p.id} className="space-y-3 py-6">
              <div className="flex items-center justify-between font-mono-tabular text-xs uppercase text-[var(--muted)]">
                <span>
                  {p.language} · {t.categories[p.category]}
                </span>
              </div>
              <h2 className="font-serif-display text-xl text-[var(--ink)]">
                {p.title}
              </h2>
              <div className="grid gap-3 text-xs sm:grid-cols-2">
                <div className="border-l-2 border-[var(--accent-pro)] pl-3 text-[var(--muted)]">
                  {p.pro_position}
                </div>
                <div className="border-l-2 border-[var(--accent-con)] pl-3 text-[var(--muted)]">
                  {p.con_position}
                </div>
              </div>
              <div className="flex items-center gap-3 pt-2 text-xs">
                <button
                  type="button"
                  disabled={busyId === p.id}
                  onClick={() => handleReview(p.id, 'approve')}
                  className="border border-[var(--accent-pro)] bg-[var(--accent-pro)] px-4 py-1.5 text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--accent-pro)] disabled:opacity-40"
                >
                  {t.admin.approve}
                </button>
                <button
                  type="button"
                  disabled={busyId === p.id}
                  onClick={() => handleReview(p.id, 'reject')}
                  className="border border-[var(--accent-con)] px-4 py-1.5 text-[var(--accent-con)] transition hover:bg-[var(--accent-con)] hover:text-[var(--paper)] disabled:opacity-40"
                >
                  {t.admin.reject}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
