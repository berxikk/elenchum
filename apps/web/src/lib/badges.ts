import type { AppLanguage } from '@/types/database';

export type BadgePillar =
  | 'rhetoric'
  | 'honesty'
  | 'scholarship'
  | 'integrity'
  | 'community'
  | 'domains';

export interface BadgeMetrics {
  debates_completed: number;
  reliability_score: number;
  total_wins: number;
  pro_wins: number;
  con_wins: number;
  convinced_count: number;
  persuasion_wins: number;
  overtime_debates: number;
  integrity_warnings: number;
  sources_count: number;
  msg_count: number;
  avg_msg_len: number;
  rating_count: number;
  avg_arg: number;
  avg_resp: number;
  avg_ev: number;
  jury_votes: number;
  approved_proposals: number;
  archive_upvotes: number;
  cat_tech: number;
  cat_phil: number;
  cat_soc: number;
  cat_econ: number;
  cat_sci: number;
}

export interface BadgeDefinition {
  id: string;
  pillar: BadgePillar;
  glyph: string;
  name: Record<AppLanguage, string>;
  desc: Record<AppLanguage, string>;
  evaluate: (m: BadgeMetrics) => { unlocked: boolean; current: number; target: number };
}

export const PILLAR_LABELS: Record<BadgePillar | 'all', Record<AppLanguage, string>> = {
  all: { en: 'All', tr: 'Tümü', de: 'Alle' },
  rhetoric: { en: 'Rhetoric', tr: 'Hitabet', de: 'Rhetorik' },
  honesty: { en: 'Honesty', tr: 'Dürüstlük', de: 'Ehrlichkeit' },
  scholarship: { en: 'Scholarship', tr: 'Araştırma', de: 'Forschung' },
  integrity: { en: 'Integrity', tr: 'Sicil', de: 'Integrität' },
  community: { en: 'Community', tr: 'Topluluk', de: 'Gemeinschaft' },
  domains: { en: 'Domains', tr: 'Alanlar', de: 'Fachgebiete' },
};

export const BADGES: BadgeDefinition[] = [
  // I. RHETORIC (6)
  {
    id: 'first_debate',
    pillar: 'rhetoric',
    glyph: 'I',
    name: { en: 'First Step', tr: 'İlk Adım', de: 'Erster Schritt' },
    desc: { en: 'Complete 1 debate', tr: '1 münazara tamamla', de: '1 Debatte abschließen' },
    evaluate: (m) => ({ unlocked: m.debates_completed >= 1, current: Math.min(m.debates_completed, 1), target: 1 }),
  },
  {
    id: 'first_win',
    pillar: 'rhetoric',
    glyph: 'II',
    name: { en: 'First Spark', tr: 'İlk Kıvılcım', de: 'Erster Funke' },
    desc: { en: 'Win 1 debate', tr: '1 münazara kazan', de: '1 Debatte gewinnen' },
    evaluate: (m) => ({ unlocked: m.total_wins >= 1, current: Math.min(m.total_wins, 1), target: 1 }),
  },
  {
    id: 'orator',
    pillar: 'rhetoric',
    glyph: 'III',
    name: { en: 'Orator', tr: 'Hatip', de: 'Redner' },
    desc: { en: 'Win 5 debates', tr: '5 münazara kazan', de: '5 Debatten gewinnen' },
    evaluate: (m) => ({ unlocked: m.total_wins >= 5, current: Math.min(m.total_wins, 5), target: 5 }),
  },
  {
    id: 'dialectician',
    pillar: 'rhetoric',
    glyph: 'IV',
    name: { en: 'Dialectician', tr: 'Diyalektikçi', de: 'Dialektiker' },
    desc: { en: 'Win 15 debates', tr: '15 münazara kazan', de: '15 Debatten gewinnen' },
    evaluate: (m) => ({ unlocked: m.total_wins >= 15, current: Math.min(m.total_wins, 15), target: 15 }),
  },
  {
    id: 'grand_elenchus',
    pillar: 'rhetoric',
    glyph: 'V',
    name: { en: 'Grand Elenchus', tr: 'Büyük Elenchus', de: 'Großer Elenchus' },
    desc: { en: 'Win 30 debates', tr: '30 münazara kazan', de: '30 Debatten gewinnen' },
    evaluate: (m) => ({ unlocked: m.total_wins >= 30, current: Math.min(m.total_wins, 30), target: 30 }),
  },
  {
    id: 'both_sides',
    pillar: 'rhetoric',
    glyph: '⇄',
    name: { en: 'Both Sides', tr: 'İki Cephe', de: 'Beide Seiten' },
    desc: {
      en: 'Win 3+ as Thesis and 3+ as Antithesis',
      tr: 'Hem Tez hem Antitezde en az 3 galibiyet',
      de: 'Mind. 3 Siege als These & 3 als Antithese',
    },
    evaluate: (m) => ({
      unlocked: m.pro_wins >= 3 && m.con_wins >= 3,
      current: Math.min(m.pro_wins, 3) + Math.min(m.con_wins, 3),
      target: 6,
    }),
  },

  // II. INTELLECTUAL HONESTY (5)
  {
    id: 'open_mind',
    pillar: 'honesty',
    glyph: '○',
    name: { en: 'Open Mind', tr: 'Açık Zihin', de: 'Offener Geist' },
    desc: { en: 'Concede once when convinced', tr: '1 kez ikna olup erken bitir', de: '1× überzeugt nachgeben' },
    evaluate: (m) => ({ unlocked: m.convinced_count >= 1, current: Math.min(m.convinced_count, 1), target: 1 }),
  },
  {
    id: 'socratic_humility',
    pillar: 'honesty',
    glyph: '◎',
    name: { en: 'Socratic Humility', tr: 'Sokratik Tevazu', de: 'Sokratische Bescheidenheit' },
    desc: { en: 'Change your mind 5 times', tr: '5 kez ikna olup fikir değiştir', de: '5× Meinung ändern' },
    evaluate: (m) => ({ unlocked: m.convinced_count >= 5, current: Math.min(m.convinced_count, 5), target: 5 }),
  },
  {
    id: 'ego_free',
    pillar: 'honesty',
    glyph: '◉',
    name: { en: 'Beyond Ego', tr: 'Egodan Arınmış', de: 'Jenseits des Egos' },
    desc: { en: 'Change your mind 10 times', tr: '10 kez ikna olup fikir değiştir', de: '10× Meinung ändern' },
    evaluate: (m) => ({ unlocked: m.convinced_count >= 10, current: Math.min(m.convinced_count, 10), target: 10 }),
  },
  {
    id: 'persuader',
    pillar: 'honesty',
    glyph: '✦',
    name: { en: 'Persuader', tr: 'İkna Ustası', de: 'Überzeuger' },
    desc: { en: 'Convince 5 opponents early', tr: '5 rakibi erken ikna et', de: '5 Gegner früh überzeugen' },
    evaluate: (m) => ({ unlocked: m.persuasion_wins >= 5, current: Math.min(m.persuasion_wins, 5), target: 5 }),
  },
  {
    id: 'silver_tongue',
    pillar: 'honesty',
    glyph: '✧',
    name: { en: 'Silver Tongue', tr: 'Gümüş Dil', de: 'Silberzunge' },
    desc: { en: 'Convince 15 opponents early', tr: '15 rakibi erken ikna et', de: '15 Gegner früh überzeugen' },
    evaluate: (m) => ({ unlocked: m.persuasion_wins >= 15, current: Math.min(m.persuasion_wins, 15), target: 15 }),
  },

  // III. SCHOLARSHIP & CRAFT (6)
  {
    id: 'first_source',
    pillar: 'scholarship',
    glyph: '§1',
    name: { en: 'First Citation', tr: 'İlk Kaynak', de: 'Erste Quelle' },
    desc: { en: 'Cite 1 research source', tr: '1 araştırma kaynağı ekle', de: '1 Quelle zitieren' },
    evaluate: (m) => ({ unlocked: m.sources_count >= 1, current: Math.min(m.sources_count, 1), target: 1 }),
  },
  {
    id: 'chronicler',
    pillar: 'scholarship',
    glyph: '§10',
    name: { en: 'Chronicler', tr: 'Kaynakçı', de: 'Chronist' },
    desc: { en: 'Cite 10 research sources', tr: '10 araştırma kaynağı ekle', de: '10 Quellen zitieren' },
    evaluate: (m) => ({ unlocked: m.sources_count >= 10, current: Math.min(m.sources_count, 10), target: 10 }),
  },
  {
    id: 'librarian',
    pillar: 'scholarship',
    glyph: '§35',
    name: { en: 'Librarian', tr: 'Kütüphaneci', de: 'Bibliothekar' },
    desc: { en: 'Cite 35 research sources', tr: '35 araştırma kaynağı ekle', de: '35 Quellen zitieren' },
    evaluate: (m) => ({ unlocked: m.sources_count >= 35, current: Math.min(m.sources_count, 35), target: 35 }),
  },
  {
    id: 'essayist',
    pillar: 'scholarship',
    glyph: '¶',
    name: { en: 'Essayist', tr: 'Denemeci', de: 'Essayist' },
    desc: {
      en: '20+ arguments with 180+ avg chars',
      tr: '20+ argüman ve 180+ ort. karakter',
      de: '20+ Beiträge mit Ø 180+ Zeichen',
    },
    evaluate: (m) => ({
      unlocked: m.msg_count >= 20 && m.avg_msg_len >= 180,
      current: Math.min(m.msg_count, 20),
      target: 20,
    }),
  },
  {
    id: 'wordsmith',
    pillar: 'scholarship',
    glyph: '¶¶',
    name: { en: 'Wordsmith', tr: 'Kalem Erbabı', de: 'Wortkünstler' },
    desc: {
      en: '100+ arguments with 220+ avg chars',
      tr: '100+ argüman ve 220+ ort. karakter',
      de: '100+ Beiträge mit Ø 220+ Zeichen',
    },
    evaluate: (m) => ({
      unlocked: m.msg_count >= 100 && m.avg_msg_len >= 220,
      current: Math.min(m.msg_count, 100),
      target: 100,
    }),
  },
  {
    id: 'overtime_fighter',
    pillar: 'scholarship',
    glyph: '+2',
    name: { en: 'Overtime Debater', tr: 'Uzatma Savaşçısı', de: 'Verlängerungskämpfer' },
    desc: { en: 'Play 3 debates with +2 min overtime', tr: '3 uzatmalı münazara oyna', de: '3 Debatten mit Verlängerung' },
    evaluate: (m) => ({ unlocked: m.overtime_debates >= 3, current: Math.min(m.overtime_debates, 3), target: 3 }),
  },

  // IV. INTEGRITY & RESPECT (5)
  {
    id: 'clean_record',
    pillar: 'integrity',
    glyph: '◇',
    name: { en: 'Clean Record', tr: 'Temiz Sicil', de: 'Reine Weste' },
    desc: {
      en: '5+ debates, 0 AI warnings, 95%+ reliability',
      tr: '5+ münazara, 0 ihlal, %95+ güvenilirlik',
      de: '5+ Debatten, 0 Warnungen, 95%+ Zuverlässigkeit',
    },
    evaluate: (m) => ({
      unlocked: m.debates_completed >= 5 && m.integrity_warnings === 0 && m.reliability_score >= 95,
      current: m.integrity_warnings === 0 ? Math.min(m.debates_completed, 5) : 0,
      target: 5,
    }),
  },
  {
    id: 'pure_mind',
    pillar: 'integrity',
    glyph: '◆',
    name: { en: 'Pure Mind', tr: 'Saf Zihin', de: 'Reiner Geist' },
    desc: {
      en: '15+ debates, 0 AI warnings, 100% reliability',
      tr: '15+ münazara, 0 ihlal, %100 güvenilirlik',
      de: '15+ Debatten, 0 Warnungen, 100% Zuverlässigkeit',
    },
    evaluate: (m) => ({
      unlocked: m.debates_completed >= 15 && m.integrity_warnings === 0 && m.reliability_score === 100,
      current: m.integrity_warnings === 0 ? Math.min(m.debates_completed, 15) : 0,
      target: 15,
    }),
  },
  {
    id: 'civil_voice',
    pillar: 'integrity',
    glyph: '≈',
    name: { en: 'Civil Voice', tr: 'Nazik Ses', de: 'Höfliche Stimme' },
    desc: {
      en: '5+ peer ratings with 4.5+ respect',
      tr: '5+ değerlendirmede 4.5+ üslup',
      de: '5+ Bewertungen mit 4.5+ Respekt',
    },
    evaluate: (m) => ({
      unlocked: m.rating_count >= 5 && m.avg_resp >= 4.5,
      current: Math.min(m.rating_count, 5),
      target: 5,
    }),
  },
  {
    id: 'sharp_logic',
    pillar: 'integrity',
    glyph: '∴',
    name: { en: 'Sharp Logic', tr: 'Keskin Mantık', de: 'Scharfe Logik' },
    desc: {
      en: '5+ peer ratings with 4.5+ argument quality',
      tr: '5+ değerlendirmede 4.5+ argüman',
      de: '5+ Bewertungen mit 4.5+ Argumentation',
    },
    evaluate: (m) => ({
      unlocked: m.rating_count >= 5 && m.avg_arg >= 4.5,
      current: Math.min(m.rating_count, 5),
      target: 5,
    }),
  },
  {
    id: 'evidence_bearer',
    pillar: 'integrity',
    glyph: '∎',
    name: { en: 'Evidence Bearer', tr: 'Kanıt Taşıyıcı', de: 'Beweisführer' },
    desc: {
      en: '5+ peer ratings with 4.5+ evidence score',
      tr: '5+ değerlendirmede 4.5+ kanıt puanı',
      de: '5+ Bewertungen mit 4.5+ Belegen',
    },
    evaluate: (m) => ({
      unlocked: m.rating_count >= 5 && m.avg_ev >= 4.5,
      current: Math.min(m.rating_count, 5),
      target: 5,
    }),
  },

  // V. JURY & COMMUNITY (5)
  {
    id: 'juror',
    pillar: 'community',
    glyph: '⚖1',
    name: { en: 'Juror', tr: 'Jüri Üyesi', de: 'Juror' },
    desc: { en: 'Cast 1 jury vote', tr: '1 jüri oyu ver', de: '1 Jury-Stimme abgeben' },
    evaluate: (m) => ({ unlocked: m.jury_votes >= 1, current: Math.min(m.jury_votes, 1), target: 1 }),
  },
  {
    id: 'arbiter',
    pillar: 'community',
    glyph: '⚖10',
    name: { en: 'Arbiter', tr: 'Hakem', de: 'Schiedsrichter' },
    desc: { en: 'Cast 10 jury votes', tr: '10 jüri oyu ver', de: '10 Jury-Stimmen abgeben' },
    evaluate: (m) => ({ unlocked: m.jury_votes >= 10, current: Math.min(m.jury_votes, 10), target: 10 }),
  },
  {
    id: 'chief_justice',
    pillar: 'community',
    glyph: '⚖30',
    name: { en: 'Chief Justice', tr: 'Başyargıç', de: 'Oberster Richter' },
    desc: { en: 'Cast 30 jury votes', tr: '30 jüri oyu ver', de: '30 Jury-Stimmen abgeben' },
    evaluate: (m) => ({ unlocked: m.jury_votes >= 30, current: Math.min(m.jury_votes, 30), target: 30 }),
  },
  {
    id: 'topic_architect',
    pillar: 'community',
    glyph: '⌘',
    name: { en: 'Topic Architect', tr: 'Konu Mimarı', de: 'Themenarchitekt' },
    desc: { en: 'Have 1 topic proposal approved', tr: '1 konu önerin onaylansın', de: '1 Themenvorschlag freigegeben' },
    evaluate: (m) => ({ unlocked: m.approved_proposals >= 1, current: Math.min(m.approved_proposals, 1), target: 1 }),
  },
  {
    id: 'archive_star',
    pillar: 'community',
    glyph: '▲10',
    name: { en: 'Archive Star', tr: 'Arşiv Yıldızı', de: 'Archiv-Stern' },
    desc: { en: 'Receive 10+ archive upvotes', tr: 'Arşivde 10+ beğeni al', de: '10+ Archiv-Stimmen erhalten' },
    evaluate: (m) => ({ unlocked: m.archive_upvotes >= 10, current: Math.min(m.archive_upvotes, 10), target: 10 }),
  },

  // VI. DOMAIN MASTERY (5)
  {
    id: 'master_tech',
    pillar: 'domains',
    glyph: 'T',
    name: { en: 'Tech Thinker', tr: 'Teknoloji Filozofu', de: 'Technikdenker' },
    desc: { en: '5+ Technology debates', tr: '5+ Teknoloji münazarası', de: '5+ Technologie-Debatten' },
    evaluate: (m) => ({ unlocked: m.cat_tech >= 5, current: Math.min(m.cat_tech, 5), target: 5 }),
  },
  {
    id: 'master_phil',
    pillar: 'domains',
    glyph: 'Φ',
    name: { en: 'Philosopher', tr: 'Filozof', de: 'Philosoph' },
    desc: { en: '5+ Philosophy debates', tr: '5+ Felsefe münazarası', de: '5+ Philosophie-Debatten' },
    evaluate: (m) => ({ unlocked: m.cat_phil >= 5, current: Math.min(m.cat_phil, 5), target: 5 }),
  },
  {
    id: 'master_soc',
    pillar: 'domains',
    glyph: 'Σ',
    name: { en: 'Civic Mind', tr: 'Toplum Bilimci', de: 'Gesellschaftsdenker' },
    desc: { en: '5+ Society debates', tr: '5+ Toplum münazarası', de: '5+ Gesellschafts-Debatten' },
    evaluate: (m) => ({ unlocked: m.cat_soc >= 5, current: Math.min(m.cat_soc, 5), target: 5 }),
  },
  {
    id: 'master_econ',
    pillar: 'domains',
    glyph: 'Ε',
    name: { en: 'Economist', tr: 'İktisatçı', de: 'Ökonom' },
    desc: { en: '5+ Economy debates', tr: '5+ Ekonomi münazarası', de: '5+ Wirtschafts-Debatten' },
    evaluate: (m) => ({ unlocked: m.cat_econ >= 5, current: Math.min(m.cat_econ, 5), target: 5 }),
  },
  {
    id: 'master_sci',
    pillar: 'domains',
    glyph: 'Δ',
    name: { en: 'Scientist', tr: 'Bilim İnsanı', de: 'Wissenschaftler' },
    desc: { en: '5+ Science debates', tr: '5+ Bilim münazarası', de: '5+ Wissenschafts-Debatten' },
    evaluate: (m) => ({ unlocked: m.cat_sci >= 5, current: Math.min(m.cat_sci, 5), target: 5 }),
  },
];

export function getBadgeById(id: string): BadgeDefinition | undefined {
  return BADGES.find((b) => b.id === id);
}
