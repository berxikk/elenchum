const params = new URLSearchParams(window.location.search);
const domain = params.get('domain') || 'Yapay zeka sitesi';
document.getElementById('domainName').textContent = domain;

const countdownEl = document.getElementById('countdown');
const returnBtn = document.getElementById('returnBtn');

let endsAt = null;
let debateUrl = null;

// Engelleme olayını background'a bildir
chrome.runtime.sendMessage(
  { type: 'ANTIROT_REPORT_BLOCKED', domain },
  (res) => {
    if (res && res.ok) {
      endsAt = res.endsAt;
      debateUrl = res.debateUrl;
      renderTimer();
    }
  }
);

function renderTimer() {
  if (!endsAt) {
    countdownEl.textContent = '--:--';
    return;
  }
  const diffSec = Math.max(0, Math.floor((endsAt - Date.now()) / 1000));
  const mins = String(Math.floor(diffSec / 60)).padStart(2, '0');
  const secs = String(diffSec % 60).padStart(2, '0');
  countdownEl.textContent = `${mins}:${secs}`;
}

setInterval(renderTimer, 1000);

returnBtn.addEventListener('click', () => {
  if (debateUrl) {
    window.location.href = debateUrl;
  } else {
    window.location.href = 'https://elenchum.com/lobby';
  }
});
