// Pure SVG Candlestick Trade Replay renderer.
// Renders zoomed-in candlesticks around [entryTime - buffer, exitTime + buffer] with:
// - Vivid Entry Badge & vertical dashed marker
// - Vivid Exit Badge & vertical dashed marker
// - Bold connecting line directly from (entryTime, entryPrice) to (exitTime, exitPrice)
// - Translucent PnL zone shading + Red Folder vertical event marker if applicable.

import { generateTradeCandles } from './demo-data.js';
import { formatHktDateTime, formatPrice, formatSignedUsd, toHktDateStr } from './journal-math.js';
import { getRedFoldersForDate, parseHktEpochMs } from './market-calendar.js';

function escapeXml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Build an SVG string for the selected trade's Candlestick Replay chart. */
export function renderCandlestickReplaySvg(trade, { width = 840, height = 340, locale = 'zh-HK' } = {}) {
  if (!trade) return '';

  const { candles, entryBarIndex, exitBarIndex } = generateTradeCandles(trade);
  const pad = { top: 38, right: 88, bottom: 34, left: 32 };
  const plotW = Math.max(200, width - pad.left - pad.right);
  const plotH = Math.max(160, height - pad.top - pad.bottom);

  let minP = Infinity;
  let maxP = -Infinity;
  for (const c of candles) {
    if (c.low < minP) minP = c.low;
    if (c.high > maxP) maxP = c.high;
  }
  minP = Math.min(minP, trade.entryPrice, trade.exitPrice);
  maxP = Math.max(maxP, trade.entryPrice, trade.exitPrice);
  const span = Math.max(1e-6, maxP - minP);
  minP -= span * 0.2;
  maxP += span * 0.22;

  const xForIdx = (i) => pad.left + ((i + 0.5) / candles.length) * plotW;
  const yForPrice = (p) => pad.top + ((maxP - p) / (maxP - minP)) * plotH;

  const isWin = Number(trade.netPnl) >= 0;
  const lineColor = isWin ? 'var(--vjp-pos, #10b981)' : 'var(--vjp-neg, #ef4444)';
  const zoneFill = isWin ? 'var(--vjp-zone-pos, rgba(16, 185, 129, 0.08))' : 'var(--vjp-zone-neg, rgba(239, 68, 68, 0.08))';
  const entryColor = 'var(--vjp-accent, #3b82f6)';
  const exitColor = isWin ? 'var(--vjp-pos, #10b981)' : 'var(--vjp-neg, #ef4444)';

  const parts = [];
  parts.push(
    `<svg class="vjp-replay-svg" viewBox="0 0 ${width} ${height}" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${escapeXml(trade.symbol)} ${escapeXml(trade.side)} replay">`
  );

  // Grid lines + right price axis labels (theme-aware CSS custom properties)
  const gridRows = 5;
  for (let r = 0; r <= gridRows; r += 1) {
    const p = minP + ((maxP - minP) * r) / gridRows;
    const y = yForPrice(p).toFixed(1);
    parts.push(`<line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="var(--vjp-grid, #151a24)" stroke-width="1" />`);
    parts.push(
      `<text x="${width - pad.right + 10}" y="${Number(y) + 3.5}" fill="var(--vjp-muted, #7c879b)" font-size="10.5" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${escapeXml(formatPrice(p))}</text>`
    );
  }

  // Entry & Exit coordinates
  const ex = xForIdx(entryBarIndex);
  const ey = yForPrice(trade.entryPrice);
  const xx = xForIdx(exitBarIndex);
  const xy = yForPrice(trade.exitPrice);

  // Translucent PnL Zone Shading between Entry and Exit
  const zoneTop = Math.min(ey, xy);
  const zoneH = Math.max(4, Math.abs(xy - ey));
  parts.push(
    `<rect x="${ex.toFixed(1)}" y="${zoneTop.toFixed(1)}" width="${Math.max(4, xx - ex).toFixed(1)}" height="${zoneH.toFixed(1)}" fill="${zoneFill}" />`
  );

  // Check if a Red Folder event falls within the candle window
  const minTime = candles[0].time;
  const maxTime = candles[candles.length - 1].time;
  const tradeDate = toHktDateStr(trade.entryTime);
  const rfEvents = getRedFoldersForDate(tradeDate).filter((ev) => {
    const ms = ev.startMs ?? parseHktEpochMs(ev.date, ev.time);
    return ms !== null && ms >= minTime && ms <= maxTime;
  });

  for (const ev of rfEvents) {
    const ratio = (ev.startMs - minTime) / Math.max(1, maxTime - minTime);
    const rx = (pad.left + ratio * plotW).toFixed(1);
    parts.push(`<line x1="${rx}" y1="${pad.top - 6}" x2="${rx}" y2="${pad.top + plotH}" stroke="var(--vjp-neg, #ef4444)" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.85" />`);
    const rfLabel = `${ev.short} ${ev.time}`;
    parts.push(
      `<rect x="${Number(rx) - 34}" y="${pad.top - 24}" width="68" height="17" rx="3" fill="var(--vjp-rf-pill-solid, #2a1215)" stroke="var(--vjp-neg, #ef4444)" stroke-width="1" />`,
      `<text x="${rx}" y="${pad.top - 12}" text-anchor="middle" fill="var(--vjp-rf-pill-text, #fca5a5)" font-size="9.5" font-weight="600" font-family="ui-monospace, monospace">${escapeXml(rfLabel)}</text>`
    );
  }

  // Candlesticks
  const candleW = Math.max(3.5, Math.min(11, (plotW / candles.length) * 0.62));
  for (let i = 0; i < candles.length; i += 1) {
    const c = candles[i];
    const cx = xForIdx(i);
    const bull = c.close >= c.open;
    const fill = bull ? 'var(--vjp-pos, #10b981)' : 'var(--vjp-neg, #ef4444)';
    const yHigh = yForPrice(c.high);
    const yLow = yForPrice(c.low);
    const yOpen = yForPrice(c.open);
    const yClose = yForPrice(c.close);
    const bodyTop = Math.min(yOpen, yClose);
    const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));
    const opacity = i < entryBarIndex || i > exitBarIndex ? '0.58' : '0.95';

    parts.push(
      `<line x1="${cx.toFixed(1)}" y1="${yHigh.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${yLow.toFixed(1)}" stroke="${fill}" stroke-width="1.3" opacity="${opacity}" />`,
      `<rect x="${(cx - candleW / 2).toFixed(1)}" y="${bodyTop.toFixed(1)}" width="${candleW.toFixed(1)}" height="${bodyH.toFixed(1)}" fill="${fill}" rx="0.8" opacity="${opacity}" />`
    );
  }

  // Vertical dashed markers for Entry and Exit
  parts.push(
    `<line x1="${ex.toFixed(1)}" y1="${pad.top}" x2="${ex.toFixed(1)}" y2="${pad.top + plotH}" stroke="${entryColor}" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.8" />`,
    `<line x1="${xx.toFixed(1)}" y1="${pad.top}" x2="${xx.toFixed(1)}" y2="${pad.top + plotH}" stroke="${exitColor}" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.8" />`
  );

  // Horizontal dashed price guides
  parts.push(
    `<line x1="${ex.toFixed(1)}" y1="${ey.toFixed(1)}" x2="${width - pad.right}" y2="${ey.toFixed(1)}" stroke="${entryColor}" stroke-width="1" stroke-dasharray="2 3" opacity="0.45" />`,
    `<line x1="${xx.toFixed(1)}" y1="${xy.toFixed(1)}" x2="${width - pad.right}" y2="${xy.toFixed(1)}" stroke="${exitColor}" stroke-width="1" stroke-dasharray="2 3" opacity="0.45" />`
  );

  // BOLD CONNECTING LINE from (entryTime, entryPrice) to (exitTime, exitPrice)
  parts.push(
    `<line x1="${ex.toFixed(1)}" y1="${ey.toFixed(1)}" x2="${xx.toFixed(1)}" y2="${xy.toFixed(1)}" stroke="${lineColor}" stroke-width="3" stroke-linecap="round" />`,
    `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="5" fill="var(--vjp-chart-node-fill, #0b0e14)" stroke="${entryColor}" stroke-width="2.5" />`,
    `<circle cx="${xx.toFixed(1)}" cy="${xy.toFixed(1)}" r="5" fill="var(--vjp-chart-node-fill, #0b0e14)" stroke="${exitColor}" stroke-width="2.5" />`
  );

  // Entry & Exit callout badges
  const entryTag = locale === 'en' ? 'ENTRY' : '入場';
  const exitTag = locale === 'en' ? 'EXIT' : '出場';
  const entryLabel = `${entryTag} ${formatPrice(trade.entryPrice)}`;
  const exitLabel = `${exitTag} ${formatPrice(trade.exitPrice)} (${formatSignedUsd(trade.netPnl)})`;

  const entryPillW = Math.max(96, entryLabel.length * 6.5 + 16);
  const exitPillW = Math.max(128, exitLabel.length * 6.5 + 16);

  const entryPillX = Math.max(pad.left, Math.min(width - pad.right - entryPillW, ex - entryPillW / 2));
  const entryPillY = ey > pad.top + 34 ? ey - 30 : ey + 12;

  const exitPillX = Math.max(pad.left, Math.min(width - pad.right - exitPillW, xx - exitPillW / 2));
  const exitPillY = xy > pad.top + 34 ? xy - 30 : xy + 12;

  parts.push(
    `<rect x="${entryPillX.toFixed(1)}" y="${entryPillY.toFixed(1)}" width="${entryPillW}" height="19" rx="3" fill="var(--vjp-pill-bg, #10141c)" stroke="${entryColor}" stroke-width="1" />`,
    `<text x="${(entryPillX + entryPillW / 2).toFixed(1)}" y="${(entryPillY + 13).toFixed(1)}" text-anchor="middle" fill="var(--vjp-text-strong, #e2e8f0)" font-size="10" font-weight="600" font-family="ui-monospace, monospace">${escapeXml(entryLabel)}</text>`,
    `<rect x="${exitPillX.toFixed(1)}" y="${exitPillY.toFixed(1)}" width="${exitPillW}" height="19" rx="3" fill="${isWin ? 'var(--vjp-exit-win-bg, #0d221b)' : 'var(--vjp-exit-loss-bg, #251215)'}" stroke="${exitColor}" stroke-width="1" />`,
    `<text x="${(exitPillX + exitPillW / 2).toFixed(1)}" y="${(exitPillY + 13).toFixed(1)}" text-anchor="middle" fill="${isWin ? 'var(--vjp-exit-win-text, #f1f5f9)' : 'var(--vjp-exit-loss-text, #f1f5f9)'}" font-size="10" font-weight="600" font-family="ui-monospace, monospace">${escapeXml(exitLabel)}</text>`
  );

  // Bottom time axis labels
  const timeIdxs = [0, entryBarIndex, exitBarIndex, candles.length - 1];
  const seenX = [];
  for (const idx of timeIdxs) {
    const tx = xForIdx(idx);
    if (seenX.some((px) => Math.abs(px - tx) < 82)) continue;
    seenX.push(tx);
    const label = formatHktDateTime(candles[idx].time).slice(6); // HH:mm
    parts.push(
      `<text x="${tx.toFixed(1)}" y="${height - 10}" text-anchor="middle" fill="var(--vjp-muted, #64748b)" font-size="10.5" font-family="ui-monospace, monospace">${escapeXml(label)}</text>`
    );
  }

  parts.push('</svg>');
  return parts.join('');
}
