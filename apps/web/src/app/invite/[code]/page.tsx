'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { ExtensionStatusCard } from '@/components/ExtensionBridge';
import { MobileDesktopNotice, useIsMobileDevice } from '@/components/MobileDesktopNotice';
import { useLanguage } from '@/components/LanguageProvider';
import { LANGUAGE_LABELS } from '@/lib/i18n';
import type { ExtensionStatus } from '@/lib/extension';
import type { AppLanguage, DebateMode, TopicCategory } from '@/types/database';

interface InviteData {
  id: string;
  code: string;
  creator_id: string;
  mode: DebateMode;
  category: string;
  language: AppLanguage;
  status: 'open' | 'accepted' | 'cancelled' | 'expired';
  debate_id: string | null;
  expires_at: string;
  creator: {
    username: string;
    display_name: string | null;
  } | null;
}

const MODE_LABELS: Record<DebateMode, string> = {
  blitz_5_10: '5 + 10 min',
  classic_15_20: '15 + 20 min',
  deep_20_40: '20 + 40 min',
};

export default function InviteAcceptPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = use(params);
  const normalizedCode = decodeURIComponent(code).trim().toUpperCase();
  const router = useRouter();
  const { t } = useLanguage();
  const isMobile = useIsMobileDevice();

  const [loading, setLoading] = useState(true);
  const [invite, setInvite] = useState<InviteData | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [extStatus, setExtStatus] = useState<ExtensionStatus>({
    installed: false,
    locked: false,
  });
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requireExtension =
    process.env.NEXT_PUBLIC_REQUIRE_EXTENSION !== 'false';

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function load() {
      const [{ data: authData }, { data: invData }] = await Promise.all([
        supabase.auth.getUser(),
        supabase
          .from('debate_invites')
          .select(
            'id, code, creator_id, mode, category, language, status, debate_id, expires_at, creator:profiles!debate_invites_creator_id_fkey(username, display_name)'
          )
          .eq('code', normalizedCode)
          .maybeSingle(),
      ]);

      const currentUid = authData.user?.id ?? null;
      setUserId(currentUid);

      if (invData) {
        const parsed = invData as unknown as InviteData;
        setInvite(parsed);

        if (parsed.status === 'accepted' && parsed.debate_id && currentUid === parsed.creator_id) {
          router.push(`/debate/${parsed.debate_id}`);
          return;
        }

        if (parsed.status === 'open' && currentUid === parsed.creator_id) {
          channel = supabase
            .channel(`invite_watch_${parsed.code}`)
            .on(
              'postgres_changes',
              {
                event: 'UPDATE',
                schema: 'public',
                table: 'debate_invites',
                filter: `code=eq.${parsed.code}`,
              },
              (payload) => {
                const updated = payload.new as { status?: string; debate_id?: string };
                if (updated?.status === 'accepted' && updated?.debate_id) {
                  router.push(`/debate/${updated.debate_id}`);
                }
              }
            )
            .subscribe();
        }
      }

      setLoading(false);
    }

    load();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [normalizedCode, router]);

  async function handleAccept() {
    if (!invite || !isSupabaseConfigured()) return;
    setError(null);

    if (requireExtension && !extStatus.installed) {
      setError(t.lobby.extRequired);
      return;
    }

    setAccepting(true);
    const supabase = createClient();
    const { data, error: rpcErr } = await supabase.rpc('accept_debate_invite', {
      p_code: invite.code,
      p_extension_verified: extStatus.installed,
    });

    if (rpcErr) {
      setError(rpcErr.message);
      setAccepting(false);
      return;
    }

    const res = data as { ok?: boolean; debate_id?: string; error?: string } | null;
    if (res?.ok && res.debate_id) {
      router.push(`/debate/${res.debate_id}`);
      return;
    }

    if (res?.error === 'invite_already_used') {
      setError(t.privateRoom.alreadyUsed);
    } else if (res?.error === 'invite_expired' || res?.error === 'invite_closed' || res?.error === 'invite_not_found') {
      setError(t.privateRoom.notFound);
    } else {
      setError(res?.error || t.privateRoom.notFound);
    }
    setAccepting(false);
  }

  if (loading) {
    return <p className="py-16 text-sm text-[var(--muted)]">{t.debate.loading}</p>;
  }

  const isExpired =
    !invite ||
    invite.status === 'cancelled' ||
    invite.status === 'expired' ||
    (invite.status === 'open' && new Date(invite.expires_at).getTime() < Date.now());

  if (!invite || isExpired) {
    return (
      <div className="mx-auto max-w-lg py-16">
        <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--muted)]">
          {t.privateRoom.pageLabel}
        </p>
        <h1 className="font-serif-display mt-3 text-3xl text-[var(--ink)]">
          {t.privateRoom.notFound}
        </h1>
        <div className="mt-8">
          <Link
            href="/lobby"
            className="border border-[var(--ink)] bg-[var(--ink)] px-5 py-2.5 text-sm text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)]"
          >
            {t.privateRoom.backToLobby}
          </Link>
        </div>
      </div>
    );
  }

  if (invite.status === 'accepted') {
    return (
      <div className="mx-auto max-w-lg py-16">
        <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--muted)]">
          {t.privateRoom.pageLabel}
        </p>
        <h1 className="font-serif-display mt-3 text-3xl text-[var(--ink)]">
          {t.privateRoom.alreadyUsed}
        </h1>
        <div className="mt-8">
          <Link
            href="/lobby"
            className="border border-[var(--ink)] bg-[var(--ink)] px-5 py-2.5 text-sm text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)]"
          >
            {t.privateRoom.backToLobby}
          </Link>
        </div>
      </div>
    );
  }

  const creatorLabel =
    invite.creator?.display_name || (invite.creator?.username ? `@${invite.creator.username}` : 'A debater');
  const categoryKey = (invite.category === 'any' ? 'rastgele' : invite.category) as TopicCategory;
  const categoryLabel = t.categories[categoryKey] ?? invite.category;
  const isOwnInvite = userId === invite.creator_id;

  return (
    <div className="mx-auto max-w-xl space-y-8 py-10">
      <div>
        <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--muted)]">
          {t.privateRoom.pageLabel} · {invite.code}
        </p>
        <h1 className="font-serif-display mt-3 text-3xl leading-snug text-[var(--ink)]">
          {creatorLabel} {t.privateRoom.invitedBy}
        </h1>
      </div>

      <div className="grid grid-cols-3 border border-[var(--line)] bg-[var(--surface)]">
        <div className="border-r border-[var(--line)] p-4">
          <p className="text-[11px] uppercase tracking-wider text-[var(--muted)]">
            {t.lobby.duration}
          </p>
          <p className="font-mono-tabular mt-1 text-sm font-medium text-[var(--ink)]">
            {MODE_LABELS[invite.mode]}
          </p>
        </div>
        <div className="border-r border-[var(--line)] p-4">
          <p className="text-[11px] uppercase tracking-wider text-[var(--muted)]">
            {t.lobby.topic}
          </p>
          <p className="mt-1 text-sm font-medium text-[var(--ink)]">{categoryLabel}</p>
        </div>
        <div className="p-4">
          <p className="text-[11px] uppercase tracking-wider text-[var(--muted)]">
            {t.lobby.matchLanguage}
          </p>
          <p className="mt-1 text-sm font-medium text-[var(--ink)]">
            {LANGUAGE_LABELS[invite.language] ?? invite.language}
          </p>
        </div>
      </div>

      <MobileDesktopNotice />

      {!userId ? (
        <div className="space-y-4">
          <Link
            href={`/auth/login?next=${encodeURIComponent(`/invite/${invite.code}`)}`}
            className="block w-full border border-[var(--ink)] bg-[var(--ink)] py-3 text-center text-sm font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)]"
          >
            {t.privateRoom.signInToAccept}
          </Link>
        </div>
      ) : isOwnInvite ? (
        <div className="border border-[var(--line-strong)] bg-[var(--surface)] p-5 text-sm text-[var(--muted)]">
          {t.privateRoom.ownInvite}
        </div>
      ) : (
        <div className="space-y-5">
          {!isMobile && <ExtensionStatusCard onStatusChange={setExtStatus} />}

          {error && (
            <p className="border-l-2 border-[var(--accent-con)] pl-3 text-sm text-[var(--accent-con)]">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={accepting || isMobile}
            onClick={handleAccept}
            className="w-full border border-[var(--ink)] bg-[var(--ink)] py-3 text-sm font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)] disabled:opacity-50"
          >
            {accepting ? t.privateRoom.accepting : t.privateRoom.acceptBtn}
          </button>
        </div>
      )}
    </div>
  );
}
