// One reusable form dialog. Screens describe the fields; this module
// builds the form, validates it and returns the values.
//
//   const values = await openForm({
//     title: 'Add purchase',
//     fields: [{ name: 'amount', label: 'Amount', type: 'money', required: true }],
//   });
//   // values is null when cancelled, or { amount: 1230 } (cents)
//
// Field types: text, money, date, number, choice (segmented buttons), checkbox.
// The native <dialog> element gives us focus trapping and Esc-to-close.

import { esc } from './dom.js';
import { parseCents, centsToInput } from '../lib/money.js';

const dialog = () => document.getElementById('form-dialog');

// ---------- drafts (mobile.md §4: interruptions) ----------
// Android may close the app in the background (a phone call, the camera). What was typed into
// an open form is kept on this phone ("hb.draft", one form, 7 days) and filled in again the next
// time the same form opens. Saving, cancelling or closing the form deletes it.
const DRAFT_KEY = 'hb.draft';
const DRAFT_DAYS = 7;
const TYPED = new Set(['text', 'money', 'number', 'date', 'textarea']);

function readDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY));
    if (!d || Date.now() - Date.parse(d.at) > DRAFT_DAYS * 86400000) return null;
    return d;
  } catch {
    return null;
  }
}

/** The kept draft, if any: { title, at } (for the hint at start-up). */
export function pendingDraft() {
  const d = readDraft();
  return d ? { title: d.title, at: d.at } : null;
}

export function discardDraft() {
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
}

/** The same form = same title and same starting values (so an edit of another record never gets it). */
function draftIdentity(title, fields) {
  return `${title}|${fields.map((f) => `${f.name}=${JSON.stringify(f.value ?? null)}`).join(',')}`;
}

function rawValues(form, fields) {
  const raw = {};
  for (const f of fields) {
    if (f.type === 'choice') raw[f.name] = form.querySelector(`input[name="${f.name}"]:checked`)?.value ?? null;
    else if (f.type === 'checkbox') raw[f.name] = form.querySelector(`input[name="${f.name}"]`)?.checked ?? false;
    else raw[f.name] = form.querySelector(`[name="${f.name}"]`)?.value ?? '';
  }
  return raw;
}

function fillRaw(form, fields, raw) {
  for (const f of fields) {
    if (!(f.name in raw)) continue;
    const v = raw[f.name];
    if (f.type === 'choice') {
      const input = form.querySelector(`input[name="${f.name}"][value="${CSS.escape(String(v))}"]`);
      if (input) input.checked = true;
    } else if (f.type === 'checkbox') {
      const input = form.querySelector(`input[name="${f.name}"]`);
      if (input) input.checked = Boolean(v);
    } else {
      const input = form.querySelector(`[name="${f.name}"]`);
      if (input) input.value = v;
    }
  }
}

export function isFormOpen() {
  return dialog().open;
}

/**
 * In-app question, only where Undo cannot bring things back (never the browser's confirm()).
 * Resolves true when the user chose `yes`.
 */
export async function ask({ title, text, yes, no = 'Cancel', danger = false }) {
  const result = await openForm({
    title,
    fields: [],
    introHtml: `<p>${esc(text)}</p>`,
    submitLabel: yes,
    cancelLabel: no,
    submitClass: danger ? 'danger' : 'primary',
  });
  return result !== null;
}

// submitPrimary: false when another button in extraHtml is the main (green) one.
// introHtml goes above the fields, extraHtml below them.
// validate(values): optional check before closing; return a message to keep the form open and show it.
// cancelLabel / submitClass: for questions, buttons that say what happens ("Keep data" / "Forget this phone").
// primaryHtml: own main button(s) instead of the submit button, e.g. a link that opens Revolut.
// Any element with data-finish="name" (in primaryHtml or extraHtml) closes the form with { __action: 'name' };
// a link keeps doing what links do (opening the app), the form just closes too.
export function openForm({ title, fields, submitLabel = 'Save', cancelLabel = 'Cancel', submitClass = null, primaryHtml = null, deleteLabel = null, extraHtml = '', introHtml = '', submitPrimary = true, validate = null }) {
  const dlg = dialog();
  dlg.innerHTML = `
    <form method="dialog" novalidate>
      <h2 id="form-dialog-title" tabindex="-1">${esc(title)}</h2>
      ${introHtml}
      ${fields.map(fieldHtml).join('')}
      ${extraHtml}
      <p class="form-error" aria-live="polite"></p>
      <div class="dialog-actions">
        ${deleteLabel ? `<button type="button" class="btn danger" data-act="delete">${esc(deleteLabel)}</button><span class="spacer"></span>` : ''}
        <button type="button" class="btn" data-act="cancel">${esc(cancelLabel)} <kbd>Esc</kbd></button>
        ${primaryHtml ?? `<button type="submit" class="btn ${submitClass || (submitPrimary ? 'primary' : '')}">${esc(submitLabel)}</button>`}
      </div>
    </form>`;

  const form = dlg.querySelector('form');
  const errorEl = dlg.querySelector('.form-error');

  // Draft: only for forms with something typed (not for yes/no questions).
  const keepsDraft = fields.some((f) => TYPED.has(f.type));
  const identity = draftIdentity(title, fields);
  if (keepsDraft) {
    const draft = readDraft();
    if (draft && draft.key === identity) {
      fillRaw(form, fields, draft.raw);
      const note = document.createElement('p');
      note.className = 'draft-note';
      note.dataset.testid = 'draft-note';
      note.innerHTML = 'Filled in what you typed before the app closed. <button type="button" class="link-btn" data-act="discard-draft">Start empty</button>';
      form.querySelector('h2').after(note);
      note.querySelector('button').addEventListener('click', () => {
        discardDraft();
        for (const f of fields) {
          const input = form.querySelector(`[name="${f.name}"]`);
          if (input && TYPED.has(f.type)) input.value = f.type === 'money' ? (f.value != null ? centsToInput(f.value) : '') : (f.value ?? '');
        }
        note.remove();
      });
    }
    const save = () => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ key: identity, title, at: new Date().toISOString(), raw: rawValues(form, fields) }));
      } catch { /* storage full: no draft */ }
    };
    form.addEventListener('input', save);
    form.addEventListener('change', save);
  }

  // Remember where focus was, to give it back when the form closes.
  const opener = document.activeElement;

  return new Promise((resolve) => {
    let done = false;
    const cleanups = [];
    const finish = (result) => {
      if (done) return;
      done = true;
      // Saved, cancelled or closed on purpose: the draft has done its job.
      if (keepsDraft && readDraft()?.key === identity) discardDraft();
      cleanups.forEach((undo) => undo());
      if (dlg.open) dlg.close();
      // Without this, focus can stay on an input inside the closed dialog,
      // and keyboard shortcuts would think you are still typing.
      if (dlg.contains(document.activeElement)) document.activeElement.blur();
      if (opener && opener.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
      resolve(result);
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const { values, error } = readValues(form, fields);
      const problem = error || (validate && validate(values));
      if (problem) {
        errorEl.textContent = problem;
        return;
      }
      finish(values);
    });
    dlg.querySelector('[data-act="cancel"]').addEventListener('click', () => finish(null));
    dlg.querySelectorAll('[data-finish]').forEach((el) => {
      el.addEventListener('click', () => finish({ __action: el.dataset.finish }));
    });
    const del = dlg.querySelector('[data-act="delete"]');
    if (del) del.addEventListener('click', () => finish({ __delete: true }));
    // The "close" event arrives a moment after closing. When one form opens right after
    // another, the old form's close must not shut the new one: only react while closed.
    const onClose = () => { if (!dlg.open) finish(null); };
    // Esc / Back fire "cancel" right away (before "close"), so this form is finished before any next one opens.
    const onCancel = () => finish(null);
    dlg.addEventListener('cancel', onCancel);
    cleanups.push(() => dlg.removeEventListener('cancel', onCancel));
    dlg.addEventListener('close', onClose);
    cleanups.push(() => dlg.removeEventListener('close', onClose));

    applyShowIf(form, fields);
    form.addEventListener('change', () => applyShowIf(form, fields));

    // Whichever field gets focus, keep it visible above the keyboard.
    form.addEventListener('focusin', (e) => keepVisible(e.target));
    if (window.visualViewport) {
      const onResize = () => keepVisible(document.activeElement);
      window.visualViewport.addEventListener('resize', onResize);
      cleanups.push(() => window.visualViewport.removeEventListener('resize', onResize));
    }

    // A thin line above the pinned buttons only when the form is scrollable.
    const markScrolling = () => dlg.classList.toggle('is-scrolling', dlg.scrollHeight > dlg.clientHeight + 1);
    dlg.addEventListener('scroll', markScrolling, { passive: true });
    window.visualViewport?.addEventListener('resize', markScrolling);
    cleanups.push(() => window.visualViewport?.removeEventListener('resize', markScrolling));
    cleanups.push(() => dlg.removeEventListener('scroll', markScrolling));

    dlg.showModal();
    markScrolling();
    const first = form.querySelector('[autofocus]') || form.querySelector('input:not([type="radio"]), input[type="radio"]:checked');
    if (first) {
      first.focus();
      if (first.select && first.type !== 'date') first.select();
    } else {
      // A question with no fields: focus the heading, so a screen reader reads it
      // and Enter doesn't press a button by accident.
      dlg.querySelector('#form-dialog-title').focus();
    }
  });
}

/** Scroll a field into view inside the dialog (e.g. after the keyboard opened). */
function keepVisible(el) {
  if (!el || !dialog().contains(el) || el.tagName === 'BUTTON') return;
  // Wait a moment: the keyboard animates in and the visible area shrinks.
  setTimeout(() => el.scrollIntoView({ block: 'nearest', inline: 'nearest' }), 250);
}

// Fields with showIf: { field: 'kind', value: 'oneoff' } only show when that choice is picked.
// A list of conditions shows the field only when all of them hold; a list of values matches any.
function applyShowIf(form, fields) {
  for (const f of fields) {
    if (!f.showIf) continue;
    const conditions = Array.isArray(f.showIf) ? f.showIf : [f.showIf];
    const visible = conditions.every((c) => {
      const checked = form.querySelector(`input[name="${c.field}"]:checked`);
      // value can be a list: the field shows when any of them is picked.
      const wanted = Array.isArray(c.value) ? c.value.map(String) : [String(c.value)];
      return checked && wanted.includes(checked.value);
    });
    form.querySelector(`[data-field="${f.name}"]`).hidden = !visible;
  }
}

function fieldHtml(f) {
  return fieldInner(f).replace('<div class="field"', `<div class="field" data-field="${f.name}"`);
}

function fieldInner(f) {
  const id = `f-${f.name}`;
  const hint = f.hint ? `<div class="hint">${esc(f.hint)}</div>` : '';
  const auto = f.autofocus ? 'autofocus' : '';
  switch (f.type) {
    case 'money':
      return `<div class="field"><label for="${id}">${esc(f.label)}</label>
        <input id="${id}" name="${f.name}" class="money" inputmode="decimal" autocomplete="off"
          placeholder="0,00" value="${esc(f.value == null ? '' : centsToInput(f.value))}" ${auto}>${hint}</div>`;
    case 'date':
      return `<div class="field"><label for="${id}">${esc(f.label)}</label>
        <input id="${id}" name="${f.name}" type="date" value="${esc(f.value || '')}" ${auto}>${hint}</div>`;
    case 'month':
      return `<div class="field"><label for="${id}">${esc(f.label)}</label>
        <input id="${id}" name="${f.name}" type="month" value="${esc(f.value || '')}" ${auto}>${hint}</div>`;
    case 'number':
      return `<div class="field"><label for="${id}">${esc(f.label)}</label>
        <input id="${id}" name="${f.name}" type="number" inputmode="numeric" min="${f.min ?? ''}" max="${f.max ?? ''}"
          value="${esc(f.value ?? '')}" ${auto}>${hint}</div>`;
    case 'choice':
      return `<div class="field" role="radiogroup" aria-labelledby="${id}-l"><div class="label" id="${id}-l">${esc(f.label)}</div>
        <div class="seg">${f.options.map((o, i) => `
          <input type="radio" id="${id}-${i}" name="${f.name}" value="${esc(o.value)}" ${String(o.value) === String(f.value) ? 'checked' : ''}>
          <label for="${id}-${i}">${esc(o.label)}</label>`).join('')}
        </div>${hint}</div>`;
    case 'select':
      return `<div class="field"><label for="${id}">${esc(f.label)}</label>
        <select id="${id}" name="${f.name}" ${auto}>${f.options.map((o) => `
          <option value="${esc(o.value)}" ${String(o.value) === String(f.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
        </select>${hint}</div>`;
    case 'checkbox':
      return `<div class="field"><label class="check-field"><input type="checkbox" class="check" name="${f.name}" ${f.value ? 'checked' : ''}> ${esc(f.label)}</label>${hint}</div>`;
    default:
      return `<div class="field"><label for="${id}">${esc(f.label)}</label>
        <input id="${id}" name="${f.name}" type="${f.inputType || 'text'}" autocomplete="off"
          value="${esc(f.value || '')}" placeholder="${esc(f.placeholder || '')}" ${auto}>${hint}</div>`;
  }
}

function readValues(form, fields) {
  const values = {};
  for (const f of fields) {
    let v;
    if (f.type === 'choice') {
      const checked = form.querySelector(`input[name="${f.name}"]:checked`);
      v = checked ? checked.value : null;
      if (v !== null && typeof f.options[0].value === 'number') v = Number(v);
    } else if (f.type === 'checkbox') {
      v = form.querySelector(`input[name="${f.name}"]`).checked;
    } else {
      const raw = form.querySelector(`[name="${f.name}"]`).value.trim();
      if (f.type === 'money') {
        v = raw === '' ? null : parseCents(raw);
        if (raw !== '' && v === null) return { error: `${f.label}: please enter a number, e.g. 12,50` };
        if (v !== null && v < 0 && !f.allowNegative) return { error: `${f.label} cannot be negative.` };
      } else if (f.type === 'number') {
        v = raw === '' ? null : Number(raw);
        if (v !== null && (!Number.isFinite(v) || (f.min != null && v < f.min))) {
          return { error: `${f.label}: please enter a number of at least ${f.min}.` };
        }
      } else {
        v = raw;
      }
    }
    if (f.required && f.type === 'checkbox' && !v) return { error: `Please tick: ${f.label}.` };
    if (f.required && (v === null || v === '')) return { error: `${f.label} is needed.` };
    values[f.name] = v;
  }
  return { values };
}
