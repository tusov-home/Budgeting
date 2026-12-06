// "Kristiina approved the budget" / "… asks to unlock": shown at the top of the landing page
// (Month while unlocked, Wallet once locked), so a request from the other person is seen first.
// Tapping it goes to the lock card on Month and highlights it.

import * as state from '../state.js';
import { lockRequest } from '../lib/budget.js';
import { monthLabel } from '../lib/months.js';
import { tapNotice } from './dom.js';

/** The request notice for this month, or '' when nobody is waiting for me. */
export function lockRequestHtml(month) {
  const me = state.getDevice().me;
  if (!me) return '';
  const { locked, status } = state.lockInfo(month);
  const kind = lockRequest({ locked, status, me });
  if (!kind) return '';
  const other = state.getSettings().names[me === 't' ? 'k' : 't'];
  const label = monthLabel(month);
  return kind === 'approve'
    ? tapNotice({ text: `${other} approved the ${label} budget.`, action: 'Check it and approve too', act: 'goto-lock', testid: 'lock-request', kind: 'request' })
    : tapNotice({ text: `${other} asks to unlock the ${label} budget.`, action: 'Agree, or keep it locked', act: 'goto-lock', testid: 'lock-request', kind: 'request' });
}

/** Any [data-act="goto-lock"] on the page opens Month and brings the lock card into view. */
export function bindLockLinks(main) {
  main.querySelectorAll('[data-act="goto-lock"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (location.hash === '#month') {
        showLockCard();
        return;
      }
      // main.js scrolls a new page to the top on hashchange; this listener runs after it.
      window.addEventListener('hashchange', () => requestAnimationFrame(showLockCard), { once: true });
      location.hash = 'month';
    });
  });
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
