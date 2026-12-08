# Changelog

All notable changes to Vest Journal Pro are documented here. Versions follow `MAJOR.MINOR.PATCH`.

## [1.0.0] — 2026-12-08

First public release.

**Journal**
- Dynamic Island: today's PnL, win rate, trade count and the next macro red-folder countdown.
- Win-rate rings (overall / long / short) and profit factor, plus per-symbol contribution.
- PnL calendar with US market holidays, early closes and NFP / CPI / PPI / FOMC / GDP markers.
- Trade table with symbol, side, outcome, date and free-text filters.

**Candlestick replay**
- Entry/exit markers, connecting PnL line, PnL zone shading and red-folder vertical markers.
- TradingView-style viewport: wheel to zoom around the cursor, Shift+wheel to pan time, drag to pan both axes, crosshair with OHLC readout, double-click to reset.

**Data**
- Read-only observation of the page's own JSON GET responses (`*.vestmarkets.com`), covering `v3/positions/opened`, `v3/executions`, `v3/transactions` and `v3/user-state`.
- Normaliser handles camelCase and snake_case payloads, ISO dates, epoch seconds, milliseconds and microseconds.
- Trade cache, notes and tags stored in `chrome.storage.local`; nothing is transmitted.
- Demo dataset with one-click clear and restore.

**UI**
- Eight themes including Liquid Glass light/dark, persisted locally.
- Bilingual interface (Traditional Chinese / English).

**Packaging**
- `permissions: ["storage"]` only, no host permissions, single web-accessible resource (the page bridge).
- Response bodies size-capped before parsing; XHR listeners bound once per request.
