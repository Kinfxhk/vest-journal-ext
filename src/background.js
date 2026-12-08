// Minimal MV3 background service worker (zero network telemetry, 100% read-only).
chrome.runtime.onInstalled.addListener(() => {
  // No-op: all user notes & preferences live locally in chrome.storage.local.
});
