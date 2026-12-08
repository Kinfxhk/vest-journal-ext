// 2026-2027 US Market Holidays & Early Closes (NYSE / CME) + High-Impact Red Folder Schedule.
// Pure ES module: zero DOM or network dependencies. All times stored in HKT (UTC+08:00) for exact consistency.

export const US_MARKET_HOLIDAYS = Object.freeze([
  // 2026
  { date: '2026-01-01', type: 'holiday', name_zh: '元旦休市', name_en: "New Year's Day (Closed)" },
  { date: '2026-01-19', type: 'holiday', name_zh: '馬丁路德金日', name_en: 'MLK Jr. Day (Closed)' },
  { date: '2026-02-16', type: 'holiday', name_zh: '總統日', name_en: "Presidents' Day (Closed)" },
  { date: '2026-04-03', type: 'holiday', name_zh: '耶穌受難日', name_en: 'Good Friday (Closed)' },
  { date: '2026-05-25', type: 'holiday', name_zh: '陣亡將士紀念日', name_en: 'Memorial Day (Closed)' },
  { date: '2026-06-19', type: 'holiday', name_zh: '六月節休市', name_en: 'Juneteenth (Closed)' },
  { date: '2026-07-03', type: 'holiday', name_zh: '美國獨立日補假', name_en: 'Independence Day Observed (Closed)' },
  { date: '2026-09-07', type: 'holiday', name_zh: '美國勞動節', name_en: 'Labor Day (Closed)' },
  { date: '2026-11-26', type: 'holiday', name_zh: '感恩節休市', name_en: 'Thanksgiving Day (Closed)' },
  { date: '2026-11-27', type: 'early_close', name_zh: '感恩節翌日提早收市 (13:00 ET)', name_en: 'Day After Thanksgiving (13:00 ET Early Close)' },
  { date: '2026-12-24', type: 'early_close', name_zh: '平安夜提早收市 (13:00 ET)', name_en: 'Christmas Eve (13:00 ET Early Close)' },
  { date: '2026-12-25', type: 'holiday', name_zh: '聖誕節休市', name_en: 'Christmas Day (Closed)' },
  // 2027
  { date: '2027-01-01', type: 'holiday', name_zh: '元旦休市', name_en: "New Year's Day (Closed)" },
  { date: '2027-01-18', type: 'holiday', name_zh: '馬丁路德金日', name_en: 'MLK Jr. Day (Closed)' },
  { date: '2027-02-15', type: 'holiday', name_zh: '總統日', name_en: "Presidents' Day (Closed)" },
  { date: '2027-03-26', type: 'holiday', name_zh: '耶穌受難日', name_en: 'Good Friday (Closed)' },
  { date: '2027-05-31', type: 'holiday', name_zh: '陣亡將士紀念日', name_en: 'Memorial Day (Closed)' },
  { date: '2027-06-18', type: 'holiday', name_zh: '六月節補假', name_en: 'Juneteenth Observed (Closed)' },
  { date: '2027-07-05', type: 'holiday', name_zh: '美國獨立日補假', name_en: 'Independence Day Observed (Closed)' },
  { date: '2027-09-06', type: 'holiday', name_zh: '美國勞動節', name_en: 'Labor Day (Closed)' },
  { date: '2027-11-25', type: 'holiday', name_zh: '感恩節休市', name_en: 'Thanksgiving Day (Closed)' },
  { date: '2027-11-26', type: 'early_close', name_zh: '感恩節翌日提早收市 (13:00 ET)', name_en: 'Day After Thanksgiving (13:00 ET Early Close)' },
  { date: '2027-12-24', type: 'holiday', name_zh: '聖誕節補假', name_en: 'Christmas Day Observed (Closed)' },
]);

export const RED_FOLDER_EVENTS = Object.freeze([
  // Nov - Dec 2026
  { date: '2026-11-18', time: '05:20', short: 'NVDA', name_zh: 'NVDA 季績公佈', name_en: 'NVDA Q3 Earnings' },
  { date: '2026-11-25', time: '21:30', short: 'PCE', name_zh: '美國核心 PCE 物價指數', name_en: 'US Core PCE Price Index' },
  { date: '2026-12-04', time: '21:30', short: 'NFP', name_zh: '美國非農就業人口 (NFP)', name_en: 'US Non-Farm Payrolls (NFP)' },
  { date: '2026-12-10', time: '21:30', short: 'CPI', name_zh: '美國消費者物價指數 (CPI)', name_en: 'US CPI (Consumer Price Index)' },
  { date: '2026-12-11', time: '21:30', short: 'PPI', name_zh: '美國生產者物價指數 (PPI)', name_en: 'US PPI (Producer Price Index)' },
  { date: '2026-12-17', time: '03:00', short: 'FOMC', name_zh: '聯儲局議息決議 (FOMC)', name_en: 'FOMC Rate Decision & Statement' },
  { date: '2026-12-23', time: '21:30', short: 'GDP', name_zh: '美國國內生產總值 (GDP)', name_en: 'US GDP (Final Q3)' },
  { date: '2026-12-23', time: '23:00', short: 'PCE', name_zh: '美國核心 PCE 物價指數', name_en: 'US Core PCE Price Index' },
  // Q1 2027
  { date: '2027-01-08', time: '21:30', short: 'NFP', name_zh: '美國非農就業人口 (NFP)', name_en: 'US Non-Farm Payrolls (NFP)' },
  { date: '2027-01-13', time: '21:30', short: 'CPI', name_zh: '美國消費者物價指數 (CPI)', name_en: 'US CPI (Consumer Price Index)' },
  { date: '2027-01-14', time: '21:30', short: 'PPI', name_zh: '美國生產者物價指數 (PPI)', name_en: 'US PPI (Producer Price Index)' },
  { date: '2027-01-28', time: '03:00', short: 'FOMC', name_zh: '聯儲局議息決議 (FOMC)', name_en: 'FOMC Rate Decision' },
  { date: '2027-02-05', time: '21:30', short: 'NFP', name_zh: '美國非農就業人口 (NFP)', name_en: 'US Non-Farm Payrolls (NFP)' },
  { date: '2027-02-10', time: '21:30', short: 'CPI', name_zh: '美國消費者物價指數 (CPI)', name_en: 'US CPI (Consumer Price Index)' },
  { date: '2027-02-24', time: '05:20', short: 'NVDA', name_zh: 'NVDA 季績公佈', name_en: 'NVDA Q4 Earnings' },
  { date: '2027-03-05', time: '21:30', short: 'NFP', name_zh: '美國非農就業人口 (NFP)', name_en: 'US Non-Farm Payrolls (NFP)' },
  { date: '2027-03-10', time: '21:30', short: 'CPI', name_zh: '美國消費者物價指數 (CPI)', name_en: 'US CPI (Consumer Price Index)' },
  { date: '2027-03-18', time: '02:00', short: 'FOMC', name_zh: '聯儲局議息決議 (FOMC)', name_en: 'FOMC Rate Decision' },
]);

/** Parse "YYYY-MM-DD" + "HH:MM" in HKT (+08:00) into UTC epoch ms. */
export function parseHktEpochMs(date, time) {
  if (typeof date !== 'string' || typeof time !== 'string') return null;
  const ms = Date.parse(`${date}T${time.padStart(5, '0')}:00+08:00`);
  return Number.isNaN(ms) ? null : ms;
}

/** Get holiday/early-close entry for YYYY-MM-DD if any. */
export function getHolidayForDate(dateStr) {
  return US_MARKET_HOLIDAYS.find((h) => h.date === dateStr) || null;
}

/** Get all Red Folder events for YYYY-MM-DD. */
export function getRedFoldersForDate(dateStr) {
  return RED_FOLDER_EVENTS.filter((e) => e.date === dateStr).map((e) => ({
    ...e,
    startMs: parseHktEpochMs(e.date, e.time),
  }));
}

/** Find the next upcoming Red Folder event relative to `nowMs`. */
export function getNextRedFolder(nowMs = Date.now()) {
  let best = null;
  for (const ev of RED_FOLDER_EVENTS) {
    const startMs = parseHktEpochMs(ev.date, ev.time);
    if (startMs === null) continue;
    // Include events currently in progress (within 15m after start) or upcoming
    if (startMs + 15 * 60_000 >= nowMs) {
      if (!best || startMs < best.startMs) {
        best = { ...ev, startMs, msUntil: startMs - nowMs };
      }
    }
  }
  return best;
}

/** Format a millisecond delta as compact countdown (e.g. "1d 09h", "04:18:22", "LIVE"). */
export function formatCountdownCompact(ms) {
  if (!Number.isFinite(ms)) return '--';
  if (ms <= 0 && ms > -15 * 60_000) return 'LIVE';
  if (ms <= 0) return '00:00';
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${String(hours).padStart(2, '0')}h`;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
