'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, Check, Scale } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useLanguage } from '@/components/LanguageProvider';
import { ReportButton } from '@/components/ReportButton';
import { TurnstileWidget, isTurnstileEnabled } from '@/components/TurnstileWidget';
import { containsProfanity } from '@/lib/profanity';
import NotFound from '@/app/not-found';
import type {
  Debate,
  DebateMessage,
  DebateSide,
  DebateSource,
  Profile,
} from '@/types/database';

const MIN_READ_SECONDS = 15;
const MIN_REASON_CHARS = 20;

const GUARD_COPY = {
  en: {
    deliberation: 'Deliberation',
    quorumLabel: 'Verdict progress',
    sources: 'Cited sources',
    noSources: 'No sources cited.',
    transcript: 'Transcript',
    selectVerdict: 'Select the stronger case',
    needDebate: 'Complete at least 1 debate before voting in the Jury.',
    lowRel: 'Reliability score of at least 60% is required to vote.',
    readWait: 'Reading check',
    reasonLabel: 'Reasoning (min. 20 characters)',
    reasonPlaceholder: 'Explain which arguments or evidence convinced you...',
    errShort: 'Reasoning must be at least 20 characters.',
    errCooldown: 'Please wait 45 seconds between jury votes.',
    errHourly: 'Hourly limit reached (max 10 votes per hour).',
    errCollusion: 'Vote limit reached for these participants this week.',
  },
  tr: {
    deliberation: 'Karar Paneli',
    quorumLabel: 'Karar ilerlemesi',
    sources: 'Kullanılan kaynaklar',
    noSources: 'Eklenen kaynak yok.',
    transcript: 'Tartışma metni',
    selectVerdict: 'Daha güçlü argümanı seç',
    needDebate: 'Jüri oyu verebilmek için en az 1 münazara tamamlamalısın.',
    lowRel: 'Jüri oyu verebilmek için güvenilirlik puanın en az %60 olmalı.',
    readWait: 'Okuma süresi',
    reasonLabel: 'Gerekçe (en az 20 karakter)',
    reasonPlaceholder: 'Hangi argüman veya kanıt kararını etkiledi...',
    errShort: 'Gerekçe en az 20 karakter olmalıdır.',
    errCooldown: 'İki jüri oyu arasında en az 45 saniye beklemelisin.',
    errHourly: 'Saatlik jüri oy sınırına (10 oy) ulaştın.',
    errCollusion: 'Bu katılımcıların tartışmaları için haftalık oy sınırına ulaştın.',
  },
  de: {
    deliberation: 'Urteilspanel',
    quorumLabel: 'Fortschritt',
    sources: 'Verwendete Quellen',
    noSources: 'Keine Quellen angegeben.',
    transcript: 'Protokoll',
    selectVerdict: 'Stärkere Argumentation wählen',
    needDebate: 'Schließe mindestens 1 Debatte ab, bevor du in der Jury abstimmst.',
    lowRel: 'Für Jury-Stimmen ist mindestens 60% Zuverlässigkeit erforderlich.',
    readWait: 'Lesezeit',
    reasonLabel: 'Begründung (mind. 20 Zeichen)',
    reasonPlaceholder: 'Erkläre kurz, welche Argumente dich überzeugt haben...',
    errShort: 'Die Begründung muss mindestens 20 Zeichen lang sein.',
    errCooldown: 'Bitte warte 45 Sekunden zwischen Jury-Stimmen.',
    errHourly: 'Stündliches Limit erreicht (max. 10 Stimmen/Std.).',
    errCollusion: 'Wochenlimit für diese Teilnehmer erreicht.',
  },
};

export default function JuryVotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: debateId } = use(params);
  const { lang, t } = useLanguage();
  const g = GUARD_COPY[lang] ?? GUARD_COPY.en;

  const [debate, setDebate] = useState<Debate | null>(null);
  const [messages, setMessages] = useState<DebateMessage[]>([]);
  const [sources, setSources] = useState<DebateSource[]>([]);
  const [existingVotesCount, setExistingVotesCount] = useState(0);
  const [alreadyVoted, setAlreadyVoted] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [myProfile, setMyProfile] = useState<Profile | null>(null);
  const [selectedSide, setSelectedSide] = useState<DebateSide | null>(null);
  const [reasoning, setReasoning] = useState('');
  const [readLeft, setReadLeft] = useState(MIN_READ_SECONDS);
  const [pasteWarn, setPasteWarn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    pro_votes: number;
    con_votes: number;
    total_votes: number;
    completed: boolean;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstileActive = isTurnstileEnabled();

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const [
        { data: sessionData },
        { data: debateRow },
        { data: msgRows },
        { data: srcRows },
        { data: voteRows },
      ] = await Promise.all([
        supabase.auth.getSession(),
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
          .from('jury_votes')
          .select('voter_id')
          .eq('debate_id', debateId),
      ]);

      const user = sessionData.session?.user ?? null;
      setSignedIn(Boolean(user));
      setMyUserId(user?.id ?? null);
      setDebate(debateRow as Debate | null);
      setMessages((msgRows as DebateMessage[]) || []);
      setSources((srcRows as DebateSource[]) || []);
      const vList = voteRows || [];
      setExistingVotesCount(vList.length);
      if (user && vList.some((v) => v.voter_id === user.id)) {
        setAlreadyVoted(true);
      }

      if (user) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();
        setMyProfile(prof as Profile | null);
      }

      setLoading(false);
    }

    load();
  }, [debateId]);

  useEffect(() => {
    if (loading || !debate || !signedIn || alreadyVoted) return;
    if (readLeft <= 0) return;

    const timer = setInterval(() => {
      setReadLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [loading, debate, signedIn, alreadyVoted, readLeft]);

  function mapServerError(msg: string): string {
    if (msg.includes('JURY_MIN_DEBATES')) return g.needDebate;
    if (msg.includes('JURY_LOW_RELIABILITY')) return g.lowRel;
    if (msg.includes('JURY_SHORT_REASONING')) return g.errShort;
    if (msg.includes('JURY_COOLDOWN')) return g.errCooldown;
    if (msg.includes('JURY_HOURLY_LIMIT')) return g.errHourly;
    if (msg.includes('JURY_COLLUSION_LIMIT')) return g.errCollusion;
    if (msg.includes('PROFANITY_BLOCKED')) return t.debate.profanityBlocked;
    return msg;
  }

  async function handleVote(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSide || !signedIn || readLeft > 0) return;

    const cleanReason = reasoning.trim();
    if (cleanReason.length < MIN_REASON_CHARS) {
      setError(g.errShort);
      return;
    }

    if (containsProfanity(cleanReason)) {
      setError(t.debate.profanityBlocked);
      return;
    }

    setSubmitting(true);
    setError(null);

    if (turnstileActive) {
      if (!turnstileToken) {
        setSubmitting(false);
        setError(t.turnstile.required);
        return;
      }
      const verifyRes = await fetch('/api/turnstile/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: turnstileToken }),
      });
      const verifyJson = (await verifyRes.json().catch(() => null)) as { ok?: boolean } | null;
      if (!verifyJson?.ok) {
        setSubmitting(false);
        setError(t.turnstile.failed);
        return;
      }
    }

    const supabase = createClient();
    const { data, error: rpcError } = await supabase.rpc('submit_jury_vote', {
      p_debate_id: debateId,
      p_voted_side: selectedSide,
      p_reasoning: cleanReason,
    });

    setSubmitting(false);

    if (rpcError) {
      setError(mapServerError(rpcError.message));
      return;
    }

    const res = data as {
      pro_votes: number;
      con_votes: number;
      total_votes: number;
      completed: boolean;
    };
    setSubmittedResult(res);
    setExistingVotesCount(res.total_votes);
  }

  if (loading) {
    return (
      <div className="space-y-4 py-8">
        <div className="h-24 animate-pulse border border-[var(--line)] bg-[var(--surface)]/60" />
        <div className="h-64 animate-pulse border border-[var(--line)] bg-[var(--surface)]/60" />
      </div>
    );
  }

  if (!debate) {
    return <NotFound />;
  }

  const isParticipant =
    Boolean(myUserId) &&
    (debate.pro_user_id === myUserId || debate.con_user_id === myUserId);
  const lacksDebates = myProfile ? myProfile.debates_completed < 1 : false;
  const lowReliability = myProfile ? myProfile.reliability_score < 60 : false;
  const reasonLen = reasoning.trim().length;
  const readPct = Math.round(
    ((MIN_READ_SECONDS - readLeft) / MIN_READ_SECONDS) * 100
  );

  return (
    <div className="space-y-8 py-4">
      <Link
        href="/jury"
        className="inline-flex items-center gap-1.5 font-mono-tabular text-xs text-[var(--muted)] hover:text-[var(--ink)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t.jury.title}
      </Link>

      {/* İki Sütunlu Modern İnceleme & Karar Düzeni */}
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Sol Ana Sütun: Konu + Kaynaklar + Tartışma Dökümü */}
        <div className="space-y-8 lg:col-span-7">
          <header className="space-y-5 border-b border-[var(--line)] pb-6">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-[11px] uppercase tracking-widest text-[var(--muted)]">
                {debate.topics?.category
                  ? t.categories[debate.topics.category]
                  : ''}
              </span>
              {myUserId && (
                <ReportButton
                  targetType="debate"
                  targetId={debate.id}
                  debateId={debate.id}
                />
              )}
            </div>
            <h1 className="font-serif-display text-3xl leading-snug text-[var(--ink)]">
              {debate.topics?.title}
            </h1>

            <div className="grid gap-4 text-xs sm:grid-cols-2">
              <div className="border border-[var(--line)] bg-[var(--surface)] p-4">
                <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-[var(--accent-pro)]">
                  {t.debate.pro}
                </p>
                <p className="mt-1.5 leading-relaxed text-[var(--muted)]">
                  {debate.topics?.pro_position}
                </p>
              </div>
              <div className="border border-[var(--line)] bg-[var(--surface)] p-4">
                <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-[var(--accent-con)]">
                  {t.debate.con}
                </p>
                <p className="mt-1.5 leading-relaxed text-[var(--muted)]">
                  {debate.topics?.con_position}
                </p>
              </div>
            </div>
          </header>

          {/* Kullanılan Kaynaklar */}
          {sources.length > 0 && (
            <section className="space-y-3 border-b border-[var(--line)] pb-6">
              <h2 className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-wider text-[var(--muted)]">
                <BookOpen className="h-3.5 w-3.5" />
                {g.sources} ({sources.length})
              </h2>
              <ul className="space-y-2 text-xs">
                {sources.map((s) => (
                  <li key={s.id} className="flex items-baseline gap-2.5">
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
            </section>
          )}

          {/* Numaralı Diyalog Dökümü */}
          <section className="space-y-3">
            <h2 className="font-mono-tabular text-[11px] uppercase tracking-wider text-[var(--muted)]">
              {g.transcript} ({messages.length})
            </h2>

            {messages.length === 0 ? (
              <p className="py-8 text-xs text-[var(--muted)]">
                {t.jury.noMessages}
              </p>
            ) : (
              <ol className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
                {messages.map((m, idx) => (
                  <li key={m.id} className="py-5">
                    <div className="mb-2 flex items-center justify-between font-mono-tabular text-[11px] uppercase tracking-wider">
                      <span
                        className={
                          m.side === 'pro'
                            ? 'text-[var(--accent-pro)]'
                            : 'text-[var(--accent-con)]'
                        }
                      >
                        {m.side === 'pro' ? t.debate.pro : t.debate.con}
                      </span>
                      <div className="flex items-center gap-3">
                        {myUserId && (
                          <ReportButton
                            targetType="message"
                            targetId={m.id}
                            debateId={debate.id}
                            compact
                          />
                        )}
                        <span className="text-[var(--muted)]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink)]">
                      {m.body}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        {/* Sağ Yapışkan Karar Paneli */}
        <aside className="lg:col-span-5">
          <div className="sticky top-6 space-y-6 border border-[var(--line)] bg-[var(--surface)] p-6">
            <div className="space-y-3 border-b border-[var(--line)] pb-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-wider text-[var(--ink)]">
                  <Scale className="h-3.5 w-3.5" />
                  {g.deliberation}
                </span>
                <span className="font-mono-tabular text-xs text-[var(--muted)]">
                  {Math.min(5, existingVotesCount)}/5
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((seg) => (
                  <div
                    key={seg}
                    className={`h-1.5 ${
                      seg <= existingVotesCount
                        ? 'bg-[var(--ink)]'
                        : 'bg-[var(--line)]'
                    }`}
                  />
                ))}
              </div>
            </div>

            {!signedIn ? (
              <div className="space-y-4">
                <p className="text-xs leading-relaxed text-[var(--muted)]">
                  {t.juryGuest.signInToVote}
                </p>
                <Link
                  href="/auth/login"
                  className="block border border-[var(--ink)] bg-[var(--ink)] py-2.5 text-center text-xs font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)]"
                >
                  {t.nav.login}
                </Link>
              </div>
            ) : isParticipant ? (
              <p className="text-xs leading-relaxed text-[var(--muted)]">
                {t.jury.cannotVoteOwn}
              </p>
            ) : alreadyVoted && !submittedResult ? (
              <p className="inline-flex items-center gap-2 text-xs text-[var(--accent-pro)]">
                <Check className="h-4 w-4" />
                {t.jury.voteSaved}
              </p>
            ) : lacksDebates ? (
              <p className="text-xs leading-relaxed text-[var(--muted)]">
                {g.needDebate}
              </p>
            ) : lowReliability ? (
              <p className="text-xs leading-relaxed text-[var(--accent-con)]">
                {g.lowRel}
              </p>
            ) : submittedResult ? (
              <div className="space-y-2 text-sm">
                <p className="inline-flex items-center gap-2 font-medium text-[var(--accent-pro)]">
                  <Check className="h-4 w-4" />
                  {t.jury.voteSaved}
                </p>
                <p className="font-mono-tabular text-xs text-[var(--muted)]">
                  {t.debate.pro} {submittedResult.pro_votes} — {t.debate.con}{' '}
                  {submittedResult.con_votes} ({submittedResult.total_votes}/5)
                </p>
              </div>
            ) : (
              <form onSubmit={handleVote} className="space-y-5">
                {readLeft > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between font-mono-tabular text-[11px] text-[var(--muted)]">
                      <span>{g.readWait}</span>
                      <span>{readLeft}s</span>
                    </div>
                    <div className="h-1 w-full bg-[var(--line)]">
                      <div
                        style={{ width: `${readPct}%` }}
                        className="h-full bg-[var(--ink)] transition-all duration-500"
                      />
                    </div>
                  </div>
                )}

                {error && (
                  <p className="border-l-2 border-[var(--accent-con)] pl-2.5 text-xs text-[var(--accent-con)]">
                    {error}
                  </p>
                )}

                <div className="space-y-2">
                  <p className="text-xs text-[var(--muted)]">
                    {g.selectVerdict}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSelectedSide('pro')}
                      className={`border py-3 text-xs font-medium uppercase tracking-wider transition ${
                        selectedSide === 'pro'
                          ? 'border-[var(--accent-pro)] bg-[var(--accent-pro)] text-[var(--paper)]'
                          : 'border-[var(--line-strong)] text-[var(--ink)] hover:border-[var(--ink)]'
                      }`}
                    >
                      {t.debate.pro}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedSide('con')}
                      className={`border py-3 text-xs font-medium uppercase tracking-wider transition ${
                        selectedSide === 'con'
                          ? 'border-[var(--accent-con)] bg-[var(--accent-con)] text-[var(--paper)]'
                          : 'border-[var(--line-strong)] text-[var(--ink)] hover:border-[var(--ink)]'
                      }`}
                    >
                      {t.debate.con}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[var(--muted)]">
                    <label>{g.reasonLabel}</label>
                    <span
                      className={`font-mono-tabular ${
                        reasonLen >= MIN_REASON_CHARS
                          ? 'text-[var(--accent-pro)]'
                          : 'text-[var(--muted)]'
                      }`}
                    >
                      {reasonLen}/{MIN_REASON_CHARS}
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    required
                    minLength={MIN_REASON_CHARS}
                    maxLength={500}
                    value={reasoning}
                    onChange={(e) => setReasoning(e.target.value)}
                    onPaste={(e) => {
                      e.preventDefault();
                      setPasteWarn(true);
                      setTimeout(() => setPasteWarn(false), 3000);
                    }}
                    placeholder={g.reasonPlaceholder}
                    className="w-full resize-none border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 text-xs leading-relaxed text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                  />
                  {pasteWarn && (
                    <p className="text-[11px] text-[var(--accent-con)]">
                      {t.debate.pasteBlocked}
                    </p>
                  )}
                </div>

                <TurnstileWidget onVerify={setTurnstileToken} />

                <button
                  type="submit"
                  disabled={
                    !selectedSide ||
                    submitting ||
                    readLeft > 0 ||
                    reasonLen < MIN_REASON_CHARS ||
                    (turnstileActive && !turnstileToken)
                  }
                  className="w-full border border-[var(--ink)] bg-[var(--ink)] py-2.5 text-xs font-medium uppercase tracking-wider text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)] disabled:opacity-35"
                >
                  {submitting
                    ? '...'
                    : readLeft > 0
                    ? `${g.readWait} (${readLeft}s)`
                    : t.jury.submitVote}
                </button>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
