// Home (the "wallet" view; its address stays #wallet so old links and the home-screen icon keep working).
// It answers one question at a glance: "are we OK, and is there anything I need to do?"
//   - one sentence with a colour (on track / a bit fast / too fast) and what is left,
//   - the one next step as a button (or "Nothing to do right now ✓"),
//   - everything else (figures, check-ins, added money) folded under Details.
// Check-ins record the actual balance of the shared (Revolut) account. Top-ups record personal
// money added to it. Spending is always compared with the agreed wallet budget only.

import * as state from '../state.js';
import { walletSpent, walletPace, checkinSpent } from '../lib/budget.js';
import { formatCents, formatCentsWhole } from '../lib/money.js';
import { dateKeyOf, shortDateLabel, monthLabel, daysInMonth } from '../lib/months.js';
import { homeStatus } from '../lib/homestatus.js';
import { sortStatus, daysAgoLabel, toSort } from '../purchases.js';
import { esc, toast, payerOptions, tapNotice, foldHtml, bindFolds } from './dom.js';
import { barOffers, currentStep } from './nextfacts.js';
import { openForm } from './form.js';
import * as closedown from './closedown.js';
import { lockNoticeHtml, bindLockLinks } from './lockrequest.js';
import { openImport } from './purchases.js';
import { nextButtonHtml, bindNextButton } from './nextbar.js';

/** The one next step, inside the page (Home hides the bar above the tabs and shows it here). */
function nextStepHtml() {
  const cur = currentStep();
  if (!cur) return '<p class="home-done" data-testid="home-done">Nothing to do right now ✓</p>';
  return `<div class="home-next" data-testid="home-next">
      <span class="home-next-text">${esc(cur.step.text)}</span>
      ${nextButtonHtml(cur.step, 'home-next-btn')}
    </div>`;
}

export function render(main, ctx) {
  const { month, todayKey } = ctx;
  // Both closed down (or both asked to reopen) since the last look? Apply it first.
  state.applyCloseVotes(month);
  const { m, carry, startBalance } = state.planFor(month);
  const budget = m.walletBudget || 0;
  const checkins = state.checkinsFor(month);
  const topups = state.topupsFor(month);
  const expenses = state.getExpenses();
  const settlements = state.getSettlements();
  const { spent, lastCheckin, pending } = walletSpent({ checkins, startBalance, topups, expenses, settlements, monthKey: month });
  const monthSettlements = settlements.filter((st) => st.month === month);
  // Something to compare with the plan: a check-in, or common purchases sorted this month.
  const hasData = Boolean(lastCheckin) || expenses.some((e) => e.month === month);
  const entries = () => foldHtml('entries', "This month's entries", entriesLine(checkins, topups, monthSettlements),
    entriesList(checkins, topups, startBalance, monthSettlements));

  // A closed month shows its final result; its wallet can't change any more.
  if (state.isClosed(month)) {
    main.innerHTML = `
      <div class="stack">
        ${closedown.closedCardHtml(month)}
        ${entries()}
      </div>`;
    closedown.bindCard(main, ctx);
    bindEntries(main);
    bindFolds(main);
    return;
  }
  const reminder = closedown.reminderHtml(ctx);
  // The month is over: closing it down is the next step.
  const closing = state.canCloseDown(month, todayKey);

  if (!budget) {
    main.innerHTML = `
      <div class="stack">${reminder}
        <section class="card hero home" aria-label="Wallet status">
          <p class="home-status" data-testid="pace">No wallet budget for ${esc(monthLabel(month))} yet</p>
          <p class="muted" style="margin:0 0 12px">Set up the month first: salaries, the wallet budget and the fixed costs.</p>
          ${nextStepHtml()}
        </section>
        ${entries()}
      </div>`;
    closedown.bindReminder(main, ctx);
    bindNextButton(main);
    bindEntries(main);
    bindFolds(main);
    return;
  }

  const p = walletPace({ budget, spent, monthKey: month, todayKey });
  const status = homeStatus({ pace: p.pace, elapsed: p.elapsed, hasData });
  const fillPct = Math.min(100, Math.max(0, (spent / budget) * 100));
  const markPct = Math.min(100, (p.expected / budget) * 100);
  const left = budget - spent;

  // Under the big number: what is left means in days, in words.
  let leftLine;
  if (p.elapsed === 0) leftLine = `for ${p.days} days`;
  else if (p.daysLeft > 0) leftLine = `left for ${p.daysLeft} day${p.daysLeft === 1 ? '' : 's'}${left > 0 ? ` · about ${formatCentsWhole(p.perDayLeft)} a day` : ''}`;
  else leftLine = 'left at the end of the month';

  let paceText;
  if (p.elapsed === 0) paceText = 'Month has not started yet';
  else if (!hasData) paceText = 'No check-in yet this month';
  else if (p.aheadBy >= 0) paceText = `${formatCents(p.aheadBy)} under plan`;
  else paceText = `${formatCents(-p.aheadBy)} over plan`;
  const pacePct = p.elapsed > 0 && hasData
    ? ` (${(p.pace * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })} % of the expected pace)` : '';

  // What the account holds beyond the budget: carry-over and top-ups.
  const topupTotal = topups.reduce((a, t) => a + t.amount, 0);
  const extras = [];
  if (carry.amount) extras.push(`${formatCents(carry.amount)} carried over`);
  if (topupTotal) extras.push(`${formatCents(topupTotal)} topped up`);
  const pendingLine = pending
    ? `<a class="pending-line" href="#buys" data-testid="pending-line">${formatCents(pending)} of common purchases not withdrawn yet (already counted as spent) →</a>` : '';
  const balanceLine = lastCheckin && lastCheckin.balance != null
    ? `Revolut balance ${formatCents(lastCheckin.balance)} on ${shortDateLabel(lastCheckin.date)}`
    : 'No check-in with the Revolut balance yet';

  // Messages for the top (main.js shows only the most important one on screen).
  // Home shows the next step itself, so a notice that would only repeat its reason is left out.
  const lockHtml = closing ? '' : lockNoticeHtml(month);
  const lockNotice = lockHtml.includes('data-reason') ? '' : lockHtml;
  const sorting = sortStatus();
  const sortNotice = !sorting.overdue || closing || barOffers('sort') ? '' : tapNotice({
    text: `Purchases last sorted ${daysAgoLabel(sorting.daysAgo)}.`,
    action: 'Sort and withdraw them before checking in',
    href: '#buys',
    testid: 'wallet-sort-reminder',
  });

  const details = foldHtml('details', 'Details', `spent <span class="num" data-testid="spent">${formatCents(spent)}</span> of ${formatCents(budget)}`, `
      <p style="margin:0 0 4px"><b data-testid="pace-detail">${esc(paceText)}</b><span class="muted small">${esc(pacePct)}</span></p>
      <p class="muted small" style="margin:0 0 10px" data-testid="balance-line">${esc(balanceLine)}${extras.length ? ` · includes ${esc(extras.join(' + '))}` : ''}</p>
      ${pendingLine}
      <div class="stats">
        ${stat('Daily budget', formatCentsWhole(p.dailyBudget))}
        ${stat('Actual per day', hasData ? formatCentsWhole(p.actualDaily) : '—')}
        ${stat('Can spend per day', p.daysLeft > 0 ? formatCentsWhole(p.perDayLeft) : '—')}
        ${stat('Weekly budget', formatCentsWhole(p.weeklyBudget))}
        ${stat('Actual per week', hasData ? formatCentsWhole(p.actualWeekly) : '—')}
        ${stat('Days left', String(p.daysLeft))}
      </div>
      <div class="btn-row" style="margin-top:12px">
        <button class="btn" data-act="checkin" title="Check in the Revolut balance (C)">Check in balance <kbd>C</kbd></button>
        <button class="btn" data-act="topup" title="Put personal money into the wallet (A)">+ Add money <kbd>A</kbd></button>
      </div>
      <h3 class="fold-sub">This month's entries</h3>
      ${entriesList(checkins, topups, startBalance, monthSettlements)}`);

  main.innerHTML = `
    <div class="stack">${lockNotice}${reminder}${sortNotice}
      ${closing ? closedown.closeCardHtml(month) : ''}
      <section class="card hero home" aria-label="Wallet status">
        <p class="home-status ${status.level}" data-testid="pace"><span class="home-dot" aria-hidden="true"></span>${esc(status.text)}</p>
        <div class="big num ${left < 0 ? 'negative' : ''}" data-testid="remaining">${formatCents(left)}</div>
        <div class="muted" data-testid="left-line">${esc(leftLine)}</div>
        <div class="meter" role="img" aria-label="Spent ${Math.round(fillPct)} % of the budget; expected by today is ${Math.round(markPct)} %">
          <div class="meter-fill ${status.level === 'good' || status.level === 'none' ? '' : status.level}" style="width:${fillPct}%"></div>
          <div class="meter-mark" style="left:calc(${markPct}% - 1px)" title="Plan for today"></div>
        </div>
        ${closing ? '' : nextStepHtml()}
      </section>
      ${details}
    </div>`;

  main.querySelector('[data-act="checkin"]').addEventListener('click', () => checkIn(ctx));
  main.querySelector('[data-act="topup"]').addEventListener('click', () => addTopup(ctx));
  closedown.bindReminder(main, ctx);
  bindLockLinks(main);
  closedown.bindCard(main, ctx);
  bindNextButton(main);
  bindEntries(main);
  bindFolds(main);
}

function stat(k, v) {
  return `<div class="stat"><div class="k">${esc(k)}</div><div class="v num">${esc(v)}</div></div>`;
}

/** The fold's one line: how many check-ins and other entries. */
function entriesLine(checkins, topups, settlements) {
  const n = checkins.length + topups.length + settlements.length;
  if (!n) return 'none yet';
  const last = checkins.filter((c) => c.balance != null).at(-1);
  return last ? `last check-in ${shortDateLabel(last.date)}` : `${n} entr${n === 1 ? 'y' : 'ies'}`;
}

function entriesList(checkins, topups, startBalance, settlements = []) {
  const entries = [
    ...checkins.map((c) => ({ ...c, kind: 'checkin' })),
    ...topups.map((t) => ({ ...t, kind: 'topup' })),
    ...settlements.map((st) => ({ ...st, kind: 'settlement' })),
  ].sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || '')));

  const s = state.getSettings();
  const rows = entries.map((e) => {
    const who = s.initials[e.by] || '';
    // Short title left, one main number right, details on the small line below.
    const details = [shortDateLabel(e.date), who];
    let badge;
    let title;
    let amount;
    if (e.kind === 'settlement') {
      badge = '−';
      title = `${esc(s.names[e.person] || '?')} withdrew for purchases`;
      amount = `−${formatCents(e.amount)}`;
      details.push(`${e.count || 0} common purchase${e.count === 1 ? '' : 's'}`);
    } else if (e.kind === 'topup') {
      badge = '+';
      title = `${esc(s.names[e.person] || '?')} added money`;
      amount = `+${formatCents(e.amount)}`;
      if (e.note) details.push(e.note);
    } else if (e.balance != null) {
      badge = '✓';
      title = e.final ? 'Final balance' : 'Balance';
      amount = formatCents(e.balance);
      // The final result (with purchases not withdrawn yet) is shown above; don't show a second "spent".
      if (e.final) details.push('end of month');
      else details.push(`${formatCents(checkinSpent(e, startBalance, topups))} spent`);
    } else {
      badge = '✓';
      title = 'Spent so far (old check-in)';
      amount = formatCents(e.spent);
    }
    return `<li class="row">
      <button class="row-btn" data-edit="${esc(e.id)}">
        <span class="badge">${badge}</span>
        <span class="grow"><span class="title">${title}</span><span class="sub">${esc(details.filter(Boolean).join(' · '))}</span></span>
        <span class="amount">${amount}</span>
      </button></li>`;
  }).join('');

  return rows ? `<ul class="list">${rows}</ul>` : '<p class="empty">Nothing yet. Check in with the Revolut balance once a week.</p>';
}

function bindEntries(main) {
  main.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rec = state.allRecords()[btn.dataset.edit];
      if (rec.type === 'settlement') location.hash = 'buys';
      else if (rec.final && !state.isClosed(rec.month)) closedown.closeDown({ month: rec.month }); // change it by closing down again
      else if (rec.type === 'topup') addTopup(null, rec);
      else checkIn(null, rec);
    });
  });
}

/** Default date for a new entry: today if viewing this month, else the month's last day. */
function defaultDate(ctx) {
  if (!ctx || ctx.todayKey.slice(0, 7) === ctx.month) return ctx ? ctx.todayKey : dateKeyOf(new Date());
  return ctx.month < ctx.todayKey.slice(0, 7) ? `${ctx.month}-${daysInMonth(ctx.month)}` : `${ctx.month}-01`;
}

/**
 * Before a new check-in: are the latest purchases sorted? Common purchases paid with
 * private money only count once sorted, so checking in before that makes the pace look off.
 * Returns true to go on; "No" takes you to Purchases.
 */
async function askSorted() {
  const waiting = toSort().length;
  const sorted = sortStatus();
  const status = waiting
    ? `${waiting} purchase${waiting === 1 ? ' is' : 's are'} waiting to be sorted on this phone.`
    : sorted.at ? `Last sorted on this phone ${daysAgoLabel(sorted.daysAgo)}.` : '';
  let sortFirst = false;
  const asked = openForm({
    title: 'Are the latest purchases sorted?',
    fields: [],
    submitLabel: 'Yes, enter balance',
    submitPrimary: false, // sorting first is the main step
    extraHtml: `
      <p class="muted" style="margin-top:0">Sort the purchases you paid with your own money first, so the Revolut balance is compared fairly.</p>
      ${status ? `<p class="small" data-testid="sorted-status"><b>${esc(status)}</b></p>` : ''}
      <button type="button" class="btn primary" style="width:100%" data-act="sort-first">Sort transactions</button>`,
  });
  const dlg = document.getElementById('form-dialog');
  dlg.querySelector('[data-act="sort-first"]').focus();
  dlg.querySelector('[data-act="sort-first"]').addEventListener('click', () => {
    sortFirst = true;
    dlg.close();
  });
  const answer = await asked;
  if (sortFirst) {
    // Go to Purchases and open the same menu as its "Import CSV" button,
    // once that screen is drawn (the file picker lives on it).
    window.addEventListener('hashchange', () => setTimeout(openImport, 0), { once: true });
    location.hash = 'buys';
  }
  return answer !== null;
}

/** True (and says so) when the month is closed down, so its wallet can't change. */
function refuseClosed(month) {
  if (!state.isClosed(month)) return false;
  toast(closedown.closedMessage(month));
  return true;
}

// sorted: the caller knows everything is sorted (the next-step bar offers the check-in only then), so don't ask.
export async function checkIn(ctx, existing = null, { sorted = false } = {}) {
  const month = existing ? existing.month : ctx.month;
  if (refuseClosed(month)) return;
  if (!existing && !sorted && !(await askSorted())) return;
  const start = state.planFor(month).startBalance;
  const values = await openForm({
    title: existing ? 'Edit check-in' : 'Check in balance',
    fields: [
      { name: 'balance', label: 'Revolut balance now', type: 'money', required: true, allowNegative: true,
        value: existing ? (existing.balance ?? (start - (existing.spent || 0))) : null, autofocus: true,
        hint: `${monthLabel(month)} started with ${formatCents(start)}. Money added with "Add money" is not counted as spending.` },
      { name: 'date', label: 'Date', type: 'date', required: true, value: existing?.date ?? defaultDate(ctx) },
    ],
    deleteLabel: existing ? 'Delete' : null,
  });
  if (!values) return;
  if (values.__delete) {
    state.remove(existing.id);
    toast('Check-in deleted', { label: 'Undo', run: state.undo });
    return;
  }
  if (refuseClosed(values.date.slice(0, 7))) return;
  state.put({
    id: existing?.id || state.newId('ci'), type: 'checkin',
    month: values.date.slice(0, 7), date: values.date, balance: values.balance, spent: null,
    createdAt: existing?.createdAt || new Date().toISOString(),
  });
  toast(existing ? 'Check-in updated' : 'Checked in');
}

export async function addTopup(ctx, existing = null) {
  if (refuseClosed(existing ? existing.month : ctx.month)) return;
  const values = await openForm({
    title: existing ? 'Edit added money' : 'Add money to the wallet',
    fields: [
      { name: 'amount', label: 'Amount added', type: 'money', required: true, value: existing?.amount ?? null, autofocus: true,
        hint: 'Personal money put into the shared account. It raises the balance but not the agreed budget.' },
      { name: 'person', label: 'Added by', type: 'choice', options: payerOptions().filter((o) => o.value !== 'wallet'),
        value: existing?.person ?? state.getDevice().me },
      { name: 'note', label: 'Note (optional)', type: 'text', value: existing?.note ?? '' },
      { name: 'date', label: 'Date', type: 'date', required: true, value: existing?.date ?? defaultDate(ctx) },
    ],
    deleteLabel: existing ? 'Delete' : null,
  });
  if (!values) return;
  if (values.__delete) {
    state.remove(existing.id);
    toast('Deleted', { label: 'Undo', run: state.undo });
    return;
  }
  if (values.amount <= 0) {
    toast('Please enter an amount above 0');
    return;
  }
  if (refuseClosed(values.date.slice(0, 7))) return;
  state.put({
    id: existing?.id || state.newId('tu'), type: 'topup',
    month: values.date.slice(0, 7), date: values.date, amount: values.amount,
    person: values.person, note: values.note,
    createdAt: existing?.createdAt || new Date().toISOString(),
  });
  toast(existing ? 'Updated' : `Added ${formatCents(values.amount)}`);
}
