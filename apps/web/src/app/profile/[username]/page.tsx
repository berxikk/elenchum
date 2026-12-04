'use client';

import { use, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, Pencil } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getCached, setCached, invalidateCache } from '@/lib/swrCache';
import { useLanguage } from '@/components/LanguageProvider';
import { BadgesSection } from '@/components/BadgesSection';
import { getBadgeById, type BadgeMetrics } from '@/lib/badges';
import { containsProfanity } from '@/lib/profanity';
import NotFound from '@/app/not-found';
import type { AppLanguage, Debate, Profile } from '@/types/database';

const LANGUAGES: AppLanguage[] = ['en', 'tr', 'de'];

interface PeerRatingRow {
  argument_quality: number;
  respectfulness: number;
  evidence_use: number;
}

const STAT_COPY = {
  en: {
    rating: 'Debater rating',
    winRate: 'Win rate',
    stancePerf: 'Stance performance',
    peerAvg: 'Peer evaluation averages',
    activity: 'Research & writing',
    sourcesCited: 'Sources cited',
    totalMessages: 'Arguments written',
    avgLength: 'Avg. argument length',
    chars: 'chars',
    topCategory: 'Most debated',
    noRatings: 'No peer ratings yet.',
    editProfile: 'Edit',
    bioPlaceholder: 'Short bio (optional)',
    cancel: 'Cancel',
    save: 'Save',
    deleteAccount: 'Delete account',
    deleteWarn: 'Permanently deletes your account and personal data (GDPR / KVKK). Enter your password to confirm.',
    deletePasswordPlaceholder: 'Current password',
    deleteConfirm: 'Permanently delete',
    deleting: 'Deleting...',
    deleteWrongPassword: 'Incorrect password.',
    deleteActiveDebate: 'Finish or leave your active debate before deleting your account.',
  },
  tr: {
    rating: 'Bileşik puan',
    winRate: 'Kazanma oranı',
    stancePerf: 'Taraf performansı',
    peerAvg: 'Rakip değerlendirme ortalamaları',
    activity: 'Araştırma & yazım',
    sourcesCited: 'Eklenen kaynak',
    totalMessages: 'Yazılan argüman',
    avgLength: 'Ort. argüman uzunluğu',
    chars: 'karakter',
    topCategory: 'En çok tartışılan',
    noRatings: 'Henüz değerlendirme yok.',
    editProfile: 'Düzenle',
    bioPlaceholder: 'Kısa biyografi (isteğe bağlı)',
    cancel: 'Vazgeç',
    save: 'Kaydet',
    deleteAccount: 'Hesabı sil',
    deleteWarn: 'Hesabınız ve kişisel verileriniz kalıcı olarak silinir (KVKK / GDPR). Onaylamak için şifrenizi girin.',
    deletePasswordPlaceholder: 'Mevcut şifreniz',
    deleteConfirm: 'Kalıcı olarak sil',
    deleting: 'Siliniyor...',
    deleteWrongPassword: 'Şifre hatalı.',
    deleteActiveDebate: 'Hesabınızı silmeden önce aktif münazaranızı tamamlayın.',
  },
  de: {
    rating: 'Gesamtwertung',
    winRate: 'Siegquote',
    stancePerf: 'Positionsleistung',
    peerAvg: 'Gegner-Bewertungen',
    activity: 'Recherche & Schreiben',
    sourcesCited: 'Quellen zitiert',
    totalMessages: 'Argumente',
    avgLength: 'Ø Argumentlänge',
    chars: 'Zeichen',
    topCategory: 'Häufigste Kategorie',
    noRatings: 'Noch keine Bewertungen.',
    editProfile: 'Bearbeiten',
    bioPlaceholder: 'Kurze Biografie (optional)',
    cancel: 'Abbrechen',
    save: 'Speichern',
    deleteAccount: 'Konto löschen',
    deleteWarn: 'Löscht dein Konto und personenbezogene Daten dauerhaft (DSGVO). Passwort zur Bestätigung eingeben.',
    deletePasswordPlaceholder: 'Aktuelles Passwort',
    deleteConfirm: 'Dauerhaft löschen',
    deleting: 'Wird gelöscht...',
    deleteWrongPassword: 'Falsches Passwort.',
    deleteActiveDebate: 'Beende deine aktive Debatte, bevor du dein Konto löschst.',
  },
};

export default function ProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = use(params);
  const router = useRouter();
  const { lang, setLang, t } = useLanguage();
  const sc = STAT_COPY[lang] ?? STAT_COPY.en;

  const [profile, setProfile] = useState<Profile | null>(null);
  const [debates, setDebates] = useState<Debate[]>([]);
  const [ratings, setRatings] = useState<PeerRatingRow[]>([]);
  const [badgeMetrics, setBadgeMetrics] = useState<BadgeMetrics | null>(null);
  const [sourceCount, setSourceCount] = useState(0);
  const [msgStats, setMsgStats] = useState({ count: 0, avgLen: 0 });
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingLang, setSavingLang] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [editingBio, setEditingBio] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftUsername, setDraftUsername] = useState('');
  const [draftBio, setDraftBio] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [showDeleteBox, setShowDeleteBox] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    const supabase = createClient();
    const cacheKey = `profile:${username}`;
    const cached = getCached<{
      profile: Profile;
      debates: Debate[];
      ratings: PeerRatingRow[];
      sourceCount: number;
      msgStats: { count: number; avgLen: number };
      badgeMetrics: BadgeMetrics | null;
      isOwner: boolean;
    }>(cacheKey);

    if (cached) {
      setProfile(cached.profile);
      setDebates(cached.debates);
      setRatings(cached.ratings);
      setSourceCount(cached.sourceCount);
      setMsgStats(cached.msgStats);
      setBadgeMetrics(cached.badgeMetrics);
      setIsOwner(cached.isOwner);
      setLoading(false);
    }

    async function load() {
      const [{ data: sessionData }, { data: profileData }] = await Promise.all([
        supabase.auth.getSession(),
        supabase
          .from('profiles')
          .select('*')
          .eq('username', username)
          .maybeSingle(),
      ]);

      const prof = profileData as Profile | null;
      setProfile(prof);

      if (prof) {
        const owner = Boolean(
          sessionData.session?.user && sessionData.session.user.id === prof.id
        );
        setIsOwner(owner);

        const [
          { data: historyRows },
          { data: ratingRows },
          { count: srcCount },
          { data: msgRows },
          { data: metricsData },
        ] = await Promise.all([
          supabase
            .from('debates')
            .select('*, topics(*)')
            .or(`pro_user_id.eq.${prof.id},con_user_id.eq.${prof.id}`)
            .order('created_at', { ascending: false })
            .limit(50),
          supabase
            .from('debate_peer_ratings')
            .select('argument_quality, respectfulness, evidence_use')
            .eq('rated_id', prof.id),
          supabase
            .from('debate_sources')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', prof.id),
          supabase
            .from('debate_messages')
            .select('body')
            .eq('user_id', prof.id)
            .limit(500),
          supabase.rpc('get_profile_badge_metrics', {
            p_user_id: prof.id,
          }),
        ]);

        const nextDebates = (historyRows as Debate[]) || [];
        const nextRatings = (ratingRows as PeerRatingRow[]) || [];
        const nextSrcCount = srcCount || 0;
        const nextMetrics =
          metricsData && typeof metricsData === 'object'
            ? (metricsData as BadgeMetrics)
            : null;

        setDebates(nextDebates);
        setRatings(nextRatings);
        setSourceCount(nextSrcCount);
        if (nextMetrics) setBadgeMetrics(nextMetrics);

        const bodies = (msgRows || []).map((m) => String(m.body || ''));
        const totalChars = bodies.reduce((acc, b) => acc + b.length, 0);
        const nextMsgStats = {
          count: bodies.length,
          avgLen: bodies.length > 0 ? Math.round(totalChars / bodies.length) : 0,
        };
        setMsgStats(nextMsgStats);

        setCached(cacheKey, {
          profile: prof,
          debates: nextDebates,
          ratings: nextRatings,
          sourceCount: nextSrcCount,
          msgStats: nextMsgStats,
          badgeMetrics: nextMetrics,
          isOwner: owner,
        });
      }

      setLoading(false);
    }

    load();
  }, [username]);

  const analytics = useMemo(() => {
    if (!profile) return null;

    const composite = Math.round(
      profile.persuasion_score * 1.0 +
        profile.open_mindedness_score * 0.8 +
        profile.jury_score * 0.4 +
        profile.debates_completed * 8.0
    );

    let wins = 0;
    let convinced = 0;
    let losses = 0;
    let abandoned = 0;
    let proTotal = 0;
    let proWins = 0;
    let conTotal = 0;
    let conWins = 0;
    const catCount: Record<string, number> = {};

    for (const d of debates) {
      const side = d.pro_user_id === profile.id ? 'pro' : 'con';
      const cat = d.topics?.category;
      if (cat) catCount[cat] = (catCount[cat] || 0) + 1;

      if (d.status === 'researching' || d.status === 'debating' || d.status === 'jury_voting') {
        continue;
      }

      if (side === 'pro') proTotal += 1;
      else conTotal += 1;

      if (d.status === 'abandoned') {
        if (d.conceded_by_user_id === profile.id) abandoned += 1;
        else {
          wins += 1;
          if (side === 'pro') proWins += 1;
          else conWins += 1;
        }
      } else if (d.status === 'conceded') {
        if (d.winner_side === side) {
          wins += 1;
          if (side === 'pro') proWins += 1;
          else conWins += 1;
        } else {
          convinced += 1;
        }
      } else if (d.status === 'completed') {
        if (d.winner_side === side) {
          wins += 1;
          if (side === 'pro') proWins += 1;
          else conWins += 1;
        } else if (d.winner_side && d.winner_side !== 'draw') {
          losses += 1;
        }
      }
    }

    const decided = wins + convinced + losses + abandoned;
    const winRate = decided > 0 ? Math.round((wins / decided) * 100) : 0;
    const proWinRate = proTotal > 0 ? Math.round((proWins / proTotal) * 100) : 0;
    const conWinRate = conTotal > 0 ? Math.round((conWins / conTotal) * 100) : 0;

    const avgArg =
      ratings.length > 0
        ? ratings.reduce((a, r) => a + r.argument_quality, 0) / ratings.length
        : 0;
    const avgResp =
      ratings.length > 0
        ? ratings.reduce((a, r) => a + r.respectfulness, 0) / ratings.length
        : 0;
    const avgEv =
      ratings.length > 0
        ? ratings.reduce((a, r) => a + r.evidence_use, 0) / ratings.length
        : 0;

    const topCat = Object.entries(catCount).sort((a, b) => b[1] - a[1])[0]?.[0] as
      | keyof typeof t.categories
      | undefined;

    return {
      composite,
      decided,
      wins,
      convinced,
      losses,
      abandoned,
      winRate,
      proTotal,
      proWinRate,
      conTotal,
      conWinRate,
      avgArg,
      avgResp,
      avgEv,
      topCat,
    };
  }, [profile, debates, ratings, t.categories]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !isOwner) return;
    setProfileErr(null);

    const cleanName = draftName.trim();
    const cleanUsername = draftUsername.trim().toLowerCase();
    const cleanBio = draftBio.trim();

    if (cleanName.length < 2) return;
    if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
      setProfileErr(t.auth.invalidUsername);
      return;
    }
    if (
      containsProfanity(cleanName) ||
      containsProfanity(cleanUsername) ||
      containsProfanity(cleanBio)
    ) {
      setProfileErr(t.debate.profanityBlocked);
      return;
    }

    setSavingProfile(true);
    const supabase = createClient();
    const usernameChanged = cleanUsername !== profile.username;

    if (usernameChanged) {
      const { data: available, error: checkErr } = await supabase.rpc(
        'is_username_available',
        { p_username: cleanUsername }
      );
      if (checkErr || !available) {
        setSavingProfile(false);
        setProfileErr(t.auth.errUsernameTaken);
        return;
      }
    }

    const { error } = await supabase
      .from('profiles')
      .update({
        display_name: cleanName,
        username: cleanUsername,
        bio: cleanBio,
        updated_at: new Date().toISOString(),
      })
      .eq('id', profile.id);

    setSavingProfile(false);

    if (error) {
      setProfileErr(
        error.code === '23505' ? t.auth.errUsernameTaken : error.message
      );
      return;
    }

    setProfile({
      ...profile,
      display_name: cleanName,
      username: cleanUsername,
      bio: cleanBio,
    });
    setEditingBio(false);

    if (usernameChanged) {
      router.replace(`/profile/${cleanUsername}`);
      router.refresh();
    }
  }

  async function handleTogglePin(badgeId: string) {
    if (!profile || !isOwner) return;
    const current = profile.pinned_badges || [];
    const exists = current.includes(badgeId);
    const next = exists
      ? current.filter((id) => id !== badgeId)
      : [...current, badgeId].slice(0, 3);

    const supabase = createClient();
    const { error } = await supabase
      .from('profiles')
      .update({ pinned_badges: next })
      .eq('id', profile.id);

    if (!error) {
      setProfile({ ...profile, pinned_badges: next });
    }
  }

  async function handleLogout() {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    invalidateCache('profile:');
    router.push('/');
    router.refresh();
  }

  async function handleDeleteAccount() {
    if (!isSupabaseConfigured() || !deletePassword.trim()) return;
    setDeleteErr(null);
    setDeletingAccount(true);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.email) {
      setDeletingAccount(false);
      setDeleteErr(sc.deleteWrongPassword);
      return;
    }

    const { error: reauthError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: deletePassword,
    });

    if (reauthError) {
      setDeletingAccount(false);
      setDeleteErr(sc.deleteWrongPassword);
      return;
    }

    const { data, error: rpcError } = await supabase.rpc('delete_my_account');
    if (rpcError) {
      setDeletingAccount(false);
      setDeleteErr(rpcError.message);
      return;
    }

    const res = data as { ok?: boolean; error?: string } | null;
    if (!res?.ok) {
      setDeletingAccount(false);
      setDeleteErr(
        res?.error === 'active_debate_in_progress'
          ? sc.deleteActiveDebate
          : res?.error || 'Could not delete account.'
      );
      return;
    }

    await supabase.auth.signOut();
    invalidateCache('');
    router.push('/');
    router.refresh();
  }

  async function handleLanguageChange(nextLang: AppLanguage) {
    if (!profile || !isOwner || savingLang || profile.preferred_language === nextLang) return;
    setSavingLang(true);
    setSavedFlag(false);

    const supabase = createClient();
    const { error } = await supabase
      .from('profiles')
      .update({ preferred_language: nextLang })
      .eq('id', profile.id);

    setSavingLang(false);

    if (!error) {
      setProfile({ ...profile, preferred_language: nextLang });
      await setLang(nextLang);
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 1800);
    }
  }

  function getOutcome(debate: Debate, userId: string): { label: string; tone: string } {
    const userSide = debate.pro_user_id === userId ? 'pro' : 'con';
    if (debate.status === 'researching' || debate.status === 'debating') {
      return { label: t.profile.resActive, tone: 'text-[var(--ink)]' };
    }
    if (debate.status === 'jury_voting') {
      return { label: t.profile.resJury, tone: 'text-[var(--muted)]' };
    }
    if (debate.status === 'abandoned') {
      return {
        label: debate.conceded_by_user_id === userId ? t.profile.resAbandoned : t.profile.resWon,
        tone:
          debate.conceded_by_user_id === userId
            ? 'text-[var(--accent-con)]'
            : 'text-[var(--accent-pro)]',
      };
    }
    if (debate.status === 'conceded') {
      if (debate.winner_side === userSide) {
        return { label: t.profile.resWon, tone: 'text-[var(--accent-pro)]' };
      }
      return { label: t.profile.resConvinced, tone: 'text-[var(--muted)]' };
    }
    if (debate.winner_side === 'draw') {
      return { label: t.profile.resDraw, tone: 'text-[var(--muted)]' };
    }
    if (debate.winner_side === userSide) {
      return { label: t.profile.resWon, tone: 'text-[var(--accent-pro)]' };
    }
    return { label: t.profile.resLost, tone: 'text-[var(--accent-con)]' };
  }

  if (loading) {
    return <p className="py-12 text-sm text-[var(--muted)]">{t.debate.loading}</p>;
  }

  if (!profile || !analytics) {
    return <NotFound />;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-10 py-4">
      <header className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[var(--line)] pb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-serif-display text-3xl text-[var(--ink)]">
              {profile.display_name}
            </h1>
            {isOwner && (
              <div className="flex items-center gap-2 pt-1">
                {!editingBio && (
                  <button
                    type="button"
                    aria-label={sc.editProfile}
                    title={sc.editProfile}
                    onClick={() => {
                      setDraftName(profile.display_name);
                      setDraftUsername(profile.username);
                      setDraftBio(profile.bio || '');
                      setProfileErr(null);
                      setEditingBio(true);
                    }}
                    className="p-1 text-[var(--muted)]/75 transition hover:text-[var(--ink)]"
                  >
                    <Pencil className="h-3.5 w-3.5 stroke-[1.75]" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label={t.nav.logout}
                  title={t.nav.logout}
                  onClick={handleLogout}
                  className="p-1 text-[var(--muted)]/65 transition hover:text-[var(--accent-con)]"
                >
                  <LogOut className="h-3.5 w-3.5 stroke-[1.75]" />
                </button>
              </div>
            )}
          </div>
          <p className="mt-1 font-mono-tabular text-xs text-[var(--muted)]">
            @{profile.username}
          </p>
          {!editingBio && profile.bio && (
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[var(--muted)]">
              {profile.bio}
            </p>
          )}
          {editingBio && (
            <form onSubmit={handleSaveProfile} className="mt-4 max-w-md space-y-3">
              {profileErr && (
                <p className="text-xs text-[var(--accent-con)]">{profileErr}</p>
              )}
              <div>
                <label className="block text-[11px] text-[var(--muted)]">
                  {t.auth.name}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={48}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="mt-1 w-full border-b border-[var(--line-strong)] bg-transparent py-1.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--muted)]">
                  {t.auth.username}
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={24}
                  value={draftUsername}
                  onChange={(e) =>
                    setDraftUsername(
                      e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '')
                    )
                  }
                  className="mt-1 w-full border-b border-[var(--line-strong)] bg-transparent py-1.5 font-mono-tabular text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                />
              </div>
              <textarea
                rows={2}
                maxLength={280}
                value={draftBio}
                onChange={(e) => setDraftBio(e.target.value)}
                placeholder={sc.bioPlaceholder}
                className="w-full resize-none border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--ink)] outline-none focus:border-[var(--ink)]"
              />
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="border border-[var(--ink)] bg-[var(--ink)] px-3 py-1 text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)] disabled:opacity-40"
                >
                  {savingProfile ? '...' : sc.save}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingBio(false);
                    setShowDeleteBox(false);
                    setDeletePassword('');
                    setDeleteErr(null);
                  }}
                  className="text-[var(--muted)] hover:text-[var(--ink)]"
                >
                  {sc.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteBox((v) => !v);
                    setDeleteErr(null);
                  }}
                  className="ml-auto text-[11px] text-[var(--accent-con)] underline underline-offset-4 hover:opacity-80"
                >
                  {sc.deleteAccount}
                </button>
              </div>

              {showDeleteBox && (
                <div className="mt-3 space-y-2.5 border border-[var(--accent-con)]/40 bg-[var(--surface)] p-3">
                  <p className="text-[11px] leading-relaxed text-[var(--muted)]">
                    {sc.deleteWarn}
                  </p>
                  {deleteErr && (
                    <p className="text-[11px] text-[var(--accent-con)]">{deleteErr}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <input
                      type="password"
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      placeholder={sc.deletePasswordPlaceholder}
                      className="flex-1 border-b border-[var(--line-strong)] bg-transparent py-1 text-xs text-[var(--ink)] outline-none focus:border-[var(--accent-con)]"
                    />
                    <button
                      type="button"
                      disabled={deletingAccount || deletePassword.length < 1}
                      onClick={handleDeleteAccount}
                      className="border border-[var(--accent-con)] bg-[var(--accent-con)] px-2.5 py-1 text-[11px] text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--accent-con)] disabled:opacity-40"
                    >
                      {deletingAccount ? sc.deleting : sc.deleteConfirm}
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}
          {(profile.pinned_badges?.length ?? 0) > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {profile.pinned_badges!.map((id) => {
                const b = getBadgeById(id);
                if (!b) return null;
                return (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1.5 border border-[var(--line-strong)] px-2 py-0.5 font-mono-tabular text-[11px] text-[var(--ink)]"
                  >
                    <span>{b.glyph}</span>
                    <span>{b.name[lang]}</span>
                  </span>
                );
              })}
            </div>
          )}
        </div>
        <div className="text-right">
          <p className="font-mono-tabular text-2xl font-medium text-[var(--ink)]">
            {analytics.composite}
          </p>
          <p className="font-mono-tabular text-[11px] uppercase tracking-wider text-[var(--muted)]">
            {sc.rating}
          </p>
        </div>
      </header>

      {/* Temel Skorlar Grid */}
      <section className="grid grid-cols-2 gap-px border border-[var(--line)] bg-[var(--line)] sm:grid-cols-5">
        <MetricCell label={t.profile.persuasion} value={String(profile.persuasion_score)} />
        <MetricCell label={t.profile.openMindedness} value={String(profile.open_mindedness_score)} />
        <MetricCell label={t.profile.jury} value={String(profile.jury_score)} />
        <MetricCell label={t.profile.debates} value={String(profile.debates_completed)} />
        <MetricCell label={t.profile.reliability} value={`%${profile.reliability_score}`} />
      </section>

      {/* Detaylı İstatistikler: Sonuç Dağılımı & Taraf Performansı */}
      <section className="grid gap-8 border-b border-[var(--line)] pb-8 sm:grid-cols-2">
        <div className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--muted)]">
              {sc.winRate}
            </h2>
            <span className="font-mono-tabular text-sm font-medium text-[var(--ink)]">
              %{analytics.winRate}
            </span>
          </div>

          {analytics.decided > 0 && (
            <div className="flex h-1.5 w-full overflow-hidden bg-[var(--line)]">
              <div
                style={{ width: `${(analytics.wins / analytics.decided) * 100}%` }}
                className="bg-[var(--accent-pro)]"
              />
              <div
                style={{ width: `${(analytics.convinced / analytics.decided) * 100}%` }}
                className="bg-[var(--muted)]"
              />
              <div
                style={{
                  width: `${((analytics.losses + analytics.abandoned) / analytics.decided) * 100}%`,
                }}
                className="bg-[var(--accent-con)]"
              />
            </div>
          )}

          <dl className="space-y-1.5 font-mono-tabular text-xs">
            <div className="flex justify-between">
              <dt className="text-[var(--accent-pro)]">{t.profile.resWon}</dt>
              <dd className="text-[var(--ink)]">{analytics.wins}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--muted)]">{t.profile.resConvinced}</dt>
              <dd className="text-[var(--ink)]">{analytics.convinced}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--accent-con)]">{t.profile.resLost}</dt>
              <dd className="text-[var(--ink)]">{analytics.losses}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--muted)]">{t.profile.resAbandoned}</dt>
              <dd className="text-[var(--ink)]">{analytics.abandoned}</dd>
            </div>
          </dl>
        </div>

        {/* Rakip Değerlendirme Ortalamaları */}
        <div className="space-y-4">
          <h2 className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--muted)]">
            {sc.peerAvg} ({ratings.length})
          </h2>

          {ratings.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">{sc.noRatings}</p>
          ) : (
            <div className="space-y-3">
              <BarStat label={t.debate.rateArgument} value={analytics.avgArg} />
              <BarStat label={t.debate.rateRespect} value={analytics.avgResp} />
              <BarStat label={t.debate.rateEvidence} value={analytics.avgEv} />
            </div>
          )}
        </div>
      </section>

      {/* Taraf & Araştırma Alışkanlıkları + Kompakt Dil */}
      <dl className="divide-y divide-[var(--line)] border-b border-[var(--line)] text-sm">
        <div className="flex justify-between py-3">
          <dt className="text-[var(--muted)]">{sc.stancePerf}</dt>
          <dd className="font-mono-tabular text-xs text-[var(--ink)]">
            {t.debate.pro} %{analytics.proWinRate} ({analytics.proTotal}) ·{' '}
            {t.debate.con} %{analytics.conWinRate} ({analytics.conTotal})
          </dd>
        </div>
        <div className="flex justify-between py-3">
          <dt className="text-[var(--muted)]">{sc.sourcesCited}</dt>
          <dd className="font-mono-tabular text-xs text-[var(--ink)]">
            {sourceCount}
          </dd>
        </div>
        <div className="flex justify-between py-3">
          <dt className="text-[var(--muted)]">{sc.totalMessages}</dt>
          <dd className="font-mono-tabular text-xs text-[var(--ink)]">
            {msgStats.count} ({sc.avgLength}: {msgStats.avgLen} {sc.chars})
          </dd>
        </div>
        {analytics.topCat && (
          <div className="flex justify-between py-3">
            <dt className="text-[var(--muted)]">{sc.topCategory}</dt>
            <dd className="font-mono-tabular text-xs text-[var(--ink)]">
              {t.categories[analytics.topCat]}
            </dd>
          </div>
        )}
        {isOwner && (
          <div className="flex items-center justify-between py-3">
            <dt className="text-[var(--muted)]">{t.profile.language}</dt>
            <dd className="flex items-center gap-3 font-mono-tabular text-xs">
              {savedFlag && (
                <span className="text-[var(--accent-pro)]">
                  {t.profile.langSaved}
                </span>
              )}
              {LANGUAGES.map((code) => (
                <button
                  key={code}
                  type="button"
                  disabled={savingLang}
                  onClick={() => handleLanguageChange(code)}
                  className={`uppercase transition ${
                    profile.preferred_language === code
                      ? 'text-[var(--ink)] underline underline-offset-4'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {code}
                </button>
              ))}
            </dd>
          </div>
        )}
      </dl>

      {/* 32 Rozet & İlerleme */}
      {badgeMetrics && (
        <BadgesSection
          metrics={badgeMetrics}
          pinnedBadges={profile.pinned_badges || []}
          isOwner={isOwner}
          onTogglePin={handleTogglePin}
        />
      )}

      {/* Tartışma Geçmişi */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--muted)]">
            {t.profile.history}
          </h2>
          <span className="font-mono-tabular text-xs text-[var(--muted)]">
            {debates.length}
          </span>
        </div>

        {debates.length === 0 ? (
          <p className="text-xs text-[var(--muted)]">{t.profile.noHistory}</p>
        ) : (
          <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {debates.map((d) => {
              const userSide = d.pro_user_id === profile.id ? 'pro' : 'con';
              const outcome = getOutcome(d, profile.id);
              const dateStr = new Date(d.created_at).toLocaleDateString(undefined, {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
              });
              const href = isOwner
                ? `/debate/${d.id}`
                : d.status === 'jury_voting'
                ? `/jury/${d.id}`
                : d.status === 'conceded' || d.status === 'completed'
                ? `/archive/${d.id}`
                : null;

              const rowContent = (
                <div className="flex items-baseline justify-between gap-4 py-3.5">
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-sm text-[var(--ink)] group-hover:underline underline-offset-4">
                      {d.topics?.title || '—'}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-[var(--muted)]">
                      {userSide === 'pro' ? t.debate.pro : t.debate.con} · {dateStr}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-mono-tabular text-xs ${outcome.tone}`}
                  >
                    {outcome.label}
                  </span>
                </div>
              );

              return (
                <li key={d.id}>
                  {href ? (
                    <Link href={href} className="group block">
                      {rowContent}
                    </Link>
                  ) : (
                    rowContent
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function MetricCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-[var(--surface)] px-3.5 py-3">
      <p className="font-mono-tabular text-lg font-medium text-[var(--ink)]">
        {value}
      </p>
      <p className="mt-0.5 text-[11px] text-[var(--muted)]">{label}</p>
    </div>
  );
}

function BarStat({ label, value }: { label: string; value: number }) {
  const pct = Math.min(100, Math.max(0, (value / 5) * 100));
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-[var(--ink)]">{label}</span>
        <span className="font-mono-tabular text-[var(--muted)]">
          {value.toFixed(1)}/5
        </span>
      </div>
      <div className="h-1 w-full bg-[var(--line)]">
        <div style={{ width: `${pct}%` }} className="h-full bg-[var(--ink)]" />
      </div>
    </div>
  );
}
