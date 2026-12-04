'use client';

import { useLanguage } from '@/components/LanguageProvider';
import { LegalDocument } from '@/components/LegalDocument';

const CONTENT = {
  en: {
    title: 'Community Guidelines',
    updated: 'Last updated: 2026',
    sections: [
      {
        heading: 'Attack ideas, never people',
        body: 'Debate the assigned thesis rigorously. Personal insults, slurs, threats, and hate speech are strictly forbidden.',
      },
      {
        heading: 'Steelman your opponent',
        body: "Engage with the strongest interpretation of your opponent's argument. Remember that stances are assigned randomly by the system.",
      },
      {
        heading: 'Impartial jury duty',
        body: 'When voting in the Jury, evaluate argument coherence, evidence, and logic rather than your personal political or philosophical preference.',
      },
    ],
  },
  tr: {
    title: 'Topluluk Kuralları',
    updated: 'Son güncelleme: 2026',
    sections: [
      {
        heading: 'Kişiye değil, fikre itiraz et',
        body: 'Atanan tezi sert ama saygılı biçimde tartış. Kişisel hakaret, tehdit ve nefret söylemi kesinlikle yasaktır.',
      },
      {
        heading: 'İyi niyetle oku',
        body: 'Rakibinin argümanını en güçlü haliyle ele al. Tarafların sistem tarafından rastgele atandığını unutma.',
      },
      {
        heading: 'Tarafsız jüri oylaması',
        body: 'Jüride oy verirken kendi kişisel görüşünü değil, kimin daha tutarlı mantık ve kanıt sunduğunu değerlendir.',
      },
    ],
  },
  de: {
    title: 'Community-Richtlinien',
    updated: 'Stand: 2026',
    sections: [
      {
        heading: 'Argumente angreifen, nie Menschen',
        body: 'Debattiere hart in der Sache, aber respektvoll im Ton. Beleidigungen, Drohungen und Hassrede sind untersagt.',
      },
      {
        heading: 'Fairness bei zugewiesenen Positionen',
        body: 'Positionen werden zufällig vergeben. Antworte stets auf die stärkste Auslegung der gegnerischen Argumente.',
      },
      {
        heading: 'Unparteiische Jury',
        body: 'Bewerte in der Jury Logik, Schlüssigkeit und Belege statt deiner persönlichen Überzeugung.',
      },
    ],
  },
};

export default function GuidelinesPage() {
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
