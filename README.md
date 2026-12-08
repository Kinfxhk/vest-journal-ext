# Vest Journal Pro

100% Read-Only, zero-telemetry Chrome MV3 Trade Journal, PnL Calendar & Candlestick Replay extension for **Vest Markets** (`next.vestmarkets.com`), plus a standalone Interactive Demo.

## Features
- **Dynamic Island Dashboard**: Top-docked floating pill showing Today's PnL, Win Rate %, Trade Count, Next Red Folder countdown, and 1-click Journal expansion (zero order/execution buttons).
- **Circular SVG Donut Rings**: Overall Win Rate %, Long vs Short Win Rate %, Profit Factor / Avg Win vs Avg Loss, and Symbol performance breakdown.
- **Interactive PnL & Macro Calendar**: Daily PnL heat-tinting, trade counts, 2026–2027 US Market Holidays & Early Closes (`HOL` / `EC`), and Red Folder macro events (`CPI`, `NFP`, `FOMC`, `PPI`, `GDP`, `PCE`, `NVDA`).
- **Click-a-Trade Candlestick Replay**:
  - **Layer A**: Hooks TradingView `charting_library/v2` `activeChart()` on `next.vestmarkets.com` when exposed to zoom and draw Entry/Exit + connecting trend line.
  - **Layer B**: Built-in high-contrast SVG Candlestick Trade Replay zoomed tightly around `[entryTime - buffer, exitTime + buffer]` with Entry/Exit badges, bold connecting PnL line, PnL zone shading, and Red Folder vertical markers.
- **Filterable & Sortable Trade History**: Filter by Symbol, Side, Outcome, Date, or Notes/Tags; edit and persist personal review notes locally (`chrome.storage.local` / `localStorage`).

## Scripts
```bash
npm run icons   # Generate PNG icons into icons/
npm run check   # Syntax, manifest & read-only compliance check
npm test        # Run unit & UI test suite
npm run build   # Package Chrome MV3 build into dist/
```

## Standalone Demo
Serve the project root locally and open `/demo/index.html`:
```bash
python3 -m http.server 4173
# Open http://127.0.0.1:4173/demo/index.html
```

## License & Credits
- MIT License
- Built by **KINFX** ([`https://next.vestmarkets.com/r/kinfx`](https://next.vestmarkets.com/r/kinfx) · Code `KINFX` · Eval 10% / Instant 5% · Affiliate · Simulated Trading · NFA)
