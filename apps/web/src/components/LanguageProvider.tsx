'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  DEFAULT_LANGUAGE,
  getTranslations,
  type Translations,
} from '@/lib/i18n';
import type { AppLanguage } from '@/types/database';

const STORAGE_KEY = 'antirot_lang';

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => Promise<void>;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: DEFAULT_LANGUAGE,
  setLang: async () => {},
  t: getTranslations(DEFAULT_LANGUAGE),
});

function isValidLang(v: unknown): v is AppLanguage {
  return v === 'en' || v === 'tr' || v === 'de';
}

function readStoredLang(): AppLanguage | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isValidLang(saved)) return saved;
  } catch {
    // ignore
  }
  return null;
}

function writeStoredLang(next: AppLanguage) {
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
    document.cookie = `${STORAGE_KEY}=${next}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // ignore
  }
}

export function LanguageProvider({
  initialLang = DEFAULT_LANGUAGE,
  children,
}: {
  initialLang?: AppLanguage;
  children: React.ReactNode;
}) {
  const [lang, setLangState] = useState<AppLanguage>(initialLang);

  useEffect(() => {
    const localLang = readStoredLang();
    if (localLang) {
      setLangState(localLang);
    }

    if (!isSupabaseConfigured()) return;
    const supabase = createClient();

    async function syncFromProfile() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('profiles')
        .select('preferred_language')
        .eq('id', user.id)
        .maybeSingle();

      const currentLocal = readStoredLang();

      // Eğer kullanıcı yerel olarak bir dil seçmişse ve DB hâlâ farklıysa, yerel tercihi DB'ye yaz
      if (currentLocal && data && data.preferred_language !== currentLocal) {
        await supabase
          .from('profiles')
          .update({ preferred_language: currentLocal })
          .eq('id', user.id);
        setLangState(currentLocal);
        return;
      }

      if (data && isValidLang(data.preferred_language)) {
        setLangState(data.preferred_language);
        writeStoredLang(data.preferred_language);
      }
    }

    syncFromProfile();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') {
        syncFromProfile();
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  async function setLang(next: AppLanguage) {
    setLangState(next);
    writeStoredLang(next);

    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from('profiles')
        .update({ preferred_language: next })
        .eq('id', user.id);
    }
  }

  return (
    <LanguageContext.Provider value={{ lang, setLang, t: getTranslations(lang) }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
