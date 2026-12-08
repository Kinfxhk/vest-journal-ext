# 裝完冇顯示？ 30 秒排查 / Installed but nothing shows? 30-second check

> 90% 個案係以下三項之一：①網址唔係 Vest 2.0；②Chrome 未授予網站存取權；③裝咗舊版（≤1.0.2）。**請直接用 v1.0.3 或以上。**
> 90% of reports are one of three things: wrong URL, site access not granted, or a build older than 1.0.3. **Use v1.0.3 or newer.**

---

## 0. 先確認版本 / Check the version first

到 `chrome://extensions` → Vest Journal Pro → 版本 **必須係 1.0.3 或以上**。
Go to `chrome://extensions` → Vest Journal Pro → the version **must be 1.0.3 or newer**.

- 舊過 1.0.3 → 重新下載 [v1.0.3 ZIP](https://github.com/Kinfxhk/vest-journal-ext/releases/download/v1.0.3/vest-journal-pro-v1.0.3-chrome.zip)，解壓覆蓋原本資料夾，再按該擴充卡片的 **↻**。
- Older than 1.0.3 → download the [v1.0.3 ZIP](https://github.com/Kinfxhk/vest-journal-ext/releases/download/v1.0.3/vest-journal-pro-v1.0.3-chrome.zip), unzip over the old folder, then press **↻** on the card.

> 1.0.2 或更早有一項缺陷：Chrome 會攔截 content script 的動態模組載入，導致頁面完全冇反應（Console 會見 `Failed to fetch dynamically imported module`）。1.0.3 已改為單一打包檔。
> ≤1.0.2 had a defect: Chrome blocks dynamic module imports from content scripts, so nothing rendered (Console: `Failed to fetch dynamically imported module`). 1.0.3 ships a single bundled script.

---

## 1. 網址要係 Vest 2.0 / The URL must be Vest 2.0

| 網址 | 狀態 |
|---|---|
| `https://next.vestmarkets.com/…` | ✅ 正常 / works |
| `https://trade.vestmarkets.com/…` | ⚠️ 舊平台，2026-12-11 停用。只會顯示「切換到 Vest 2.0」提示 / legacy terminal, shows a switch notice only |
| `https://www.vestmarkets.com` · `docs.` · `mt.` | ❌ 官網／文件／MetaTrader，不注入 / not injected |

---

## 2. Chrome 要授予網站存取權 / Grant site access

![Site access](troubleshoot/01-site-access.png)

`chrome://extensions` → Vest Journal Pro **詳情資料** → **網站存取權**：
**`chrome://extensions` → Vest Journal Pro → Details → Site access:**

1. 開「**自動授予下列網站的存取權限**」/ turn on **Automatically grant access to the sites listed**
2. 見到 `https://next.vestmarkets.com/*`（同 `https://trade.vestmarkets.com/*`）/ both hosts listed
3. 回到 Vest 頁面，**按 F5 重新載入** / back to the Vest tab and **press F5**

> 未授予時，Vest 頁面右上角嘅擴充圖示會寫「需要這個網站的存取權限」，頁面就完全冇動態島。
> Until granted, the toolbar icon reads “needs access to this site” and no island appears.

---

## 3. 成功嘅樣 / What success looks like

![Working island](troubleshoot/02-working-island.png)

頁面頂部（網址列下方）會出現一條黑色膠囊，左邊寫 `VJP · DEMO DATA`（或 `READ-ONLY`），右邊有 **Open Journal**。
A dark pill appears under the address bar: `VJP · DEMO DATA` (or `READ-ONLY`) on the left, **Open Journal** on the right.

- 未登入／未載入成交紀錄時會顯示 **DEMO DATA**（示範數據），呢個係正常。
- **DEMO DATA** is expected when signed out or with no closed trades yet.

---

## 4. 仲係冇？/ Still nothing?

1. `chrome://extensions` 該卡片有無紅色「**錯誤**」按鈕？撳入去睇第一行 / any red **Errors** button on the card? Open it and read the first line.
2. 有無同時裝咗兩個（商店版 + 未封裝版）？只保留一個，否則兩條膠囊重疊 / two copies installed? Keep one.
3. `chrome://extensions` → 右上「開發人員模式」有無開？未封裝一定要開 / Developer mode must be on for unpacked.
4. 開 DevTools（⌥⌘J）→ Console 有無 `[Vest Journal Pro]` 字樣？將第一行錯誤截圖。
5. 仲未得：喺 GitHub 開 issue，貼上 **版本號 + 網址列 host + Console 第一行錯誤**。
   Still stuck: open a GitHub issue with **version + host from the address bar + the first Console error**.
