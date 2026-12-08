# Privacy Policy — Vest Journal Pro

**Vest Journal Pro** is a 100% read-only, zero-telemetry trade journal extension for `next.vestmarkets.com`.

- **Zero Telemetry & Zero Analytics:** No usage metrics, crash reports, or personal trade data are ever transmitted to any third-party server.
- **100% Read-Only:** The extension never places, modifies, or cancels orders, never executes copy trades, and never mutates checkout or coupon inputs.
- **Local-Only Storage:** Your review notes, trade tags, language preference, and cached trade history are stored strictly on your own device via `chrome.storage.local` (or `localStorage` in the standalone Demo).
- **Minimal Permissions:** Only `storage` is requested, with host access restricted to `https://next.vestmarkets.com/*` and `https://api-gateway.hz.vestmarkets.com/*` for reading your active session's trade history.
