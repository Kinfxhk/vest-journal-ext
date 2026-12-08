# Vest Journal Pro

> 🔧 **裝完冇顯示？先睇 [30 秒排查](docs/TROUBLESHOOT.md) — 90% 係版本／網址／網站存取權。**
> **Installed but nothing shows? Read the [30-second checklist](docs/TROUBLESHOOT.md) first — it is almost always the version, the URL, or site access.**

100% 只讀（Read-Only）、零遙測（Zero-Telemetry）的 **Vest Markets** (`next.vestmarkets.com`) Chrome MV3 交易日誌、盈虧宏觀日曆及 K 線覆盤擴充功能，並附帶可獨立運行的互動示範網頁。

> 「只讀」指本擴充功能**不會向 Vest 發出任何寫入請求**（不下單、不改單、不平倉、不改優惠碼）；點擊交易紀錄時，會在主圖上繪製入場／出場標記，該操作僅改變畫面顯示。
>
> "Read-only" means the extension **never issues a write request to Vest** (no orders, no amendments, no closes, no coupon changes); clicking a trade row draws entry/exit markers on the chart already on screen, which is a visual change only.

100% Read-Only, zero-telemetry Chrome MV3 Trade Journal, PnL & Macro Calendar, and Candlestick Replay extension for **Vest Markets** (`next.vestmarkets.com`), plus a standalone Interactive Demo.

---

## ⚠️ 支援哪個 Vest 網址？ / Which Vest URL is supported?

| 網址 URL | 平台 Platform | 支援 Supported |
|---|---|---|
| `next.vestmarkets.com` | Vest 2.0（現行交易平台 / current terminal） | ✅ 完整功能 / full UI |
| `trade.vestmarkets.com` | 舊平台，2026-12-11 停用 / legacy, deprecated 2026-12-11 | ⚠️ 只顯示切換提示 / pointer only |
| `www.vestmarkets.com`、`docs.`、`mt.`（MetaTrader） | 官網、文件、MT 下單 / site, docs, MT terminal | ❌ 不注入 / not injected |

**裝完但頁面冇顯示？ / Installed but nothing shows?**
1. 確認網址列係 `next.vestmarkets.com`（唔係 `trade.` 或 `www.`）。舊平台架構不同，日誌面板唔會喺該處載入。
2. 確認已登入（未登入只會見到登入畫面）。
3. 到 `chrome://extensions` 檢查該擴充功能卡片有無錯誤（紅色「錯誤」按鈕），並確認已啟用。
4. 若你係用「載入未封裝項目」安裝，資料夾頂層必須直接見到 `manifest.json`，唔可以在 ZIP 內或双層資料夾。
5. 商店版與未封裝版同時存在時，請只保留一個，否則兩個動態島會重疊。

1. Check the address bar says `next.vestmarkets.com` (not `trade.` or `www.`).
2. Make sure you are logged in.
3. Check `chrome://extensions` for an error badge on the card and confirm it is enabled.
4. If loaded unpacked, the folder must contain `manifest.json` at its top level.
5. Keep only one copy (store or unpacked) installed, or two islands will render.

---

## ⬇️ 下載安裝（新手 3 分鐘）/ Download & Install (3 minutes)

[![Download v1.0.3](https://img.shields.io/badge/%E2%AC%87%EF%B8%8F_Download-v1.0.3-10b981?style=for-the-badge)](https://github.com/Kinfxhk/vest-journal-ext/releases/download/v1.0.3/vest-journal-pro-v1.0.3-chrome.zip)

**👉 一鍵下載 / One-click download:** [`vest-journal-pro-v1.0.3-chrome.zip`](https://github.com/Kinfxhk/vest-journal-ext/releases/download/v1.0.3/vest-journal-pro-v1.0.3-chrome.zip) · [所有版本 / All releases](https://github.com/Kinfxhk/vest-journal-ext/releases)

按以下五個步驟即可完成，無需開發者工具、無需 `git`、無需 `npm`。
Five steps, no developer tools, no `git`, no `npm`.

| # | 中文 | English |
|---|---|---|
| 1 | **下載 ZIP**：點擊上方綠色按鈕，`vest-journal-pro-v1.0.3-chrome.zip` 會存入「下載」資料夾。 | **Download the ZIP** with the green button above; it lands in your Downloads folder. |
| 2 | **解壓縮**：雙擊 ZIP 即可。解壓後應得到一個資料夾，資料夾頂層**直接可見 `manifest.json`**（macOS：Finder 解壓；Windows：右鍵 → 解壓縮全部）。請勿在 ZIP 內直接操作。 | **Unzip it.** Double-click the ZIP. The result must be a folder that contains `manifest.json` **at its top level** (Mac: Finder; Windows: right-click → Extract All). Never work inside the ZIP. |
| 3 | **開啟擴充功能頁**：於 Chrome 網址欄輸入 `chrome://extensions`。 | **Open `chrome://extensions`** in Chrome's address bar. |
| 4 | **啟用開發人員模式**：於頁面右上角開啟 Developer mode（開發人員模式）。 | **Turn on Developer mode** (toggle at the top-right of that page). |
| 5 | **點擊「載入未封裝項目」**，選擇第 2 步解壓所得的資料夾，即完成安裝。 | **Click “Load unpacked”** and pick the folder from step 2 — done. |

**使用方法 / How to use:**

- 前往 [`https://next.vestmarkets.com`](https://next.vestmarkets.com) 並登入，頁面頂部會顯示 **VJP 動態島**（今日盈虧、勝率、交易數、下個紅旗）。 
  Log in at [`next.vestmarkets.com`](https://next.vestmarkets.com); the **VJP Dynamic Island** appears at the top of the page.
- 點擊 **「展開日誌 / Open Journal」** 開啟完整覆盤面板；於 K 線圖可使用**滾輪縮放、拖曳平移、雙擊還原**。
  Click **Open Journal** for the full workstation; on the replay chart use **wheel to zoom, drag to pan, double-click to reset**.
- 若尚未有已平倉紀錄，系統會載入**示範數據**；可於工具列點擊 **「清空示範數據」** 移除，並可隨時以「重新載入示範數據」還原。
  If you have no closed trades yet, **demo data** loads automatically. Clear it with **“Clear Demo Data”** in the toolbar (restore anytime with “Reload Demo Data”).
- 日後更新：重新下載最新 ZIP，於 `chrome://extensions` 點擊該擴充功能卡片的 **↻** 即可完成升級。
  To update later: download the new ZIP and press **↻** on the extension card.

> 🛡️ 全程只讀：不下單、不改單、不讀登入憑證、零遙測；所有交易快取與筆記只存於你自己的 Chrome 本機。
> Read-only end to end: no orders, no mutation, no credential access, zero telemetry; trade cache and notes stay on your machine.

> 🏪 Chrome Web Store 版本正在準備上架，獲批後即可一鍵安裝（無需開發人員模式）。
> A Chrome Web Store listing is in preparation — once approved you can install with one click, no Developer mode.

---

## 實機截圖與介面一覽 / Screenshots

### 1. Live Vest Markets Terminal + Dynamic Island & Journal Modal
> 於真實 `https://next.vestmarkets.com/trade/NVDA-PERP` 頁面運行：頂部動態島實時顯示今日盈虧、勝率與下個紅旗數據倒數，點擊「展開日誌」即可於終端上方開啟完整覆盤視窗（未有實盤紀錄時自動載入示範數據）。
>
> Running live on `https://next.vestmarkets.com/trade/NVDA-PERP`: the top-docked Dynamic Island displays Today's PnL, Win Rate, and the next Red Folder countdown, expanding into the full Journal Modal populated with charts, calendar, and trade replay.

![Live Vest Markets Terminal with Vest Journal Pro Overlay](docs/screenshots/01-live-vest-journal.png)

### 2. Institutional Pro-UI Dashboard & Macro PnL Calendar
> 4 組圓形 SVG 數據環（總勝率、做多勝率、做空勝率、盈虧比 / PF）、品種淨盈虧分布、整合 2026–2027 美股休市 (`HOL`)／提早收市 (`EC`) 與紅旗新聞 (`CPI` / `NFP` / `FOMC` / `PPI` / `GDP`) 的盈虧日曆，以及可篩選排序的交易紀錄明細。
>
> Four circular SVG donut rings (Overall Win Rate, Long Win Rate, Short Win Rate, Profit Factor), symbol PnL breakdown, interactive PnL Calendar with 2026–2027 US Market Holidays (`HOL`), Early Closes (`EC`), and Red Folder macro events, plus a filterable Trade History table.

![Vest Journal Pro Dashboard](docs/screenshots/02-journal-dashboard.png)

### 3. Click-a-Trade Candlestick Replay & Local Notes
> 點擊任意交易紀錄，即時於 K 線圖鎖定 `[入場時間, 出場時間]` 區間，繪製入場／出場標籤、粗連線、盈虧區域著色及紅旗數據垂直時間線，並支援於本地儲存個人覆盤筆記與標籤。
>
> Click any trade row to zoom the Candlestick Replay tightly around `[entryTime, exitTime]` with Entry & Exit badges, a bold connecting PnL line, shaded PnL zone, Red Folder vertical marker, and locally persisted review notes & tags.

![Click-a-Trade Candlestick Replay](docs/screenshots/03-trade-replay-line.png)

### 4. Multi-Theme System & macOS-Style Liquid Glass (8 Curated Themes)
> 支援 8 款高對比終端與液態玻璃主題（點擊動態島或日誌右上角主題按鈕即時切換，自動儲存於本地）：
>
> Includes 8 curated terminal and Liquid Glass themes (switchable from both the Dynamic Island and the Journal header, persisted locally):
> - `terminal-slate` — 終端暗灰 / Terminal Slate (Default)
> - `liquid-glass` — 液態玻璃 (深色) / Liquid Glass (Dark) (`backdrop-filter: blur(28px) saturate(185%)`)
> - `liquid-glass-light` — 液態玻璃 (淺色) / Liquid Glass (Light)
> - `obsidian-oled` — 極黑 OLED / Obsidian OLED
> - `bloomberg-amber` — 經典琥珀終端 / Bloomberg Amber
> - `nordic-frost` — 北歐冷霜 / Nordic Frost
> - `paper-light` — 紙質淺色 / Paper Light
> - `emerald-quant` — 量化翠綠 / Emerald Quant

![Liquid Glass Dark over Live Vest Markets](docs/screenshots/04-liquid-glass-live.png)

![Liquid Glass Light & 8-Theme Selector](docs/screenshots/05-liquid-glass-light-themes.png)

---

## 安裝與使用教學 / Installation & Usage

### 方法一：Chrome 載入擴充功能 / Install Unpacked in Chrome (MV3)

> 最快路徑就是上面「⬇️ 下載安裝」的 5 步。以下為同一流程的詳細版。
> The 5 steps in the **Download & Install** section above are the fastest path; this is the expanded version.

1. **取得擴充功能檔案 / Get the extension bundle**
   - 下載已編譯版本：[`vest-journal-pro-v1.0.3-chrome.zip`](https://github.com/Kinfxhk/vest-journal-ext/releases/download/v1.0.3/vest-journal-pro-v1.0.3-chrome.zip)（或到 [Releases](https://github.com/Kinfxhk/vest-journal-ext/releases) 選擇最新版本），解壓成資料夾。
   - Download [`vest-journal-pro-v1.0.3-chrome.zip`](https://github.com/Kinfxhk/vest-journal-ext/releases/download/v1.0.3/vest-journal-pro-v1.0.3-chrome.zip) (or the latest [Release](https://github.com/Kinfxhk/vest-journal-ext/releases)) and unzip it.
   - 開發者自行編譯 / Developers can rebuild from source:
     ```bash
     npm run build   # outputs dist/vest-journal-pro-chrome/ and a zip
     ```
2. **載入至 Chrome / Load into Chrome**
   - 開啟 `chrome://extensions`
   - 開啟右上角 **開發人員模式（Developer mode）**
   - 點擊 **載入未封裝項目（Load unpacked）**，選擇 `dist/vest-journal-pro-chrome` 資料夾
   - Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `dist/vest-journal-pro-chrome`.
3. **於 Vest Markets 使用 / Use on Vest Markets**
   - 前往 `https://next.vestmarkets.com`（例如 `https://next.vestmarkets.com/trade/NVDA-PERP`）。
   - **動態島（Dynamic Island）**：頁面頂部會自動掛載浮動狀態列，顯示今日盈虧、勝率、交易筆數及下一個紅旗新聞倒數。點擊 **展開日誌（Expand Journal）** 開啟完整面板。
   - **示範數據與實盤切換**：若本地尚未快取到實盤成交紀錄，系統會自動顯示「示範數據（Demo Mode）」供即時體驗；當您在 Vest Markets 瀏覽或載入成交紀錄時，會自動切換為您的個人交易數據。
   - **日曆與交易篩選**：點擊盈虧日曆上的任何日期可篩選當日交易；懸停或查看 `HOL`、`EC` 及紅旗事件標記以對照宏觀波動。
   - **單筆覆盤與筆記**：點擊交易明細表中的任一列，K 線覆盤圖會即時標出入場／出場點與連線；在圖表下方輸入覆盤筆記與標籤（以逗號分隔），點擊 **儲存（Save）** 即可保存於本地 `chrome.storage.local`。

### 方法二：獨立本地示範模式 / Standalone Local Demo

無需安裝擴充功能，直接在瀏覽器測試完整介面與互動功能：
Run the standalone interactive demo locally without installing the extension:

```bash
python3 -m http.server 4173
# Open http://127.0.0.1:4173/demo/index.html
```

---

## 運作原理 / How It Works

### 1. 100% 只讀安全架構 / 100% Read-Only & Zero Telemetry
- **最小權限原則**：`manifest.json` 僅申請 `permissions: ["storage"]`，不申請 `cookies`、`tabs`、`webRequest` 或任何外部追蹤權限。
- **零下單與零竄改**：嚴格禁止任何開倉、平倉、改單、跟單（Copy Trading）或結帳／優惠碼自動修改行為，所有數據僅作視覺化覆盤展示。
- **本地儲存**：交易快取、語言偏好（繁體中文 / English）及個人覆盤筆記全部儲存於瀏覽器本地（`chrome.storage.local` / `localStorage`），不會上傳至任何第三方伺服器。

- **Minimal Permissions**: `manifest.json` declares `permissions: ["storage"]` only — no `cookies`, no `tabs`, no `webRequest`, and zero telemetry.
- **Zero Execution / Zero Mutation**: Strictly read-only — zero order placement, zero position modification, zero copy trading, and zero checkout or coupon mutation.
- **Local Persistence**: Cached trade history, locale preference (`zh-HK` / `en`), and personal review notes/tags are stored strictly locally in `chrome.storage.local` / `localStorage`.

### 2. 雙層 K 線覆盤引擎 / Hybrid Dual-Layer Chart Replay
- **Layer A（TradingView 實時橋接）**：當 `next.vestmarkets.com` 頁面暴露 TradingView `charting_library/v2` `activeChart()` 實例時，橋接層會自動縮放主圖時間軸並標記入場／出場點與趨勢連線。
- **Layer B（內置高對比 SVG K 線覆盤）**：無論 TradingView 實例是否可用，內置引擎（`src/shared/candlestick-replay.js`）均會於視窗內渲染高對比度 SVG K 線圖，精準縮放至 `[entryTime - buffer, exitTime + buffer]`，顯示入場／出場標籤、粗連線、盈虧區間著色及紅旗數據垂直標線。

- **Layer A (TradingView Live Bridge)**: Hooks TradingView `charting_library/v2` `activeChart()` on `next.vestmarkets.com` when exposed to zoom the live chart and draw Entry/Exit markers + connecting trend line.
- **Layer B (Built-in High-Contrast SVG Replay)**: Renders deterministic anchored candlesticks zoomed tightly around `[entryTime - buffer, exitTime + buffer]` with Entry/Exit badges, bold connecting PnL line, PnL zone shading, and Red Folder vertical markers.

---

## 開發與驗證指令 / Development Scripts

```bash
npm run icons   # Generate PNG icons into icons/
npm run check   # Syntax, manifest & 100% read-only compliance check
npm test        # Run unit & UI test suite
npm run build   # Package Chrome MV3 build into dist/
```

---

## License & Credits

- **License**: MIT License
- **Author**: **KINFX**
- **Vest Markets Reference**: [`https://next.vestmarkets.com/r/kinfx`](https://next.vestmarkets.com/r/kinfx) · Code `KINFX` (Eval 10% OFF / Instant 5% OFF · Affiliate · Simulated Trading · NFA)
