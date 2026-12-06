// Month picker: the month chip in the header opens a list of months, grouped by year.
// Each month shows its state (closed ✓, locked 🔒, set up •), so the list is also a small overview.
// It uses the app's form dialog, so Esc / Back close it like every other dialog.

import * as state from '../state.js';
import { monthKeyOf } from '../lib/months.js';
import { monthsToShow, monthStatus } from '../lib/monthlist.js';
import { openForm } from './form.js';

const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MARK = { closed: '✓', locked: '🔒', setup: '•', empty: '' };
const WORD = { closed: 'closed down', locked: 'locked', setup: 'set up', empty: 'not set up' };

/** Open the list; resolves to the chosen month key, or null when closed without choosing. */
export async function pickMonth(currentKey) {
  const todayKey = monthKeyOf(new Date());
  const setUp = Object.values(state.allRecords())
    .filter((r) => r.type === 'month' && !r.deleted && r.month)
    .map((r) => r.month);
  const years = monthsToShow({ setUp, currentKey, todayKey });

  const yearHtml = years.map(({ year, months }) => `
    <div class="mp-year">
      <h3 class="mp-year-title">${year}</h3>
      <div class="mp-grid">
        ${months.map((key) => {
          const status = monthStatus(key, state);
          const classes = ['mp-month', `is-${status}`, key === currentKey ? 'is-current' : '', key === todayKey ? 'is-today' : ''].join(' ');
          // The visible "Oct" starts the screen-reader name too ("Oct 2026, locked, this month").
          return `<button type="button" class="${classes}" data-finish="month:${key}"
              ${key === currentKey ? 'aria-current="true"' : ''}>
            <span class="mp-name">${SHORT[Number(key.slice(5)) - 1]}<span class="sr-only"> ${year}, ${WORD[status]}${key === todayKey ? ', this month' : ''}</span></span>
            <span class="mp-mark" aria-hidden="true">${MARK[status]}</span>
          </button>`;
        }).join('')}
      </div>
    </div>`).join('');

  // A few years of data make a long list: start with the chosen month in view.
  setTimeout(() => document.querySelector('.month-picker .is-current')?.scrollIntoView({ block: 'center' }), 0);
  const result = await openForm({
    title: 'Choose month',
    fields: [],
    extraHtml: `<div class="month-picker" data-testid="month-picker">${yearHtml}</div>
      <p class="muted small mp-legend">✓ closed down · 🔒 locked · • set up</p>`,
    cancelLabel: 'Close',
    primaryHtml: `<button type="button" class="btn primary" data-finish="month:${todayKey}">This month</button>`,
  });
  if (!result || !result.__action) return null;
  return result.__action.slice('month:'.length);
}
