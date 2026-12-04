// AntiRot Guard Tarayıcı Uzantısı <-> Web Uygulaması Haberleşme Katmanı

const SOURCE_WEB = 'ANTIROT_WEB';
const SOURCE_EXT = 'ANTIROT_EXT';

export interface ExtensionStatus {
  installed: boolean;
  locked: boolean;
  version?: string;
  debateId?: string | null;
  endsAt?: number | null;
  ruleCount?: number;
  blockedCount?: number;
}

function sendExtensionMessage<T = Record<string, unknown>>(
  type: string,
  payload?: Record<string, unknown>,
  timeoutMs = 1500
): Promise<(T & { ok: boolean; error?: string }) | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);

  return new Promise((resolve) => {
    const requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const timer = window.setTimeout(() => {
      window.removeEventListener('message', onMessage);
      resolve(null);
    }, timeoutMs);

    function onMessage(event: MessageEvent) {
      if (event.source !== window) return;
      const data = event.data;
      if (
        !data ||
        data.source !== SOURCE_EXT ||
        data.requestId !== requestId
      ) {
        return;
      }
      window.clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      resolve(data.payload ?? null);
    }

    window.addEventListener('message', onMessage);
    window.postMessage(
      {
        source: SOURCE_WEB,
        requestId,
        type,
        payload,
      },
      window.location.origin
    );
  });
}

export async function pingExtension(): Promise<ExtensionStatus> {
  const res = await sendExtensionMessage<ExtensionStatus>('ANTIROT_PING');
  if (!res || !res.ok) {
    return { installed: false, locked: false };
  }
  return {
    installed: true,
    locked: Boolean(res.locked),
    version: res.version,
    debateId: res.debateId ?? null,
    endsAt: res.endsAt ?? null,
    ruleCount: res.ruleCount ?? 0,
    blockedCount: res.blockedCount ?? 0,
  };
}

export async function startDebateExtensionLock(params: {
  debateId: string;
  endsAt: number;
  debateUrl: string;
}): Promise<ExtensionStatus> {
  const res = await sendExtensionMessage<ExtensionStatus>(
    'ANTIROT_START_LOCK',
    params,
    2500
  );
  if (!res || !res.ok) {
    return { installed: false, locked: false };
  }
  return {
    installed: true,
    locked: Boolean(res.locked),
    debateId: res.debateId ?? null,
    endsAt: res.endsAt ?? null,
    ruleCount: res.ruleCount ?? 0,
    blockedCount: res.blockedCount ?? 0,
  };
}

export async function stopDebateExtensionLock(): Promise<void> {
  await sendExtensionMessage('ANTIROT_STOP_LOCK', {}, 2000);
}

export function onExtensionAiBlocked(
  handler: (payload: { domain: string; debateId: string | null }) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  function listener(event: MessageEvent) {
    if (event.source !== window) return;
    const data = event.data;
    if (data?.source === SOURCE_EXT && data?.type === 'ANTIROT_AI_BLOCKED_EVENT') {
      handler(data.payload);
    }
  }

  window.addEventListener('message', listener);
  return () => window.removeEventListener('message', listener);
}
