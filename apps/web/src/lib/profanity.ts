// Çok dilli (TR / EN / DE) küfür ve hakaret filtresi

const BLOCKED_WORDS = [
  // Türkçe
  'amk', 'aq', 'amq', 'amcik', 'amini', 'amina', 'orospu', 'orospucocugu',
  'orspu', 'oc', 'pic', 'siktir', 'sikeyim', 'sikerim', 'siktigim', 'sikis',
  'sikim', 'yarrak', 'yarak', 'yarragi', 'gavat', 'ibne', 'kahpe', 'kaltak',
  'pezevenk', 'gotveren', 'gotunu', 'gotun', 'ananin', 'anani', 'bacini',
  'pust', 'yavsak', 'dangalak', 'gerizekali', 'salak', 'aptal', 'serefsiz',
  // English
  'fuck', 'fucking', 'fucker', 'motherfucker', 'shit', 'bullshit', 'bitch',
  'asshole', 'bastard', 'cunt', 'dickhead', 'slut', 'whore', 'retard',
  'faggot', 'nigger', 'nigga',
  // Deutsch
  'scheisse', 'scheiss', 'arschloch', 'hurensohn', 'fotze', 'wichser',
  'schlampe', 'missgeburt', 'spast', 'vollidiot',
];

const BLOCKED_SET = new Set(BLOCKED_WORDS);

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .replace(/ä/g, 'a')
    .replace(/ß/g, 'ss')
    .replace(/0/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/[4@]/g, 'a')
    .replace(/[5$]/g, 's')
    .replace(/([a-z])\1{2,}/g, '$1');
}

export function containsProfanity(text: string): boolean {
  if (!text || !text.trim()) return false;
  const normalized = normalizeText(text);
  const tokens = normalized.split(/[^a-z]+/).filter(Boolean);

  for (const token of tokens) {
    if (BLOCKED_SET.has(token)) {
      return true;
    }
  }

  // Boşluk veya noktalama ile gizlenmiş ağır kalıpları da yakala (ör. s.i.k.t.i.r)
  const squashed = normalized.replace(/[^a-z]/g, '');
  const heavyStems = [
    'siktir',
    'orospu',
    'amcik',
    'pezevenk',
    'motherfucker',
    'hurensohn',
    'arschloch',
  ];
  for (const stem of heavyStems) {
    if (squashed.includes(stem)) {
      return true;
    }
  }

  return false;
}
