'use client';

import { useLanguage } from '@/components/LanguageProvider';
import { LegalDocument } from '@/components/LegalDocument';

const CONTENT = {
  en: {
    title: 'Cookie Policy',
    updated: 'Last updated: 2026',
    sections: [
      {
        heading: 'Essential cookies only',
        body: 'elenchum uses strictly necessary authentication cookies to keep you signed in securely. We do not use advertising trackers, third-party analytics pixels, or behavioral profiling cookies.',
      },
      {
        heading: 'Local preferences',
        body: 'Your display theme (light or dark) and interface language are stored locally in your browser storage for instant loading.',
      },
    ],
  },
  tr: {
    title: 'Çerez Politikası',
    updated: 'Son güncelleme: 2026',
    sections: [
      {
        heading: 'Yalnızca zorunlu çerezler',
        body: 'elenchum yalnızca oturum güvenliği için zorunlu kimlik doğrulama çerezlerini kullanır. Reklam takipçisi, üçüncü parti pazarlama pikseli veya davranışsal profilleme çerezi kullanılmaz.',
      },
      {
        heading: 'Yerel tercihler',
        body: 'Tema tercihiniz (açık/koyu) ve arayüz diliniz hızlı yükleme için tarayıcınızın yerel depolama alanında tutulur.',
      },
    ],
  },
  de: {
    title: 'Cookie-Richtlinie',
    updated: 'Stand: 2026',
    sections: [
      {
        heading: 'Nur notwendige Cookies',
        body: 'elenchum verwendet ausschließlich technisch notwendige Authentifizierungs-Cookies. Es werden keine Werbe-Tracker oder Drittanbieter-Analyse-Cookies eingesetzt.',
      },
      {
        heading: 'Lokale Einstellungen',
        body: 'Ihr Farbschema (Hell/Dunkel) und Ihre Spracheinstellung werden lokal im Browser gespeichert.',
      },
    ],
  },
};

export default function CookiesPage() {
  const { lang } = useLanguage();
  const doc = CONTENT[lang];
  return (
    <LegalDocument
      title={doc.title}
      updated={doc.updated}
      sections={doc.sections}
    />
  );
}
