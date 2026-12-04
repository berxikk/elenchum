'use client';

import { useLanguage } from '@/components/LanguageProvider';
import { LegalDocument } from '@/components/LegalDocument';

const CONTENT = {
  en: {
    title: 'About elenchum',
    sections: [
      {
        heading: 'Why it exists',
        body: 'Delegating thinking, reading, and writing to AI weakens independent reasoning. elenchum is a quiet arena built to exercise critical reading, structured argumentation, and intellectual honesty.',
      },
      {
        heading: 'How matches work',
        body: 'Two members are paired by skill rating, reliability, and language. Each receives an opposing stance, 15 minutes of AI-free research, and 20 minutes of written debate.',
      },
      {
        heading: 'Changing your mind',
        body: 'Conceding when convinced is rewarded with open-mindedness points. When time expires without concession, the anonymized transcript is decided by the community jury.',
      },
    ],
  },
  tr: {
    title: 'elenchum Hakkında',
    sections: [
      {
        heading: 'Neden var?',
        body: 'Okumayı, düşünmeyi ve yazmayı yapay zekaya devretmek bağımsız muhakemeyi köreltir. elenchum, eleştirel okuma, argüman kurma ve entelektüel dürüstlük pratiği için sade bir münazara alanıdır.',
      },
      {
        heading: 'Eşleşme nasıl işler?',
        body: 'İki üye puan yakınlığı, güvenilirlik ve dil tercihine göre eşleşir. Zıt görüşler atanır; 15 dakika yapay zekasız araştırma ve 20 dakika yazılı münazara yapılır.',
      },
      {
        heading: 'Fikir değiştirmek',
        body: 'İkna olunduğunda tartışmayı erken bitirmek açık fikirlilik puanıyla ödüllendirilir. Süre dolduğunda anonim metni topluluk jürisi oylar.',
      },
    ],
  },
  de: {
    title: 'Über elenchum',
    sections: [
      {
        heading: 'Warum es existiert',
        body: 'Wer Lesen, Denken und Schreiben an KI abgibt, verliert eigenständiges Urteilsvermögen. elenchum ist ein ruhiger Raum für kritisches Lesen, schriftliche Argumentation und intellektuelle Ehrlichkeit.',
      },
      {
        heading: 'Wie Matches funktionieren',
        body: 'Zwei Mitglieder werden nach Wertung, Zuverlässigkeit und Sprache gepaart. Beide erhalten gegensätzliche Positionen, 15 Minuten KI-freie Recherche und 20 Minuten schriftliche Debatte.',
      },
      {
        heading: 'Meinung ändern',
        body: 'Wer sich überzeugen lässt, erhält Punkte für Offenheit. Läuft die Zeit ab, stimmt die Community-Jury über das anonymisierte Protokoll ab.',
      },
    ],
  },
};

export default function AboutPage() {
  const { lang } = useLanguage();
  const doc = CONTENT[lang];
  return <LegalDocument title={doc.title} sections={doc.sections} />;
}
