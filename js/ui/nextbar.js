// The next-step bar: one line just above the bottom tabs, on every page, with the one next
// action of the household routines and a button that does it. So the next step is always
// in thumb reach and nobody has to scroll or look for it (skill §3b, mobile.md §6).
//
// js/lib/nextstep.js decides WHAT is next (pure, tested), js/ui/nextfacts.js gathers the facts;
// this module draws the bar and runs the action.

import * as purchases from '../purchases.js';
import { nextStep } from '../lib/nextstep.js';
import { gatherFacts } from './nextfacts.js';
import { esc, REVOLUT_APP, isAndroid } from './dom.js';
import { goToLockCard } from './lockrequest.js';
import { askTransferDone } from './month.js';
import { askWithdrawn, openImport } from './purchases.js';
import { checkIn } from './wallet.js';

const bar = () => document.getElementById('nextbar');
let current = null; // { step, month } shown now, for the button and the G shortcut
let ctxRef = null;

/**
 * The step's button. On Android the Revolut steps are a real link: the tap itself opens the Revolut app.
 * Used by the bar and by Home, which shows the step inside the page instead of the bar.
 */
export function nextButtonHtml(step, extraClass = '') {
  const money = step.amount != null;
  const label = money && !isAndroid() ? 'Copy amount' : step.action;
  return money && isAndroid()
    ? `<a class="btn primary nextbar-btn ${extraClass}" href="${REVOLUT_APP}" data-testid="nextbar-btn" data-step="${esc(step.id)}" title="Next step (G)">${esc(label)}</a>`
    : `<button type="button" class="btn primary nextbar-btn ${extraClass}" data-testid="nextbar-btn" data-step="${esc(step.id)}" title="Next step (G)">${esc(label)} <span aria-hidden="true">›</span></button>`;
}

/** Wire a step button drawn by nextButtonHtml (Home's own copy). */
export function bindNextButton(root) {
  root.querySelector('.nextbar-btn')?.addEventListener('click', run);
}

/**
 * Redraw the bar (main.js calls this with every render).
 * inPage: the page shows the step itself (Home), so the bar stays hidden; G still runs it.
 */
export function renderNextBar(ctx, { inPage = false } = {}) {
  ctxRef = ctx;
  const el = bar();
  const facts = gatherFacts();
  const step = facts && nextStep(facts);
  current = step ? { step, month: facts.month } : null;
  if (!step || inPage) {
    el.hidden = true;
    el.innerHTML = '';
    document.documentElement.style.setProperty('--nextbar-h', '0px');
    return;
  }
  el.innerHTML = `<div class="nextbar-inner" data-step="${esc(step.id)}">
      <span class="nextbar-text"><span class="nextbar-label">Next</span>${esc(step.text)}</span>
      ${nextButtonHtml(step)}
    </div>`;
  el.hidden = false;
  el.querySelector('.nextbar-btn').addEventListener('click', run);
  // Keep the page's last lines and the toasts clear of the bar.
  document.documentElement.style.setProperty('--nextbar-h', `${el.offsetHeight}px`);
}

/** Do the step shown in the bar (button tap or the G key). */
export function run() {
  if (!current) return;
  const { step, month } = current;
  const ctx = ctxRef;
  switch (step.id) {
    case 'close':
      ctx.setMonth(gatherFacts().close.key);
      location.hash = 'wallet';
      break;
    case 'setup':
      ctx.setMonth(month);
      location.hash = 'month';
      break;
    case 'approve':
      ctx.setMonth(month);
      goToLockCard();
      break;
    case 'transfer':
      askTransferDone(month, step.amount);
      break;
    case 'sort': {
      // Open the month of the newest purchase still to sort, at the list.
      const first = purchases.toSort()[0];
      if (first) ctx.setMonth(first.date.slice(0, 7));
      showOn('buys', '[data-choose]');
      break;
    }
    case 'withdraw':
      askWithdrawn();
      break;
    case 'import':
      showOn('buys');
      setTimeout(openImport, 0);
      break;
    case 'checkin':
      ctx.setMonth(month);
      location.hash = 'wallet';
      checkIn({ ...ctx, month }, null, { sorted: true }); // the bar offers it only when all is sorted
      break;
    default:
  }
}

/** Go to a page (if not there) and bring `selector` into view. */
function showOn(page, selector = null) {
  const scroll = () => {
    const target = selector && document.querySelector(selector);
    target?.closest('.card, li')?.scrollIntoView({ block: 'center' });
  };
  if (location.hash === `#${page}`) {
    scroll();
    return;
  }
  window.addEventListener('hashchange', () => requestAnimationFrame(scroll), { once: true });
  location.hash = page;
}

// The tab bar's height changes (labels wrap on narrow phones, safe area); the next-step bar sits on top of it.
export function installNextBar() {
  const tabs = document.querySelector('.tabs');
  const update = () => document.documentElement.style.setProperty('--tabs-h', `${tabs.offsetHeight}px`);
  new ResizeObserver(update).observe(tabs);
  new ResizeObserver(() => {
    const el = bar();
    document.documentElement.style.setProperty('--nextbar-h', el.hidden ? '0px' : `${el.offsetHeight}px`);
  }).observe(bar());
  update();
}
