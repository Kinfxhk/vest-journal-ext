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
  let hasLiveSession = false;
  const pendingBatches = [];

  function onObservedTrades(observedTrades) {
    if (!observedTrades || observedTrades.length === 0) return;
    if (!stateLoaded) {
      pendingBatches.push(observedTrades);
      return;
    }
    const prevCount = liveTrades.length;
    liveTrades = mergeTrades(liveTrades, observedTrades);
    saveLocalCachedTrades(liveTrades);
    hasLiveSession = liveTrades.length > 0;
    if (app) {
      app.setTrades(liveTrades, { isDemo: false });
      const added = Math.max(0, liveTrades.length - prevCount);
      app.toast(String(added > 0 ? added : observedTrades.length));
    }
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
  liveTrades = saved.cachedTrades;
  stateLoaded = true;
  if (pendingBatches.length > 0) {
    for (const batch of pendingBatches) {
      liveTrades = mergeTrades(liveTrades, batch);
    }
    pendingBatches.length = 0;
    saveLocalCachedTrades(liveTrades);
  }

  hasLiveSession = liveTrades.length > 0;
  const initialTrades = hasLiveSession ? liveTrades : saved.demoDismissed ? [] : DEMO_TRADES;
  const isDemo = !hasLiveSession && !saved.demoDismissed;

  async function handleRefreshTrades() {
    const latestSaved = await loadLocalJournalState();
    if (latestSaved.cachedTrades.length > 0) {
      liveTrades = mergeTrades(liveTrades, latestSaved.cachedTrades);
    }
    const res = await requestTradeHistoryRefresh();
    if (res.ok) {
      const prevCount = liveTrades.length;
      if (res.trades.length > 0) {
        liveTrades = mergeTrades(liveTrades, res.trades);
        await saveLocalCachedTrades(liveTrades);
        hasLiveSession = liveTrades.length > 0;
        if (app) app.setTrades(liveTrades, { isDemo: false });
      }
      const added = Math.max(0, liveTrades.length - prevCount);
      return { ok: true, added, total: liveTrades.length };
    }
    if (liveTrades.length > 0 && app) {
      hasLiveSession = true;
      app.setTrades(liveTrades, { isDemo: false });
    }
    return { ok: false, reason: res.reason || 'no_captured_endpoint', total: liveTrades.length };
  }

  app = mountVestJournalApp({
    root: document.body,
    trades: initialTrades,
    notesMap: saved.notesMap,
    locale: saved.locale,
    theme: saved.theme,
    isDemo,
    demoDismissed: saved.demoDismissed,
    nowMs: hasLiveSession ? Date.now() : DEMO_REFERENCE_NOW_MS,
    referenceDate: hasLiveSession ? null : DEMO_REFERENCE_DATE,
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
    if (hasLiveSession) app.tick(Date.now());
  }, 30_000);

  // Allow extension popup to open the Journal modal
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'vjp-open-journal') {
      app.openJournal();
    }
  });
})();
