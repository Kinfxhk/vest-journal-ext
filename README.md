<div align="center">

<img src="icons/icon128.png" alt="Vest Journal Pro Icon" width="96" height="96" />

# Vest Journal Pro

**100% 只讀、零遙測的 Vest Markets 交易日誌、盈虧宏觀日曆及 K 線覆盤擴充功能**
<br />
*100% Read-Only, Zero-Telemetry Trade Journal, Macro PnL Calendar & Candlestick Replay for Vest Markets (`next.vestmarkets.com`)*

<br />

[![Add to Chrome](https://img.shields.io/badge/Chrome_Web_Store-一鍵安裝_%2F_Add_to_Chrome-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/vest-journal-pro-by-kinfx/jpajngomllinmonjplheelkkmgcdknff)
[![GitHub Release](https://img.shields.io/badge/GitHub_Release-v1.0.3_ZIP-10b981?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Kinfxhk/vest-journal-ext/releases/download/v1.0.3/vest-journal-pro-v1.0.3-chrome.zip)

<br />

![Version](https://img.shields.io/badge/version-1.0.3-0ea5e9?style=flat-square)
![Manifest V3](https://img.shields.io/badge/Chrome-Manifest_V3-6366f1?style=flat-square&logo=googlechrome&logoColor=white)
![Read-Only](https://img.shields.io/badge/100%25_Read--Only-Zero_Telemetry-10b981?style=flat-square)
![Permissions](https://img.shields.io/badge/permissions-storage_only-64748b?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-f59e0b?style=flat-square)

<br />

[立即安裝 / Install](#-安裝方式--installation) · [核心功能 / Features](#-核心功能--features) · [介面預覽 / Screenshots](#-實機截圖與介面一覽--screenshots) · [8 款主題 / Themes](#-多主題與液態玻璃--8-curated-themes) · [安全架構 / Security](#-安全與只讀架構--read-only--privacy-architecture) · [30 秒排查 / Troubleshoot](docs/TROUBLESHOOT.md)

</div>

<br />

<p align="center">
  <img src="docs/screenshots/01-live-vest-journal.png" alt="Vest Journal Pro running live on Vest Markets Terminal" width="100%" />
</p>

> [!NOTE]
> **100% 只讀設計（Read-Only by Design）**：本擴充功能**絕不**向 Vest Markets 發出任何寫入請求（不下單、不改單、不平倉、不改動結帳或優惠碼），亦不讀取 `Authorization`／`Cookie` 標頭或任何 API 金鑰。平常僅被動觀察 `*.vestmarkets.com` 已平倉 JSON `GET` 回應；只有當你主動點擊工具列的刷新按鈕時，才會向同一已觀察的 `*.vestmarkets.com` 已平倉端點發出單次只讀 `GET`（`redirect: 'error'`、`credentials: 'include'`）。所有交易快取與覆盤筆記均儲存於你的本機 Chrome，絕不上傳。
>
> **Read-Only by Design**: This extension **never** sends write requests to Vest Markets (no POST/PUT/DELETE, orders, amendments, closes, or coupon/checkout mutations), and never reads `Authorization`/`Cookie` headers or API keys. It passively observes read-only `*.vestmarkets.com` closed-position `GET` responses, and only when you explicitly click the Refresh button does it issue a single read-only `GET` (`redirect: 'error'`, `credentials: 'include'`) to that same observed `*.vestmarkets.com` closed-positions endpoint. All cached trades and notes remain strictly local in your Chrome profile and are never transmitted off-device.

---

## 🚀 安裝方式 / Installation

### 方法一：Chrome 線上應用程式商店（推薦，一鍵安裝與自動更新）
### Option 1: Chrome Web Store (Recommended — One-Click Install & Auto-Updates)

[![Install from Chrome Web Store](https://img.shields.io/badge/前往_Chrome_Web_Store_安裝-Vest_Journal_Pro_(by_KINFX)-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/vest-journal-pro-by-kinfx/jpajngomllinmonjplheelkkmgcdknff)

1. 前往 **[Chrome Web Store — Vest Journal Pro (by KINFX)](https://chromewebstore.google.com/detail/vest-journal-pro-by-kinfx/jpajngomllinmonjplheelkkmgcdknff)** 並點擊 **「加到 Chrome / Add to Chrome」**。
2. 開啟 [`https://next.vestmarkets.com`](https://next.vestmarkets.com) 並登入，頁面頂部會自動顯示 **VJP 靈動島（Dynamic Island）**，即時呈現今日盈虧、勝率、交易筆數與下個紅旗事件倒數。
3. 點擊 **「展開日誌 / Open Journal」** 即可開啟完整覆盤工作台；於 K 線圖支援**滾輪縮放、拖曳平移、十字線顯示 OHLC、雙擊還原**。

> [!TIP]
> - **示範數據**：若帳戶尚未有已平倉紀錄，系統會自動載入示範數據供體驗；可於工具列隨時點擊 **「清空示範數據 / Clear Demo Data」** 或 **「重新載入示範數據 / Reload Demo Data」**。
> - **避免重複安裝**：若你早前曾以「載入未封裝項目」安裝，安裝商店版前請先移除或停用未封裝版本，以免頁面上出現兩個重疊的靈動島。

<details>
<summary><b>方法二：手動安裝 GitHub Releases ZIP（無需商店 / 離線安裝）· Option 2: Load Unpacked (ZIP / Source)</b></summary>

<br />

👉 **直接下載最新封裝檔 / Direct ZIP Download:** [`vest-journal-pro-v1.0.3-chrome.zip`](https://github.com/Kinfxhk/vest-journal-ext/releases/download/v1.0.3/vest-journal-pro-v1.0.3-chrome.zip) · [查看所有版本 / All Releases](https://github.com/Kinfxhk/vest-journal-ext/releases)

| 步驟 | 中文說明 | English |
| :---: | :--- | :--- |
| **1** | **下載 ZIP**：下載上方 `vest-journal-pro-v1.0.3-chrome.zip`。 | **Download the ZIP** from the link above. |
| **2** | **解壓縮**：解壓後應得到一個資料夾，頂層**直接可見 `manifest.json`**（macOS 雙擊；Windows 右鍵 → 全部解壓縮）。請勿在 ZIP 內操作。 | **Unzip it** into a folder containing `manifest.json` **at its top level**. Never load directly from inside a ZIP archive. |
| **3** | **開啟擴充功能頁**：在 Chrome 網址列輸入 `chrome://extensions`。 | **Open `chrome://extensions`** in Chrome's address bar. |
| **4** | **啟用開發人員模式**：開啟右上角 **Developer mode（開發人員模式）**。 | **Enable Developer mode** via the top-right toggle. |
| **5** | **載入資料夾**：點擊 **「載入未封裝項目 / Load unpacked」**，選取第 2 步解壓所得資料夾即完成。 | **Click “Load unpacked”** and select the extracted folder. |

**從原始碼編譯 / Build from Source:**
```bash
npm run build   # Outputs dist/vest-journal-pro-chrome/ and release ZIP
```

</details>

<details>
<summary><b>方法三：獨立本地互動示範（無需安裝擴充功能）· Option 3: Standalone Local Demo</b></summary>

<br />

無需安裝擴充功能，可直接在瀏覽器預覽完整介面與互動覆盤功能：

```bash
python3 -m http.server 4173
# Open http://127.0.0.1:4173/demo/index.html
```

</details>

---

## 🌐 支援網址與快速排查 / Supported URLs & Troubleshooting

| 網址 URL | 平台 Platform | 支援狀態 Status |
| :--- | :--- | :--- |
| `https://next.vestmarkets.com/*` | Vest 2.0（現行交易平台 / Current Terminal） | ✅ **完整功能 / Full UI** |
| `https://trade.vestmarkets.com/*` | 舊平台（2026-12-11 停用 / Legacy Terminal） | ⚠️ 僅顯示切換至 Vest 2.0 提示 / Switch notice only |
| `www.vestmarkets.com`、`docs.`、`mt.` | 官網、文件、MetaTrader | ❌ 不注入 / Not injected |

> [!IMPORTANT]
> **安裝後頁面未見顯示？** 請先查閱 **[30 秒排查指南 (`docs/TROUBLESHOOT.md`)](docs/TROUBLESHOOT.md)** — 90% 情況源於網址非 `next.vestmarkets.com`、尚未登入，或 Chrome 網站存取權限尚未授予。
>
> **Installed but nothing shows?** Read the **[30-second Troubleshooting Guide (`docs/TROUBLESHOOT.md`)](docs/TROUBLESHOOT.md)** — it is almost always the URL, login state, or Chrome site access settings.

---

## ✨ 核心功能 / Features

| 模組 Module | 功能亮點 Highlights |
| :--- | :--- |
| **🏝️ 靈動島狀態列<br/>Dynamic Island** | 固定於 Vest 2.0 頂部，即時顯示今日淨盈虧、勝率、交易筆數及下一個紅旗宏觀數據倒數；支援一鍵切換主題與展開完整日誌。 |
| **📊 機構級數據儀表板<br/>Analytics & Win-Rate Rings** | 4 組高對比圓形 SVG 數據環（總勝率、做多勝率、做空勝率、盈虧比 Profit Factor）與品種淨盈虧貢獻分布。 |
| **📅 盈虧與宏觀日曆<br/>Macro PnL Calendar** | 逐日淨盈虧月曆，整合 2026–2027 美股休市（`HOL`）、提早收市（`EC`）及重大紅旗事件（`CPI` / `NFP` / `FOMC` / `PPI` / `GDP`），點擊日期即可篩選當日交易。 |
| **🕯️ 雙層 K 線交易覆盤<br/>Hybrid K-Line Replay** | 點擊任意交易紀錄即鎖定 `[入場, 出場]` 時間區間，繪製入場／出場標籤、盈虧連線、盈虧區間著色及紅旗事件垂直標線；支援滾輪縮放、拖曳平移及十字線 OHLC 讀數。 |
| **📝 本地覆盤筆記與標籤<br/>Local Review Notes & Tags** | 為每筆交易記錄檢討筆記與自訂標籤（逗號分隔），自動保存於本機 `chrome.storage.local`，並支援按品種、方向、盈虧、日期及關鍵字篩選。 |
| **🎨 8 款精選主題<br/>8 Curated Themes** | 內置深淺色 **Liquid Glass（液態玻璃）**、Terminal Slate、Obsidian OLED、Bloomberg Amber 等 8 款主題，即時切換並自動記憶。 |
| **🌏 雙語介面<br/>Bilingual Interface** | 完整支援繁體中文與 English 切換，介面簡潔直觀。 |

---

## 📸 實機截圖與介面一覽 / Screenshots

### 1. 機構級覆盤儀表板與宏觀盈虧日曆 / Institutional Dashboard & Macro PnL Calendar
> 4 組圓形 SVG 數據環（總勝率、做多勝率、做空勝率、盈虧比）、品種盈虧分布、整合 2026–2027 美股休市（`HOL`）／提早收市（`EC`）與紅旗新聞（`CPI` / `NFP` / `FOMC` / `PPI` / `GDP`）的盈虧日曆，以及可篩選排序的交易明細表。

<img src="docs/screenshots/02-journal-dashboard.png" alt="Vest Journal Pro Dashboard and Macro PnL Calendar" width="100%" />

### 2. 單筆交易 K 線覆盤與本地筆記 / Click-a-Trade Candlestick Replay & Local Notes
> 點擊任意交易紀錄，即時於 K 線圖精準鎖定 `[entryTime, exitTime]` 區間，顯示入場／出場標記、粗盈虧連線、區域著色與紅旗數據垂直標線，並於下方撰寫本機覆盤筆記與標籤。

<img src="docs/screenshots/03-trade-replay-line.png" alt="Click-a-Trade Candlestick Replay with Entry and Exit Markers" width="100%" />

---

## 🎨 多主題與液態玻璃 / 8 Curated Themes

點擊靈動島或日誌右上角的主題按鈕即可即時切換，設定會自動保存於本機：

| 主題 ID | 名稱 Name | 風格特色 Style |
| :--- | :--- | :--- |
| `terminal-slate` | **終端暗灰 / Terminal Slate** | 預設專業深灰金融終端風格 |
| `liquid-glass` | **液態玻璃 (深色) / Liquid Glass Dark** | macOS 風格半透明毛玻璃（`backdrop-filter: blur(28px) saturate(185%)`） |
| `liquid-glass-light` | **液態玻璃 (淺色) / Liquid Glass Light** | 透亮淺色毛玻璃覆蓋層 |
| `obsidian-oled` | **極黑 OLED / Obsidian OLED** | 純黑高對比，適合 OLED 螢幕 |
| `bloomberg-amber` | **經典琥珀終端 / Bloomberg Amber** | 經典交易終端琥珀配色 |
| `nordic-frost` | **北歐冷霜 / Nordic Frost** | 柔和冷灰藍視覺主題 |
| `paper-light` | **紙質淺色 / Paper Light** | 清爽日間閱讀配色 |
| `emerald-quant` | **量化翠綠 / Emerald Quant** | 深邃量化策略風格 |

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/04-liquid-glass-live.png" alt="Liquid Glass Dark over Live Vest Markets" width="100%" />
      <p align="center"><sub><b>Liquid Glass (Dark)</b> over Live Vest Markets</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/05-liquid-glass-light-themes.png" alt="Liquid Glass Light and 8-Theme Selector" width="100%" />
      <p align="center"><sub><b>Liquid Glass (Light)</b> & 8-Theme Selector</sub></p>
    </td>
  </tr>
</table>

---

## 🛡️ 安全與只讀架構 / Read-Only & Privacy Architecture

### 1. 最小權限與零遙測 / Minimal Permissions & Zero Telemetry
- **單一權限**：`manifest.json` 僅申請 `permissions: ["storage"]`，不申請 `cookies`、`tabs`、`webRequest` 或任何外部追蹤權限。
- **被動只讀觀察＋手動單次只讀刷新**：平常僅被動觀察瀏覽器本身於 `*.vestmarkets.com` 已載入的已平倉 JSON `GET` 回應；只有在使用者主動點擊刷新按鈕時，才向同一已觀察的 `*.vestmarkets.com` 已平倉端點發出單次只讀 `GET`（`redirect: 'error'`、`credentials: 'include'`）。絕不讀取 `Authorization`／`Cookie` 標頭，嚴格禁止任何 `POST`/`PUT`/`DELETE`、下單、改單、平倉、跟單或結帳修改行為，亦絕不將資料傳出本機。
- **全本機儲存**：交易快取、語言偏好（`zh-HK` / `en`）、主題設定及覆盤筆記全部儲存於你的本機瀏覽器（`chrome.storage.local`），絕不上傳至任何第三方伺服器。詳情請參閱 [`PRIVACY.md`](PRIVACY.md)。

### 2. 雙層 K 線覆盤引擎 / Hybrid Dual-Layer Chart Replay
- **Layer A（TradingView 實時橋接）**：當 `next.vestmarkets.com` 頁面提供 TradingView `charting_library/v2` `activeChart()` 實例時，橋接層會自動縮放主圖時間軸並繪製入場／出場標記與連線。
- **Layer B（內置高對比 SVG 覆盤）**：無論主圖實例是否可用，內置引擎（`src/shared/candlestick-replay.js`）均會於日誌視窗內渲染高對比度 SVG K 線圖，精準縮放至 `[entryTime - buffer, exitTime + buffer]`，支援滾輪縮放、拖曳平移與十字線 OHLC 顯示。

---

## 🛠️ 開發與驗證指令 / Development Scripts

```bash
npm run icons   # Generate PNG icons into icons/
npm run check   # Syntax, manifest & 100% read-only compliance check
npm test        # Run unit & UI test suite
npm run build   # Package Chrome MV3 build into dist/
```

---

## 📄 License, Disclaimer & Credits

- **License**: [MIT License](LICENSE)
- **Author**: **KINFX**
- **Privacy Policy**: [`PRIVACY.md`](PRIVACY.md) · **Changelog**: [`CHANGELOG.md`](CHANGELOG.md)
- **Disclaimer**: This is an unofficial community tool and is **not** affiliated with, endorsed by, or connected to Vest Markets. Trading involves substantial risk; this extension is an educational review aid and does not constitute financial or investment advice.
- **Affiliate Disclosure / 聯盟披露**: The About panel and toolbar popup include a Vest Markets referral link ([`https://next.vestmarkets.com/r/kinfx`](https://next.vestmarkets.com/r/kinfx) · Code `KINFX`). If you sign up through it, the author may earn a commission at no extra cost to you. Promotional discounts are determined by Vest Markets; this extension never alters coupons or checkout fields.
