'use client';

import { useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useLanguage } from '@/components/LanguageProvider';
import { containsProfanity } from '@/lib/profanity';
import type {
  Debate,
  DebateMessage,
  DebateSide,
  DebateSource,
} from '@/types/database';

interface DebateArenaProps {
  debate: Debate;
  mySide: DebateSide;
  myUserId: string;
  remainingSec: number;
  graceSec: number;
  notes: string;
  sources: DebateSource[];
  messages: DebateMessage[];
  opponentTyping: boolean;
  onTyping: () => void;
  onConcede: () => Promise<void>;
  onRequestExtension: () => Promise<void>;
}

const OT_COPY = {
  en: {
    finalTwo: 'Final 2 minutes',
    closingGrace: 'Time up — closing in',
    reqExt: '+2 min overtime',
    extRequested: '+2 min requested — waiting',
    acceptExt: 'Accept +2 min overtime',
    sourcesTab: 'Sources',
    noSources: 'No cited sources.',
    typing: 'Opponent is typing...',
  },
  tr: {
    finalTwo: 'Son 2 dakika',
    closingGrace: 'Süre doldu — kapanıyor',
    reqExt: '+2 dk ek süre iste',
    extRequested: '+2 dk istendi — rakip bekleniyor',
    acceptExt: '+2 dk ek süreyi onayla',
    sourcesTab: 'Kaynaklar',
    noSources: 'Eklenen kaynak yok.',
    typing: 'Rakip yazıyor...',
  },
  de: {
    finalTwo: 'Letzte 2 Minuten',
    closingGrace: 'Zeit abgelaufen — schließt in',
    reqExt: '+2 Min. Verlängerung',
    extRequested: '+2 Min. angefragt — warte',
    acceptExt: '+2 Min. annehmen',
    sourcesTab: 'Quellen',
    noSources: 'Keine Quellen angegeben.',
    typing: 'Gegner tippt...',
  },
};

export function DebateArena({
  debate,
  mySide,
  myUserId,
  remainingSec,
  graceSec,
  notes,
  sources,
  messages,
  opponentTyping,
  onTyping,
  onConcede,
  onRequestExtension,
}: DebateArenaProps) {
  const { lang, t } = useLanguage();
  const ot = OT_COPY[lang] ?? OT_COPY.en;

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<'notes' | 'sources'>('notes');
  const [pasteWarning, setPasteWarning] = useState(false);
  const [profanityWarning, setProfanityWarning] = useState(false);
  const [confirmingConcede, setConfirmingConcede] = useState(false);
  const [conceding, setConceding] = useState(false);
  const [requestingExt, setRequestingExt] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const isFinalTwoMin = remainingSec <= 120;
  const isClosingGrace = remainingSec === 0 && graceSec > 0;
  const canExtend = isFinalTwoMin && (debate.extensions_used ?? 0) < 2;
  const myExtReq =
    mySide === 'pro' ? debate.pro_ext_requested : debate.con_ext_requested;
  const oppExtReq =
    mySide === 'pro' ? debate.con_ext_requested : debate.pro_ext_requested;

  async function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    e.preventDefault();
    setPasteWarning(true);
    setTimeout(() => setPasteWarning(false), 3500);

    const supabase = createClient();
    await supabase.rpc('log_integrity_event', {
      p_debate_id: debate.id,
      p_event_type: 'paste_blocked',
      p_metadata: { length: e.clipboardData.getData('text').length },
    });
  }

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    if (containsProfanity(trimmed)) {
      setProfanityWarning(true);
      setTimeout(() => setProfanityWarning(false), 3500);
      return;
    }

    setSending(true);
    const supabase = createClient();
    const { error } = await supabase.from('debate_messages').insert({
      debate_id: debate.id,
      user_id: myUserId,
      side: mySide,
      body: trimmed,
    });

    if (!error) {
      setInput('');
      setProfanityWarning(false);
    } else if (error.message.includes('PROFANITY_BLOCKED')) {
      setProfanityWarning(true);
      setTimeout(() => setProfanityWarning(false), 3500);
    }
    setSending(false);
  }

  async function handleConfirmConcede() {
    setConceding(true);
    try {
      await onConcede();
      setConfirmingConcede(false);
    } finally {
      setConceding(false);
    }
  }

  async function handleExtensionClick() {
    setRequestingExt(true);
    try {
      await onRequestExtension();
    } finally {
      setRequestingExt(false);
    }
  }

  const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secs = String(remainingSec % 60).padStart(2, '0');

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {showSidebar && (
        <aside className="border-b border-[var(--line)] pb-6 lg:col-span-4 lg:border-b-0 lg:border-r lg:pr-6 lg:pb-0">
          <div className="mb-3 flex items-center justify-between text-xs text-[var(--muted)]">
            <div className="flex items-center gap-3 uppercase tracking-wider">
              <button
                type="button"
                onClick={() => setSidebarTab('notes')}
                className={
                  sidebarTab === 'notes'
                    ? 'text-[var(--ink)] underline underline-offset-4'
                    : 'hover:text-[var(--ink)]'
                }
              >
                {t.debate.notes}
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('sources')}
                className={
                  sidebarTab === 'sources'
                    ? 'text-[var(--ink)] underline underline-offset-4'
                    : 'hover:text-[var(--ink)]'
                }
              >
                {ot.sourcesTab} ({sources.length})
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowSidebar(false)}
              className="hover:text-[var(--ink)]"
            >
              {t.debate.hide}
            </button>
          </div>

          {sidebarTab === 'notes' ? (
            <div className="max-h-[460px] overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-[var(--muted)]">
              {notes.trim() || t.debate.noNotes}
            </div>
          ) : sources.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">{ot.noSources}</p>
          ) : (
            <ul className="max-h-[460px] divide-y divide-[var(--line)] overflow-y-auto text-xs">
              {sources.map((s) => (
                <li key={s.id} className="py-2.5">
                  <span
                    className={`font-mono-tabular text-[10px] uppercase ${
                      s.side === 'pro'
                        ? 'text-[var(--accent-pro)]'
                        : 'text-[var(--accent-con)]'
                    }`}
                  >
                    {s.side === 'pro' ? t.debate.pro : t.debate.con}
                  </span>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-0.5 block truncate text-[var(--ink)] underline underline-offset-2 hover:opacity-75"
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </aside>
      )}

      <section className={showSidebar ? 'lg:col-span-8' : 'lg:col-span-12'}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3 text-xs">
          <div className="flex items-center gap-4">
            {!showSidebar && (
              <button
                type="button"
                onClick={() => setShowSidebar(true)}
                className="text-[var(--muted)] underline underline-offset-4 hover:text-[var(--ink)]"
              >
                {t.debate.notes}
              </button>
            )}
            <span
              className={`font-mono-tabular text-sm font-medium ${
                isFinalTwoMin
                  ? 'font-bold text-[var(--accent-con)]'
                  : 'text-[var(--ink)]'
              }`}
            >
              {mins}:{secs}
            </span>
            {isClosingGrace ? (
              <span className="font-mono-tabular text-[11px] text-[var(--accent-con)]">
                {ot.closingGrace} {graceSec}s
              </span>
            ) : isFinalTwoMin ? (
              <span className="font-mono-tabular text-[11px] text-[var(--accent-con)]">
                {ot.finalTwo}
              </span>
            ) : null}
          </div>

          {!confirmingConcede ? (
            <button
              type="button"
              onClick={() => setConfirmingConcede(true)}
              className="text-[var(--accent-pro)] underline underline-offset-4 hover:opacity-75"
            >
              {t.debate.concedeBtn}
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-[var(--muted)]">{t.debate.concedeConfirm}</span>
              <button
                type="button"
                disabled={conceding}
                onClick={handleConfirmConcede}
                className="font-medium text-[var(--accent-pro)] underline underline-offset-4"
              >
                {conceding ? '...' : t.debate.yes}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingConcede(false)}
                className="text-[var(--muted)] hover:text-[var(--ink)]"
              >
                {t.debate.cancel}
              </button>
            </div>
          )}
        </div>

        {/* Son 2 Dakika Kırmızı Uyarı + Ek +2 Dakika Uzatma Çubuğu */}
        {canExtend && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border border-[var(--accent-con)] px-3.5 py-2 text-xs">
            <span className="text-[var(--accent-con)]">
              {isClosingGrace
                ? `${ot.closingGrace} ${graceSec}s`
                : ot.finalTwo}
            </span>
            <button
              type="button"
              disabled={myExtReq || requestingExt}
              onClick={handleExtensionClick}
              className="font-mono-tabular font-medium text-[var(--ink)] underline underline-offset-4 disabled:opacity-50"
            >
              {myExtReq
                ? ot.extRequested
                : oppExtReq
                ? ot.acceptExt
                : ot.reqExt}
            </button>
          </div>
        )}

        <div className="h-[430px] divide-y divide-[var(--line)] overflow-y-auto py-2">
          {messages.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-[var(--muted)]">
              {t.debate.started}
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.user_id === myUserId;
              return (
                <article key={msg.id} className="py-4">
                  <div className="mb-1.5 flex items-center gap-2 font-mono-tabular text-[11px] uppercase tracking-wider">
                    <span
                      className={
                        msg.side === 'pro'
                          ? 'text-[var(--accent-pro)]'
                          : 'text-[var(--accent-con)]'
                      }
                    >
                      {msg.side === 'pro' ? t.debate.pro : t.debate.con}
                    </span>
                    <span className="text-[var(--line-strong)]">/</span>
                    <span className="text-[var(--muted)]">
                      {isMine ? t.debate.you : t.debate.opponent}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink)]">
                    {msg.body}
                  </p>
                </article>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {pasteWarning && (
          <p className="py-2 text-xs text-[var(--accent-con)]">
            {t.debate.pasteBlocked}
          </p>
        )}

        {profanityWarning && (
          <p className="py-2 text-xs text-[var(--accent-con)]">
            {t.debate.profanityBlocked}
          </p>
        )}

        {opponentTyping && (
          <p className="py-1.5 font-mono-tabular text-[11px] text-[var(--muted)]">
            {ot.typing}
          </p>
        )}

        <form
          onSubmit={handleSend}
          className="flex items-end gap-3 border-t border-[var(--line)] pt-4"
        >
          <textarea
            rows={2}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (e.target.value.trim()) onTyping();
            }}
            onPaste={handlePaste}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            maxLength={2000}
            placeholder={t.debate.writePlaceholder}
            className="flex-1 resize-none border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="border border-[var(--ink)] bg-[var(--ink)] px-4 py-2 text-sm font-medium text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)] disabled:opacity-35"
          >
            {t.debate.send}
          </button>
        </form>
      </section>
    </div>
  );
}
