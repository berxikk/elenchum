'use client';

import { useLanguage } from '@/components/LanguageProvider';
import { LegalDocument } from '@/components/LegalDocument';

const CONTENT = {
  en: {
    title: 'Privacy Policy',
    updated: 'Last updated: 2026',
    sections: [
      {
        heading: 'Data we collect',
        body: 'We collect only the account information required to operate the service: email address, chosen username, display name, language preference, debate transcripts, and private research notes.',
      },
      {
        heading: 'Private notes & anonymized jury',
        body: 'Research notes are strictly private and protected by row-level access controls. Debates sent to the community jury are displayed without usernames.',
      },
      {
        heading: 'Browser extension privacy',
        body: 'The elenchum browser extension does not record your browsing history. It only activates local blocking rules during active debate sessions and reports blocked AI domain attempts for match integrity.',
      },
      {
        heading: 'Your rights (GDPR / KVKK)',
        body: 'You may request access to, correction of, or permanent deletion of your account data at any time by contacting hello@elenchum.com.',
      },
    ],
  },
  tr: {
    title: 'Gizlilik Politikası',
    updated: 'Son güncelleme: 2026',
    sections: [
      {
        heading: 'Toplanan veriler',
        body: 'Yalnızca hizmetin çalışması için gerekli veriler saklanır: e-posta adresi, kullanıcı adı, görünen isim, dil tercihi, münazara metinleri ve özel araştırma notları.',
      },
      {
        heading: 'Özel notlar ve anonim jüri',
        body: 'Araştırma notları satır düzeyinde erişim korumasıyla yalnızca sahibine açıktır. Topluluk jürisine düşen münazaralar kullanıcı adları gizlenerek yayınlanır.',
      },
      {
        heading: 'Tarayıcı uzantısı gizliliği',
        body: 'elenchum uzantısı gezinme geçmişini kaydetmez. Yalnızca aktif münazara süresince yerel engelleme kurallarını uygular ve engellenen AI site denemelerini bütünlük kaydı için bildirir.',
      },
      {
        heading: 'Haklarınız (KVKK / GDPR)',
        body: 'Verilerinize erişim, düzeltme veya hesabınızın kalıcı olarak silinmesi için hello@elenchum.com adresine yazabilirsiniz.',
      },
    ],
  },
  de: {
    title: 'Datenschutzerklärung',
    updated: 'Stand: 2026',
    sections: [
      {
        heading: 'Erhobene Daten',
        body: 'Wir speichern nur für den Betrieb erforderliche Daten: E-Mail-Adresse, Benutzername, Anzeigename, Spracheinstellung, Debattenprotokolle und private Notizen.',
      },
      {
        heading: 'Private Notizen & anonyme Jury',
        body: 'Recherchenotizen sind durch Row-Level-Security ausschließlich für den Eigentümer sichtbar. Jury-Debatten werden anonymisiert angezeigt.',
      },
      {
        heading: 'Datenschutz der Browser-Erweiterung',
        body: 'Die Erweiterung protokolliert keinen Browserverlauf. Sie aktiviert lokale Sperrregeln nur während aktiver Debatten.',
      },
      {
        heading: 'Ihre Rechte (DSGVO)',
        body: 'Auskunft, Berichtigung oder Löschung Ihres Kontos können Sie jederzeit über hello@elenchum.com anfordern.',
      },
    ],
  },
};

export default function PrivacyPage() {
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
