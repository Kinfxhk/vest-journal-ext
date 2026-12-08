// Interactive Monthly PnL Calendar with US Market Holidays, Early Closes & Red Folder news badges.

import { t } from '../shared/i18n.js';
import { formatSignedUsd } from '../shared/journal-math.js';
import { getHolidayForDate, getRedFoldersForDate } from '../shared/market-calendar.js';

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const MONTH_NAMES_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function renderPnlCalendar({
  year,
  month, // 0-indexed (0=Jan, 11=Dec)
  dailyMap = {},
  selectedDate = '',
  locale = 'zh-HK',
}) {
  const firstDay = new Date(Date.UTC(year, month, 1));
  const startDow = firstDay.getUTCDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const monthLabel = locale === 'en' ? `${MONTH_NAMES_EN[month]} ${year}` : `${year}年 ${month + 1}月`;

  const weekdays = t(locale, 'weekdays');
  const headerCells = weekdays.map((w) => `<div class="vjp-cal-wd">${escapeHtml(w)}</div>`).join('');

  const cells = [];
  for (let i = 0; i < startDow; i += 1) {
    cells.push('<div class="vjp-cal-cell is-empty" aria-hidden="true"></div>');
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const rec = dailyMap[dateStr] || null;
    const holiday = getHolidayForDate(dateStr);
    const rfList = getRedFoldersForDate(dateStr);
    const isSelected = selectedDate === dateStr;

    let heatClass = '';
    if (rec && rec.trades > 0) {
      if (rec.netPnl > 300) heatClass = 'is-win-strong';
      else if (rec.netPnl > 0) heatClass = 'is-win';
      else if (rec.netPnl < -200) heatClass = 'is-loss-strong';
      else if (rec.netPnl < 0) heatClass = 'is-loss';
    }

    const badges = [];
    if (holiday) {
      const hTitle = locale === 'en' ? holiday.name_en : holiday.name_zh;
      const hTag = holiday.type === 'early_close' ? 'EC' : 'HOL';
      badges.push(`<span class="vjp-cal-badge is-holiday" title="${escapeHtml(hTitle)}">${hTag}</span>`);
    }
    if (rfList.length > 0) {
      const rfTitle = rfList.map((r) => `${r.time} ${locale === 'en' ? r.name_en : r.name_zh}`).join(' · ');
      badges.push(`<span class="vjp-cal-badge is-rf" title="${escapeHtml(rfTitle)}">${escapeHtml(rfList[0].short)}</span>`);
    }

    const pnlHtml =
      rec && rec.trades > 0
        ? `<div class="vjp-cal-pnl ${rec.netPnl >= 0 ? 'is-pos' : 'is-neg'}">${escapeHtml(formatSignedUsd(rec.netPnl, 0))}</div>
           <div class="vjp-cal-cnt">${rec.trades}${escapeHtml(t(locale, 'calTradesUnit'))}</div>`
        : '<div class="vjp-cal-pnl is-flat">--</div>';

    cells.push(`
      <button type="button" class="vjp-cal-cell ${heatClass} ${isSelected ? 'is-selected' : ''}" data-cal-date="${dateStr}">
        <div class="vjp-cal-top">
          <span class="vjp-cal-day">${day}</span>
          <span class="vjp-cal-badges">${badges.join('')}</span>
        </div>
        ${pnlHtml}
      </button>
    `);
  }

  return `
    <section class="vjp-cal-pane" aria-label="${escapeHtml(t(locale, 'calTitle'))}">
      <div class="vjp-pane-head">
        <div class="vjp-pane-title">${escapeHtml(t(locale, 'calTitle'))}</div>
        <div class="vjp-cal-nav">
          ${selectedDate ? `<button type="button" class="vjp-btn-ghost" data-cal-clear>${escapeHtml(t(locale, 'calClearDate'))}</button>` : ''}
          <button type="button" class="vjp-btn-ghost" data-cal-prev aria-label="${escapeHtml(t(locale, 'calPrevMonth'))}">&lsaquo;</button>
          <span class="vjp-cal-month">${escapeHtml(monthLabel)}</span>
          <button type="button" class="vjp-btn-ghost" data-cal-next aria-label="${escapeHtml(t(locale, 'calNextMonth'))}">&rsaquo;</button>
        </div>
      </div>
      <div class="vjp-cal-legend">
        <span class="vjp-legend-item"><i class="vjp-dot is-rf"></i>${escapeHtml(t(locale, 'calRedFolder'))}</span>
        <span class="vjp-legend-item"><i class="vjp-dot is-holiday"></i>${escapeHtml(t(locale, 'calHoliday'))} / ${escapeHtml(t(locale, 'calEarlyClose'))}</span>
      </div>
      <div class="vjp-cal-grid">
        ${headerCells}
        ${cells.join('')}
      </div>
    </section>
  `;
}
