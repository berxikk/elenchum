'use client';

import { useEffect, useState } from 'react';
import { pingExtension, type ExtensionStatus } from '@/lib/extension';
import { useLanguage } from '@/components/LanguageProvider';

interface ExtensionStatusCardProps {
  onStatusChange?: (status: ExtensionStatus) => void;
}

export function ExtensionStatusCard({ onStatusChange }: ExtensionStatusCardProps) {
  const { t } = useLanguage();
  const [status, setStatus] = useState<ExtensionStatus>({
    installed: false,
    locked: false,
  });
  const [checking, setChecking] = useState(true);
  const [showGuide, setShowGuide] = useState(false);
  const storeUrl = process.env.NEXT_PUBLIC_EXTENSION_STORE_URL?.trim() || '';

  async function checkNow() {
    setChecking(true);
    const res = await pingExtension();
    setStatus(res);
    onStatusChange?.(res);
    setChecking(false);
  }

  useEffect(() => {
    checkNow();
    const interval = setInterval(checkNow, 5000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="border-y border-[var(--line)] py-3.5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`h-2 w-2 rounded-full ${
              status.installed ? 'bg-[var(--accent-pro)]' : 'bg-[var(--accent-con)]'
            }`}
          />
          <span className="text-[var(--ink)]">
            {status.installed ? t.lobby.extActive : t.lobby.extMissing}
          </span>
          {status.installed && status.version && (
            <span className="font-mono-tabular text-xs text-[var(--muted)]">
              v{status.version}
            </span>
          )}
        </div>

        {!status.installed && (
          <div className="flex items-center gap-4 text-xs">
            {storeUrl ? (
              <a
                href={storeUrl}
                target="_blank"
                rel="noreferrer"
                className="border border-[var(--ink)] bg-[var(--ink)] px-2.5 py-1 text-[var(--paper)] transition hover:bg-transparent hover:text-[var(--ink)]"
              >
                {t.lobby.installGuide} ↗
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setShowGuide((v) => !v)}
                className="text-[var(--muted)] underline underline-offset-4 hover:text-[var(--ink)]"
              >
                {showGuide ? t.lobby.hide : t.lobby.installGuide}
              </button>
            )}
            <button
              type="button"
              onClick={checkNow}
              disabled={checking}
              className="text-[var(--ink)] underline underline-offset-4 disabled:opacity-40"
            >
              {checking ? t.lobby.checking : t.lobby.retry}
            </button>
          </div>
        )}
      </div>

      {!status.installed && showGuide && (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-xs text-[var(--muted)]">
          <li>
            <code className="font-mono-tabular text-[var(--ink)]">chrome://extensions</code>
          </li>
          <li>Developer Mode → Load unpacked</li>
          <li>
            <code className="font-mono-tabular text-[var(--ink)]">apps/extension</code>
          </li>
        </ol>
      )}
    </div>
  );
}
