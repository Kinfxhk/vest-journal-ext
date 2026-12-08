import { formatCountdownCompact, getNextRedFolder } from '../shared/market-calendar.js';

const rfEl = document.getElementById('rf-next');
const next = getNextRedFolder(Date.now());
if (rfEl) {
  rfEl.textContent = next ? `${next.short} ${formatCountdownCompact(next.msUntil)}` : 'None';
}

document.getElementById('open-vest')?.addEventListener('click', () => {
  chrome.tabs.create({ url: 'https://next.vestmarkets.com/' });
});
