// Unified Vest Journal Pro UI Controller (Dynamic Island + Native <dialog> Workstation).
// Shared identically by both the Chrome MV3 Content Script and the Standalone Interactive Demo.

import { ABOUT_CREDITS, DEFAULT_LOCALE, DEFAULT_THEME, EXT_VERSION } from '../shared/constants.js';
import { t } from '../shared/i18n.js';
import { getThemeMeta, normalizeThemeId, THEMES } from '../shared/themes.js';
import {
  computeJournalStats,
  filterTrades,
  formatHktDateTime,
  formatHoldDuration,
  formatPrice,
  formatSignedUsd,
} from '../shared/journal-math.js';
import { renderCandlestickReplaySvg } from '../shared/candlestick-replay.js';
import { renderDynamicIslandHtml } from './dynamic-island.js';
import { renderAnalyticsStrip } from './svg-charts.js';
import { renderPnlCalendar } from './pnl-calendar.js';
import { renderTradeTableShell, sortTradeTableByButton } from './trade-table.js';

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderThemePopoverHtml(popoverId, activeThemeId, locale) {
  const activeId = normalizeThemeId(activeThemeId);
  const items = THEMES.map((th) => {
    const isActive = th.id === activeId;
    const label = locale === 'en' ? th.name_en : th.name_zh;
    return `
      <button type="button" class="vjp-theme-opt ${isActive ? 'is-active' : ''}" data-select-theme="${escapeHtml(th.id)}" aria-pressed="${isActive ? 'true' : 'false'}">
        <span class="vjp-swatch-dot ${th.glass ? 'is-glass' : ''}" style="--sw-bg:${th.swatchBg};--sw-ac:${th.swatchAccent};--sw-bd:${th.swatchBorder};" aria-hidden="true"></span>
        <span class="vjp-theme-opt-label">${escapeHtml(label)}</span>
        ${
          isActive
            ? '<svg class="vjp-theme-check" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.5L6.5 11.5L12.5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
            : ''
        }
      </button>
    `;
  }).join('');

  return `
    <div id="${escapeHtml(popoverId)}" popover="auto" class="vjp-popover vjp-theme-popover anchored-overlay">
      <div class="vjp-popover-title">${escapeHtml(t(locale, 'themeTitle'))}</div>
      <p class="vjp-popover-desc">${escapeHtml(t(locale, 'themeSubtitle'))}</p>
      <div class="vjp-theme-list">${items}</div>
    </div>
  `;
}

export function mountVestJournalApp({
  root = document.body,
  trades = [],
  notesMap = {},
  locale = DEFAULT_LOCALE,
  theme = DEFAULT_THEME,
  isDemo = false,
  nowMs = Date.now(),
  referenceDate = null,
  openOnMount = false,
  onSaveNote = async () => {},
  onLocaleChange = async () => {},
  onThemeChange = async () => {},
  onTradeSelect = async () => ({ liveSynced: false }),
} = {}) {
  const state = {
    trades: [...trades],
    notesMap: { ...notesMap },
    locale: locale === 'en' ? 'en' : 'zh-HK',
    theme: normalizeThemeId(theme),
    isDemo,
    nowMs,
    referenceDate,
    calYear: 2026,
    calMonth: 11, // Dec 2026
    filters: { symbol: 'ALL', side: 'ALL', outcome: 'ALL', date: '', query: '' },
    selectedTradeId: trades[0]?.id || null,
    liveSyncedTradeId: null,
    saveToast: false,
  };

  // Initialize calendar month to latest trade if available
  if (state.trades[0]?.exitTime) {
    const d = new Date(state.trades[0].exitTime + 8 * 3600_000);
    state.calYear = d.getUTCFullYear();
    state.calMonth = d.getUTCMonth();
  }

  const host = document.createElement('div');
  host.className = 'vjp-root';
  host.dataset.vjpUi = '1';
  host.dataset.vjpTheme = state.theme;

  const islandEl = document.createElement('div');
  islandEl.className = 'vjp-island';
  islandEl.setAttribute('role', 'region');
  islandEl.setAttribute('aria-label', 'Vest Journal Pro Dynamic Island');

  const islandPopoverHost = document.createElement('div');
  islandPopoverHost.className = 'vjp-island-popover-host';

  const dialog = document.createElement('dialog');
  dialog.className = 'vjp-dialog';
  dialog.id = 'vjp-journal-dialog';
  dialog.setAttribute('aria-labelledby', 'vjp-dialog-title');
  dialog.setAttribute('closedby', 'any');

  host.append(islandEl, islandPopoverHost, dialog);
  root.append(host);

  // Fallback light-dismiss for browsers without native dialog closedby="any"
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    });
  }

  function getSelectedTrade(filtered) {
    return (
      state.trades.find((tr) => tr.id === state.selectedTradeId) ||
      filtered[0] ||
      state.trades[0] ||
      null
    );
  }

  function renderIsland() {
    const stats = computeJournalStats(state.trades, state.referenceDate);
    islandEl.innerHTML = renderDynamicIslandHtml({
      stats,
      locale: state.locale,
      nowMs: state.nowMs,
      isDemo: state.isDemo,
      theme: state.theme,
    });
    islandPopoverHost.innerHTML = renderThemePopoverHtml('vjp-island-theme-popover', state.theme, state.locale);
  }

  function renderReplaySection(selectedTrade) {
    if (!selectedTrade) {
      return `
        <section class="vjp-replay-pane">
          <div class="vjp-pane-head"><div class="vjp-pane-title">${escapeHtml(t(state.locale, 'replayTitle'))}</div></div>
          <div class="vjp-replay-empty">${escapeHtml(t(state.locale, 'replayHint'))}</div>
        </section>
      `;
    }

    const isWin = Number(selectedTrade.netPnl) >= 0;
    const saved = state.notesMap[selectedTrade.id] || {};
    const noteVal = saved.note ?? selectedTrade.note ?? '';
    const tagsVal = (saved.tags ?? selectedTrade.tags ?? []).join(', ');
    const liveSynced = state.liveSyncedTradeId === selectedTrade.id;

    return `
      <section class="vjp-replay-pane" aria-label="${escapeHtml(t(state.locale, 'replayTitle'))}">
        <div class="vjp-pane-head">
          <div class="vjp-replay-title-group">
            <span class="vjp-pane-title">${escapeHtml(t(state.locale, 'replayTitle'))}</span>
            <span class="vjp-mono vjp-replay-sym">${escapeHtml(selectedTrade.symbol)}</span>
            <span class="vjp-side-tag ${selectedTrade.side === 'LONG' ? 'is-long' : 'is-short'}">${escapeHtml(selectedTrade.side)}</span>
            <span class="vjp-mono vjp-replay-pnl ${isWin ? 'is-pos' : 'is-neg'}">${escapeHtml(formatSignedUsd(selectedTrade.netPnl))}</span>
          </div>
          <div class="vjp-replay-badges">
            <span class="vjp-status-pill ${liveSynced ? 'is-live' : ''}">
              ${escapeHtml(liveSynced ? t(state.locale, 'replayLiveSynced') : t(state.locale, 'replayBuiltinActive'))}
            </span>
          </div>
        </div>
        <div class="vjp-replay-meta">
          <span><strong>${escapeHtml(t(state.locale, 'replayEntry'))}:</strong> <em class="vjp-mono">${escapeHtml(formatPrice(selectedTrade.entryPrice))}</em> (${escapeHtml(formatHktDateTime(selectedTrade.entryTime))})</span>
          <span><strong>${escapeHtml(t(state.locale, 'replayExit'))}:</strong> <em class="vjp-mono">${escapeHtml(formatPrice(selectedTrade.exitPrice))}</em> (${escapeHtml(formatHktDateTime(selectedTrade.exitTime))})</span>
          <span><strong>${escapeHtml(t(state.locale, 'replayHold'))}:</strong> <em class="vjp-mono">${escapeHtml(formatHoldDuration(selectedTrade.entryTime, selectedTrade.exitTime))}</em></span>
        </div>
        <div class="vjp-replay-canvas">
          ${renderCandlestickReplaySvg(selectedTrade, { width: 840, height: 340, locale: state.locale })}
        </div>
        <form class="vjp-note-editor" data-note-form="${escapeHtml(selectedTrade.id)}">
          <input type="text" class="vjp-note-input" name="note" value="${escapeHtml(noteVal)}" placeholder="${escapeHtml(t(state.locale, 'notePlaceholder'))}" aria-label="${escapeHtml(t(state.locale, 'colNotes'))}" />
          <input type="text" class="vjp-tag-input" name="tags" value="${escapeHtml(tagsVal)}" placeholder="${escapeHtml(t(state.locale, 'tagPlaceholder'))}" aria-label="Tags" />
          <button type="submit" class="vjp-btn-primary">${escapeHtml(state.saveToast ? t(state.locale, 'saved') : t(state.locale, 'saveNote'))}</button>
        </form>
      </section>
    `;
  }

  function renderDialog() {
    const stats = computeJournalStats(state.trades, state.referenceDate);
    const symbols = [...new Set(state.trades.map((tr) => tr.symbol))].sort();
    const filtered = filterTrades(state.trades, state.filters, state.notesMap);
    const selectedTrade = getSelectedTrade(filtered);

    const activeTheme = getThemeMeta(state.theme);
    const activeThemeLabel = state.locale === 'en' ? activeTheme.name_en : activeTheme.name_zh;

    dialog.innerHTML = `
      <div class="vjp-shell">
        <header class="vjp-toolbar">
          <div class="vjp-toolbar-left">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect x="1" y="1" width="14" height="14" rx="2.5" stroke="var(--vjp-border-strong, #2a3346)" stroke-width="1.3"/>
              <path d="M3.5 11L6.8 7.5L9.5 9.4L12.5 4.8" stroke="var(--vjp-pos, #10b981)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <h1 id="vjp-dialog-title" class="vjp-title">${escapeHtml(t(state.locale, 'appTitle'))}</h1>
            <span class="vjp-badge is-ro">${escapeHtml(t(state.locale, 'readOnlyBadge'))}</span>
            <span class="vjp-badge ${state.isDemo ? 'is-demo' : 'is-live'}">${escapeHtml(state.isDemo ? t(state.locale, 'demoBadge') : t(state.locale, 'liveBadge'))}</span>
          </div>
          <div class="vjp-toolbar-right">
            <button type="button" class="vjp-btn-ghost vjp-theme-trigger" popovertarget="vjp-dialog-theme-popover" title="${escapeHtml(t(state.locale, 'themeBtn'))}">
              <span class="vjp-swatch-dot ${activeTheme.glass ? 'is-glass' : ''}" style="--sw-bg:${activeTheme.swatchBg};--sw-ac:${activeTheme.swatchAccent};--sw-bd:${activeTheme.swatchBorder};" aria-hidden="true"></span>
              <span>${escapeHtml(activeThemeLabel)}</span>
            </button>
            <button type="button" class="vjp-btn-ghost" data-toggle-locale>${state.locale === 'zh-HK' ? 'EN' : '繁中'}</button>
            <button type="button" class="vjp-btn-ghost" popovertarget="vjp-about-popover">${escapeHtml(t(state.locale, 'about'))}</button>
            <button type="button" class="vjp-btn-close" data-close-dialog aria-label="${escapeHtml(t(state.locale, 'close'))}">&times;</button>
          </div>
        </header>

        ${renderThemePopoverHtml('vjp-dialog-theme-popover', state.theme, state.locale)}

        <div id="vjp-about-popover" popover="auto" class="vjp-popover anchored-overlay">
          <div class="vjp-popover-title">${escapeHtml(t(state.locale, 'aboutTitle'))} v${EXT_VERSION}</div>
          <p class="vjp-popover-desc">${escapeHtml(t(state.locale, 'aboutDesc'))}</p>
          <div class="vjp-popover-meta">${escapeHtml(ABOUT_CREDITS.license)} · ${escapeHtml(ABOUT_CREDITS.author)}</div>
          <div class="vjp-popover-partner">
            <div class="vjp-popover-k">${escapeHtml(t(state.locale, 'aboutPartnerLabel'))}</div>
            <div class="vjp-popover-v">${escapeHtml(t(state.locale, 'aboutDisclosure'))}</div>
            <a href="${escapeHtml(ABOUT_CREDITS.referralUrl)}" target="_blank" rel="noopener noreferrer" class="vjp-popover-link">${escapeHtml(t(state.locale, 'aboutOpenLink'))}</a>
          </div>
        </div>

        <div class="vjp-body">
          ${renderAnalyticsStrip(stats, state.locale)}
          <div class="vjp-workspace-split">
            ${renderPnlCalendar({
              year: state.calYear,
              month: state.calMonth,
              dailyMap: stats.dailyMap,
              selectedDate: state.filters.date,
              locale: state.locale,
            })}
            ${renderReplaySection(selectedTrade)}
          </div>
          ${renderTradeTableShell(filtered, {
            symbols,
            filters: state.filters,
            notesMap: state.notesMap,
            selectedTradeId: selectedTrade?.id || null,
            locale: state.locale,
          })}
        </div>
      </div>
    `;
  }

  function renderAll() {
    renderIsland();
    if (dialog.open) renderDialog();
  }

  function openJournal() {
    renderDialog();
    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
  }

  function closeJournal() {
    if (dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }

  async function applyTheme(nextThemeId) {
    state.theme = normalizeThemeId(nextThemeId);
    host.dataset.vjpTheme = state.theme;
    await onThemeChange(state.theme);
    renderAll();
  }

  // Event delegation on Dynamic Island
  islandEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-vjp-expand]')) {
      openJournal();
    }
  });

  // Event delegation on Island Theme Popover
  islandPopoverHost.addEventListener('click', async (e) => {
    const themeOpt = e.target.closest('[data-select-theme]');
    if (!themeOpt) return;
    const pop = islandPopoverHost.querySelector('[popover]');
    if (pop && typeof pop.hidePopover === 'function') {
      try { pop.hidePopover(); } catch { /* ignore */ }
    }
    await applyTheme(themeOpt.dataset.selectTheme);
  });

  // Event delegation inside Dialog
  dialog.addEventListener('click', async (e) => {
    if (e.target.closest('[data-close-dialog]')) {
      closeJournal();
      return;
    }

    const themeOpt = e.target.closest('[data-select-theme]');
    if (themeOpt) {
      const pop = dialog.querySelector('#vjp-dialog-theme-popover');
      if (pop && typeof pop.hidePopover === 'function') {
        try { pop.hidePopover(); } catch { /* ignore */ }
      }
      await applyTheme(themeOpt.dataset.selectTheme);
      return;
    }

    if (e.target.closest('[data-toggle-locale]')) {
      state.locale = state.locale === 'zh-HK' ? 'en' : 'zh-HK';
      await onLocaleChange(state.locale);
      renderAll();
      return;
    }

    if (e.target.closest('[data-cal-prev]')) {
      state.calMonth -= 1;
      if (state.calMonth < 0) {
        state.calMonth = 11;
        state.calYear -= 1;
      }
      renderDialog();
      return;
    }

    if (e.target.closest('[data-cal-next]')) {
      state.calMonth += 1;
      if (state.calMonth > 11) {
        state.calMonth = 0;
        state.calYear += 1;
      }
      renderDialog();
      return;
    }

    if (e.target.closest('[data-cal-clear]')) {
      state.filters.date = '';
      renderDialog();
      return;
    }

    const calCell = e.target.closest('[data-cal-date]');
    if (calCell) {
      const clickedDate = calCell.dataset.calDate;
      state.filters.date = state.filters.date === clickedDate ? '' : clickedDate;
      renderDialog();
      return;
    }

    const sortBtn = e.target.closest('[data-sort-col]');
    if (sortBtn) {
      const table = dialog.querySelector('#vjp-trade-table');
      const statusEl = dialog.querySelector('#vjp-table-status');
      sortTradeTableByButton(table, sortBtn, statusEl);
      return;
    }

    const row = e.target.closest('tr[data-trade-id]');
    if (row) {
      const id = row.dataset.tradeId;
      state.selectedTradeId = id;
      const tr = state.trades.find((x) => x.id === id);
      if (tr) {
        const res = await onTradeSelect(tr);
        state.liveSyncedTradeId = res?.liveSynced ? tr.id : null;
      }
      renderDialog();
      const selectedRow = dialog.querySelector(`tr[data-trade-id="${CSS.escape(id)}"]`);
      const tableScroll = dialog.querySelector('.vjp-table-scroll');
      if (selectedRow && tableScroll) {
        const rowBottom = selectedRow.offsetTop + selectedRow.offsetHeight;
        const viewTop = tableScroll.scrollTop;
        const viewBottom = viewTop + tableScroll.clientHeight;
        if (rowBottom > viewBottom) {
          tableScroll.scrollTop = rowBottom - tableScroll.clientHeight;
        } else if (selectedRow.offsetTop < viewTop) {
          tableScroll.scrollTop = selectedRow.offsetTop;
        }
      }
    }
  });

  dialog.addEventListener('keydown', async (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const row = e.target.closest('tr[data-trade-id]');
      if (row) {
        e.preventDefault();
        row.click();
      }
    }
  });

  dialog.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-filter]');
    if (!sel) return;
    state.filters[sel.dataset.filter] = sel.value;
    renderDialog();
  });

  dialog.addEventListener('input', (e) => {
    const inp = e.target.closest('input[data-filter="query"]');
    if (!inp) return;
    state.filters.query = inp.value;
    const cursor = inp.selectionStart;
    renderDialog();
    const nextInp = dialog.querySelector('input[data-filter="query"]');
    if (nextInp) {
      nextInp.focus();
      if (typeof cursor === 'number') nextInp.setSelectionRange(cursor, cursor);
    }
  });

  dialog.addEventListener('submit', async (e) => {
    const form = e.target.closest('form[data-note-form]');
    if (!form) return;
    e.preventDefault();
    const tradeId = form.dataset.noteForm;
    const note = form.elements.note.value.trim();
    const tags = form.elements.tags.value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    state.notesMap[tradeId] = { note, tags, updatedAt: Date.now() };
    await onSaveNote(tradeId, state.notesMap[tradeId]);
    state.saveToast = true;
    renderDialog();
    setTimeout(() => {
      state.saveToast = false;
      if (dialog.open) renderDialog();
    }, 1500);
  });

  renderAll();
  if (openOnMount) openJournal();

  return {
    openJournal,
    closeJournal,
    selectTrade(tradeId) {
      state.selectedTradeId = tradeId;
      renderDialog();
    },
    setTrades(nextTrades, { isDemo: nextDemo = false } = {}) {
      state.trades = [...nextTrades];
      state.isDemo = nextDemo;
      if (!state.selectedTradeId && state.trades[0]) state.selectedTradeId = state.trades[0].id;
      renderAll();
    },
    setTheme(nextThemeId) {
      state.theme = normalizeThemeId(nextThemeId);
      host.dataset.vjpTheme = state.theme;
      renderAll();
    },
    tick(nextNowMs = Date.now()) {
      state.nowMs = nextNowMs;
      renderIsland();
    },
    destroy() {
      host.remove();
    },
    elements: { host, islandEl, dialog },
  };
}
