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

  // Passively observe GET responses from Vest API gateway (strictly read-only)
  const origFetch = window.fetch;
  if (typeof origFetch === 'function') {
    window.fetch = async function vjpObservedFetch(input, init) {
      const res = await origFetch.apply(this, arguments);
      try {
        const rawUrl = typeof input === 'string' ? input : input?.url || '';
        const method = (init?.method || (typeof input === 'object' && input?.method) || 'GET').toUpperCase();
        if (method === 'GET' && res.ok && rawUrl) {
          const parsed = new URL(rawUrl, location.origin);
          if (
            parsed.protocol === 'https:' &&
            parsed.hostname === 'api-gateway.hz.vestmarkets.com' &&
            (parsed.pathname.includes('/positions') ||
              parsed.pathname.includes('/fills') ||
              parsed.pathname.includes('/history'))
          ) {
            const clone = res.clone();
            clone.json().then((payload) => {
              emitToContent('vest-readonly-data', { url: parsed.pathname, payload });
            }).catch(() => {});
          }
        }
      } catch {
        // never interfere with Vest fetch
      }
      return res;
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
