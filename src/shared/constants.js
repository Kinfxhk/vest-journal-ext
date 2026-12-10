// Shared constants & static metadata for Vest Journal Pro.
// Strictly 100% read-only: zero order/trade execution endpoints, zero telemetry.

export const EXT_NAME = 'Vest Journal Pro';
export const EXT_VERSION = '1.0.4';
export const DEFAULT_LOCALE = 'zh-HK';
export const DEFAULT_THEME = 'terminal-slate';

export const STORAGE_KEYS = Object.freeze({
  locale: 'vjp_locale',
  theme: 'vjp_theme',
  notes: 'vjp_trade_notes', // { [tradeId]: { note: string, tags: string[], updatedAt: number } }
  cachedTrades: 'vjp_cached_trades',
  demoDismissed: 'vjp_demo_dismissed',
  islandCollapsed: 'vjp_island_collapsed',
});

export const VEST_URLS = Object.freeze({
  appOrigin: 'https://next.vestmarkets.com',
  apiGateway: 'https://api-gateway.hz.vestmarkets.com',
});

// Static About / Credits metadata (informational only; never mutates checkout or coupon inputs).
export const ABOUT_CREDITS = Object.freeze({
  author: 'KINFX',
  code: 'KINFX',
  referralUrl: 'https://next.vestmarkets.com/r/kinfx',
  tiers: 'Eval 10% / Instant 5%',
  disclosure: 'Affiliate · Simulated Trading · NFA',
  license: 'MIT License',
});
