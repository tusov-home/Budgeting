// The "For the tax return" fields, shared by the purchase, big cost and tax item forms.

import * as state from '../state.js';
import { TAX_KINDS } from '../lib/tax.js';

const S35A = ['services', 'craft'];
// Short labels so the four choices fit side by side on a phone.
const SHORT = { services: 'Services', craft: 'Craftsmen', work: 'Work item' };

/** Form fields for a tax mark (see lib/tax.js). `withNone` adds "No" (not for tax). */
export function taxFields(tax, { withNone = true } = {}) {
  const names = state.getSettings().names;
  return [
    { name: 'taxKind', label: 'For the tax return', type: 'choice', value: tax?.kind || (withNone ? 'none' : 'services'),
      options: [
        ...(withNone ? [{ value: 'none', label: 'No' }] : []),
        ...TAX_KINDS.map((k) => ({ value: k.id, label: SHORT[k.id] })),
      ],
      hint: 'Services = household services: cleaning, garden, pet sitting at home. Craftsmen: repairs and work in the flat. Work item: something for your job.' },
    { name: 'taxLabor', label: 'Labour part (work, travel, machines)', type: 'money', value: tax?.labor ?? null,
      showIf: { field: 'taxKind', value: S35A },
      hint: 'From the invoice; materials don\'t count. Household services: leave empty if the whole invoice is work.' },
    { name: 'taxPart', label: 'Amount that counts (optional)', type: 'money', value: tax?.part ?? null,
      showIf: { field: 'taxKind', value: 'work' },
      hint: 'Leave empty if the whole purchase is the work item. Otherwise e.g. only the monitor in a bigger order.' },
    { name: 'taxPerson', label: 'Whose work item', type: 'choice', value: tax?.person || state.getDevice().me,
      showIf: { field: 'taxKind', value: 'work' },
      options: [{ value: 't', label: names.t }, { value: 'k', label: names.k }] },
    { name: 'taxInvoice', label: 'Invoice saved', type: 'checkbox', value: Boolean(tax?.invoice),
      showIf: { field: 'taxKind', value: S35A } },
    { name: 'taxCash', label: 'Paid in cash', type: 'checkbox', value: Boolean(tax?.cash),
      showIf: { field: 'taxKind', value: S35A },
      hint: 'Cash isn\'t accepted for these: pay by bank transfer to the company\'s account.' },
    { name: 'taxNote', label: 'Where is the invoice? (optional)', type: 'text', value: tax?.note || '',
      showIf: { field: 'taxKind', value: TAX_KINDS.map((k) => k.id) }, placeholder: 'e.g. Drive / Steuer 2026' },
  ];
}

/** The tax mark from the form values, or null for "No". */
export function readTax(v) {
  if (!v.taxKind || v.taxKind === 'none') return null;
  const tax = { kind: v.taxKind };
  if (S35A.includes(v.taxKind)) {
    if (v.taxLabor !== null && v.taxLabor !== undefined) tax.labor = v.taxLabor;
    tax.invoice = Boolean(v.taxInvoice);
    tax.cash = Boolean(v.taxCash);
  }
  if (v.taxKind === 'work') {
    tax.person = v.taxPerson;
    if (v.taxPart !== null && v.taxPart !== undefined) tax.part = v.taxPart;
  }
  if (v.taxNote && v.taxNote.trim()) tax.note = v.taxNote.trim();
  return tax;
}
