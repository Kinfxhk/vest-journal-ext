// Pure trade journal analytics, filtering, sorting, and formatting helpers.
// Zero DOM or browser API dependencies (100% Node unit-testable).

/** Convert epoch ms to YYYY-MM-DD in HKT (UTC+08:00) so calendar & trade dates align cleanly. */
export function toHktDateStr(epochMs) {
  const d = new Date(epochMs + 8 * 3600_000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Format epoch ms as "MM-DD HH:mm" in HKT. */
export function formatHktDateTime(epochMs) {
  const d = new Date(epochMs + 8 * 3600_000);
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${m}-${day} ${hh}:${mm}`;
}

/** Format hold duration cleanly (e.g., "14m", "2h 15m", "1d 4h"). */
export function formatHoldDuration(entryMs, exitMs) {
  const diffMin = Math.max(1, Math.round((exitMs - entryMs) / 60_000));
  if (diffMin < 60) return `${diffMin}m`;
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hours < 24) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remH = hours % 24;
  return remH > 0 ? `${days}d ${remH}h` : `${days}d`;
}

/** Classify PnL polarity: 'pos' (> 0), 'neg' (< 0), or 'flat' (=== 0). */
export function getPnlPolarity(val) {
  const n = Number(val) || 0;
  if (n > 0) return 'pos';
  if (n < 0) return 'neg';
  return 'flat';
}

/** CSS class for PnL value: 'is-pos', 'is-neg', or 'is-flat'. */
export function getPnlClass(val) {
  return `is-${getPnlPolarity(val)}`;
}

/** Format USD PnL with explicit sign, e.g. "+$420.50", "-$185.00", or "$0.00" for breakeven. */
export function formatSignedUsd(val, decimals = 2) {
  const n = Number(val) || 0;
  const abs = Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (n > 0) return `+$${abs}`;
  if (n < 0) return `-$${abs}`;
  return `$${abs}`;
}

/** Format price with appropriate precision based on magnitude. */
export function formatPrice(price) {
  const n = Number(price);
  if (!Number.isFinite(n)) return '--';
  if (n >= 1000) return n.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  if (n >= 10) return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
}

/** Compute comprehensive journal statistics from a list of trades. */
export function computeJournalStats(trades = [], referenceDateStr = null) {
  const list = Array.isArray(trades) ? trades : [];
  let wins = 0;
  let losses = 0;
  let breakevens = 0;
  let longTotal = 0;
  let longWins = 0;
  let shortTotal = 0;
  let shortWins = 0;
  let grossProfit = 0;
  let grossLoss = 0;
  let netPnl = 0;

  const bySymbol = new Map();
  const byDate = new Map();

  for (const tr of list) {
    const pnl = Number(tr.netPnl) || 0;
    netPnl += pnl;
    const isWin = pnl > 0;
    if (isWin) {
      wins += 1;
      grossProfit += pnl;
    } else if (pnl < 0) {
      losses += 1;
      grossLoss += Math.abs(pnl);
    } else {
      breakevens += 1;
    }

    const side = String(tr.side || '').toUpperCase();
    if (side === 'LONG') {
      longTotal += 1;
      if (isWin) longWins += 1;
    } else if (side === 'SHORT') {
      shortTotal += 1;
      if (isWin) shortWins += 1;
    }

    const sym = String(tr.symbol || 'UNKNOWN');
    if (!bySymbol.has(sym)) {
      bySymbol.set(sym, { symbol: sym, trades: 0, wins: 0, netPnl: 0 });
    }
    const symRec = bySymbol.get(sym);
    symRec.trades += 1;
    if (isWin) symRec.wins += 1;
    symRec.netPnl += pnl;

    const dateStr = tr.dateStr || toHktDateStr(tr.exitTime);
    if (!byDate.has(dateStr)) {
      byDate.set(dateStr, { date: dateStr, trades: 0, wins: 0, netPnl: 0 });
    }
    const dayRec = byDate.get(dateStr);
    dayRec.trades += 1;
    if (isWin) dayRec.wins += 1;
    dayRec.netPnl += pnl;
  }

  const total = list.length;
  const winRate = total > 0 ? (wins / total) * 100 : 0;
  const longWinRate = longTotal > 0 ? (longWins / longTotal) * 100 : 0;
  const shortWinRate = shortTotal > 0 ? (shortWins / shortTotal) * 100 : 0;
  const avgWin = wins > 0 ? grossProfit / wins : 0;
  const avgLoss = losses > 0 ? grossLoss / losses : 0;
  // Profit factor = gross profit / gross loss. With no losing trades the ratio is
  // genuinely infinite — never substitute a numeric cap.
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0;

  const refDate = referenceDateStr || (list[0] ? toHktDateStr(list[0].exitTime) : toHktDateStr(Date.now()));
  const todayRec = byDate.get(refDate) || { date: refDate, trades: 0, wins: 0, netPnl: 0 };

  const symbolBreakdown = [...bySymbol.values()]
    .map((s) => ({
      ...s,
      winRate: s.trades > 0 ? (s.wins / s.trades) * 100 : 0,
    }))
    .sort((a, b) => b.netPnl - a.netPnl);

  return {
    total,
    wins,
    losses,
    breakevens,
    winRate,
    longTotal,
    longWins,
    longWinRate,
    shortTotal,
    shortWins,
    shortWinRate,
    grossProfit,
    grossLoss,
    netPnl,
    avgWin,
    avgLoss,
    profitFactor,
    todayPnl: todayRec.netPnl,
    todayTrades: todayRec.trades,
    todayDate: refDate,
    symbolBreakdown,
    dailyMap: Object.fromEntries(byDate.entries()),
  };
}

/** Filter trades by symbol, side, outcome, dateStr, and search query against notes/tags/symbol. */
export function filterTrades(trades = [], filters = {}, notesMap = {}) {
  const { symbol = 'ALL', side = 'ALL', outcome = 'ALL', date = '', query = '' } = filters;
  const q = String(query || '').trim().toLowerCase();

  return trades.filter((tr) => {
    if (symbol !== 'ALL' && tr.symbol !== symbol) return false;
    if (side !== 'ALL' && String(tr.side).toUpperCase() !== side) return false;
    if (outcome === 'WIN' && !(tr.netPnl > 0)) return false;
    if (outcome === 'LOSS' && !(tr.netPnl < 0)) return false;
    const dStr = tr.dateStr || toHktDateStr(tr.exitTime);
    if (date && dStr !== date) return false;
    if (q) {
      const saved = notesMap[tr.id] || {};
      const hay = [tr.symbol, tr.side, tr.note, saved.note, ...(tr.tags || []), ...(saved.tags || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
