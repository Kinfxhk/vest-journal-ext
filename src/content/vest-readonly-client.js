// Isolated-world read-only storage & bridge client for Vest Journal Pro.
// Zero telemetry, zero order execution, zero token persistence.

import { DEFAULT_LOCALE, DEFAULT_THEME, STORAGE_KEYS } from '../shared/constants.js';
import { toHktDateStr } from '../shared/journal-math.js';
import { normalizeThemeId } from '../shared/themes.js';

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

export function injectReadOnlyBridge(onObservedTrades) {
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
export function requestLiveChartHighlight(trade) {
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
export function requestTradeHistoryRefresh({ timeoutMs = 6000 } = {}) {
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
export function isIgnoredVestUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const u = new URL(rawUrl, 'https://next.vestmarkets.com');
    return IGNORED_VEST_ENDPOINT_RE.test(u.pathname);
  } catch {
    return IGNORED_VEST_ENDPOINT_RE.test(rawUrl);
  }
}

/** Normalize Vest closed positions / fills / history payload into Vest Journal Pro trade records. */
export function normalizeVestPayload(payload, { url = '', fromCache = false } = {}) {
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
export function getTradeKey(trade) {
  if (!trade || typeof trade !== 'object') return '';
  // An upgraded row keeps its original id for note and selection lookups.
  const id = String(trade.sourceId || trade.id || '').trim();
  const synthetic = `${trade.symbol}-${trade.exitTime}`;
  const signatureId = `${synthetic}-${trade.side}-${trade.entryTime}`;
  if (id && id !== synthetic && id !== signatureId) return `id:${id}`;
  return signatureKey(trade, trade.side);
}

/** Sanitize cached trade records (drops any pre-v1.0.4 corrupted rows with zero/negative prices or open status). */
export function sanitizeCachedTrades(rawTrades) {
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
export function mergeTrades(existingTrades = [], incomingTrades = []) {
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

export async function loadLocalJournalState() {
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

export async function saveLocalCachedTrades(trades) {
  try {
    const result = await chrome.runtime.sendMessage({ type: 'vjp-merge-trades', trades });
    return result?.ok === true;
  } catch {
    return false;
  }
}

export async function saveLocalDemoDismissed(flag) {
  try {
    await chrome.storage.local.set({ [STORAGE_KEYS.demoDismissed]: Boolean(flag) });
  } catch {
    // ignore
  }
}

export async function saveLocalNote(tradeId, entry) {
  const result = await chrome.runtime.sendMessage({ type: 'vjp-save-note', tradeId, entry });
  if (!result?.ok) throw new Error('NOTE_SAVE_FAILED');
}

export async function saveLocalLocale(locale) {
  try {
    await chrome.storage.local.set({ [STORAGE_KEYS.locale]: locale });
  } catch {
    // ignore
  }
}

export async function saveLocalTheme(themeId) {
  try {
    await chrome.storage.local.set({ [STORAGE_KEYS.theme]: normalizeThemeId(themeId) });
  } catch {
    // ignore
  }
}
