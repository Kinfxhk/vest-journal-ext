// GENERATED FILE — do not edit. Built by tools/bundle-content.mjs from src/content/main.js.
(() => {
const __mods = {};
const __cache = {};
function __def(name, factory) { __mods[name] = factory; }
function __req(name) {
  if (__cache[name]) return __cache[name];
  const factory = __mods[name];
  if (!factory) throw new Error('[Vest Journal Pro] missing module ' + name);
  __cache[name] = factory();
  return __cache[name];
}
__def("src/shared/journal-math.js", () => {
// Pure trade journal analytics, filtering, sorting, and formatting helpers.
// Zero DOM or browser API dependencies (100% Node unit-testable).

/** Convert epoch ms to YYYY-MM-DD in HKT (UTC+08:00) so calendar & trade dates align cleanly. */
function toHktDateStr(epochMs) {
  const d = new Date(epochMs + 8 * 3600_000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Format epoch ms as "MM-DD HH:mm" in HKT. */
function formatHktDateTime(epochMs) {
  const d = new Date(epochMs + 8 * 3600_000);
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${m}-${day} ${hh}:${mm}`;
}

/** Format hold duration cleanly (e.g., "14m", "2h 15m", "1d 4h"). */
function formatHoldDuration(entryMs, exitMs) {
  const diffMin = Math.max(1, Math.round((exitMs - entryMs) / 60_000));
  if (diffMin < 60) return `${diffMin}m`;
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hours < 24) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remH = hours % 24;
  return remH > 0 ? `${days}d ${remH}h` : `${days}d`;
}

/** Classify PnL polarity: 'pos' (> 0), 'neg' (< 0), or 'flat' (=== 0). */
function getPnlPolarity(val) {
  const n = Number(val) || 0;
  if (n > 0) return 'pos';
  if (n < 0) return 'neg';
  return 'flat';
}

/** CSS class for PnL value: 'is-pos', 'is-neg', or 'is-flat'. */
function getPnlClass(val) {
  return `is-${getPnlPolarity(val)}`;
}

/** Format USD PnL with explicit sign, e.g. "+$420.50", "-$185.00", or "$0.00" for breakeven. */
function formatSignedUsd(val, decimals = 2) {
  const n = Number(val) || 0;
  const abs = Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (n > 0) return `+$${abs}`;
  if (n < 0) return `-$${abs}`;
  return `$${abs}`;
}

/** Format price with appropriate precision based on magnitude. */
function formatPrice(price) {
  const n = Number(price);
  if (!Number.isFinite(n)) return '--';
  if (n >= 1000) return n.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  if (n >= 10) return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
}

/** Compute comprehensive journal statistics from a list of trades. */
function computeJournalStats(trades = [], referenceDateStr = null) {
  const list = Array.isArray(trades) ? trades : [];
  let wins = 0;
  let losses = 0;
  let breakevens = 0;
  let longTotal = 0;
  let longWins = 0;
  let shortTotal = 0;
  let shortWins = 0;
  let grossProfit = 0;
  let grossLoss = 0;
  let netPnl = 0;

  const bySymbol = new Map();
  const byDate = new Map();

  for (const tr of list) {
    const pnl = Number(tr.netPnl) || 0;
    netPnl += pnl;
    const isWin = pnl > 0;
    if (isWin) {
      wins += 1;
      grossProfit += pnl;
    } else if (pnl < 0) {
      losses += 1;
      grossLoss += Math.abs(pnl);
    } else {
      breakevens += 1;
    }

    const side = String(tr.side || '').toUpperCase();
    if (side === 'LONG') {
      longTotal += 1;
      if (isWin) longWins += 1;
    } else if (side === 'SHORT') {
      shortTotal += 1;
      if (isWin) shortWins += 1;
    }

    const sym = String(tr.symbol || 'UNKNOWN');
    if (!bySymbol.has(sym)) {
      bySymbol.set(sym, { symbol: sym, trades: 0, wins: 0, netPnl: 0 });
    }
    const symRec = bySymbol.get(sym);
    symRec.trades += 1;
    if (isWin) symRec.wins += 1;
    symRec.netPnl += pnl;

    const dateStr = tr.dateStr || toHktDateStr(tr.exitTime);
    if (!byDate.has(dateStr)) {
      byDate.set(dateStr, { date: dateStr, trades: 0, wins: 0, netPnl: 0 });
    }
    const dayRec = byDate.get(dateStr);
    dayRec.trades += 1;
    if (isWin) dayRec.wins += 1;
    dayRec.netPnl += pnl;
  }

  const total = list.length;
  const winRate = total > 0 ? (wins / total) * 100 : 0;
  const longWinRate = longTotal > 0 ? (longWins / longTotal) * 100 : 0;
  const shortWinRate = shortTotal > 0 ? (shortWins / shortTotal) * 100 : 0;
  const avgWin = wins > 0 ? grossProfit / wins : 0;
  const avgLoss = losses > 0 ? grossLoss / losses : 0;
  // Profit factor = gross profit / gross loss. With no losing trades the ratio is
  // genuinely infinite — never substitute a numeric cap.
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0;

  const refDate = referenceDateStr || toHktDateStr(Date.now());
  const todayRec = byDate.get(refDate) || { date: refDate, trades: 0, wins: 0, netPnl: 0 };

  const symbolBreakdown = [...bySymbol.values()]
    .map((s) => ({
      ...s,
      winRate: s.trades > 0 ? (s.wins / s.trades) * 100 : 0,
    }))
    .sort((a, b) => b.netPnl - a.netPnl);

  return {
    total,
    wins,
    losses,
    breakevens,
    winRate,
    longTotal,
    longWins,
    longWinRate,
    shortTotal,
    shortWins,
    shortWinRate,
    grossProfit,
    grossLoss,
    netPnl,
    avgWin,
    avgLoss,
    profitFactor,
    todayPnl: todayRec.netPnl,
    todayTrades: todayRec.trades,
    todayDate: refDate,
    symbolBreakdown,
    dailyMap: Object.fromEntries(byDate.entries()),
  };
}

/** Filter trades by symbol, side, outcome, dateStr, and search query against notes/tags/symbol. */
function filterTrades(trades = [], filters = {}, notesMap = {}) {
  const { symbol = 'ALL', side = 'ALL', outcome = 'ALL', date = '', query = '' } = filters;
  const q = String(query || '').trim().toLowerCase();

  return trades.filter((tr) => {
    if (symbol !== 'ALL' && tr.symbol !== symbol) return false;
    if (side !== 'ALL' && String(tr.side).toUpperCase() !== side) return false;
    if (outcome === 'WIN' && !(tr.netPnl > 0)) return false;
    if (outcome === 'LOSS' && !(tr.netPnl < 0)) return false;
    const dStr = tr.dateStr || toHktDateStr(tr.exitTime);
    if (date && dStr !== date) return false;
    if (q) {
      const saved = notesMap[tr.id] || {};
      const hay = [tr.symbol, tr.side, tr.note, saved.note, ...(tr.tags || []), ...(saved.tags || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

return { toHktDateStr, formatHktDateTime, formatHoldDuration, getPnlPolarity, getPnlClass, formatSignedUsd, formatPrice, computeJournalStats, filterTrades };
});
__def("src/shared/demo-data.js", () => {
// Realistic multi-week Vest perps demo trade history (Nov-Dec 2026) + deterministic OHLCV candle generator.
// Pure ES module (zero DOM/chrome dependencies).

const { toHktDateStr } = __req("src/shared/journal-math.js");

function hktMs(dateStr, timeStr) {
  return Date.parse(`${dateStr}T${timeStr}:00+08:00`);
}

const DEMO_REFERENCE_NOW_MS = hktMs('2026-12-08', '16:30');
const DEMO_REFERENCE_DATE = '2026-12-08';

const DEMO_TRADES = Object.freeze([
  {
    id: 'vj-101',
    symbol: 'BTC-PERP',
    side: 'LONG',
    entryTime: hktMs('2026-12-08', '10:15'),
    exitTime: hktMs('2026-12-08', '13:40'),
    entryPrice: 97420.5,
    exitPrice: 98380.0,
    size: 0.45,
    netPnl: 431.78,
    tags: ['Breakout', 'Asia-Open'],
    note: '突破亞洲盤整區間上沿順勢追入，於整數關口前分批止盈。',
  },
  {
    id: 'vj-102',
    symbol: 'NVDA-PERP',
    side: 'SHORT',
    entryTime: hktMs('2026-12-08', '14:20'),
    exitTime: hktMs('2026-12-08', '15:55'),
    entryPrice: 144.8,
    exitPrice: 145.65,
    size: 180,
    netPnl: -153.0,
    tags: ['Counter-Trend', 'Stopped'],
    note: '逆勢摸頂止損，美股盤前動能仍強，應等跌破前低再試。',
  },
  {
    id: 'vj-103',
    symbol: 'NDX-PERP',
    side: 'LONG',
    entryTime: hktMs('2026-12-07', '22:45'),
    exitTime: hktMs('2026-12-08', '01:15'),
    entryPrice: 21410.0,
    exitPrice: 21535.5,
    size: 2.5,
    netPnl: 313.75,
    tags: ['NY-Open', 'VWAP'],
    note: '美股開盤回踩 VWAP 企穩做多，持倉至尾盤拉升平倉。',
  },
  {
    id: 'vj-104',
    symbol: 'ETH-PERP',
    side: 'LONG',
    entryTime: hktMs('2026-12-05', '15:10'),
    exitTime: hktMs('2026-12-05', '18:50'),
    entryPrice: 3685.0,
    exitPrice: 3762.5,
    size: 4.0,
    netPnl: 310.0,
    tags: ['BTC-Lead', 'Trend'],
    note: 'ETH 補漲確認後跟進，止損放前低 3655，盈虧比 2.5R。',
  },
  {
    id: 'vj-105',
    symbol: 'BTC-PERP',
    side: 'SHORT',
    entryTime: hktMs('2026-12-04', '21:18'),
    exitTime: hktMs('2026-12-04', '22:05'),
    entryPrice: 98150.0,
    exitPrice: 97210.0,
    size: 0.55,
    netPnl: 517.0,
    tags: ['NFP', 'Red-Folder', 'Volatility'],
    note: 'NFP 數據公佈前後高波動，掃高後假突破做空食足一段。',
  },
  {
    id: 'vj-106',
    symbol: 'NVDA-PERP',
    side: 'LONG',
    entryTime: hktMs('2026-12-04', '22:35'),
    exitTime: hktMs('2026-12-04', '23:50'),
    entryPrice: 141.2,
    exitPrice: 143.45,
    size: 220,
    netPnl: 495.0,
    tags: ['Post-NFP', 'Momentum'],
    note: '非農消化後科技股領漲，NVDA 放量突破日內高點。',
  },
  {
    id: 'vj-107',
    symbol: 'NDX-PERP',
    side: 'SHORT',
    entryTime: hktMs('2026-12-03', '23:10'),
    exitTime: hktMs('2026-12-04', '00:20'),
    entryPrice: 21380.0,
    exitPrice: 21475.0,
    size: 2.0,
    netPnl: -190.0,
    tags: ['Overtrading'],
    note: '夜盤流動性轉弱時強行做空，被掃出局。',
  },
  {
    id: 'vj-108',
    symbol: 'BTC-PERP',
    side: 'LONG',
    entryTime: hktMs('2026-12-02', '11:00'),
    exitTime: hktMs('2026-12-02', '16:30'),
    entryPrice: 95800.0,
    exitPrice: 96950.0,
    size: 0.4,
    netPnl: 460.0,
    tags: ['Support-Bounce'],
    note: '日線支撐位精準接多，耐心持有 5.5 小時達標。',
  },
  {
    id: 'vj-109',
    symbol: 'ETH-PERP',
    side: 'SHORT',
    entryTime: hktMs('2026-12-01', '20:40'),
    exitTime: hktMs('2026-12-01', '21:55'),
    entryPrice: 3640.0,
    exitPrice: 3678.0,
    size: 3.5,
    netPnl: -133.0,
    tags: ['Fakeout'],
    note: '跌破失敗反抽止損，嚴格執行風控無扛單。',
  },
  {
    id: 'vj-110',
    symbol: 'NVDA-PERP',
    side: 'LONG',
    entryTime: hktMs('2026-12-01', '22:40'),
    exitTime: hktMs('2026-12-02', '02:10'),
    entryPrice: 138.9,
    exitPrice: 141.15,
    size: 200,
    netPnl: 450.0,
    tags: ['Trend-Follow'],
    note: '開盤強勢回踩均線入場，順趨勢拿滿波段。',
  },
  {
    id: 'vj-111',
    symbol: 'BTC-PERP',
    side: 'LONG',
    entryTime: hktMs('2026-11-28', '14:00'),
    exitTime: hktMs('2026-11-28', '17:45'),
    entryPrice: 94950.0,
    exitPrice: 95680.0,
    size: 0.35,
    netPnl: 255.5,
    tags: ['Weekend-Range'],
    note: '週末低波區間下沿做多，見好就收。',
  },
  {
    id: 'vj-112',
    symbol: 'NDX-PERP',
    side: 'LONG',
    entryTime: hktMs('2026-11-27', '22:35'),
    exitTime: hktMs('2026-11-28', '00:50'),
    entryPrice: 21120.0,
    exitPrice: 21245.0,
    size: 2.0,
    netPnl: 250.0,
    tags: ['Early-Close', 'Holiday-Flow'],
    note: '感恩節翌日美股提早收市，低量緩漲順勢食糊。',
  },
  {
    id: 'vj-113',
    symbol: 'ETH-PERP',
    side: 'SHORT',
    entryTime: hktMs('2026-11-25', '21:20'),
    exitTime: hktMs('2026-11-25', '22:40'),
    entryPrice: 3590.0,
    exitPrice: 3528.0,
    size: 5.0,
    netPnl: 310.0,
    tags: ['PCE', 'Red-Folder'],
    note: '核心 PCE 公佈後衝高回落，順勢做空獲利。',
  },
  {
    id: 'vj-114',
    symbol: 'BTC-PERP',
    side: 'SHORT',
    entryTime: hktMs('2026-11-24', '16:10'),
    exitTime: hktMs('2026-11-24', '17:30'),
    entryPrice: 94200.0,
    exitPrice: 94720.0,
    size: 0.4,
    netPnl: -208.0,
    tags: ['Stopped'],
    note: '歐盤假跌破後急速拉回，觸及止損平倉。',
  },
]).map((tr) => ({
  ...tr,
  dateStr: toHktDateStr(tr.exitTime),
}));

/** Deterministic PRNG seeded by trade id string so candles never flicker on re-render. */
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed) {
  let s = seed || 123456789;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generate realistic OHLCV candles tightly framing a trade's [entryTime - buffer, exitTime + buffer].
 * Guarantees entryCandle encompasses entryPrice and exitCandle encompasses exitPrice.
 */
function generateTradeCandles(trade, { barsBefore = 14, barsInside = 18, barsAfter = 10 } = {}) {
  const rng = makeRng(hashSeed(String(trade.id || trade.symbol)));
  const entryMs = Number(trade.entryTime);
  const exitMs = Math.max(entryMs, Number(trade.exitTime));
  const entryP = Number(trade.entryPrice);
  const exitP = Number(trade.exitPrice);

  if (exitMs === entryMs) barsInside = 0;
  const stepMs = barsInside ? (exitMs - entryMs) / barsInside : 60_000;
  const totalBars = barsBefore + barsInside + barsAfter;

  const priceSpan = Math.abs(exitP - entryP);
  const volBase = Math.max(priceSpan * 0.14, entryP * 0.0018);

  const candles = [];
  let prevClose = entryP - (exitP - entryP) * 0.35 + (rng() - 0.5) * volBase * 2;

  for (let i = 0; i < totalBars; i += 1) {
    const time = entryMs + Math.round((i - barsBefore) * stepMs);
    const isEntryBar = i === barsBefore;
    const isExitBar = i === barsBefore + barsInside;

    let targetClose;
    if (i < barsBefore) {
      // Approach entry price smoothly
      const t = (i + 1) / barsBefore;
      const drift = prevClose + (entryP - prevClose) * (0.25 + 0.45 * t);
      targetClose = drift + (rng() - 0.5) * volBase * 1.1;
      if (i === barsBefore - 1) targetClose = entryP + (rng() - 0.5) * volBase * 0.35;
    } else if (i <= barsBefore + barsInside) {
      // Interpolate from entryP to exitP with realistic pullbacks
      const t = barsInside ? (i - barsBefore) / barsInside : 1;
      const wave = Math.sin(t * Math.PI * 2.2) * volBase * 1.25;
      targetClose = entryP + (exitP - entryP) * t + wave * (1 - Math.abs(2 * t - 1) * 0.6) + (rng() - 0.5) * volBase * 0.8;
      if (isEntryBar) targetClose = entryP + (exitP >= entryP ? 1 : -1) * volBase * 0.25;
      if (isExitBar) targetClose = exitP;
    } else {
      // Post-exit continuation / consolidation
      targetClose = prevClose + (rng() - 0.48) * volBase * 1.1;
    }

    const open = prevClose;
    const close = targetClose;
    const wickUp = rng() * volBase * 0.85;
    const wickDown = rng() * volBase * 0.85;
    let high = Math.max(open, close) + wickUp;
    let low = Math.min(open, close) - wickDown;

    if (isEntryBar) {
      high = Math.max(high, entryP + volBase * 0.15);
      low = Math.min(low, entryP - volBase * 0.15);
    }
    if (isExitBar) {
      high = Math.max(high, exitP + volBase * 0.15);
      low = Math.min(low, exitP - volBase * 0.15);
    }

    candles.push({
      time,
      open,
      high,
      low,
      close,
      isEntryBar,
      isExitBar,
    });
    prevClose = close;
  }

  return {
    candles,
    stepMs,
    entryBarIndex: barsBefore,
    exitBarIndex: barsBefore + barsInside,
  };
}

return { DEMO_REFERENCE_NOW_MS, DEMO_REFERENCE_DATE, DEMO_TRADES, generateTradeCandles };
});
__def("src/shared/constants.js", () => {
// Shared constants & static metadata for Vest Journal Pro.
// Strictly 100% read-only: zero order/trade execution endpoints, zero telemetry.

const EXT_NAME = 'Vest Journal Pro';
const EXT_VERSION = '1.0.4';
const DEFAULT_LOCALE = 'zh-HK';
const DEFAULT_THEME = 'terminal-slate';

const STORAGE_KEYS = Object.freeze({
  locale: 'vjp_locale',
  theme: 'vjp_theme',
  notes: 'vjp_trade_notes', // { [tradeId]: { note: string, tags: string[], updatedAt: number } }
  cachedTrades: 'vjp_cached_trades',
  demoDismissed: 'vjp_demo_dismissed',
  islandCollapsed: 'vjp_island_collapsed',
});

const VEST_URLS = Object.freeze({
  appOrigin: 'https://next.vestmarkets.com',
  apiGateway: 'https://api-gateway.hz.vestmarkets.com',
});

// Static About / Credits metadata (informational only; never mutates checkout or coupon inputs).
const ABOUT_CREDITS = Object.freeze({
  author: 'KINFX',
  code: 'KINFX',
  referralUrl: 'https://next.vestmarkets.com/r/kinfx',
  tiers: 'Eval 10% / Instant 5%',
  disclosure: 'Affiliate · Simulated Trading · NFA',
  license: 'MIT License',
});

return { EXT_NAME, EXT_VERSION, DEFAULT_LOCALE, DEFAULT_THEME, STORAGE_KEYS, VEST_URLS, ABOUT_CREDITS };
});
__def("src/shared/i18n.js", () => {
// Bilingual i18n dictionary: Traditional Chinese (zh-HK, default) + English (en).
// Zero emojis in UI chrome (pro-desktop-ui-craft standard).

const DICT = {
  'zh-HK': {
    appTitle: 'Vest Journal Pro',
    readOnlyBadge: '只讀模式',
    demoBadge: '示範數據',
    liveBadge: '即時連線',
    islandTodayPnl: '今日盈虧',
    islandWinRate: '勝率',
    islandTrades: '交易',
    islandNextRf: '下個紅旗',
    islandNoRf: '今日無紅旗',
    islandExpand: '展開日誌',
    islandCollapse: '收合',
    close: '關閉',
    langLabel: '介面語言',
    refreshBtn: '刷新紀錄',
    refreshing: '刷新中...',
    refreshUpToDate: '已為最新紀錄',
    refreshSynced: '已同步 {n} 筆新成交',
    refreshNoEndpoint: '尚未擷取歷史端點，請先點擊 Vest「持倉歷史」分頁一次或重新整理頁面',
    refreshFailed: '刷新失敗，請稍後再試',
    themeBtn: '外觀主題',
    themeTitle: '外觀主題設定',
    themeSubtitle: '即時切換終端配色與液態玻璃效果，自動儲存於本地。',
    about: '關於',
    aboutTitle: '關於 Vest Journal Pro',
    aboutDesc: '100% 只讀、零遙測、本地儲存的 Vest Markets 交易日誌與圖表覆盤工具。',
    aboutPartnerLabel: '支持作者 (靜態資訊)',
    aboutDisclosure: '推薦碼 KINFX · Eval 10% / Instant 5% · Affiliate · Simulated Trading · NFA',
    aboutOpenLink: '開啟推薦連結',
    // Stats rings
    statsOverallWin: '總勝率',
    statsLongWin: '做多勝率',
    statsShortWin: '做空勝率',
    statsProfitFactor: '盈虧比 / PF',
    statsAvgWin: '平均盈利',
    statsAvgLoss: '平均虧損',
    statsNetPnl: '總淨盈虧',
    statsTotalTrades: '總交易數',
    statsSymbolBreakdown: '品種表現分佈',
    // Calendar
    calTitle: '盈虧交易日曆',
    calPrevMonth: '上月',
    calNextMonth: '下月',
    calClearDate: '顯示全部日期',
    calHoliday: '美股休市',
    calEarlyClose: '提早收市',
    calRedFolder: '紅旗新聞',
    calTradesUnit: '筆',
    // Replay
    replayTitle: 'K線入場 / 出場覆盤',
    replayHint: '點擊下方任何一筆交易，即可縮放並標記入場、出場位置及連線。',
    replayEntry: '入場',
    replayExit: '出場',
    replayHold: '持倉時間',
    replayLiveSynced: '已同步至 Vest 即時圖表',
    replayBuiltinActive: '內置 K 線覆盤',
    replayRfEvent: '紅旗事件',
    // Table & filters
    tableTitle: '交易紀錄明細',
    filterAllSymbols: '全部品種',
    filterAllSides: '全部方向',
    filterLong: '做多 LONG',
    filterShort: '做空 SHORT',
    filterAllOutcomes: '全部結果',
    filterWins: '盈利 WIN',
    filterLosses: '虧損 LOSS',
    filterSearchPlaceholder: '搜尋備註或標籤...',
    colTime: '時間',
    colSymbol: '品種',
    colSide: '方向',
    colEntry: '入場價',
    colExit: '出場價',
    colSize: '倉位',
    colHold: '持倉',
    colPnl: '淨盈虧',
    colNotes: '覆盤筆記 / 標籤',
    notePlaceholder: '點擊輸入覆盤筆記...',
    tagPlaceholder: '標籤 (逗號分隔)',
    saveNote: '儲存',
    saved: '已儲存',
    saveFailed: '儲存失敗，請重試',
    noTradesMatch: '沒有符合篩選條件的交易紀錄。',
    clearDemo: '清空示範數據',
    restoreDemo: '重新載入示範數據',
    demoCleared: '示範數據已清空',
    emptyNoTrades: '未有真實成交紀錄',
    emptyNoTradesHint: '前往 Vest「持倉歷史 / 成交紀錄」分頁載入一次，日誌會自動接手你的真實交易。',
    syncedToast: '已接手 {n} 筆真實成交',
    chartReset: '還原',
    chartHint: '滾輪縮放 · Shift+滾輪左右平移 · 拖曳平移 · 雙擊還原',
    weekdays: ['日', '一', '二', '三', '四', '五', '六'],
  },
  en: {
    appTitle: 'Vest Journal Pro',
    readOnlyBadge: 'READ-ONLY',
    demoBadge: 'DEMO DATA',
    liveBadge: 'LIVE SESSION',
    islandTodayPnl: 'Today PnL',
    islandWinRate: 'Win Rate',
    islandTrades: 'Trades',
    islandNextRf: 'Next Red Folder',
    islandNoRf: 'No Red Folder Today',
    islandExpand: 'Open Journal',
    islandCollapse: 'Collapse',
    close: 'Close',
    langLabel: 'Interface language',
    refreshBtn: 'Refresh',
    refreshing: 'Refreshing...',
    refreshUpToDate: 'Already up to date',
    refreshSynced: 'Synced {n} new trades',
    refreshNoEndpoint: 'No history endpoint captured yet — open Vest Closed Positions tab once or reload the page',
    refreshFailed: 'Refresh failed — please try again',
    themeBtn: 'Theme',
    themeTitle: 'Appearance & Theme',
    themeSubtitle: 'Switch terminal palette or Liquid Glass. Saved locally.',
    about: 'About',
    aboutTitle: 'About Vest Journal Pro',
    aboutDesc: '100% read-only, zero-telemetry, local-storage trade journal and chart replay tool for Vest Markets.',
    aboutPartnerLabel: 'Support Author (Static Info)',
    aboutDisclosure: 'Code KINFX · Eval 10% / Instant 5% · Affiliate · Simulated Trading · NFA',
    aboutOpenLink: 'Visit Referral Link',
    statsOverallWin: 'Win Rate',
    statsLongWin: 'Long Win %',
    statsShortWin: 'Short Win %',
    statsProfitFactor: 'Profit Factor',
    statsAvgWin: 'Avg Win',
    statsAvgLoss: 'Avg Loss',
    statsNetPnl: 'Net PnL',
    statsTotalTrades: 'Total Trades',
    statsSymbolBreakdown: 'Symbol Breakdown',
    calTitle: 'PnL & Macro Calendar',
    calPrevMonth: 'Prev',
    calNextMonth: 'Next',
    calClearDate: 'All Dates',
    calHoliday: 'US Holiday',
    calEarlyClose: 'Early Close',
    calRedFolder: 'Red Folder',
    calTradesUnit: 'trades',
    replayTitle: 'Candlestick Entry / Exit Replay',
    replayHint: 'Click any trade row below to zoom in and highlight Entry, Exit, and connecting PnL line.',
    replayEntry: 'ENTRY',
    replayExit: 'EXIT',
    replayHold: 'Hold',
    replayLiveSynced: 'Synced to Live Vest Chart',
    replayBuiltinActive: 'Built-in Replay',
    replayRfEvent: 'Red Folder',
    tableTitle: 'Trade History',
    filterAllSymbols: 'All Symbols',
    filterAllSides: 'All Sides',
    filterLong: 'LONG',
    filterShort: 'SHORT',
    filterAllOutcomes: 'All Outcomes',
    filterWins: 'WIN',
    filterLosses: 'LOSS',
    filterSearchPlaceholder: 'Search notes or tags...',
    colTime: 'Time',
    colSymbol: 'Symbol',
    colSide: 'Side',
    colEntry: 'Entry',
    colExit: 'Exit',
    colSize: 'Size',
    colHold: 'Hold',
    colPnl: 'Net PnL',
    colNotes: 'Review Notes / Tags',
    notePlaceholder: 'Add review note...',
    tagPlaceholder: 'Tags (comma separated)',
    saveNote: 'Save',
    saved: 'Saved',
    saveFailed: 'Save failed, retry',
    noTradesMatch: 'No trades match the current filters.',
    clearDemo: 'Clear Demo Data',
    restoreDemo: 'Reload Demo Data',
    demoCleared: 'Demo data cleared',
    emptyNoTrades: 'No live trades captured yet',
    emptyNoTradesHint: 'Open the Vest positions / fills history tab once — the journal picks your real trades up automatically.',
    syncedToast: 'Captured {n} real trades',
    chartReset: 'Reset',
    chartHint: 'Wheel = zoom in/out · Shift+Wheel = pan time · Drag = pan · Double-click = reset',
    weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  },
};

function t(locale, key) {
  const lang = locale === 'en' ? 'en' : 'zh-HK';
  return DICT[lang][key] ?? DICT['zh-HK'][key] ?? key;
}

return { t };
});
__def("src/shared/themes.js", () => {
// Curated 8-theme registry for Vest Journal Pro.
// Zero emojis; bilingual zh-HK / en labels + swatch metadata.

const { DEFAULT_THEME } = __req("src/shared/constants.js");

const THEMES = Object.freeze([
  {
    id: 'terminal-slate',
    scheme: 'dark',
    glass: false,
    name_zh: '終端暗灰 (預設)',
    name_en: 'Terminal Slate',
    swatchBg: '#0b0e14',
    swatchAccent: '#3b82f6',
    swatchBorder: '#2a3346',
  },
  {
    id: 'liquid-glass',
    scheme: 'dark',
    glass: true,
    name_zh: '液態玻璃 (深色)',
    name_en: 'Liquid Glass (Dark)',
    swatchBg: 'linear-gradient(135deg, rgba(30,41,59,0.85), rgba(15,23,42,0.55))',
    swatchAccent: '#60a5fa',
    swatchBorder: 'rgba(255,255,255,0.45)',
  },
  {
    id: 'liquid-glass-light',
    scheme: 'light',
    glass: true,
    name_zh: '液態玻璃 (淺色)',
    name_en: 'Liquid Glass (Light)',
    swatchBg: 'linear-gradient(135deg, rgba(255,255,255,0.92), rgba(226,232,240,0.68))',
    swatchAccent: '#2563eb',
    swatchBorder: 'rgba(15,23,42,0.28)',
  },
  {
    id: 'obsidian-oled',
    scheme: 'dark',
    glass: false,
    name_zh: '極黑 OLED',
    name_en: 'Obsidian OLED',
    swatchBg: '#000000',
    swatchAccent: '#3b82f6',
    swatchBorder: '#262b36',
  },
  {
    id: 'bloomberg-amber',
    scheme: 'dark',
    glass: false,
    name_zh: '經典琥珀終端',
    name_en: 'Bloomberg Amber',
    swatchBg: '#0a0a0c',
    swatchAccent: '#f59e0b',
    swatchBorder: '#3a2e18',
  },
  {
    id: 'nordic-frost',
    scheme: 'dark',
    glass: false,
    name_zh: '北歐冷霜',
    name_en: 'Nordic Frost',
    swatchBg: '#1b202a',
    swatchAccent: '#88c0d0',
    swatchBorder: '#3b4252',
  },
  {
    id: 'paper-light',
    scheme: 'light',
    glass: false,
    name_zh: '紙質淺色',
    name_en: 'Paper Light',
    swatchBg: '#f7f6f2',
    swatchAccent: '#2563eb',
    swatchBorder: '#d1d5db',
  },
  {
    id: 'emerald-quant',
    scheme: 'dark',
    glass: false,
    name_zh: '量化翠綠',
    name_en: 'Emerald Quant',
    swatchBg: '#07110d',
    swatchAccent: '#10b981',
    swatchBorder: '#163529',
  },
]);

const THEME_IDS = Object.freeze(THEMES.map((th) => th.id));

function normalizeThemeId(themeId) {
  return THEME_IDS.includes(themeId) ? themeId : DEFAULT_THEME;
}

function getThemeMeta(themeId) {
  const id = normalizeThemeId(themeId);
  return THEMES.find((th) => th.id === id) || THEMES[0];
}

function getThemeLabel(themeId, locale = 'zh-HK') {
  const meta = getThemeMeta(themeId);
  return locale === 'en' ? meta.name_en : meta.name_zh;
}

return { THEMES, THEME_IDS, normalizeThemeId, getThemeMeta, getThemeLabel };
});
__def("src/shared/market-calendar.js", () => {
// 2026-2027 US Market Holidays & Early Closes (NYSE / CME) + High-Impact Red Folder Schedule.
// Pure ES module: zero DOM or network dependencies. All times stored in HKT (UTC+08:00) for exact consistency.

const US_MARKET_HOLIDAYS = Object.freeze([
  // 2026
  { date: '2026-01-01', type: 'holiday', name_zh: '元旦休市', name_en: "New Year's Day (Closed)" },
  { date: '2026-01-19', type: 'holiday', name_zh: '馬丁路德金日', name_en: 'MLK Jr. Day (Closed)' },
  { date: '2026-02-16', type: 'holiday', name_zh: '總統日', name_en: "Presidents' Day (Closed)" },
  { date: '2026-04-03', type: 'holiday', name_zh: '耶穌受難日', name_en: 'Good Friday (Closed)' },
  { date: '2026-05-25', type: 'holiday', name_zh: '陣亡將士紀念日', name_en: 'Memorial Day (Closed)' },
  { date: '2026-06-19', type: 'holiday', name_zh: '六月節休市', name_en: 'Juneteenth (Closed)' },
  { date: '2026-07-03', type: 'holiday', name_zh: '美國獨立日補假', name_en: 'Independence Day Observed (Closed)' },
  { date: '2026-09-07', type: 'holiday', name_zh: '美國勞動節', name_en: 'Labor Day (Closed)' },
  { date: '2026-11-26', type: 'holiday', name_zh: '感恩節休市', name_en: 'Thanksgiving Day (Closed)' },
  { date: '2026-11-27', type: 'early_close', name_zh: '感恩節翌日提早收市 (13:00 ET)', name_en: 'Day After Thanksgiving (13:00 ET Early Close)' },
  { date: '2026-12-24', type: 'early_close', name_zh: '平安夜提早收市 (13:00 ET)', name_en: 'Christmas Eve (13:00 ET Early Close)' },
  { date: '2026-12-25', type: 'holiday', name_zh: '聖誕節休市', name_en: 'Christmas Day (Closed)' },
  // 2027
  { date: '2027-01-01', type: 'holiday', name_zh: '元旦休市', name_en: "New Year's Day (Closed)" },
  { date: '2027-01-18', type: 'holiday', name_zh: '馬丁路德金日', name_en: 'MLK Jr. Day (Closed)' },
  { date: '2027-02-15', type: 'holiday', name_zh: '總統日', name_en: "Presidents' Day (Closed)" },
  { date: '2027-03-26', type: 'holiday', name_zh: '耶穌受難日', name_en: 'Good Friday (Closed)' },
  { date: '2027-05-31', type: 'holiday', name_zh: '陣亡將士紀念日', name_en: 'Memorial Day (Closed)' },
  { date: '2027-06-18', type: 'holiday', name_zh: '六月節補假', name_en: 'Juneteenth Observed (Closed)' },
  { date: '2027-07-05', type: 'holiday', name_zh: '美國獨立日補假', name_en: 'Independence Day Observed (Closed)' },
  { date: '2027-09-06', type: 'holiday', name_zh: '美國勞動節', name_en: 'Labor Day (Closed)' },
  { date: '2027-11-25', type: 'holiday', name_zh: '感恩節休市', name_en: 'Thanksgiving Day (Closed)' },
  { date: '2027-11-26', type: 'early_close', name_zh: '感恩節翌日提早收市 (13:00 ET)', name_en: 'Day After Thanksgiving (13:00 ET Early Close)' },
  { date: '2027-12-24', type: 'holiday', name_zh: '聖誕節補假', name_en: 'Christmas Day Observed (Closed)' },
]);

const RED_FOLDER_EVENTS = Object.freeze([
  // Nov - Dec 2026
  { date: '2026-11-18', time: '05:20', short: 'NVDA', name_zh: 'NVDA 季績公佈', name_en: 'NVDA Q3 Earnings' },
  { date: '2026-11-25', time: '21:30', short: 'PCE', name_zh: '美國核心 PCE 物價指數', name_en: 'US Core PCE Price Index' },
  { date: '2026-12-04', time: '21:30', short: 'NFP', name_zh: '美國非農就業人口 (NFP)', name_en: 'US Non-Farm Payrolls (NFP)' },
  { date: '2026-12-10', time: '21:30', short: 'CPI', name_zh: '美國消費者物價指數 (CPI)', name_en: 'US CPI (Consumer Price Index)' },
  { date: '2026-12-11', time: '21:30', short: 'PPI', name_zh: '美國生產者物價指數 (PPI)', name_en: 'US PPI (Producer Price Index)' },
  { date: '2026-12-17', time: '03:00', short: 'FOMC', name_zh: '聯儲局議息決議 (FOMC)', name_en: 'FOMC Rate Decision & Statement' },
  { date: '2026-12-23', time: '21:30', short: 'GDP', name_zh: '美國國內生產總值 (GDP)', name_en: 'US GDP (Final Q3)' },
  { date: '2026-12-23', time: '23:00', short: 'PCE', name_zh: '美國核心 PCE 物價指數', name_en: 'US Core PCE Price Index' },
  // Q1 2027
  { date: '2027-01-08', time: '21:30', short: 'NFP', name_zh: '美國非農就業人口 (NFP)', name_en: 'US Non-Farm Payrolls (NFP)' },
  { date: '2027-01-13', time: '21:30', short: 'CPI', name_zh: '美國消費者物價指數 (CPI)', name_en: 'US CPI (Consumer Price Index)' },
  { date: '2027-01-14', time: '21:30', short: 'PPI', name_zh: '美國生產者物價指數 (PPI)', name_en: 'US PPI (Producer Price Index)' },
  { date: '2027-01-28', time: '03:00', short: 'FOMC', name_zh: '聯儲局議息決議 (FOMC)', name_en: 'FOMC Rate Decision' },
  { date: '2027-02-05', time: '21:30', short: 'NFP', name_zh: '美國非農就業人口 (NFP)', name_en: 'US Non-Farm Payrolls (NFP)' },
  { date: '2027-02-10', time: '21:30', short: 'CPI', name_zh: '美國消費者物價指數 (CPI)', name_en: 'US CPI (Consumer Price Index)' },
  { date: '2027-02-24', time: '05:20', short: 'NVDA', name_zh: 'NVDA 季績公佈', name_en: 'NVDA Q4 Earnings' },
  { date: '2027-03-05', time: '21:30', short: 'NFP', name_zh: '美國非農就業人口 (NFP)', name_en: 'US Non-Farm Payrolls (NFP)' },
  { date: '2027-03-10', time: '21:30', short: 'CPI', name_zh: '美國消費者物價指數 (CPI)', name_en: 'US CPI (Consumer Price Index)' },
  { date: '2027-03-18', time: '02:00', short: 'FOMC', name_zh: '聯儲局議息決議 (FOMC)', name_en: 'FOMC Rate Decision' },
]);

/** Parse "YYYY-MM-DD" + "HH:MM" in HKT (+08:00) into UTC epoch ms. */
function parseHktEpochMs(date, time) {
  if (typeof date !== 'string' || typeof time !== 'string') return null;
  const ms = Date.parse(`${date}T${time.padStart(5, '0')}:00+08:00`);
  return Number.isNaN(ms) ? null : ms;
}

/** Get holiday/early-close entry for YYYY-MM-DD if any. */
function getHolidayForDate(dateStr) {
  return US_MARKET_HOLIDAYS.find((h) => h.date === dateStr) || null;
}

/** Get all Red Folder events for YYYY-MM-DD. */
function getRedFoldersForDate(dateStr) {
  return RED_FOLDER_EVENTS.filter((e) => e.date === dateStr).map((e) => ({
    ...e,
    startMs: parseHktEpochMs(e.date, e.time),
  }));
}

/** Find the next upcoming Red Folder event relative to `nowMs`. */
function getNextRedFolder(nowMs = Date.now()) {
  let best = null;
  for (const ev of RED_FOLDER_EVENTS) {
    const startMs = parseHktEpochMs(ev.date, ev.time);
    if (startMs === null) continue;
    // Include events currently in progress (within 15m after start) or upcoming
    if (startMs + 15 * 60_000 >= nowMs) {
      if (!best || startMs < best.startMs) {
        best = { ...ev, startMs, msUntil: startMs - nowMs };
      }
    }
  }
  return best;
}

/** Format a millisecond delta as compact countdown (e.g. "1d 09h", "04:18:22", "LIVE"). */
function formatCountdownCompact(ms) {
  if (!Number.isFinite(ms)) return '--';
  if (ms <= 0 && ms > -15 * 60_000) return 'LIVE';
  if (ms <= 0) return '00:00';
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${String(hours).padStart(2, '0')}h`;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

return { US_MARKET_HOLIDAYS, RED_FOLDER_EVENTS, parseHktEpochMs, getHolidayForDate, getRedFoldersForDate, getNextRedFolder, formatCountdownCompact };
});
__def("src/shared/candlestick-replay.js", () => {
// Pure SVG Candlestick Trade Replay renderer.
// Renders candlesticks around [entryTime - buffer, exitTime + buffer] with:
// - Vivid Entry Badge & vertical dashed marker
// - Vivid Exit Badge & vertical dashed marker
// - Bold connecting line directly from (entryTime, entryPrice) to (exitTime, exitPrice)
// - Translucent PnL zone shading + Red Folder vertical event marker if applicable.
//
// The chart is view-driven (TradingView-style pan / zoom): callers pass
// `view = { start, count, yZoom, yPan }` and re-render on interaction.

const { generateTradeCandles } = __req("src/shared/demo-data.js");
const { formatHktDateTime, formatPrice, formatSignedUsd, getPnlPolarity } = __req("src/shared/journal-math.js");
const { RED_FOLDER_EVENTS, parseHktEpochMs } = __req("src/shared/market-calendar.js");

/** Plot geometry, shared with the interaction controller (pixel <-> bar mapping). */
const REPLAY_PAD = Object.freeze({ top: 38, right: 88, bottom: 34, left: 32 });

function escapeXml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const clampNum = (v, min, max) => Math.max(min, Math.min(max, v));

/** Number of candles a trade replay is built from (used to bound zoom). */
function getReplayBarCount(trade) {
  if (!trade) return 0;
  return generateTradeCandles(trade).candles.length;
}

/**
 * Resolve the visible window + price scale for a replay view.
 * Shared by the SVG renderer and the interaction controller (crosshair, hit-testing).
 */
function computeReplayGeometry(trade, view = null, { width = 840, height = 340 } = {}) {
  const { candles, entryBarIndex, exitBarIndex } = generateTradeCandles(trade);
  const total = candles.length;
  const pad = REPLAY_PAD;
  const plotW = Math.max(200, width - pad.left - pad.right);
  const plotH = Math.max(160, height - pad.top - pad.bottom);

  const count = clampNum(Math.round(view?.count ?? total), Math.min(10, total), total);
  const start = clampNum(Math.round(view?.start ?? total - count), 0, total - count);
  const end = start + count;
  const yZoom = clampNum(view?.yZoom ?? 1, 0.2, 12);
  const yPan = view?.yPan ?? 0;
  const isVisible = (i) => i >= start && i < end;

  let minP = Infinity;
  let maxP = -Infinity;
  for (let i = start; i < end; i += 1) {
    const c = candles[i];
    if (c.low < minP) minP = c.low;
    if (c.high > maxP) maxP = c.high;
  }
  if (isVisible(entryBarIndex)) {
    minP = Math.min(minP, trade.entryPrice);
    maxP = Math.max(maxP, trade.entryPrice);
  }
  if (isVisible(exitBarIndex)) {
    minP = Math.min(minP, trade.exitPrice);
    maxP = Math.max(maxP, trade.exitPrice);
  }
  if (!Number.isFinite(minP) || !Number.isFinite(maxP) || maxP <= minP) {
    minP = Number(trade.entryPrice) * 0.999;
    maxP = Number(trade.entryPrice) * 1.001;
  }

  const rawSpan = Math.max(1e-6, maxP - minP);
  minP -= rawSpan * 0.12;
  maxP += rawSpan * 0.14;

  const padSpan = maxP - minP;
  const mid = (minP + maxP) / 2 + padSpan * yPan;
  const half = (padSpan / 2) * yZoom;
  minP = mid - half;
  maxP = mid + half;

  const xForIdx = (i) => pad.left + ((i - start + 0.5) / count) * plotW;
  const yForPrice = (p) => pad.top + ((maxP - p) / (maxP - minP)) * plotH;

  return {
    candles, entryBarIndex, exitBarIndex, total, start, count, end,
    minP, maxP, plotW, plotH, pad, width, height, xForIdx, yForPrice, isVisible,
  };
}

/**
 * Build an SVG string for the selected trade's Candlestick Replay chart.
 * view.start / view.count are bar indices into the generated candle series;
 * view.yZoom scales the price range, view.yPan shifts it as a fraction of span.
 */
function renderCandlestickReplaySvg(trade, { width = 840, height = 340, locale = 'zh-HK', view = null } = {}) {
  if (!trade) return '';

  const geo = computeReplayGeometry(trade, view, { width, height });
  const { candles, entryBarIndex, exitBarIndex, total, start, count, end, minP, maxP, plotW, plotH, pad, isVisible } = geo;
  const { xForIdx, yForPrice } = geo;

  const polarity = getPnlPolarity(trade.netPnl);
  const lineColor =
    polarity === 'pos'
      ? 'var(--vjp-pos, #10b981)'
      : polarity === 'neg'
        ? 'var(--vjp-neg, #ef4444)'
        : 'var(--vjp-muted, #7c879b)';
  const zoneFill =
    polarity === 'pos'
      ? 'var(--vjp-zone-pos, rgba(16, 185, 129, 0.08))'
      : polarity === 'neg'
        ? 'var(--vjp-zone-neg, rgba(239, 68, 68, 0.08))'
        : 'rgba(148, 163, 184, 0.08)';
  const entryColor = 'var(--vjp-accent, #3b82f6)';
  const exitColor = lineColor;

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

  const ex = xForIdx(entryBarIndex);
  const ey = yForPrice(trade.entryPrice);
  const xx = xForIdx(exitBarIndex);
  const xy = yForPrice(trade.exitPrice);

  // Translucent PnL Zone Shading between Entry and Exit (clipped to the viewport)
  if (end > entryBarIndex && start <= exitBarIndex) {
    const zx1 = clampNum(ex, pad.left, width - pad.right);
    const zx2 = clampNum(xx, pad.left, width - pad.right);
    const zoneTop = Math.min(ey, xy);
    const zoneH = Math.max(4, Math.abs(xy - ey));
    parts.push(
      `<rect x="${Math.min(zx1, zx2).toFixed(1)}" y="${zoneTop.toFixed(1)}" width="${Math.max(2, Math.abs(zx2 - zx1)).toFixed(1)}" height="${zoneH.toFixed(1)}" fill="${zoneFill}" />`
    );
  }

  // Red Folder events inside the visible candle window
  const minTime = candles[start].time;
  const maxTime = candles[end - 1].time;
  for (const ev of RED_FOLDER_EVENTS) {
    const ms = parseHktEpochMs(ev.date, ev.time);
    if (ms === null || ms < minTime || ms > maxTime) continue;
    const ratio = (ms - minTime) / Math.max(1, maxTime - minTime);
    const rxNum = xForIdx(start + ratio * (count - 1));
    const rx = clampNum(rxNum, pad.left + 34, width - pad.right - 34).toFixed(1);
    parts.push(`<line x1="${rx}" y1="${pad.top - 6}" x2="${rx}" y2="${pad.top + plotH}" stroke="var(--vjp-neg, #ef4444)" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.85" />`);
    const rfLabel = `${ev.short} ${ev.time}`;
    parts.push(
      `<rect x="${Number(rx) - 34}" y="${pad.top - 24}" width="68" height="17" rx="3" fill="var(--vjp-rf-pill-solid, #2a1215)" stroke="var(--vjp-neg, #ef4444)" stroke-width="1" />`,
      `<text x="${rx}" y="${pad.top - 12}" text-anchor="middle" fill="var(--vjp-rf-pill-text, #fca5a5)" font-size="9.5" font-weight="600" font-family="ui-monospace, monospace">${escapeXml(rfLabel)}</text>`
    );
  }

  // Candlesticks (visible window only)
  const candleW = clampNum((plotW / count) * 0.62, 1.6, 14);
  for (let i = start; i < end; i += 1) {
    const c = candles[i];
    const cx = xForIdx(i);
    const bull = c.close >= c.open;
    const fill = bull ? 'var(--vjp-pos, #10b981)' : 'var(--vjp-neg, #ef4444)';
    const yHigh = yForPrice(c.high);
    const yLow = yForPrice(c.low);
    const yOpen = yForPrice(c.open);
    const yClose = yForPrice(c.close);
    const bodyTop = Math.min(yOpen, yClose);
    const bodyH = Math.max(1.2, Math.abs(yClose - yOpen));
    const opacity = i < entryBarIndex || i > exitBarIndex ? '0.58' : '0.95';

    parts.push(
      `<line x1="${cx.toFixed(1)}" y1="${yHigh.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${yLow.toFixed(1)}" stroke="${fill}" stroke-width="1.3" opacity="${opacity}" />`,
      `<rect x="${(cx - candleW / 2).toFixed(1)}" y="${bodyTop.toFixed(1)}" width="${candleW.toFixed(1)}" height="${bodyH.toFixed(1)}" fill="${fill}" rx="0.8" opacity="${opacity}" />`
    );
  }

  // Vertical dashed markers for Entry and Exit
  if (isVisible(entryBarIndex)) {
    parts.push(
      `<line x1="${ex.toFixed(1)}" y1="${pad.top}" x2="${ex.toFixed(1)}" y2="${pad.top + plotH}" stroke="${entryColor}" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.8" />`
    );
  }
  if (isVisible(exitBarIndex)) {
    parts.push(
      `<line x1="${xx.toFixed(1)}" y1="${pad.top}" x2="${xx.toFixed(1)}" y2="${pad.top + plotH}" stroke="${exitColor}" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.8" />`
    );
  }

  // Horizontal dashed price guides
  if (isVisible(entryBarIndex)) {
    parts.push(
      `<line x1="${Math.max(pad.left, ex).toFixed(1)}" y1="${ey.toFixed(1)}" x2="${width - pad.right}" y2="${ey.toFixed(1)}" stroke="${entryColor}" stroke-width="1" stroke-dasharray="2 3" opacity="0.45" />`
    );
  }
  if (isVisible(exitBarIndex)) {
    parts.push(
      `<line x1="${Math.max(pad.left, xx).toFixed(1)}" y1="${xy.toFixed(1)}" x2="${width - pad.right}" y2="${xy.toFixed(1)}" stroke="${exitColor}" stroke-width="1" stroke-dasharray="2 3" opacity="0.45" />`
    );
  }

  // BOLD CONNECTING LINE from (entryTime, entryPrice) to (exitTime, exitPrice)
  if (end > entryBarIndex && start <= exitBarIndex) {
    parts.push(
      `<line x1="${clampNum(ex, pad.left, width - pad.right).toFixed(1)}" y1="${ey.toFixed(1)}" x2="${clampNum(xx, pad.left, width - pad.right).toFixed(1)}" y2="${xy.toFixed(1)}" stroke="${lineColor}" stroke-width="3" stroke-linecap="round" />`
    );
  }
  if (isVisible(entryBarIndex)) {
    parts.push(
      `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="5" fill="var(--vjp-chart-node-fill, #0b0e14)" stroke="${entryColor}" stroke-width="2.5" />`
    );
  }
  if (isVisible(exitBarIndex)) {
    parts.push(
      `<circle cx="${xx.toFixed(1)}" cy="${xy.toFixed(1)}" r="5" fill="var(--vjp-chart-node-fill, #0b0e14)" stroke="${exitColor}" stroke-width="2.5" />`
    );
  }

  // Entry & Exit callout badges
  const entryTag = locale === 'en' ? 'ENTRY' : '入場';
  const exitTag = locale === 'en' ? 'EXIT' : '出場';
  const entryLabel = `${entryTag} ${formatPrice(trade.entryPrice)}`;
  const exitLabel = `${exitTag} ${formatPrice(trade.exitPrice)} (${formatSignedUsd(trade.netPnl)})`;

  const entryPillW = Math.max(96, entryLabel.length * 6.5 + 16);
  const exitPillW = Math.max(128, exitLabel.length * 6.5 + 16);

  if (isVisible(entryBarIndex)) {
    const entryPillX = clampNum(ex - entryPillW / 2, pad.left, width - pad.right - entryPillW);
    const entryPillY = ey > pad.top + 34 ? ey - 30 : ey + 12;
    parts.push(
      `<rect x="${entryPillX.toFixed(1)}" y="${entryPillY.toFixed(1)}" width="${entryPillW}" height="19" rx="3" fill="var(--vjp-pill-bg, #10141c)" stroke="${entryColor}" stroke-width="1" />`,
      `<text x="${(entryPillX + entryPillW / 2).toFixed(1)}" y="${(entryPillY + 13).toFixed(1)}" text-anchor="middle" fill="var(--vjp-text-strong, #e2e8f0)" font-size="10" font-weight="600" font-family="ui-monospace, monospace">${escapeXml(entryLabel)}</text>`
    );
  }
  if (isVisible(exitBarIndex)) {
    const exitPillX = clampNum(xx - exitPillW / 2, pad.left, width - pad.right - exitPillW);
    const exitPillY = xy > pad.top + 34 ? xy - 30 : xy + 12;
    const exitPillBg =
      polarity === 'pos'
        ? 'var(--vjp-exit-win-bg, #0d221b)'
        : polarity === 'neg'
          ? 'var(--vjp-exit-loss-bg, #251215)'
          : 'var(--vjp-pill-bg, #10141c)';
    const exitPillText =
      polarity === 'pos'
        ? 'var(--vjp-exit-win-text, #f1f5f9)'
        : polarity === 'neg'
          ? 'var(--vjp-exit-loss-text, #f1f5f9)'
          : 'var(--vjp-text-strong, #e2e8f0)';
    parts.push(
      `<rect x="${exitPillX.toFixed(1)}" y="${exitPillY.toFixed(1)}" width="${exitPillW}" height="19" rx="3" fill="${exitPillBg}" stroke="${exitColor}" stroke-width="1" />`,
      `<text x="${(exitPillX + exitPillW / 2).toFixed(1)}" y="${(exitPillY + 13).toFixed(1)}" text-anchor="middle" fill="${exitPillText}" font-size="10" font-weight="600" font-family="ui-monospace, monospace">${escapeXml(exitLabel)}</text>`
    );
  }

  // Bottom time axis labels
  const timeIdxs = [start, entryBarIndex, exitBarIndex, end - 1].filter(isVisible);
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

return { REPLAY_PAD, getReplayBarCount, computeReplayGeometry, renderCandlestickReplaySvg };
});
__def("src/ui/dynamic-island.js", () => {
// Dynamic Island Dashboard (靈動島懸浮狀態列)
// Top-docked compact floating pill: Today's PnL, Win Rate %, Trade Count, Next Red Folder countdown, 1-click Expand Journal.
// Zero trading/order buttons.

const { t } = __req("src/shared/i18n.js");
const { formatSignedUsd, getPnlClass } = __req("src/shared/journal-math.js");
const { formatCountdownCompact, getNextRedFolder } = __req("src/shared/market-calendar.js");
const { getThemeMeta } = __req("src/shared/themes.js");

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderDynamicIslandHtml({
  stats,
  locale = 'zh-HK',
  nowMs = Date.now(),
  isDemo = false,
  theme = 'terminal-slate',
}) {
  const nextRf = getNextRedFolder(nowMs);
  const rfText = nextRf
    ? `${nextRf.short} ${formatCountdownCompact(nextRf.msUntil)}`
    : t(locale, 'islandNoRf');
  const rfDanger = nextRf && nextRf.msUntil <= 30 * 60_000;
  const pnlClass = getPnlClass(stats.todayPnl);
  const themeMeta = getThemeMeta(theme);

  return `
    <div class="vjp-island-inner">
      <div class="vjp-island-brand">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="1" y="1" width="14" height="14" rx="2.5" stroke="var(--vjp-border-strong, #2a3346)" stroke-width="1.2"/>
          <path d="M3.5 11L6.8 7.5L9.5 9.4L12.5 4.8" stroke="var(--vjp-pos, #10b981)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span class="vjp-island-name">VJP</span>
        <span class="vjp-island-ro">${escapeHtml(isDemo ? t(locale, 'demoBadge') : t(locale, 'readOnlyBadge'))}</span>
      </div>
      <div class="vjp-island-sep"></div>
      <div class="vjp-island-metric">
        <span class="vjp-island-k">${escapeHtml(t(locale, 'islandTodayPnl'))}</span>
        <span class="vjp-island-v ${pnlClass}">${escapeHtml(formatSignedUsd(stats.todayPnl))}</span>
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
      <button type="button" class="vjp-island-theme-btn" popovertarget="vjp-island-theme-popover" title="${escapeHtml(t(locale, 'themeBtn'))}" aria-label="${escapeHtml(t(locale, 'themeBtn'))}">
        <span class="vjp-swatch-dot ${themeMeta.glass ? 'is-glass' : ''}" style="--sw-bg:${themeMeta.swatchBg};--sw-ac:${themeMeta.swatchAccent};--sw-bd:${themeMeta.swatchBorder};" aria-hidden="true"></span>
      </button>
      <button type="button" class="vjp-island-expand" data-vjp-expand>
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M2 5.5V2H5.5M10.5 2H14V5.5M14 10.5V14H10.5M5.5 14H2V10.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span>${escapeHtml(t(locale, 'islandExpand'))}</span>
      </button>
    </div>
  `;
}

return { renderDynamicIslandHtml };
});
__def("src/ui/svg-charts.js", () => {
// Circular SVG Donut / Ring % Charts & Symbol Performance Breakdown.
// Pure HTML/SVG string builders (zero external charting library).

const { t } = __req("src/shared/i18n.js");
const { formatSignedUsd, getPnlClass } = __req("src/shared/journal-math.js");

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
function renderDonutRing({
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
function renderAnalyticsStrip(stats, locale = 'zh-HK') {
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
      const pnlClass = getPnlClass(s.netPnl);
      return `
        <div class="vjp-sym-row">
          <span class="vjp-sym-name">${escapeHtml(s.symbol.replace('-PERP', ''))}</span>
          <div class="vjp-sym-track">
            <div class="vjp-sym-fill ${pnlClass}" style="width:${pct}%"></div>
          </div>
          <span class="vjp-sym-val ${pnlClass}">${escapeHtml(formatSignedUsd(s.netPnl, 0))}</span>
        </div>
      `;
    })
    .join('');

  const netPnlClass = getPnlClass(stats.netPnl);
  return `
    <section class="vjp-analytics-strip" aria-label="Performance Statistics">
      ${overallRing}
      ${longRing}
      ${shortRing}
      ${pfRing}
      <div class="vjp-summary-cell">
        <div class="vjp-summary-head">
          <span class="vjp-ring-label">${escapeHtml(t(locale, 'statsNetPnl'))}</span>
          <span class="vjp-net-pnl ${netPnlClass}">${escapeHtml(formatSignedUsd(stats.netPnl))}</span>
        </div>
        <div class="vjp-sym-list">${symRows}</div>
      </div>
    </section>
  `;
}

return { renderDonutRing, renderAnalyticsStrip };
});
__def("src/ui/pnl-calendar.js", () => {
// Interactive Monthly PnL Calendar with US Market Holidays, Early Closes & Red Folder news badges.

const { t } = __req("src/shared/i18n.js");
const { formatSignedUsd, getPnlClass } = __req("src/shared/journal-math.js");
const { getHolidayForDate, getRedFoldersForDate } = __req("src/shared/market-calendar.js");

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const MONTH_NAMES_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function renderPnlCalendar({
  year,
  month, // 0-indexed (0=Jan, 11=Dec)
  dailyMap = {},
  selectedDate = '',
  locale = 'zh-HK',
}) {
  const firstDay = new Date(Date.UTC(year, month, 1));
  const startDow = firstDay.getUTCDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const monthLabel = locale === 'en' ? `${MONTH_NAMES_EN[month]} ${year}` : `${year}年 ${month + 1}月`;

  const weekdays = t(locale, 'weekdays');
  const headerCells = weekdays.map((w) => `<div class="vjp-cal-wd">${escapeHtml(w)}</div>`).join('');

  const cells = [];
  for (let i = 0; i < startDow; i += 1) {
    cells.push('<div class="vjp-cal-cell is-empty" aria-hidden="true"></div>');
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const rec = dailyMap[dateStr] || null;
    const holiday = getHolidayForDate(dateStr);
    const rfList = getRedFoldersForDate(dateStr);
    const isSelected = selectedDate === dateStr;

    let heatClass = '';
    if (rec && rec.trades > 0) {
      if (rec.netPnl > 300) heatClass = 'is-win-strong';
      else if (rec.netPnl > 0) heatClass = 'is-win';
      else if (rec.netPnl < -200) heatClass = 'is-loss-strong';
      else if (rec.netPnl < 0) heatClass = 'is-loss';
    }

    const badges = [];
    if (holiday) {
      const hTitle = locale === 'en' ? holiday.name_en : holiday.name_zh;
      const hTag = holiday.type === 'early_close' ? 'EC' : 'HOL';
      badges.push(`<span class="vjp-cal-badge is-holiday" title="${escapeHtml(hTitle)}">${hTag}</span>`);
    }
    if (rfList.length > 0) {
      const rfTitle = rfList.map((r) => `${r.time} ${locale === 'en' ? r.name_en : r.name_zh}`).join(' · ');
      badges.push(`<span class="vjp-cal-badge is-rf" title="${escapeHtml(rfTitle)}">${escapeHtml(rfList[0].short)}</span>`);
    }

    const pnlHtml =
      rec && rec.trades > 0
        ? `<div class="vjp-cal-pnl ${getPnlClass(rec.netPnl)}">${escapeHtml(formatSignedUsd(rec.netPnl, 0))}</div>
           <div class="vjp-cal-cnt">${rec.trades}${escapeHtml(t(locale, 'calTradesUnit'))}</div>`
        : '<div class="vjp-cal-pnl is-flat">--</div>';

    cells.push(`
      <button type="button" class="vjp-cal-cell ${heatClass} ${isSelected ? 'is-selected' : ''}" data-cal-date="${dateStr}">
        <div class="vjp-cal-top">
          <span class="vjp-cal-day">${day}</span>
          <span class="vjp-cal-badges">${badges.join('')}</span>
        </div>
        ${pnlHtml}
      </button>
    `);
  }

  return `
    <section class="vjp-cal-pane" aria-label="${escapeHtml(t(locale, 'calTitle'))}">
      <div class="vjp-pane-head">
        <div class="vjp-pane-title">${escapeHtml(t(locale, 'calTitle'))}</div>
        <div class="vjp-cal-nav">
          ${selectedDate ? `<button type="button" class="vjp-btn-ghost" data-cal-clear>${escapeHtml(t(locale, 'calClearDate'))}</button>` : ''}
          <button type="button" class="vjp-btn-ghost" data-cal-prev aria-label="${escapeHtml(t(locale, 'calPrevMonth'))}">&lsaquo;</button>
          <span class="vjp-cal-month">${escapeHtml(monthLabel)}</span>
          <button type="button" class="vjp-btn-ghost" data-cal-next aria-label="${escapeHtml(t(locale, 'calNextMonth'))}">&rsaquo;</button>
        </div>
      </div>
      <div class="vjp-cal-legend">
        <span class="vjp-legend-item"><i class="vjp-dot is-rf"></i>${escapeHtml(t(locale, 'calRedFolder'))}</span>
        <span class="vjp-legend-item"><i class="vjp-dot is-holiday"></i>${escapeHtml(t(locale, 'calHoliday'))} / ${escapeHtml(t(locale, 'calEarlyClose'))}</span>
      </div>
      <div class="vjp-cal-grid">
        ${headerCells}
        ${cells.join('')}
      </div>
    </section>
  `;
}

return { renderPnlCalendar };
});
__def("src/ui/trade-table.js", () => {
// Accessible Sortable & Filterable Trade History Table.
// Follows modern-web-guidance `sortable-table`:
// - Semantic <table> with <caption>, <th scope="col"><button type="button">
// - aria-sort on active <th> only, aria-description="Sortable" on buttons
// - Reorders existing <tr> elements in <tbody> using moveBefore/appendChild without rebuilding tbody.

const { t } = __req("src/shared/i18n.js");
const { formatHktDateTime, formatHoldDuration, formatPrice, formatSignedUsd, getPnlClass } = __req("src/shared/journal-math.js");

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderTradeTableShell(trades, { symbols = [], filters = {}, notesMap = {}, selectedTradeId = null, locale = 'zh-HK' } = {}) {
  const symOpts = ['ALL', ...symbols]
    .map((s) => `<option value="${escapeHtml(s)}" ${filters.symbol === s ? 'selected' : ''}>${s === 'ALL' ? escapeHtml(t(locale, 'filterAllSymbols')) : escapeHtml(s)}</option>`)
    .join('');

  const rowsHtml =
    trades.length === 0
      ? `<tr class="vjp-empty-row"><td colspan="9">${escapeHtml(t(locale, 'noTradesMatch'))}</td></tr>`
      : trades
          .map((tr) => {
            const isSelected = tr.id === selectedTradeId;
            const saved = notesMap[tr.id] || {};
            const noteText = saved.note ?? tr.note ?? '';
            const tags = saved.tags ?? tr.tags ?? [];
            const pnlClass = getPnlClass(tr.netPnl);
            const hold = formatHoldDuration(tr.entryTime, tr.exitTime);
            const sideLabel = String(tr.side || '').toUpperCase();

            return `
              <tr class="vjp-trade-row ${isSelected ? 'is-selected' : ''}" data-trade-id="${escapeHtml(tr.id)}" tabindex="0">
                <td class="vjp-mono" data-value="${tr.exitTime}">${escapeHtml(formatHktDateTime(tr.exitTime))}</td>
                <td class="vjp-mono vjp-sym-cell" data-value="${escapeHtml(tr.symbol)}">${escapeHtml(tr.symbol)}</td>
                <td data-value="${escapeHtml(sideLabel)}"><span class="vjp-side-tag ${sideLabel === 'LONG' ? 'is-long' : 'is-short'}">${escapeHtml(sideLabel)}</span></td>
                <td class="vjp-mono vjp-num" data-value="${tr.entryPrice}">${escapeHtml(formatPrice(tr.entryPrice))}</td>
                <td class="vjp-mono vjp-num" data-value="${tr.exitPrice}">${escapeHtml(formatPrice(tr.exitPrice))}</td>
                <td class="vjp-mono vjp-num" data-value="${tr.size ?? ''}">${escapeHtml(tr.size ?? '--')}</td>
                <td class="vjp-mono" data-value="${tr.exitTime - tr.entryTime}">${escapeHtml(hold)}</td>
                <td class="vjp-mono vjp-num ${pnlClass}" data-value="${tr.netPnl}">${escapeHtml(formatSignedUsd(tr.netPnl))}</td>
                <td class="vjp-note-cell">
                  <div class="vjp-note-preview" title="${escapeHtml(noteText)}">${escapeHtml(noteText || '--')}</div>
                  ${
                    tags.length > 0
                      ? `<div class="vjp-tag-list">${tags.slice(0, 3).map((tg) => `<span class="vjp-tag">${escapeHtml(tg)}</span>`).join('')}</div>`
                      : ''
                  }
                </td>
              </tr>
            `;
          })
          .join('');

  return `
    <section class="vjp-table-pane">
      <div class="vjp-pane-head">
        <div class="vjp-pane-title">${escapeHtml(t(locale, 'tableTitle'))} <span class="vjp-count-pill">${trades.length}</span></div>
        <div class="vjp-filters">
          <select class="vjp-select" data-filter="symbol" aria-label="${escapeHtml(t(locale, 'filterAllSymbols'))}">${symOpts}</select>
          <select class="vjp-select" data-filter="side" aria-label="${escapeHtml(t(locale, 'filterAllSides'))}">
            <option value="ALL" ${filters.side === 'ALL' ? 'selected' : ''}>${escapeHtml(t(locale, 'filterAllSides'))}</option>
            <option value="LONG" ${filters.side === 'LONG' ? 'selected' : ''}>${escapeHtml(t(locale, 'filterLong'))}</option>
            <option value="SHORT" ${filters.side === 'SHORT' ? 'selected' : ''}>${escapeHtml(t(locale, 'filterShort'))}</option>
          </select>
          <select class="vjp-select" data-filter="outcome" aria-label="${escapeHtml(t(locale, 'filterAllOutcomes'))}">
            <option value="ALL" ${filters.outcome === 'ALL' ? 'selected' : ''}>${escapeHtml(t(locale, 'filterAllOutcomes'))}</option>
            <option value="WIN" ${filters.outcome === 'WIN' ? 'selected' : ''}>${escapeHtml(t(locale, 'filterWins'))}</option>
            <option value="LOSS" ${filters.outcome === 'LOSS' ? 'selected' : ''}>${escapeHtml(t(locale, 'filterLosses'))}</option>
          </select>
          <input type="search" class="vjp-search" data-filter="query" value="${escapeHtml(filters.query || '')}" placeholder="${escapeHtml(t(locale, 'filterSearchPlaceholder'))}" aria-label="${escapeHtml(t(locale, 'filterSearchPlaceholder'))}" />
        </div>
      </div>
      <div class="vjp-table-scroll" role="region" aria-labelledby="vjp-table-cap" tabindex="0">
        <table class="vjp-table" id="vjp-trade-table">
          <caption id="vjp-table-cap" class="vjp-sr-only">${escapeHtml(t(locale, 'tableTitle'))}</caption>
          <thead>
            <tr>
              <th scope="col" data-type="number" aria-sort="descending"><button type="button" class="vjp-sort-btn" data-sort-col="0" aria-description="Sortable">${escapeHtml(t(locale, 'colTime'))}<span class="vjp-sort-ico" aria-hidden="true"></span></button></th>
              <th scope="col" data-type="text"><button type="button" class="vjp-sort-btn" data-sort-col="1" aria-description="Sortable">${escapeHtml(t(locale, 'colSymbol'))}<span class="vjp-sort-ico" aria-hidden="true"></span></button></th>
              <th scope="col" data-type="text"><button type="button" class="vjp-sort-btn" data-sort-col="2" aria-description="Sortable">${escapeHtml(t(locale, 'colSide'))}<span class="vjp-sort-ico" aria-hidden="true"></span></button></th>
              <th scope="col" data-type="number" class="vjp-num"><button type="button" class="vjp-sort-btn" data-sort-col="3" aria-description="Sortable">${escapeHtml(t(locale, 'colEntry'))}<span class="vjp-sort-ico" aria-hidden="true"></span></button></th>
              <th scope="col" data-type="number" class="vjp-num"><button type="button" class="vjp-sort-btn" data-sort-col="4" aria-description="Sortable">${escapeHtml(t(locale, 'colExit'))}<span class="vjp-sort-ico" aria-hidden="true"></span></button></th>
              <th scope="col" data-type="number" class="vjp-num"><button type="button" class="vjp-sort-btn" data-sort-col="5" aria-description="Sortable">${escapeHtml(t(locale, 'colSize'))}<span class="vjp-sort-ico" aria-hidden="true"></span></button></th>
              <th scope="col" data-type="number"><button type="button" class="vjp-sort-btn" data-sort-col="6" aria-description="Sortable">${escapeHtml(t(locale, 'colHold'))}<span class="vjp-sort-ico" aria-hidden="true"></span></button></th>
              <th scope="col" data-type="number" class="vjp-num"><button type="button" class="vjp-sort-btn" data-sort-col="7" aria-description="Sortable">${escapeHtml(t(locale, 'colPnl'))}<span class="vjp-sort-ico" aria-hidden="true"></span></button></th>
              <th scope="col">${escapeHtml(t(locale, 'colNotes'))}</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
      <div class="vjp-sr-only" role="status" id="vjp-table-status"></div>
    </section>
  `;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Sort existing <tr> nodes in-place without rebuilding tbody DOM. */
function sortTradeTableByButton(table, button, statusEl) {
  if (!table || !button) return;
  const th = button.closest('th');
  const tbody = table.tBodies[0];
  if (!th || !tbody) return;
  const rows = [...tbody.rows].filter((r) => !r.classList.contains('vjp-empty-row'));
  if (rows.length === 0) return;

  const direction = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
  for (const header of table.tHead.rows[0].cells) header.removeAttribute('aria-sort');
  th.setAttribute('aria-sort', direction);

  const index = th.cellIndex;
  const type = th.dataset.type || 'text';
  const factor = direction === 'ascending' ? 1 : -1;

  rows.sort((a, b) => {
    const va = a.cells[index]?.dataset.value ?? a.cells[index]?.textContent.trim() ?? '';
    const vb = b.cells[index]?.dataset.value ?? b.cells[index]?.textContent.trim() ?? '';
    if (type === 'number') return factor * (Number(va) - Number(vb));
    return factor * collator.compare(va, vb);
  });

  for (const row of rows) {
    if (typeof tbody.moveBefore === 'function') tbody.moveBefore(row, null);
    else tbody.appendChild(row);
  }
  if (statusEl) {
    statusEl.textContent = `Sorted by ${button.textContent.trim()}, ${direction}, ${rows.length} rows`;
  }
}

return { renderTradeTableShell, sortTradeTableByButton };
});
__def("src/ui/journal-modal.js", () => {
// Unified Vest Journal Pro UI Controller (Dynamic Island + Native <dialog> Workstation).
// Shared identically by both the Chrome MV3 Content Script and the Standalone Interactive Demo.

const { ABOUT_CREDITS, DEFAULT_LOCALE, DEFAULT_THEME, EXT_VERSION } = __req("src/shared/constants.js");
const { t } = __req("src/shared/i18n.js");
const { getThemeMeta, normalizeThemeId, THEMES } = __req("src/shared/themes.js");
const { computeJournalStats, filterTrades, formatHktDateTime, formatHoldDuration, formatPrice, formatSignedUsd, getPnlClass, toHktDateStr } = __req("src/shared/journal-math.js");
const { computeReplayGeometry, getReplayBarCount, renderCandlestickReplaySvg, REPLAY_PAD } = __req("src/shared/candlestick-replay.js");
const { DEMO_REFERENCE_DATE, DEMO_REFERENCE_NOW_MS, DEMO_TRADES, generateTradeCandles } = __req("src/shared/demo-data.js");
const { renderDynamicIslandHtml } = __req("src/ui/dynamic-island.js");
const { renderAnalyticsStrip } = __req("src/ui/svg-charts.js");
const { renderPnlCalendar } = __req("src/ui/pnl-calendar.js");
const { renderTradeTableShell, sortTradeTableByButton } = __req("src/ui/trade-table.js");

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Crosshair overlay markup (re-created whenever the replay SVG is repainted).
const CROSSHAIR_HTML = `
  <div class="vjp-crosshair" hidden aria-hidden="true">
    <div class="vjp-crosshair-v"></div>
    <div class="vjp-crosshair-h"></div>
    <div class="vjp-crosshair-ohlc"></div>
    <div class="vjp-crosshair-x"></div>
    <div class="vjp-crosshair-y"></div>
  </div>
`;

function renderLocaleToggleHtml(locale) {
  const isZh = locale !== 'en';
  return `
    <div class="vjp-lang-seg" role="group" aria-label="${escapeHtml(t(locale, 'langLabel'))}">
      <button type="button" class="vjp-lang-opt ${isZh ? 'is-active' : ''}" data-set-locale="zh-HK" aria-pressed="${isZh ? 'true' : 'false'}">繁中</button>
      <button type="button" class="vjp-lang-opt ${!isZh ? 'is-active' : ''}" data-set-locale="en" aria-pressed="${!isZh ? 'true' : 'false'}">EN</button>
    </div>
  `;
}

function renderRefreshButtonHtml(locale, isRefreshing = false) {
  const label = t(locale, isRefreshing ? 'refreshing' : 'refreshBtn');
  return `
    <button type="button" class="vjp-btn-ghost vjp-refresh-btn ${isRefreshing ? 'is-spinning' : ''}" data-refresh-trades title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}" ${isRefreshing ? 'disabled aria-busy="true"' : ''}>
      <svg class="vjp-refresh-ico" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M13.5 8a5.5 5.5 0 1 1-1.35-3.6M13.5 2.5v2.9h-2.9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </button>
  `;
}

function renderThemePopoverHtml(popoverId, activeThemeId, locale) {
  const activeId = normalizeThemeId(activeThemeId);
  const items = THEMES.map((th) => {
    const isActive = th.id === activeId;
    const label = locale === 'en' ? th.name_en : th.name_zh;
    return `
      <button type="button" class="vjp-theme-opt ${isActive ? 'is-active' : ''}" data-select-theme="${escapeHtml(th.id)}" aria-pressed="${isActive ? 'true' : 'false'}">
        <span class="vjp-swatch-dot ${th.glass ? 'is-glass' : ''}" style="--sw-bg:${th.swatchBg};--sw-ac:${th.swatchAccent};--sw-bd:${th.swatchBorder};" aria-hidden="true"></span>
        <span class="vjp-theme-opt-label">${escapeHtml(label)}</span>
        ${
          isActive
            ? '<svg class="vjp-theme-check" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.5L6.5 11.5L12.5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
            : ''
        }
      </button>
    `;
  }).join('');

  return `
    <div id="${escapeHtml(popoverId)}" popover="auto" class="vjp-popover vjp-theme-popover anchored-overlay">
      <div class="vjp-popover-title">${escapeHtml(t(locale, 'themeTitle'))}</div>
      <p class="vjp-popover-desc">${escapeHtml(t(locale, 'themeSubtitle'))}</p>
      <div class="vjp-theme-list">${items}</div>
    </div>
  `;
}

function mountVestJournalApp({
  root = document.body,
  trades = [],
  notesMap = {},
  locale = DEFAULT_LOCALE,
  theme = DEFAULT_THEME,
  isDemo = false,
  demoDismissed = false,
  nowMs = Date.now(),
  referenceDate = null,
  openOnMount = false,
  onSaveNote = async () => {},
  onLocaleChange = async () => {},
  onThemeChange = async () => {},
  onTradeSelect = async () => ({ liveSynced: false }),
  onClearDemo = async () => {},
  onRestoreDemo = async () => {},
  onRefreshTrades = null,
} = {}) {
  const state = {
    trades: [...trades],
    notesMap: { ...notesMap },
    locale: locale === 'en' ? 'en' : 'zh-HK',
    theme: normalizeThemeId(theme),
    isDemo,
    demoDismissed,
    nowMs,
    referenceDate,
    calYear: null,
    calMonth: null,
    filters: { symbol: 'ALL', side: 'ALL', outcome: 'ALL', date: '', query: '' },
    selectedTradeId: trades[0]?.id || null,
    liveSyncedTradeId: null,
    noteSaves: new Map(),
    noteDraft: null,
    isRefreshing: false,
    lastRefreshAt: 0,
    chartViews: new Map(), // tradeId -> { start, count, yZoom, yPan }
    toastText: '',
  };

  function resetCalendar() {
    const d = new Date((state.trades[0]?.exitTime ?? state.nowMs) + 8 * 3600_000);
    state.calYear = d.getUTCFullYear();
    state.calMonth = d.getUTCMonth();
  }
  resetCalendar();

  const host = document.createElement('div');
  host.className = 'vjp-root';
  host.dataset.vjpUi = '1';
  host.dataset.vjpTheme = state.theme;

  const islandEl = document.createElement('div');
  islandEl.className = 'vjp-island';
  islandEl.setAttribute('role', 'region');
  islandEl.setAttribute('aria-label', 'Vest Journal Pro Dynamic Island');

  const islandPopoverHost = document.createElement('div');
  islandPopoverHost.className = 'vjp-island-popover-host';

  const dialog = document.createElement('dialog');
  dialog.className = 'vjp-dialog';
  dialog.id = 'vjp-journal-dialog';
  dialog.setAttribute('aria-labelledby', 'vjp-dialog-title');
  dialog.setAttribute('closedby', 'any');

  const toastEl = document.createElement('div');
  toastEl.className = 'vjp-toast';
  toastEl.setAttribute('role', 'status');
  toastEl.hidden = true;

  host.append(islandEl, islandPopoverHost, dialog, toastEl);
  root.append(host);

  // Fallback light-dismiss for browsers without native dialog closedby="any"
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    });
  }

  function getSelectedTrade(filtered) {
    return filtered.find((tr) => tr.id === state.selectedTradeId) || filtered[0] || null;
  }

  function renderIsland() {
    const stats = computeJournalStats(state.trades, state.referenceDate || toHktDateStr(state.nowMs));
    islandEl.innerHTML = renderDynamicIslandHtml({
      stats,
      locale: state.locale,
      nowMs: state.nowMs,
      isDemo: state.isDemo,
      theme: state.theme,
    });
    islandPopoverHost.innerHTML = renderThemePopoverHtml('vjp-island-theme-popover', state.theme, state.locale);
  }

  // ---- Candlestick replay viewport (TradingView-style pan / zoom) ----
  function getChartView(trade) {
    if (!trade) return null;
    let v = state.chartViews.get(trade.id);
    if (!v) {
      const total = getReplayBarCount(trade);
      v = { start: 0, count: total, yZoom: 1, yPan: 0 };
      state.chartViews.set(trade.id, v);
    }
    return v;
  }

  function clampChartView(v, total) {
    v.count = Math.max(Math.min(10, total), Math.min(total, Math.round(v.count)));
    v.start = Math.max(0, Math.min(total - v.count, Math.round(v.start)));
    v.yZoom = Math.max(0.25, Math.min(10, v.yZoom));
    v.yPan = Math.max(-6, Math.min(6, v.yPan));
    return v;
  }

  function renderReplaySection(selectedTrade) {
    if (!selectedTrade) {
      return `
        <section class="vjp-replay-pane">
          <div class="vjp-pane-head"><div class="vjp-pane-title">${escapeHtml(t(state.locale, 'replayTitle'))}</div></div>
          <div class="vjp-replay-empty">
            <div class="vjp-empty-title">${escapeHtml(t(state.locale, state.trades.length ? 'noTradesMatch' : 'emptyNoTrades'))}</div>
            <p class="vjp-empty-hint">${escapeHtml(t(state.locale, 'emptyNoTradesHint'))}</p>
            ${
              state.demoDismissed && !state.trades.length
                ? `<button type="button" class="vjp-btn-ghost" data-restore-demo>${escapeHtml(t(state.locale, 'restoreDemo'))}</button>`
                : ''
            }
          </div>
        </section>
      `;
    }

    const pnlClass = getPnlClass(selectedTrade.netPnl);
    const saved = state.notesMap[selectedTrade.id] || {};
    const saveLabel = state.noteSaves.get(selectedTrade.id)?.label || 'saveNote';
    const draft = state.noteDraft?.id === selectedTrade.id ? state.noteDraft : null;
    const noteVal = draft?.note ?? saved.note ?? selectedTrade.note ?? '';
    const tagsVal = draft?.tags ?? (saved.tags ?? selectedTrade.tags ?? []).join(', ');
    const liveSynced = state.liveSyncedTradeId === selectedTrade.id;
    const view = getChartView(selectedTrade);

    return `
      <section class="vjp-replay-pane" aria-label="${escapeHtml(t(state.locale, 'replayTitle'))}">
        <div class="vjp-pane-head">
          <div class="vjp-replay-title-group">
            <span class="vjp-pane-title">${escapeHtml(t(state.locale, 'replayTitle'))}</span>
            <span class="vjp-mono vjp-replay-sym">${escapeHtml(selectedTrade.symbol)}</span>
            <span class="vjp-side-tag ${selectedTrade.side === 'LONG' ? 'is-long' : 'is-short'}">${escapeHtml(selectedTrade.side)}</span>
            <span class="vjp-mono vjp-replay-pnl ${pnlClass}">${escapeHtml(formatSignedUsd(selectedTrade.netPnl))}</span>
          </div>
          <div class="vjp-replay-badges">
            <span class="vjp-status-pill ${liveSynced ? 'is-live' : ''}">
              ${escapeHtml(liveSynced ? t(state.locale, 'replayLiveSynced') : t(state.locale, 'replayBuiltinActive'))}
            </span>
          </div>
        </div>
        <div class="vjp-replay-meta">
          <span><strong>${escapeHtml(t(state.locale, 'replayEntry'))}:</strong> <em class="vjp-mono">${escapeHtml(formatPrice(selectedTrade.entryPrice))}</em> (${escapeHtml(formatHktDateTime(selectedTrade.entryTime))})</span>
          <span><strong>${escapeHtml(t(state.locale, 'replayExit'))}:</strong> <em class="vjp-mono">${escapeHtml(formatPrice(selectedTrade.exitPrice))}</em> (${escapeHtml(formatHktDateTime(selectedTrade.exitTime))})</span>
          <span><strong>${escapeHtml(t(state.locale, 'replayHold'))}:</strong> <em class="vjp-mono">${escapeHtml(formatHoldDuration(selectedTrade.entryTime, selectedTrade.exitTime))}</em></span>
        </div>
        <div class="vjp-replay-canvas" data-chart-id="${escapeHtml(selectedTrade.id)}">
          <div class="vjp-chart-stage" tabindex="0" role="application" aria-label="${escapeHtml(t(state.locale, 'replayTitle'))}">
            ${renderCandlestickReplaySvg(selectedTrade, { width: 840, height: 340, locale: state.locale, view })}
            ${CROSSHAIR_HTML}
          </div>
          <div class="vjp-chart-hud">
            <span class="vjp-chart-hint">${escapeHtml(t(state.locale, 'chartHint'))}</span>
            <button type="button" class="vjp-btn-ghost vjp-chart-reset" data-chart-reset>${escapeHtml(t(state.locale, 'chartReset'))}</button>
          </div>
        </div>
        <form class="vjp-note-editor" data-note-form="${escapeHtml(selectedTrade.id)}">
          <input type="text" class="vjp-note-input" name="note" value="${escapeHtml(noteVal)}" placeholder="${escapeHtml(t(state.locale, 'notePlaceholder'))}" aria-label="${escapeHtml(t(state.locale, 'colNotes'))}" />
          <input type="text" class="vjp-tag-input" name="tags" value="${escapeHtml(tagsVal)}" placeholder="${escapeHtml(t(state.locale, 'tagPlaceholder'))}" aria-label="Tags" />
          <button type="submit" class="vjp-btn-primary">${escapeHtml(t(state.locale, saveLabel))}</button>
        </form>
      </section>
    `;
  }

  function renderDialog() {
    const stats = computeJournalStats(state.trades, state.referenceDate || toHktDateStr(state.nowMs));
    const symbols = [...new Set(state.trades.map((tr) => tr.symbol))].sort();
    const filtered = filterTrades(state.trades, state.filters, state.notesMap);
    const selectedTrade = getSelectedTrade(filtered);

    const activeTheme = getThemeMeta(state.theme);
    const activeThemeLabel = state.locale === 'en' ? activeTheme.name_en : activeTheme.name_zh;

    dialog.innerHTML = `
      <div class="vjp-shell">
        <header class="vjp-toolbar">
          <div class="vjp-toolbar-left">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect x="1" y="1" width="14" height="14" rx="2.5" stroke="var(--vjp-border-strong, #2a3346)" stroke-width="1.3"/>
              <path d="M3.5 11L6.8 7.5L9.5 9.4L12.5 4.8" stroke="var(--vjp-pos, #10b981)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <h1 id="vjp-dialog-title" class="vjp-title">${escapeHtml(t(state.locale, 'appTitle'))}</h1>
            <span class="vjp-badge is-ro">${escapeHtml(t(state.locale, 'readOnlyBadge'))}</span>
            ${
              state.isDemo || state.trades.length
                ? `<span class="vjp-badge ${state.isDemo ? 'is-demo' : 'is-live'}">${escapeHtml(
                    state.isDemo ? t(state.locale, 'demoBadge') : t(state.locale, 'liveBadge')
                  )}</span>`
                : ''
            }
          </div>
          <div class="vjp-toolbar-right">
            ${
              state.isDemo
                ? `<button type="button" class="vjp-btn-ghost vjp-demo-clear" data-clear-demo title="${escapeHtml(t(state.locale, 'clearDemo'))}">${escapeHtml(t(state.locale, 'clearDemo'))}</button>`
                : ''
            }
            ${renderRefreshButtonHtml(state.locale, state.isRefreshing)}
            <button type="button" class="vjp-btn-ghost vjp-theme-trigger" popovertarget="vjp-dialog-theme-popover" title="${escapeHtml(t(state.locale, 'themeBtn'))}">
              <span class="vjp-swatch-dot ${activeTheme.glass ? 'is-glass' : ''}" style="--sw-bg:${activeTheme.swatchBg};--sw-ac:${activeTheme.swatchAccent};--sw-bd:${activeTheme.swatchBorder};" aria-hidden="true"></span>
              <span>${escapeHtml(activeThemeLabel)}</span>
            </button>
            ${renderLocaleToggleHtml(state.locale)}
            <button type="button" class="vjp-btn-ghost" popovertarget="vjp-about-popover">${escapeHtml(t(state.locale, 'about'))}</button>
            <button type="button" class="vjp-btn-close" data-close-dialog aria-label="${escapeHtml(t(state.locale, 'close'))}">&times;</button>
          </div>
        </header>

        ${renderThemePopoverHtml('vjp-dialog-theme-popover', state.theme, state.locale)}

        <div id="vjp-about-popover" popover="auto" class="vjp-popover anchored-overlay">
          <div class="vjp-popover-title">${escapeHtml(t(state.locale, 'aboutTitle'))} v${EXT_VERSION}</div>
          <p class="vjp-popover-desc">${escapeHtml(t(state.locale, 'aboutDesc'))}</p>
          <div class="vjp-popover-meta">${escapeHtml(ABOUT_CREDITS.license)} · ${escapeHtml(ABOUT_CREDITS.author)}</div>
          <div class="vjp-popover-partner">
            <div class="vjp-popover-k">${escapeHtml(t(state.locale, 'aboutPartnerLabel'))}</div>
            <div class="vjp-popover-v">${escapeHtml(t(state.locale, 'aboutDisclosure'))}</div>
            <a href="${escapeHtml(ABOUT_CREDITS.referralUrl)}" target="_blank" rel="noopener noreferrer" class="vjp-popover-link">${escapeHtml(t(state.locale, 'aboutOpenLink'))}</a>
          </div>
        </div>

        <div class="vjp-body">
          ${renderAnalyticsStrip(stats, state.locale)}
          <div class="vjp-workspace-split">
            ${renderPnlCalendar({
              year: state.calYear,
              month: state.calMonth,
              dailyMap: stats.dailyMap,
              selectedDate: state.filters.date,
              locale: state.locale,
            })}
            ${renderReplaySection(selectedTrade)}
          </div>
          ${renderTradeTableShell(filtered, {
            symbols,
            filters: state.filters,
            notesMap: state.notesMap,
            selectedTradeId: selectedTrade?.id || null,
            locale: state.locale,
          })}
        </div>
      </div>
    `;
  }

  function renderAll() {
    renderIsland();
    if (dialog.open) renderDialog();
  }

  // ---- Toast (capture feedback, demo clear) ----
  let toastTimer = 0;
  function showToast(msg) {
    state.toastText = msg;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
      setTimeout(() => {
        if (!toastEl.classList.contains('is-visible')) toastEl.hidden = true;
      }, 220);
    }, 2600);
  }

  // ---- Chart viewport: TradingView-style wheel pan / zoom, drag, crosshair ----
  function currentChartTrade() {
    const canvas = dialog.querySelector('.vjp-replay-canvas');
    if (!canvas) return null;
    const id = canvas.dataset.chartId;
    return state.trades.find((tr) => tr.id === id) || null;
  }

  function paintChart(trade) {
    const stage = dialog.querySelector('.vjp-chart-stage');
    if (!stage || !trade) return;
    const view = getChartView(trade);
    stage.innerHTML =
      renderCandlestickReplaySvg(trade, { width: 840, height: 340, locale: state.locale, view }) + CROSSHAIR_HTML;
  }

  let chartRaf = 0;
  function scheduleChartPaint() {
    if (chartRaf) return;
    chartRaf = requestAnimationFrame(() => {
      chartRaf = 0;
      const trade = currentChartTrade();
      if (trade) paintChart(trade);
    });
  }

  function svgPoint(stage, ev) {
    const rect = stage.getBoundingClientRect();
    return {
      rect,
      x: ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 840,
      y: ((ev.clientY - rect.top) / Math.max(1, rect.height)) * 340,
    };
  }

  function updateCrosshair(trade, ev) {
    const stage = dialog.querySelector('.vjp-chart-stage');
    const ch = stage?.querySelector('.vjp-crosshair');
    if (!stage || !ch || !trade) return;
    const geo = computeReplayGeometry(trade, getChartView(trade), { width: 840, height: 340 });
    const { rect, x, y } = svgPoint(stage, ev);
    const inPlot =
      x >= REPLAY_PAD.left && x <= 840 - REPLAY_PAD.right && y >= REPLAY_PAD.top && y <= 340 - REPLAY_PAD.bottom;
    if (!inPlot) {
      ch.hidden = true;
      return;
    }

    const barIdx = Math.round(geo.start + ((x - REPLAY_PAD.left) / geo.plotW) * geo.count - 0.5);
    const i = Math.max(0, Math.min(geo.total - 1, barIdx));
    const c = geo.candles[i];
    const px = (geo.xForIdx(i) / 840) * rect.width;
    const py = (y / 340) * rect.height;
    const price = geo.maxP - ((y - REPLAY_PAD.top) / geo.plotH) * (geo.maxP - geo.minP);

    ch.hidden = false;
    ch.querySelector('.vjp-crosshair-v').style.left = `${px}px`;
    ch.querySelector('.vjp-crosshair-h').style.top = `${py}px`;
    ch.querySelector('.vjp-crosshair-ohlc').textContent =
      `O ${formatPrice(c.open)}  H ${formatPrice(c.high)}  L ${formatPrice(c.low)}  C ${formatPrice(c.close)}`;
    ch.querySelector('.vjp-crosshair-ohlc').style.left = `${(geo.xForIdx(i) / 840) * rect.width}px`;
    ch.querySelector('.vjp-crosshair-x').textContent = formatHktDateTime(c.time).slice(6);
    ch.querySelector('.vjp-crosshair-x').style.left = `${px}px`;
    ch.querySelector('.vjp-crosshair-y').textContent = formatPrice(price);
    ch.querySelector('.vjp-crosshair-y').style.top = `${py}px`;
  }

  function resetChartView(trade) {
    const total = getReplayBarCount(trade);
    const v = getChartView(trade);
    v.start = 0;
    v.count = total;
    v.yZoom = 1;
    v.yPan = 0;
    paintChart(trade);
  }

  dialog.addEventListener(
    'wheel',
    (e) => {
      const stage = e.target.closest('.vjp-chart-stage');
      if (!stage) return;
      const trade = currentChartTrade();
      if (!trade) return;
      e.preventDefault();
      e.stopPropagation();

      const v = getChartView(trade);
      const total = getReplayBarCount(trade);
      const { x } = svgPoint(stage, e);
      const plotW = 840 - REPLAY_PAD.left - REPLAY_PAD.right;
      // TradingView-style: plain wheel = zoom in / zoom out around the cursor.
      // Shift-wheel (or a horizontal two-finger swipe) pans the time axis;
      // dragging pans both axes.
      const panModifier = e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey;
      const horizontalSwipe = !panModifier && !e.ctrlKey && !e.metaKey && !e.altKey && Math.abs(e.deltaX) > Math.abs(e.deltaY);

      if (panModifier || horizontalSwipe) {
        const delta = horizontalSwipe ? e.deltaX : e.deltaY;
        v.start += (delta / 100) * Math.max(1, v.count / 10);
      } else {
        const ratio = Math.max(0, Math.min(1, (x - REPLAY_PAD.left) / plotW));
        const anchorIdx = v.start + ratio * v.count;
        const factor = Math.exp(e.deltaY * 0.0018);
        const nextCount = Math.max(Math.min(6, total), Math.min(total, v.count * factor));
        v.count = nextCount;
        v.start = anchorIdx - ratio * nextCount;
      }

      clampChartView(v, total);
      scheduleChartPaint();
    },
    { passive: false }
  );

  let dragState = null;
  dialog.addEventListener('pointerdown', (e) => {
    const stage = e.target.closest('.vjp-chart-stage');
    if (!stage || e.button !== 0) return;
    const trade = currentChartTrade();
    if (!trade) return;
    const v = getChartView(trade);
    dragState = { x: e.clientX, y: e.clientY, id: trade.id, start: v.start, yPan: v.yPan, count: v.count, yZoom: v.yZoom, moved: false };
    stage.classList.add('is-dragging');
    const ch = stage.querySelector('.vjp-crosshair');
    if (ch) ch.hidden = true;
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  });

  dialog.addEventListener('pointermove', (e) => {
    const stage = e.target.closest('.vjp-chart-stage');
    if (!stage) return;
    const trade = currentChartTrade();
    if (!trade) return;

    if (dragState && dragState.id === trade.id) {
      const rect = stage.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      const dxBars = ((e.clientX - dragState.x) / w) * dragState.count;
      const dyFrac = (e.clientY - dragState.y) / h / dragState.yZoom;
      if (Math.abs(e.clientX - dragState.x) > 2 || Math.abs(e.clientY - dragState.y) > 2) dragState.moved = true;
      const v = getChartView(trade);
      v.start = dragState.start - dxBars;
      v.yPan = dragState.yPan + dyFrac;
      clampChartView(v, getReplayBarCount(trade));
      scheduleChartPaint();
      return;
    }

    updateCrosshair(trade, e);
  });

  const endDrag = (e) => {
    if (!dragState) return;
    const stage = dialog.querySelector('.vjp-chart-stage');
    if (stage) {
      stage.classList.remove('is-dragging');
      try {
        if (e && e.pointerId !== undefined) stage.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    dragState = null;
  };
  dialog.addEventListener('pointerup', endDrag);
  dialog.addEventListener('pointercancel', endDrag);
  dialog.addEventListener('pointerleave', (e) => {
    if (!dragState) {
      const ch = dialog.querySelector('.vjp-crosshair');
      if (ch) ch.hidden = true;
    }
  });

  dialog.addEventListener('dblclick', (e) => {
    const stage = e.target.closest('.vjp-chart-stage');
    if (!stage) return;
    const trade = currentChartTrade();
    if (trade) resetChartView(trade);
  });

  function openJournal() {
    renderDialog();
    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
  }

  function closeJournal() {
    if (dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }

  async function applyTheme(nextThemeId) {
    state.theme = normalizeThemeId(nextThemeId);
    host.dataset.vjpTheme = state.theme;
    await onThemeChange(state.theme);
    renderAll();
  }

  // Event delegation on Dynamic Island
  islandEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-vjp-expand]')) {
      openJournal();
    }
  });

  // Event delegation on Island Theme Popover
  islandPopoverHost.addEventListener('click', async (e) => {
    const themeOpt = e.target.closest('[data-select-theme]');
    if (!themeOpt) return;
    const pop = islandPopoverHost.querySelector('[popover]');
    if (pop && typeof pop.hidePopover === 'function') {
      try { pop.hidePopover(); } catch { /* ignore */ }
    }
    await applyTheme(themeOpt.dataset.selectTheme);
  });

  // Event delegation inside Dialog
  dialog.addEventListener('click', async (e) => {
    if (e.target.closest('[data-close-dialog]')) {
      closeJournal();
      return;
    }

    if (e.target.closest('[data-clear-demo]')) {
      state.isDemo = false;
      state.demoDismissed = true;
      state.trades = [];
      state.selectedTradeId = null;
      state.chartViews.clear();
      state.referenceDate = null;
      state.nowMs = Date.now();
      resetCalendar();
      await onClearDemo();
      renderAll();
      showToast(t(state.locale, 'demoCleared'));
      return;
    }

    if (e.target.closest('[data-restore-demo]')) {
      state.isDemo = true;
      state.demoDismissed = false;
      state.trades = [...DEMO_TRADES];
      state.selectedTradeId = DEMO_TRADES[0]?.id || null;
      state.referenceDate = DEMO_REFERENCE_DATE;
      state.nowMs = DEMO_REFERENCE_NOW_MS;
      resetCalendar();
      state.chartViews.clear();
      await onRestoreDemo();
      renderAll();
      return;
    }

    if (e.target.closest('[data-chart-reset]')) {
      const chartTrade = currentChartTrade();
      if (chartTrade) resetChartView(chartTrade);
      return;
    }

    if (e.target.closest('[data-refresh-trades]')) {
      if (state.isRefreshing || Date.now() - state.lastRefreshAt < 1200) return;
      if (typeof onRefreshTrades !== 'function') {
        showToast(t(state.locale, 'refreshNoEndpoint'));
        return;
      }
      state.isRefreshing = true;
      renderDialog();
      let res = null;
      try {
        res = await onRefreshTrades();
      } catch {
        res = { ok: false, reason: 'fetch_error' };
      } finally {
        state.isRefreshing = false;
        state.lastRefreshAt = Date.now();
        renderAll();
      }
      if (res?.ok && res.added > 0) {
        showToast(t(state.locale, 'refreshSynced').replace('{n}', String(res.added)));
      } else if (res?.ok) {
        showToast(t(state.locale, 'refreshUpToDate'));
      } else if (res?.reason === 'no_captured_endpoint' || res?.reason === 'bridge_unavailable') {
        showToast(t(state.locale, 'refreshNoEndpoint'));
      } else if (res?.reason !== 'in_flight') {
        showToast(t(state.locale, 'refreshFailed'));
      }
      return;
    }

    const themeOpt = e.target.closest('[data-select-theme]');
    if (themeOpt) {
      const pop = dialog.querySelector('#vjp-dialog-theme-popover');
      if (pop && typeof pop.hidePopover === 'function') {
        try { pop.hidePopover(); } catch { /* ignore */ }
      }
      await applyTheme(themeOpt.dataset.selectTheme);
      return;
    }

    const localeBtn = e.target.closest('[data-set-locale]');
    if (localeBtn) {
      const nextLocale = localeBtn.dataset.setLocale === 'en' ? 'en' : 'zh-HK';
      if (nextLocale !== state.locale) {
        state.locale = nextLocale;
        await onLocaleChange(state.locale);
        renderAll();
      }
      return;
    }

    if (e.target.closest('[data-cal-prev]')) {
      state.calMonth -= 1;
      if (state.calMonth < 0) {
        state.calMonth = 11;
        state.calYear -= 1;
      }
      renderDialog();
      return;
    }

    if (e.target.closest('[data-cal-next]')) {
      state.calMonth += 1;
      if (state.calMonth > 11) {
        state.calMonth = 0;
        state.calYear += 1;
      }
      renderDialog();
      return;
    }

    if (e.target.closest('[data-cal-clear]')) {
      state.filters.date = '';
      renderDialog();
      return;
    }

    const calCell = e.target.closest('[data-cal-date]');
    if (calCell) {
      const clickedDate = calCell.dataset.calDate;
      state.filters.date = state.filters.date === clickedDate ? '' : clickedDate;
      renderDialog();
      return;
    }

    const sortBtn = e.target.closest('[data-sort-col]');
    if (sortBtn) {
      const table = dialog.querySelector('#vjp-trade-table');
      const statusEl = dialog.querySelector('#vjp-table-status');
      sortTradeTableByButton(table, sortBtn, statusEl);
      return;
    }

    const row = e.target.closest('tr[data-trade-id]');
    if (row) {
      const id = row.dataset.tradeId;
      state.selectedTradeId = id;
      const tr = state.trades.find((x) => x.id === id);
      if (tr) {
        const res = await onTradeSelect(tr);
        state.liveSyncedTradeId = res?.liveSynced ? tr.id : null;
      }
      renderDialog();
      const selectedRow = dialog.querySelector(`tr[data-trade-id="${CSS.escape(id)}"]`);
      const tableScroll = dialog.querySelector('.vjp-table-scroll');
      if (selectedRow && tableScroll) {
        const rowBottom = selectedRow.offsetTop + selectedRow.offsetHeight;
        const viewTop = tableScroll.scrollTop;
        const viewBottom = viewTop + tableScroll.clientHeight;
        if (rowBottom > viewBottom) {
          tableScroll.scrollTop = rowBottom - tableScroll.clientHeight;
        } else if (selectedRow.offsetTop < viewTop) {
          tableScroll.scrollTop = selectedRow.offsetTop;
        }
      }
    }
  });

  dialog.addEventListener('keydown', async (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const row = e.target.closest('tr[data-trade-id]');
      if (row) {
        e.preventDefault();
        row.click();
      }
    }
  });

  dialog.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-filter]');
    if (!sel) return;
    state.filters[sel.dataset.filter] = sel.value;
    renderDialog();
  });

  dialog.addEventListener('input', (e) => {
    const form = e.target.closest('form[data-note-form]');
    if (form) {
      // A history observation or a delayed save acknowledgement can repaint the editor.
      state.noteDraft = { id: form.dataset.noteForm, note: form.elements.note.value, tags: form.elements.tags.value };
      return;
    }
    const inp = e.target.closest('input[data-filter="query"]');
    if (!inp) return;
    state.filters.query = inp.value;
    const cursor = inp.selectionStart;
    renderDialog();
    const nextInp = dialog.querySelector('input[data-filter="query"]');
    if (nextInp) {
      nextInp.focus();
      if (typeof cursor === 'number') nextInp.setSelectionRange(cursor, cursor);
    }
  });

  dialog.addEventListener('submit', async (e) => {
    const form = e.target.closest('form[data-note-form]');
    if (!form) return;
    e.preventDefault();
    const tradeId = form.dataset.noteForm;
    const note = form.elements.note.value.trim();
    const tags = form.elements.tags.value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const draft = state.noteDraft;
    const entry = { note, tags, updatedAt: Date.now() };
    // The form can be replaced while the worker is writing. Track the latest save per trade.
    const save = { label: 'saveNote' };
    state.noteSaves.set(tradeId, save);
    try {
      await onSaveNote(tradeId, entry);
    } catch {
      if (state.noteSaves.get(tradeId) !== save) return;
      save.label = 'saveFailed';
      renderDialog();
      return;
    }
    if (state.noteSaves.get(tradeId) !== save) return;
    if (draft?.id === tradeId && state.noteDraft === draft) state.noteDraft = null;
    state.notesMap[tradeId] = entry;
    save.label = 'saved';
    renderDialog();
    setTimeout(() => {
      if (state.noteSaves.get(tradeId) !== save) return;
      state.noteSaves.delete(tradeId);
      if (dialog.open) renderDialog();
    }, 1500);
  });

  renderAll();
  if (openOnMount) openJournal();

  return {
    openJournal,
    closeJournal,
    selectTrade(tradeId) {
      state.selectedTradeId = tradeId;
      renderDialog();
    },
    setTrades(nextTrades, { isDemo: nextDemo = false } = {}) {
      const firstLiveBatch = !nextDemo && (state.isDemo || !state.trades.length);
      state.trades = [...nextTrades];
      state.isDemo = nextDemo;
      if (!nextDemo) {
        state.demoDismissed = false;
        state.referenceDate = null;
        state.nowMs = Date.now();
      }
      if (firstLiveBatch) {
        state.filters = { symbol: 'ALL', side: 'ALL', outcome: 'ALL', date: '', query: '' };
        resetCalendar();
      }
      if (!state.trades.some((tr) => tr.id === state.selectedTradeId)) {
        state.selectedTradeId = state.trades[0]?.id || null;
      }
      renderAll();
    },
    toast(n) {
      showToast(t(state.locale, 'syncedToast').replace('{n}', String(n)));
    },
    setTheme(nextThemeId) {
      state.theme = normalizeThemeId(nextThemeId);
      host.dataset.vjpTheme = state.theme;
      renderAll();
    },
    tick(nextNowMs = Date.now()) {
      if (state.isDemo) return;
      state.nowMs = nextNowMs;
      renderIsland();
    },
    destroy() {
      host.remove();
    },
    elements: { host, islandEl, dialog },
  };
}

return { renderLocaleToggleHtml, renderRefreshButtonHtml, mountVestJournalApp };
});
__def("src/content/vest-readonly-client.js", () => {
// Isolated-world read-only storage & bridge client for Vest Journal Pro.
// Zero telemetry, zero order execution, zero token persistence.

const { DEFAULT_LOCALE, DEFAULT_THEME, STORAGE_KEYS } = __req("src/shared/constants.js");
const { toHktDateStr } = __req("src/shared/journal-math.js");
const { normalizeThemeId } = __req("src/shared/themes.js");

let bridgeCmdToken = null;
let bridgeInjected = false;

const MAX_BRIDGE_DETAIL_CHARS = 4_500_000;

function makeToken() {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return [...arr].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function isAllowedVestDataUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl || rawUrl.length > 300) return false;
  try {
    const u = new URL(rawUrl, 'https://next.vestmarkets.com');
    if (u.protocol !== 'https:') return false;
    if (!/(^|\.)vestmarkets\.com$/i.test(u.hostname)) return false;
    if (isIgnoredVestUrl(u.href)) return false;
    return true;
  } catch {
    return false;
  }
}

function parseFromPageEvent(e) {
  if (!e || typeof e.detail !== 'string' || e.detail.length > MAX_BRIDGE_DETAIL_CHARS) return null;
  try {
    const msg = JSON.parse(e.detail);
    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return null;
    if (!msg.data || typeof msg.data !== 'object') return null;
    return msg;
  } catch {
    return null;
  }
}

function injectReadOnlyBridge(onObservedTrades) {
  if (bridgeInjected) return;
  bridgeInjected = true;
  bridgeCmdToken = makeToken();

  window.addEventListener('vjp:from-page', (e) => {
    const msg = parseFromPageEvent(e);
    if (!msg) return;
    if (msg.type === 'vest-readonly-data' && typeof onObservedTrades === 'function') {
      const url = msg.data.url;
      if (!isAllowedVestDataUrl(url)) return;
      if (!msg.data.payload || typeof msg.data.payload !== 'object') return;
      const normalized = normalizeVestPayload(msg.data.payload, { url });
      if (normalized.length > 0) onObservedTrades(normalized);
    }
  });

  const s = document.createElement('script');
  s.src = chrome.runtime.getURL('src/content/vest-page-bridge.js');
  s.dataset.vjpNonce = bridgeCmdToken;
  s.async = false;
  s.addEventListener('load', () => s.remove(), { once: true });
  const root = document.head || document.documentElement;
  if (root) {
    root.append(s);
  } else {
    const observer = new MutationObserver(() => {
      if (!document.documentElement) return;
      observer.disconnect();
      document.documentElement.append(s);
    });
    observer.observe(document, { childList: true });
  }
}

/** Send a Layer A highlight request to the MAIN-world TradingView hook (with timeout fallback). */
function requestLiveChartHighlight(trade) {
  if (!bridgeCmdToken) return Promise.resolve({ liveSynced: false });
  const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      window.removeEventListener('vjp:from-page', onRes);
      resolve({ liveSynced: false });
    }, 600);

    function onRes(e) {
      const msg = parseFromPageEvent(e);
      if (!msg || msg.type !== 'highlight-result') return;
      if (typeof msg.data.requestId !== 'string' || msg.data.requestId !== requestId) return;
      clearTimeout(timer);
      window.removeEventListener('vjp:from-page', onRes);
      resolve({ liveSynced: Boolean(msg.data.liveSynced) });
    }

    const chartTrade = {
      side: trade.side,
      entryTime: trade.entryTime,
      exitTime: trade.exitTime,
      entryPrice: trade.entryPrice,
      exitPrice: trade.exitPrice,
      netPnl: trade.netPnl,
    };

    window.addEventListener('vjp:from-page', onRes);
    window.dispatchEvent(
      new CustomEvent('vjp:to-page', {
        detail: JSON.stringify({ token: bridgeCmdToken, type: 'highlight-trade', requestId, data: chartTrade }),
      })
    );
  });
}

/** Trigger a strictly read-only GET refresh via the MAIN-world bridge. */
function requestTradeHistoryRefresh({ timeoutMs = 6000 } = {}) {
  if (!bridgeCmdToken) return Promise.resolve({ ok: false, reason: 'bridge_unavailable', trades: [] });
  const requestId = `rf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      window.removeEventListener('vjp:from-page', onRes);
      resolve({ ok: false, reason: 'timeout', trades: [] });
    }, timeoutMs);

    function onRes(e) {
      const msg = parseFromPageEvent(e);
      if (!msg || msg.type !== 'refresh-result') return;
      if (typeof msg.data.requestId !== 'string' || msg.data.requestId !== requestId) return;
      clearTimeout(timer);
      window.removeEventListener('vjp:from-page', onRes);
      if (msg.data.ok !== true) {
        const reason = typeof msg.data.reason === 'string' ? msg.data.reason.slice(0, 64) : 'unknown';
        resolve({ ok: false, reason, trades: [] });
        return;
      }
      if (!isAllowedVestDataUrl(msg.data.url) || !msg.data.payload || typeof msg.data.payload !== 'object') {
        resolve({ ok: false, reason: 'invalid_response_url', trades: [] });
        return;
      }
      const trades = normalizeVestPayload(msg.data.payload, { url: msg.data.url });
      resolve({ ok: true, reason: 'ok', trades });
    }

    window.addEventListener('vjp:from-page', onRes);
    window.dispatchEvent(
      new CustomEvent('vjp:to-page', {
        detail: JSON.stringify({ token: bridgeCmdToken, type: 'refresh-trades', requestId }),
      })
    );
  });
}

const numOrNull = (v) => {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v !== 'number' && typeof v !== 'string') return null;
  const cleaned = typeof v === 'string' ? v.replace(/[,\s_$]/g, '') : v;
  if (cleaned === '') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
};

const firstNum = (obj, keys) => {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of keys) {
    const n = numOrNull(obj[k]);
    if (n !== null) return n;
  }
  return null;
};

const firstStr = (obj, keys) => {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  }
  return null;
};

/** Accept epoch ms, epoch seconds, microseconds or ISO strings — always return epoch ms. */
const toEpochMs = (v) => {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'string' && /[-:T]/.test(v) && !/^\d+$/.test(v)) {
    const parsed = Date.parse(v);
    return Number.isFinite(parsed) ? parsed : null;
  }
  const n = numOrNull(v);
  if (n === null || n <= 0) return null;
  if (n < 1e11) return Math.round(n * 1000); // epoch seconds
  if (n > 1e15) return Math.round(n / 1000); // epoch microseconds
  return Math.round(n);
};

/** First key that parses as a timestamp (accepts ISO strings, seconds, ms, µs). */
const firstTime = (obj, keys) => {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of keys) {
    const t = toEpochMs(obj[k]);
    if (t !== null) return t;
  }
  return null;
};

/** Flatten the common `{ order: {...}, position: {...}, ...row }` shapes into one view. */
function mergeRow(item) {
  const nested = [item.order, item.fill, item.trade, item.position, item.contract, item.instrument, item.market].filter(
    (o) => o && typeof o === 'object' && !Array.isArray(o)
  );
  return Object.assign({}, ...nested, item);
}

function readSymbol(row) {
  const candidates = [row.symbol, row.instrument, row.contract, row.market, row.pair, row.ticker, row.asset, row.baseAsset];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) return c.trim();
    if (c && typeof c === 'object') {
      const inner = c.symbol || c.ticker || c.name || c.code;
      if (typeof inner === 'string' && inner.trim()) return inner.trim();
    }
  }
  return 'UNKNOWN';
}

function pickArray(payload) {
  if (!payload || typeof payload !== 'object') return [];
  if (Array.isArray(payload)) return payload;
  const direct = ['positions', 'fills', 'trades', 'orders', 'history', 'items', 'results', 'records', 'activities', 'rows', 'data', 'list'];
  for (const k of direct) {
    const v = payload[k];
    if (Array.isArray(v) && v.length) return v;
    if (v && typeof v === 'object') {
      const nested = pickArray(v);
      if (nested.length) return nested;
    }
  }
  let best = [];
  for (const v of Object.values(payload)) {
    if (Array.isArray(v) && v.length > best.length && v[0] && typeof v[0] === 'object') best = v;
  }
  return best;
}

const IGNORED_VEST_ENDPOINT_RE =
  /\/(?:positions\/(?:open(?:ed)?|active|live|current)|(?:open(?:ed)?|active|live)-positions|orders\/(?:open(?:ed)?|active|pending|working)|(?:open(?:ed)?|active|pending|working)-orders|orderbook|depth|candles|klines|tickers|balances?)(?:[/?#]|$)/i;

const TRADE_ID_KEYS = ['tradeId', 'trade_id', 'positionId', 'position_id', 'orderId', 'order_id', 'fillId', 'fill_id', 'uuid'];

const NON_CLOSED_STATUS_RE =
  /^(OPEN|OPENED|ACTIVE|LIVE|PENDING|NEW|WORKING|UNFILLED|PARTIAL(?:LY)?_?FILLED|CANCEL(?:LED|ED)|REJECTED|EXPIRED)$/i;

/** Returns true if a Vest URL belongs to live/open positions, open orders, or market data. */
function isIgnoredVestUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const u = new URL(rawUrl, 'https://next.vestmarkets.com');
    return IGNORED_VEST_ENDPOINT_RE.test(u.pathname);
  } catch {
    return IGNORED_VEST_ENDPOINT_RE.test(rawUrl);
  }
}

/** Normalize Vest closed positions / fills / history payload into Vest Journal Pro trade records. */
function normalizeVestPayload(payload, { url = '', fromCache = false } = {}) {
  if (url && isIgnoredVestUrl(url)) return [];
  const arr = pickArray(payload).slice(0, 1000);
  const out = [];
  const seen = new Set();

  for (const raw of arr) {
    if (!raw || typeof raw !== 'object') continue;
    const row = mergeRow(raw);

    // Reject open / non-closed status rows explicitly
    if (row.isOpen === true || row.is_open === true || row.open === true) continue;
    if (row.isClosed === false || row.is_closed === false || row.closed === false) continue;
    const statusRaw = firstStr(row, ['status', 'state', 'positionStatus', 'position_status', 'orderStatus', 'order_status']);
    if (statusRaw && NON_CLOSED_STATUS_RE.test(statusRaw.trim())) continue;

    const entryTime =
      firstTime(row, ['entryTime', 'entry_time', 'openTime', 'open_time', 'openedAt', 'opened_at', 'openDate', 'open_date']) ??
      firstTime(row, ['createdAt', 'created_at']);
    // Strictly require a genuine close/exit/fill/execution timestamp — never fall back to updatedAt or createdAt.
    const exitTime = firstTime(row, [
      'exitTime', 'exit_time', 'closeTime', 'close_time', 'closedAt', 'closed_at', 'closeDate', 'close_date',
      'fillTime', 'fill_time', 'executedAt', 'executed_at',
    ]);
    if (exitTime === null) continue;

    const entryPrice = firstNum(row, [
      'entryPrice', 'entry_price', 'avgEntryPrice', 'avg_entry_price', 'openPrice', 'open_price',
      'entryPx', 'entry_px', 'avgOpenPrice', 'avg_open_price',
    ]);
    let exitPrice = firstNum(row, [
      'exitPrice', 'exit_price', 'avgExitPrice', 'avg_exit_price', 'closePrice', 'close_price',
      'exitPx', 'exit_px', 'fillPrice', 'fill_price',
    ]);
    // A pure fill record carries one price only — treat it as the exit if entryPrice is also present.
    if (exitPrice === null) exitPrice = firstNum(row, ['price', 'execPrice', 'exec_price']);

    if (entryPrice === null || exitPrice === null || entryPrice <= 0 || exitPrice <= 0) continue;
    const closedAt = exitTime;

    const sizeRaw = firstNum(row, [
      'size', 'qty', 'quantity', 'amount', 'volume', 'contracts', 'filledQty', 'filled_qty', 'executedQty', 'executed_qty',
    ]);
    const absSize = sizeRaw !== null ? Math.abs(sizeRaw) : 0;
    // A closing order's side is opposite to the position it closes.
    const positionSide = firstStr(row, ['positionSide', 'position_side']) ?? firstStr(row.position, ['side', 'direction']);
    const reportedSide = firstStr(row, ['side', 'direction', 'orderSide', 'order_side']);
    const sideRaw = positionSide ?? reportedSide;
    // Preserve the distinction between a BUY/SELL order and a directional
    // LONG/SHORT observation after both have been normalized and cached.
    const orderDirection = /^(BUY|BID)$/i.test(reportedSide) ? 'LONG'
      : /^(SELL|ASK)$/i.test(reportedSide) ? 'SHORT'
      : fromCache && ['LONG', 'SHORT'].includes(raw.orderDirection) ? raw.orderDirection : null;
    let side;
    if (sideRaw) {
      const s = sideRaw.toUpperCase();
      side = /SHORT|SELL|ASK/.test(s) ? 'SHORT' : 'LONG';
    } else if (sizeRaw !== null && sizeRaw < 0) {
      side = 'SHORT';
    } else if (row.isLong === false || row.long === false) {
      side = 'SHORT';
    } else {
      side = 'LONG';
    }

    let netPnl = firstNum(row, [
      'netPnl', 'net_pnl', 'realizedPnl', 'realisedPnl', 'realized_pnl', 'realised_pnl',
      'closedPnl', 'closed_pnl', 'rPnl', 'r_pnl', 'profit', 'profitLoss', 'profit_loss', 'pnl',
    ]);
    const fallbackPnl = (exitPrice - entryPrice) * absSize * (side === 'SHORT' ? -1 : 1);
    // Older caches stored the calculation but no provenance. Only infer it
    // on an exact match, and never override a known exchange value.
    const calculatedPnl = netPnl === null || (fromCache && (raw.calculatedPnl === true ||
      (raw.calculatedPnl === undefined && absSize > 0 && raw.netPnl === fallbackPnl)));
    if (netPnl === null) {
      if (!absSize) continue; // Unknown PnL is not a breakeven trade.
      netPnl = fallbackPnl;
      if (!Number.isFinite(netPnl)) continue;
    }

    const startMs = Math.min(entryTime ?? closedAt, closedAt);
    const fullSymbol = readSymbol(row);
    const symbol = fullSymbol.slice(0, 24);
    // Instrument and market metadata can have their own unrelated id.
    const id = firstStr(raw, ['id']) ?? firstStr(raw, TRADE_ID_KEYS) ?? firstStr(row, TRADE_ID_KEYS) ??
      firstStr(row.position, ['id']) ?? firstStr(row.trade, ['id']) ??
      firstStr(row.fill, ['id']) ?? firstStr(row.order, ['id']) ??
      `${symbol}-${closedAt}-${side}-${startMs}`;
    // Reproduce the old flattened ID while the original nested fields are available.
    // The worker receives normalized rows, so retain the hint through that second pass.
    const legacyId = (fromCache && firstStr(raw, ['legacyId'])) ||
      (firstStr(row, ['id', ...TRADE_ID_KEYS]) ?? `${fullSymbol}-${closedAt}`).slice(0, 64);
    const sourceId = fromCache && firstStr(raw, ['sourceId']);
    const key = `${id}|${closedAt}`;
    if (seen.has(key)) continue;
    seen.add(key);

    out.push({
      id,
      ...(legacyId !== id && { legacyId }),
      ...(sourceId && { sourceId }),
      ...(sourceId && Array.isArray(raw.supersededIds) && {
        supersededIds: raw.supersededIds.filter(id => typeof id === 'string' && id !== sourceId),
      }),
      symbol,
      side,
      orderDirection,
      ...(positionSide && { positionSide: side }),
      entryTime: startMs,
      exitTime: closedAt,
      entryPrice,
      exitPrice,
      size: absSize || null,
      netPnl,
      calculatedPnl,
      tags: Array.isArray(row.tags) ? row.tags : [],
      note: typeof row.note === 'string' ? row.note : '',
      dateStr: toHktDateStr(closedAt),
    });
  }

  out.sort((a, b) => b.exitTime - a.exitTime);
  return out;
}

function signatureKey(trade, side) {
  return `sig:${trade.symbol || 'UNKNOWN'}|${side || 'LONG'}|${trade.entryTime || 0}|${trade.exitTime || 0}`;
}

/** Stable deduplication key for a normalized trade record. */
function getTradeKey(trade) {
  if (!trade || typeof trade !== 'object') return '';
  // An upgraded row keeps its original id for note and selection lookups.
  const id = String(trade.sourceId || trade.id || '').trim();
  const synthetic = `${trade.symbol}-${trade.exitTime}`;
  const signatureId = `${synthetic}-${trade.side}-${trade.entryTime}`;
  if (id && id !== synthetic && id !== signatureId) return `id:${id}`;
  return signatureKey(trade, trade.side);
}

/** Sanitize cached trade records (drops any pre-v1.0.4 corrupted rows with zero/negative prices or open status). */
function sanitizeCachedTrades(rawTrades) {
  if (!Array.isArray(rawTrades) || rawTrades.length === 0) return [];
  return normalizeVestPayload(rawTrades, { fromCache: true });
}

function sameClose(a, b) {
  return a.symbol === b.symbol && a.entryTime === b.entryTime && a.exitTime === b.exitTime;
}

function sameFill(a, b) {
  // A legacy instrument ID alone can refer to many closes. Side and PnL may be corrected.
  return sameClose(a, b) && a.entryPrice === b.entryPrice && a.exitPrice === b.exitPrice &&
    // Older captures defaulted missing size to one. Either tab may still have that row.
    (a.size === b.size || (a.size === 1 && b.size === null) || (a.size === null && b.size === 1));
}

function isReplay(owner, tr) {
  return sameFill(owner, tr) && (owner.side === tr.side ||
    (owner.positionSide && !tr.positionSide && (tr.orderDirection || owner.orderDirection === tr.side)));
}

function reconcileLegacyKeys(map, byId, incoming) {
  // Decide matches for the whole batch so an opposite-side fill cannot steal an exact match.
  const incomingKeys = new Set(incoming.map(getTradeKey));
  const upgrades = new Map();
  for (const tr of incoming) {
    const key = getTradeKey(tr);
    // A refresh can also bring back a row already upgraded by another tab.
    let candidate = byId.get(tr.sourceId ? tr.id : tr.legacyId);
    // A new trade ID may supersede a position ID. Never displace another
    // known current ID, or reinterpret a confirmed opposite position.
    if (candidate?.sourceId && map.has(key)) candidate = null;
    if (!candidate && !map.has(key) && tr.positionSide && key.startsWith('sig:')) {
      const opposite = map.get(signatureKey(tr, tr.side === 'LONG' ? 'SHORT' : 'LONG'));
      if (opposite?.orderDirection && !opposite.positionSide) candidate = opposite;
    }
    if (!candidate || !sameFill(candidate, tr)) continue;
    if (candidate.side !== tr.side) {
      // A pre-upgrade synthetic ID has no provenance. Only correct it if
      // the new observation also identifies its original closing order.
      const oldSynthetic = !candidate.sourceId && candidate.id === `${candidate.symbol}-${candidate.exitTime}`;
      if (!tr.positionSide || candidate.positionSide || tr.orderDirection !== candidate.side ||
          (!candidate.orderDirection && !oldSynthetic)) continue;
    }
    const oldKey = getTradeKey(candidate);
    if (incomingKeys.has(oldKey)) continue;
    const match = upgrades.get(oldKey);
    if (!match || (match.side !== candidate.side && tr.side === candidate.side)) {
      upgrades.set(oldKey, tr);
    }
  }
  for (const [oldKey, tr] of upgrades) {
    map.set(getTradeKey(tr), map.get(oldKey));
    map.delete(oldKey);
  }
}

/** Upsert newly observed closed trades into existing cached trades by stable trade key. */
function mergeTrades(existingTrades = [], incomingTrades = []) {
  const map = new Map();
  const byId = new Map();
  const superseded = new Map();
  for (const { legacyId, ...tr } of sanitizeCachedTrades(existingTrades)) {
    map.set(getTradeKey(tr), tr);
    byId.set(tr.id, tr);
    for (const id of tr.supersededIds || []) superseded.set(id, tr);
  }
  const incoming = sanitizeCachedTrades(incomingTrades).map(tr => {
    const current = superseded.get(tr.sourceId || tr.id);
    // Either endpoint can report corrections. Route known aliases through the
    // normal upsert without changing the current key or the original note ID.
    if (!current || map.has(getTradeKey(tr)) || !sameClose(current, tr) ||
        (current.positionSide && tr.positionSide && current.positionSide !== tr.positionSide)) return tr;
    return { ...tr, sourceId: current.sourceId };
  });
  reconcileLegacyKeys(map, byId, incoming);
  for (const { legacyId, ...tr } of incoming) {
    const key = getTradeKey(tr);
    const prev = map.get(key);
    if (prev) {
      // Remember replaced IDs across tabs. IDs first seen together can be distinct fills.
      const sourceId = tr.sourceId || tr.id;
      if (prev.sourceId && (prev.sourceId !== sourceId || tr.supersededIds)) {
        const ids = new Set([...(prev.supersededIds || []), prev.sourceId, ...(tr.supersededIds || [])]);
        ids.delete(sourceId);
        tr.supersededIds = [...ids];
      }
      // Unconfirmed legacy rows could contain a calculation with the wrong sign.
      const legacy = !prev.sourceId && !prev.positionSide && getTradeKey(prev) !== key;
      if (!legacy && tr.calculatedPnl && !prev.calculatedPnl) {
        tr.netPnl = prev.netPnl;
        tr.calculatedPnl = false;
      }
      if (prev.positionSide && !tr.positionSide) {
        if (tr.calculatedPnl && tr.side !== prev.positionSide) tr.netPnl = -tr.netPnl;
        tr.side = prev.positionSide;
      }
      map.set(key, {
        ...prev,
        ...tr,
        id: prev.id,
        ...(prev.id !== tr.id && { sourceId }),
        tags: tr.tags && tr.tags.length > 0 ? tr.tags : prev.tags || [],
        note: tr.note ? tr.note : prev.note || '',
      });
    } else if (byId.get(tr.id)?.sourceId) {
      // The original signature is already a note ID on a corrected row. Ignore a replay
      // of its weaker observation, but give a confirmed opposite fill its own note ID.
      if (isReplay(byId.get(tr.id), tr)) continue;
      map.set(key, { ...tr, id: key, sourceId: tr.id });
    } else {
      map.set(key, tr);
    }
  }
  return [...map.values()].sort((a, b) => b.exitTime - a.exitTime).slice(0, 1000);
}

async function loadLocalJournalState() {
  try {
    const res = await chrome.storage.local.get([
      STORAGE_KEYS.locale,
      STORAGE_KEYS.theme,
      STORAGE_KEYS.notes,
      STORAGE_KEYS.cachedTrades,
      STORAGE_KEYS.demoDismissed,
    ]);
    const rawCached = Array.isArray(res[STORAGE_KEYS.cachedTrades]) ? res[STORAGE_KEYS.cachedTrades] : [];
    const cachedTrades = sanitizeCachedTrades(rawCached);
    if (rawCached.length > 0 && cachedTrades.length !== rawCached.length) {
      // Persist cleaned cache immediately so pre-v1.0.4 corrupted rows are removed on first load.
      await saveLocalCachedTrades([]); // Re-sanitize the latest storage state inside the worker.
    }
    return {
      locale: res[STORAGE_KEYS.locale] || DEFAULT_LOCALE,
      theme: normalizeThemeId(res[STORAGE_KEYS.theme] || DEFAULT_THEME),
      notesMap: res[STORAGE_KEYS.notes] || {},
      demoDismissed: Boolean(res[STORAGE_KEYS.demoDismissed]),
      cachedTrades,
    };
  } catch {
    return { locale: DEFAULT_LOCALE, theme: DEFAULT_THEME, notesMap: {}, cachedTrades: [], demoDismissed: false };
  }
}

async function saveLocalCachedTrades(trades) {
  try {
    const result = await chrome.runtime.sendMessage({ type: 'vjp-merge-trades', trades });
    return result?.ok === true;
  } catch {
    return false;
  }
}

async function saveLocalDemoDismissed(flag) {
  try {
    await chrome.storage.local.set({ [STORAGE_KEYS.demoDismissed]: Boolean(flag) });
  } catch {
    // ignore
  }
}

async function saveLocalNote(tradeId, entry) {
  const result = await chrome.runtime.sendMessage({ type: 'vjp-save-note', tradeId, entry });
  if (!result?.ok) throw new Error('NOTE_SAVE_FAILED');
}

async function saveLocalLocale(locale) {
  try {
    await chrome.storage.local.set({ [STORAGE_KEYS.locale]: locale });
  } catch {
    // ignore
  }
}

async function saveLocalTheme(themeId) {
  try {
    await chrome.storage.local.set({ [STORAGE_KEYS.theme]: normalizeThemeId(themeId) });
  } catch {
    // ignore
  }
}

return { injectReadOnlyBridge, requestLiveChartHighlight, requestTradeHistoryRefresh, isIgnoredVestUrl, normalizeVestPayload, getTradeKey, sanitizeCachedTrades, mergeTrades, loadLocalJournalState, saveLocalCachedTrades, saveLocalDemoDismissed, saveLocalNote, saveLocalLocale, saveLocalTheme };
});
__def("src/content/main.js", () => {
// Content Script Entry Point on https://next.vestmarkets.com/*
// Mounts the Dynamic Island & Pro Trade Journal modal (100% read-only).

const { DEMO_REFERENCE_DATE, DEMO_REFERENCE_NOW_MS, DEMO_TRADES } = __req("src/shared/demo-data.js");
const { mountVestJournalApp } = __req("src/ui/journal-modal.js");
const { injectReadOnlyBridge, loadLocalJournalState, mergeTrades, requestLiveChartHighlight, requestTradeHistoryRefresh, saveLocalCachedTrades, saveLocalDemoDismissed, saveLocalLocale, saveLocalNote, saveLocalTheme } = __req("src/content/vest-readonly-client.js");

(async () => {
  if (document.querySelector('[data-vjp-ui="1"]')) return;

  // The bridge installs at document_start (before Vest's SPA boots), so the very
  // first closed-position / fills history requests are observed. The UI mounts later,
  // once <body> exists — anything captured in between is queued and merged once cache loads.
  let app = null;
  let stateLoaded = false;
  let liveTrades = [];
  const pendingBatches = [];

  function onObservedTrades(observedTrades) {
    if (!observedTrades || observedTrades.length === 0) return;
    if (!stateLoaded) {
      pendingBatches.push(observedTrades);
      return;
    }
    const previousIds = new Set(liveTrades.map((tr) => tr.id));
    liveTrades = mergeTrades(liveTrades, observedTrades);
    void saveLocalCachedTrades(observedTrades);
    if (app) {
      app.setTrades(liveTrades, { isDemo: false });
      const added = liveTrades.filter((tr) => !previousIds.has(tr.id)).length;
      if (added) app.toast(String(added));
    }
  }

  injectReadOnlyBridge(onObservedTrades);

  await new Promise((resolve) => {
    if (document.body) {
      resolve();
      return;
    }
    const ready = () => {
      if (!document.body) return;
      mo.disconnect();
      document.removeEventListener('DOMContentLoaded', ready);
      resolve();
    };
    const mo = new MutationObserver(ready);
    mo.observe(document, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', ready, { once: true });
  });

  const saved = await loadLocalJournalState();
  liveTrades = saved.cachedTrades;
  stateLoaded = true;
  if (pendingBatches.length > 0) {
    for (const batch of pendingBatches) {
      liveTrades = mergeTrades(liveTrades, batch);
      void saveLocalCachedTrades(batch);
    }
    pendingBatches.length = 0;
  }

  const hasLiveSession = liveTrades.length > 0;
  const initialTrades = hasLiveSession ? liveTrades : saved.demoDismissed ? [] : DEMO_TRADES;
  const isDemo = !hasLiveSession && !saved.demoDismissed;

  async function handleRefreshTrades() {
    const previousIds = new Set(liveTrades.map((tr) => tr.id));
    const latestSaved = await loadLocalJournalState();
    liveTrades = mergeTrades(liveTrades, latestSaved.cachedTrades);
    const res = await requestTradeHistoryRefresh();
    let persisted = true;
    if (res.ok && res.trades.length > 0) {
      liveTrades = mergeTrades(liveTrades, res.trades);
      persisted = await saveLocalCachedTrades(res.trades);
    }
    if (liveTrades.length > 0 && app) app.setTrades(liveTrades, { isDemo: false });
    if (!persisted) return { ok: false, reason: 'storage_error', total: liveTrades.length };
    if (!res.ok) return { ok: false, reason: res.reason || 'no_captured_endpoint', total: liveTrades.length };
    const added = liveTrades.filter((tr) => !previousIds.has(tr.id)).length;
    return { ok: true, added, total: liveTrades.length };
  }

  app = mountVestJournalApp({
    root: document.body,
    trades: initialTrades,
    notesMap: saved.notesMap,
    locale: saved.locale,
    theme: saved.theme,
    isDemo,
    demoDismissed: saved.demoDismissed,
    nowMs: isDemo ? DEMO_REFERENCE_NOW_MS : Date.now(),
    referenceDate: isDemo ? DEMO_REFERENCE_DATE : null,
    openOnMount: false,
    onSaveNote: saveLocalNote,
    onLocaleChange: saveLocalLocale,
    onThemeChange: saveLocalTheme,
    onClearDemo: () => saveLocalDemoDismissed(true),
    onRestoreDemo: () => saveLocalDemoDismissed(false),
    onTradeSelect: (trade) => requestLiveChartHighlight(trade),
    onRefreshTrades: handleRefreshTrades,
  });

  // Refresh Dynamic Island Red Folder countdown every 30s in live mode
  setInterval(() => {
    app.tick(Date.now());
  }, 30_000);

  // Allow extension popup to open the Journal modal
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'vjp-open-journal') {
      app.openJournal();
    }
  });
})();

return {  };
});
__req("src/content/main.js");
})();
