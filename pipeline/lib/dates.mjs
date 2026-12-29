/** 日期工具：月度统一用每月 1 日（YYYY-MM-01），季度用季末月 1 日。 */

export function pad2(n) {
  return String(n).padStart(2, "0");
}

export function monthKey(dateStr) {
  return String(dateStr).slice(0, 7);
}

export function monthDate(key) {
  return `${key}-01`;
}

export function addMonths(key, delta) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`;
}

export function monthsBetween(startKey, endKey) {
  const out = [];
  let cur = startKey;
  let guard = 0;
  while (cur <= endKey && guard++ < 1200) {
    out.push(cur);
    cur = addMonths(cur, 1);
  }
  return out;
}

/** 将 YYYYMM / YYYY-MM / YYYY-MM-DD 统一成 YYYY-MM-01（月度指标）。 */
export function toMonthDate(raw) {
  const s = String(raw ?? "").trim();
  if (/^\d{6}$/.test(s)) return `${s.slice(0, 4)}-${s.slice(4, 6)}-01`;
  const m = s.match(/^(\d{4})-(\d{2})/);
  if (!m) return null;
  return `${m[1]}-${m[2]}-01`;
}

export function isValidDate(dateStr) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr));
}
