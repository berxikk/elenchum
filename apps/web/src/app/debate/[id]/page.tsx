'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  onExtensionAiBlocked,
  pingExtension,
  startDebateExtensionLock,
  stopDebateExtensionLock,
} from '@/lib/extension';
import { useLanguage } from '@/components/LanguageProvider';
import { playPhaseChime } from '@/lib/chime';
import { ResearchWorkspace } from '@/components/ResearchWorkspace';
import { SourcesWorkspace } from '@/components/SourcesWorkspace';
import { DebateArena } from '@/components/DebateArena';
import { PeerRatingCard } from '@/components/PeerRatingModal';
import type {
  Debate,
  DebateMessage,
  DebateSide,
  DebateSource,
} from '@/types/database';

type PendingExit =
  | { type: 'href'; href: string }
  | { type: 'logout' }
  | { type: 'back' }
  | null;

export default function DebateRoomPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: debateId } = use(params);
  const router = useRouter();
  const { t } = useLanguage();

  const [debate, setDebate] = useState<Debate | null>(null);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [sources, setSources] = useState<DebateSource[]>([]);
  const [messages, setMessages] = useState<DebateMessage[]>([]);
  const [remainingSec, setRemainingSec] = useState(0);
  const [graceSec, setGraceSec] = useState(0);
  const [opponentOnline, setOpponentOnline] = useState(false);
  const [opponentTyping, setOpponentTyping] = useState(false);
  const [extLocked, setExtLocked] = useState(false);
  const [extWarning, setExtWarning] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [pendingExit, setPendingExit] = useState<PendingExit>(null);
  const [exiting, setExiting] = useState(false);

  const missedHeartbeatsRef = useRef(0);
  const advancingRef = useRef(false);
  const allowUnloadRef = useRef(false);
  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>['channel']> | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const lastTypingSentRef = useRef(0);
  const prevPhaseRef = useRef<string | null>(null);
  const finalTwoChimingRef = useRef(false);

  const isActive =
    debate?.status === 'researching' || debate?.status === 'debating';
  const isSourcesPhase =
    debate?.status === 'researching' && Boolean(debate?.sources_ends_at);

  const loadDebate = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setError('Auth required.');
      setLoading(false);
      return;
    }

    setMyUserId(user.id);

    const { data: debateRow, error: fetchError } = await supabase
      .from('debates')
      .select('*, topics(*)')
      .eq('id', debateId)
      .single();

    if (fetchError || !debateRow) {
      setError('Not found.');
      setLoading(false);
      return;
    }

    setDebate(debateRow as Debate);

    const [{ data: noteRow }, { data: msgRows }, { data: sourceRows }] =
      await Promise.all([
        supabase
          .from('debate_notes')
          .select('content')
          .eq('debate_id', debateId)
          .eq('user_id', user.id)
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
      ]);

    if (noteRow?.content) setNotes(noteRow.content);
    if (msgRows) setMessages(msgRows as DebateMessage[]);
    if (sourceRows) setSources(sourceRows as DebateSource[]);
    setLoading(false);
  }, [debateId]);

  useEffect(() => {
    loadDebate();
  }, [loadDebate]);

  useEffect(() => {
    if (!isActive) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (allowUnloadRef.current) return;
      e.preventDefault();
      e.returnValue = t.debate.exitTitle;
      return t.debate.exitTitle;
    };

    const handleDocumentClick = (e: MouseEvent) => {
      if (allowUnloadRef.current) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const logoutBtn = target.closest('[data-nav-exit="logout"]');
      if (logoutBtn) {
        e.preventDefault();
        e.stopPropagation();
        setPendingExit({ type: 'logout' });
        return;
      }

      const anchor = target.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;

      const href = anchor.getAttribute('href') || '';
      if (!href || href.startsWith('#') || anchor.target === '_blank') return;

      if (!href.startsWith(`/debate/${debateId}`)) {
        e.preventDefault();
        e.stopPropagation();
        setPendingExit({ type: 'href', href });
      }
    };

    window.history.pushState({ debateGuard: true }, '', window.location.href);
    const handlePopState = () => {
      if (allowUnloadRef.current) return;
      window.history.pushState({ debateGuard: true }, '', window.location.href);
      setPendingExit({ type: 'back' });
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('click', handleDocumentClick, true);
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('click', handleDocumentClick, true);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isActive, debateId, t.debate.exitTitle]);

  useEffect(() => {
    if (!myUserId) return;
    const supabase = createClient();

    const roomChannel = supabase
      .channel(`debate_room_${debateId}`, {
        config: { presence: { key: myUserId } },
      })
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'debates',
          filter: `id=eq.${debateId}`,
        },
        (payload) => {
          setDebate((prev) =>
            prev ? { ...prev, ...(payload.new as Partial<Debate>) } : prev
          );
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'debate_messages',
          filter: `debate_id=eq.${debateId}`,
        },
        (payload) => {
          const msg = payload.new as DebateMessage;
          setMessages((prev) =>
            prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
          );
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'debate_sources',
          filter: `debate_id=eq.${debateId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const src = payload.new as DebateSource;
            setSources((prev) =>
              prev.some((s) => s.id === src.id) ? prev : [...prev, src]
            );
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id?: string }).id;
            if (oldId) {
              setSources((prev) => prev.filter((s) => s.id !== oldId));
            }
          }
        }
      )
      .on('presence', { event: 'sync' }, () => {
        const state = roomChannel.presenceState();
        const presentIds = Object.keys(state);
        setOpponentOnline(presentIds.some((uid) => uid !== myUserId));
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (payload?.userId && payload.userId !== myUserId) {
          setOpponentTyping(true);
          if (typingTimeoutRef.current) {
            window.clearTimeout(typingTimeoutRef.current);
          }
          typingTimeoutRef.current = window.setTimeout(() => {
            setOpponentTyping(false);
          }, 2500);
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await roomChannel.track({ online_at: new Date().toISOString() });
        }
      });

    channelRef.current = roomChannel;

    return () => {
      channelRef.current = null;
      if (typingTimeoutRef.current) {
        window.clearTimeout(typingTimeoutRef.current);
      }
      supabase.removeChannel(roomChannel);
    };
  }, [debateId, myUserId]);

  useEffect(() => {
    if (!debate || !myUserId) return;
    const isActivePhase =
      debate.status === 'researching' || debate.status === 'debating';

    if (!isActivePhase) {
      stopDebateExtensionLock();
      setExtLocked(false);
      return;
    }

    const totalEndMs =
      debate.status === 'debating' && debate.debate_ends_at
        ? new Date(debate.debate_ends_at).getTime() + 5 * 60 * 1000
        : new Date(debate.research_ends_at).getTime() +
          (debate.mode === 'deep_20_40' ? 50 : 30) * 60 * 1000;

    startDebateExtensionLock({
      debateId: debate.id,
      endsAt: totalEndMs,
      debateUrl: window.location.href,
    }).then((res) => {
      setExtLocked(res.installed && res.locked);
    });

    const unsubBlocked = onExtensionAiBlocked(async ({ domain }) => {
      setExtWarning(`Blocked: ${domain}`);
      const supabase = createClient();
      await supabase.rpc('log_integrity_event', {
        p_debate_id: debate.id,
        p_event_type: 'ai_site_blocked',
        p_metadata: { domain },
      });
    });

    const heartbeat = setInterval(async () => {
      const res = await pingExtension();
      if (res.installed && res.locked) {
        missedHeartbeatsRef.current = 0;
        setExtLocked(true);
        setExtWarning(null);
      } else {
        missedHeartbeatsRef.current += 1;
        setExtLocked(false);
        if (missedHeartbeatsRef.current === 2) {
          setExtWarning('Extension disconnected.');
          const supabase = createClient();
          await supabase.rpc('log_integrity_event', {
            p_debate_id: debate.id,
            p_event_type: 'extension_disconnected',
            p_metadata: {},
          });
        }
      }
    }, 10000);

    return () => {
      clearInterval(heartbeat);
      unsubBlocked();
    };
  }, [
    debate?.id,
    debate?.status,
    debate?.research_ends_at,
    debate?.sources_ends_at,
    debate?.debate_ends_at,
    myUserId,
  ]);

  useEffect(() => {
    if (!debate) return;
    const targetIso =
      debate.status === 'researching'
        ? debate.sources_ends_at || debate.research_ends_at
        : debate.status === 'debating'
        ? debate.debate_ends_at
        : null;

    if (!targetIso) {
      setRemainingSec(0);
      setGraceSec(0);
      return;
    }

    const targetMs = new Date(targetIso).getTime();
    const graceExtraMs = debate.status === 'debating' ? 20_000 : 0;

    const tick = async () => {
      const now = Date.now();
      const diff = Math.max(0, Math.floor((targetMs - now) / 1000));
      setRemainingSec(diff);

      const remainingGrace =
        debate.status === 'debating' && diff === 0
          ? Math.max(0, Math.floor((targetMs + graceExtraMs - now) / 1000))
          : 0;
      setGraceSec(remainingGrace);

      if (now >= targetMs + graceExtraMs && !advancingRef.current) {
        advancingRef.current = true;
        const supabase = createClient();
        const { data } = await supabase.rpc('advance_debate_phase', {
          p_debate_id: debate.id,
        });
        if (data) {
          setDebate((prev) =>
            prev ? { ...prev, ...(data as Partial<Debate>) } : prev
          );
        }
        setTimeout(() => {
          advancingRef.current = false;
        }, 3000);
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [
    debate?.id,
    debate?.status,
    debate?.research_ends_at,
    debate?.sources_ends_at,
    debate?.debate_ends_at,
  ]);

  // Faz değişiminde ve son 2 dakikada hafif sesli uyarı + sekme başlığında canlı sayaç
  useEffect(() => {
    if (!debate) return;
    const currentPhaseKey =
      debate.status === 'researching' && debate.sources_ends_at
        ? 'sources'
        : debate.status;

    if (prevPhaseRef.current && prevPhaseRef.current !== currentPhaseKey) {
      playPhaseChime();
    }
    prevPhaseRef.current = currentPhaseKey;
  }, [debate?.status, debate?.sources_ends_at]);

  useEffect(() => {
    if (
      debate?.status === 'debating' &&
      remainingSec === 120 &&
      !finalTwoChimingRef.current
    ) {
      finalTwoChimingRef.current = true;
      playPhaseChime();
    }
    if (remainingSec > 120) {
      finalTwoChimingRef.current = false;
    }
  }, [debate?.status, remainingSec]);

  useEffect(() => {
    if (!isActive) {
      document.title = 'elenchum — virtual debate';
      return;
    }
    const mm = String(Math.floor(remainingSec / 60)).padStart(2, '0');
    const ss = String(remainingSec % 60).padStart(2, '0');
    const lbl = isSourcesPhase
      ? 'Sources'
      : debate?.status === 'researching'
      ? t.debate.phaseResearch
      : t.debate.phaseDebate;
    document.title = `${mm}:${ss} · ${lbl} · elenchum`;

    return () => {
      document.title = 'elenchum — virtual debate';
    };
  }, [isActive, isSourcesPhase, debate?.status, remainingSec, t.debate.phaseResearch, t.debate.phaseDebate]);

  const handleTyping = useCallback(() => {
    if (!myUserId || !channelRef.current) return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 1200) return;
    lastTypingSentRef.current = now;
    channelRef.current.send({
      type: 'broadcast',
      event: 'typing',
      payload: { userId: myUserId },
    });
  }, [myUserId]);

  async function handleResearchReady() {
    if (!debate) return;
    const supabase = createClient();
    const { data } = await supabase.rpc('mark_research_ready', {
      p_debate_id: debate.id,
    });
    if (data) {
      setDebate((prev) =>
        prev ? { ...prev, ...(data as Partial<Debate>) } : prev
      );
    }
  }

  async function handleSourcesReady() {
    if (!debate) return;
    const supabase = createClient();
    const { data } = await supabase.rpc('mark_sources_ready', {
      p_debate_id: debate.id,
    });
    if (data) {
      setDebate((prev) =>
        prev ? { ...prev, ...(data as Partial<Debate>) } : prev
      );
    }
  }

  async function handleRequestExtension() {
    if (!debate) return;
    const supabase = createClient();
    const { data } = await supabase.rpc('request_debate_extension', {
      p_debate_id: debate.id,
    });
    if (data) {
      setDebate((prev) =>
        prev ? { ...prev, ...(data as Partial<Debate>) } : prev
      );
    }
  }

  async function handleConcede() {
    if (!debate) return;
    const supabase = createClient();
    const { data } = await supabase.rpc('concede_debate', {
      p_debate_id: debate.id,
    });
    if (data) {
      setDebate((prev) =>
        prev ? { ...prev, ...(data as Partial<Debate>) } : prev
      );
      await stopDebateExtensionLock();
    }
  }

  async function handleConfirmExit() {
    if (!debate || !pendingExit) return;
    setExiting(true);
    allowUnloadRef.current = true;

    const supabase = createClient();
    await supabase.rpc('abandon_debate', { p_debate_id: debate.id });
    await stopDebateExtensionLock();

    const nextAction = pendingExit;
    setPendingExit(null);
    setExiting(false);

    if (nextAction.type === 'logout') {
      await supabase.auth.signOut();
      router.push('/');
      router.refresh();
    } else if (nextAction.type === 'href') {
      router.push(nextAction.href);
    } else {
      router.push('/lobby');
    }
  }

  if (loading) {
    return <p className="py-16 text-sm text-[var(--muted)]">{t.debate.loading}</p>;
  }

  if (error || !debate || !myUserId) {
    return (
      <div className="space-y-4 py-12">
        <p className="text-sm text-[var(--accent-con)]">{t.debate.notFound}</p>
        <Link
          href="/lobby"
          className="text-xs text-[var(--ink)] underline underline-offset-4"
        >
          {t.debate.backToLobby}
        </Link>
      </div>
    );
  }

  const mySide: DebateSide = debate.pro_user_id === myUserId ? 'pro' : 'con';
  const opponentUserId =
    mySide === 'pro' ? debate.con_user_id : debate.pro_user_id;

  const phaseLabel = isSourcesPhase
    ? 'Sources'
    : debate.status === 'researching'
    ? t.debate.phaseResearch
    : debate.status === 'debating'
    ? t.debate.phaseDebate
    : debate.status === 'conceded'
    ? t.debate.phaseConceded
    : debate.status === 'jury_voting'
    ? t.debate.phaseJury
    : debate.status === 'abandoned'
    ? t.debate.phaseAbandoned
    : t.debate.phaseCompleted;

  return (
    <div className="space-y-8">
      <header className="border-b border-[var(--line)] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs uppercase tracking-wider text-[var(--muted)]">
          <div className="flex items-center gap-3">
            <span>{phaseLabel}</span>
            <span>·</span>
            <span
              className={
                mySide === 'pro'
                  ? 'text-[var(--accent-pro)]'
                  : 'text-[var(--accent-con)]'
              }
            >
              {mySide === 'pro' ? t.debate.pro : t.debate.con}
            </span>
          </div>

          {isActive && (
            <span className="flex items-center gap-2">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  extLocked ? 'bg-[var(--accent-pro)]' : 'bg-[var(--accent-con)]'
                }`}
              />
              {extLocked ? t.debate.aiLocked : t.debate.lockInactive}
            </span>
          )}
        </div>

        <h1 className="font-serif-display mt-3 text-2xl leading-snug text-[var(--ink)] sm:text-3xl">
          {debate.topics?.title}
        </h1>

        {extWarning && isActive && (
          <p className="mt-3 text-xs text-[var(--accent-con)]">{extWarning}</p>
        )}
      </header>

      {debate.status === 'researching' && !isSourcesPhase && (
        <ResearchWorkspace
          debate={debate}
          mySide={mySide}
          myUserId={myUserId}
          remainingSec={remainingSec}
          opponentOnline={opponentOnline}
          onReadyClicked={handleResearchReady}
          notes={notes}
          onNotesChange={setNotes}
        />
      )}

      {isSourcesPhase && (
        <SourcesWorkspace
          debate={debate}
          mySide={mySide}
          myUserId={myUserId}
          remainingSec={remainingSec}
          sources={sources}
          onReadyClicked={handleSourcesReady}
        />
      )}

      {debate.status === 'debating' && (
        <DebateArena
          debate={debate}
          mySide={mySide}
          myUserId={myUserId}
          remainingSec={remainingSec}
          graceSec={graceSec}
          notes={notes}
          sources={sources}
          messages={messages}
          opponentTyping={opponentTyping}
          onTyping={handleTyping}
          onConcede={handleConcede}
          onRequestExtension={handleRequestExtension}
        />
      )}

      {!isActive && (
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <h2 className="font-serif-display text-2xl text-[var(--ink)]">
              {debate.status === 'conceded'
                ? debate.winner_side === mySide
                  ? t.debate.won
                  : t.debate.convinced
                : debate.status === 'abandoned'
                ? debate.conceded_by_user_id === myUserId
                  ? t.debate.youLeft
                  : t.debate.oppLeft
                : debate.status === 'jury_voting'
                ? t.debate.timeUpJury
                : `${t.debate.winner}: ${
                    debate.winner_side === 'pro'
                      ? t.debate.pro
                      : debate.winner_side === 'con'
                      ? t.debate.con
                      : t.debate.draw
                  }`}
            </h2>

            {debate.status === 'conceded' && (
              <p className="font-mono-tabular text-xs text-[var(--muted)]">
                {debate.conceded_by_user_id === myUserId
                  ? `+15 ${t.profile.openMindedness}`
                  : `+25 ${t.profile.persuasion}`}
              </p>
            )}

            <div className="flex items-center gap-4 pt-2 text-sm">
              <Link
                href="/lobby"
                className="border border-[var(--ink)] bg-[var(--ink)] px-4 py-2 text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)]"
              >
                {t.debate.newMatch}
              </Link>
              <Link
                href="/archive"
                className="text-[var(--muted)] underline underline-offset-4 hover:text-[var(--ink)]"
              >
                {t.nav.archive}
              </Link>
            </div>
          </div>

          {debate.status !== 'abandoned' && (
            <div className="lg:col-span-5">
              <PeerRatingCard
                debateId={debate.id}
                myUserId={myUserId}
                opponentUserId={opponentUserId}
              />
            </div>
          )}
        </div>
      )}

      {pendingExit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--ink)]/40 p-5">
          <div className="w-full max-w-sm border border-[var(--ink)] bg-[var(--paper)] p-6">
            <h2 className="font-serif-display text-2xl text-[var(--ink)]">
              {t.debate.exitTitle}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
              {t.debate.exitBody}
            </p>
            <div className="mt-6 flex items-center justify-end gap-3 text-xs">
              <button
                type="button"
                disabled={exiting}
                onClick={() => setPendingExit(null)}
                className="border border-[var(--ink)] bg-[var(--ink)] px-4 py-2 font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)]"
              >
                {t.debate.stayBtn}
              </button>
              <button
                type="button"
                disabled={exiting}
                onClick={handleConfirmExit}
                className="border border-[var(--accent-con)] px-4 py-2 text-[var(--accent-con)] transition hover:bg-[var(--accent-con)] hover:text-[var(--paper)] disabled:opacity-40"
              >
                {exiting ? '...' : t.debate.leaveBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
