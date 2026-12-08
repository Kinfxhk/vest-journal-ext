// Dynamic Island Dashboard (靈動島懸浮狀態列)
// Top-docked compact floating pill: Today's PnL, Win Rate %, Trade Count, Next Red Folder countdown, 1-click Expand Journal.
// Zero trading/order buttons.

import { t } from '../shared/i18n.js';
import { formatSignedUsd } from '../shared/journal-math.js';
import { formatCountdownCompact, getNextRedFolder } from '../shared/market-calendar.js';

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderDynamicIslandHtml({ stats, locale = 'zh-HK', nowMs = Date.now(), isDemo = false }) {
  const nextRf = getNextRedFolder(nowMs);
  const rfText = nextRf
    ? `${nextRf.short} ${formatCountdownCompact(nextRf.msUntil)}`
    : t(locale, 'islandNoRf');
  const rfDanger = nextRf && nextRf.msUntil <= 30 * 60_000;
  const pnlPos = stats.todayPnl >= 0;

  return `
    <div class="vjp-island-inner">
      <div class="vjp-island-brand">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M2.5 11.5L6.5 7.5L9.5 9.5L13.5 4.5" stroke="#10b981" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="2.5" cy="11.5" r="1.5" fill="#38bdf8"/>
          <circle cx="13.5" cy="4.5" r="1.5" fill="#f59e0b"/>
        </svg>
        <span class="vjp-island-name">VJP</span>
        <span class="vjp-island-ro">${escapeHtml(isDemo ? t(locale, 'demoBadge') : t(locale, 'readOnlyBadge'))}</span>
      </div>
      <div class="vjp-island-sep"></div>
      <div class="vjp-island-metric">
        <span class="vjp-island-k">${escapeHtml(t(locale, 'islandTodayPnl'))}</span>
        <span class="vjp-island-v ${pnlPos ? 'is-pos' : 'is-neg'}">${escapeHtml(formatSignedUsd(stats.todayPnl))}</span>
      </div>
      <div class="vjp-island-sep"></div>
      <div class="vjp-island-metric">
        <span class="vjp-island-k">${escapeHtml(t(locale, 'islandWinRate'))}</span>
        <span class="vjp-island-v">${stats.winRate.toFixed(1)}%</span>
      </div>
      <div class="vjp-island-sep"></div>
      <div class="vjp-island-metric">
        <span class="vjp-island-k">${escapeHtml(t(locale, 'islandTrades'))}</span>
        <span class="vjp-island-v">${stats.total}</span>
      </div>
      <div class="vjp-island-sep"></div>
      <div class="vjp-island-metric ${rfDanger ? 'is-rf-alert' : ''}" title="${nextRf ? escapeHtml(locale === 'en' ? nextRf.name_en : nextRf.name_zh) : ''}">
        <span class="vjp-island-k">${escapeHtml(t(locale, 'islandNextRf'))}</span>
        <span class="vjp-island-v is-rf">${escapeHtml(rfText)}</span>
      </div>
      <button type="button" class="vjp-island-expand" data-vjp-expand>
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M2 5.5V2H5.5M10.5 2H14V5.5M14 10.5V14H10.5M5.5 14H2V10.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span>${escapeHtml(t(locale, 'islandExpand'))}</span>
      </button>
    </div>
  `;
}
