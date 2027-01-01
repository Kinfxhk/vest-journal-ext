// Realistic multi-week Vest perps demo trade history (Nov-Dec 2026) + deterministic OHLCV candle generator.
// Pure ES module (zero DOM/chrome dependencies).

import { toHktDateStr } from './journal-math.js';

function hktMs(dateStr, timeStr) {
  return Date.parse(`${dateStr}T${timeStr}:00+08:00`);
}

export const DEMO_REFERENCE_NOW_MS = hktMs('2026-12-08', '16:30');
export const DEMO_REFERENCE_DATE = '2026-12-08';

export const DEMO_TRADES = Object.freeze([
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
export function generateTradeCandles(trade, { barsBefore = 14, barsInside = 18, barsAfter = 10 } = {}) {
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
