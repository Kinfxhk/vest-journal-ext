// Comprehensive unit + UI rendering + read-only compliance tests for Vest Journal Pro.
// Usage: node tests/run-tests.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ABOUT_CREDITS, DEFAULT_THEME, STORAGE_KEYS } from '../src/shared/constants.js';
import { t } from '../src/shared/i18n.js';
import { getThemeLabel, normalizeThemeId, THEME_IDS, THEMES } from '../src/shared/themes.js';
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
import { computeReplayGeometry, renderCandlestickReplaySvg } from '../src/shared/candlestick-replay.js';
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

test('vest-readonly-client: parses live Positions-History rows (snake_case, ISO dates, epoch seconds)', () => {
  const norm = normalizeVestPayload({
    positions: [
      {
        id: 'pos-1',
        symbol: 'BTC-PERP',
        side: 'buy',
        open_price: '97420.5',
        close_price: '98380',
        pnl: '959.5',
        size: '0.45',
        opened_at: '2026-12-08T02:15:00Z',
        closed_at: '2026-12-08T05:40:00Z',
        close_reason: 'user_requested',
      },
      {
        id: 'pos-2',
        symbol: 'ETH-PERP',
        side: 'sell',
        open_price: 3685,
        close_price: 3762.5,
        pnl: -310,
        size: 4,
        opened_at: 1_796_700_000,
        closed_at: 1_796_707_200,
      },
    ],
  });
  assert.equal(norm.length, 2);
  const btc = norm.find((r) => r.symbol === 'BTC-PERP');
  const eth = norm.find((r) => r.symbol === 'ETH-PERP');
  assert.equal(btc.side, 'LONG');
  assert.equal(btc.entryPrice, 97420.5);
  assert.equal(btc.exitPrice, 98380);
  assert.equal(btc.netPnl, 959.5);
  assert.ok(btc.exitTime > 1e12, 'ISO timestamps become epoch ms');
  assert.equal(eth.side, 'SHORT');
  assert.ok(eth.exitTime > 1e12, 'epoch seconds are upgraded to ms');
  assert.ok(norm[0].exitTime >= norm[1].exitTime, 'sorted newest first');
});

test('vest-readonly-client: skips partial fill rows instead of inventing trades', () => {
  const norm = normalizeVestPayload({
    items: [
      { id: 'ex1', symbol: 'NVDA-PERP', side: 'sell', price: 145.65, qty: '180', executed_at: '2026-12-08T09:30:00Z', realized_pnl: '-153' },
    ],
  });
  assert.equal(norm.length, 0, 'a single fill has no entry price, so it must not become a fake round-trip');
});

test('candlestick-replay: view zoom / pan changes the visible window and price scale', () => {
  const trade = DEMO_TRADES[0];
  const full = computeReplayGeometry(trade, null);
  assert.equal(full.start, 0);
  assert.equal(full.count, full.total);

  const zoomed = computeReplayGeometry(trade, { start: 4, count: 18 });
  assert.equal(zoomed.count, 18);
  assert.equal(zoomed.start, 4);

  const pannedUp = computeReplayGeometry(trade, { start: 4, count: 18, yPan: 0.4 });
  assert.ok(pannedUp.maxP > zoomed.maxP, 'positive yPan shifts the price window up');
  const zoomedIn = computeReplayGeometry(trade, { start: 4, count: 18, yZoom: 0.5 });
  assert.ok(zoomedIn.maxP - zoomedIn.minP < zoomed.maxP - zoomed.minP, 'yZoom < 1 tightens the price range');

  const svg = renderCandlestickReplaySvg(trade, { view: { start: 4, count: 18 } });
  const bodies = (svg.match(/<rect /g) || []).length;
  const svgFull = renderCandlestickReplaySvg(trade, {});
  assert.ok((svgFull.match(/<rect /g) || []).length > bodies, 'zoomed view draws fewer candle bodies');
});

test('journal-math: profit factor is Infinity with no losses and 0 with no profits', () => {
  const t = (i, pnl) => ({
    id: `pf-${i}`,
    symbol: 'BTC-PERP',
    side: 'LONG',
    entryTime: 1_796_700_000_000 + i * 60_000,
    exitTime: 1_796_703_600_000 + i * 60_000,
    entryPrice: 97000,
    exitPrice: 97000 + pnl,
    size: 1,
    netPnl: pnl,
    dateStr: '2026-12-08',
  });

  const winOnly = computeJournalStats([t(1, 500), t(2, 250)]);
  assert.equal(winOnly.profitFactor, Infinity, 'all-win sample must be infinite, never a fabricated cap');
  assert.equal(winOnly.losses, 0);

  const lossOnly = computeJournalStats([t(1, -400)]);
  assert.equal(lossOnly.profitFactor, 0);

  const mixed = computeJournalStats([t(1, 500), t(2, -250)]);
  assert.ok(Number.isFinite(mixed.profitFactor));
  assert.equal(mixed.profitFactor, 2);

  const html = renderAnalyticsStrip(winOnly, 'zh-HK');
  assert.ok(html.includes('∞'), 'the profit-factor ring prints the infinity glyph');
  assert.equal(html.includes('9.99'), false, 'no fake cap anywhere in the rendered strip');
});

test('compliance: manifest & page bridge are 100% read-only with minimal permissions', () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8'));
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.equal(manifest.host_permissions ?? null, null, 'no host permissions may be declared');
  assert.deepEqual(
    manifest.web_accessible_resources.map((w) => w.resources).flat(),
    ['src/content/vest-page-bridge.js'],
    'only the page bridge is web-accessible'
  );
  const bridge = readFileSync(join(ROOT, 'src/content/vest-page-bridge.js'), 'utf8');
  assert.equal(/['"](POST|PUT|DELETE)['"]/.test(bridge), false);
  // The wrapper must only observe GET responses; anything else would be a write path.
  assert.ok(/method === 'GET'/.test(bridge), 'fetch wrapper gates on GET');
  assert.ok(/__vjpMethod === 'GET'/.test(bridge), 'XHR wrapper gates on GET');
  assert.equal(/\.json\(\)\s*\.then/.test(bridge), false, 'response bodies are size-capped before parsing');
});

test('content script is a self-contained classic bundle (no runtime module fetch)', () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8'));
  const entry = manifest.content_scripts[0].js;
  assert.deepEqual(entry, ['src/content/main.bundle.js'], 'content script must be the bundle, not a loader');

  const bundle = readFileSync(join(ROOT, 'src/content/main.bundle.js'), 'utf8');
  // Chrome blocks import() of extension modules from content scripts, which
  // silently killed the whole UI; the bundle must not fetch modules at runtime.
  const getUrlUses = bundle.match(/chrome\.runtime\.getURL\s*\([^)]*\)/g) ?? [];
  assert.ok(
    getUrlUses.every((u) => u.includes('vest-page-bridge.js')),
    'chrome.runtime.getURL may only reference the web-accessible bridge'
  );
  assert.equal(/\bimport\s*\(/.test(bundle), false, 'bundle must not use dynamic import()');
  assert.ok(/__def\(/.test(bundle), 'bundle uses the module factory registry');
  assert.ok(bundle.includes('mountVestJournalApp'), 'bundle carries the UI entry point');
});

test('themes: 8 curated themes with bilingual labels, zero emojis, CSS tokens & persistence key', () => {
  const expectedIds = [
    'terminal-slate',
    'liquid-glass',
    'liquid-glass-light',
    'obsidian-oled',
    'bloomberg-amber',
    'nordic-frost',
    'paper-light',
    'emerald-quant',
  ];
  assert.deepEqual(THEME_IDS, expectedIds);
  assert.equal(THEMES.length, 8);
  assert.equal(DEFAULT_THEME, 'terminal-slate');
  assert.equal(STORAGE_KEYS.theme, 'vjp_theme');
  assert.equal(normalizeThemeId('liquid-glass'), 'liquid-glass');
  assert.equal(normalizeThemeId('unknown-theme'), 'terminal-slate');

  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  const css = readFileSync(join(ROOT, 'src/ui/styles.css'), 'utf8');
  for (const th of THEMES) {
    const zh = getThemeLabel(th.id, 'zh-HK');
    const en = getThemeLabel(th.id, 'en');
    assert.ok(zh.length > 0 && en.length > 0);
    assert.equal(emojiRe.test(zh), false, `emoji in zh label for ${th.id}`);
    assert.equal(emojiRe.test(en), false, `emoji in en label for ${th.id}`);
    assert.ok(css.includes(`[data-vjp-theme="${th.id}"]`), `missing CSS theme rule for ${th.id}`);
  }
  assert.ok(css.includes('backdrop-filter: var(--vjp-dialog-blur)'));
  assert.ok(css.includes('blur(28px) saturate(185%)'));

  // Verify SVG charts & replay use theme CSS custom properties
  const svg = renderCandlestickReplaySvg(DEMO_TRADES[0], { locale: 'zh-HK' });
  assert.ok(svg.includes('var(--vjp-grid'), 'replay SVG grid must use CSS var');
  assert.ok(svg.includes('var(--vjp-muted'), 'replay SVG labels must use CSS var');
  const ring = renderDonutRing({ label: 'Win', percent: 70, centerText: '70%', subText: '7/10' });
  assert.ok(ring.includes('var(--vjp-text-strong'), 'donut ring text must use CSS var');

  // Verify Dynamic Island includes theme picker trigger
  const stats = computeJournalStats(DEMO_TRADES, DEMO_REFERENCE_DATE);
  const island = renderDynamicIslandHtml({ stats, locale: 'zh-HK', nowMs: DEMO_REFERENCE_NOW_MS, theme: 'liquid-glass' });
  assert.ok(island.includes('vjp-island-theme-popover') && island.includes('is-glass'));

  // Verify persistence helpers exist in vest-readonly-client.js
  const clientSrc = readFileSync(join(ROOT, 'src/content/vest-readonly-client.js'), 'utf8');
  assert.ok(clientSrc.includes('saveLocalTheme') && clientSrc.includes('STORAGE_KEYS.theme'));
});

console.log(`\nAll ${passed} tests passed (100%).`);
