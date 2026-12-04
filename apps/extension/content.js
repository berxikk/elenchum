// AntiRot Guard — Content Script Köprüsü
// Web uygulaması (window.postMessage) <-> Uzantı Service Worker (chrome.runtime)

const SOURCE_WEB = 'ANTIROT_WEB';
const SOURCE_EXT = 'ANTIROT_EXT';

// Sayfa yüklendiğinde uzantının varlığını web uygulamasına duyur
window.postMessage(
  {
    source: SOURCE_EXT,
    type: 'ANTIROT_EXT_READY',
    version: '1.0.0',
  },
  window.location.origin
);

// Web uygulamasından gelen komutları Service Worker'a ilet
function handleWindowMessage(event) {
  if (event.source !== window) return;
  const data = event.data;
  if (!data || data.source !== SOURCE_WEB) return;

  const { requestId, type, payload } = data;

  const reply = (res) => {
    window.postMessage(
      {
        source: SOURCE_EXT,
        requestId,
        type: `${type}_RESPONSE`,
        payload: res,
      },
      window.location.origin
    );
  };

  if (!chrome.runtime?.id) {
    window.removeEventListener('message', handleWindowMessage);
    reply({ ok: false, error: 'extension_context_invalidated' });
    return;
  }

  try {
    chrome.runtime.sendMessage({ type, ...(payload || {}) }, (response) => {
      const lastError = chrome.runtime?.lastError;
      reply(lastError ? { ok: false, error: lastError.message } : response);
    });
  } catch (err) {
    window.removeEventListener('message', handleWindowMessage);
    reply({
      ok: false,
      error: err instanceof Error ? err.message : 'extension_context_invalidated',
    });
  }
}

window.addEventListener('message', handleWindowMessage);

// Service Worker'dan gelen olayları (ör. AI sitesi engellendi) web sayfasına ilet
if (chrome.runtime?.id) {
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === 'ANTIROT_AI_BLOCKED_EVENT') {
      window.postMessage(
        {
          source: SOURCE_EXT,
          type: 'ANTIROT_AI_BLOCKED_EVENT',
          payload: {
            domain: message.domain,
            debateId: message.debateId,
          },
        },
        window.location.origin
      );
    }
  });
}
