// Household spending for the German tax return (joint return). Pure functions.
//
// A tax mark ("tax") on a common purchase, a big cost or a separate tax item:
//   { kind: 'services' | 'craft' | 'work', labor?: cents, person?: 't'|'k', invoice?: bool, cash?: bool, note?: text }
//   labor: the part that counts for §35a (work, travel, machines; not materials). Missing = the whole amount
//          for household services; for craftsmen it must be entered (else nothing is counted).
//   person: only for work items (Werbungskosten are per person, in each one's Anlage N).
//   part: only for work items: the amount that counts when it isn't the whole purchase
//         (e.g. one monitor in a bigger Amazon order, or only the work share of something used privately too).
//
// Which items count, and how much, is for you and your tax advisor to decide: this only adds them up.

export const TAX_KINDS = [
  {
    id: 'services', label: 'Household services', de: 'Haushaltsnahe Dienstleistungen (§ 35a Abs. 2 EStG)',
    elster: 'Main form (Hauptvordruck) → Steuerermäßigungen → haushaltsnahe Dienstleistungen',
    examples: 'cleaning, window cleaning, garden care, pet sitting at home; from the utility statement: caretaker, stairwell cleaning, winter service',
    rate: 0.2, maxCredit: 400000,
  },
  {
    id: 'craft', label: 'Craftsmen (labour part)', de: 'Handwerkerleistungen (§ 35a Abs. 3 EStG)',
    elster: 'Main form (Hauptvordruck) → Steuerermäßigungen → Handwerkerleistungen',
    examples: 'plumber, electrician, painter, appliance repair at home, chimney sweep; only labour, travel and machine costs',
    rate: 0.2, maxCredit: 120000,
  },
  {
    id: 'work', label: 'Work items', de: 'Werbungskosten (Anlage N, per person)',
    elster: 'Anlage N of the person → Werbungskosten (Arbeitsmittel)',
    examples: 'laptop, desk, office chair, headset, work books; only the part used for work',
    rate: 0, maxCredit: 0,
  },
];

export const taxKind = (id) => TAX_KINDS.find((k) => k.id === id) || null;

/** The amount that counts: the labour part for §35a; for work items the whole amount or the part given. */
export function eligibleOf(item) {
  if (item.kind === 'work') return Number.isFinite(item.part) ? Math.min(item.part, item.amount) : item.amount;
  if (Number.isFinite(item.labor)) return Math.min(item.labor, item.amount);
  return item.kind === 'services' ? item.amount : 0;
}

/** What to check before filing: [{ code, text }]. */
export function warningsFor(item) {
  const out = [];
  if (item.kind === 'services' || item.kind === 'craft') {
    if (item.cash) out.push({ code: 'cash', text: 'Paid in cash: the tax office doesn\'t accept cash for § 35a' });
    if (!item.invoice) out.push({ code: 'invoice', text: 'Invoice not marked as saved' });
    if (item.kind === 'craft' && !Number.isFinite(item.labor)) out.push({ code: 'labor', text: 'Labour part missing: not counted yet' });
  }
  if (item.kind === 'work' && !item.person) out.push({ code: 'person', text: 'Whose work item? Choose a person' });
  return out;
}

/** 'YYYY-MM' plus n months. */
function addMonths(key, n) {
  const [y, m] = key.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}

/**
 * All tax items of a year from the household data, as one list:
 * [{ id, source: 'expense'|'spread'|'taxitem', date, description, amount, kind, labor, person, invoice, cash, note }]
 * A recurring big cost counts each bill that falls in the year (until it was stopped).
 */
export function taxItems({ expenses = [], spreads = [], extra = [] }, year) {
  const y = String(year);
  const out = [];
  const from = (rec, source, date, description, amount, idSuffix = '') => ({
    id: rec.id + idSuffix, recId: rec.id, source, date, description, amount, ...rec.tax,
  });
  for (const e of expenses) {
    if (e.tax?.kind && e.date.startsWith(y)) out.push(from(e, 'expense', e.date, e.description, e.amount));
  }
  for (const s of spreads) {
    if (!s.tax?.kind || !s.start) continue;
    if (s.kind === 'periodic') {
      const step = Number(s.period) || 12;
      for (let k = 0, m = s.start; m <= `${y}-12` && k < 200; k++, m = addMonths(s.start, k * step)) {
        if (s.end && m > s.end) break;
        if (m.startsWith(y)) out.push(from(s, 'spread', `${m}-01`, s.name, s.amount, `@${m}`));
      }
    } else if (s.start.startsWith(y)) {
      out.push(from(s, 'spread', `${s.start}-01`, s.name, s.amount));
    }
  }
  for (const x of extra) {
    if (x.tax?.kind && String(x.year) === y) out.push(from(x, 'taxitem', x.date || `${y}-12-31`, x.description, x.amount));
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/**
 * Totals per kind: { services: { items, amount, eligible, credit, capped, warnings }, craft: {…},
 *   work: { …, byPerson: { t, k, none } } }. credit = 20 % of eligible, capped by law (estimate only).
 */
export function taxSummary(items) {
  const out = {};
  for (const k of TAX_KINDS) out[k.id] = { items: [], amount: 0, eligible: 0, credit: 0, capped: false, warnings: 0, byPerson: { t: 0, k: 0, none: 0 } };
  for (const it of items) {
    const s = out[it.kind];
    if (!s) continue;
    s.items.push(it);
    s.amount += it.amount;
    const el = eligibleOf(it);
    s.eligible += el;
    if (warningsFor(it).length) s.warnings++;
    if (it.kind === 'work') s.byPerson[it.person === 't' || it.person === 'k' ? it.person : 'none'] += el;
  }
  for (const k of TAX_KINDS) {
    const s = out[k.id];
    if (!k.rate) continue;
    const raw = Math.round(s.eligible * k.rate);
    s.credit = Math.min(raw, k.maxCredit);
    s.capped = raw > k.maxCredit;
  }
  return out;
}
