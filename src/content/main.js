// Content Script Entry Point on https://next.vestmarkets.com/*
// Mounts the Dynamic Island & Pro Trade Journal modal (100% read-only).

import { DEMO_REFERENCE_DATE, DEMO_REFERENCE_NOW_MS, DEMO_TRADES } from '../shared/demo-data.js';
import { mountVestJournalApp } from '../ui/journal-modal.js';
import {
  injectReadOnlyBridge,
  loadLocalJournalState,
  requestLiveChartHighlight,
  saveLocalCachedTrades,
  saveLocalDemoDismissed,
  saveLocalLocale,
  saveLocalNote,
  saveLocalTheme,
} from './vest-readonly-client.js';

(async () => {
  if (document.querySelector('[data-vjp-ui="1"]')) return;

  // The bridge installs at document_start (before Vest's SPA boots), so the very
  // first account / position / fills requests are observed. The UI mounts later,
  // once <body> exists — anything captured in between is queued.
  let app = null;
  let pendingTrades = null;

  function onObservedTrades(observedTrades) {
    if (!observedTrades || observedTrades.length === 0) return;
    saveLocalCachedTrades(observedTrades);
    if (!app) {
      pendingTrades = observedTrades;
      return;
    }
    app.setTrades(observedTrades, { isDemo: false });
    app.toast(String(observedTrades.length));
  }

  injectReadOnlyBridge(onObservedTrades);

  await new Promise((resolve) => {
    if (document.body) {
      resolve();
      return;
    }
    const mo = new MutationObserver(() => {
      if (document.body) {
        mo.disconnect();
        resolve();
      }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', () => resolve(), { once: true });
  });

  const saved = await loadLocalJournalState();
  const hasLiveCache = saved.cachedTrades.length > 0;
  const initialTrades = hasLiveCache ? saved.cachedTrades : saved.demoDismissed ? [] : DEMO_TRADES;
  const isDemo = !hasLiveCache && !saved.demoDismissed;

  app = mountVestJournalApp({
    root: document.body,
    trades: initialTrades,
    notesMap: saved.notesMap,
    locale: saved.locale,
    theme: saved.theme,
    isDemo,
    demoDismissed: saved.demoDismissed,
    nowMs: hasLiveCache ? Date.now() : DEMO_REFERENCE_NOW_MS,
    referenceDate: hasLiveCache ? null : DEMO_REFERENCE_DATE,
    openOnMount: false,
    onSaveNote: saveLocalNote,
    onLocaleChange: saveLocalLocale,
    onThemeChange: saveLocalTheme,
    onClearDemo: () => saveLocalDemoDismissed(true),
    onRestoreDemo: () => saveLocalDemoDismissed(false),
    onTradeSelect: (trade) => requestLiveChartHighlight(trade),
  });

  if (pendingTrades) {
    app.setTrades(pendingTrades, { isDemo: false });
    pendingTrades = null;
  }

  // Refresh Dynamic Island Red Folder countdown every 30s in live mode
  setInterval(() => {
    if (hasLiveCache) app.tick(Date.now());
  }, 30_000);

  // Allow extension popup to open the Journal modal
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'vjp-open-journal') {
      app.openJournal();
    }
  });
})();
