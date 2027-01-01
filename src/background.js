// All Vest tabs share the same storage keys. Serialize read/merge/write in the worker.
import { STORAGE_KEYS } from './shared/constants.js';
import { mergeTrades } from './content/vest-readonly-client.js';

let pending = Promise.resolve();

async function persist(msg) {
  if (msg.type === 'vjp-merge-trades') {
    const key = STORAGE_KEYS.cachedTrades;
    const stored = await chrome.storage.local.get([key]);
    await chrome.storage.local.set({ [key]: mergeTrades(stored[key], msg.trades) });
  } else {
    const key = STORAGE_KEYS.notes;
    const stored = await chrome.storage.local.get([key]);
    await chrome.storage.local.set({ [key]: { ...stored[key], [msg.tradeId]: msg.entry } });
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return false;
  if (msg?.type !== 'vjp-merge-trades' && msg?.type !== 'vjp-save-note') return false;
  const result = pending.then(() => persist(msg));
  pending = result.catch(() => {});
  result.then(() => sendResponse({ ok: true }), () => sendResponse({ ok: false }));
  return true;
});
