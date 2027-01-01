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
  getPnlClass,
  toHktDateStr,
} from '../shared/journal-math.js';
import { computeReplayGeometry, getReplayBarCount, renderCandlestickReplaySvg, REPLAY_PAD } from '../shared/candlestick-replay.js';
import { DEMO_REFERENCE_DATE, DEMO_REFERENCE_NOW_MS, DEMO_TRADES, generateTradeCandles } from '../shared/demo-data.js';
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

// Crosshair overlay markup (re-created whenever the replay SVG is repainted).
const CROSSHAIR_HTML = `
  <div class="vjp-crosshair" hidden aria-hidden="true">
    <div class="vjp-crosshair-v"></div>
    <div class="vjp-crosshair-h"></div>
    <div class="vjp-crosshair-ohlc"></div>
    <div class="vjp-crosshair-x"></div>
    <div class="vjp-crosshair-y"></div>
  </div>
`;

export function renderLocaleToggleHtml(locale) {
  const isZh = locale !== 'en';
  return `
    <div class="vjp-lang-seg" role="group" aria-label="${escapeHtml(t(locale, 'langLabel'))}">
      <button type="button" class="vjp-lang-opt ${isZh ? 'is-active' : ''}" data-set-locale="zh-HK" aria-pressed="${isZh ? 'true' : 'false'}">繁中</button>
      <button type="button" class="vjp-lang-opt ${!isZh ? 'is-active' : ''}" data-set-locale="en" aria-pressed="${!isZh ? 'true' : 'false'}">EN</button>
    </div>
  `;
}

export function renderRefreshButtonHtml(locale, isRefreshing = false) {
  const label = t(locale, isRefreshing ? 'refreshing' : 'refreshBtn');
  return `
    <button type="button" class="vjp-btn-ghost vjp-refresh-btn ${isRefreshing ? 'is-spinning' : ''}" data-refresh-trades title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}" ${isRefreshing ? 'disabled aria-busy="true"' : ''}>
      <svg class="vjp-refresh-ico" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M13.5 8a5.5 5.5 0 1 1-1.35-3.6M13.5 2.5v2.9h-2.9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </button>
  `;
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
  demoDismissed = false,
  nowMs = Date.now(),
  referenceDate = null,
  openOnMount = false,
  onSaveNote = async () => {},
  onLocaleChange = async () => {},
  onThemeChange = async () => {},
  onTradeSelect = async () => ({ liveSynced: false }),
  onClearDemo = async () => {},
  onRestoreDemo = async () => {},
  onRefreshTrades = null,
} = {}) {
  const state = {
    trades: [...trades],
    notesMap: { ...notesMap },
    locale: locale === 'en' ? 'en' : 'zh-HK',
    theme: normalizeThemeId(theme),
    isDemo,
    demoDismissed,
    nowMs,
    referenceDate,
    calYear: null,
    calMonth: null,
    filters: { symbol: 'ALL', side: 'ALL', outcome: 'ALL', date: '', query: '' },
    selectedTradeId: trades[0]?.id || null,
    liveSyncedTradeId: null,
    noteSaves: new Map(),
    noteDraft: null,
    isRefreshing: false,
    lastRefreshAt: 0,
    chartViews: new Map(), // tradeId -> { start, count, yZoom, yPan }
    toastText: '',
  };

  function resetCalendar() {
    const d = new Date((state.trades[0]?.exitTime ?? state.nowMs) + 8 * 3600_000);
    state.calYear = d.getUTCFullYear();
    state.calMonth = d.getUTCMonth();
  }
  resetCalendar();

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

  const toastEl = document.createElement('div');
  toastEl.className = 'vjp-toast';
  toastEl.setAttribute('role', 'status');
  toastEl.hidden = true;

  host.append(islandEl, islandPopoverHost, dialog, toastEl);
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
    return filtered.find((tr) => tr.id === state.selectedTradeId) || filtered[0] || null;
  }

  function renderIsland() {
    const stats = computeJournalStats(state.trades, state.referenceDate || toHktDateStr(state.nowMs));
    islandEl.innerHTML = renderDynamicIslandHtml({
      stats,
      locale: state.locale,
      nowMs: state.nowMs,
      isDemo: state.isDemo,
      theme: state.theme,
    });
    islandPopoverHost.innerHTML = renderThemePopoverHtml('vjp-island-theme-popover', state.theme, state.locale);
  }

  // ---- Candlestick replay viewport (TradingView-style pan / zoom) ----
  function getChartView(trade) {
    if (!trade) return null;
    let v = state.chartViews.get(trade.id);
    if (!v) {
      const total = getReplayBarCount(trade);
      v = { start: 0, count: total, yZoom: 1, yPan: 0 };
      state.chartViews.set(trade.id, v);
    }
    return v;
  }

  function clampChartView(v, total) {
    v.count = Math.max(Math.min(10, total), Math.min(total, Math.round(v.count)));
    v.start = Math.max(0, Math.min(total - v.count, Math.round(v.start)));
    v.yZoom = Math.max(0.25, Math.min(10, v.yZoom));
    v.yPan = Math.max(-6, Math.min(6, v.yPan));
    return v;
  }

  function renderReplaySection(selectedTrade) {
    if (!selectedTrade) {
      return `
        <section class="vjp-replay-pane">
          <div class="vjp-pane-head"><div class="vjp-pane-title">${escapeHtml(t(state.locale, 'replayTitle'))}</div></div>
          <div class="vjp-replay-empty">
            <div class="vjp-empty-title">${escapeHtml(t(state.locale, state.trades.length ? 'noTradesMatch' : 'emptyNoTrades'))}</div>
            <p class="vjp-empty-hint">${escapeHtml(t(state.locale, 'emptyNoTradesHint'))}</p>
            ${
              state.demoDismissed && !state.trades.length
                ? `<button type="button" class="vjp-btn-ghost" data-restore-demo>${escapeHtml(t(state.locale, 'restoreDemo'))}</button>`
                : ''
            }
          </div>
        </section>
      `;
    }

    const pnlClass = getPnlClass(selectedTrade.netPnl);
    const saved = state.notesMap[selectedTrade.id] || {};
    const saveLabel = state.noteSaves.get(selectedTrade.id)?.label || 'saveNote';
    const draft = state.noteDraft?.id === selectedTrade.id ? state.noteDraft : null;
    const noteVal = draft?.note ?? saved.note ?? selectedTrade.note ?? '';
    const tagsVal = draft?.tags ?? (saved.tags ?? selectedTrade.tags ?? []).join(', ');
    const liveSynced = state.liveSyncedTradeId === selectedTrade.id;
    const view = getChartView(selectedTrade);

    return `
      <section class="vjp-replay-pane" aria-label="${escapeHtml(t(state.locale, 'replayTitle'))}">
        <div class="vjp-pane-head">
          <div class="vjp-replay-title-group">
            <span class="vjp-pane-title">${escapeHtml(t(state.locale, 'replayTitle'))}</span>
            <span class="vjp-mono vjp-replay-sym">${escapeHtml(selectedTrade.symbol)}</span>
            <span class="vjp-side-tag ${selectedTrade.side === 'LONG' ? 'is-long' : 'is-short'}">${escapeHtml(selectedTrade.side)}</span>
            <span class="vjp-mono vjp-replay-pnl ${pnlClass}">${escapeHtml(formatSignedUsd(selectedTrade.netPnl))}</span>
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
        <div class="vjp-replay-canvas" data-chart-id="${escapeHtml(selectedTrade.id)}">
          <div class="vjp-chart-stage" tabindex="0" role="application" aria-label="${escapeHtml(t(state.locale, 'replayTitle'))}">
            ${renderCandlestickReplaySvg(selectedTrade, { width: 840, height: 340, locale: state.locale, view })}
            ${CROSSHAIR_HTML}
          </div>
          <div class="vjp-chart-hud">
            <span class="vjp-chart-hint">${escapeHtml(t(state.locale, 'chartHint'))}</span>
            <button type="button" class="vjp-btn-ghost vjp-chart-reset" data-chart-reset>${escapeHtml(t(state.locale, 'chartReset'))}</button>
          </div>
        </div>
        <form class="vjp-note-editor" data-note-form="${escapeHtml(selectedTrade.id)}">
          <input type="text" class="vjp-note-input" name="note" value="${escapeHtml(noteVal)}" placeholder="${escapeHtml(t(state.locale, 'notePlaceholder'))}" aria-label="${escapeHtml(t(state.locale, 'colNotes'))}" />
          <input type="text" class="vjp-tag-input" name="tags" value="${escapeHtml(tagsVal)}" placeholder="${escapeHtml(t(state.locale, 'tagPlaceholder'))}" aria-label="Tags" />
          <button type="submit" class="vjp-btn-primary">${escapeHtml(t(state.locale, saveLabel))}</button>
        </form>
      </section>
    `;
  }

  function renderDialog() {
    const stats = computeJournalStats(state.trades, state.referenceDate || toHktDateStr(state.nowMs));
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
            ${
              state.isDemo || state.trades.length
                ? `<span class="vjp-badge ${state.isDemo ? 'is-demo' : 'is-live'}">${escapeHtml(
                    state.isDemo ? t(state.locale, 'demoBadge') : t(state.locale, 'liveBadge')
                  )}</span>`
                : ''
            }
          </div>
          <div class="vjp-toolbar-right">
            ${
              state.isDemo
                ? `<button type="button" class="vjp-btn-ghost vjp-demo-clear" data-clear-demo title="${escapeHtml(t(state.locale, 'clearDemo'))}">${escapeHtml(t(state.locale, 'clearDemo'))}</button>`
                : ''
            }
            ${renderRefreshButtonHtml(state.locale, state.isRefreshing)}
            <button type="button" class="vjp-btn-ghost vjp-theme-trigger" popovertarget="vjp-dialog-theme-popover" title="${escapeHtml(t(state.locale, 'themeBtn'))}">
              <span class="vjp-swatch-dot ${activeTheme.glass ? 'is-glass' : ''}" style="--sw-bg:${activeTheme.swatchBg};--sw-ac:${activeTheme.swatchAccent};--sw-bd:${activeTheme.swatchBorder};" aria-hidden="true"></span>
              <span>${escapeHtml(activeThemeLabel)}</span>
            </button>
            ${renderLocaleToggleHtml(state.locale)}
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

  // ---- Toast (capture feedback, demo clear) ----
  let toastTimer = 0;
  function showToast(msg) {
    state.toastText = msg;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
      setTimeout(() => {
        if (!toastEl.classList.contains('is-visible')) toastEl.hidden = true;
      }, 220);
    }, 2600);
  }

  // ---- Chart viewport: TradingView-style wheel pan / zoom, drag, crosshair ----
  function currentChartTrade() {
    const canvas = dialog.querySelector('.vjp-replay-canvas');
    if (!canvas) return null;
    const id = canvas.dataset.chartId;
    return state.trades.find((tr) => tr.id === id) || null;
  }

  function paintChart(trade) {
    const stage = dialog.querySelector('.vjp-chart-stage');
    if (!stage || !trade) return;
    const view = getChartView(trade);
    stage.innerHTML =
      renderCandlestickReplaySvg(trade, { width: 840, height: 340, locale: state.locale, view }) + CROSSHAIR_HTML;
  }

  let chartRaf = 0;
  function scheduleChartPaint() {
    if (chartRaf) return;
    chartRaf = requestAnimationFrame(() => {
      chartRaf = 0;
      const trade = currentChartTrade();
      if (trade) paintChart(trade);
    });
  }

  function svgPoint(stage, ev) {
    const rect = stage.getBoundingClientRect();
    return {
      rect,
      x: ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 840,
      y: ((ev.clientY - rect.top) / Math.max(1, rect.height)) * 340,
    };
  }

  function updateCrosshair(trade, ev) {
    const stage = dialog.querySelector('.vjp-chart-stage');
    const ch = stage?.querySelector('.vjp-crosshair');
    if (!stage || !ch || !trade) return;
    const geo = computeReplayGeometry(trade, getChartView(trade), { width: 840, height: 340 });
    const { rect, x, y } = svgPoint(stage, ev);
    const inPlot =
      x >= REPLAY_PAD.left && x <= 840 - REPLAY_PAD.right && y >= REPLAY_PAD.top && y <= 340 - REPLAY_PAD.bottom;
    if (!inPlot) {
      ch.hidden = true;
      return;
    }

    const barIdx = Math.round(geo.start + ((x - REPLAY_PAD.left) / geo.plotW) * geo.count - 0.5);
    const i = Math.max(0, Math.min(geo.total - 1, barIdx));
    const c = geo.candles[i];
    const px = (geo.xForIdx(i) / 840) * rect.width;
    const py = (y / 340) * rect.height;
    const price = geo.maxP - ((y - REPLAY_PAD.top) / geo.plotH) * (geo.maxP - geo.minP);

    ch.hidden = false;
    ch.querySelector('.vjp-crosshair-v').style.left = `${px}px`;
    ch.querySelector('.vjp-crosshair-h').style.top = `${py}px`;
    ch.querySelector('.vjp-crosshair-ohlc').textContent =
      `O ${formatPrice(c.open)}  H ${formatPrice(c.high)}  L ${formatPrice(c.low)}  C ${formatPrice(c.close)}`;
    ch.querySelector('.vjp-crosshair-ohlc').style.left = `${(geo.xForIdx(i) / 840) * rect.width}px`;
    ch.querySelector('.vjp-crosshair-x').textContent = formatHktDateTime(c.time).slice(6);
    ch.querySelector('.vjp-crosshair-x').style.left = `${px}px`;
    ch.querySelector('.vjp-crosshair-y').textContent = formatPrice(price);
    ch.querySelector('.vjp-crosshair-y').style.top = `${py}px`;
  }

  function resetChartView(trade) {
    const total = getReplayBarCount(trade);
    const v = getChartView(trade);
    v.start = 0;
    v.count = total;
    v.yZoom = 1;
    v.yPan = 0;
    paintChart(trade);
  }

  dialog.addEventListener(
    'wheel',
    (e) => {
      const stage = e.target.closest('.vjp-chart-stage');
      if (!stage) return;
      const trade = currentChartTrade();
      if (!trade) return;
      e.preventDefault();
      e.stopPropagation();

      const v = getChartView(trade);
      const total = getReplayBarCount(trade);
      const { x } = svgPoint(stage, e);
      const plotW = 840 - REPLAY_PAD.left - REPLAY_PAD.right;
      // TradingView-style: plain wheel = zoom in / zoom out around the cursor.
      // Shift-wheel (or a horizontal two-finger swipe) pans the time axis;
      // dragging pans both axes.
      const panModifier = e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey;
      const horizontalSwipe = !panModifier && !e.ctrlKey && !e.metaKey && !e.altKey && Math.abs(e.deltaX) > Math.abs(e.deltaY);

      if (panModifier || horizontalSwipe) {
        const delta = horizontalSwipe ? e.deltaX : e.deltaY;
        v.start += (delta / 100) * Math.max(1, v.count / 10);
      } else {
        const ratio = Math.max(0, Math.min(1, (x - REPLAY_PAD.left) / plotW));
        const anchorIdx = v.start + ratio * v.count;
        const factor = Math.exp(e.deltaY * 0.0018);
        const nextCount = Math.max(Math.min(6, total), Math.min(total, v.count * factor));
        v.count = nextCount;
        v.start = anchorIdx - ratio * nextCount;
      }

      clampChartView(v, total);
      scheduleChartPaint();
    },
    { passive: false }
  );

  let dragState = null;
  dialog.addEventListener('pointerdown', (e) => {
    const stage = e.target.closest('.vjp-chart-stage');
    if (!stage || e.button !== 0) return;
    const trade = currentChartTrade();
    if (!trade) return;
    const v = getChartView(trade);
    dragState = { x: e.clientX, y: e.clientY, id: trade.id, start: v.start, yPan: v.yPan, count: v.count, yZoom: v.yZoom, moved: false };
    stage.classList.add('is-dragging');
    const ch = stage.querySelector('.vjp-crosshair');
    if (ch) ch.hidden = true;
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  });

  dialog.addEventListener('pointermove', (e) => {
    const stage = e.target.closest('.vjp-chart-stage');
    if (!stage) return;
    const trade = currentChartTrade();
    if (!trade) return;

    if (dragState && dragState.id === trade.id) {
      const rect = stage.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      const dxBars = ((e.clientX - dragState.x) / w) * dragState.count;
      const dyFrac = (e.clientY - dragState.y) / h / dragState.yZoom;
      if (Math.abs(e.clientX - dragState.x) > 2 || Math.abs(e.clientY - dragState.y) > 2) dragState.moved = true;
      const v = getChartView(trade);
      v.start = dragState.start - dxBars;
      v.yPan = dragState.yPan + dyFrac;
      clampChartView(v, getReplayBarCount(trade));
      scheduleChartPaint();
      return;
    }

    updateCrosshair(trade, e);
  });

  const endDrag = (e) => {
    if (!dragState) return;
    const stage = dialog.querySelector('.vjp-chart-stage');
    if (stage) {
      stage.classList.remove('is-dragging');
      try {
        if (e && e.pointerId !== undefined) stage.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    dragState = null;
  };
  dialog.addEventListener('pointerup', endDrag);
  dialog.addEventListener('pointercancel', endDrag);
  dialog.addEventListener('pointerleave', (e) => {
    if (!dragState) {
      const ch = dialog.querySelector('.vjp-crosshair');
      if (ch) ch.hidden = true;
    }
  });

  dialog.addEventListener('dblclick', (e) => {
    const stage = e.target.closest('.vjp-chart-stage');
    if (!stage) return;
    const trade = currentChartTrade();
    if (trade) resetChartView(trade);
  });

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

    if (e.target.closest('[data-clear-demo]')) {
      state.isDemo = false;
      state.demoDismissed = true;
      state.trades = [];
      state.selectedTradeId = null;
      state.chartViews.clear();
      state.referenceDate = null;
      state.nowMs = Date.now();
      resetCalendar();
      await onClearDemo();
      renderAll();
      showToast(t(state.locale, 'demoCleared'));
      return;
    }

    if (e.target.closest('[data-restore-demo]')) {
      state.isDemo = true;
      state.demoDismissed = false;
      state.trades = [...DEMO_TRADES];
      state.selectedTradeId = DEMO_TRADES[0]?.id || null;
      state.referenceDate = DEMO_REFERENCE_DATE;
      state.nowMs = DEMO_REFERENCE_NOW_MS;
      resetCalendar();
      state.chartViews.clear();
      await onRestoreDemo();
      renderAll();
      return;
    }

    if (e.target.closest('[data-chart-reset]')) {
      const chartTrade = currentChartTrade();
      if (chartTrade) resetChartView(chartTrade);
      return;
    }

    if (e.target.closest('[data-refresh-trades]')) {
      if (state.isRefreshing || Date.now() - state.lastRefreshAt < 1200) return;
      if (typeof onRefreshTrades !== 'function') {
        showToast(t(state.locale, 'refreshNoEndpoint'));
        return;
      }
      state.isRefreshing = true;
      renderDialog();
      let res = null;
      try {
        res = await onRefreshTrades();
      } catch {
        res = { ok: false, reason: 'fetch_error' };
      } finally {
        state.isRefreshing = false;
        state.lastRefreshAt = Date.now();
        renderAll();
      }
      if (res?.ok && res.added > 0) {
        showToast(t(state.locale, 'refreshSynced').replace('{n}', String(res.added)));
      } else if (res?.ok) {
        showToast(t(state.locale, 'refreshUpToDate'));
      } else if (res?.reason === 'no_captured_endpoint' || res?.reason === 'bridge_unavailable') {
        showToast(t(state.locale, 'refreshNoEndpoint'));
      } else if (res?.reason !== 'in_flight') {
        showToast(t(state.locale, 'refreshFailed'));
      }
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

    const localeBtn = e.target.closest('[data-set-locale]');
    if (localeBtn) {
      const nextLocale = localeBtn.dataset.setLocale === 'en' ? 'en' : 'zh-HK';
      if (nextLocale !== state.locale) {
        state.locale = nextLocale;
        await onLocaleChange(state.locale);
        renderAll();
      }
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
    const form = e.target.closest('form[data-note-form]');
    if (form) {
      // A history observation or a delayed save acknowledgement can repaint the editor.
      state.noteDraft = { id: form.dataset.noteForm, note: form.elements.note.value, tags: form.elements.tags.value };
      return;
    }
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
    const draft = state.noteDraft;
    const entry = { note, tags, updatedAt: Date.now() };
    // The form can be replaced while the worker is writing. Track the latest save per trade.
    const save = { label: 'saveNote' };
    state.noteSaves.set(tradeId, save);
    try {
      await onSaveNote(tradeId, entry);
    } catch {
      if (state.noteSaves.get(tradeId) !== save) return;
      save.label = 'saveFailed';
      renderDialog();
      return;
    }
    if (state.noteSaves.get(tradeId) !== save) return;
    if (draft?.id === tradeId && state.noteDraft === draft) state.noteDraft = null;
    state.notesMap[tradeId] = entry;
    save.label = 'saved';
    renderDialog();
    setTimeout(() => {
      if (state.noteSaves.get(tradeId) !== save) return;
      state.noteSaves.delete(tradeId);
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
      const firstLiveBatch = !nextDemo && (state.isDemo || !state.trades.length);
      state.trades = [...nextTrades];
      state.isDemo = nextDemo;
      if (!nextDemo) {
        state.demoDismissed = false;
        state.referenceDate = null;
        state.nowMs = Date.now();
      }
      if (firstLiveBatch) {
        state.filters = { symbol: 'ALL', side: 'ALL', outcome: 'ALL', date: '', query: '' };
        resetCalendar();
      }
      if (!state.trades.some((tr) => tr.id === state.selectedTradeId)) {
        state.selectedTradeId = state.trades[0]?.id || null;
      }
      renderAll();
    },
    toast(n) {
      showToast(t(state.locale, 'syncedToast').replace('{n}', String(n)));
    },
    setTheme(nextThemeId) {
      state.theme = normalizeThemeId(nextThemeId);
      host.dataset.vjpTheme = state.theme;
      renderAll();
    },
    tick(nextNowMs = Date.now()) {
      if (state.isDemo) return;
      state.nowMs = nextNowMs;
      renderIsland();
    },
    destroy() {
      host.remove();
    },
    elements: { host, islandEl, dialog },
  };
}
