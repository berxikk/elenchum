'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useLanguage } from '@/components/LanguageProvider';

const CONSENT_VERSION = '2026-v1';

const COPY = {
  en: {
    eyebrow: 'Required before continuing',
    title: 'Informed consent & rules',
    sub: 'Please review and accept all items below to activate your account.',
    c1Prefix: 'I have read and accept the',
    c1Terms: 'Terms of Service',
    c1And: 'and',
    c1Guidelines: 'Community Guidelines',
    c1Suffix: '.',
    c2Prefix: 'I have read the',
    c2Privacy: 'Privacy Policy',
    c2Suffix:
      'and consent to processing my account data and publishing finished debate transcripts anonymously in the Jury and Archive.',
    c3: 'I agree not to use AI tools during research or debates, and consent to the browser extension blocking AI websites and logging integrity events during active sessions.',
    c4: 'I confirm that I am at least 16 years old.',
    btn: 'Accept and continue',
    saving: 'Saving...',
    signOut: 'Decline and sign out',
  },
  tr: {
    eyebrow: 'Devam etmek için zorunlu',
    title: 'Aydınlatma ve açık rıza',
    sub: 'Hesabını etkinleştirmek için aşağıdaki tüm maddeleri okuyup onaylamalısın.',
    c1Prefix: '',
    c1Terms: 'Kullanım Şartları',
    c1And: 've',
    c1Guidelines: 'Topluluk Kuralları',
    c1Suffix: 'metinlerini okudum, kabul ediyorum.',
    c2Prefix: '',
    c2Privacy: 'Gizlilik Politikası',
    c2Suffix:
      'kapsamında hesap verilerimin işlenmesine ve tamamlanan münazara metinlerinin Jüri ile Arşivde anonim olarak yayınlanmasına açık rıza veriyorum.',
    c3: 'Araştırma ve münazara boyunca yapay zeka araçları kullanmamayı, tarayıcı uzantısının aktif oturumlarda yapay zeka sitelerini engellemesini ve bütünlük kayıtlarını tutmasını kabul ediyorum.',
    c4: 'En az 16 yaşında olduğumu beyan ediyorum.',
    btn: 'Onayla ve devam et',
    saving: 'Kaydediliyor...',
    signOut: 'Reddet ve çıkış yap',
  },
  de: {
    eyebrow: 'Erforderlich zum Fortfahren',
    title: 'Einwilligung & Regeln',
    sub: 'Bitte lies und bestätige alle Punkte, um dein Konto zu aktivieren.',
    c1Prefix: 'Ich akzeptiere die',
    c1Terms: 'Nutzungsbedingungen',
    c1And: 'und',
    c1Guidelines: 'Community-Richtlinien',
    c1Suffix: '.',
    c2Prefix: 'Ich habe die',
    c2Privacy: 'Datenschutzerklärung',
    c2Suffix:
      'gelesen und willige in die Verarbeitung meiner Kontodaten sowie die anonymisierte Veröffentlichung abgeschlossener Debatten in Jury und Archiv ein.',
    c3: 'Ich verpflichte mich, während Recherche und Debatte keine KI-Tools zu nutzen, und stimme der KI-Sperre sowie Integritätsprotokollen der Erweiterung zu.',
    c4: 'Ich bestätige, dass ich mindestens 16 Jahre alt bin.',
    btn: 'Zustimmen und fortfahren',
    saving: 'Speichert...',
    signOut: 'Ablehnen und abmelden',
  },
};

export default function OnboardingConsentPage() {
  const router = useRouter();
  const { lang } = useLanguage();
  const c = COPY[lang] ?? COPY.en;

  const [checking, setChecking] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [c1, setC1] = useState(false);
  const [c2, setC2] = useState(false);
  const [c3, setC3] = useState(false);
  const [c4, setC4] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setChecking(false);
      return;
    }

    const supabase = createClient();
    async function init() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/auth/login');
        return;
      }

      const { data: prof } = await supabase
        .from('profiles')
        .select('consents_accepted_at')
        .eq('id', user.id)
        .maybeSingle();

      if (prof?.consents_accepted_at) {
        router.replace('/lobby');
        return;
      }

      setUserId(user.id);
      setChecking(false);
    }

    init();
  }, [router]);

  const allChecked = c1 && c2 && c3 && c4;

  async function handleAccept(e: React.FormEvent) {
    e.preventDefault();
    if (!allChecked || !userId || saving) return;

    setSaving(true);
    setError(null);

    const supabase = createClient();
    const { error: updateErr } = await supabase
      .from('profiles')
      .update({
        consents_accepted_at: new Date().toISOString(),
        consent_version: CONSENT_VERSION,
      })
      .eq('id', userId);

    setSaving(false);

    if (updateErr) {
      setError(updateErr.message);
      return;
    }

    document.cookie = `elenchum_consent=${userId}; path=/; max-age=2592000; SameSite=Lax`;
    router.push('/lobby');
    router.refresh();
  }

  async function handleDecline() {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/');
    router.refresh();
  }

  if (checking) {
    return <p className="py-16 text-sm text-[var(--muted)]">...</p>;
  }

  return (
    <div className="mx-auto max-w-xl py-8">
      <header className="border-b border-[var(--line)] pb-5">
        <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--muted)]">
          {c.eyebrow}
        </p>
        <h1 className="font-serif-display mt-2 text-3xl text-[var(--ink)]">
          {c.title}
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
          {c.sub}
        </p>
      </header>

      {error && (
        <p className="mt-4 border-l-2 border-[var(--accent-con)] pl-3 text-sm text-[var(--accent-con)]">
          {error}
        </p>
      )}

      <form onSubmit={handleAccept} className="mt-6 space-y-5">
        <label className="flex cursor-pointer items-start gap-3 border-b border-[var(--line)] pb-4 text-sm leading-relaxed text-[var(--ink)]">
          <input
            type="checkbox"
            checked={c1}
            onChange={(e) => setC1(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-[var(--ink)]"
          />
          <span>
            {c.c1Prefix ? `${c.c1Prefix} ` : ''}
            <Link
              href="/legal/terms"
              target="_blank"
              className="underline underline-offset-4"
            >
              {c.c1Terms}
            </Link>{' '}
            {c.c1And}{' '}
            <Link
              href="/legal/guidelines"
              target="_blank"
              className="underline underline-offset-4"
            >
              {c.c1Guidelines}
            </Link>{' '}
            {c.c1Suffix}
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 border-b border-[var(--line)] pb-4 text-sm leading-relaxed text-[var(--ink)]">
          <input
            type="checkbox"
            checked={c2}
            onChange={(e) => setC2(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-[var(--ink)]"
          />
          <span>
            {c.c2Prefix ? `${c.c2Prefix} ` : ''}
            <Link
              href="/legal/privacy"
              target="_blank"
              className="underline underline-offset-4"
            >
              {c.c2Privacy}
            </Link>{' '}
            {c.c2Suffix}
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 border-b border-[var(--line)] pb-4 text-sm leading-relaxed text-[var(--ink)]">
          <input
            type="checkbox"
            checked={c3}
            onChange={(e) => setC3(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-[var(--ink)]"
          />
          <span>{c3Text(c.c3)}</span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 pb-2 text-sm leading-relaxed text-[var(--ink)]">
          <input
            type="checkbox"
            checked={c4}
            onChange={(e) => setC4(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-[var(--ink)]"
          />
          <span>{c.c4}</span>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
          <button
            type="submit"
            disabled={!allChecked || saving}
            className="border border-[var(--ink)] bg-[var(--ink)] px-6 py-2.5 text-sm font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)] disabled:opacity-35"
          >
            {saving ? c.saving : c.btn}
          </button>

          <button
            type="button"
            onClick={handleDecline}
            className="font-mono-tabular text-xs text-[var(--muted)] underline underline-offset-4 hover:text-[var(--accent-con)]"
          >
            {c.signOut}
          </button>
        </div>
      </form>
    </div>
  );
}

function c3Text(text: string) {
  return text;
}
