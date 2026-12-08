// Isolated-world read-only storage & bridge client for Vest Journal Pro.
// Zero telemetry, zero order execution, zero token persistence.

import { DEFAULT_LOCALE, DEFAULT_THEME, STORAGE_KEYS } from '../shared/constants.js';
import { toHktDateStr } from '../shared/journal-math.js';
import { normalizeThemeId } from '../shared/themes.js';

let bridgeNonce = null;
let bridgeInjected = false;

function makeNonce() {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return [...arr].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function injectReadOnlyBridge(onObservedTrades) {
  if (bridgeInjected) return;
  bridgeInjected = true;
  bridgeNonce = makeNonce();

  window.addEventListener('vjp:from-page', (e) => {
    let msg;
    try {
      msg = JSON.parse(e.detail);
    } catch {
      return;
    }
    if (!msg || msg.nonce !== bridgeNonce) return;
    if (msg.type === 'vest-readonly-data' && typeof onObservedTrades === 'function') {
      const normalized = normalizeVestPayload(msg.data?.payload);
      if (normalized.length > 0) onObservedTrades(normalized);
    }
  });

  const s = document.createElement('script');
  s.src = chrome.runtime.getURL('src/content/vest-page-bridge.js');
  s.dataset.vjpNonce = bridgeNonce;
  s.async = false;
  s.addEventListener('load', () => s.remove(), { once: true });
  (document.head || document.documentElement).append(s);
}

/** Send a Layer A highlight request to the MAIN-world TradingView hook (with timeout fallback). */
export function requestLiveChartHighlight(trade) {
  if (!bridgeNonce) return Promise.resolve({ liveSynced: false });
  const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      window.removeEventListener('vjp:from-page', onRes);
      resolve({ liveSynced: false });
    }, 600);

    function onRes(e) {
      let msg;
      try {
        msg = JSON.parse(e.detail);
      } catch {
        return;
      }
      if (!msg || msg.nonce !== bridgeNonce || msg.type !== 'highlight-result') return;
      if (msg.data?.requestId !== requestId) return;
      clearTimeout(timer);
      window.removeEventListener('vjp:from-page', onRes);
      resolve({ liveSynced: Boolean(msg.data?.liveSynced) });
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
        detail: JSON.stringify({ nonce: bridgeNonce, type: 'highlight-trade', requestId, data: chartTrade }),
      })
    );
  });
}

/** Normalize Vest v3 closed positions / fills payload into Vest Journal Pro trade records. */
export function normalizeVestPayload(payload) {
  const rawArr = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.positions)
      ? payload.positions
      : Array.isArray(payload?.items)
        ? payload.items
        : Array.isArray(payload?.results)
          ? payload.results
          : [];
  const arr = rawArr.slice(0, 500);

  const out = [];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const entryPrice = Number(item.entryPrice ?? item.avgEntryPrice ?? item.openPrice);
    const exitPrice = Number(item.exitPrice ?? item.closePrice ?? item.avgExitPrice);
    const entryTime = Number(item.entryTime ?? item.openTime ?? item.createdAt);
    const exitTime = Number(item.exitTime ?? item.closeTime ?? item.closedAt ?? item.updatedAt);
    const size = Math.abs(Number(item.size ?? item.qty ?? item.amount ?? 0));
    const netPnl = Number(item.realizedPnl ?? item.pnl ?? item.netPnl);
    if (!Number.isFinite(entryPrice) || !Number.isFinite(exitPrice) || !Number.isFinite(exitTime)) continue;

    const sideRaw = String(item.side ?? (item.isLong ? 'LONG' : 'SHORT')).toUpperCase();
    const side = sideRaw.includes('SHORT') || sideRaw === 'SELL' ? 'SHORT' : 'LONG';

    out.push({
      id: String(item.id || item.positionId || `${item.symbol}-${exitTime}`).slice(0, 64),
      symbol: String(item.symbol || 'BTC-PERP').slice(0, 24),
      side,
      entryTime: Number.isFinite(entryTime) ? entryTime : exitTime - 1800_000,
      exitTime,
      entryPrice,
      exitPrice,
      size: size || 1,
      netPnl: Number.isFinite(netPnl) ? netPnl : 0,
      tags: [],
      note: '',
      dateStr: toHktDateStr(exitTime),
    });
  }
  return out;
}

export async function loadLocalJournalState() {
  try {
    const res = await chrome.storage.local.get([
      STORAGE_KEYS.locale,
      STORAGE_KEYS.theme,
      STORAGE_KEYS.notes,
      STORAGE_KEYS.cachedTrades,
    ]);
    return {
      locale: res[STORAGE_KEYS.locale] || DEFAULT_LOCALE,
      theme: normalizeThemeId(res[STORAGE_KEYS.theme] || DEFAULT_THEME),
      notesMap: res[STORAGE_KEYS.notes] || {},
      cachedTrades: Array.isArray(res[STORAGE_KEYS.cachedTrades])
        ? normalizeVestPayload(res[STORAGE_KEYS.cachedTrades])
        : [],
    };
  } catch {
    return { locale: DEFAULT_LOCALE, theme: DEFAULT_THEME, notesMap: {}, cachedTrades: [] };
  }
}

export async function saveLocalNote(tradeId, entry) {
  try {
    const res = await chrome.storage.local.get([STORAGE_KEYS.notes]);
    const notes = { ...(res[STORAGE_KEYS.notes] || {}), [tradeId]: entry };
    await chrome.storage.local.set({ [STORAGE_KEYS.notes]: notes });
  } catch {
    // ignore
  }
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
