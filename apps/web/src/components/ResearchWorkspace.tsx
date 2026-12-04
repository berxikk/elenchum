'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useLanguage } from '@/components/LanguageProvider';
import type { Debate, DebateSide } from '@/types/database';

interface ResearchWorkspaceProps {
  debate: Debate;
  mySide: DebateSide;
  myUserId: string;
  remainingSec: number;
  opponentOnline: boolean;
  onReadyClicked: () => Promise<void>;
  notes: string;
  onNotesChange: (next: string) => void;
}

export function ResearchWorkspace({
  debate,
  mySide,
  myUserId,
  remainingSec,
  opponentOnline,
  onReadyClicked,
  notes,
  onNotesChange,
}: ResearchWorkspaceProps) {
  const { t } = useLanguage();
  const [savingState, setSavingState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [submittingReady, setSubmittingReady] = useState(false);

  const myReady = mySide === 'pro' ? debate.pro_ready : debate.con_ready;
  const opponentReady = mySide === 'pro' ? debate.con_ready : debate.pro_ready;
  const myPosition =
    mySide === 'pro' ? debate.topics?.pro_position : debate.topics?.con_position;
  const opponentPosition =
    mySide === 'pro' ? debate.topics?.con_position : debate.topics?.pro_position;

  useEffect(() => {
    const timer = setTimeout(async () => {
      setSavingState('saving');
      const supabase = createClient();
      await supabase.from('debate_notes').upsert(
        {
          debate_id: debate.id,
          user_id: myUserId,
          content: notes,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'debate_id,user_id' }
      );
      setSavingState('saved');
    }, 800);

    return () => clearTimeout(timer);
  }, [notes, debate.id, myUserId]);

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
      <div className="space-y-6 lg:col-span-5">
        <div
          className={`border-l-2 pl-4 ${
            mySide === 'pro' ? 'border-[var(--accent-pro)]' : 'border-[var(--accent-con)]'
          }`}
        >
          <p
            className={`font-mono-tabular text-xs uppercase tracking-wider ${
              mySide === 'pro' ? 'text-[var(--accent-pro)]' : 'text-[var(--accent-con)]'
            }`}
          >
            {mySide === 'pro' ? t.debate.pro : t.debate.con}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink)]">
            {myPosition}
          </p>
        </div>

        <div className="border-t border-[var(--line)] pt-5">
          <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--muted)]">
            {t.debate.opposingView}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
            {opponentPosition}
          </p>
        </div>

        <div className="space-y-3 border-t border-[var(--line)] pt-5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[var(--muted)]">{t.debate.remaining}</span>
            <span className="font-mono-tabular text-sm font-medium text-[var(--ink)]">
              {mins}:{secs}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[var(--muted)]">{t.debate.opponent}</span>
            <span className="text-[var(--ink)]">
              {opponentReady
                ? t.debate.oppReady
                : opponentOnline
                ? t.debate.oppResearching
                : t.debate.oppWaiting}
            </span>
          </div>
        </div>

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
          {myReady
            ? t.debate.readyWaiting
            : submittingReady
            ? t.debate.saving
            : t.debate.readyBtn}
        </button>
      </div>

      <div className="flex flex-col border-t border-[var(--line)] pt-6 lg:col-span-7 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
        <div className="mb-3 flex items-center justify-between text-xs text-[var(--muted)]">
          <span className="uppercase tracking-wider">
            {t.debate.notesPrivate}
          </span>
          <span className="font-mono-tabular">
            {savingState === 'saving'
              ? t.debate.saving
              : savingState === 'saved'
              ? t.debate.saved
              : ''}
          </span>
        </div>

        <textarea
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder={t.debate.notesPlaceholder}
          className="min-h-[380px] flex-1 resize-none bg-transparent text-sm leading-relaxed text-[var(--ink)] outline-none placeholder:text-[#a8a69e]"
        />
      </div>
    </div>
  );
}
