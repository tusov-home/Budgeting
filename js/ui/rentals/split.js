// My money → Split: the salary account divided into three pots.
//   Personal   = your own money (what is left)
//   Apartments = rental money (rent in, apartment costs out)
//   Common     = your household share from the Month screen, not yet sent out
// The calculation is in lib/pots.js; this file only shows it and edits the starting point.

import * as store from '../../rentals/store.js';
import * as state from '../../state.js';
import { potBalances, potLines, commonShareOf, nextMonth, monthTransfer } from '../../lib/pots.js';
import { formatMoney, formatCentsWhole, formatCents } from '../../lib/money.js';
import { monthLabel } from '../../lib/months.js';
import { esc, toast, copyText } from '../dom.js';
import { openForm } from '../form.js';
import { masked, dayLabel } from './common.js';
import { showLines, cellButton } from './lines.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** '2026-11' → "Nov" this year, "Nov 25" in another year. */
const shortMonth = (m, todayKey) => `${MONTHS[Number(m.slice(5)) - 1]}${m.slice(0, 4) === todayKey.slice(0, 4) ? '' : ` ${m.slice(2, 4)}`}`;
const dayNum = (d) => Math.round(Date.parse(`${d}T00:00:00Z`) / 86400000);

/** The account the pots are for: the one chosen in the starting point, else the first EUR account. */
function potAccount() {
  const pots = store.getSettings().pots;
  const accounts = store.getAccounts().filter((a) => a.currency === 'EUR');
  return (pots && store.get(pots.accountId)) || accounts.find((a) => a.bank === 'ee') || accounts[0] || null;
}

/** Your common share per month, from the household Month screen. */
function commonShares(start, lastMonth) {
  const out = {};
  for (let m = start; m <= lastMonth; m = nextMonth(m)) out[m] = commonShareOf(state.planFor(m).plan, 't');
  return out;
}

/** Everything the screen needs, or null when the account or the starting point is missing. */
export function calculate() {
  const pots = store.getSettings().pots;
  const acct = potAccount();
  if (!pots || !acct || acct.balance == null || !acct.balanceDate) return null;
  const lines = store.getTransactions().filter((t) => t.accountId === acct.id);
  const shares = commonShares(pots.start, acct.balanceDate.slice(0, 7));
  return {
    acct,
    pots,
    shares,
    result: potBalances({
      balance: acct.balance, balanceDate: acct.balanceDate, start: pots.start,
      openApt: pots.apt || 0, openCommon: pots.common || 0, lines, commonShares: shares,
    }),
  };
}

export function html(todayKey) {
  return transferCard(todayKey) + potsHtml(todayKey);
}

function potsHtml(todayKey) {
  const acct = potAccount();
  if (!acct) {
    return `<section class="card" data-testid="split-empty">
      <h2>Salary split</h2>
      <p class="muted" style="margin-top:0">See which part of your Swedbank account is personal, which is apartment money
        and which still belongs to the common budget. First import a Swedbank Estonia statement (CSV).</p>
      <button class="btn primary" data-split="import" title="Import Swedbank statement (I)">Import Swedbank CSV</button>
    </section>`;
  }
  const calc = calculate();
  if (!calc) {
    return `<section class="card" data-testid="split-empty">
      <h2>Salary split</h2>
      <p class="muted" style="margin-top:0">One step: tell the app where to start. Pick a month and say how much of the
        ${esc(acct.name)} balance was apartment money on the 1st of that month. From then on the app follows the
        statement lines you sort.</p>
      <button class="btn primary" data-split="setup" data-testid="split-setup">Set starting point</button>
    </section>
    ${howCard()}`;
  }
  const { result: r, pots } = calc;
  const old = dayNum(todayKey) - dayNum(acct.balanceDate) > 35;
  return `
    <section class="card" data-testid="split-card">
      <div class="card-head"><h2>Salary split</h2>
        <span class="muted small">${esc(acct.name)} ${esc(masked(acct.number))}</span></div>
      <p class="muted small" style="margin-top:0" data-testid="split-balance">Balance <b class="num">${esc(formatMoney(acct.balance))}</b>
        <span class="${old ? 'warn-text' : ''}">as of ${esc(dayLabel(acct.balanceDate, todayKey))}${old ? ': import a newer statement' : ''}</span></p>
      ${bar(r)}
      <div class="stats pots">
        ${pot('Personal', r.personal, 'personal', 'Your own money')}
        ${pot('Apartments', r.apt, 'apt', 'Rent in − apartment costs')}
        ${pot('Common', r.common, 'common', r.common >= 0 ? 'Still to send for the household' : 'Sent more than your share: yours to take back')}
      </div>
      ${hints(r)}
    </section>
    ${monthsCard(calc, todayKey)}
    <section class="card">
      <h2>Starting point</h2>
      <p class="muted small" style="margin-top:0" data-testid="split-start">From 1 ${esc(monthLabel(pots.start))}:
        apartments ${esc(formatMoney(pots.apt || 0))}, common ${esc(formatMoney(pots.common || 0))}.
        Lines before this are not counted.</p>
      <button class="btn" data-split="setup">Change starting point</button>
    </section>
    ${howCard()}`;
}

/**
 * This month's one transfer from Swedbank to Revolut. The fixed costs go out from Revolut,
 * so the transfer covers the wallet deposit, the fixed costs you pay and your big-cost shares.
 */
function transferCard(todayKey) {
  const month = todayKey.slice(0, 7);
  const name = monthLabel(month).replace(/ \d{4}$/, '');
  const acct = potAccount();
  const lines = acct ? store.getTransactions().filter((t) => t.accountId === acct.id) : [];
  const tr = monthTransfer(state.planFor(month), lines, month);
  if (!tr) {
    return `<section class="card" data-testid="transfer-card">
      <h2>To Revolut · ${esc(name)}</h2>
      <p class="muted" style="margin-top:0">Enter your salary for ${esc(name)} on the Month screen, and the app works out
        how much to move from Swedbank to Revolut.</p>
      <button class="btn primary" data-split="month">Open Month</button>
    </section>`;
  }
  const row = (label, cents) => (cents ? `<li><span>${esc(label)}</span><span class="num">${esc(formatCents(cents))}</span></li>` : '');
  const toCopy = tr.sent > 0 && tr.left > 0 ? tr.left : tr.total;
  let status = '';
  if (tr.sent > 0) {
    const asOf = acct?.balanceDate ? ` (statements up to ${dayLabel(acct.balanceDate, todayKey)})` : '';
    status = tr.left > 0
      ? `<p class="status-line" data-testid="transfer-status"><span>Sent ${esc(formatCents(tr.sent))}${esc(asOf)} · still to send <b class="num">${esc(formatCents(tr.left))}</b></span></p>`
      : `<p class="status-line ok-text" data-testid="transfer-status"><span>✓ Sent ${esc(formatCents(tr.sent))}${tr.left < 0 ? ` · ${esc(formatCents(-tr.left))} more than needed` : ''}</span></p>`;
  }
  const earlier = earlierCommon(month);
  return `<section class="card" data-testid="transfer-card">
    <div class="card-head"><h2>To Revolut · ${esc(name)}</h2>
      ${state.isLocked(month) ? '<span class="tag paid">Locked</span>' : '<span class="tag due-soon" title="The budget can still change until both approve it on Month">Not locked yet</span>'}</div>
    <p class="transfer-total">Move <b class="num" data-testid="transfer-total">${esc(formatMoney(tr.total))}</b> from Swedbank to Revolut</p>
    <ul class="transfer-parts">
      ${row('Your deposit into the shared wallet', tr.deposit)}
      ${row('Fixed costs you pay', tr.fixed)}
      ${row('Your big-cost shares (set aside)', tr.bigCosts)}
    </ul>
    ${status}
    ${earlier ? `<p class="muted small" data-testid="transfer-earlier">Earlier months: ${earlier > 0
      ? `${esc(formatCents(earlier))} still to send` : `${esc(formatCents(-earlier))} sent more than needed`}.</p>` : ''}
    <div class="btn-row" style="margin-top:10px">
      <button class="btn ${tr.left > 0 ? 'primary' : ''}" data-split="copy" data-amount="${toCopy}" data-testid="transfer-copy">Copy ${esc(formatCents(toCopy))}</button>
    </div>
    <p class="muted small" style="margin:8px 0 0">When the transfer shows on a Swedbank statement, sort it as <b>Common</b>: it counts as sent.</p>
  </section>`;
}

/** Common money still owed from months before this one (needs the starting point), or 0. */
function earlierCommon(month) {
  const calc = calculate();
  if (!calc) return 0;
  return calc.result.months
    .filter((m) => m.month < month)
    .reduce((s, m) => s + m.share + m.commonOut, calc.pots.common || 0);
}

/** A thin bar showing the three parts of the balance (only when none is negative). */
function bar(r) {
  const parts = [['personal', r.personal], ['apt', r.apt], ['common', r.common]];
  const total = parts.reduce((s, [, v]) => s + v, 0);
  if (total <= 0 || parts.some(([, v]) => v < 0)) return '';
  return `<div class="pot-bar" aria-hidden="true">${parts.filter(([, v]) => v > 0)
    .map(([k, v]) => `<span class="pot-${k}" style="flex:${v}"></span>`).join('')}</div>`;
}

function pot(label, cents, key, sub) {
  return `<div class="stat pot" data-testid="pot-${key}">
    <div class="k"><span class="pot-dot pot-${key}"></span>${esc(label)}</div>
    <div class="v num ${cents < 0 && key === 'personal' ? 'warn-text' : ''}">${esc(formatCentsWhole(cents))}</div>
    <div class="muted small">${esc(sub)}</div></div>`;
}

/** What to do next, in one line each (only when there is something to do). */
function hints(r) {
  const out = [];
  if (r.unsorted) {
    out.push(`<p class="status-line" data-testid="split-unsorted">${r.unsorted} line${r.unsorted === 1 ? ' is' : 's are'} not sorted yet
      and count${r.unsorted === 1 ? 's' : ''} as personal until you sort ${r.unsorted === 1 ? 'it' : 'them'}.
      <button class="btn small-btn primary" data-split="sort">Sort</button></p>`);
  }
  if (r.personal < 0) {
    out.push(`<p class="muted small" data-testid="split-negative">Personal is below zero: usually this month's salary isn't on
      the statement yet, or a Revolut transfer or apartment cost isn't sorted.</p>`);
  }
  return out.join('');
}

function monthsCard({ result: r }, todayKey) {
  const transfers = (m) => state.getTransfersDone(m).t;
  const label = { rental: 'Apartments', share: 'Common share', commonOut: 'Sent', personalIn: 'Personal in/out' };
  // Every number opens what is behind it (lines, or for Common share its parts from the Month screen).
  const cell = (cents, month, col) => (cents
    ? cellButton(esc(formatCentsWhole(cents)), `${month}|${col}`, `${label[col]} ${shortMonth(month, todayKey)}: show what is behind it`)
    : '<span class="muted">—</span>');
  return `<section class="card" data-testid="split-months">
    <h2>Month by month</h2>
    <div class="table-wrap"><table class="grid-table">
      <thead><tr><th></th><th title="Rent in − apartment costs">Apartments</th><th title="Your share from the Month screen">Common share</th>
        <th title="Lines sorted as Common">Sent</th><th title="Salary and everything sorted as Personal">Personal in/out</th></tr></thead>
      <tbody>${r.months.map((m) => `<tr>
        <th scope="row">${esc(shortMonth(m.month, todayKey))}</th>
        <td class="num">${cell(m.rental, m.month, 'rental')}</td>
        <td class="num">${m.share ? cell(m.share, m.month, 'share') : '<span class="muted" title="Your salary for this month is not on the Month screen yet">—</span>'}</td>
        <td class="num">${cell(m.commonOut, m.month, 'commonOut')}${transfers(m.month) ? ' <span class="ok-cell" title="Transfer ticked on the Month screen">✓</span>' : ''}</td>
        <td class="num">${cell(m.personalIn, m.month, 'personalIn')}${m.unsorted ? ` <span class="warn-text" title="Lines not sorted yet">(${m.unsorted})</span>` : ''}</td>
      </tr>`).join('')}</tbody>
    </table></div>
    <p class="muted small" style="margin:8px 0 0">Tap a number to see what is behind it. Common share = your salary − your private half (Month screen): your Revolut
      deposit plus the costs you pay yourself. ✓ = transfer ticked on the Month screen.</p>
  </section>`;
}

function howCard() {
  return `<section class="card">
    <h2>How it works</h2>
    <ul class="muted small" style="margin:0;padding-left:18px">
      <li><b>Apartments</b>: every line sorted to an apartment (rent, fees, repairs, tax, loan) moves this pot.</li>
      <li><b>Common</b>: each month your share from the Month screen is added (the transfer to Revolut above);
        lines you sort as <b>Common</b> (that transfer, or a shared bill paid from this account) are taken off.</li>
      <li><b>Personal</b>: the rest of the real balance, so the three always add up to what Swedbank shows.</li>
    </ul>
  </section>`;
}

/** Set or change the starting point (stored in the private rentals data, never in the household Sheet). */
export async function editStart(todayKey) {
  const st = store.getSettings();
  const accounts = store.getAccounts().filter((a) => a.currency === 'EUR');
  const acct = potAccount();
  if (!acct) return;
  const pots = st.pots || { accountId: acct.id, start: todayKey.slice(0, 7), apt: 0, common: 0 };
  const values = await openForm({
    title: 'Starting point',
    introHtml: `<p class="muted small" style="margin-top:0">On the 1st of the chosen month, how much of the account was
      apartment money (e.g. rent saved up for repairs), and how much was still owed to the common budget? The rest was personal.</p>`,
    fields: [
      ...(accounts.length > 1 ? [{ name: 'accountId', label: 'Salary account', type: 'select', value: pots.accountId,
        options: accounts.map((a) => ({ value: a.id, label: `${a.name} ${masked(a.number)}` })) }] : []),
      { name: 'start', label: 'From month', type: 'month', value: pots.start, required: true,
        hint: 'Pick a month whose statement lines you have imported.' },
      { name: 'apt', label: 'Apartment money on the 1st', type: 'money', value: pots.apt, allowNegative: true, autofocus: true },
      { name: 'common', label: 'Still owed to the common budget on the 1st', type: 'money', value: pots.common, allowNegative: true,
        hint: 'Usually 0: this month\'s share is added automatically.' },
    ],
    submitLabel: 'Save',
  });
  if (!values) return;
  store.saveSettings({
    pots: { accountId: values.accountId || acct.id, start: values.start, apt: values.apt || 0, common: values.common || 0 },
  });
  toast('Starting point saved', { label: 'Undo', run: store.undo });
}

/** Open what is behind one Month by month number ("2026-11|rental"). */
async function openCell(data, todayKey, setMonth) {
  const [month, column] = data.split('|');
  const calc = calculate();
  if (!calc) return;
  const name = monthLabel(month);
  if (column === 'share') {
    const tr = monthTransfer(state.planFor(month), [], month);
    if (!tr) return;
    const part = (text, cents) => (cents ? `<li><span>${esc(text)}</span><span class="num">${esc(formatCents(cents))}</span></li>` : '');
    const res = await openForm({
      title: `Common share · ${name}`,
      fields: [],
      introHtml: `<p class="muted small" style="margin-top:0">From the Month screen: your salary − your private half.</p>
        <ul class="transfer-parts" data-testid="share-parts">
          ${part('Your deposit into the shared wallet', tr.deposit)}
          ${part('Fixed costs you pay', tr.fixed)}
          ${part('Your big-cost shares (set aside)', tr.bigCosts)}
          <li><b>Total</b><b class="num">${esc(formatCents(tr.total))}</b></li>
        </ul>`,
      cancelLabel: 'Close',
      primaryHtml: '<button type="button" class="btn" data-finish="month">Open Month</button>',
    });
    if (res?.__action === 'month') {
      setMonth?.(month);
      location.hash = 'month';
    }
    return;
  }
  const items = potLines({ lines: store.getTransactions().filter((t) => t.accountId === calc.acct.id),
    start: calc.pots.start, balanceDate: calc.acct.balanceDate }, month, column).map((t) => ({ t }));
  const notes = {
    rental: 'Every line sorted to an apartment, by the date paid.',
    commonOut: 'Lines sorted as Common: the transfer to Revolut and shared bills.',
    personalIn: 'Salary, everything sorted as Personal, and lines not sorted yet.',
  };
  showLines({
    title: `${colName(column)} · ${name}`,
    items,
    total: items.reduce((s, x) => s + x.t.amount, 0),
    todayKey,
    note: notes[column],
  });
}

const colName = (col) => ({ rental: 'Apartments', commonOut: 'Sent', personalIn: 'Personal in/out' }[col]);

export function bind(main, todayKey, go, setMonth = null) {
  main.querySelectorAll('[data-testid="split-months"] [data-cell]').forEach((b) =>
    b.addEventListener('click', () => openCell(b.dataset.cell, todayKey, setMonth)));
  main.querySelectorAll('[data-split="setup"]').forEach((b) => b.addEventListener('click', () => editStart(todayKey)));
  main.querySelector('[data-split="sort"]')?.addEventListener('click', () => go('sort'));
  main.querySelector('[data-split="import"]')?.addEventListener('click', () => go('import'));
  main.querySelector('[data-split="month"]')?.addEventListener('click', () => { location.hash = 'month'; });
  main.querySelector('[data-split="copy"]')?.addEventListener('click', async (e) => {
    const cents = Number(e.currentTarget.dataset.amount);
    const copied = await copyText((cents / 100).toFixed(2));
    toast(copied ? `Copied ${formatCents(cents)}: paste it in Swedbank` : `Amount not copied: type ${formatCents(cents)} in Swedbank yourself`);
  });
}
