// Splitting one bank account (the salary account) into three pots:
//   apartments = rental money: rent in, apartment costs out (lines sorted to an apartment)
//   common     = your share of the household this month (Month screen), minus what has
//                already gone out for it (lines sorted "Common": the Revolut transfer, shared bills)
//   personal   = whatever is left: real balance − apartments − common
// Pure functions: no DOM, no storage.
//
// The starting point ("start") is a month: the opening amounts are what each pot held
// on the 1st of that month. Lines dated from then on, up to the balance date, move the pots.
// A month's common share counts from the 1st of that month.

const RENTAL = new Set(['a', 'b', 'both']);

/** Which Month by month column a line counts in: 'rental' | 'commonOut' | 'personalIn'. */
export function potColumn(t) {
  if (RENTAL.has(t.apartment)) return 'rental';
  if (t.apartment === 'common') return 'commonOut';
  return 'personalIn'; // salary, private payments, and lines not sorted yet
}

/**
 * @param {object} p
 *   balance       account balance in cents (from the latest statement)
 *   balanceDate   'YYYY-MM-DD' of that balance
 *   start         'YYYY-MM' starting month
 *   openApt       apartment pot on the 1st of the start month (cents)
 *   openCommon    common pot on the 1st of the start month (cents, usually 0)
 *   lines         this account's transactions: [{ date, amount, apartment }]
 *   commonShares  { 'YYYY-MM': cents } your common share per month (deposit + costs you pay)
 * @returns {{ apt, common, personal, unsorted, months: Array }} months newest first:
 *   { month, rental, share, commonOut, personalIn, unsorted }
 */
export function potBalances({ balance, balanceDate, start, openApt = 0, openCommon = 0, lines = [], commonShares = {} }) {
  const from = `${start}-01`;
  const lastMonth = balanceDate.slice(0, 7);
  const months = {};
  const row = (m) => (months[m] ||= { month: m, rental: 0, share: 0, commonOut: 0, personalIn: 0, unsorted: 0 });

  // Every month from the start to the balance date gets a row, even an empty one.
  for (let m = start; m <= lastMonth; m = nextMonth(m)) row(m);

  for (const t of lines) {
    if (t.date < from || t.date > balanceDate) continue;
    const r = row(t.date.slice(0, 7));
    r[potColumn(t)] += t.amount;
    if (!t.apartment) r.unsorted++;
  }
  for (const [m, cents] of Object.entries(commonShares)) {
    if (m >= start && m <= lastMonth && cents) row(m).share += cents;
  }

  const list = Object.values(months).sort((a, b) => (a.month < b.month ? 1 : -1));
  const total = (key) => list.reduce((s, r) => s + r[key], 0);
  const apt = openApt + total('rental');
  // commonOut is money out (negative), so adding it lowers what is still to pay.
  const common = openCommon + total('share') + total('commonOut');
  return {
    apt,
    common,
    personal: balance - apt - common,
    unsorted: total('unsorted'),
    months: list,
  };
}

/**
 * The lines behind one Month by month cell on Split: this account's lines in that month
 * (from the starting point up to the balance date) that count in `column`
 * ('rental' | 'commonOut' | 'personalIn'), newest first. Their amounts add up to the cell.
 */
export function potLines({ lines = [], start, balanceDate }, month, column) {
  const from = `${start}-01`;
  return lines
    .filter((t) => t.date >= from && t.date <= balanceDate && t.date.startsWith(month) && potColumn(t) === column)
    .sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));
}

/**
 * Your common share for one month from the household plan (lib/budget.js monthPlan):
 * your deposit into the wallet + the fixed costs and big-cost shares you pay yourself.
 * 0 when your salary for that month isn't entered yet.
 */
export function commonShareOf(plan, person = 't') {
  if (!plan || !(plan.income[person] > 0)) return 0;
  return plan.deposit[person] + plan.paid[person];
}

/**
 * This month's transfer from the salary account to Revolut, and what it is made of.
 * The fixed costs are paid from Revolut, so one transfer covers them all:
 *   deposit  = your deposit into the shared wallet
 *   fixed    = fixed costs you pay
 *   bigCosts = big-cost shares you pay (set aside every month)
 *   total    = deposit + fixed + bigCosts (= commonShareOf)
 *   sent     = lines sorted "Common" in this month (made positive)
 *   left     = total − sent (negative = sent too much)
 * Returns null when your salary for the month isn't entered yet.
 */
export function monthTransfer({ plan, fixed = [], spreadShares = [] }, lines = [], monthKey, person = 't') {
  if (!plan || !(plan.income[person] > 0)) return null;
  const mine = (list) => list.filter((c) => c.payer === person).reduce((s, c) => s + c.amount, 0);
  const deposit = plan.deposit[person];
  const fixedSum = mine(fixed);
  const bigCosts = mine(spreadShares);
  const total = deposit + fixedSum + bigCosts;
  const sent = -lines
    .filter((t) => t.apartment === 'common' && t.date.startsWith(monthKey))
    .reduce((s, t) => s + t.amount, 0);
  return { deposit, fixed: fixedSum, bigCosts, total, sent, left: total - sent };
}

/** '2026-12' → '2027-01' */
export function nextMonth(key) {
  const [y, m] = key.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}
