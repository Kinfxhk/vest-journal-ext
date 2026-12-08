// Comprehensive unit + UI rendering + read-only compliance tests for Vest Journal Pro.
// Usage: node tests/run-tests.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ABOUT_CREDITS } from '../src/shared/constants.js';
import { t } from '../src/shared/i18n.js';
import {
  formatCountdownCompact,
  getHolidayForDate,
  getNextRedFolder,
  getRedFoldersForDate,
  parseHktEpochMs,
} from '../src/shared/market-calendar.js';
import {
  computeJournalStats,
  filterTrades,
  formatHoldDuration,
  formatPrice,
  formatSignedUsd,
} from '../src/shared/journal-math.js';
import { DEMO_REFERENCE_DATE, DEMO_REFERENCE_NOW_MS, DEMO_TRADES, generateTradeCandles } from '../src/shared/demo-data.js';
import { renderCandlestickReplaySvg } from '../src/shared/candlestick-replay.js';
import { renderAnalyticsStrip, renderDonutRing } from '../src/ui/svg-charts.js';
import { renderPnlCalendar } from '../src/ui/pnl-calendar.js';
import { renderTradeTableShell } from '../src/ui/trade-table.js';
import { renderDynamicIslandHtml } from '../src/ui/dynamic-island.js';
import { normalizeVestPayload } from '../src/content/vest-readonly-client.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let passed = 0;

function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log('Running Vest Journal Pro test suite...');

test('constants: static KINFX credits present without mutation hooks', () => {
  assert.equal(ABOUT_CREDITS.code, 'KINFX');
  assert.equal(ABOUT_CREDITS.referralUrl, 'https://next.vestmarkets.com/r/kinfx');
  assert.ok(ABOUT_CREDITS.tiers.includes('Eval 10%'));
});

test('i18n: zh-HK default & en fallback contain zero emojis', () => {
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const loc of ['zh-HK', 'en']) {
    for (const k of ['appTitle', 'islandExpand', 'statsOverallWin', 'calTitle', 'replayTitle', 'tableTitle']) {
      const val = t(loc, k);
      assert.ok(val && val !== k, `missing translation ${loc}.${k}`);
      assert.equal(emojiRe.test(val), false, `emoji found in ${loc}.${k}`);
    }
  }
});

test('market-calendar: 2026-2027 US holidays, early closes & Red Folders', () => {
  const thanksgiving = getHolidayForDate('2026-11-26');
  assert.equal(thanksgiving?.type, 'holiday');
  const earlyClose = getHolidayForDate('2026-12-24');
  assert.equal(earlyClose?.type, 'early_close');
  const hol2027 = getHolidayForDate('2027-07-05');
  assert.equal(hol2027?.type, 'holiday');

  const nfp = getRedFoldersForDate('2026-12-04');
  assert.equal(nfp.length, 1);
  assert.equal(nfp[0].short, 'NFP');

  const next = getNextRedFolder(DEMO_REFERENCE_NOW_MS);
  assert.ok(next, 'expected upcoming Red Folder from Dec 8 2026');
  assert.equal(next.short, 'CPI');
  assert.equal(next.date, '2026-12-10');
  assert.match(formatCountdownCompact(next.msUntil), /^\d+d \d{2}h$/);
  assert.equal(formatCountdownCompact(-60_000), 'LIVE');
  assert.ok(parseHktEpochMs('2026-12-10', '21:30') > DEMO_REFERENCE_NOW_MS);
});

test('journal-math: stats, win rates, profit factor, symbol breakdown & dailyMap', () => {
  const stats = computeJournalStats(DEMO_TRADES, DEMO_REFERENCE_DATE);
  assert.equal(stats.total, 14);
  assert.equal(stats.wins, 10);
  assert.equal(stats.losses, 4);
  assert.ok(Math.abs(stats.winRate - (10 / 14) * 100) < 0.01);
  assert.ok(stats.longTotal > 0 && stats.shortTotal > 0);
  assert.ok(stats.profitFactor > 2.0);
  assert.equal(stats.symbolBreakdown.length, 4);
  assert.ok(stats.dailyMap['2026-12-08']);
  assert.equal(stats.todayTrades, 3);
});

test('journal-math: filtering by symbol, side, outcome, date & query', () => {
  assert.equal(filterTrades(DEMO_TRADES, { symbol: 'BTC-PERP' }).length, 5);
  assert.equal(filterTrades(DEMO_TRADES, { side: 'SHORT' }).length, 6);
  assert.equal(filterTrades(DEMO_TRADES, { outcome: 'LOSS' }).length, 4);
  assert.equal(filterTrades(DEMO_TRADES, { date: '2026-12-04' }).length, 3);
  assert.equal(filterTrades(DEMO_TRADES, { query: 'NFP' }).length, 2);
});

test('journal-math: formatting helpers', () => {
  assert.equal(formatSignedUsd(431.78), '+$431.78');
  assert.equal(formatSignedUsd(-153), '-$153.00');
  assert.equal(formatPrice(97420.5), '97,420.5');
  assert.equal(formatHoldDuration(0, 135 * 60_000), '2h 15m');
});

test('candlestick-replay: generates anchored candles & SVG with Entry/Exit + connecting line + Red Folder', () => {
  const nfpTrade = DEMO_TRADES.find((tr) => tr.id === 'vj-105');
  assert.ok(nfpTrade);
  const { candles, entryBarIndex, exitBarIndex } = generateTradeCandles(nfpTrade);
  assert.equal(candles.length, 42);
  assert.ok(candles[entryBarIndex].low <= nfpTrade.entryPrice && candles[entryBarIndex].high >= nfpTrade.entryPrice);
  assert.ok(candles[exitBarIndex].low <= nfpTrade.exitPrice && candles[exitBarIndex].high >= nfpTrade.exitPrice);

  const svg = renderCandlestickReplaySvg(nfpTrade, { locale: 'zh-HK' });
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('入場'));
  assert.ok(svg.includes('出場'));
  assert.ok(svg.includes('stroke-width="3"')); // bold connecting line
  assert.ok(svg.includes('NFP 21:30')); // Red Folder vertical marker
});

test('ui components: SVG rings, PnL Calendar, Trade Table & Dynamic Island render cleanly', () => {
  const stats = computeJournalStats(DEMO_TRADES, DEMO_REFERENCE_DATE);
  const ring = renderDonutRing({ label: 'Test', percent: 75, centerText: '75%', subText: '3/4' });
  assert.ok(ring.includes('stroke-dasharray'));

  const strip = renderAnalyticsStrip(stats, 'zh-HK');
  assert.ok(strip.includes('總勝率') && strip.includes('做多勝率') && strip.includes('做空勝率'));

  const cal = renderPnlCalendar({ year: 2026, month: 11, dailyMap: stats.dailyMap, locale: 'zh-HK' });
  assert.ok(cal.includes('CPI') && cal.includes('FOMC') && cal.includes('HOL'));

  const table = renderTradeTableShell(DEMO_TRADES, { symbols: ['BTC-PERP'], locale: 'zh-HK' });
  assert.ok(table.includes('aria-sort="descending"') && table.includes('vj-101'));

  const island = renderDynamicIslandHtml({ stats, locale: 'zh-HK', nowMs: DEMO_REFERENCE_NOW_MS, isDemo: true });
  assert.ok(island.includes('CPI 2d 05h') && island.includes('展開日誌'));
});

test('vest-readonly-client: normalizes Vest v3 payload safely', () => {
  const norm = normalizeVestPayload({
    positions: [
      { id: 'p1', symbol: 'ETH-PERP', side: 'LONG', entryPrice: 3500, exitPrice: 3620, entryTime: 1000, exitTime: 5000, size: 2, realizedPnl: 240 },
    ],
  });
  assert.equal(norm.length, 1);
  assert.equal(norm[0].symbol, 'ETH-PERP');
  assert.equal(norm[0].netPnl, 240);
});

test('compliance: manifest & page bridge are 100% read-only with minimal permissions', () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8'));
  assert.deepEqual(manifest.permissions, ['storage']);
  const bridge = readFileSync(join(ROOT, 'src/content/vest-page-bridge.js'), 'utf8');
  assert.equal(/['"](POST|PUT|DELETE)['"]/.test(bridge), false);
});

console.log(`\nAll ${passed} tests passed (100%).`);
