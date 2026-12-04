'use client';

import { useLanguage } from '@/components/LanguageProvider';
import { LegalDocument } from '@/components/LegalDocument';

const CONTENT = {
  en: {
    title: 'Debate Rules',
    sections: [
      {
        heading: '1. No AI tools',
        body: 'Using LLMs, chatbots, or AI writing assistants during research or debate is strictly prohibited. The browser extension blocks AI websites during active sessions.',
      },
      {
        heading: '2. Original writing only',
        body: 'Copy-paste is disabled in the debate composer. All arguments must be written in your own words.',
      },
      {
        heading: '3. Commitment & reliability',
        body: 'Leaving an active debate awards the win to your opponent and deducts 10 reliability points. Completing debates restores reliability.',
      },
      {
        heading: '4. Scoring',
        body: 'Persuasion (+25 on concession, +20 on jury win), Open-mindedness (+15 when convinced), and Jury (+5 per vote) determine matchmaking skill tiers.',
      },
    ],
  },
  tr: {
    title: 'Münazara Kuralları',
    sections: [
      {
        heading: '1. Yapay zeka yasaktır',
        body: 'Araştırma ve münazara boyunca yapay zeka sohbet botları veya yazım asistanları kullanılamaz. Tarayıcı uzantısı oturum süresince yapay zeka sitelerini engeller.',
      },
      {
        heading: '2. Yalnızca özgün metin',
        body: 'Tartışma alanında kopyala-yapıştır kapalıdır. Tüm argümanlar kendi cümlelerinle yazılmalıdır.',
      },
      {
        heading: '3. Bağlılık ve güvenilirlik',
        body: 'Aktif münazaradan ayrılmak rakibi kazanan ilan eder ve 10 güvenilirlik puanı düşürür. Tamamlanan her münazara güvenilirliği geri kazandırır.',
      },
      {
        heading: '4. Puanlama',
        body: 'İkna (+25 erken ikna, +20 jüri), Açık fikirlilik (+15 ikna olunca) ve Jüri (+5 oy başına) puanları eşleşme seviyesini belirler.',
      },
    ],
  },
  de: {
    title: 'Debattenregeln',
    sections: [
      {
        heading: '1. Keine KI-Werkzeuge',
        body: 'Der Einsatz von KI-Chatbots oder Schreibassistenten während Recherche oder Debatte ist untersagt. Die Erweiterung blockiert während der Sitzung KI-Websites.',
      },
      {
        heading: '2. Nur eigene Formulierungen',
        body: 'Kopieren und Einfügen ist im Debattenfeld deaktiviert. Alle Argumente müssen eigenständig formuliert werden.',
      },
      {
        heading: '3. Verbindlichkeit & Zuverlässigkeit',
        body: 'Das vorzeitige Verlassen einer aktiven Debatte wertet das Match für den Gegner und zieht 10 Zuverlässigkeitspunkte ab.',
      },
      {
        heading: '4. Wertung',
        body: 'Überzeugung (+25 / +20), Offenheit (+15) und Jury (+5) bilden zusammen mit der Zuverlässigkeit das Matchmaking-Ranking.',
      },
    ],
  },
};

export default function RulesPage() {
  const { lang } = useLanguage();
  const doc = CONTENT[lang];
  return <LegalDocument title={doc.title} sections={doc.sections} />;
}
