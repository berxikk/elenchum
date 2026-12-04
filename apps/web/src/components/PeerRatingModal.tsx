'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useLanguage } from '@/components/LanguageProvider';

interface PeerRatingCardProps {
  debateId: string;
  myUserId: string;
  opponentUserId: string;
}

export function PeerRatingCard({
  debateId,
  myUserId,
  opponentUserId,
}: PeerRatingCardProps) {
  const { t } = useLanguage();
  const [argumentQuality, setArgumentQuality] = useState(4);
  const [respectfulness, setRespectfulness] = useState(5);
  const [evidenceUse, setEvidenceUse] = useState(4);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { error: insertError } = await supabase
      .from('debate_peer_ratings')
      .insert({
        debate_id: debateId,
        rater_id: myUserId,
        rated_id: opponentUserId,
        argument_quality: argumentQuality,
        respectfulness,
        evidence_use: evidenceUse,
      });

    setLoading(false);

    if (insertError) {
      if (insertError.code === '23505') {
        setSubmitted(true);
      } else {
        setError(insertError.message);
      }
      return;
    }

    setSubmitted(true);
  }

  if (submitted) {
    return (
      <p className="border-t border-[var(--line)] pt-4 text-sm text-[var(--accent-pro)]">
        {t.debate.rateSaved}
      </p>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 border-t border-[var(--line)] pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8"
    >
      <p className="text-xs uppercase tracking-wider text-[var(--muted)]">
        {t.debate.rateOpponent}
      </p>

      {error && <p className="text-xs text-[var(--accent-con)]">{error}</p>}

      <div className="space-y-4">
        <RatingRow
          label={t.debate.rateArgument}
          value={argumentQuality}
          onChange={setArgumentQuality}
        />
        <RatingRow
          label={t.debate.rateRespect}
          value={respectfulness}
          onChange={setRespectfulness}
        />
        <RatingRow
          label={t.debate.rateEvidence}
          value={evidenceUse}
          onChange={setEvidenceUse}
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full border border-[var(--ink)] bg-[var(--ink)] py-2 text-xs font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)] disabled:opacity-40"
      >
        {loading ? '...' : t.debate.save}
      </button>
    </form>
  );
}

function RatingRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className="text-[var(--ink)]">{label}</span>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={`h-7 w-7 border font-mono-tabular text-xs transition ${
              n === value
                ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                : 'border-[var(--line)] text-[var(--muted)] hover:border-[var(--ink)]'
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
