// Circular SVG Donut / Ring % Charts & Symbol Performance Breakdown.
// Pure HTML/SVG string builders (zero external charting library).

import { t } from '../shared/i18n.js';
import { formatSignedUsd } from '../shared/journal-math.js';

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Render a single crisp SVG Donut Ring % card.
 */
export function renderDonutRing({ label, percent, centerText, subText, strokeColor = '#10b981', trackColor = '#1b2230' }) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const r = 27;
  const c = 2 * Math.PI * r;
  const dash = ((clamped / 100) * c).toFixed(2);
  const gap = (c - Number(dash)).toFixed(2);

  return `
    <div class="vjp-ring-cell">
      <svg class="vjp-ring-svg" width="68" height="68" viewBox="0 0 68 68" aria-hidden="true">
        <circle cx="34" cy="34" r="${r}" fill="none" stroke="${trackColor}" stroke-width="5.5" />
        <circle cx="34" cy="34" r="${r}" fill="none" stroke="${strokeColor}" stroke-width="5.5"
          stroke-linecap="round"
          stroke-dasharray="${dash} ${gap}"
          transform="rotate(-90 34 34)" />
        <text x="34" y="37.5" text-anchor="middle" fill="#e2e8f0" font-size="12.5" font-weight="600"
          font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${escapeHtml(centerText)}</text>
      </svg>
      <div class="vjp-ring-meta">
        <div class="vjp-ring-label">${escapeHtml(label)}</div>
        <div class="vjp-ring-sub">${escapeHtml(subText)}</div>
      </div>
    </div>
  `;
}

/**
 * Render the full top analytics strip:
 * 1. Overall Win Rate % ring
 * 2. Long Win Rate % ring
 * 3. Short Win Rate % ring
 * 4. Profit Factor / Avg Win vs Avg Loss ring
 * 5. Net PnL + Symbol performance mini-bars
 */
export function renderAnalyticsStrip(stats, locale = 'zh-HK') {
  const overallRing = renderDonutRing({
    label: t(locale, 'statsOverallWin'),
    percent: stats.winRate,
    centerText: `${stats.winRate.toFixed(0)}%`,
    subText: `${stats.wins}W / ${stats.losses}L (${stats.total})`,
    strokeColor: stats.winRate >= 50 ? '#10b981' : '#f59e0b',
  });

  const longRing = renderDonutRing({
    label: t(locale, 'statsLongWin'),
    percent: stats.longWinRate,
    centerText: `${stats.longWinRate.toFixed(0)}%`,
    subText: `${stats.longWins}/${stats.longTotal} LONG`,
    strokeColor: '#38bdf8',
  });

  const shortRing = renderDonutRing({
    label: t(locale, 'statsShortWin'),
    percent: stats.shortWinRate,
    centerText: `${stats.shortWinRate.toFixed(0)}%`,
    subText: `${stats.shortWins}/${stats.shortTotal} SHORT`,
    strokeColor: '#a78bfa',
  });

  // Profit factor visual ring: ratio of avgWin / (avgWin + avgLoss)
  const avgSum = stats.avgWin + stats.avgLoss;
  const avgRatioPct = avgSum > 0 ? (stats.avgWin / avgSum) * 100 : 50;
  const pfRing = renderDonutRing({
    label: t(locale, 'statsProfitFactor'),
    percent: avgRatioPct,
    centerText: stats.profitFactor.toFixed(2),
    subText: `+$${stats.avgWin.toFixed(0)} / -$${stats.avgLoss.toFixed(0)}`,
    strokeColor: stats.profitFactor >= 1.5 ? '#10b981' : stats.profitFactor >= 1.0 ? '#f59e0b' : '#f43f5e',
  });

  const maxAbsSym = Math.max(1, ...stats.symbolBreakdown.map((s) => Math.abs(s.netPnl)));
  const symRows = stats.symbolBreakdown
    .slice(0, 4)
    .map((s) => {
      const pct = Math.max(8, Math.round((Math.abs(s.netPnl) / maxAbsSym) * 100));
      const pos = s.netPnl >= 0;
      return `
        <div class="vjp-sym-row">
          <span class="vjp-sym-name">${escapeHtml(s.symbol.replace('-PERP', ''))}</span>
          <div class="vjp-sym-track">
            <div class="vjp-sym-fill ${pos ? 'is-pos' : 'is-neg'}" style="width:${pct}%"></div>
          </div>
          <span class="vjp-sym-val ${pos ? 'is-pos' : 'is-neg'}">${escapeHtml(formatSignedUsd(s.netPnl, 0))}</span>
        </div>
      `;
    })
    .join('');

  const netPos = stats.netPnl >= 0;
  return `
    <section class="vjp-analytics-strip" aria-label="Performance Statistics">
      ${overallRing}
      ${longRing}
      ${shortRing}
      ${pfRing}
      <div class="vjp-summary-cell">
        <div class="vjp-summary-head">
          <span class="vjp-ring-label">${escapeHtml(t(locale, 'statsNetPnl'))}</span>
          <span class="vjp-net-pnl ${netPos ? 'is-pos' : 'is-neg'}">${escapeHtml(formatSignedUsd(stats.netPnl))}</span>
        </div>
        <div class="vjp-sym-list">${symRows}</div>
      </div>
    </section>
  `;
}
