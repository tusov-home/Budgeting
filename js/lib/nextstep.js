// The one next action in the household routines (pure, no DOM).
//
// The next-step bar above the tabs shows what this returns, on every page, so the user
// never has to look for what comes next (skill §3b: one primary action per state).
// The UI gathers the facts (js/ui/nextbar.js); this file only decides.
//
// Order = the order things must happen in:
//   1. close down last month      (month-end)
//   2. set up this month          (monthly)
//   3. approve the budget         (monthly; once you approved, the other steps go on)
//   4. transfer your deposit      (monthly, once locked)
//   5. sort imported purchases    (weekly)
//   6. withdraw from the pocket   (weekly)
//   7. import a new statement     (weekly, when sorting is overdue)
//   8. check in the balance       (weekly, once locked)

import { formatCents } from './money.js';

export const CHECKIN_EVERY_DAYS = 7;

/**
 * facts: {
 *   monthLabel,                      e.g. 'December 2026' (the current month)
 *   dayOfMonth,                      1–31
 *   close: null | { key, label, mine: 'approved' | 'stale' | 'waiting' | 'reopen' }
 *   setUp, locked,                   booleans for the current month
 *   lockMine,                        'approved' | 'stale' | 'waiting' | 'unlock'
 *   otherName,                       'Kristiina'
 *   deposit, transferDone,           my deposit to the wallet (cents) and whether it is ticked
 *   toSort,                          imported purchases waiting to be sorted (count)
 *   pending, pendingCount,           my common purchases not withdrawn yet (cents, count)
 *   sortOverdue,                     last full sort older than a week
 *   walletBudget,                    this month's wallet budget (cents)
 *   daysSinceCheckin,                null = no check-in this month yet
 * }
 * Returns null (nothing to do) or { id, text, action, amount? }:
 *   id      'close' | 'setup' | 'approve' | 'transfer' | 'sort' | 'withdraw' | 'import' | 'checkin'
 *   text    what to do, e.g. 'Withdraw 42,10 € from the pocket'
 *   action  the button label, e.g. 'Copy & open Revolut'
 *   amount  cents to copy (transfer and withdraw only)
 */
export function nextStep(f) {
  if (f.close && f.close.mine !== 'approved') {
    return { id: 'close', text: `Close down ${f.close.label}`, action: 'Close it down' };
  }
  if (!f.setUp) {
    return { id: 'setup', text: `Set up ${f.monthLabel}: fixed costs, salaries, wallet`, action: 'Set up' };
  }
  if (!f.locked && f.lockMine !== 'approved') {
    return {
      id: 'approve',
      text: f.lockMine === 'stale' ? `The ${f.monthLabel} budget changed: approve again` : `Approve the ${f.monthLabel} budget`,
      action: 'Review',
    };
  }
  if (f.locked && f.deposit > 0 && !f.transferDone) {
    return { id: 'transfer', text: `Transfer ${formatCents(f.deposit)} to the wallet`, action: 'Copy & open Revolut', amount: f.deposit };
  }
  if (f.toSort > 0) {
    return { id: 'sort', text: `Sort ${f.toSort} purchase${f.toSort === 1 ? '' : 's'}: common or personal`, action: 'Sort' };
  }
  if (f.pending > 0) {
    return { id: 'withdraw', text: `Withdraw ${formatCents(f.pending)} from the pocket`, action: 'Copy & open Revolut', amount: f.pending };
  }
  if (f.sortOverdue) {
    return { id: 'import', text: "Import this week's Revolut statement", action: 'Import' };
  }
  const checkinDue = f.daysSinceCheckin === null ? f.dayOfMonth >= CHECKIN_EVERY_DAYS : f.daysSinceCheckin >= CHECKIN_EVERY_DAYS;
  if (f.locked && f.walletBudget > 0 && checkinDue) {
    return { id: 'checkin', text: 'Check in the wallet balance', action: 'Check in' };
  }
  return null;
}

// One message per screen: a notice at the top of a page and the bar must not both ask for
// the same thing. When the bar shows one of these steps, the matching notice only says WHY
// (the reason); the bar keeps the action.
const STEPS_FOR_NOTICE = {
  lock: ['approve'],                   // "not locked yet" / "Kristiina approved"
  close: ['close'],                    // "November isn't closed down yet"
  sort: ['sort', 'withdraw', 'import'], // "Purchases last sorted 9 days ago"
};

/** True when `step` (from nextStep) is the action for the notice `notice` ('lock' | 'close' | 'sort'). */
export function barHasAction(step, notice) {
  return Boolean(step && (STEPS_FOR_NOTICE[notice] || []).includes(step.id));
}
