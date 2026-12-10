# Chrome Web Store Submission — Vest Journal Pro (v1.0.4)

Everything the dashboard asks for, copy-paste ready.

## Package

- Upload file: `dist/vest-journal-pro-v1.0.4-chrome.zip` (manifest.json at archive root)
- Extension ID after first upload: `bgigmgpedjkjlpibmfnljhjeekbcgkij` (local unpacked ID — a store ID is issued on first publish)
- Version: `1.0.4`

## Listing (English)

- **Name:** Vest Journal Pro (by KINFX)
- **Short description (≤132):** Unofficial read-only Vest Markets trade journal: Dynamic Island PnL, win-rate rings, Red-Folder calendar, K-line replay.
- **Category:** Productivity
- **Language:** English (primary), Traditional Chinese (Hong Kong)

**Detailed description**

> An unofficial, 100% read-only journal overlay for Vest Markets perpetuals.
>
> Vest Journal Pro reads the trade history that your own browser session already loads and turns it into a review workstation — nothing is ever sent to a server, nothing is ever written back to your account.
>
> • Dynamic Island: today's PnL, win rate, trade count and the next macro red-folder countdown, docked above the chart.
> • Win-rate rings: overall, long-only, short-only and profit factor, plus per-symbol contribution.
> • PnL calendar: daily net PnL on a month grid with US market holidays, early closes and NFP / CPI / PPI / FOMC markers.
> • Candlestick replay: entry/exit markers, the connecting PnL line, PnL zone shading and red-folder markers on the replay chart — wheel to zoom, drag to pan, crosshair for OHLC.
> • Review notes and tags per trade, stored locally.
> • Eight themes, including Liquid Glass light and dark.
>
> Read-only by design: the extension never places, modifies or cancels orders, never asks for API keys and never stores session tokens. All data stays in your own Chrome profile.
>
> Not affiliated with, endorsed by, or connected to Vest Markets. "Vest" is used only to describe compatibility. Trading involves substantial risk; this tool is an educational review aid, not investment advice.
>
> **Affiliate disclosure:** the About panel and toolbar popup contain a Vest Markets sign-up link carrying the author's referral code `KINFX`. If you open an account through it, the author may earn a commission from Vest Markets at no extra cost to you. Promotional discounts are set by Vest Markets and vary by campaign; the extension never alters coupons or checkout fields.

## Listing (Traditional Chinese / 繁體中文)

- **名稱：** Vest Journal Pro（KINFX 製作）
- **簡短說明：** 非官方、100% 只讀的 Vest Markets 交易日誌：靈動島盈虧、勝率圓環、紅旗日曆、K 線覆盤。

**詳細說明**

> 非官方、100% 只讀的 Vest Markets 永續合約交易日誌覆蓋層。
>
> Vest Journal Pro 只讀取你瀏覽器本身已經載入的成交紀錄，整理成覆盤工作台 —— 不會上傳任何資料，亦不會改動你的帳戶。
>
> • 靈動島：今日盈虧、勝率、交易數與下個紅旗倒數，固定在圖表上方。
> • 勝率圓環：總勝率、做多、做空、盈虧比，加品種貢獻度。
> • 盈虧日曆：逐日淨盈虧，標示美股休市、提早收市與 NFP／CPI／PPI／FOMC。
> • K 線覆盤：入場／出場標記、盈虧連線、盈虧區間陰影、紅旗事件線；滾輪縮放、拖曳平移、十字線顯示 OHLC。
> • 逐筆覆盤筆記與標籤，全部存於本機。
> • 八套主題，包括液態玻璃明暗兩款。
>
> 全程只讀：不下單、不改單、不取消訂單，不要求 API 金鑰，不儲存登入憑證；所有資料留在你自己的 Chrome profile。
>
> 本工具與 Vest Markets 並無任何隸屬、授權或合作關係，「Vest」僅用於說明兼容性。交易涉及重大風險，本工具屬教育與覆盤用途，不構成投資建議。
>
> **聯盟披露：** 關於面板與工具列彈窗內含一條帶有作者推薦碼 `KINFX` 的 Vest Markets 註冊連結。若你透過該連結開戶，作者可能從 Vest Markets 獲得佣金，你不會因此多付費用。優惠由 Vest Markets 按其活動決定並隨時調整；本擴充功能不會改動優惠碼或結帳欄位。

## Privacy practices tab

- **Single purpose:** "Displays a read-only trade journal, PnL calendar and candlestick replay for the user's own Vest Markets account page."
- **`storage` justification:** "Stores the user's journal settings (theme, language), their own review notes/tags and a local cache of their trades so the dashboard renders instantly. Data never leaves the device."
- **Content script scope `https://next.vestmarkets.com/*`:** "Required to render the journal overlay on the user's own Vest Markets trading page, passively read the closed-position JSON GET responses that page loads, and — only when the user explicitly clicks the Refresh button — issue a single read-only GET (`redirect: 'error'`, `credentials: 'include'`) to that same observed `*.vestmarkets.com` closed-positions endpoint. The extension declares no host permissions, never reads Authorization/Cookie headers, never sends POST/PUT/DELETE, and never transmits data off-device."
- **Remote code:** No, I am not using remote code.
- **Data usage:** no user data collected, no sale, no third-party transfer, no advertising use.
- **Affiliate disclosure (CWS Affiliate Ads policy):** the store listing and the in-product About panel/popup both disclose that Vest Markets links use the author's referral code `KINFX` and may earn a commission; disclosure is visible before install and inside the UI.
- **Privacy policy URL:** https://github.com/Kinfxhk/vest-journal-ext/blob/main/PRIVACY.md
- **Homepage / support URL:** https://github.com/Kinfxhk/vest-journal-ext

## Reviewer notes

- The extension is **read-only toward the account**: no POST/PUT/PATCH/DELETE is ever issued to Vest.
- It **does** call the page's own TradingView chart API (`setVisibleRange` / `createShape` / `removeEntity`) when the user clicks a trade row, to draw entry/exit markers on the chart already on screen. This is a visual overlay only.
- No host permissions, no `cookies`, no `webRequest`, no `tabs`, no `debugger`. The only API permission is `storage`.

## Assets

| Asset | File | Size |
|---|---|---|
| Store icon | `store/icon-128.png` | 128×128 |
| Screenshot 1 | `store/shot-01.jpg` | 1280×800 |
| Screenshot 2 | `store/shot-02.jpg` | 1280×800 |
| Screenshot 3 | `store/shot-03.jpg` | 1280×800 |
| Screenshot 4 | `store/shot-04.jpg` | 1280×800 |
| Screenshot 5 | `store/shot-05.jpg` | 1280×800 |
| Small promo tile | `store/promo-440x280.png` | 440×280 |

Regenerate with `tools/make-store-assets.sh` (needs `assets/icon-1024-v2.png` and `docs/screenshots/*.png`).

## Pre-submit checklist

- [ ] `node tools/check-syntax.mjs` OK
- [ ] `node tests/run-tests.mjs` all green
- [ ] `node tools/build-packages.mjs` builds zip with manifest at root
- [ ] manifest description ≤ 132 chars
- [ ] 8-Gate adversarial audit PASS (`auditor` profile, `ADVERSARIAL_RELEASE_GATE.md`)
- [ ] Developer account: EEA trader status = Non-trader, contact email verified
- [ ] Privacy policy URL returns 200 while logged out
