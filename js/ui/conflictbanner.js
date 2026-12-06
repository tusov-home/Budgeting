// The "both changed it" banner under the header: the first change of mine that lost against
// the other person's, with what I can do about it (js/conflicts.js keeps the list).

import * as state from '../state.js';
import * as conflicts from '../conflicts.js';
import { conflictText } from '../lib/conflicts.js';
import { esc, toast } from './dom.js';
import { goToLockCard } from './lockrequest.js';

const banner = () => document.getElementById('conflict-banner');

/** Redraw the banner (main.js calls this with every render). */
export function renderConflictBanner() {
  const el = banner();
  const list = conflicts.list();
  if (!list.length) {
    el.hidden = true;
    el.innerHTML = '';
    return;
  }
  const c = list[0];
  const me = state.getDevice().me;
  const names = state.getSettings().names;
  const text = conflictText(c, names, names[me === 't' ? 'k' : 't']);
  const more = list.length > 1 ? ` <span class="banner-count">(1 of ${list.length})</span>` : '';
  // Their change was kept; "Use mine" puts mine back (Undo works too). An approval needs a fresh look.
  const fix = c.kind === 'approval'
    ? `<button class="link-btn" data-conflict="review">${c.close ? 'Go to the close-down' : 'Review the budget'}</button>`
    : '<button class="link-btn" data-conflict="mine" title="Put your version back">Use mine</button>';
  el.innerHTML = `<span data-testid="conflict-text">${esc(text)}</span>${more}
    <span class="banner-actions">${fix}<button class="link-btn" data-conflict="ok">OK, keep it</button></span>`;
  el.hidden = false;
}

/** Once at start. ctx.setMonth: main.js's month switch (for "Review the budget"). */
export function installConflictBanner({ setMonth }) {
  banner().addEventListener('click', (e) => {
    const act = e.target.closest('[data-conflict]')?.dataset.conflict;
    const c = act && conflicts.list()[0];
    if (!c) return;
    if (act === 'mine') {
      conflicts.useMine(c);
      toast('Your version is back and goes to the other phone with the next sync', { label: 'Undo', run: state.undo });
      return;
    }
    conflicts.dismiss();
    if (act === 'review') {
      // After the redraw that dismissing causes, so the highlight isn't drawn over.
      setTimeout(() => {
        setMonth(c.month);
        if (c.close) location.hash = 'wallet';
        else goToLockCard();
      }, 0);
    }
  });
}
