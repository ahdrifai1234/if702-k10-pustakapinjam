function todayWIB() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
}

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + Number(days)));
  return dt.toISOString().slice(0, 10);
}

function normalizeDateStr(val) {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

function diffDays(laterStr, earlierStr) {
  const [y1, m1, d1] = normalizeDateStr(laterStr).split('-').map(Number);
  const [y2, m2, d2] = normalizeDateStr(earlierStr).split('-').map(Number);
  const ms = Date.UTC(y1, m1 - 1, d1) - Date.UTC(y2, m2 - 1, d2);
  return Math.max(0, Math.round(ms / 86400000));
}

module.exports = { todayWIB, addDays, normalizeDateStr, diffDays };
