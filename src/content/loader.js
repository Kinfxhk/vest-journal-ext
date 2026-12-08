// Classic MV3 content script loader -> dynamically imports ES module entry point.
(async () => {
  try {
    await import(chrome.runtime.getURL('src/content/main.js'));
  } catch (err) {
    console.error('[Vest Journal Pro] failed to load:', err);
  }
})();
