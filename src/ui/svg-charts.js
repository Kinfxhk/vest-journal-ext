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
export function renderDonutRing({
  label,
  percent,
  centerText,
  subText,
  strokeColor = 'var(--vjp-pos, #10b981)',
  trackColor = 'var(--vjp-ring-track, #161b26)',
}) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const r = 21;
  const c = 2 * Math.PI * r;
  const dash = ((clamped / 100) * c).toFixed(2);
  const gap = (c - Number(dash)).toFixed(2);

  return `
    <div class="vjp-ring-cell">
      <svg class="vjp-ring-svg" width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">
        <circle cx="26" cy="26" r="${r}" fill="none" stroke="${trackColor}" stroke-width="3.5" />
        <circle cx="26" cy="26" r="${r}" fill="none" stroke="${strokeColor}" stroke-width="3.5"
          stroke-linecap="round"
          stroke-dasharray="${dash} ${gap}"
          transform="rotate(-90 26 26)" />
        <text x="26" y="29.5" text-anchor="middle" fill="var(--vjp-text-strong, #f1f5f9)" font-size="11" font-weight="600"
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
    strokeColor: stats.winRate >= 50 ? 'var(--vjp-pos, #10b981)' : 'var(--vjp-warn, #f59e0b)',
  });

  const longRing = renderDonutRing({
    label: t(locale, 'statsLongWin'),
    percent: stats.longWinRate,
    centerText: `${stats.longWinRate.toFixed(0)}%`,
    subText: `${stats.longWins}/${stats.longTotal} LONG`,
    strokeColor: 'var(--vjp-accent, #3b82f6)',
  });

  const shortRing = renderDonutRing({
    label: t(locale, 'statsShortWin'),
    percent: stats.shortWinRate,
    centerText: `${stats.shortWinRate.toFixed(0)}%`,
    subText: `${stats.shortWins}/${stats.shortTotal} SHORT`,
    strokeColor: 'var(--vjp-muted, #7c879b)',
  });

  // Profit factor visual ring: ratio of avgWin / (avgWin + avgLoss)
  const avgSum = stats.avgWin + stats.avgLoss;
  const pfInfinite = !Number.isFinite(stats.profitFactor);
  const avgRatioPct = avgSum > 0 ? (stats.avgWin / avgSum) * 100 : 50;
  const pfRing = renderDonutRing({
    label: t(locale, 'statsProfitFactor'),
    percent: pfInfinite ? 100 : avgRatioPct,
    centerText: pfInfinite ? '∞' : stats.profitFactor.toFixed(2),
    subText: `+$${stats.avgWin.toFixed(0)} / -$${stats.avgLoss.toFixed(0)}`,
    strokeColor: pfInfinite || stats.profitFactor >= 1.5 ? 'var(--vjp-pos, #10b981)' : stats.profitFactor >= 1.0 ? 'var(--vjp-warn, #f59e0b)' : 'var(--vjp-neg, #ef4444)',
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
