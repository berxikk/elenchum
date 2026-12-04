'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useLanguage } from '@/components/LanguageProvider';

interface NotificationItem {
  id: string;
  type: 'jury_verdict' | 'proposal_approved' | 'proposal_rejected' | 'system';
  title: string;
  body: string | null;
  href: string | null;
  read_at: string | null;
  created_at: string;
}

const COPY = {
  en: {
    label: 'Notifications',
    empty: 'No notifications yet.',
    markAll: 'Mark all read',
  },
  tr: {
    label: 'Bildirimler',
    empty: 'Henüz bildirim yok.',
    markAll: 'Tümünü okundu say',
  },
  de: {
    label: 'Benachrichtigungen',
    empty: 'Noch keine Benachrichtigungen.',
    markAll: 'Alle gelesen',
  },
};

export function NotificationBell({ userId }: { userId: string }) {
  const { lang } = useLanguage();
  const c = COPY[lang] ?? COPY.en;
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = items.filter((n) => !n.read_at).length;

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();

    async function fetchNotifications() {
      const { data } = await supabase
        .from('notifications')
        .select('id, type, title, body, href, read_at, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(15);

      setItems((data as NotificationItem[]) || []);
      setLoaded(true);
    }

    fetchNotifications();
  }, [userId]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  async function markOneRead(id: string) {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read_at: n.read_at || new Date().toISOString() } : n))
    );
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id)
      .is('read_at', null);
  }

  async function markAllRead() {
    const nowIso = new Date().toISOString();
    setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at || nowIso })));
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    await supabase
      .from('notifications')
      .update({ read_at: nowIso })
      .eq('user_id', userId)
      .is('read_at', null);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={c.label}
        title={c.label}
        className="relative flex items-center justify-center p-1 text-[var(--muted)] transition hover:text-[var(--ink)]"
      >
        <Bell className="h-3.5 w-3.5 stroke-[1.75]" />
        {unreadCount > 0 && (
          <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-[var(--accent-con)]" />
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-40 mt-2 w-80 border border-[var(--line-strong)] bg-[var(--paper)] shadow-sm">
          <div className="flex items-center justify-between border-b border-[var(--line)] px-3.5 py-2.5">
            <span className="font-mono-tabular text-[11px] uppercase tracking-wider text-[var(--muted)]">
              {c.label}
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="text-[11px] text-[var(--muted)] underline underline-offset-4 hover:text-[var(--ink)]"
              >
                {c.markAll}
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[var(--line)]">
            {!loaded ? (
              <p className="px-3.5 py-6 text-xs text-[var(--muted)]">...</p>
            ) : items.length === 0 ? (
              <p className="px-3.5 py-6 text-xs text-[var(--muted)]">{c.empty}</p>
            ) : (
              items.map((n) => {
                const content = (
                  <div
                    className={`px-3.5 py-3 transition hover:bg-[var(--surface)] ${
                      !n.read_at ? 'bg-[var(--surface)]/55' : ''
                    }`}
                  >
                    <p className="text-xs font-medium leading-snug text-[var(--ink)]">
                      {n.title}
                    </p>
                    {n.body && (
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--muted)]">
                        {n.body}
                      </p>
                    )}
                  </div>
                );

                return n.href ? (
                  <Link
                    key={n.id}
                    href={n.href}
                    onClick={() => {
                      markOneRead(n.id);
                      setOpen(false);
                    }}
                    className="block"
                  >
                    {content}
                  </Link>
                ) : (
                  <div key={n.id} onClick={() => markOneRead(n.id)}>
                    {content}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
