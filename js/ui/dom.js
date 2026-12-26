// Small DOM helpers shared by the screens.

import { getSettings } from '../state.js';

/** Make text safe to put inside HTML (names and notes are typed by people). */
export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Opens the Revolut app on Android: Revolut's app catches this web address
// (tested on our phone; its start screen can't be opened with an "intent:" link).
// Without the app installed it simply opens Revolut's website.
// Revolut has no public link that opens a transfer to a joint account or pocket
// with the amount filled in, so the app copies the amount instead.
export const REVOLUT_APP = 'https://www.revolut.com/app/';
export const isAndroid = () => /Android/i.test(navigator.userAgent);

/** Coloured initials badge for a payer: 't', 'k' or 'wallet'. */
export function payerBadge(payer) {
  const s = getSettings();
  const label = payer === 'wallet' ? 'W' : s.initials[payer] || '?';
  const title = payerName(payer);
  return `<span class="badge ${esc(payer)}" title="Paid by ${esc(title)}">${esc(label)}</span>`;
}

export function payerName(payer) {
  if (payer === 'wallet') return 'shared wallet';
  return getSettings().names[payer] || payer;
}

/** Options for the "who pays" choice in forms. */
export function payerOptions() {
  const s = getSettings();
  return [
    { value: 't', label: s.names.t },
    { value: 'k', label: s.names.k },
    { value: 'wallet', label: 'Wallet' },
  ];
}

/** Copy text. Returns whether it worked, so the app never says "Copied" while the clipboard still holds something older. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false; // not allowed, or no clipboard: the caller says so
  }
}

let toastTimer = null;
/**
 * Short message at the bottom; optional action button (e.g. Undo).
 * It stays long enough to read (longer messages stay longer).
 * ms: 'sticky' keeps it until OK is tapped, e.g. for import results.
 */
export function toast(message, action, ms = null) {
  const el = document.getElementById('toast');
  el.innerHTML = `<span>${esc(message)}</span>`;
  const hide = () => {
    clearTimeout(toastTimer);
    el.classList.remove('show');
  };
  const buttons = document.createElement('span');
  buttons.className = 'toast-buttons';
  if (action) {
    const btn = document.createElement('button');
    btn.textContent = action.label;
    btn.addEventListener('click', () => {
      hide();
      action.run();
    });
    buttons.appendChild(btn);
  }
  if (ms === 'sticky') {
    const ok = document.createElement('button');
    ok.textContent = 'OK';
    ok.dataset.act = 'toast-ok';
    ok.addEventListener('click', hide);
    buttons.appendChild(ok);
  }
  if (buttons.childElementCount) el.appendChild(buttons);
  el.classList.add('show');
  clearTimeout(toastTimer);
  if (ms === 'sticky') return;
  // About 15 characters a second, plus time to notice it.
  const readingTime = 1500 + message.length * 65;
  toastTimer = setTimeout(hide, Math.max(ms || 0, action ? 6000 : 2500, readingTime));
}

/**
 * A notice you can tap: the message, then what tapping does, with a › at the right.
 * href → a link (another page); act → a button handled by the screen. Plain information
 * stays a flat <div class="notice">, so the look tells the two apart.
 */
export function tapNotice({ text, action, href = null, act = null, data = {}, testid = '', kind = 'warn' }) {
  const attrs = Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')
    + (testid ? ` data-testid="${esc(testid)}"` : '');
  const inner = `<span class="notice-body"><span class="notice-text">${esc(text)}</span>`
    + `<span class="notice-action">${esc(action)}</span></span><span class="notice-go" aria-hidden="true">›</span>`;
  return href
    ? `<a class="notice notice-tap ${esc(kind)}" href="${esc(href)}"${attrs}>${inner}</a>`
    : `<button type="button" class="notice notice-tap ${esc(kind)}" data-act="${esc(act)}"${attrs}>${inner}</button>`;
}

/**
 * A notice that only gives the reason, when the next-step bar already offers the action
 * (one message per screen: the notice says why, the bar says what to do). Flat, not tappable.
 */
export function reasonNotice({ text, testid = '', kind = 'warn' }) {
  return `<div class="notice reason ${esc(kind)}" data-reason${testid ? ` data-testid="${esc(testid)}"` : ''}>${esc(text)}</div>`;
}

// ---------- foldable sections ----------

/** Which folds are open, by id (kept while a page redraws after each change). */
const openFolds = new Map();

/**
 * A card that folds: closed by default, its title and one short line (a total) always visible.
 * Uses <details>, so it opens with a tap, Enter or Space and needs no script of its own.
 * line: trusted HTML (formatted amounts); title is escaped.
 */
export function foldHtml(id, title, line, body, { open = false } = {}) {
  const isOpen = openFolds.has(id) ? openFolds.get(id) : open;
  return `<details class="card fold" data-fold="${esc(id)}" data-testid="fold-${esc(id)}" ${isOpen ? 'open' : ''}>
    <summary><span class="fold-title">${esc(title)}</span><span class="fold-line muted small">${line}</span></summary>
    <div class="fold-body">${body}</div>
  </details>`;
}

/** Remember when a fold is opened or closed (call after drawing a page with folds). */
export function bindFolds(root) {
  root.querySelectorAll('details[data-fold]').forEach((d) => {
    d.addEventListener('toggle', () => openFolds.set(d.dataset.fold, d.open));
  });
}
