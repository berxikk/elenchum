'use client';

import { useState } from 'react';
import { Flag, X } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useLanguage } from '@/components/LanguageProvider';

type TargetType = 'message' | 'debate' | 'jury_vote' | 'source';
type ReportReason =
  | 'harassment'
  | 'spam'
  | 'ai_suspected'
  | 'bad_source'
  | 'off_topic'
  | 'other';

const REASONS: ReportReason[] = [
  'harassment',
  'spam',
  'ai_suspected',
  'bad_source',
  'off_topic',
  'other',
];

interface ReportButtonProps {
  targetType: TargetType;
  targetId: string | number;
  debateId?: string | null;
  compact?: boolean;
}

export function ReportButton({
  targetType,
  targetId,
  debateId = null,
  compact = false,
}: ReportButtonProps) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>('harassment');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isSupabaseConfigured()) return;
    setSubmitting(true);
    setFeedback(null);

    const supabase = createClient();
    const { data, error } = await supabase.rpc('submit_content_report', {
      p_target_type: targetType,
      p_target_id: String(targetId),
      p_debate_id: debateId,
      p_reason: reason,
      p_details: details.trim() || null,
    });

    setSubmitting(false);

    if (error) {
      setFeedback({ kind: 'err', text: error.message });
      return;
    }

    const res = data as { ok?: boolean; error?: string } | null;
    if (res?.ok) {
      setFeedback({ kind: 'ok', text: t.report.submitted });
      setDetails('');
      setTimeout(() => {
        setOpen(false);
        setFeedback(null);
      }, 1200);
      return;
    }

    if (res?.error === 'already_reported') {
      setFeedback({ kind: 'err', text: t.report.alreadyReported });
    } else if (res?.error === 'rate_limited') {
      setFeedback({ kind: 'err', text: t.report.rateLimited });
    } else {
      setFeedback({ kind: 'err', text: res?.error || 'Could not submit report.' });
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFeedback(null);
          setOpen(true);
        }}
        title={t.report.button}
        aria-label={t.report.button}
        className="inline-flex items-center gap-1 text-[11px] text-[var(--muted)] transition hover:text-[var(--accent-con)]"
      >
        <Flag className="h-3 w-3" />
        {!compact && <span>{t.report.button}</span>}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md border border-[var(--line-strong)] bg-[var(--paper)] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif-display text-xl text-[var(--ink)]">
                {t.report.title}
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.report.cancel}
                className="p-1 text-[var(--muted)] hover:text-[var(--ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <p className="mb-2 text-xs uppercase tracking-wider text-[var(--muted)]">
                  {t.report.reasonLabel}
                </p>
                <div className="space-y-1.5">
                  {REASONS.map((r) => (
                    <label
                      key={r}
                      className={`flex cursor-pointer items-center gap-2.5 border px-3 py-2 text-xs transition ${
                        reason === r
                          ? 'border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)]'
                          : 'border-[var(--line)] text-[var(--muted)] hover:border-[var(--line-strong)]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="report-reason"
                        value={r}
                        checked={reason === r}
                        onChange={() => setReason(r)}
                        className="accent-[var(--ink)]"
                      />
                      <span>{t.report.reasons[r]}</span>
                    </label>
                  ))}
                </div>
              </div>

              <textarea
                rows={3}
                maxLength={400}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={t.report.detailsPlaceholder}
                className="w-full border border-[var(--line-strong)] bg-transparent p-2.5 text-xs text-[var(--ink)] outline-none focus:border-[var(--ink)]"
              />

              {feedback && (
                <p
                  className={`border-l-2 pl-3 text-xs ${
                    feedback.kind === 'ok'
                      ? 'border-[var(--accent-pro)] text-[var(--accent-pro)]'
                      : 'border-[var(--accent-con)] text-[var(--accent-con)]'
                  }`}
                >
                  {feedback.text}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-3 py-2 text-xs text-[var(--muted)] hover:text-[var(--ink)]"
                >
                  {t.report.cancel}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="border border-[var(--ink)] bg-[var(--ink)] px-4 py-2 text-xs font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)] disabled:opacity-50"
                >
                  {submitting ? t.report.submitting : t.report.submit}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
