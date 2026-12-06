// The facts the next-step bar decides from, read from the app's data.
//
// Its own module because the pages need the same answer too: a notice at the top of a page
// only gives the reason when the bar already offers the action (one message per screen).

import * as state from '../state.js';
import * as purchases from '../purchases.js';
import { nextStep, barHasAction } from '../lib/nextstep.js';
import { dateKeyOf, monthLabel } from '../lib/months.js';

/** Everything nextStep needs, read from the app's data. The current month counts, not the one on screen. */
export function gatherFacts(now = new Date()) {
  const me = state.getDevice().me;
  if (!me) return null; // "whose phone is this" not chosen yet: Settings asks first
  const todayKey = dateKeyOf(now);
  const month = todayKey.slice(0, 7);
  const closeKey = state.monthToClose(todayKey);
  const setUp = state.monthIsSetUp(month);
  const { locked, status } = state.lockInfo(month);
  const pendingList = state.pendingExpenses(me);
  const checkins = state.checkinsFor(month);
  const last = checkins.length ? checkins[checkins.length - 1].date : null;
  const day = (key) => Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)));
  return {
    month,
    monthLabel: monthLabel(month),
    dayOfMonth: Number(todayKey.slice(8, 10)),
    close: closeKey ? { key: closeKey, label: monthLabel(closeKey), mine: state.closeInfo(closeKey).status[me] } : null,
    setUp,
    locked,
    lockMine: status[me],
    otherName: state.getSettings().names[me === 't' ? 'k' : 't'],
    deposit: setUp ? state.planFor(month).plan.deposit[me] : 0,
    transferDone: Boolean(state.getTransfersDone(month)[me]),
    toSort: purchases.toSort().length,
    pending: pendingList.reduce((a, e) => a + e.amount, 0),
    pendingCount: pendingList.length,
    sortOverdue: purchases.sortStatus(now).overdue,
    walletBudget: state.getMonth(month)?.walletBudget || 0,
    daysSinceCheckin: last ? Math.round((day(todayKey) - day(last)) / 86400000) : null,
  };
}

/** The step the bar shows right now: { step, month } or null. */
export function currentStep(now = new Date()) {
  const facts = gatherFacts(now);
  const step = facts && nextStep(facts);
  return step ? { step, month: facts.month } : null;
}

/**
 * True when the bar already offers the action for this notice ('lock' | 'close' | 'sort'),
 * so the notice should only say why. month: the month the notice is about (the bar is always
 * about the current month).
 */
export function barOffers(notice, month = null) {
  const cur = currentStep();
  if (!cur) return false;
  if (month && month !== cur.month && notice !== 'close') return false;
  return barHasAction(cur.step, notice);
}
