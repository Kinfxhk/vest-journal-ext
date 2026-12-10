# Privacy Policy — Vest Journal Pro

_Last updated: 2026-12-10 · Applies to extension version 1.0.4_

**Vest Journal Pro** ("the extension") is an unofficial, read-only trade-journal overlay for `next.vestmarkets.com`, published by KINFX. It is not affiliated with, endorsed by, or operated by Vest Markets.

## 1. What the extension does with data

The extension has three kinds of data handling, and all three happen **inside your own browser**:

1. **Passive observation & explicit 1-click read-only refresh.** When you are logged in to `next.vestmarkets.com`, that page makes its own HTTPS `GET` requests to `*.vestmarkets.com` to load your closed positions, executions and history. The extension attaches a small script to that page which **clones those already-completed responses** (JSON only, GET only, excluding open-position/open-order endpoints) so the journal can display them. The original request and response are returned to the page untouched. **Only when you explicitly click the Refresh button** inside the journal toolbar, the extension issues a single read-only `GET` (`redirect: 'error'`, `credentials: 'include'`) to the same observed `*.vestmarkets.com` closed-positions endpoint. The extension never reads or stores `Authorization`, `Cookie`, or `Proxy-Authorization` headers, never adds custom headers, never sends `POST`/`PUT`/`PATCH`/`DELETE` requests, and never transmits data off-device.
2. **Local storage.** Trades parsed from those responses, your review notes/tags, and your theme/language preferences are written to `chrome.storage.local` in your own Chrome profile.
3. **Chart highlighting on request.** When you click a trade row, the extension may call the page's own TradingView chart API (`setVisibleRange`, `createShape`, `removeEntity`) to draw entry/exit markers on the chart that is already on screen. This only changes what is drawn on the page, never the account.

## 2. What is never done

- **No telemetry.** No analytics, no crash reporting, no usage counters, no advertising identifiers.
- **No third-party servers.** The extension contains no code that sends data anywhere except the Vest Markets pages you are already using. There is no developer backend.
- **No remote code.** All JavaScript ships inside the extension package; nothing is fetched and executed at runtime (`eval` / `new Function` are not used).
- **No trading actions.** No order placement, modification, cancellation, copy trading, deposit, withdrawal or checkout/coupon mutation. The extension never writes to the Vest API.
- **No credential access.** No `cookies`, `history`, `tabs`, `webRequest` or `debugger` permissions are requested.

## 3. Permissions and why

| Permission / scope | Why it exists |
|---|---|
| `storage` | Saves your trade cache, notes, tags and display preferences locally in your browser profile. |
| Content script on `https://next.vestmarkets.com/*` | Required to render the journal overlay on your own Vest Markets trading page and to read the page's already-loaded JSON responses. |

The extension declares **no host permissions** and sends no background or off-device requests; the only network request it can initiate is a single read-only `GET` (`redirect: 'error'`, `credentials: 'include'`) to the same observed `*.vestmarkets.com` closed-positions endpoint when you explicitly click the Refresh button. It cannot read data from any other website.

## 4. Data retention and deletion

All data lives in `chrome.storage.local` on your device. Removing the extension (or clearing its data from `chrome://extensions`) deletes everything; there is no copy elsewhere to delete.

## 5. Affiliate disclosure

The About panel and the toolbar popup contain a link to Vest Markets carrying the author's referral code `KINFX`. If you sign up through it, the author may receive a commission from Vest Markets at no extra cost to you. The link is static information — the extension never injects the code, never changes checkout or coupon fields, and does not personalise offers.

## 6. Children and financial advice

The extension is a record-keeping and review aid for adults who already hold a Vest Markets account. It provides no signals, no trade recommendations and no investment advice. Trading derivatives involves substantial risk of loss.

## 7. Changes and contact

Material changes to this policy will be published in this repository with a new "last updated" date. Contact: open an issue at <https://github.com/Kinfxhk/vest-journal-ext/issues>.
