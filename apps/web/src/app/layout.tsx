import type { Metadata } from 'next';
import { cookies, headers } from 'next/headers';
import { Inter, Newsreader, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/ThemeProvider';
import { LanguageProvider } from '@/components/LanguageProvider';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { MobileBlockedScreen, MobileGate } from '@/components/MobileGate';
import { createClient } from '@/lib/supabase/server';
import type { AppLanguage, Profile } from '@/types/database';

const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-sans',
});

const newsreader = Newsreader({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-serif',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://elenchum.com'),
  title: 'elenchum — virtual debate',
  description: 'Research without AI. Debate in writing.',
  openGraph: {
    title: 'elenchum — virtual debate',
    description: 'Research without AI. Debate in writing.',
    siteName: 'elenchum',
    type: 'website',
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('antirot_theme');var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;

const BOT_UA_RE =
  /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|discord|slack|telegram|twitter|linkedin|applebot/i;
const PHONE_UA_RE =
  /iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile|Opera Mini|BlackBerry|webOS/i;

function isPhoneUserAgent(ua: string): boolean {
  if (!ua || BOT_UA_RE.test(ua)) return false;
  return PHONE_UA_RE.test(ua);
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const rawLang = cookieStore.get('antirot_lang')?.value;
  const ua = headerStore.get('user-agent') || '';
  const acceptLang = (headerStore.get('accept-language') || '').toLowerCase();

  const initialLang: AppLanguage =
    rawLang === 'tr' || rawLang === 'de' || rawLang === 'en'
      ? rawLang
      : acceptLang.startsWith('tr')
      ? 'tr'
      : acceptLang.startsWith('de')
      ? 'de'
      : 'en';

  if (isPhoneUserAgent(ua)) {
    return (
      <html
        lang={initialLang}
        suppressHydrationWarning
        className={`${inter.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
      >
        <head>
          <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        </head>
        <body
          suppressHydrationWarning
          className="min-h-screen bg-[var(--paper)] font-sans text-[var(--ink)]"
        >
          <MobileBlockedScreen initialLang={initialLang} />
        </body>
      </html>
    );
  }

  const resolvedLang: AppLanguage =
    rawLang === 'tr' || rawLang === 'de' || rawLang === 'en' ? rawLang : 'en';

  // Yerel cookie oturumundan (0ms ağ maliyeti) ilk kullanıcı bilgisini oku
  let initialProfile: Profile | null = null;
  const supabase = await createClient();
  if (supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const user = session?.user;
    if (user) {
      const meta = (user.user_metadata || {}) as Record<string, string>;
      initialProfile = {
        id: user.id,
        username: meta.username || user.email?.split('@')[0] || 'member',
        display_name: meta.display_name || meta.username || 'Member',
        bio: '',
        preferred_language: resolvedLang,
        is_admin: false,
        persuasion_score: 0,
        open_mindedness_score: 0,
        jury_score: 0,
        reliability_score: 100,
        debates_completed: 0,
        created_at: user.created_at,
      };
    }
  }

  return (
    <html
      lang={resolvedLang}
      suppressHydrationWarning
      className={`${inter.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body
        suppressHydrationWarning
        className="flex min-h-screen flex-col bg-[var(--paper)] font-sans text-[var(--ink)] selection:bg-[var(--ink)] selection:text-[var(--paper)]"
      >
        <ThemeProvider>
          <MobileGate initialLang={initialLang}>
            <LanguageProvider initialLang={resolvedLang}>
              <Navbar initialProfile={initialProfile} />
              <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-10 sm:px-8">
                {children}
              </main>
              <Footer />
            </LanguageProvider>
          </MobileGate>
        </ThemeProvider>
      </body>
    </html>
  );
}
