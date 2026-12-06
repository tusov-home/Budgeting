// Which months the month picker lists, and the state of each. Pure: no DOM, no storage.

import { addMonths } from './months.js';

/**
 * Calendar years from January of the first month with data (or the chosen month, or today)
 * up to two months ahead of today (or the chosen month / last month with data, if later).
 * setUp: month keys that have a month record. Returns [{ year, months: ['2026-01', …] }].
 */
export function monthsToShow({ setUp = [], currentKey, todayKey }) {
  const keys = [...setUp, currentKey, todayKey].filter(Boolean).sort();
  const first = keys[0];
  const last = [keys[keys.length - 1], addMonths(todayKey, 2)].sort().pop();
  const years = [];
  for (let y = Number(first.slice(0, 4)); y <= Number(last.slice(0, 4)); y++) {
    const months = [];
    for (let m = 1; m <= 12; m++) {
      const key = `${y}-${String(m).padStart(2, '0')}`;
      if (key > last) break; // the last year stops at the last month (no empty future year)
      months.push(key);
    }
    years.push({ year: y, months });
  }
  return years;
}

/** 'closed' | 'locked' | 'setup' | 'empty'. st: anything with isClosed, isLocked, monthIsSetUp (the state module). */
export function monthStatus(key, st) {
  if (st.isClosed(key)) return 'closed';
  if (st.isLocked(key)) return 'locked';
  if (st.monthIsSetUp(key)) return 'setup';
  return 'empty';
}
