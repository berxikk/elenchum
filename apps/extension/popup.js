const statusPill = document.getElementById('statusPill');
const statusDesc = document.getElementById('statusDesc');
const lockDetails = document.getElementById('lockDetails');
const popupTimer = document.getElementById('popupTimer');
const ruleCount = document.getElementById('ruleCount');
const blockedCount = document.getElementById('blockedCount');

function updatePopup() {
  chrome.runtime.sendMessage({ type: 'ANTIROT_PING' }, (res) => {
    if (!res || !res.ok) return;
    if (res.locked) {
      statusPill.textContent = 'Kilit Aktif';
      statusPill.className = 'pill locked';
      statusDesc.textContent =
        'Münazara aktif! Yapay zeka siteleri oturum bitene kadar engellendi.';
      lockDetails.classList.remove('hidden');
      ruleCount.textContent = String(res.ruleCount || 0);
      blockedCount.textContent = String(res.blockedCount || 0);

      if (res.endsAt) {
        const diffSec = Math.max(0, Math.floor((res.endsAt - Date.now()) / 1000));
        const mins = String(Math.floor(diffSec / 60)).padStart(2, '0');
        const secs = String(diffSec % 60).padStart(2, '0');
        popupTimer.textContent = `${mins}:${secs}`;
      }
    } else {
      statusPill.textContent = 'Hazır';
      statusPill.className = 'pill idle';
      statusDesc.textContent =
        'Aktif bir münazara yok. Eşleştiğinde yapay zeka siteleri otomatik kilitlenir.';
      lockDetails.classList.add('hidden');
    }
  });
}

updatePopup();
setInterval(updatePopup, 1000);
