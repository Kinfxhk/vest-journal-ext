// Comprehensive unit + UI rendering + read-only compliance tests for Vest Journal Pro.
// Usage: node tests/run-tests.mjs
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ABOUT_CREDITS, DEFAULT_THEME, EXT_VERSION, STORAGE_KEYS } from '../src/shared/constants.js';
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
  getPnlClass,
  getPnlPolarity,
} from '../src/shared/journal-math.js';
import { DEMO_REFERENCE_DATE, DEMO_REFERENCE_NOW_MS, DEMO_TRADES, generateTradeCandles } from '../src/shared/demo-data.js';
import { computeReplayGeometry, renderCandlestickReplaySvg } from '../src/shared/candlestick-replay.js';
import { renderAnalyticsStrip, renderDonutRing } from '../src/ui/svg-charts.js';
import { renderPnlCalendar } from '../src/ui/pnl-calendar.js';
import { renderTradeTableShell } from '../src/ui/trade-table.js';
import { renderDynamicIslandHtml } from '../src/ui/dynamic-island.js';
import { renderLocaleToggleHtml, renderRefreshButtonHtml } from '../src/ui/journal-modal.js';
import {
  getTradeKey,
  isIgnoredVestUrl,
  loadLocalJournalState,
  mergeTrades,
  normalizeVestPayload,
  requestTradeHistoryRefresh,
  sanitizeCachedTrades,
  saveLocalNote,
  saveLocalCachedTrades,
} from '../src/content/vest-readonly-client.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const queue = [];

function test(name, fn) {
  queue.push([name, fn]);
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

test('v1.0.4 regression — language toggle UX: segmented 繁中 / EN highlights active locale', () => {
  const zhHtml = renderLocaleToggleHtml('zh-HK');
  assert.ok(zhHtml.includes('data-set-locale="zh-HK"') && zhHtml.includes('data-set-locale="en"'));
  assert.match(zhHtml, /vjp-lang-opt is-active" data-set-locale="zh-HK" aria-pressed="true">繁中</);
  assert.match(zhHtml, /vjp-lang-opt " data-set-locale="en" aria-pressed="false">EN</);

  const enHtml = renderLocaleToggleHtml('en');
  assert.match(enHtml, /vjp-lang-opt " data-set-locale="zh-HK" aria-pressed="false">繁中</);
  assert.match(enHtml, /vjp-lang-opt is-active" data-set-locale="en" aria-pressed="true">EN</);
});

test('v1.0.4 regression — strict closed-trade filtering, endpoint guard, zero-price & fallback PnL', () => {
  // Open-position / open-order endpoints are ignored
  assert.equal(isIgnoredVestUrl('https://api-gateway.hz.vestmarkets.com/v3/positions/opened'), true);
  assert.equal(isIgnoredVestUrl('https://api-gateway.hz.vestmarkets.com/v3/opened-orders'), true);
  assert.equal(isIgnoredVestUrl('https://api-gateway.hz.vestmarkets.com/v3/orders/open?symbol=BTC-PERP'), true);
  assert.equal(isIgnoredVestUrl('https://api-gateway.hz.vestmarkets.com/v3/open-positions'), true);
  assert.equal(isIgnoredVestUrl('https://api-gateway.hz.vestmarkets.com/v3/positions/history'), false);
  assert.equal(isIgnoredVestUrl('https://api-gateway.hz.vestmarkets.com/v3/positions/closed'), false);

  const openPayload = {
    positions: [
      { id: 'op1', symbol: 'BTC-PERP', side: 'LONG', entryPrice: 97000, exitPrice: 97500, entryTime: 1000, exitTime: 2000, size: 1, realizedPnl: 500 },
    ],
  };
  assert.equal(
    normalizeVestPayload(openPayload, { url: 'https://api-gateway.hz.vestmarkets.com/v3/positions/opened' }).length,
    0,
    'open-positions endpoint must never produce closed trades'
  );

  // Reject zero/negative prices, OPEN status, and updatedAt-only timestamps
  const mixed = normalizeVestPayload({
    positions: [
      { id: 'bad-zero-exit', symbol: 'BTC-PERP', side: 'LONG', entryPrice: 97000, exitPrice: 0, entryTime: 1000, exitTime: 2000, size: 1 },
      { id: 'bad-zero-entry', symbol: 'BTC-PERP', side: 'LONG', entryPrice: 0, exitPrice: 97000, entryTime: 1000, exitTime: 2000, size: 1 },
      { id: 'bad-open-status', symbol: 'ETH-PERP', side: 'LONG', status: 'OPEN', entryPrice: 3500, exitPrice: 3600, entryTime: 1000, exitTime: 2000, size: 1 },
      { id: 'bad-is-open', symbol: 'ETH-PERP', side: 'LONG', isOpen: true, entryPrice: 3500, exitPrice: 3600, entryTime: 1000, exitTime: 2000, size: 1 },
      { id: 'bad-updated-only', symbol: 'SOL-PERP', side: 'LONG', entryPrice: 200, exitPrice: 210, opened_at: 1000, updated_at: 2000, size: 5 },
      // Genuine closed trades missing realizedPnl -> fallback PnL calculation
      { id: 'good-long-fallback', symbol: 'BTC-PERP', side: 'LONG', status: 'CLOSED', entryPrice: 97000, exitPrice: 97500, entryTime: 1_796_700_000_000, exitTime: 1_796_703_600_000, size: 0.5 },
      { id: 'good-short-fallback', symbol: 'ETH-PERP', side: 'SHORT', status: 'CLOSED', entryPrice: 3600, exitPrice: 3500, entryTime: 1_796_700_000_000, exitTime: 1_796_707_200_000, size: 2 },
    ],
  });
  assert.equal(mixed.length, 2);
  const longTr = mixed.find((r) => r.id === 'good-long-fallback');
  const shortTr = mixed.find((r) => r.id === 'good-short-fallback');
  assert.equal(longTr.netPnl, 250, 'LONG fallback PnL = (97500 - 97000) * 0.5');
  assert.equal(shortTr.netPnl, 200, 'SHORT fallback PnL = (3500 - 3600) * 2 * -1');
});

test('v1.0.4 regression — consistent breakeven (pnl === 0) semantics across math, table, calendar & replay', () => {
  assert.equal(formatSignedUsd(0), '$0.00');
  assert.equal(getPnlPolarity(0), 'flat');
  assert.equal(getPnlClass(0), 'is-flat');
  assert.equal(getPnlClass(10), 'is-pos');
  assert.equal(getPnlClass(-10), 'is-neg');

  const beTrade = {
    id: 'be-1',
    symbol: 'BTC-PERP',
    side: 'LONG',
    entryTime: 1_796_700_000_000,
    exitTime: 1_796_703_600_000,
    entryPrice: 97000,
    exitPrice: 97000,
    size: 1,
    netPnl: 0,
    dateStr: '2026-12-08',
  };
  const stats = computeJournalStats([beTrade], '2026-12-08');
  assert.equal(stats.wins, 0);
  assert.equal(stats.losses, 0);
  assert.equal(stats.breakevens, 1);
  assert.equal(stats.winRate, 0);

  const table = renderTradeTableShell([beTrade], { symbols: ['BTC-PERP'], locale: 'en' });
  assert.ok(table.includes('is-flat') && table.includes('$0.00'));

  const cal = renderPnlCalendar({ year: 2026, month: 11, dailyMap: stats.dailyMap, locale: 'en' });
  assert.ok(cal.includes('vjp-cal-pnl is-flat'));

  const svg = renderCandlestickReplaySvg(beTrade, { locale: 'en' });
  assert.ok(svg.includes('stroke="var(--vjp-muted, #7c879b)"'), 'breakeven replay line must use neutral muted color');
});

async function attachStorageWorker() {
  let listener;
  globalThis.chrome.runtime = {
    id: 'test-extension',
    onMessage: { addListener(fn) { listener = fn; } },
    sendMessage: (msg) => new Promise((resolve) => {
      assert.equal(listener(structuredClone(msg), { id: 'test-extension' }, resolve), true);
    }),
  };
  await import('../src/background.js?test=' + passed);
}

test('storage worker keeps disjoint trade batches and concurrent notes, then recovers from write errors', async () => {
  const prevChrome = globalThis.chrome;
  const store = {};
  let fail = false;
  globalThis.chrome = { storage: { local: {
    async get() { return structuredClone(store); },
    async set(patch) {
      if (fail) throw new Error('quota');
      Object.assign(store, structuredClone(patch));
    },
  } } };
  try {
    await attachStorageWorker();
    const [one, two] = DEMO_TRADES;
    await Promise.all([
      saveLocalCachedTrades([one]), saveLocalCachedTrades([two]),
      saveLocalNote(one.id, { note: 'one' }), saveLocalNote(two.id, { note: 'two' }),
    ]);
    await saveLocalCachedTrades([{ ...one, netPnl: 123 }]);
    const state = await loadLocalJournalState();
    assert.equal(state.cachedTrades.length, 2);
    assert.equal(state.cachedTrades.find((r) => r.id === one.id).netPnl, 123);
    assert.equal(state.notesMap[one.id].note, 'one');
    assert.equal(state.notesMap[two.id].note, 'two');
    fail = true;
    await assert.rejects(saveLocalNote(one.id, { note: 'failed' }), /NOTE_SAVE_FAILED/);
    fail = false;
    await saveLocalNote(two.id, { note: 'retry' });
    assert.equal(store[STORAGE_KEYS.notes][one.id].note, 'one');
    assert.equal(store[STORAGE_KEYS.notes][two.id].note, 'retry');
  } finally {
    globalThis.chrome = prevChrome;
  }
});

test('v1.0.4 regression — upsert merge preserves prior history & sanitizes corrupted cache on load', async () => {
  const existing = [
    { id: 't1', symbol: 'BTC-PERP', side: 'LONG', entryTime: 1_796_700_000_000, exitTime: 1_796_701_000_000, entryPrice: 96000, exitPrice: 96500, size: 1, netPnl: 500, note: 'good setup', tags: ['A+'] },
    { id: 'corrupt-1', symbol: 'ETH-PERP', side: 'LONG', entryTime: 1_796_700_000_000, exitTime: 1_796_702_000_000, entryPrice: 3500, exitPrice: 0, size: 1, netPnl: 0 },
  ];
  const incoming = [
    { id: 't1', symbol: 'BTC-PERP', side: 'LONG', entryTime: 1_796_700_000_000, exitTime: 1_796_701_000_000, entryPrice: 96000, exitPrice: 96500, size: 1, netPnl: 505 },
    { id: 't2', symbol: 'SOL-PERP', side: 'SHORT', entryTime: 1_796_703_000_000, exitTime: 1_796_704_000_000, entryPrice: 220, exitPrice: 210, size: 10, netPnl: 100 },
  ];

  assert.equal(sanitizeCachedTrades(existing).length, 1, 'corrupted zero-exitPrice row must be stripped');
  const merged = mergeTrades(existing, incoming);
  assert.equal(merged.length, 2, 'upsert merge keeps prior t1 and adds t2 without wiping history');
  assert.equal(merged[0].id, 't2', 'sorted newest first');
  assert.equal(merged[1].id, 't1');
  assert.equal(merged[1].netPnl, 505, 'matching trade updated with fresher fields');
  assert.equal(merged[1].note, 'good setup', 'existing local note preserved on upsert');
  assert.deepEqual(merged[1].tags, ['A+'], 'existing local tags preserved on upsert');
  assert.ok(getTradeKey({ id: 'BTC-PERP-100', symbol: 'BTC-PERP', side: 'LONG', entryTime: 50, exitTime: 100 }).startsWith('sig:'));

  // Verify loadLocalJournalState persists cleaned cache back to chrome.storage.local
  const store = {
    [STORAGE_KEYS.cachedTrades]: existing,
  };
  const prevChrome = globalThis.chrome;
  let setCalls = 0;
  globalThis.chrome = {
    storage: {
      local: {
        async get(keys) {
          const out = {};
          for (const k of keys) out[k] = store[k];
          return out;
        },
        async set(patch) {
          setCalls += 1;
          Object.assign(store, patch);
        },
      },
    },
  };
  try {
    await attachStorageWorker();
    const loaded = await loadLocalJournalState();
    assert.equal(loaded.cachedTrades.length, 1);
    assert.equal(loaded.cachedTrades[0].id, 't1');
    assert.equal(setCalls, 1, 'sanitized cache must be persisted back to storage on startup');
    assert.equal(store[STORAGE_KEYS.cachedTrades].length, 1);
  } finally {
    globalThis.chrome = prevChrome;
  }
});

test('v1.0.4 regression — 1-click read-only Refresh button, i18n & bridge flow', async () => {
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const loc of ['zh-HK', 'en']) {
    for (const k of ['refreshBtn', 'refreshing', 'refreshUpToDate', 'refreshSynced', 'refreshNoEndpoint', 'refreshFailed']) {
      const val = t(loc, k);
      assert.ok(val && val !== k, `missing refresh translation ${loc}.${k}`);
      assert.equal(emojiRe.test(val), false, `emoji found in ${loc}.${k}`);
    }
  }

  const idleZh = renderRefreshButtonHtml('zh-HK', false);
  assert.ok(idleZh.includes('data-refresh-trades') && idleZh.includes('刷新紀錄') && !idleZh.includes('is-spinning'));
  const spinEn = renderRefreshButtonHtml('en', true);
  assert.ok(spinEn.includes('is-spinning') && spinEn.includes('disabled') && spinEn.includes('aria-busy="true"') && spinEn.includes('Refreshing...'));

  const bridgeSrc = readFileSync(join(ROOT, 'src/content/vest-page-bridge.js'), 'utf8');
  assert.ok(bridgeSrc.includes("msg.type === 'refresh-trades'"), 'bridge listens for refresh-trades');
  assert.ok(bridgeSrc.includes('refreshInFlight'), 'bridge guards against concurrent refresh spam');
  assert.ok(bridgeSrc.includes("method: 'GET'"), 'bridge refresh uses explicit read-only GET');

  // Security regressions (auditor P0 & P1 blockers)
  // (a) Bridge must never capture/store/replay Authorization, Cookie, or Proxy-Authorization headers
  assert.equal(bridgeSrc.includes('setRequestHeader'), false, 'bridge must not hook XHR setRequestHeader');
  assert.equal(bridgeSrc.includes('extractHeaders'), false, 'bridge must not extract request headers');
  assert.equal(/headers\s*:/i.test(bridgeSrc), false, 'bridge refresh must not attach custom headers');

  // (b) Fail-closed refresh: redirect: 'error' + validate res.url with isCandidateUrl(res.url)
  assert.ok(bridgeSrc.includes("redirect: 'error'"), "bridge refresh must pass redirect: 'error'");
  assert.ok(bridgeSrc.includes("credentials: 'include'"), "bridge refresh must rely on browser credentials: 'include'");
  assert.ok(bridgeSrc.includes('isCandidateUrl(res.url)'), 'bridge refresh must validate res.url before reading JSON');

  // (c) Outbound vjp:from-page events must NOT echo inbound command token/nonce
  const emitBlock = bridgeSrc.slice(
    bridgeSrc.indexOf('function emitToContent'),
    bridgeSrc.indexOf('function findTvChart')
  );
  assert.equal(emitBlock.includes('cmdToken'), false, 'emitToContent must not echo inbound cmdToken');
  assert.equal(emitBlock.includes('nonce'), false, 'emitToContent must not echo inbound nonce');
  assert.ok(bridgeSrc.includes('msg.token !== cmdToken'), 'inbound vjp:to-page commands must verify dedicated cmdToken');

  // (d) PRIVACY.md & docs accurately reflect v1.0.4 behavior
  const privacyMd = readFileSync(join(ROOT, 'PRIVACY.md'), 'utf8');
  assert.ok(privacyMd.includes('1.0.4'), 'PRIVACY.md must apply to v1.0.4');
  assert.ok(privacyMd.includes("redirect: 'error'"), 'PRIVACY.md must document fail-closed refresh GET');
  assert.ok(privacyMd.includes("credentials: 'include'"), 'PRIVACY.md must document credentials: include');
  assert.equal(privacyMd.includes('never issues its own network requests'), false, 'PRIVACY.md must not contradict 1-click refresh');

  const noBridge = await requestTradeHistoryRefresh();
  assert.equal(noBridge.ok, false);
  assert.equal(noBridge.reason, 'bridge_unavailable');
});

test('v1.0.4 version consistency across manifest.json, package.json & constants.js', () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8'));
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.equal(manifest.version, '1.0.4');
  assert.equal(pkg.version, '1.0.4');
  assert.equal(EXT_VERSION, '1.0.4');
});

test('live Today PnL rolls over at HKT midnight and demo dates remain explicit', () => {
  const now = Date.now;
  const before = Date.parse('2026-12-31T15:59:59.999Z');
  const trades = [{ exitTime: before, netPnl: 55, side: 'LONG', symbol: 'BTC' }];
  try {
    Date.now = () => before;
    assert.equal(computeJournalStats(trades).todayPnl, 55);
    Date.now = () => before + 1;
    const stats = computeJournalStats(trades);
    assert.equal(stats.todayDate, '2027-01-01');
    assert.equal(stats.todayPnl, 0);
    assert.equal(stats.todayTrades, 0);
    assert.equal(stats.netPnl, 55);
    assert.equal(computeJournalStats(trades, '2026-12-31').todayPnl, 55);
  } finally {
    Date.now = now;
  }
});

test('closed fills respect position side, net PnL and unknown size', () => {
  const row = { symbol: 'ETH', entry_px: 100, exit_px: 110, closed_at: 1_800_000_000, qty: 2 };
  const [long] = normalizeVestPayload([{ ...row, side: 'sell', positionSide: 'LONG', realizedPnl: ' ' }]);
  assert.equal(long.side, 'LONG');
  assert.equal(long.netPnl, 20);
  const [short] = normalizeVestPayload([{ ...row, side: 'buy', position: { side: 'SHORT' } }]);
  assert.equal(short.netPnl, -20);
  const [net] = normalizeVestPayload([{ ...row, qty: null, net_pnl: 0, realizedPnl: 1 }]);
  assert.equal(net.netPnl, 0);
  assert.equal(net.size, null);
  assert.equal(sanitizeCachedTrades([net])[0].size, null);
  assert.equal(normalizeVestPayload([{ ...row, qty: null, netPnl: ' ' }]).length, 0);
});

test('distinct closes survive shared instrument IDs, simultaneous exits and cache reloads', () => {
  const row = {
    instrument: { id: 'ETH-market', symbol: 'ETH' },
    entry_px: 100, exit_px: 110, opened_at: 1_799_999_000, closed_at: 1_800_000_000, qty: 2,
  };
  const sameMarket = normalizeVestPayload([{ ...row, positionId: 'p1' }, { ...row, positionId: 'p2' }]);
  assert.deepEqual(sameMarket.map((tr) => tr.id), ['p1', 'p2']);
  const longId = 'a'.repeat(64);
  assert.equal(mergeTrades([], [{ ...row, id: longId + '1' }, { ...row, id: longId + '2' }]).length, 2);
  const trades = normalizeVestPayload([row, row, { ...row, side: 'SHORT' }, { ...row, opened_at: 1_799_999_500 }]);
  assert.equal(new Set(trades.map((tr) => tr.id)).size, 3);
  const legacy = { ...trades[0], id: 'ETH-' + trades[0].exitTime, note: 'old' };
  const saved = mergeTrades([legacy], trades);
  assert.equal(saved.length, 3);
  assert.equal(saved.find((tr) => tr.id === legacy.id).note, 'old');
  assert.deepEqual(mergeTrades(saved, trades), saved);
});

test('legacy instrument IDs upgrade once without sharing the saved note across positions', async () => {
  const row = {
    instrument: { id: 'ETH-market', symbol: 'ETH' }, positionId: 'p1', side: 'LONG',
    entry_px: 100, exit_px: 110, opened_at: 1_799_999_000, closed_at: 1_800_000_000, qty: 2,
  };
  const fresh = normalizeVestPayload([{ ...row, positionId: 'p2', opened_at: row.opened_at + 5 }, row]);
  const legacy = {
    id: 'ETH-market', symbol: 'ETH', side: 'LONG', entryTime: row.opened_at * 1000,
    exitTime: row.closed_at * 1000, entryPrice: 100, exitPrice: 110, size: 2, netPnl: 10, tags: ['old'],
  };
  const store = {
    [STORAGE_KEYS.cachedTrades]: [legacy],
    [STORAGE_KEYS.notes]: { [legacy.id]: { note: 'keep this note' } },
  };
  const prevChrome = globalThis.chrome;
  globalThis.chrome = { storage: { local: {
    async get() { return structuredClone(store); },
    async set(patch) { Object.assign(store, structuredClone(patch)); },
  } } };
  try {
    await attachStorageWorker();
    await saveLocalCachedTrades(fresh);
    const { cachedTrades, notesMap } = await loadLocalJournalState();
    assert.equal(cachedTrades.length, 2);
    const upgraded = cachedTrades.find(tr => getTradeKey(tr) === 'id:p1');
    assert.equal(upgraded.netPnl, 20);
    assert.deepEqual(upgraded.tags, ['old']);
    assert.equal(notesMap[upgraded.id].note, 'keep this note');
    assert.equal(notesMap[cachedTrades.find(tr => tr.id === 'p2').id], undefined);
    assert.deepEqual(mergeTrades(cachedTrades, fresh), cachedTrades);
    assert.deepEqual(mergeTrades([legacy], cachedTrades), cachedTrades, 'refresh from an upgraded tab');
    const repaired = mergeTrades([legacy, ...fresh], fresh);
    assert.deepEqual(new Set(repaired), new Set(cachedTrades), 'repair an already duplicated cache');
    const updated = mergeTrades(cachedTrades, [{ ...row, positionId: 'p1', exit_px: 111 }]);
    assert.equal(updated.length, 2);
    assert.equal(updated.find(tr => tr.id === legacy.id).netPnl, 22);
  } finally {
    globalThis.chrome = prevChrome;
  }

  const noPosition = normalizeVestPayload([{ ...row, positionId: undefined }]);
  const migrated = mergeTrades([legacy], noPosition);
  assert.equal(migrated.length, 1);
  assert.equal(migrated[0].id, legacy.id);
  assert.equal(getTradeKey(migrated[0]), getTradeKey(noPosition[0]));
  assert.deepEqual(mergeTrades(migrated, noPosition), migrated);
  const simultaneous = mergeTrades([legacy], [{ ...row, positionId: 'p2', side: 'SHORT' }, row]);
  assert.equal(simultaneous.length, 2);
  assert.equal(getTradeKey(simultaneous.find(tr => tr.id === legacy.id)), 'id:p1');
});

test('a corrected closing side replaces only the matching legacy synthetic trade', () => {
  const row = {
    symbol: 'ETH', entry_px: 100, exit_px: 110, opened_at: 1_799_999_000,
    closed_at: 1_800_000_000, qty: 2, side: 'SELL', positionSide: 'LONG',
  };
  const [fresh] = normalizeVestPayload([row]);
  const legacy = {
    id: 'ETH-' + fresh.exitTime, symbol: 'ETH', side: 'SHORT', entryTime: fresh.entryTime,
    exitTime: fresh.exitTime, entryPrice: 100, exitPrice: 110, size: 2, netPnl: -20, note: 'old',
  };
  const merged = mergeTrades([legacy], [fresh]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, legacy.id);
  assert.equal(merged[0].side, 'LONG');
  assert.equal(merged[0].netPnl, 20);
  assert.equal(merged[0].note, 'old');
  assert.deepEqual(mergeTrades(merged, [fresh]), merged);
  const [opposite] = normalizeVestPayload([{ ...row, positionSide: 'SHORT' }]);
  assert.equal(mergeTrades(merged, [opposite]).length, 2);
  const both = mergeTrades([legacy], [fresh, opposite]);
  assert.equal(both.length, 2);
  assert.equal(both.find(tr => tr.id === legacy.id).side, 'SHORT');
  assert.equal(mergeTrades([{ ...legacy, entryPrice: 90 }], [fresh]).length, 2);
  assert.equal(mergeTrades([{ ...legacy, id: 'unrelated' }], [fresh]).length, 2);
});

test('a later position side corrects an inferred signature without collapsing confirmed opposite fills', () => {
  const fill = {
    symbol: 'SOL', entryPrice: 100, exitPrice: 102, size: 3, side: 'BUY',
    entryTime: 1_799_999_000_000, exitTime: 1_800_000_000_000,
  };
  const inferred = mergeTrades([], [{ ...fill, note: 'first capture' }]);
  const short = normalizeVestPayload([{ ...fill, position: { side: 'SHORT' } }]);
  const corrected = mergeTrades(inferred, short);
  assert.equal(corrected.length, 1);
  assert.equal(corrected[0].id, inferred[0].id);
  assert.equal(corrected[0].netPnl, -6);
  assert.equal(corrected[0].note, 'first capture');
  assert.deepEqual(mergeTrades(corrected, short), corrected);
  assert.deepEqual(mergeTrades(corrected, [fill]), corrected);
  const long = normalizeVestPayload([{ ...fill, positionSide: 'LONG' }]);
  const both = mergeTrades(corrected, long);
  assert.equal(new Set(both.map(tr => tr.id)).size, 2);
  assert.deepEqual(new Set(both.map(getTradeKey)), new Set([...short, ...long].map(getTradeKey)));
  assert.deepEqual(mergeTrades(both, [...long, ...short]), both);
  assert.equal(mergeTrades(short, long).length, 2);
});

test('directional signatures survive a separate opposite position with identical fill details', () => {
  const fill = {
    symbol: 'SOL', entryPrice: 100, exitPrice: 102, size: 3,
    entryTime: 1_799_999_000_000, exitTime: 1_800_000_000_000,
  };
  for (const side of [{ side: 'LONG' }, { direction: 'LONG' }, { side: 'BUY' }]) {
    const original = mergeTrades([], normalizeVestPayload([{ ...fill, ...side, note: 'long only' }]));
    const fresh = normalizeVestPayload([{ ...fill, positionSide: 'SHORT' }]);
    const both = mergeTrades(sanitizeCachedTrades(original), fresh);
    assert.equal(both.length, 2);
    assert.equal(both.find(tr => tr.side === 'LONG').note, 'long only');
    assert.equal(both.find(tr => tr.side === 'SHORT').note, '');
    assert.deepEqual(mergeTrades(both, fresh), both);
    const legacy = { ...original[0], id: 'SOL-' + fill.exitTime };
    assert.equal(mergeTrades([legacy], fresh).length, 2);
  }
});

test('refresh preserves confirmed side and distinguishes explicit PnL from calculated PnL', () => {
  const fill = {
    id: 'trade-1', symbol: 'ETH', entryPrice: 100, exitPrice: 105, size: 2,
    entryTime: 1_799_999_000_000, exitTime: 1_800_000_000_000, side: 'SELL',
  };
  const confirmed = normalizeVestPayload([{ ...fill, positionSide: 'LONG' }]);
  const weak = normalizeVestPayload([{ ...fill, exitPrice: 110 }]);
  const updated = mergeTrades(confirmed, weak);
  assert.equal(updated[0].side, 'LONG');
  assert.equal(updated[0].positionSide, 'LONG');
  assert.equal(updated[0].netPnl, 20);
  const explicit = mergeTrades(updated, normalizeVestPayload([{ ...fill, netPnl: 8.5 }]));
  assert.equal(explicit[0].side, 'LONG');
  assert.equal(explicit[0].netPnl, 8.5);
  assert.equal(mergeTrades(explicit, [fill])[0].netPnl, 8.5);
  const refreshed = mergeTrades(explicit, confirmed);
  assert.equal(refreshed[0].netPnl, 8.5);
  assert.equal(refreshed[0].calculatedPnl, false);
  assert.equal(mergeTrades([{ ...fill, netPnl: 8.5 }], confirmed)[0].netPnl, 8.5);
  assert.equal(mergeTrades(refreshed, [{ ...fill, netPnl: 0 }])[0].netPnl, 0);
});

test('legacy same-id fallback PnL can be recalculated after cache reloads', () => {
  const fill = {
    id: 't1', symbol: 'ETH', side: 'SHORT', entryPrice: 100, exitPrice: 105, size: 2,
    entryTime: 1_799_999_000_000, exitTime: 1_800_000_000_000,
  };
  const legacy = sanitizeCachedTrades([{ ...fill, netPnl: -10 }]);
  const corrected = mergeTrades(legacy, [{ ...fill, exitPrice: 110 }]);
  assert.equal(corrected[0].netPnl, -20);
  assert.equal(corrected[0].calculatedPnl, true);
  assert.equal(mergeTrades(corrected, [{ ...fill, positionSide: 'LONG' }])[0].netPnl, 10);
  const reported = normalizeVestPayload([{ ...fill, netPnl: -10 }]);
  assert.equal(mergeTrades(reported, [{ ...fill, exitPrice: 110 }])[0].netPnl, -10);
  assert.equal(mergeTrades([{ ...fill, netPnl: -11 }], [fill])[0].netPnl, -11);
});

test('an upgraded legacy fill follows a changed current ID without taking other closes', () => {
  const fill = {
    instrument: { id: 'SOL-market', symbol: 'SOL' }, entryPrice: 100, exitPrice: 102, size: 3,
    side: 'LONG', entryTime: 1_799_999_000_000, exitTime: 1_800_000_000_000,
  };
  const old = { ...fill, id: 'SOL-market', note: 'saved' };
  const first = normalizeVestPayload([{ ...fill, positionId: 'p1' }]);
  const upgraded = mergeTrades([old], first);
  const next = normalizeVestPayload([{ ...fill, tradeId: 't1' }]);
  const changed = mergeTrades(upgraded, next);
  assert.equal(changed.length, 1);
  assert.equal(changed[0].id, old.id);
  assert.equal(changed[0].note, 'saved');
  assert.equal(getTradeKey(changed[0]), 'id:t1');
  assert.deepEqual(mergeTrades(changed, next), changed);
  assert.deepEqual(mergeTrades(changed, [...first, ...next]), changed);
  assert.deepEqual(mergeTrades(changed, [...next, ...first]), changed);
  assert.deepEqual(mergeTrades(changed, upgraded), changed, 'stale tab');
  const viaPosition = normalizeVestPayload([{ ...fill, positionId: 'p1', netPnl: 4.5, tags: ['verified'] }]);
  for (const batch of [viaPosition, [...next, ...viaPosition], [...viaPosition, ...next]]) {
    const updated = mergeTrades(changed, batch);
    assert.equal(updated.length, 1);
    assert.equal(getTradeKey(updated[0]), 'id:t1');
    assert.equal(updated[0].id, old.id);
    assert.equal(updated[0].note, 'saved');
    assert.deepEqual(updated[0].tags, ['verified']);
    assert.deepEqual(updated[0].supersededIds, ['p1']);
    assert.equal(updated[0].netPnl, 4.5);
    assert.equal(updated[0].calculatedPnl, false);
    assert.deepEqual(mergeTrades(updated, next), updated);
  }
  const viaTrade = mergeTrades(mergeTrades(mergeTrades([old], next), first),
    [{ ...fill, tradeId: 't1', positionSide: 'SHORT', exitPrice: 103 }]);
  assert.equal(viaTrade.length, 1);
  assert.equal(getTradeKey(viaTrade[0]), 'id:p1');
  assert.equal(viaTrade[0].side, 'SHORT');
  assert.equal(viaTrade[0].netPnl, -9);
  assert.equal(mergeTrades(changed, [{ ...fill, positionId: 'p1', exitTime: fill.exitTime + 1 }]).length, 2);
  assert.equal(mergeTrades(upgraded, [...next, ...first]).length, 2, 'current IDs observed together');
  assert.equal(mergeTrades(upgraded, [{ ...fill, positionId: 'p2', side: 'SHORT' }]).length, 2);
  assert.equal(mergeTrades(upgraded, [{ ...fill, positionId: 'p2', exitPrice: 104 }]).length, 2);

  const order = { ...fill, side: 'SELL', positionId: 'p1' };
  const confirmed = { ...order, positionSide: 'LONG', tradeId: 't1' };
  const corrected = mergeTrades(mergeTrades([{ ...old, side: 'SELL' }], [order]), [confirmed]);
  assert.equal(corrected.length, 1);
  assert.deepEqual(mergeTrades(corrected, [order, confirmed]), corrected);
  const pnlOnly = mergeTrades(corrected, [{ ...order, realizedPnl: 0 }]);
  assert.equal(pnlOnly.length, 1);
  assert.equal(getTradeKey(pnlOnly[0]), 'id:t1');
  assert.equal(pnlOnly[0].side, 'LONG');
  assert.equal(pnlOnly[0].netPnl, 0);
  assert.equal(mergeTrades(corrected, [{ ...order, positionSide: 'SHORT' }, confirmed]).length, 2);
});

test('stale default size cannot duplicate an upgraded fill with unknown size in either merge order', () => {
  const old = {
    id: 'ETH-market', symbol: 'ETH', side: 'LONG', entryTime: 1_799_999_000_000,
    exitTime: 1_800_000_000_000, entryPrice: 100, exitPrice: 110, size: 1, netPnl: 12, note: 'saved',
  };
  const { id, ...fill } = old;
  const fresh = normalizeVestPayload([{ ...fill, instrument: { id },
    positionId: 'p1', size: null, netPnl: 15 }]);
  const upgraded = mergeTrades([old], fresh);
  assert.equal(upgraded.length, 1);
  assert.equal(upgraded[0].size, null);
  assert.deepEqual(mergeTrades(upgraded, [old]), upgraded);
  assert.deepEqual(mergeTrades([old], upgraded), upgraded);
  assert.equal(mergeTrades(upgraded, [{ ...old, size: 2 }]).length, 2);
});

test('short trade replay uses exact exit times and includes events across HKT dates', () => {
  const entryTime = Date.parse('2026-12-16T23:55:00+08:00');
  for (const ms of [0, 120_001, 1_234_567]) {
    const trade = { ...DEMO_TRADES[0], entryTime, exitTime: entryTime + ms };
    const replay = generateTradeCandles(trade);
    assert.equal(replay.candles[replay.entryBarIndex].time, entryTime);
    assert.equal(replay.candles[replay.exitBarIndex].time, trade.exitTime);
    assert.doesNotMatch(renderCandlestickReplaySvg(trade), /NaN|Infinity/);
  }
  const overnight = { ...DEMO_TRADES[0], entryTime, exitTime: entryTime + 4 * 3600_000 };
  assert.match(renderCandlestickReplaySvg(overnight), /FOMC 03:00/);
});

test('bridge captures nested URL-object fetches, ignores reused XHR writes and recovers after timeout', async () => {
  const endpoint = 'https://next.vestmarkets.com/v3/positions/closed';
  const payload = { data: { rows: [
    { trade: { entry_px: 100, exit_px: 110, closed_at: 1_800_000_000, qty: 2 } },
  ] } };
  const window = new EventTarget();
  const events = [];
  window.addEventListener('vjp:from-page', (ev) => events.push(JSON.parse(ev.detail)));
  let timeout;
  let hang = true;
  const refreshUrls = [];
  window.fetch = async (input, init) => {
    if (init?.signal) {
      refreshUrls.push(input);
      if (hang) return new Promise((_, reject) => init.signal.addEventListener('abort', reject));
    }
    return {
      ok: true, url: String(input), clone() { return this; },
      async text() { return JSON.stringify(payload); },
    };
  };
  window.XMLHttpRequest = class extends EventTarget {
    open() {}
    send() {}
    getResponseHeader() { return 'application/json'; }
  };
  const source = readFileSync(join(ROOT, 'src/content/vest-page-bridge.js'), 'utf8');
  runInNewContext(source, {
    window, location: { origin: 'https://next.vestmarkets.com' },
    document: { baseURI: endpoint, currentScript: { dataset: { vjpNonce: 'test' }, removeAttribute() {} } },
    URL, CustomEvent, AbortController,
    setTimeout(fn) { timeout = fn; return 1; },
    clearTimeout() { timeout = null; },
  });
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  await window.fetch(new URL(endpoint));
  await flush();
  assert.equal(events.length, 1);
  assert.equal(normalizeVestPayload(events[0].data.payload)[0].netPnl, 20);
  const xhr = new window.XMLHttpRequest();
  Object.assign(xhr, { status: 200, responseType: 'json', response: payload });
  xhr.open('GET', endpoint);
  xhr.send();
  xhr.dispatchEvent(new Event('abort'));
  xhr.open('POST', endpoint);
  xhr.send();
  xhr.dispatchEvent(new Event('load'));
  assert.equal(events.length, 1);
  xhr.open('GET', endpoint);
  xhr.send();
  xhr.dispatchEvent(new Event('load'));
  assert.equal(events.length, 2);
  const refresh = () => window.dispatchEvent(new CustomEvent('vjp:to-page', {
    detail: JSON.stringify({ type: 'refresh-trades', token: 'test', requestId: 'r' }),
  }));
  refresh();
  timeout();
  await flush();
  assert.equal(events.at(-1).data.reason, 'timeout');
  hang = false;
  refresh();
  await flush();
  assert.equal(events.at(-1).data.ok, true);
  assert.deepEqual(refreshUrls, [endpoint, endpoint]);
  assert.equal(timeout, null);
});

test('packaged entry waits for the DOM, switches from demo to live and retains note edits across observations', async () => {
  const observers = new Set();
  class Observer {
    constructor(fn) { this.fn = fn; }
    observe(node) { assert.ok(node); observers.add(this); }
    disconnect() { observers.delete(this); }
  }
  class Element {
    dataset = {};
    children = [];
    handlers = {};
    classList = { add() {}, remove() {} };
    append(...children) { this.children.push(...children); }
    addEventListener(type, handler) { this.handlers[type] = handler; }
    setAttribute() {}
    showModal() { this.open = true; }
  }
  const document = Object.assign(new EventTarget(), {
    querySelector() { return null; }, createElement() { return new Element(); },
  });
  const window = new EventTarget();
  const runtime = {
    getURL: (path) => path,
    onMessage: { addListener(handler) { runtime.receive = handler; } },
    sendMessage: async () => ({ ok: true }),
  };
  const bundle = readFileSync(join(ROOT, 'src/content/main.bundle.js'), 'utf8');
  runInNewContext(bundle, {
    document, window, crypto, URL, HTMLDialogElement: Element, MutationObserver: Observer,
    chrome: { runtime, storage: { local: { get: async () => ({ [STORAGE_KEYS.locale]: 'en' }) } } },
    clearTimeout() {}, setTimeout() {}, setInterval() {},
  });
  document.documentElement = new Element();
  for (const observer of observers) observer.fn();
  assert.equal(document.documentElement.children[0].src, 'src/content/vest-page-bridge.js');
  document.body = new Element();
  document.dispatchEvent(new Event('DOMContentLoaded'));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(observers.size, 0);
  runtime.receive({ type: 'vjp-open-journal' });
  const dialog = document.body.children[0].children[2];
  assert.match(dialog.innerHTML, /Dec 2026/);

  const row = { id: 'live', symbol: 'ETH', side: 'LONG', qty: 2, entryPrice: 100, exitPrice: 102,
    entryTime: Date.parse('2027-01-02T01:00Z'), exitTime: Date.parse('2027-01-02T01:10Z') };
  const observe = (payload) => window.dispatchEvent(new CustomEvent('vjp:from-page', {
    detail: JSON.stringify({ type: 'vest-readonly-data', data: { url: '/v3/positions/closed', payload } }),
  }));
  observe([row]);
  assert.match(dialog.innerHTML, /Jan 2027/);
  assert.match(dialog.innerHTML, /data-note-form="live"/);
  const form = {
    dataset: { noteForm: 'live' }, elements: { note: { value: 'draft' }, tags: { value: 'tag' } },
    querySelector() { throw new Error('submitted form was detached'); },
  };
  dialog.handlers.input({ target: { closest: (selector) => selector.includes('data-note-form') ? form : null } });
  observe([row, { ...row, id: 'other', symbol: 'SOL' }]);
  assert.match(dialog.innerHTML, /name="note" value="draft"/);
  assert.match(dialog.innerHTML, /name="tags" value="tag"/);
  let failSave;
  runtime.sendMessage = async (msg) => msg.type === 'vjp-save-note'
    ? new Promise((resolve) => { failSave = () => resolve({ ok: false }); })
    : { ok: true };
  const submit = () => dialog.handlers.submit({ target: { closest: () => form }, preventDefault() {} });
  const pendingSave = submit();
  observe([row]);
  failSave();
  await pendingSave;
  assert.match(dialog.innerHTML, /Save failed, retry/);
  observe([row]);
  assert.match(dialog.innerHTML, /Save failed, retry/);
  assert.match(dialog.innerHTML, /name="note" value="draft"/);
  dialog.handlers.change({ target: { closest: () => ({ dataset: { filter: 'symbol' }, value: 'SOL' }) } });
  assert.match(dialog.innerHTML, /data-note-form="other"/);
  assert.doesNotMatch(dialog.innerHTML, /Save failed/);
  dialog.handlers.change({ target: { closest: () => ({ dataset: { filter: 'symbol' }, value: 'ETH' }) } });
  runtime.sendMessage = async () => ({ ok: true });
  await submit();
  assert.doesNotMatch(dialog.innerHTML, /Save failed/);
  assert.match(dialog.innerHTML, />Saved<\/button>/);
});

let passed = 0;
for (const [name, fn] of queue) {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log(`\nAll ${passed} tests passed (100%).`);
