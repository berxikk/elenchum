'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { ExtensionStatusCard } from '@/components/ExtensionBridge';
import { MobileDesktopNotice, useIsMobileDevice } from '@/components/MobileDesktopNotice';
import { useLanguage } from '@/components/LanguageProvider';
import { LANGUAGE_LABELS } from '@/lib/i18n';
import type { ExtensionStatus } from '@/lib/extension';
import type { DebateMode, TopicCategory } from '@/types/database';

const CATEGORY_KEYS: TopicCategory[] = [
  'rastgele',
  'teknoloji',
  'felsefe',
  'toplum',
  'ekonomi',
  'bilim',
];

export default function LobbyPage() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const [authChecked, setAuthChecked] = useState(false);
  const [mode, setMode] = useState<DebateMode>('classic_15_20');
  const [category, setCategory] = useState<TopicCategory>('rastgele');
  const [extStatus, setExtStatus] = useState<ExtensionStatus>({
    installed: false,
    locked: false,
  });
  const [queueState, setQueueState] = useState<'idle' | 'searching'>('idle');
  const [waitSec, setWaitSec] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const isMobile = useIsMobileDevice();

  const requireExtension =
    process.env.NEXT_PUBLIC_REQUIRE_EXTENSION !== 'false';

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setAuthChecked(true);
      return;
    }
    const supabase = createClient();

    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function init() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setAuthChecked(true);
        return;
      }

      setUserId(user.id);
      setAuthChecked(true);

      const [{ data: existing }, { data: prof }] = await Promise.all([
        supabase
          .from('matchmaking_queue')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase
          .from('profiles')
          .select('username')
          .eq('id', user.id)
          .maybeSingle(),
      ]);

      if (prof?.username) setUsername(prof.username);
      if (existing?.status === 'waiting') {
        setQueueState('searching');
      }

      channel = supabase
        .channel(`queue_${user.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'matchmaking_queue',
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            const next = payload.new as { status?: string; debate_id?: string };
            if (next?.status === 'matched' && next?.debate_id) {
              router.push(`/debate/${next.debate_id}`);
            }
          }
        )
        .subscribe();
    }

    init();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [router]);

  useEffect(() => {
    if (queueState !== 'searching' || !isSupabaseConfigured()) {
      setWaitSec(0);
      return;
    }

    const secTimer = setInterval(() => {
      setWaitSec((s) => s + 1);
    }, 1000);

    const rematchTimer = setInterval(async () => {
      const supabase = createClient();
      const { data } = await supabase.rpc('join_matchmaking', {
        p_mode: mode,
        p_category: category,
        p_extension_verified: extStatus.installed,
      });
      const result = data as { status: string; debate_id: string | null } | null;
      if (result?.status === 'matched' && result.debate_id) {
        router.push(`/debate/${result.debate_id}`);
      }
    }, 10000);

    return () => {
      clearInterval(secTimer);
      clearInterval(rematchTimer);
    };
  }, [queueState, mode, category, extStatus.installed, router]);

  // Lobi sayfasından ayrılırken kuyruk kaydını temizle (hayalet eşleşme önleme)
  useEffect(() => {
    if (queueState !== 'searching' || !userId || !isSupabaseConfigured()) return;
    return () => {
      const supabase = createClient();
      supabase
        .from('matchmaking_queue')
        .delete()
        .eq('user_id', userId)
        .eq('status', 'waiting')
        .then(() => {});
    };
  }, [queueState, userId]);

  // Özel davet linki kabul edildiğinde otomatik münazara odasına yönlendir
  useEffect(() => {
    if (!inviteCode || !isSupabaseConfigured()) return;
    const supabase = createClient();
    const inviteChannel = supabase
      .channel(`lobby_invite_${inviteCode}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'debate_invites',
          filter: `code=eq.${inviteCode}`,
        },
        (payload) => {
          const updated = payload.new as { status?: string; debate_id?: string };
          if (updated?.status === 'accepted' && updated?.debate_id) {
            router.push(`/debate/${updated.debate_id}`);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(inviteChannel);
    };
  }, [inviteCode, router]);

  async function handleCreateInvite() {
    setError(null);
    if (!isSupabaseConfigured()) {
      setError(t.auth.errEnv);
      return;
    }
    if (requireExtension && !extStatus.installed) {
      setError(t.lobby.extRequired);
      return;
    }
    setCreatingInvite(true);
    const supabase = createClient();
    const { data, error: rpcErr } = await supabase.rpc('create_debate_invite', {
      p_mode: mode,
      p_category: category === 'rastgele' ? 'any' : category,
      p_language: lang,
    });
    setCreatingInvite(false);
    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }
    const res = data as { ok?: boolean; code?: string; error?: string } | null;
    if (res?.ok && res.code) {
      setInviteCode(res.code);
      setCopiedInvite(false);
    } else {
      setError(res?.error || 'Could not create invite.');
    }
  }

  async function handleCancelInvite() {
    if (!inviteCode || !isSupabaseConfigured()) return;
    const supabase = createClient();
    await supabase.rpc('cancel_debate_invite', { p_code: inviteCode });
    setInviteCode(null);
    setCopiedInvite(false);
  }

  async function handleCopyInvite() {
    if (!inviteCode) return;
    const url = `${window.location.origin}/invite/${inviteCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // Clipboard API fallback ignored
    }
  }

  async function handleJoinQueue() {
    setError(null);

    if (!isSupabaseConfigured()) {
      setError(t.auth.errEnv);
      return;
    }

    if (requireExtension && !extStatus.installed) {
      setError(t.lobby.extRequired);
      return;
    }

    setQueueState('searching');
    const supabase = createClient();

    const { data, error: rpcError } = await supabase.rpc('join_matchmaking', {
      p_mode: mode,
      p_category: category,
      p_extension_verified: extStatus.installed,
    });

    if (rpcError) {
      setQueueState('idle');
      setError(rpcError.message);
      return;
    }

    const result = data as { status: string; debate_id: string | null } | null;
    if (result?.status === 'matched' && result.debate_id) {
      router.push(`/debate/${result.debate_id}`);
    }
  }

  async function handleCancelQueue() {
    if (!userId || !isSupabaseConfigured()) return;
    const supabase = createClient();
    await supabase.from('matchmaking_queue').delete().eq('user_id', userId);
    setQueueState('idle');
  }

  if (!authChecked) {
    return <p className="py-16 text-sm text-[var(--muted)]">{t.debate.loading}</p>;
  }

  // Kayıt olmayan kullanıcılar için davet sayfası
  if (!userId) {
    return (
      <div className="mx-auto max-w-xl py-14 sm:py-20">
        <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--muted)]">
          elenchum
        </p>
        <h1 className="font-serif-display mt-3 text-4xl leading-tight text-[var(--ink)]">
          {t.invite.title}
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-[var(--muted)]">
          {t.invite.body}
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link
            href="/auth/register"
            className="border border-[var(--ink)] bg-[var(--ink)] px-5 py-2.5 text-sm font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)]"
          >
            {t.invite.ctaRegister}
          </Link>
          <Link
            href="/auth/login"
            className="border border-[var(--line-strong)] px-5 py-2.5 text-sm text-[var(--ink)] transition hover:border-[var(--ink)]"
          >
            {t.invite.ctaLogin}
          </Link>
        </div>

        <div className="mt-10 border-t border-[var(--line)] pt-6">
          <Link
            href="/jury"
            className="text-xs text-[var(--muted)] underline underline-offset-4 hover:text-[var(--ink)]"
          >
            {t.invite.orBrowseJury} →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-8 py-4">
      <div className="flex items-baseline justify-between">
        <h1 className="font-serif-display text-3xl text-[var(--ink)]">
          {t.lobby.title}
        </h1>
        <div className="text-xs text-[var(--muted)]">
          {t.lobby.matchLanguage}:{' '}
          {username ? (
            <Link
              href={`/profile/${username}`}
              className="text-[var(--ink)] underline underline-offset-4"
            >
              {LANGUAGE_LABELS[lang]}
            </Link>
          ) : (
            <span className="text-[var(--ink)]">{LANGUAGE_LABELS[lang]}</span>
          )}
        </div>
      </div>

      <MobileDesktopNotice />

      {!isMobile && <ExtensionStatusCard onStatusChange={setExtStatus} />}

      {error && (
        <p className="border-l-2 border-[var(--accent-con)] pl-3 text-sm text-[var(--accent-con)]">
          {error}
        </p>
      )}

      <div className="space-y-8">
        <div>
          <p className="mb-3 text-xs uppercase tracking-wider text-[var(--muted)]">
            {t.lobby.duration}
          </p>
          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              disabled={queueState === 'searching'}
              onClick={() => setMode('blitz_5_10')}
              className={`border px-4 py-3.5 text-left transition ${
                mode === 'blitz_5_10'
                  ? 'border-[var(--ink)] bg-[var(--surface)]'
                  : 'border-[var(--line)] hover:border-[var(--line-strong)]'
              }`}
            >
              <div className="font-mono-tabular text-sm font-medium text-[var(--ink)]">
                5 + 10 min
              </div>
              <div className="mt-0.5 text-xs text-[var(--muted)]">
                {t.lobby.blitz}
              </div>
            </button>

            <button
              type="button"
              disabled={queueState === 'searching'}
              onClick={() => setMode('classic_15_20')}
              className={`border px-4 py-3.5 text-left transition ${
                mode === 'classic_15_20'
                  ? 'border-[var(--ink)] bg-[var(--surface)]'
                  : 'border-[var(--line)] hover:border-[var(--line-strong)]'
              }`}
            >
              <div className="font-mono-tabular text-sm font-medium text-[var(--ink)]">
                15 + 20 min
              </div>
              <div className="mt-0.5 text-xs text-[var(--muted)]">
                {t.lobby.classic}
              </div>
            </button>

            <button
              type="button"
              disabled={queueState === 'searching'}
              onClick={() => setMode('deep_20_40')}
              className={`border px-4 py-3.5 text-left transition ${
                mode === 'deep_20_40'
                  ? 'border-[var(--ink)] bg-[var(--surface)]'
                  : 'border-[var(--line)] hover:border-[var(--line-strong)]'
              }`}
            >
              <div className="font-mono-tabular text-sm font-medium text-[var(--ink)]">
                20 + 40 min
              </div>
              <div className="mt-0.5 text-xs text-[var(--muted)]">
                {t.lobby.deep}
              </div>
            </button>
          </div>
        </div>

        <div>
          <p className="mb-3 text-xs uppercase tracking-wider text-[var(--muted)]">
            {t.lobby.topic}
          </p>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                disabled={queueState === 'searching'}
                onClick={() => setCategory(key)}
                className={`border px-3 py-1.5 text-xs transition ${
                  category === key
                    ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                    : 'border-[var(--line)] text-[var(--muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]'
                }`}
              >
                {t.categories[key]}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2">
          {queueState === 'idle' ? (
            <button
              type="button"
              disabled={isMobile || !!inviteCode}
              onClick={handleJoinQueue}
              className="w-full border border-[var(--ink)] bg-[var(--ink)] py-3 text-sm font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)] disabled:opacity-50"
            >
              {t.lobby.findMatch}
            </button>
          ) : (
            <div className="flex items-center justify-between border border-[var(--ink)] bg-[var(--surface)] px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="text-sm text-[var(--ink)]">
                  {t.lobby.searching}
                </span>
                <span className="font-mono-tabular text-xs text-[var(--muted)]">
                  {String(Math.floor(waitSec / 60)).padStart(2, '0')}:
                  {String(waitSec % 60).padStart(2, '0')}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCancelQueue}
                className="text-xs text-[var(--muted)] underline underline-offset-4 hover:text-[var(--ink)]"
              >
                {t.lobby.cancel}
              </button>
            </div>
          )}
        </div>

        {/* Arkadaşla Özel Oda (Davet Linki) */}
        <div className="border-t border-[var(--line)] pt-7">
          <p className="text-xs uppercase tracking-wider text-[var(--muted)]">
            {t.privateRoom.sectionLabel}
          </p>
          <h2 className="font-serif-display mt-1.5 text-xl text-[var(--ink)]">
            {t.privateRoom.title}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
            {t.privateRoom.desc}
          </p>

          {!inviteCode ? (
            <button
              type="button"
              disabled={isMobile || creatingInvite || queueState === 'searching'}
              onClick={handleCreateInvite}
              className="mt-4 border border-[var(--line-strong)] px-4 py-2.5 text-xs font-medium text-[var(--ink)] transition hover:border-[var(--ink)] disabled:opacity-50"
            >
              {creatingInvite ? t.privateRoom.creating : t.privateRoom.createBtn}
            </button>
          ) : (
            <div className="mt-4 space-y-3 border border-[var(--ink)] bg-[var(--surface)] p-4">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-xs font-medium text-[var(--ink)]">
                  {t.privateRoom.waitingTitle}
                </p>
                <span className="font-mono-tabular text-[11px] text-[var(--muted)]">
                  {t.privateRoom.expiresNote}
                </span>
              </div>
              <p className="text-xs text-[var(--muted)]">
                {t.privateRoom.waitingDesc}
              </p>
              <div className="flex items-center gap-2">
                <code className="font-mono-tabular flex-1 truncate border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-xs text-[var(--ink)]">
                  {typeof window !== 'undefined'
                    ? `${window.location.origin}/invite/${inviteCode}`
                    : `/invite/${inviteCode}`}
                </code>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="border border-[var(--ink)] bg-[var(--ink)] px-3 py-2 text-xs font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)]"
                >
                  {copiedInvite ? t.privateRoom.copied : t.privateRoom.copyLink}
                </button>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleCancelInvite}
                  className="text-xs text-[var(--muted)] underline underline-offset-4 hover:text-[var(--ink)]"
                >
                  {t.privateRoom.cancel}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
