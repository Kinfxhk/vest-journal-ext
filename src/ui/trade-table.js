// Accessible Sortable & Filterable Trade History Table.
// Follows modern-web-guidance `sortable-table`:
// - Semantic <table> with <caption>, <th scope="col"><button type="button">
// - aria-sort on active <th> only, aria-description="Sortable" on buttons
// - Reorders existing <tr> elements in <tbody> using moveBefore/appendChild without rebuilding tbody.

import { t } from '../shared/i18n.js';
import { formatHktDateTime, formatHoldDuration, formatPrice, formatSignedUsd, getPnlClass } from '../shared/journal-math.js';

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderTradeTableShell(trades, { symbols = [], filters = {}, notesMap = {}, selectedTradeId = null, locale = 'zh-HK' } = {}) {
  const symOpts = ['ALL', ...symbols]
    .map((s) => `<option value="${escapeHtml(s)}" ${filters.symbol === s ? 'selected' : ''}>${s === 'ALL' ? escapeHtml(t(locale, 'filterAllSymbols')) : escapeHtml(s)}</option>`)
    .join('');

  const rowsHtml =
    trades.length === 0
      ? `<tr class="vjp-empty-row"><td colspan="9">${escapeHtml(t(locale, 'noTradesMatch'))}</td></tr>`
      : trades
          .map((tr) => {
            const isSelected = tr.id === selectedTradeId;
            const saved = notesMap[tr.id] || {};
            const noteText = saved.note ?? tr.note ?? '';
            const tags = saved.tags ?? tr.tags ?? [];
            const pnlClass = getPnlClass(tr.netPnl);
            const hold = formatHoldDuration(tr.entryTime, tr.exitTime);
            const sideLabel = String(tr.side || '').toUpperCase();

            return `
              <tr class="vjp-trade-row ${isSelected ? 'is-selected' : ''}" data-trade-id="${escapeHtml(tr.id)}" tabindex="0">
                <td class="vjp-mono" data-value="${tr.exitTime}">${escapeHtml(formatHktDateTime(tr.exitTime))}</td>
                <td class="vjp-mono vjp-sym-cell" data-value="${escapeHtml(tr.symbol)}">${escapeHtml(tr.symbol)}</td>
                <td data-value="${escapeHtml(sideLabel)}"><span class="vjp-side-tag ${sideLabel === 'LONG' ? 'is-long' : 'is-short'}">${escapeHtml(sideLabel)}</span></td>
                <td class="vjp-mono vjp-num" data-value="${tr.entryPrice}">${escapeHtml(formatPrice(tr.entryPrice))}</td>
                <td class="vjp-mono vjp-num" data-value="${tr.exitPrice}">${escapeHtml(formatPrice(tr.exitPrice))}</td>
                <td class="vjp-mono vjp-num" data-value="${tr.size ?? ''}">${escapeHtml(tr.size ?? '--')}</td>
                <td class="vjp-mono" data-value="${tr.exitTime - tr.entryTime}">${escapeHtml(hold)}</td>
                <td class="vjp-mono vjp-num ${pnlClass}" data-value="${tr.netPnl}">${escapeHtml(formatSignedUsd(tr.netPnl))}</td>
                <td class="vjp-note-cell">
                  <div class="vjp-note-preview" title="${escapeHtml(noteText)}">${escapeHtml(noteText || '--')}</div>
                  ${
                    tags.length > 0
                      ? `<div class="vjp-tag-list">${tags.slice(0, 3).map((tg) => `<span class="vjp-tag">${escapeHtml(tg)}</span>`).join('')}</div>`
                      : ''
                  }
                </td>
              </tr>
            `;
          })
          .join('');

  return `
    <section class="vjp-table-pane">
      <div class="vjp-pane-head">
        <div class="vjp-pane-title">${escapeHtml(t(locale, 'tableTitle'))} <span class="vjp-count-pill">${trades.length}</span></div>
        <div class="vjp-filters">
          <select class="vjp-select" data-filter="symbol" aria-label="${escapeHtml(t(locale, 'filterAllSymbols'))}">${symOpts}</select>
          <select class="vjp-select" data-filter="side" aria-label="${escapeHtml(t(locale, 'filterAllSides'))}">
            <option value="ALL" ${filters.side === 'ALL' ? 'selected' : ''}>${escapeHtml(t(locale, 'filterAllSides'))}</option>
            <option value="LONG" ${filters.side === 'LONG' ? 'selected' : ''}>${escapeHtml(t(locale, 'filterLong'))}</option>
            <option value="SHORT" ${filters.side === 'SHORT' ? 'selected' : ''}>${escapeHtml(t(locale, 'filterShort'))}</option>
          </select>
          <select class="vjp-select" data-filter="outcome" aria-label="${escapeHtml(t(locale, 'filterAllOutcomes'))}">
            <option value="ALL" ${filters.outcome === 'ALL' ? 'selected' : ''}>${escapeHtml(t(locale, 'filterAllOutcomes'))}</option>
            <option value="WIN" ${filters.outcome === 'WIN' ? 'selected' : ''}>${escapeHtml(t(locale, 'filterWins'))}</option>
            <option value="LOSS" ${filters.outcome === 'LOSS' ? 'selected' : ''}>${escapeHtml(t(locale, 'filterLosses'))}</option>
          </select>
          <input type="search" class="vjp-search" data-filter="query" value="${escapeHtml(filters.query || '')}" placeholder="${escapeHtml(t(locale, 'filterSearchPlaceholder'))}" aria-label="${escapeHtml(t(locale, 'filterSearchPlaceholder'))}" />
        </div>
      </div>
      <div class="vjp-table-scroll" role="region" aria-labelledby="vjp-table-cap" tabindex="0">
        <table class="vjp-table" id="vjp-trade-table">
          <caption id="vjp-table-cap" class="vjp-sr-only">${escapeHtml(t(locale, 'tableTitle'))}</caption>
          <thead>
            <tr>
              <th scope="col" data-type="number" aria-sort="descending"><button type="button" class="vjp-sort-btn" data-sort-col="0" aria-description="Sortable">${escapeHtml(t(locale, 'colTime'))}<span class="vjp-sort-ico" aria-hidden="true"></span></button></th>
              <th scope="col" data-type="text"><button type="button" class="vjp-sort-btn" data-sort-col="1" aria-description="Sortable">${escapeHtml(t(locale, 'colSymbol'))}<span class="vjp-sort-ico" aria-hidden="true"></span></button></th>
              <th scope="col" data-type="text"><button type="button" class="vjp-sort-btn" data-sort-col="2" aria-description="Sortable">${escapeHtml(t(locale, 'colSide'))}<span class="vjp-sort-ico" aria-hidden="true"></span></button></th>
              <th scope="col" data-type="number" class="vjp-num"><button type="button" class="vjp-sort-btn" data-sort-col="3" aria-description="Sortable">${escapeHtml(t(locale, 'colEntry'))}<span class="vjp-sort-ico" aria-hidden="true"></span></button></th>
              <th scope="col" data-type="number" class="vjp-num"><button type="button" class="vjp-sort-btn" data-sort-col="4" aria-description="Sortable">${escapeHtml(t(locale, 'colExit'))}<span class="vjp-sort-ico" aria-hidden="true"></span></button></th>
              <th scope="col" data-type="number" class="vjp-num"><button type="button" class="vjp-sort-btn" data-sort-col="5" aria-description="Sortable">${escapeHtml(t(locale, 'colSize'))}<span class="vjp-sort-ico" aria-hidden="true"></span></button></th>
              <th scope="col" data-type="number"><button type="button" class="vjp-sort-btn" data-sort-col="6" aria-description="Sortable">${escapeHtml(t(locale, 'colHold'))}<span class="vjp-sort-ico" aria-hidden="true"></span></button></th>
              <th scope="col" data-type="number" class="vjp-num"><button type="button" class="vjp-sort-btn" data-sort-col="7" aria-description="Sortable">${escapeHtml(t(locale, 'colPnl'))}<span class="vjp-sort-ico" aria-hidden="true"></span></button></th>
              <th scope="col">${escapeHtml(t(locale, 'colNotes'))}</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
      <div class="vjp-sr-only" role="status" id="vjp-table-status"></div>
    </section>
  `;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Sort existing <tr> nodes in-place without rebuilding tbody DOM. */
export function sortTradeTableByButton(table, button, statusEl) {
  if (!table || !button) return;
  const th = button.closest('th');
  const tbody = table.tBodies[0];
  if (!th || !tbody) return;
  const rows = [...tbody.rows].filter((r) => !r.classList.contains('vjp-empty-row'));
  if (rows.length === 0) return;

  const direction = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
  for (const header of table.tHead.rows[0].cells) header.removeAttribute('aria-sort');
  th.setAttribute('aria-sort', direction);

  const index = th.cellIndex;
  const type = th.dataset.type || 'text';
  const factor = direction === 'ascending' ? 1 : -1;

  rows.sort((a, b) => {
    const va = a.cells[index]?.dataset.value ?? a.cells[index]?.textContent.trim() ?? '';
    const vb = b.cells[index]?.dataset.value ?? b.cells[index]?.textContent.trim() ?? '';
    if (type === 'number') return factor * (Number(va) - Number(vb));
    return factor * collator.compare(va, vb);
  });

  for (const row of rows) {
    if (typeof tbody.moveBefore === 'function') tbody.moveBefore(row, null);
    else tbody.appendChild(row);
  }
  if (statusEl) {
    statusEl.textContent = `Sorted by ${button.textContent.trim()}, ${direction}, ${rows.length} rows`;
  }
}
