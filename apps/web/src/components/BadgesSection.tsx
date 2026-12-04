'use client';

import { useMemo, useState } from 'react';
import { Pin } from 'lucide-react';
import {
  BADGES,
  PILLAR_LABELS,
  type BadgeMetrics,
  type BadgePillar,
} from '@/lib/badges';
import { useLanguage } from '@/components/LanguageProvider';

interface BadgesSectionProps {
  metrics: BadgeMetrics;
  pinnedBadges: string[];
  isOwner: boolean;
  onTogglePin: (badgeId: string) => Promise<void>;
}

const PILLARS: (BadgePillar | 'all')[] = [
  'all',
  'rhetoric',
  'honesty',
  'scholarship',
  'integrity',
  'community',
  'domains',
];

const COPY = {
  en: {
    heading: 'Distinctions',
    unlockedOnly: 'Unlocked',
    pin: 'Pin to header',
    unpin: 'Unpin',
    noneEarned: 'No distinctions earned yet.',
    showAll: 'Show all',
    showLess: 'Show less',
  },
  tr: {
    heading: 'Rozetler',
    unlockedOnly: 'Kazanılanlar',
    pin: 'Başlığa sabitle',
    unpin: 'Sabitlemeyi kaldır',
    noneEarned: 'Henüz kazanılan rozet yok.',
    showAll: 'Tümünü gör',
    showLess: 'Daha az göster',
  },
  de: {
    heading: 'Auszeichnungen',
    unlockedOnly: 'Freigeschaltet',
    pin: 'Anheften',
    unpin: 'Lösen',
    noneEarned: 'Noch keine Auszeichnungen erhalten.',
    showAll: 'Alle anzeigen',
    showLess: 'Weniger anzeigen',
  },
};

export function BadgesSection({
  metrics,
  pinnedBadges,
  isOwner,
  onTogglePin,
}: BadgesSectionProps) {
  const { lang } = useLanguage();
  const c = COPY[lang] ?? COPY.en;

  const [pillar, setPillar] = useState<BadgePillar | 'all'>('all');
  const [onlyUnlocked, setOnlyUnlocked] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const evaluated = useMemo(() => {
    const list = BADGES.map((badge) => ({
      badge,
      ...badge.evaluate(metrics),
    }));
    // Önce kazanılanlar, sonra tamamlanmaya en yakın olanlar
    return list.sort((a, b) => {
      if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
      const pctA = a.current / Math.max(1, a.target);
      const pctB = b.current / Math.max(1, b.target);
      return pctB - pctA;
    });
  }, [metrics]);

  const unlockedCount = evaluated.filter((e) => e.unlocked).length;

  const filtered = evaluated.filter((e) => {
    if (!isOwner && !e.unlocked) return false;
    if (pillar !== 'all' && e.badge.pillar !== pillar) return false;
    if (isOwner && onlyUnlocked && !e.unlocked) return false;
    return true;
  });

  const shouldCollapse = pillar === 'all' && !expanded && filtered.length > 6;
  const visible = shouldCollapse ? filtered.slice(0, 6) : filtered;

  async function handlePin(badgeId: string) {
    setBusyId(badgeId);
    try {
      await onTogglePin(badgeId);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-4">
      {/* Başlık & Kazanılan Sayısı */}
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--muted)]">
            {c.heading}
          </h2>
          <span className="font-mono-tabular text-xs text-[var(--ink)]">
            {unlockedCount}/{BADGES.length}
          </span>
        </div>

        {isOwner && (
          <button
            type="button"
            onClick={() => setOnlyUnlocked((v) => !v)}
            className={`font-mono-tabular text-[11px] transition ${
              onlyUnlocked
                ? 'text-[var(--ink)] underline underline-offset-4'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            {c.unlockedOnly} ({unlockedCount})
          </button>
        )}
      </div>

      {/* İnce Alt Çizgili Sütun Sekmeleri */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--line)] pb-2.5 font-mono-tabular text-[11px]">
        {PILLARS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => {
              setPillar(p);
              setExpanded(false);
            }}
            className={`transition ${
              pillar === p
                ? 'text-[var(--ink)] underline underline-offset-8'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            {PILLAR_LABELS[p][lang]}
          </button>
        ))}
      </div>

      {/* Swiss Grid (Eşit Yükseklikli, Temiz Çizgili) */}
      {visible.length === 0 ? (
        <p className="py-4 text-xs text-[var(--muted)]">{c.noneEarned}</p>
      ) : (
        <div className="grid gap-px border border-[var(--line)] bg-[var(--line)] sm:grid-cols-2">
          {visible.map(({ badge, unlocked, current, target }) => {
            const isPinned = pinnedBadges.includes(badge.id);
            const pct = Math.min(100, Math.round((current / Math.max(1, target)) * 100));

            return (
              <div
                key={badge.id}
                className={`flex flex-col justify-between bg-[var(--surface)] p-4 ${
                  unlocked ? '' : 'opacity-55'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center border font-mono-tabular text-[11px] ${
                        unlocked
                          ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                          : 'border-[var(--line-strong)] text-[var(--muted)]'
                      }`}
                    >
                      {badge.glyph}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--ink)]">
                        {badge.name[lang]}
                      </p>
                      <p className="mt-0.5 text-xs leading-snug text-[var(--muted)]">
                        {badge.desc[lang]}
                      </p>
                    </div>
                  </div>

                  {isOwner && unlocked && (
                    <button
                      type="button"
                      disabled={
                        busyId === badge.id ||
                        (!isPinned && pinnedBadges.length >= 3)
                      }
                      onClick={() => handlePin(badge.id)}
                      title={isPinned ? c.unpin : c.pin}
                      aria-label={isPinned ? c.unpin : c.pin}
                      className={`shrink-0 p-1 transition ${
                        isPinned
                          ? 'text-[var(--accent-pro)]'
                          : 'text-[var(--muted)]/60 hover:text-[var(--ink)]'
                      } disabled:opacity-25`}
                    >
                      <Pin
                        className={`h-3.5 w-3.5 stroke-[1.75] ${
                          isPinned ? 'fill-current' : ''
                        }`}
                      />
                    </button>
                  )}
                </div>

                {!unlocked && (
                  <div className="mt-3 flex items-center gap-2.5">
                    <div className="h-1 flex-1 bg-[var(--line)]">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full bg-[var(--muted)]"
                      />
                    </div>
                    <span className="shrink-0 font-mono-tabular text-[10px] text-[var(--muted)]">
                      {current}/{target}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {pillar === 'all' && filtered.length > 6 && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="font-mono-tabular text-xs text-[var(--muted)] underline underline-offset-4 hover:text-[var(--ink)]"
          >
            {expanded ? c.showLess : `${c.showAll} (${filtered.length})`}
          </button>
        </div>
      )}
    </section>
  );
}
