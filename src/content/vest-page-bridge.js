// Vest Journal Pro — MAIN-world 100% Read-Only Page Bridge
// 1. Passively observes Vest read-only trade/position payloads (zero POST/PUT/DELETE, zero checkout mutation).
// 2. Layer A Chart Hook: detects TradingView charting_library/v2 activeChart() and draws Entry/Exit markers + connecting trend_line.

(() => {
  if (window.__VJP_BRIDGE_INSTALLED__) return;
  window.__VJP_BRIDGE_INSTALLED__ = true;

  const scriptEl = document.currentScript;
  const nonce = scriptEl?.dataset?.vjpNonce || '';
  if (scriptEl) scriptEl.removeAttribute('data-vjp-nonce');
  if (!nonce) return;
  const vjpShapes = [];

  function emitToContent(type, data) {
    window.dispatchEvent(
      new CustomEvent('vjp:from-page', {
        detail: JSON.stringify({ nonce, type, data }),
      })
    );
  }

  function findTvChart() {
    // 1. Check direct iframe host objects
    const iframes = document.querySelectorAll('iframe[id^="tradingview_"]');
    for (const frame of iframes) {
      try {
        const host = frame.id ? window[frame.id] : null;
        if (host && typeof host.activeChart === 'function') return host.activeChart();
        if (frame.contentWindow && typeof frame.contentWindow.activeChart === 'function') {
          return frame.contentWindow.activeChart();
        }
      } catch {
        // Cross-origin or sandboxed iframe — Layer B built-in Candlestick Replay handles this seamlessly.
      }
    }
    // 2. Scan top-level window keys for tvWidget
    try {
      const keys = Object.keys(window);
      for (let i = 0; i < Math.min(keys.length, 300); i += 1) {
        const k = keys[i];
        if (!k || k === 'window' || k === 'self' || k === 'top' || k === 'parent' || k === 'document') continue;
        let obj;
        try {
          obj = window[k];
        } catch {
          continue;
        }
        if (obj && typeof obj === 'object' && typeof obj.activeChart === 'function') {
          return obj.activeChart();
        }
      }
    } catch {
      // ignore
    }
    return null;
  }

  function clearShapes(chart) {
    while (vjpShapes.length > 0) {
      const idOrObj = vjpShapes.pop();
      try {
        if (typeof idOrObj === 'string' && typeof chart?.removeEntity === 'function') {
          chart.removeEntity(idOrObj);
        } else if (idOrObj && typeof idOrObj.remove === 'function') {
          idOrObj.remove();
        }
      } catch {
        // ignore
      }
    }
  }

  async function highlightTradeOnTvChart(trade) {
    const chart = findTvChart();
    if (!chart) return { liveSynced: false, reason: 'tv_chart_sandboxed_or_unavailable' };

    try {
      clearShapes(chart);
      const entrySec = Math.floor(Number(trade.entryTime) / 1000);
      const exitSec = Math.floor(Number(trade.exitTime) / 1000);
      const span = Math.max(300, exitSec - entrySec);
      const buffer = Math.round(span * 0.45);

      if (typeof chart.setVisibleRange === 'function') {
        await chart.setVisibleRange({ from: entrySec - buffer, to: exitSec + buffer });
      }

      const isWin = Number(trade.netPnl) >= 0;
      const lineColor = isWin ? '#10b981' : '#f43f5e';

      if (typeof chart.createMultipointShape === 'function') {
        const lineId = await chart.createMultipointShape(
          [
            { time: entrySec, price: Number(trade.entryPrice) },
            { time: exitSec, price: Number(trade.exitPrice) },
          ],
          {
            shape: 'trend_line',
            lock: true,
            disableSelection: true,
            overrides: {
              linecolor: lineColor,
              linewidth: 3,
              linestyle: 0,
            },
          }
        );
        if (lineId) vjpShapes.push(lineId);
      }

      if (typeof chart.createShape === 'function') {
        const entryId = await chart.createShape(
          { time: entrySec, price: Number(trade.entryPrice) },
          {
            shape: trade.side === 'LONG' ? 'arrow_up' : 'arrow_down',
            text: `ENTRY ${trade.entryPrice}`,
            lock: true,
            overrides: { color: '#38bdf8', textcolor: '#e0f2fe' },
          }
        );
        if (entryId) vjpShapes.push(entryId);

        const exitId = await chart.createShape(
          { time: exitSec, price: Number(trade.exitPrice) },
          {
            shape: 'flag',
            text: `EXIT ${trade.exitPrice}`,
            lock: true,
            overrides: { color: isWin ? '#f59e0b' : '#fb7185' },
          }
        );
        if (exitId) vjpShapes.push(exitId);
      }

      return { liveSynced: true };
    } catch {
      return { liveSynced: false, reason: 'tv_api_error' };
    }
  }

  // Passively observe GET responses from the Vest API (strictly read-only).
  // The bridge is installed at document_start, before the SPA's own requests run.
  // Endpoint names churn between Vest releases (v3/positions/opened, v3/executions,
  // v3/transactions, v3/user-state…), so we accept EVERY JSON GET on the Vest
  // property and let the row-shape check decide what is trade data.
  const MAX_PAYLOAD_CHARS = 4_000_000;

  function isCandidateUrl(rawUrl) {
    try {
      const u = new URL(rawUrl, location.origin);
      if (u.protocol !== 'https:') return false;
      // Stay inside the Vest property only — never observe third-party traffic.
      return /(^|\.)vestmarkets\.com$/i.test(u.hostname);
    } catch {
      return false;
    }
  }

  function pickList(payload) {
    if (!payload || typeof payload !== 'object') return null;
    if (Array.isArray(payload)) return payload;
    const direct = ['positions', 'fills', 'trades', 'orders', 'history', 'items', 'results', 'records', 'activities', 'data', 'rows', 'list'];
    for (const k of direct) {
      const v = payload[k];
      if (Array.isArray(v) && v.length) return v;
      if (v && typeof v === 'object') {
        const nested = pickList(v);
        if (nested && nested.length) return nested;
      }
    }
    // Unknown wrapper: take the biggest array of objects we can find.
    let best = null;
    for (const v of Object.values(payload)) {
      if (Array.isArray(v) && v.length && (v[0] === null || typeof v[0] === 'object')) {
        if (!best || v.length > best.length) best = v;
      }
    }
    return best;
  }

  const PRICE_KEYS = ['entryPrice', 'entry_price', 'openPrice', 'open_price', 'avgEntryPrice', 'avg_entry_price', 'exitPrice', 'exit_price', 'closePrice', 'close_price', 'avgExitPrice', 'avg_exit_price', 'realizedPnl', 'realisedPnl', 'realized_pnl', 'realised_pnl', 'pnl'];

  function looksLikeTradeRows(list) {
    let hits = 0;
    for (let i = 0; i < Math.min(list.length, 20); i += 1) {
      const row = list[i];
      if (!row || typeof row !== 'object') continue;
      const flat = row;
      const keys = new Set(Object.keys(flat));
      if (row.position && typeof row.position === 'object') Object.keys(row.position).forEach((k) => keys.add(k));
      if (row.order && typeof row.order === 'object') Object.keys(row.order).forEach((k) => keys.add(k));
      if (PRICE_KEYS.some((k) => keys.has(k))) hits += 1;
    }
    return hits > 0;
  }

  function emitPayload(rawUrl, payload) {
    try {
      const list = pickList(payload);
      if (!list || !list.length) return;
      if (!looksLikeTradeRows(list)) return;
      emitToContent('vest-readonly-data', { url: String(rawUrl).slice(0, 300), payload, rows: list.length });
    } catch {
      // never break Vest
    }
  }

  const origFetch = window.fetch;
  if (typeof origFetch === 'function') {
    window.fetch = async function vjpObservedFetch(input, init) {
      const res = await origFetch.apply(this, arguments);
      try {
        const rawUrl = typeof input === 'string' ? input : input?.url || '';
        const method = (init?.method || (typeof input === 'object' && input?.method) || 'GET').toUpperCase();
        if (method === 'GET' && res && res.ok && rawUrl && isCandidateUrl(rawUrl)) {
          const declared = Number(res.headers?.get?.('content-length') || 0);
          if (!declared || declared <= MAX_PAYLOAD_CHARS) {
            const clone = res.clone();
            clone
              .text()
              .then((text) => {
                if (!text || text.length > MAX_PAYLOAD_CHARS) return null;
                return JSON.parse(text);
              })
              .then((payload) => {
                if (payload) emitPayload(rawUrl, payload);
              })
              .catch(() => {});
          }
        }
      } catch {
        // never interfere with Vest fetch
      }
      return res;
    };
  }

  // Vest also uses XHR in places (polling, websocket fallback) — observe it too.
  const XHR = window.XMLHttpRequest;
  if (XHR && XHR.prototype) {
    const origOpen = XHR.prototype.open;
    const origSend = XHR.prototype.send;
    XHR.prototype.open = function vjpXhrOpen(method, url) {
      try {
        this.__vjpUrl = url;
        this.__vjpMethod = String(method || 'GET').toUpperCase();
      } catch {
        // ignore
      }
      return origOpen.apply(this, arguments);
    };
    XHR.prototype.send = function vjpXhrSend() {
      try {
        if (this.__vjpMethod === 'GET' && isCandidateUrl(this.__vjpUrl)) {
          this.addEventListener(
            'load',
            () => {
              try {
                if (this.status < 200 || this.status >= 300) return;
                const ct = String(this.getResponseHeader('content-type') || '');
                let payload = null;
                if (this.responseType === 'json' && this.response) {
                  payload = this.response;
                } else if (typeof this.responseText === 'string' && this.responseText.length <= MAX_PAYLOAD_CHARS) {
                  if (ct ? /json/i.test(ct) : /^\s*[[{]/.test(this.responseText)) {
                    payload = JSON.parse(this.responseText);
                  }
                }
                if (payload) emitPayload(this.__vjpUrl, payload);
              } catch {
                // ignore
              }
            },
            { once: true }
          );
        }
      } catch {
        // ignore
      }
      return origSend.apply(this, arguments);
    };
  }

  window.addEventListener('vjp:to-page', async (e) => {
    let msg;
    try {
      msg = JSON.parse(e.detail);
    } catch {
      return;
    }
    if (!nonce || !msg || msg.nonce !== nonce) return;
    if (msg.type === 'highlight-trade') {
      const result = await highlightTradeOnTvChart(msg.data);
      emitToContent('highlight-result', { requestId: msg.requestId, ...result });
    }
  });
})();
