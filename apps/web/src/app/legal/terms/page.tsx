'use client';

import { useLanguage } from '@/components/LanguageProvider';
import { LegalDocument } from '@/components/LegalDocument';

const CONTENT = {
  en: {
    title: 'Terms of Service',
    updated: 'Last updated: 2026',
    sections: [
      {
        heading: 'Acceptance',
        body: 'By creating an account or using elenchum, you agree to abide by these terms and the platform debate rules.',
      },
      {
        heading: 'Fair play',
        body: 'Circumventing AI-blocking safeguards, using automated scripts, operating multiple accounts to manipulate scores, or harassing opponents may result in account suspension.',
      },
      {
        heading: 'User content',
        body: 'You retain authorship of your written arguments. You grant elenchum a license to display finished debate transcripts anonymously for community jury voting.',
      },
      {
        heading: 'Service availability',
        body: 'elenchum is provided as-is without uninterrupted uptime guarantees. Features and scoring formulas may evolve to protect match fairness.',
      },
    ],
  },
  tr: {
    title: 'Kullanım Şartları',
    updated: 'Son güncelleme: 2026',
    sections: [
      {
        heading: 'Kabul',
        body: 'Hesap oluşturarak veya elenchum platformunu kullanarak bu şartları ve münazara kurallarını kabul etmiş sayılırsınız.',
      },
      {
        heading: 'Adil kullanım',
        body: 'Yapay zeka engelini aşmak, otomasyon botları kullanmak, puan manipülasyonu için birden fazla hesap açmak veya hakaret etmek hesabın askıya alınmasına yol açar.',
      },
      {
        heading: 'Kullanıcı içeriği',
        body: 'Yazdığınız argümanların telifi size aittir; ancak süresi dolan münazaraların topluluk jürisinde anonim olarak yayınlanmasına izin verirsiniz.',
      },
      {
        heading: 'Hizmet sürekliliği',
        body: 'Platform olduğu gibi sunulur; eşleşme adaletini korumak amacıyla puanlama ve kurallar güncellenebilir.',
      },
    ],
  },
  de: {
    title: 'Nutzungsbedingungen',
    updated: 'Stand: 2026',
    sections: [
      {
        heading: 'Zustimmung',
        body: 'Mit der Registrierung oder Nutzung von elenchum stimmen Sie diesen Nutzungsbedingungen und den Debattenregeln zu.',
      },
      {
        heading: 'Fair Play',
        body: 'Das Umgehen der KI-Sperre, automatisierte Skripte, Mehrfachkonten zur Manipulation oder Beleidigungen können zur Sperrung führen.',
      },
      {
        heading: 'Nutzerinhalte',
        body: 'Sie behalten das Urheberrecht an Ihren Texten und gestatten die anonymisierte Veröffentlichung abgeschlossener Debatten für die Jury.',
      },
      {
        heading: 'Verfügbarkeit',
        body: 'Der Dienst wird wie besehen bereitgestellt; Bewertungsregeln können zur Sicherung der Fairness angepasst werden.',
      },
    ],
  },
};

export default function TermsPage() {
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
