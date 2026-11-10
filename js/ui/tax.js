// Tax page (#tax, opened from the Tax card on Purchases): the year's household items for the
// joint German tax return, collected from common purchases, big costs and items added here.
// Which items count is for you and your tax advisor; the app only collects and adds up.

import * as state from '../state.js';
import { TAX_KINDS, taxSummary, eligibleOf, warningsFor } from '../lib/tax.js';
import { formatCents, centsToInput } from '../lib/money.js';
import { shortDateLabel, dateKeyOf } from '../lib/months.js';
import { esc, toast } from './dom.js';
import { openForm } from './form.js';
import { taxFields, readTax } from './taxfields.js';
import { editExpense } from './purchases.js';
import { editSpread } from './bigcosts.js';

let shownYear = null;
let query = '';

export function render(main, ctx) {
  const year = shownYear || Number(ctx.todayKey.slice(0, 4));
  const items = state.getTaxItems(year);
  const sum = taxSummary(items);
  const names = state.getSettings().names;
  const credit = sum.services.credit + sum.craft.credit;

  main.innerHTML = `
    <div class="stack tax-page">
      <div class="card-head">
        <a href="#buys" class="btn small-btn">‹ Purchases</a>
        <div class="year-nav">
          <button class="icon-btn" data-year="-1" aria-label="Previous year">‹</button>
          <b data-testid="tax-year">${year}</b>
          <button class="icon-btn" data-year="1" aria-label="Next year">›</button>
        </div>
      </div>
      <section class="card hero" data-testid="tax-hero">
        <div class="label">Tax return ${year} (joint)</div>
        <div class="big num">${formatCents(credit)}</div>
        <div class="muted">estimated off the tax for household services and craftsmen (20 %, capped)</div>
      </section>
      ${TAX_KINDS.map((k) => kindCard(k, sum[k.id], names)).join('')}
      <section class="card">
        <h2>Add something not in the app</h2>
        <div class="btn-row">
          <button class="btn" data-tax="utility" title="Add from the landlord's utility statement">From the utility statement</button>
          <button class="btn" data-tax="other">Other item</button>
        </div>
        <p class="muted small" style="margin:8px 0 0">The landlord's yearly utility statement (Nebenkostenabrechnung) lists
          costs like caretaker, stairwell cleaning, garden care or winter service: your share counts as household services.</p>
      </section>
      ${markCard(year)}
      <div class="btn-row">
        <button class="btn" data-tax="copy" title="Copy as a table (paste into a sheet or e-mail)">Copy table</button>
      </div>
      <p class="muted small">Limits used for the estimate (§ 35a EStG): 20 % of the labour costs, at most 4.000 € off the tax
        for household services and 1.200 € for craftsmen. Needs an invoice and payment to the company's account (not cash).
        Which items count, and how much, is for you and your tax advisor to decide.</p>
    </div>`;

  main.querySelectorAll('[data-year]').forEach((b) => b.addEventListener('click', () => {
    shownYear = year + Number(b.dataset.year);
    render(main, ctx);
  }));
  main.querySelectorAll('[data-item]').forEach((b) => b.addEventListener('click', () => openItem(b.dataset.item, ctx)));
  main.querySelector('[data-tax="utility"]').addEventListener('click', () => editTaxItem(null, year, true));
  main.querySelector('[data-tax="other"]').addEventListener('click', () => editTaxItem(null, year, false));
  main.querySelector('[data-tax="copy"]').addEventListener('click', () => copyTable(year));
  bindMark(main, year);
}

function kindCard(k, s, names) {
  const totals = k.id === 'work'
    ? `<tr><td>${esc(names.t)}</td><td class="num">${formatCents(s.byPerson.t)}</td></tr>
       <tr><td>${esc(names.k)}</td><td class="num">${formatCents(s.byPerson.k)}</td></tr>`
    : `<tr><td>Paid</td><td class="num">${formatCents(s.amount)}</td></tr>
       <tr><td>Counts (labour part)</td><td class="num" data-testid="tax-eligible-${k.id}">${formatCents(s.eligible)}</td></tr>
       <tr class="total"><td>Estimate off the tax</td><td class="num" data-testid="tax-credit-${k.id}">${formatCents(s.credit)}${s.capped ? ' (limit)' : ''}</td></tr>`;
  return `<section class="card" data-testid="tax-kind-${k.id}">
    <h2>${esc(k.label)}</h2>
    <p class="muted small" style="margin:-4px 0 8px">${esc(k.de)}</p>
    ${s.items.length ? `<table class="sumtable">${totals}</table>
      <ul class="list" style="margin-top:8px">${s.items.map((it) => itemRow(it, names)).join('')}</ul>`
      : `<p class="muted small" style="margin:0">None yet. For example: ${esc(k.examples)}.</p>`}
    <p class="muted small" style="margin:8px 0 0">In ELSTER: ${esc(k.elster)}</p>
  </section>`;
}

function itemRow(it, names) {
  const warn = warningsFor(it);
  const counts = eligibleOf(it);
  const sub = [
    shortDateLabel(it.date),
    it.source === 'spread' ? 'big cost' : it.source === 'taxitem' ? 'added here' : 'common purchase',
    it.kind === 'work' ? names[it.person] || '' : '',
    counts !== it.amount ? `counts ${formatCents(counts)}` : '',
    it.note || '',
  ].filter(Boolean).join(' · ');
  return `<li class="row"><button class="row-btn" data-item="${esc(it.source)}|${esc(it.recId)}" data-testid="tax-item">
    <span class="grow"><span class="title">${esc(it.description || '')}</span>
      <span class="sub">${esc(sub)}</span>
      ${warn.map((w) => `<span class="tag due-soon" data-testid="tax-warn">${esc(w.text)}</span>`).join(' ')}</span>
    <span class="amount">${formatCents(it.amount)}</span>
  </button></li>`;
}

/** Common purchases of the year not marked yet, to search and mark. */
function markCard(year) {
  return `<section class="card" data-testid="tax-mark">
    <h2>Mark a common purchase</h2>
    <div class="field" style="margin-top:0"><label for="tax-q">Search the ${year} common purchases</label>
      <input id="tax-q" type="search" autocomplete="off" placeholder="Shop or amount" value="${esc(query)}"></div>
    <div id="tax-mark-list">${markList(year)}</div>
  </section>`;
}

function markList(year) {
  const q = query.trim().toLowerCase();
  if (!q) return '<p class="muted small" style="margin:0">Type a shop name or amount, then tap the purchase.</p>';
  const list = state.getExpenses()
    .filter((e) => e.date.startsWith(String(year)) && !e.tax)
    .filter((e) => `${e.description} ${formatCents(e.amount)}`.toLowerCase().includes(q))
    .slice(0, 30);
  return list.length ? `<ul class="list">${list.map((e) => `<li class="row"><button class="row-btn" data-mark="${esc(e.id)}">
      <span class="grow"><span class="title">${esc(e.description)}</span><span class="sub">${esc(shortDateLabel(e.date))}</span></span>
      <span class="amount">${formatCents(e.amount)}</span></button></li>`).join('')}</ul>`
    : '<p class="muted small" style="margin:0">No unmarked common purchase found.</p>';
}

function bindMark(main, year) {
  const box = main.querySelector('#tax-mark-list');
  const bindRows = () => box.querySelectorAll('[data-mark]').forEach((b) => b.addEventListener('click', () => {
    editExpense(state.allRecords()[b.dataset.mark]);
  }));
  bindRows();
  // Typing only redraws the list, so the search field keeps its focus.
  main.querySelector('#tax-q').addEventListener('input', (e) => {
    query = e.target.value;
    box.innerHTML = markList(year);
    bindRows();
  });
}

function openItem(key, ctx) {
  const [source, id] = key.split('|');
  const rec = state.allRecords()[id];
  if (!rec) return;
  if (source === 'expense') editExpense(rec);
  else if (source === 'spread') editSpread(ctx, rec);
  else editTaxItem(rec, rec.year, false);
}

/** A tax item that isn't a purchase in the app (utility statement, something paid elsewhere). */
async function editTaxItem(existing, year, utility) {
  const tax = existing?.tax || (utility ? { kind: 'services', invoice: true } : null);
  const values = await openForm({
    title: existing ? 'Tax item' : utility ? 'From the utility statement' : 'Other tax item',
    fields: [
      { name: 'description', label: 'What', type: 'text', required: true, autofocus: !existing,
        value: existing?.description || (utility ? 'Utility statement: ' : ''),
        placeholder: utility ? 'e.g. stairwell cleaning, caretaker' : 'e.g. monitor (bought with my own card)' },
      { name: 'amount', label: utility ? 'Your share (from the statement)' : 'Amount', type: 'money', required: true, value: existing?.amount ?? null },
      { name: 'date', label: utility ? 'Date of the statement' : 'Date bought or paid', type: 'date', required: true,
        value: existing?.date || (String(year) === dateKeyOf(new Date()).slice(0, 4) ? dateKeyOf(new Date()) : `${year}-12-31`),
        hint: utility ? 'Counts in this year. Usually the year you received and paid the statement; ask your tax advisor if unsure.' : 'Counts in this year.' },
      ...taxFields(tax, { withNone: false }),
    ],
    submitLabel: existing ? 'Save' : 'Add',
    deleteLabel: existing ? 'Delete' : null,
  });
  if (!values) return;
  if (values.__delete) {
    state.remove(existing.id);
    toast('Tax item deleted', { label: 'Undo', run: state.undo });
    return;
  }
  state.put({
    id: existing?.id || state.newId('ti'), type: 'taxitem', year: Number(values.date.slice(0, 4)), date: values.date,
    description: values.description.trim(), amount: values.amount, tax: readTax(values),
  });
  toast(existing ? 'Saved' : 'Added', { label: 'Undo', run: state.undo });
}

/** Tab-separated table: pastes neatly into a sheet or an e-mail to the tax advisor. */
export function tableText(year) {
  const names = state.getSettings().names;
  const items = state.getTaxItems(year);
  const sum = taxSummary(items);
  const n = (c) => centsToInput(c);
  const lines = [`Tax return ${year} (joint): household items`, ''];
  for (const k of TAX_KINDS) {
    const s = sum[k.id];
    if (!s.items.length) continue;
    lines.push(`${k.label} – ${k.de}`);
    lines.push(['Date', 'What', 'Paid', k.id === 'work' ? 'Counts' : 'Counts (labour)', k.id === 'work' ? 'Person' : 'Invoice'].join('\t'));
    for (const it of s.items) {
      lines.push([it.date, it.description, n(it.amount), n(eligibleOf(it)),
        k.id === 'work' ? names[it.person] || '' : it.invoice ? 'yes' : 'no'].join('\t'));
    }
    if (k.id === 'work') {
      lines.push(['', `Total ${names.t}`, n(s.byPerson.t)].join('\t'));
      lines.push(['', `Total ${names.k}`, n(s.byPerson.k)].join('\t'));
    } else {
      lines.push(['', 'Total', n(s.amount), n(s.eligible)].join('\t'));
      lines.push(['', 'Estimate off the tax (20 %, capped)', '', n(s.credit)].join('\t'));
    }
    lines.push('');
  }
  return `${lines.join('\n')}\n`;
}

async function copyTable(year) {
  try {
    await navigator.clipboard.writeText(tableText(year));
    toast('Table copied: paste it into a sheet or e-mail');
  } catch {
    toast('Copying isn\'t allowed here');
  }
}

