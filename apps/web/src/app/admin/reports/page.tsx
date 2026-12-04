'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useLanguage } from '@/components/LanguageProvider';

interface ReportRow {
  id: string;
  target_type: 'message' | 'debate' | 'jury_vote' | 'source';
  target_id: string;
  debate_id: string | null;
  reason: 'harassment' | 'spam' | 'ai_suspected' | 'bad_source' | 'off_topic' | 'other';
  details: string | null;
  status: 'open' | 'reviewed' | 'dismissed' | 'actioned';
  created_at: string;
  reporter: {
    username: string;
  } | null;
}

export default function AdminReportsPage() {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setIsAdmin(false);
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

    let query = supabase
      .from('content_reports')
      .select(
        'id, target_type, target_id, debate_id, reason, details, status, created_at, reporter:profiles!content_reports_reporter_id_fkey(username)'
      )
      .order('created_at', { ascending: false })
      .limit(100);

    if (filter === 'open') {
      query = query.eq('status', 'open');
    }

    const { data } = await query;
    setReports((data as unknown as ReportRow[]) ?? []);
    setLoading(false);
  }, [filter]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  async function handleAction(reportId: string, action: 'reviewed' | 'dismissed' | 'actioned') {
    if (!isSupabaseConfigured()) return;
    setBusyId(reportId);
    const supabase = createClient();
    await supabase.rpc('review_content_report', {
      p_report_id: reportId,
      p_action: action,
    });
    setBusyId(null);
    loadReports();
  }

  if (loading) {
    return <p className="py-16 text-sm text-[var(--muted)]">{t.debate.loading}</p>;
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg py-16">
        <p className="text-sm text-[var(--muted)]">{t.admin.denied}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8 py-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[var(--line)] pb-4">
        <div>
          <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--muted)]">
            Admin
          </p>
          <h1 className="font-serif-display mt-1 text-3xl text-[var(--ink)]">
            {t.report.adminTitle}
          </h1>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <Link
            href="/admin/proposals"
            className="text-[var(--muted)] underline underline-offset-4 hover:text-[var(--ink)]"
          >
            {t.admin.title}
          </Link>
          <div className="flex border border-[var(--line)]">
            <button
              type="button"
              onClick={() => setFilter('open')}
              className={`px-3 py-1.5 ${
                filter === 'open'
                  ? 'bg-[var(--ink)] text-[var(--paper)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              Open
            </button>
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 ${
                filter === 'all'
                  ? 'bg-[var(--ink)] text-[var(--paper)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              All
            </button>
          </div>
        </div>
      </div>

      {reports.length === 0 ? (
        <p className="py-10 text-sm text-[var(--muted)]">{t.report.adminEmpty}</p>
      ) : (
        <div className="divide-y divide-[var(--line)] border-t border-b border-[var(--line)]">
          {reports.map((r) => (
            <div key={r.id} className="py-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular border border-[var(--line-strong)] px-2 py-0.5 uppercase text-[11px] text-[var(--ink)]">
                    {r.target_type}
                  </span>
                  <span className="font-medium text-[var(--accent-con)]">
                    {t.report.reasons[r.reason]}
                  </span>
                  <span className="text-[var(--muted)]">
                    · @{r.reporter?.username ?? 'unknown'}
                  </span>
                  <span className="font-mono-tabular text-[var(--muted)]">
                    · {new Date(r.created_at).toLocaleString()}
                  </span>
                </div>
                <span className="font-mono-tabular text-[11px] uppercase text-[var(--muted)]">
                  {r.status}
                </span>
              </div>

              {r.details && (
                <p className="border-l-2 border-[var(--line-strong)] pl-3 text-sm text-[var(--ink)]">
                  {r.details}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {r.debate_id ? (
                  <Link
                    href={`/archive/${r.debate_id}`}
                    className="text-xs text-[var(--ink)] underline underline-offset-4"
                  >
                    {t.report.openDebate} →
                  </Link>
                ) : (
                  <span className="font-mono-tabular text-[11px] text-[var(--muted)]">
                    {r.target_id}
                  </span>
                )}

                {r.status === 'open' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => handleAction(r.id, 'dismissed')}
                      className="border border-[var(--line-strong)] px-3 py-1.5 text-xs text-[var(--muted)] hover:border-[var(--ink)] hover:text-[var(--ink)] disabled:opacity-50"
                    >
                      {t.report.actionDismiss}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => handleAction(r.id, 'reviewed')}
                      className="border border-[var(--line-strong)] px-3 py-1.5 text-xs text-[var(--ink)] hover:border-[var(--ink)] disabled:opacity-50"
                    >
                      {t.report.actionReviewed}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => handleAction(r.id, 'actioned')}
                      className="border border-[var(--ink)] bg-[var(--ink)] px-3 py-1.5 text-xs text-[var(--paper)] hover:bg-transparent hover:text-[var(--ink)] disabled:opacity-50"
                    >
                      {t.report.actionActioned}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
