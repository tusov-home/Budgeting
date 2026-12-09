// My money → "what is behind this number": a sheet listing the lines that make up one cell
// of a Month by month table, with a total that matches the cell. Tap a line to change it.

import * as store from '../../rentals/store.js';
import { formatCents, formatMoney } from '../../lib/money.js';
import { esc } from '../dom.js';
import { openForm } from '../form.js';
import { aptLabel, catLabel, dayLabel, bankTag } from './common.js';
import { partsOf } from '../../lib/rentals.js';
import { sortForm } from './sort.js';

/**
 * items: [{ t, eur? }] where eur is the line's part of the cell (euro cents) when it isn't
 * simply t.amount (half of a "Both" line, one part of a split line, SEK converted).
 * total: the cell's value (cents, EUR). note: optional one line under the total.
 */
export async function showLines({ title, items, total, todayKey, note = '' }) {
  const rows = items.map(({ t, eur }) => {
    const own = eur == null || (eur === t.amount && (t.currency || 'EUR') === 'EUR');
    const cats = partsOf(t).map((p) => catLabel(p.category)).filter(Boolean).join(' + ');
    const tag = t.apartment
      ? `${aptLabel(t.apartment)}${cats ? ` · ${cats}` : ''}`
      : 'Not sorted yet';
    return `<li class="rent-row" data-testid="lines-row">
      <button type="button" class="row-btn" data-finish="tx:${esc(t.id)}" title="Change this line">
        <span class="rent-main">
          <span class="rent-party">${bankTag(t.accountId)} ${esc(t.party || t.details || '(no name)')}</span>
          <span class="muted small">${esc(dayLabel(t.date, todayKey))}${t.details && t.party ? ` · ${esc(t.details)}` : ''}</span>
          <span class="tag ${t.apartment ? '' : 'due-soon'}">${esc(tag)}</span>
        </span>
        <span class="num lines-amount">${esc(formatCents(own ? t.amount : eur))}${own ? ''
          : `<br><span class="muted small">of ${esc(formatMoney(t.amount, t.currency))}</span>`}</span>
      </button>
    </li>`;
  }).join('');
  const result = await openForm({
    title,
    fields: [],
    introHtml: `<p class="find-summary" data-testid="lines-summary"><b>${items.length}</b> line${items.length === 1 ? '' : 's'}
        · total <b class="num" data-testid="lines-total">${esc(formatCents(total))}</b></p>
      ${note ? `<p class="muted small" style="margin-top:0">${esc(note)}</p>` : ''}
      ${items.length ? `<ul class="list rent-list lines-list">${rows}</ul>` : '<p class="muted">No lines.</p>'}`,
    cancelLabel: 'Close',
    primaryHtml: '',
  });
  const id = result?.__action?.startsWith('tx:') ? result.__action.slice(3) : null;
  if (id) sortForm(store.get(id));
}

/** A number in a table that opens its lines: `<button class="cell-link" data-cell="…">`. */
export const cellButton = (label, data, aria) =>
  `<button type="button" class="cell-link" data-cell="${esc(data)}" aria-label="${esc(aria)}">${label}</button>`;
