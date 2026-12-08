// Content Script Entry Point on https://next.vestmarkets.com/*
// Mounts the Dynamic Island & Pro Trade Journal modal (100% read-only).

import { DEMO_REFERENCE_DATE, DEMO_REFERENCE_NOW_MS, DEMO_TRADES } from '../shared/demo-data.js';
import { mountVestJournalApp } from '../ui/journal-modal.js';
import {
  injectReadOnlyBridge,
  loadLocalJournalState,
  requestLiveChartHighlight,
  saveLocalLocale,
  saveLocalNote,
  saveLocalTheme,
} from './vest-readonly-client.js';

(async () => {
  if (document.querySelector('[data-vjp-ui="1"]')) return;

  const saved = await loadLocalJournalState();
  const hasLiveCache = saved.cachedTrades.length > 0;
  const initialTrades = hasLiveCache ? saved.cachedTrades : DEMO_TRADES;

  const app = mountVestJournalApp({
    root: document.body || document.documentElement,
    trades: initialTrades,
    notesMap: saved.notesMap,
    locale: saved.locale,
    theme: saved.theme,
    isDemo: !hasLiveCache,
    nowMs: hasLiveCache ? Date.now() : DEMO_REFERENCE_NOW_MS,
    referenceDate: hasLiveCache ? null : DEMO_REFERENCE_DATE,
    openOnMount: false,
    onSaveNote: saveLocalNote,
    onLocaleChange: saveLocalLocale,
    onThemeChange: saveLocalTheme,
    onTradeSelect: (trade) => requestLiveChartHighlight(trade),
  });

  injectReadOnlyBridge((observedTrades) => {
    if (observedTrades.length > 0) {
      app.setTrades(observedTrades, { isDemo: false });
    }
  });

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
