// Content Script Entry Point on https://next.vestmarkets.com/*
// Mounts the Dynamic Island & Pro Trade Journal modal (100% read-only).

import { DEMO_REFERENCE_DATE, DEMO_REFERENCE_NOW_MS, DEMO_TRADES } from '../shared/demo-data.js';
import { mountVestJournalApp } from '../ui/journal-modal.js';
import {
  injectReadOnlyBridge,
  loadLocalJournalState,
  mergeTrades,
  requestLiveChartHighlight,
  requestTradeHistoryRefresh,
  saveLocalCachedTrades,
  saveLocalDemoDismissed,
  saveLocalLocale,
  saveLocalNote,
  saveLocalTheme,
} from './vest-readonly-client.js';

(async () => {
  if (document.querySelector('[data-vjp-ui="1"]')) return;

  // The bridge installs at document_start (before Vest's SPA boots), so the very
  // first closed-position / fills history requests are observed. The UI mounts later,
  // once <body> exists — anything captured in between is queued and merged once cache loads.
  let app = null;
  let stateLoaded = false;
  let liveTrades = [];
  const pendingBatches = [];

  function onObservedTrades(observedTrades) {
    if (!observedTrades || observedTrades.length === 0) return;
    if (!stateLoaded) {
      pendingBatches.push(observedTrades);
      return;
    }
    const previousIds = new Set(liveTrades.map((tr) => tr.id));
    liveTrades = mergeTrades(liveTrades, observedTrades);
    void saveLocalCachedTrades(observedTrades);
    if (app) {
      app.setTrades(liveTrades, { isDemo: false });
      const added = liveTrades.filter((tr) => !previousIds.has(tr.id)).length;
      if (added) app.toast(String(added));
    }
  }

  injectReadOnlyBridge(onObservedTrades);

  await new Promise((resolve) => {
    if (document.body) {
      resolve();
      return;
    }
    const ready = () => {
      if (!document.body) return;
      mo.disconnect();
      document.removeEventListener('DOMContentLoaded', ready);
      resolve();
    };
    const mo = new MutationObserver(ready);
    mo.observe(document, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', ready, { once: true });
  });

  const saved = await loadLocalJournalState();
  liveTrades = saved.cachedTrades;
  stateLoaded = true;
  if (pendingBatches.length > 0) {
    for (const batch of pendingBatches) {
      liveTrades = mergeTrades(liveTrades, batch);
      void saveLocalCachedTrades(batch);
    }
    pendingBatches.length = 0;
  }

  const hasLiveSession = liveTrades.length > 0;
  const initialTrades = hasLiveSession ? liveTrades : saved.demoDismissed ? [] : DEMO_TRADES;
  const isDemo = !hasLiveSession && !saved.demoDismissed;

  async function handleRefreshTrades() {
    const previousIds = new Set(liveTrades.map((tr) => tr.id));
    const latestSaved = await loadLocalJournalState();
    liveTrades = mergeTrades(liveTrades, latestSaved.cachedTrades);
    const res = await requestTradeHistoryRefresh();
    let persisted = true;
    if (res.ok && res.trades.length > 0) {
      liveTrades = mergeTrades(liveTrades, res.trades);
      persisted = await saveLocalCachedTrades(res.trades);
    }
    if (liveTrades.length > 0 && app) app.setTrades(liveTrades, { isDemo: false });
    if (!persisted) return { ok: false, reason: 'storage_error', total: liveTrades.length };
    if (!res.ok) return { ok: false, reason: res.reason || 'no_captured_endpoint', total: liveTrades.length };
    const added = liveTrades.filter((tr) => !previousIds.has(tr.id)).length;
    return { ok: true, added, total: liveTrades.length };
  }

  app = mountVestJournalApp({
    root: document.body,
    trades: initialTrades,
    notesMap: saved.notesMap,
    locale: saved.locale,
    theme: saved.theme,
    isDemo,
    demoDismissed: saved.demoDismissed,
    nowMs: isDemo ? DEMO_REFERENCE_NOW_MS : Date.now(),
    referenceDate: isDemo ? DEMO_REFERENCE_DATE : null,
    openOnMount: false,
    onSaveNote: saveLocalNote,
    onLocaleChange: saveLocalLocale,
    onThemeChange: saveLocalTheme,
    onClearDemo: () => saveLocalDemoDismissed(true),
    onRestoreDemo: () => saveLocalDemoDismissed(false),
    onTradeSelect: (trade) => requestLiveChartHighlight(trade),
    onRefreshTrades: handleRefreshTrades,
  });

  // Refresh Dynamic Island Red Folder countdown every 30s in live mode
  setInterval(() => {
    app.tick(Date.now());
  }, 30_000);

  // Allow extension popup to open the Journal modal
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'vjp-open-journal') {
      app.openJournal();
    }
  });
})();
