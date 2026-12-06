// "Copy & open Revolut": one tap copies the amount and opens the Revolut app (Android),
// and when the user comes back to this app it asks whether the money was moved.
// Used by the monthly transfer (Month), the withdrawal review popup (Purchases)
// and the next-step bar.

import { formatCents } from '../lib/money.js';
import { toast, REVOLUT_APP, isAndroid } from './dom.js';

/** Amount as Revolut accepts it when pasted: no thousands separator, dot for cents (1234.56). */
export const pasteAmount = (cents) => (cents / 100).toFixed(2);

/**
 * The button: a link to the Revolut app on Android (the link itself opens the app,
 * so it must be a real tap on an <a>), a plain "Copy" button elsewhere.
 * attrs: extra attributes, e.g. 'data-act="review-revolut" data-testid="…"'.
 */
export function revolutButtonHtml(cents, attrs = '', { cls = 'btn primary' } = {}) {
  return isAndroid()
    ? `<a class="${cls}" href="${REVOLUT_APP}" ${attrs}>Copy ${formatCents(cents)} & open Revolut</a>`
    : `<button type="button" class="${cls}" ${attrs}>Copy ${formatCents(cents)}</button>`;
}

/**
 * Call from the button's click. Copies the amount; then asks `question` with a `yes` button:
 * on Android when the user returns from Revolut, elsewhere at once (the laptop has no Revolut app).
 * isDone(): skip the question when it was marked meanwhile (e.g. on the other phone).
 */
export function copyAndAsk(cents, { question, yes, isDone = () => false, markDone }) {
  navigator.clipboard?.writeText(pasteAmount(cents)).catch(() => {});
  const ask = (prefix = '') => {
    if (isDone()) return;
    toast(`${prefix}${question}`, { label: yes, run: markDone }, 'sticky');
  };
  if (!isAndroid()) {
    ask(`Copied ${pasteAmount(cents)}. `);
    return;
  }
  const onBack = () => {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', onBack);
    ask();
  };
  // Wait until we have actually left for Revolut before listening for the way back.
  setTimeout(() => document.addEventListener('visibilitychange', onBack), 500);
}
