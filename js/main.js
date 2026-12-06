// Starts the app and wires the modules together. Little logic of its own.

import * as state from './state.js';
import * as sync from './sync.js';
import { requestPersistence, loadSeenVersion, saveSeenVersion } from './storage.js';
import { APP_VERSION, WHATS_NEW } from './version.js';
import { setAmountsHidden } from './lib/money.js';
import { conflictText } from './lib/conflicts.js';

window.HB_VERSION = APP_VERSION; // for the error log (js/errors.js)
import { isNewerVersion } from './lib/versions.js';
import { monthKeyOf, dateKeyOf, addMonths, monthLabel } from './lib/months.js';
import { toast, esc } from './ui/dom.js';
import { openForm, isFormOpen, pendingDraft, discardDraft } from './ui/form.js';
import { installShortcuts, SHORTCUTS } from './ui/shortcuts.js';
import * as walletView from './ui/wallet.js';
import * as monthView from './ui/month.js';
import * as bigView from './ui/bigcosts.js';
import * as settingsView from './ui/settings.js';
import * as purchasesView from './ui/purchases.js';
import * as rentalsView from './ui/rentals/index.js';
import * as taxView from './ui/tax.js';
import * as rentalsStore from './rentals/store.js';
import * as rentalsSync from './rentals/sync.js';
import { toSort, sortStatus } from './purchases.js';
import { installSwipe } from './ui/swipe.js';
import { installHaptics } from './ui/haptics.js';
import { renderNextBar, installNextBar, run as runNextStep } from './ui/nextbar.js';
import { goToLockCard } from './ui/lockrequest.js';
import { installKeyboardMode } from './ui/keyboard.js';

// Order = the monthly routine = tab order = swipe order = keys 1–6.
const VIEWS = { month: monthView, wallet: walletView, buys: purchasesView, big: bigView, rentals: rentalsView, settings: settingsView, tax: taxView };
// Pages without a tab (opened from another screen); the tab of their parent stays highlighted.
const SUB_PAGES = { tax: 'buys' };

/** The screens this device shows: Rentals only on Tõnis's devices. */
function visibleViews() {
  const rentals = rentalsView.isVisibleFor(state.getDevice().me);
  return Object.keys(VIEWS).filter((v) => !SUB_PAGES[v] && (v !== 'rentals' || rentals));
}

const main = document.getElementById('main');
let currentMonth = monthKeyOf(new Date());

function currentView() {
  const name = location.hash.replace('#', '');
  return visibleViews().includes(name) || SUB_PAGES[name] ? name : startView();
}

/** Where to start when no screen is chosen: Month until this month is locked, then Wallet. */
function startView() {
  return state.isLocked(monthKeyOf(new Date())) ? 'wallet' : 'month';
}

function ctx() {
  return { month: currentMonth, todayKey: dateKeyOf(new Date()), setMonth };
}

// ---------- rendering ----------

let pendingRender = false;

function render() {
  // Don't redraw under someone who is typing in a field on the page;
  // redraw as soon as they leave the field instead.
  const active = document.activeElement;
  if (active && main.contains(active) && (active.tagName === 'INPUT') && active.type !== 'checkbox' && active.type !== 'radio') {
    pendingRender = true;
    return;
  }
  pendingRender = false;

  // Hide amounts (this device's choice) applies to everything drawn below.
  const hide = Boolean(state.getDevice().hideAmounts);
  setAmountsHidden(hide);
  document.documentElement.classList.toggle('hide-amounts', hide);
  renderConflict();

  const view = currentView();
  const shown = visibleViews();
  document.getElementById('month-title').textContent = monthLabel(currentMonth);
  document.querySelectorAll('.tabs a').forEach((a) => {
    const i = shown.indexOf(a.dataset.view);
    a.hidden = i === -1;
    // Tooltip with the tab's key; the label is the link's own text (without icon and badge).
    a.dataset.label ??= [...a.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    a.title = `${a.dataset.label} (${i + 1})`;
    if (a.dataset.view === (SUB_PAGES[view] || view)) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.querySelector('.tabs').classList.toggle('six', shown.length === 6);
  // Month navigation means nothing on Settings and Rentals (Rentals has its own year).
  document.querySelector('.month-nav').style.visibility = view === 'settings' || view === 'rentals' || view === 'tax' ? 'hidden' : 'visible';
  if (shown.includes('rentals')) {
    rentalsSync.startAutoSync(); // only does something once, and only syncs when set up
    const rentWaiting = rentalsStore.getUnsorted().length;
    const rentBadge = document.getElementById('rent-badge');
    rentBadge.hidden = rentWaiting === 0;
    rentBadge.textContent = rentWaiting > 99 ? '99+' : String(rentWaiting);
  }

  // Badge on the Purchases tab: how many imported purchases still need sorting.
  // Or "!" when sorting is overdue (last full sort more than a week ago).
  const waiting = toSort().length;
  const overdue = sortStatus().overdue;
  const badge = document.getElementById('buys-badge');
  badge.hidden = waiting === 0 && !overdue;
  badge.textContent = waiting ? (waiting > 99 ? '99+' : String(waiting)) : '!';

  VIEWS[view].render(main, ctx());
  renderNextBar(ctx());
  renderSyncChip(sync.getStatus());
}

main.addEventListener('focusout', () => {
  if (pendingRender) setTimeout(render, 0);
});

function setMonth(key) {
  currentMonth = key;
  render();
}

// ---------- "both changed it" ----------

/** The first change of mine that lost against the other person's, with what I can do about it. */
function renderConflict() {
  const el = document.getElementById('conflict-banner');
  const list = state.getConflicts();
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
    : `<button class="link-btn" data-conflict="mine" title="Put your version back">Use mine</button>`;
  el.innerHTML = `<span data-testid="conflict-text">${esc(text)}</span>${more}
    <span class="banner-actions">${fix}<button class="link-btn" data-conflict="ok">OK, keep it</button></span>`;
  el.hidden = false;
}

document.getElementById('conflict-banner').addEventListener('click', (e) => {
  const act = e.target.closest('[data-conflict]')?.dataset.conflict;
  if (!act) return;
  const c = state.getConflicts()[0];
  if (!c) return;
  if (act === 'mine') {
    state.keepMine(c);
    toast('Your version is back and goes to the other phone with the next sync', { label: 'Undo', run: state.undo });
    return;
  }
  state.dismissConflict();
  if (act === 'review') {
    // After the redraw that dismissing causes, so the highlight isn't drawn over.
    setTimeout(() => {
      setMonth(c.month);
      if (c.close) location.hash = 'wallet';
      else goToLockCard();
    }, 0);
  }
});

// ---------- what's new ----------

/** Once after an update: one line about what changed. A new phone (no data yet) just remembers the version. */
function showWhatsNew() {
  const seen = loadSeenVersion();
  const el = document.getElementById('whatsnew-banner');
  const hasData = Object.keys(state.allRecords()).length > 0;
  if (seen === APP_VERSION || !WHATS_NEW || (!seen && !hasData) || (seen && !isNewerVersion(APP_VERSION, seen))) {
    saveSeenVersion(APP_VERSION);
    return;
  }
  el.innerHTML = `<span data-testid="whatsnew"><b>New in ${esc(APP_VERSION)}:</b> ${esc(WHATS_NEW)}</span>
    <span class="banner-actions"><button class="link-btn" data-act="whatsnew-ok">OK</button><a class="link-btn" href="https://github.com/tusov-home/Budgeting/blob/main/CHANGELOG.md" target="_blank" rel="noopener">All changes</a></span>`;
  el.hidden = false;
  el.querySelector('[data-act="whatsnew-ok"]').addEventListener('click', () => {
    saveSeenVersion(APP_VERSION);
    el.hidden = true;
  });
}

// ---------- sync status chip ----------

/**
 * Sync status: shown as a chip (with the version) on the Wallet page.
 * On other screens it only appears, as an orange line under the header, when something is wrong.
 */
function renderSyncChip(status) {
  const pending = state.pendingCount();
  let text;
  switch (status.kind) {
    case 'off': text = 'Not synced'; break;
    case 'syncing': text = 'Syncing…'; break;
    case 'offline': text = pending ? `Offline · ${pending} waiting` : 'Offline'; break;
    case 'error': text = 'Sync failed'; break;
    case 'ok': text = status.at ? `Synced ${new Date(status.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : 'Synced'; break;
    default: text = sync.isConfigured() ? 'Sync' : 'Not synced';
  }
  const kind = sync.isConfigured() ? status.kind : 'off';
  const title = status.kind === 'error' ? `Sync failed: ${status.message} (Ctrl+S to retry)` : 'Sync now (Ctrl+S)';

  const chip = document.getElementById('sync-chip');
  if (chip) {
    chip.querySelector('.sync-text').textContent = text;
    chip.dataset.kind = kind;
    chip.title = title;
  }

  const alert = document.getElementById('sync-alert');
  const problem = sync.isConfigured() && (status.kind === 'error' || (status.kind === 'offline' && pending > 0));
  alert.hidden = !problem || Boolean(chip);
  alert.textContent = status.kind === 'error' ? 'Sync failed. Tap to retry' : `Offline · ${pending} change${pending === 1 ? '' : 's'} waiting to sync`;
  alert.title = title;
}

// ---------- actions (used by buttons and shortcuts) ----------

function showHelp() {
  openForm({
    title: 'Keyboard shortcuts',
    fields: [],
    submitLabel: 'Close',
    extraHtml: `<dl class="shortcut-list">${SHORTCUTS.map((sc) =>
      `<dt>${sc.keys.map((k) => `<kbd>${esc(k)}</kbd>`).join(' ')}</dt><dd>${esc(sc.label)}</dd>`).join('')}</dl>`,
  });
}

// On the Rentals screen, undo/redo and sync work on the private rentals data.
function doUndo() {
  const done = currentView() === 'rentals' ? rentalsStore.undo() : state.undo();
  toast(done ? 'Undone' : 'Nothing to undo');
}

function doRedo() {
  const done = currentView() === 'rentals' ? rentalsStore.redo() : state.redo();
  toast(done ? 'Redone' : 'Nothing to redo');
}

function doSync() {
  if (currentView() === 'rentals') {
    if (!rentalsSync.isConfigured()) toast('Private Sheet not set up yet (My money → Setup)');
    else rentalsSync.syncNow().then((ok) => toast(ok ? 'Synced (private Sheet)' : 'Sync failed, will retry'));
    return;
  }
  if (!sync.isConfigured()) {
    toast('Sync is not set up yet (Settings)');
    return;
  }
  sync.syncNow().then((ok) => toast(ok ? 'Synced' : 'Sync failed, will retry'));
}

const actions = {
  'view:wallet': () => { location.hash = 'wallet'; },
  'view:month': () => { location.hash = 'month'; },
  'view:big': () => { location.hash = 'big'; },
  'view:settings': () => { location.hash = 'settings'; },
  'view:buys': () => { location.hash = 'buys'; },
  import: () => {
    if (currentView() === 'rentals') return rentalsView.importAction(main, ctx());
    if (currentView() !== 'buys') location.hash = 'buys';
    setTimeout(purchasesView.openImport, 0);
  },
  prevMonth: () => setMonth(addMonths(currentMonth, -1)),
  nextMonth: () => setMonth(addMonths(currentMonth, 1)),
  today: () => setMonth(monthKeyOf(new Date())),
  checkin: () => walletView.checkIn(ctx()),
  topup: () => walletView.addTopup(ctx()),
  search: () => {
    if (!visibleViews().includes('rentals')) return; // Rentals (and its search) is only on Tõnis's devices
    if (currentView() !== 'rentals') location.hash = 'rentals';
    setTimeout(() => rentalsView.searchAction(main, ctx()), 0);
  },
  new: () => {
    if (currentView() === 'big') bigView.editSpread(ctx());
    else if (currentView() === 'rentals') rentalsView.newAction();
  },
  fixed: () => { location.hash = 'month'; monthView.editFixed(ctx()); },
  next: runNextStep,
  hide: () => {
    const on = !state.getDevice().hideAmounts;
    state.setDevice({ hideAmounts: on });
    toast(on ? 'Amounts hidden (H to show)' : 'Amounts shown');
  },
  help: showHelp,
  undo: doUndo,
  redo: doRedo,
  sync: doSync,
};
// Digit keys: the n-th visible tab.
for (let n = 1; n <= 6; n++) {
  actions[`tab:${n}`] = () => {
    const name = visibleViews()[n - 1];
    if (name) location.hash = name;
  };
}

// ---------- new version check ----------

async function checkForUpdate() {
  try {
    const res = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const { version } = await res.json();
    if (isNewerVersion(version, APP_VERSION)) document.getElementById('update-banner').hidden = false;
  } catch {
    // Offline: try again later.
  }
}

/**
 * Reload with the newest files: let the new service worker take over,
 * throw away saved copies, then reload.
 */
async function reloadFresh() {
  const btn = document.getElementById('reload-btn');
  btn.disabled = true;
  btn.textContent = 'Loading…';
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.update();
        if (reg.installing || reg.waiting) {
          // Wait (max 3 s) until the new service worker controls this page.
          await new Promise((resolve) => {
            navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true });
            setTimeout(resolve, 3000);
          });
        }
      }
    }
    if (window.caches) {
      for (const key of await caches.keys()) await caches.delete(key);
    }
  } catch {
    // Whatever happens, still reload.
  }
  location.reload();
}

// ---------- start ----------

document.getElementById('prev-month').addEventListener('click', actions.prevMonth);
document.getElementById('next-month').addEventListener('click', actions.nextMonth);
document.getElementById('month-title').addEventListener('click', actions.today);
document.getElementById('sync-alert').addEventListener('click', doSync);
// The chip is redrawn with the Wallet page, so listen on the page instead of the chip itself.
main.addEventListener('click', (e) => {
  if (e.target.closest('#sync-chip')) doSync();
});
document.getElementById('reload-btn').addEventListener('click', reloadFresh);

// Which way the next screen slides in ('left', 'right' or null).
let slideFrom = null;

window.addEventListener('hashchange', () => {
  render();
  if (slideFrom) {
    // A new screen starts at the top, standing still. This also stops any scrolling
    // that was still gliding from the swipe, so the next tap works at once.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    main.classList.remove('slide-from-left', 'slide-from-right');
    void main.offsetWidth; // restart the animation
    main.classList.add(`slide-from-${slideFrom}`);
    slideFrom = null;
  }
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
});

/** Go to the screen `step` places away in tab order (+1 = next, −1 = previous). */
function stepView(step) {
  const names = visibleViews();
  const here = names.indexOf(currentView());
  if (here === -1) return; // a page without a tab (Tax): no swiping away from it
  const i = here + step;
  if (i < 0 || i >= names.length) return; // already at the first/last screen
  slideFrom = step > 0 ? 'right' : 'left';
  location.hash = names[i];
}

function canStep(step) {
  const names = visibleViews();
  const here = names.indexOf(currentView());
  const i = here + step;
  return here !== -1 && i >= 0 && i < names.length;
}

// Listen on the whole document, so swiping also works on empty space below short pages.
installSwipe(document, {
  target: main,
  canGo: canStep,
  onLeft: () => stepView(1),
  onRight: () => stepView(-1),
});

let renderQueued = false;
state.subscribe(() => {
  // Several changes in one go (e.g. a sync) → one redraw.
  if (renderQueued) return;
  renderQueued = true;
  queueMicrotask(() => {
    renderQueued = false;
    if (!isFormOpen()) render();
    else pendingRender = true;
  });
  renderSyncChip(sync.getStatus());
  // Once there is data worth keeping, ask Chrome not to clear it.
  requestPersistence();
});
// Rentals data changes (edits, private sync) → redraw when that screen is shown.
rentalsStore.subscribe(() => {
  if (!isFormOpen()) render();
  else pendingRender = true;
});
document.getElementById('form-dialog').addEventListener('close', () => {
  if (pendingRender) render();
});

// Opened without a screen in the address (e.g. from the home screen icon): pick the right one.
if (!visibleViews().includes(location.hash.replace('#', '')) && !SUB_PAGES[location.hash.replace('#', '')]) {
  history.replaceState(null, '', `#${startView()}`);
}

sync.onStatus(renderSyncChip);
installShortcuts(actions);
installHaptics();
installNextBar();
installKeyboardMode();
render();
showWhatsNew();
// The app was closed while a form was open (mobile.md §4): say that what was typed is kept.
const draft = pendingDraft();
if (draft) {
  toast(`Your unfinished "${draft.title}" is kept. Open it again to continue.`, { label: 'Discard', run: discardDraft }, 'sticky');
}
renderSyncChip(sync.getStatus());
sync.startAutoSync();

checkForUpdate();
setInterval(checkForUpdate, 30 * 60 * 1000);

// Statements handed to the app by Android: "Share" → Household Budget
// (share target, parked by the service worker) or "Open with" → Household
// Budget (file handler, delivered through launchQueue).
async function takeSharedStatements() {
  const params = new URLSearchParams(location.search);
  if (!params.has('shared')) return;
  history.replaceState(null, '', location.pathname + '#buys');
  let texts = [];
  try {
    const cache = await caches.open('household-budget-shared');
    const key = new URL('shared-statements', location.href).href;
    const stored = await cache.match(key);
    if (stored) texts = await stored.json();
    await cache.delete(key);
  } catch { /* nothing parked */ }
  importShared(texts);
}

function importShared(texts) {
  location.hash = 'buys';
  if (!texts.length) {
    toast('No statement file arrived. Choose CSV as the format in Revolut and share the file.', undefined, 'sticky');
    return;
  }
  texts.forEach((t) => purchasesView.importText(t, ctx()));
}

takeSharedStatements();
if ('launchQueue' in window) {
  window.launchQueue.setConsumer(async (launch) => {
    if (!launch.files || !launch.files.length) return;
    const texts = [];
    for (const handle of launch.files) texts.push(await (await handle.getFile()).text());
    importShared(texts);
  });
}

// Service workers need a secure page: https (GitHub Pages) or localhost.
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
