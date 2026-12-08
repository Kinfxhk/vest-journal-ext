// Classic MV3 content script loader -> dynamically imports ES module entry point.
// Runs at document_start so the read-only network bridge is installed before the
// Vest SPA fires its first account/position/history requests.
(async () => {
  try {
    // document.head does not exist yet at document_start; keep the import queued
    // on the microtask queue so the bridge mounts as the DOM materialises.
    await import(chrome.runtime.getURL('src/content/main.js'));
  } catch (err) {
    console.error('[Vest Journal Pro] failed to load:', err);
  }
})();
