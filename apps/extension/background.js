// antirot — Manifest V3 Service Worker
// Aktif münazara süresince:
// 1. Tüm .ai uzantılı domainleri (*.ai)
// 2. Hostname'inde "chatbot", "chatgpt", "aichat", "chat-gpt", "gptchat" geçen tüm domainleri
// 3. ai-domains.json içindeki tüm yapay zeka servislerini
// declarativeNetRequest + açık sekme taraması ile tam olarak engeller.

const ALARM_NAME = 'antirot_unlock_debate';
const REGEX_RULE_OFFSET = 500;
const DOMAIN_RULE_OFFSET = 1000;

const REGEX_BLOCK_PATTERNS = [
  {
    id: REGEX_RULE_OFFSET + 1,
    label: '*.ai',
    // Herhangi bir .ai üst seviye alan adı (ör. claude.ai, perplexity.ai, x.ai, foo.bar.ai)
    regexFilter: '^https?://([a-z0-9-]+\\.)*[a-z0-9-]+\\.ai(:[0-9]+)?(/|\\?|$)',
    jsTest: (host) => host.endsWith('.ai'),
  },
  {
    id: REGEX_RULE_OFFSET + 2,
    label: '*chatbot*',
    // Hostname içinde "chatbot" geçen tüm domainler
    regexFilter: '^https?://[^/]*chatbot[^/]*',
    jsTest: (host) => host.includes('chatbot'),
  },
  {
    id: REGEX_RULE_OFFSET + 3,
    label: '*chatgpt* / *aichat*',
    // ChatGPT / AIChat klon ve ayna domainleri
    regexFilter: '^https?://[^/]*(chatgpt|aichat|chat-gpt|gptchat)[^/]*',
    jsTest: (host) =>
      host.includes('chatgpt') ||
      host.includes('aichat') ||
      host.includes('chat-gpt') ||
      host.includes('gptchat'),
  },
];

let cachedDomains = null;

async function getAiDomains() {
  if (cachedDomains) return cachedDomains;
  const url = chrome.runtime.getURL('ai-domains.json');
  const res = await fetch(url);
  cachedDomains = await res.json();
  return cachedDomains;
}

function matchBlockedHost(rawUrl, domains) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    // Yerel geliştirme ve kendi uygulamamızı asla engelleme
    if (host === 'localhost' || host === '127.0.0.1') {
      return null;
    }

    for (const pattern of REGEX_BLOCK_PATTERNS) {
      if (pattern.jsTest(host)) {
        return host;
      }
    }

    for (const domain of domains) {
      if (host === domain || host.endsWith(`.${domain}`)) {
        return host;
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function getLockState() {
  const data = await chrome.storage.local.get(['lockState']);
  return (
    data.lockState || {
      locked: false,
      debateId: null,
      endsAt: null,
      debateUrl: null,
      blockedCount: 0,
      ruleCount: 0,
    }
  );
}

async function enableDebateLock({ debateId, endsAt, debateUrl }) {
  const domains = await getAiDomains();
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existingRules.map((r) => r.id);

  const regexRules = REGEX_BLOCK_PATTERNS.map((p) => ({
    id: p.id,
    priority: 2,
    action: {
      type: 'redirect',
      redirect: {
        extensionPath: `/blocked.html?domain=${encodeURIComponent(p.label)}`,
      },
    },
    condition: {
      regexFilter: p.regexFilter,
      isUrlFilterCaseSensitive: false,
      resourceTypes: ['main_frame', 'sub_frame'],
    },
  }));

  const domainRules = domains.map((domain, idx) => ({
    id: DOMAIN_RULE_OFFSET + idx,
    priority: 1,
    action: {
      type: 'redirect',
      redirect: {
        extensionPath: `/blocked.html?domain=${encodeURIComponent(domain)}`,
      },
    },
    condition: {
      urlFilter: `||${domain}`,
      resourceTypes: ['main_frame', 'sub_frame'],
    },
  }));

  const addRules = [...regexRules, ...domainRules];

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules,
  });

  const safeEndsAt =
    typeof endsAt === 'number' && endsAt > Date.now()
      ? endsAt
      : Date.now() + 40 * 60 * 1000;

  const prev = await getLockState();
  const nextState = {
    locked: true,
    debateId,
    endsAt: safeEndsAt,
    debateUrl: debateUrl || prev.debateUrl || null,
    blockedCount: prev.debateId === debateId ? prev.blockedCount : 0,
    ruleCount: addRules.length,
  };

  await chrome.storage.local.set({ lockState: nextState });
  await chrome.alarms.clear(ALARM_NAME);
  await chrome.alarms.create(ALARM_NAME, { when: safeEndsAt });

  // Halihazırda açık olan .ai / *chatbot* / AI sekmelerini hemen yönlendir
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    if (!tab.id || !tab.url) continue;
    const blockedHost = matchBlockedHost(tab.url, domains);
    if (blockedHost) {
      chrome.tabs.update(tab.id, {
        url: chrome.runtime.getURL(
          `blocked.html?domain=${encodeURIComponent(blockedHost)}`
        ),
      });
    }
  }

  return nextState;
}

async function disableDebateLock() {
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existingRules.map((r) => r.id);

  if (removeRuleIds.length > 0) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds,
      addRules: [],
    });
  }

  await chrome.alarms.clear(ALARM_NAME);

  const nextState = {
    locked: false,
    debateId: null,
    endsAt: null,
    debateUrl: null,
    blockedCount: 0,
    ruleCount: 0,
  };

  await chrome.storage.local.set({ lockState: nextState });
  return nextState;
}

// Kilit aktifken SPA / yönlendirme kaçaklarına karşı ek sekme denetimi
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  if (!changeInfo.url) return;
  const state = await getLockState();
  if (!state.locked) return;
  if (state.endsAt && Date.now() >= state.endsAt) {
    await disableDebateLock();
    return;
  }

  const domains = await getAiDomains();
  const blockedHost = matchBlockedHost(changeInfo.url, domains);
  if (blockedHost) {
    chrome.tabs.update(tabId, {
      url: chrome.runtime.getURL(
        `blocked.html?domain=${encodeURIComponent(blockedHost)}`
      ),
    });
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_NAME) {
    await disableDebateLock();
  }
});

chrome.runtime.onStartup.addListener(async () => {
  const state = await getLockState();
  if (state.locked && state.endsAt && Date.now() >= state.endsAt) {
    await disableDebateLock();
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      if (message?.type === 'ANTIROT_PING') {
        const state = await getLockState();
        if (state.locked && state.endsAt && Date.now() >= state.endsAt) {
          const unlocked = await disableDebateLock();
          sendResponse({ ok: true, version: '1.1.0', ...unlocked });
          return;
        }
        sendResponse({ ok: true, version: '1.1.0', ...state });
        return;
      }

      if (message?.type === 'ANTIROT_START_LOCK') {
        const state = await enableDebateLock({
          debateId: message.debateId,
          endsAt: message.endsAt,
          debateUrl: message.debateUrl || sender?.tab?.url || null,
        });
        sendResponse({ ok: true, ...state });
        return;
      }

      if (message?.type === 'ANTIROT_STOP_LOCK') {
        const state = await disableDebateLock();
        sendResponse({ ok: true, ...state });
        return;
      }

      if (message?.type === 'ANTIROT_REPORT_BLOCKED') {
        const state = await getLockState();
        const updated = {
          ...state,
          blockedCount: (state.blockedCount || 0) + 1,
        };
        await chrome.storage.local.set({ lockState: updated });

        if (state.debateUrl) {
          const tabs = await chrome.tabs.query({});
          for (const t of tabs) {
            if (t.id && t.url && t.url.includes('/debate/')) {
              chrome.tabs
                .sendMessage(t.id, {
                  type: 'ANTIROT_AI_BLOCKED_EVENT',
                  domain: message.domain || 'unknown',
                  debateId: state.debateId,
                })
                .catch(() => {});
            }
          }
        }
        sendResponse({ ok: true, ...updated });
        return;
      }

      sendResponse({ ok: false, error: 'Bilinmeyen mesaj tipi' });
    } catch (err) {
      sendResponse({ ok: false, error: String(err) });
    }
  })();

  return true;
});
