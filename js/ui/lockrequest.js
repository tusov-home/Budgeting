// "Kristiina approved the budget" / "… asks to unlock": shown at the top of the landing page
// (Month while unlocked, Wallet once locked), so a request from the other person is seen first.
// Tapping it goes to the lock card on Month and highlights it.

import * as state from '../state.js';
import { lockRequest } from '../lib/budget.js';
import { monthLabel } from '../lib/months.js';
import { tapNotice, reasonNotice } from './dom.js';
import { barOffers } from './nextfacts.js';

/** The request notice for this month, or '' when nobody is waiting for me. */
export function lockRequestHtml(month) {
  const me = state.getDevice().me;
  if (!me) return '';
  const { locked, status } = state.lockInfo(month);
  const kind = lockRequest({ locked, status, me });
  if (!kind) return '';
  const other = state.getSettings().names[me === 't' ? 'k' : 't'];
  const label = monthLabel(month);
  // The bar already says "Approve the … budget · Review": the notice only says why.
  if (kind === 'approve' && barOffers('lock', month)) {
    return reasonNotice({ text: `${other} approved the ${label} budget. It locks as soon as you approve too.`, testid: 'lock-request', kind: 'request' });
  }
  return kind === 'approve'
    ? tapNotice({ text: `${other} approved the ${label} budget.`, action: 'Check it and approve too', act: 'goto-lock', testid: 'lock-request', kind: 'request' })
    : tapNotice({ text: `${other} asks to unlock the ${label} budget.`, action: 'Agree, or keep it locked', act: 'goto-lock', testid: 'lock-request', kind: 'request' });
}

/**
 * The lock message for the top of a page: the other person's request if there is one, otherwise
 * (month not locked yet) where the approval stands. '' when locked with nothing to answer.
 * onMonth: the lock card is on this page, so the action doesn't say "on Month".
 * When the next-step bar already offers "Approve", the notice only gives the reason (no action).
 */
export function lockNoticeHtml(month, { onMonth = false } = {}) {
  const request = lockRequestHtml(month);
  if (request) return request;
  const { locked, status } = state.lockInfo(month);
  if (locked) return '';
  const me = state.getDevice().me;
  const other = me ? state.getSettings().names[me === 't' ? 'k' : 't'] : '';
  const label = monthLabel(month);
  const iApproved = me && status[me] === 'approved';
  if (!iApproved && barOffers('lock', month)) {
    const text = status[me] === 'stale'
      ? `The ${label} budget changed after you approved it, so it needs your approval again.`
      : `The ${label} budget isn't locked yet: deposits and the wallet budget can still change until you both approve it.`;
    return reasonNotice({ text, testid: 'lock-notice' });
  }
  return tapNotice(iApproved
    ? { text: `You approved the ${label} budget. Waiting for ${other}.`, action: 'See where it stands', act: 'goto-lock', testid: 'lock-notice' }
    : { text: `The budget for ${label} is not locked yet.`, action: onMonth ? 'Check it and approve it together' : 'Approve it together on Month', act: 'goto-lock', testid: 'lock-notice' });
}

/** Any [data-act="goto-lock"] on the page opens Month and brings the lock card into view. */
export function bindLockLinks(main) {
  main.querySelectorAll('[data-act="goto-lock"]').forEach((btn) => btn.addEventListener('click', goToLockCard));
}

/** Open Month (if needed), scroll to the lock card and highlight it. Also used by the next-step bar. */
export function goToLockCard() {
  if (location.hash === '#month') {
    showLockCard();
    return;
  }
  // main.js scrolls a new page to the top on hashchange; this listener runs after it.
  window.addEventListener('hashchange', () => requestAnimationFrame(showLockCard), { once: true });
  location.hash = 'month';
}

function showLockCard() {
  const card = document.querySelector('[data-testid="lock-card"]');
  if (!card) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  card.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  card.classList.remove('flash');
  void card.offsetWidth; // restart the highlight
  card.classList.add('flash');
}
