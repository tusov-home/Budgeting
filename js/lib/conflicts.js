// Words for a "both changed it" message (pure, no DOM).
//
// js/lib/merge.js finds the conflicts; this file turns one into a sentence for the person
// whose change lost: what it was, their value and mine.

import { formatCents } from './money.js';
import { monthLabel, shortDateLabel } from './months.js';

const MONEY_FIELDS = ['amount', 'walletBudget', 'balance', 'carryOver'];

/** "Rent", "Kristiina's salary for December 2026", … */
function whatOf(rec, names) {
  const month = rec.month ? monthLabel(rec.month) : '';
  switch (rec.type) {
    case 'income': return `${names[rec.person] || 'the'}'s salary for ${month}`;
    case 'fixed': return `the fixed cost "${rec.name}" (${month})`;
    case 'month': return `the ${month} wallet budget`;
    case 'spread': return `the big cost "${rec.name}"`;
    case 'transfer': return `${names[rec.person] || 'the'}'s transfer for ${month}`;
    case 'checkin': return `the check-in on ${shortDateLabel(rec.date)}`;
    case 'topup': return `the money added on ${shortDateLabel(rec.date)}`;
    case 'expense': return `the purchase "${rec.description}"`;
    case 'settlement': return `the withdrawal on ${shortDateLabel(rec.date)}`;
    case 'settings': return 'the settings';
    default: return 'an entry';
  }
}

/** One version's value in a few words, looking at the first field that differs. */
function valueOf(rec, field) {
  if (rec.deleted) return 'deleted';
  if (MONEY_FIELDS.includes(field)) return rec[field] == null ? 'empty' : formatCents(rec[field]);
  if (field === 'done' || field === 'paid') return rec[field] ? 'ticked' : 'not ticked';
  if (field === 'deleted') return 'kept';
  const v = rec[field];
  if (v == null || v === '') return 'empty';
  if (typeof v === 'string' || typeof v === 'number') return `"${v}"`;
  return 'changed';
}

/**
 * c: { type, mine, theirs, fields } from findConflicts; names: { t, k }.
 * Returns { what, mine, theirs }, e.g. { what: 'the fixed cost "Rent" (December 2026)', mine: '500,00 €', theirs: '520,00 €' }.
 */
export function describeConflict(c, names) {
  // Prefer the field a person most likely meant: money first, then deleted, then the rest.
  const field = c.fields.find((f) => MONEY_FIELDS.includes(f)) || (c.fields.includes('deleted') ? 'deleted' : c.fields[0]);
  return {
    what: whatOf(c.theirs.deleted ? c.mine : c.theirs, names),
    mine: valueOf(c.mine, field),
    theirs: valueOf(c.theirs, field),
  };
}

/** The whole sentence for the banner. other: the other person's name. */
export function conflictText(c, names, other) {
  if (c.kind === 'approval') {
    return c.close
      ? `${other} changed ${monthLabel(c.month)} after you closed it down, so your close-down no longer counts. Check it and close it down again.`
      : `${other} changed the ${monthLabel(c.month)} budget after you approved it, so your approval no longer counts. Check it and approve again.`;
  }
  const d = describeConflict(c, names);
  if (c.theirs.deleted) return `${other} deleted ${d.what} while you changed it. It stays deleted.`;
  if (c.mine.deleted) return `${other} changed ${d.what} while you deleted it. It is back with ${other}'s ${d.theirs}.`;
  return `You and ${other} both changed ${d.what}. ${other}'s change was kept: ${d.theirs} (yours: ${d.mine}).`;
}
