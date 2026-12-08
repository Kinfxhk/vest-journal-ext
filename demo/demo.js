// Standalone Interactive Demo bootstrapper (uses localStorage for persistent notes/tags/locale).
import { DEFAULT_LOCALE, STORAGE_KEYS } from '../src/shared/constants.js';
import { DEMO_REFERENCE_DATE, DEMO_REFERENCE_NOW_MS, DEMO_TRADES } from '../src/shared/demo-data.js';
import { mountVestJournalApp } from '../src/ui/journal-modal.js';

function loadNotes() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.notes) || '{}');
  } catch {
    return {};
  }
}

function loadLocale() {
  try {
    return localStorage.getItem(STORAGE_KEYS.locale) || DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

const params = new URLSearchParams(window.location.search);
const openOnMount = params.get('open') !== '0';
const initialTrade = params.get('trade');

const app = mountVestJournalApp({
  root: document.body,
  trades: DEMO_TRADES,
  notesMap: loadNotes(),
  locale: loadLocale(),
  isDemo: true,
  nowMs: DEMO_REFERENCE_NOW_MS,
  referenceDate: DEMO_REFERENCE_DATE,
  openOnMount,
  onSaveNote(tradeId, entry) {
    const notes = { ...loadNotes(), [tradeId]: entry };
    localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
  },
  onLocaleChange(nextLocale) {
    localStorage.setItem(STORAGE_KEYS.locale, nextLocale);
  },
  onTradeSelect() {
    return Promise.resolve({ liveSynced: false });
  },
});

if (initialTrade) {
  app.selectTrade(initialTrade);
}

document.getElementById('demo-open-btn')?.addEventListener('click', () => {
  app.openJournal();
});
