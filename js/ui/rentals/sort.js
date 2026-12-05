// Rentals → Sort: import Swedbank statements and sort each line to an apartment and category.

import * as store from '../../rentals/store.js';
import { parseSwedbank, decodeStatement } from '../../lib/swedbank.js';
import { hasCategory, defaultCategory, partsOf, makeParts, hasRange, rangeAround } from '../../lib/rentals.js';
import { formatMoney } from '../../lib/money.js';
import { dateKeyOf, monthLabel } from '../../lib/months.js';
import { esc, toast } from '../dom.js';
import { openForm } from '../form.js';
import { aptLabel, aptOptions, categoryOptions, catLabel, amountHtml, bankTag, dayLabel } from './common.js';

export function html(todayKey) {
  const unsorted = store.getUnsorted();
  const suggested = unsorted.filter((t) => store.suggestionFor(t)).length;
  const recent = store.getSorted().slice(0, 10);
  return `
    <section class="card">
      <div class="card-head">
        <h2>To sort <span class="muted" data-testid="rent-unsorted">${unsorted.length}</span></h2>
      </div>
      <div class="btn-row" style="margin-bottom:10px">
        <button class="btn primary" data-rent="import" title="Import Swedbank statement (I)">Import Swedbank CSV</button>
        <button class="btn" data-rent="manual" title="Add by hand (N)">Add by hand</button>
        ${suggested ? `<button class="btn" data-rent="accept" data-testid="rent-accept">Accept ${suggested} suggestion${suggested === 1 ? '' : 's'}</button>` : ''}
      </div>
      <!-- No "accept" filter on purpose: phones label bank CSVs with all kinds of file types
           and grey them out. Any file can be picked; a wrong one gets a clear message. -->
      <input type="file" id="rent-file" multiple hidden>
      ${unsorted.length ? `<ul class="list rent-list">${unsorted.map((t) => row(t, todayKey, true)).join('')}</ul>`
        : '<p class="muted" style="margin:0">Nothing to sort. Import the latest statements from Swedbank Estonia and Sweden (CSV).</p>'}
    </section>
    ${recent.length ? `<section class="card">
      <div class="card-head"><h2>Recently sorted</h2>
        <button class="btn small-btn" data-rent="find" title="Search all sorted lines (/)">Find…</button></div>
      <ul class="list rent-list">${recent.map((t) => row(t, todayKey, false)).join('')}</ul>
      <p class="muted small" style="margin:8px 0 0">Tap a line to change or delete it. Older lines: Find.</p>
    </section>` : ''}`;
}

/** '"Kaanon" 45,00–56,00 €' or '"Vabriku"' */
export const ruleLabel = (r, currency = 'EUR') =>
  `"${r.text}"${hasRange(r) ? ` ${formatMoney(r.min, currency).replace(/\s?[€A-Z]+$/, '')}–${formatMoney(r.max, currency)}` : ''}`;

/** "Rent 450,00 € + Utilities paid by tenant 129,81 €" */
const partsText = (parts, currency) => parts.map((p) => `${catLabel(p.category)} ${formatMoney(Math.abs(p.amount), currency)}`).join(' + ');

export function row(t, todayKey, unsorted) {
  const s = unsorted ? store.suggestionFor(t) : null;
  // Why this suggestion: your rule's text, or nothing when the payee alone can't tell the apartments apart.
  const why = s && s.rule ? ` (rule ${ruleLabel(s.rule, t.currency)})` : '';
  const suggestedParts = s && s.split && s.category ? makeParts(t.amount, s.category, s.split.firstAmount, s.split.category2) : null;
  const tag = unsorted
    ? (s ? `<span class="tag suggested">→ ${esc(aptLabel(s.apartment))}${
      suggestedParts ? ` · ${esc(partsText(suggestedParts, t.currency))}` : s.category ? ` · ${esc(catLabel(s.category))}` : ''}${esc(why)}</span>`
      : store.payeeIsMixed(t) ? '<span class="tag due-soon">Both apartments use this payee: pick one, or add a rule</span>' : '')
    : `<span class="tag">${esc(aptLabel(t.apartment))}${
      partsOf(t).length > 1 ? ` · ${esc(partsText(partsOf(t), t.currency))}` : t.category ? ` · ${esc(catLabel(t.category))}` : ''}${
      t.forMonth ? ` · for ${esc(monthLabel(t.forMonth))}` : ''}</span>`;
  return `<li class="rent-row" data-testid="rent-row">
    <button class="row-btn" data-tx="${esc(t.id)}">
      <span class="rent-main">
        <span class="rent-party">${bankTag(t.accountId)} ${esc(t.party || t.details || '(no name)')}</span>
        <span class="muted small">${esc(dayLabel(t.date, todayKey))}${t.details && t.party ? ` · ${esc(t.details)}` : ''}${t.ref ? ` · ref. ${esc(t.ref)}` : ''}</span>
        ${tag}
      </span>
      ${amountHtml(t.amount, t.currency)}
    </button>
    ${unsorted && s ? `<button class="chip-btn" data-accept="${esc(t.id)}" aria-label="Accept suggestion for ${esc(t.party)}">✓</button>` : ''}
  </li>`;
}

export function bind(main) {
  const file = main.querySelector('#rent-file');
  main.querySelector('[data-rent="import"]')?.addEventListener('click', () => file.click());
  file?.addEventListener('change', async () => {
    for (const f of file.files) await importFile(f);
    file.value = '';
  });
  main.querySelector('[data-rent="manual"]')?.addEventListener('click', addManual);
  main.querySelector('[data-rent="accept"]')?.addEventListener('click', () => {
    const n = store.acceptSuggestions();
    toast(`${n} sorted`, { label: 'Undo', run: store.undo });
  });
  main.querySelectorAll('[data-accept]').forEach((b) => b.addEventListener('click', () => {
    const t = store.get(b.dataset.accept);
    const s = t && store.acceptSuggestion(t.id);
    if (!s) return;
    toast(`${t.party || t.details}: ${aptLabel(s.apartment)}`, { label: 'Undo', run: store.undo });
  }));
  main.querySelectorAll('[data-tx]').forEach((b) => b.addEventListener('click', () => sortForm(store.get(b.dataset.tx))));
}

/** Open the file picker (used by the I shortcut). */
export function pickFile(main) {
  main.querySelector('#rent-file')?.click();
}

/** Read one statement file and add its new lines. */
export async function importFile(f) {
  try {
    const st = parseSwedbank(decodeStatement(new Uint8Array(await f.arrayBuffer())));
    importParsed(st);
  } catch (err) {
    toast(err.message, undefined, 'sticky');
  }
}

export function importParsed(st) {
  const { added, duplicates, account } = store.importStatement(st);
  const bal = st.balance ? ' Balance updated.' : '';
  toast(`${account.name}: ${added} new line${added === 1 ? '' : 's'}${duplicates ? `, ${duplicates} already here` : ''}.${bal}`);
}

export async function sortForm(t) {
  if (!t) return;
  const s = store.suggestionFor(t);
  const apartment = t.apartment || s?.apartment || 'a';
  const category = t.category || s?.category || store.payeeCategory(t) || defaultCategory(t.amount);
  // A split already made, or the one remembered for this payee/rule (e.g. the usual rent).
  const split = partsOf(t).length > 1
    ? { firstAmount: Math.abs(t.parts[0].amount), category2: t.parts[1].category }
    : (!t.apartment && s?.split) || null;
  // Remember by text when a rule already fits, or when the payee alone can't tell the apartments apart.
  const mixed = store.payeeIsMixed(t);
  const byText = Boolean(s?.rule) || mixed || !t.party;
  // Amount range: the rule's own, else ±10 % around this line's amount.
  const range = s?.rule && hasRange(s.rule) ? { min: s.rule.min, max: s.rule.max } : rangeAround(t.amount);
  const values = await openForm({
    title: t.party || 'Transaction',
    introHtml: `<p class="muted" style="margin-top:0" data-testid="rent-sort-info">${esc(dayLabel(t.date, dateKeyOf(new Date())))} · ${amountHtml(t.amount, t.currency)}
      ${t.details ? `<br>${esc(t.details)}` : ''}${t.ref ? `<br>Reference number: ${esc(t.ref)}` : ''}</p>`,
    fields: [
      { name: 'apartment', label: 'Belongs to', type: 'choice', value: apartment, options: aptOptions(true) },
      { name: 'category', label: 'Category', type: 'select', value: category, options: categoryOptions(t.amount),
        hint: 'Only for an apartment (not for Common or Personal).',
        showIf: { field: 'apartment', value: ['a', 'b', 'both'] } },
      { name: 'split', label: 'Split into two parts?', type: 'choice', value: split ? 'yes' : 'no',
        options: [{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes, e.g. rent + utilities' }], showIf: { field: 'apartment', value: ['a', 'b', 'both'] } },
      { name: 'firstAmount', label: 'Amount for the category above', type: 'money', value: split ? split.firstAmount : null,
        showIf: [{ field: 'apartment', value: ['a', 'b', 'both'] }, { field: 'split', value: 'yes' }],
        hint: `For example the rent. The rest of ${formatMoney(Math.abs(t.amount), t.currency)} goes to the category below.` },
      { name: 'category2', label: 'Category for the rest', type: 'select',
        value: split ? split.category2 : (t.amount >= 0 ? 'utilities-in' : 'cost-other'),
        options: categoryOptions(t.amount), showIf: [{ field: 'apartment', value: ['a', 'b', 'both'] }, { field: 'split', value: 'yes' }] },
      { name: 'forMonth', label: 'For month', type: 'month', value: t.forMonth || t.date.slice(0, 7),
        hint: 'For rent paid early or late: the month it is for. Used in Month by month; the Year table counts by the date paid.' },
      { name: 'remember', label: 'Remember for next time', type: 'choice', value: byText ? 'text' : 'payee',
        options: [{ value: 'payee', label: 'By payee' }, { value: 'text', label: 'By text' }, { value: 'no', label: 'No' }] },
      { name: 'ruleText', label: 'Lines containing this text', type: 'text',
        value: s?.rule?.text || (mixed && t.party) || t.details || t.party || '', showIf: { field: 'remember', value: 'text' },
        hint: 'Shorten it to the part only this apartment\'s lines have: a word like "Vabriku", a policy or reference number. Payee, description and reference are searched.' },
      { name: 'ruleAmount', label: 'Also by amount?', type: 'choice', value: (s?.rule && hasRange(s.rule)) || mixed ? 'range' : 'any',
        showIf: { field: 'remember', value: 'text' },
        options: [{ value: 'any', label: 'Any amount' }, { value: 'range', label: 'Only between…' }] },
      { name: 'ruleMin', label: 'From', type: 'money', value: range.min,
        showIf: [{ field: 'remember', value: 'text' }, { field: 'ruleAmount', value: 'range' }] },
      { name: 'ruleMax', label: 'To', type: 'money', value: range.max,
        showIf: [{ field: 'remember', value: 'text' }, { field: 'ruleAmount', value: 'range' }],
        hint: 'E.g. when one manager bills both flats: the smaller invoice is one flat, the bigger one the other.' },
    ],
    submitLabel: 'Save',
    deleteLabel: t.source === 'manual' || t.apartment ? 'Delete' : null,
    validate: (v) => {
      if (v.split === 'yes' && hasCategory(v.apartment) && !makeParts(t.amount, v.category, v.firstAmount, v.category2)) {
        return `The amount for the first part must be more than 0 and less than ${formatMoney(Math.abs(t.amount), t.currency)}.`;
      }
      if (v.remember === 'text' && !v.ruleText.trim()) return 'Please enter the text to look for, or choose "By payee".';
      if (v.remember === 'text' && v.ruleAmount === 'range') {
        if (v.ruleMin === null || v.ruleMax === null || v.ruleMin > v.ruleMax) return 'Please enter an amount range: From must not be more than To.';
        const a = Math.abs(t.amount);
        if (a < v.ruleMin || a > v.ruleMax) return `This line's amount (${formatMoney(a, t.currency)}) is outside the range.`;
      }
      return null;
    },
  });
  if (!values) return;
  if (values.__delete) {
    store.remove(t.id);
    toast('Deleted', { label: 'Undo', run: store.undo });
    return;
  }
  const splitChoice = values.split === 'yes' && hasCategory(values.apartment)
    ? { firstAmount: values.firstAmount, category2: values.category2 } : null;
  store.sortTx(t.id, values.apartment, values.category, {
    remember: values.remember === 'no' ? false : values.remember, ruleText: values.ruleText, split: splitChoice,
    forMonth: values.forMonth || null,
    ruleRange: values.ruleAmount === 'range' ? { min: values.ruleMin, max: values.ruleMax } : null,
  });
  toast(`${t.party || 'Line'}: ${aptLabel(values.apartment)}${!hasCategory(values.apartment) ? '' : ` · ${catLabel(values.category)}`}`,
    { label: 'Undo', run: store.undo });
}

/** Income or cost typed in by hand. */
export async function addManual() {
  const accounts = store.getAccounts();
  const values = await openForm({
    title: 'Add by hand',
    fields: [
      { name: 'date', label: 'Date', type: 'date', value: dateKeyOf(new Date()), required: true },
      { name: 'party', label: 'Paid to / received from', type: 'text', required: true, autofocus: true },
      { name: 'dir', label: 'Money', type: 'choice', value: 'out', options: [{ value: 'out', label: 'Paid (cost)' }, { value: 'in', label: 'Received' }] },
      { name: 'amount', label: 'Amount', type: 'money', required: true },
      { name: 'currency', label: 'Currency', type: 'choice', value: 'EUR', options: [{ value: 'EUR', label: 'EUR' }, { value: 'SEK', label: 'SEK' }] },
      { name: 'account', label: 'From account', type: 'select', value: '',
        options: [{ value: '', label: 'Cash / other' }, ...accounts.map((a) => ({ value: a.id, label: a.name }))] },
      { name: 'apartment', label: 'Belongs to', type: 'choice', value: 'a', options: aptOptions(false) },
      { name: 'category', label: 'Category', type: 'select', value: 'repairs', options: categoryOptions(-1) },
    ],
    submitLabel: 'Add',
  });
  if (!values) return;
  if (!(values.amount > 0)) {
    toast('Please enter an amount above 0');
    return;
  }
  const amount = values.dir === 'in' ? values.amount : -values.amount;
  store.addManual({
    accountId: values.account || null, date: values.date, amount, currency: values.currency,
    party: values.party, apartment: values.apartment, category: values.category,
  });
  toast('Added', { label: 'Undo', run: store.undo });
}
