'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useLanguage } from '@/components/LanguageProvider';
import { TurnstileWidget, isTurnstileEnabled } from '@/components/TurnstileWidget';
import { containsProfanity } from '@/lib/profanity';

const CONSENT_VERSION = '2026-v1';

const WEAK_PATTERNS = [
  '123456',
  'qwerty',
  'password',
  'parola',
  'sifre',
  'admin',
  'abcdef',
  '000000',
  '111111',
];

const CONSENT_COPY = {
  en: {
    c1Prefix: 'I accept the',
    c1Terms: 'Terms of Service',
    c1And: 'and',
    c1Guidelines: 'Community Guidelines',
    c1Suffix: '.',
    c2Prefix: 'I have read the',
    c2Privacy: 'Privacy Policy',
    c2Suffix:
      'and consent to data processing and anonymized Jury/Archive publication of finished debates.',
    c3: 'I agree not to use AI tools during sessions and consent to the browser extension blocking AI sites.',
    c4: 'I confirm that I am at least 16 years old.',
  },
  tr: {
    c1Prefix: '',
    c1Terms: 'Kullanım Şartları',
    c1And: 've',
    c1Guidelines: 'Topluluk Kuralları',
    c1Suffix: 'metinlerini okudum, kabul ediyorum.',
    c2Prefix: '',
    c2Privacy: 'Gizlilik Politikası',
    c2Suffix:
      'kapsamında verilerimin işlenmesine ve biten münazaraların Jüri/Arşivde anonim yayınlanmasına açık rıza veriyorum.',
    c3: 'Oturumlarda yapay zeka kullanmamayı ve tarayıcı uzantısının yapay zeka sitelerini engellemesini kabul ediyorum.',
    c4: 'En az 16 yaşında olduğumu beyan ediyorum.',
  },
  de: {
    c1Prefix: 'Ich akzeptiere die',
    c1Terms: 'Nutzungsbedingungen',
    c1And: 'und',
    c1Guidelines: 'Community-Richtlinien',
    c1Suffix: '.',
    c2Prefix: 'Ich habe die',
    c2Privacy: 'Datenschutzerklärung',
    c2Suffix:
      'gelesen und willige in die Datenverarbeitung sowie anonymisierte Veröffentlichung in Jury/Archiv ein.',
    c3: 'Ich nutze keine KI-Tools während der Sitzungen und stimme der KI-Sperre der Erweiterung zu.',
    c4: 'Ich bestätige, dass ich mindestens 16 Jahre alt bin.',
  },
};

function evaluatePassword(password: string, username: string, email: string) {
  const lower = password.toLowerCase();
  const cleanUser = username.trim().toLowerCase();
  const emailLocal = email.split('@')[0]?.trim().toLowerCase() || '';

  const checks = {
    minLength: password.length >= 8,
    upper: /[A-ZÇĞİÖŞÜÄÖÜ]/.test(password),
    lower: /[a-zçğıöşüäöüß]/.test(password),
    digit: /[0-9]/.test(password),
    special: /[^A-Za-zÇĞİÖŞÜçğıöşüÄÖÜäöüß0-9\s]/.test(password),
    noSpaces: !/\s/.test(password),
    noWeakPattern:
      password.length === 0 ||
      (!WEAK_PATTERNS.some((p) => lower.includes(p)) &&
        !/(.)\1{3,}/.test(password)),
    noIdentityLeak:
      password.length === 0 ||
      ((!cleanUser || cleanUser.length < 3 || !lower.includes(cleanUser)) &&
        (!emailLocal || emailLocal.length < 3 || !lower.includes(emailLocal))),
  };

  const isStrong =
    checks.minLength &&
    checks.upper &&
    checks.lower &&
    checks.digit &&
    checks.special &&
    checks.noSpaces &&
    checks.noWeakPattern &&
    checks.noIdentityLeak;

  return { checks, isStrong };
}

export default function RegisterPage() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const cc = CONSENT_COPY[lang] ?? CONSENT_COPY.en;

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'invalid' | 'checking' | 'available' | 'taken'
  >('idle');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [c1, setC1] = useState(false);
  const [c2, setC2] = useState(false);
  const [c3, setC3] = useState(false);
  const [c4, setC4] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstileActive = isTurnstileEnabled();

  const normalizedUsername = username.trim().toLowerCase();
  const { checks, isStrong } = useMemo(
    () => evaluatePassword(password, normalizedUsername, email),
    [password, normalizedUsername, email]
  );
  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;
  const allConsents = c1 && c2 && c3 && c4;

  useEffect(() => {
    if (!normalizedUsername) {
      setUsernameStatus('idle');
      return;
    }

    if (!/^[a-z0-9_]{3,24}$/.test(normalizedUsername)) {
      setUsernameStatus('invalid');
      return;
    }

    if (!isSupabaseConfigured()) return;

    let cancelled = false;
    setUsernameStatus('checking');

    const timer = setTimeout(async () => {
      const supabase = createClient();
      const { data, error: rpcError } = await supabase.rpc(
        'is_username_available',
        { p_username: normalizedUsername }
      );
      if (cancelled) return;
      if (rpcError) {
        setUsernameStatus('idle');
        return;
      }
      setUsernameStatus(data ? 'available' : 'taken');
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [normalizedUsername]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!isSupabaseConfigured()) {
      setError(t.auth.errEnv);
      return;
    }

    if (!allConsents) return;

    if (containsProfanity(displayName) || containsProfanity(normalizedUsername)) {
      setError(t.debate.profanityBlocked);
      return;
    }

    if (!isStrong) {
      setError(t.auth.errWeakPw);
      return;
    }

    if (!passwordsMatch) {
      setError(t.auth.errMismatch);
      return;
    }

    setLoading(true);
    if (turnstileActive) {
      if (!turnstileToken) {
        setLoading(false);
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
        setLoading(false);
        setError(t.turnstile.failed);
        return;
      }
    }

    const supabase = createClient();

    const { data: available, error: checkError } = await supabase.rpc(
      'is_username_available',
      { p_username: normalizedUsername }
    );

    if (checkError || !available) {
      setLoading(false);
      setUsernameStatus('taken');
      setError(t.auth.errUsernameTaken);
      return;
    }

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          display_name: displayName.trim(),
          username: normalizedUsername,
          consent_version: CONSENT_VERSION,
        },
      },
    });
    setLoading(false);

    if (signUpError) {
      setError(signUpError.message);
      return;
    }

    if (data.session) {
      router.push('/lobby');
      router.refresh();
    } else {
      setSuccess(t.auth.verifyEmail);
    }
  }

  const canSubmit =
    !loading &&
    usernameStatus === 'available' &&
    isStrong &&
    passwordsMatch &&
    allConsents &&
    (!turnstileActive || Boolean(turnstileToken)) &&
    displayName.trim().length >= 2 &&
    email.trim().length > 0;

  return (
    <div className="mx-auto max-w-md py-10">
      <h1 className="font-serif-display text-3xl text-[var(--ink)]">
        {t.auth.registerTitle}
      </h1>

      {error && (
        <p className="mt-4 border-l-2 border-[var(--accent-con)] pl-3 text-sm text-[var(--accent-con)]">
          {error}
        </p>
      )}

      {success && (
        <p className="mt-4 border-l-2 border-[var(--accent-pro)] pl-3 text-sm text-[var(--accent-pro)]">
          {success}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <div>
          <label className="block text-xs text-[var(--muted)]">{t.auth.name}</label>
          <input
            type="text"
            required
            minLength={2}
            maxLength={48}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-1.5 w-full border-b border-[var(--line-strong)] bg-transparent py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="block text-xs text-[var(--muted)]">
              {t.auth.username}
            </label>
            {usernameStatus === 'checking' && (
              <span className="font-mono-tabular text-[11px] text-[var(--muted)]">
                {t.auth.checking}
              </span>
            )}
            {usernameStatus === 'available' && (
              <span className="font-mono-tabular text-[11px] text-[var(--accent-pro)]">
                {t.auth.available}
              </span>
            )}
            {usernameStatus === 'taken' && (
              <span className="font-mono-tabular text-[11px] text-[var(--accent-con)]">
                {t.auth.taken}
              </span>
            )}
            {usernameStatus === 'invalid' && (
              <span className="font-mono-tabular text-[11px] text-[var(--accent-con)]">
                {t.auth.invalidUsername}
              </span>
            )}
          </div>
          <input
            type="text"
            required
            minLength={3}
            maxLength={24}
            value={username}
            onChange={(e) =>
              setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
            }
            className="mt-1.5 w-full border-b border-[var(--line-strong)] bg-transparent py-2 font-mono-tabular text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
          />
        </div>

        <div>
          <label className="block text-xs text-[var(--muted)]">{t.auth.email}</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 w-full border-b border-[var(--line-strong)] bg-transparent py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
          />
        </div>

        <div>
          <label className="block text-xs text-[var(--muted)]">
            {t.auth.password}
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 w-full border-b border-[var(--line-strong)] bg-transparent py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
          />
          <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 font-mono-tabular text-[11px]">
            <PasswordRule ok={checks.minLength} label={t.auth.pwMin} />
            <PasswordRule ok={checks.upper} label={t.auth.pwUpper} />
            <PasswordRule ok={checks.lower} label={t.auth.pwLower} />
            <PasswordRule ok={checks.digit} label={t.auth.pwDigit} />
            <PasswordRule ok={checks.special} label={t.auth.pwSpecial} />
            <PasswordRule
              ok={checks.noWeakPattern && checks.noIdentityLeak && checks.noSpaces}
              label={t.auth.pwSafe}
            />
          </ul>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="block text-xs text-[var(--muted)]">
              {t.auth.confirmPassword}
            </label>
            {confirmPassword.length > 0 && !passwordsMatch && (
              <span className="font-mono-tabular text-[11px] text-[var(--accent-con)]">
                {t.auth.mismatch}
              </span>
            )}
          </div>
          <input
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="mt-1.5 w-full border-b border-[var(--line-strong)] bg-transparent py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
          />
        </div>

        {/* Zorunlu Bilgilendirme & Açık Rıza Onayları */}
        <div className="space-y-3 border-t border-[var(--line)] pt-5 text-xs leading-relaxed text-[var(--muted)]">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              required
              checked={c1}
              onChange={(e) => setC1(e.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--ink)]"
            />
            <span>
              {cc.c1Prefix ? `${cc.c1Prefix} ` : ''}
              <Link
                href="/legal/terms"
                target="_blank"
                className="text-[var(--ink)] underline underline-offset-2"
              >
                {cc.c1Terms}
              </Link>{' '}
              {cc.c1And}{' '}
              <Link
                href="/legal/guidelines"
                target="_blank"
                className="text-[var(--ink)] underline underline-offset-2"
              >
                {cc.c1Guidelines}
              </Link>{' '}
              {cc.c1Suffix}
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              required
              checked={c2}
              onChange={(e) => setC2(e.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--ink)]"
            />
            <span>
              {cc.c2Prefix ? `${cc.c2Prefix} ` : ''}
              <Link
                href="/legal/privacy"
                target="_blank"
                className="text-[var(--ink)] underline underline-offset-2"
              >
                {cc.c2Privacy}
              </Link>{' '}
              {cc.c2Suffix}
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              required
              checked={c3}
              onChange={(e) => setC3(e.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--ink)]"
            />
            <span>{cc.c3}</span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              required
              checked={c4}
              onChange={(e) => setC4(e.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--ink)]"
            />
            <span>{cc.c4}</span>
          </label>
        </div>

        <TurnstileWidget onVerify={setTurnstileToken} />

        <button
          type="submit"
          disabled={!canSubmit}
          className="w-full border border-[var(--ink)] bg-[var(--ink)] py-2.5 text-sm font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)] disabled:opacity-35"
        >
          {loading ? t.auth.wait : t.auth.submitRegister}
        </button>
      </form>

      <p className="mt-8 text-xs text-[var(--muted)]">
        {t.auth.hasAccount}{' '}
        <Link
          href="/auth/login"
          className="text-[var(--ink)] underline underline-offset-4"
        >
          {t.nav.login}
        </Link>
      </p>
    </div>
  );
}

function PasswordRule({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className={ok ? 'text-[var(--accent-pro)]' : 'text-[var(--muted)]'}>
      {ok ? '✓' : '·'} {label}
    </li>
  );
}
