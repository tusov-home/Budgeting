// Unit tests for the pure logic in js/lib.
// Run with:  node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parseCents, formatCents, centsToInput } from '../js/lib/money.js';
import { addMonths, monthsBetween, daysInMonth, daysElapsed } from '../js/lib/months.js';
import { spreadSharesForMonth, monthPlan, spentSoFar, walletPace, walletStartBalance, lastBalance } from '../js/lib/budget.js';
import { mergeRecords } from '../js/lib/merge.js';
import { parseCsv, parseRevolut, merchantKey, parseDateTime, parseAmount, repairEncoding } from '../js/lib/revolut.js';
import { readFileSync } from 'node:fs';
import { walletSpent, budgetFingerprint, lockDecision } from '../js/lib/budget.js';

test('parseCents understands German and English number styles', () => {
  assert.equal(parseCents('12,30'), 1230);
  assert.equal(parseCents('12.30'), 1230);
  assert.equal(parseCents('1.234,56'), 123456);
  assert.equal(parseCents('1,234.56'), 123456);
  assert.equal(parseCents('950'), 95000);
  assert.equal(parseCents(' 7,5 € '), 750);
  assert.equal(parseCents('-5'), -500);
  assert.equal(parseCents('abc'), null);
  assert.equal(parseCents(''), null);
});

test('formatting', () => {
  assert.equal(formatCents(123456).replace(/\s/g, ' '), '1.234,56 €');
  assert.equal(centsToInput(1230), '12,30');
});

test('month helpers', () => {
  assert.equal(addMonths('2026-10', 3), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(monthsBetween('2026-10', '2027-01'), 3);
  assert.equal(daysInMonth('2026-02'), 28);
  assert.equal(daysInMonth('2028-02'), 29);
  assert.equal(daysElapsed('2026-10', '2026-10-31'), 31);
  assert.equal(daysElapsed('2026-10', '2026-10-03'), 3);
  assert.equal(daysElapsed('2026-09', '2026-10-03'), 30);
  assert.equal(daysElapsed('2026-11', '2026-10-03'), 0);
});

test('one-off big cost is spread exactly, remainder in last month', () => {
  const spreads = [{ id: 'a', name: 'Washer', kind: 'oneoff', amount: 10000, months: 3, start: '2026-10', payer: 't' }];
  const shares = ['2026-09', '2026-10', '2026-11', '2026-12', '2027-01']
    .map((m) => spreadSharesForMonth(spreads, m));
  assert.equal(shares[0].length, 0);
  assert.deepEqual(shares.slice(1, 4).map((s) => s[0].amount), [3333, 3333, 3334]);
  assert.equal(shares[4].length, 0);
});

test('periodic bill sets aside amount / period every month', () => {
  const spreads = [{ id: 'b', name: 'Insurance', kind: 'periodic', amount: 36000, period: 12, start: '2026-01', payer: 'k' }];
  assert.equal(spreadSharesForMonth(spreads, '2026-10')[0].amount, 3000);
  assert.equal(spreadSharesForMonth(spreads, '2025-12').length, 0);
  const ended = [{ ...spreads[0], end: '2026-06' }];
  assert.equal(spreadSharesForMonth(ended, '2026-07').length, 0);
});

test('month plan: leftover of both salaries is split evenly, deposits fill the wallet', () => {
  const plan = monthPlan({
    fixed: [
      { amount: 100000, payer: 'k' }, // rent, Kristiina pays
      { amount: 5000, payer: 't' },   // Tõnis pays
    ],
    spreadShares: [{ amount: 3000, payer: 't' }],
    walletBudget: 80000,
    incomes: { t: 300000, k: 250000 },
  });
  assert.equal(plan.householdTotal, 188000);
  assert.equal(plan.leftover, 362000);              // 5500 − 1880
  assert.deepEqual(plan.privateMoney, { t: 181000, k: 181000 });
  // Tõnis: 3000 − 80 own costs − 1810 private = 1110 into the wallet
  // Kristiina: 2500 − 1000 rent − 1810 private = −310 → gets 310 back
  assert.deepEqual(plan.deposit, { t: 111000, k: -31000 });
  assert.equal(plan.walletIn, 80000);
  assert.ok(plan.hasIncomes);
});

test('month plan: costs paid from the wallet raise the deposits', () => {
  const plan = monthPlan({ fixed: [{ amount: 2000, payer: 'wallet' }], spreadShares: [], walletBudget: 10000, incomes: { t: 50000, k: 50000 } });
  assert.equal(plan.walletIn, 12000);
  assert.equal(plan.deposit.t + plan.deposit.k, 12000);
});

test('odd cents: private halves add up exactly', () => {
  const plan = monthPlan({ fixed: [], spreadShares: [], walletBudget: 0, incomes: { t: 10001, k: 0 } });
  assert.equal(plan.privateMoney.t + plan.privateMoney.k, 10001);
  assert.equal(plan.hasIncomes, false);
});

test('balance check-ins: spent = start − balance; a second check-in replaces the first', () => {
  const checkins = [
    { date: '2026-10-07', createdAt: 'a', balance: 70000 },
    { date: '2026-10-14', createdAt: 'b', balance: 52000 },
  ];
  assert.equal(spentSoFar(checkins, 93000).spent, 41000);
  assert.equal(spentSoFar([], 93000).spent, 0);
});

test('top-ups raise the balance without counting as negative spending', () => {
  const checkins = [{ date: '2026-10-20', createdAt: 'b', balance: 30000 }];
  const topups = [
    { date: '2026-10-15', createdAt: 'x', amount: 10000 }, // before the check-in → counted
    { date: '2026-10-25', createdAt: 'y', amount: 5000 },  // after → only for later check-ins
  ];
  // start 93000 + 10000 added − 30000 balance = 73000 spent
  assert.equal(spentSoFar(checkins, 93000, topups).spent, 73000);
});

test('carry-over source: balance of the last check-in', () => {
  assert.deepEqual(lastBalance([
    { date: '2026-09-30', createdAt: 'b', balance: 4200 },
    { date: '2026-09-23', createdAt: 'a', balance: 20000 },
    { date: '2026-09-10', createdAt: 'c', spent: 100 },
  ]), { balance: 4200, date: '2026-09-30' });
  assert.equal(lastBalance([]), null);
});

test('wallet start: deposits + carry-over − paid wallet costs', () => {
  const fixed = [{ amount: 2000, payer: 'wallet', paid: true }, { amount: 500, payer: 'wallet', paid: false }];
  const plan = monthPlan({ fixed, spreadShares: [], walletBudget: 10000, incomes: { t: 50000, k: 50000 } });
  assert.equal(plan.walletIn, 12500);
  assert.equal(walletStartBalance({ plan, carryOver: 3000, fixed }), 12500 + 3000 - 2000);
});

test('wallet pace matches the sheet logic', () => {
  const p = walletPace({ budget: 93000, spent: 87039, monthKey: '2026-10', todayKey: '2026-10-31' });
  assert.equal(p.dailyBudget, 3000);
  assert.equal(p.weeklyBudget, 21000);
  assert.equal(Math.round(p.pace * 10000) / 100, 93.59);
  assert.equal(p.aheadBy, 5961);
});

test('merge: newer wins, older ignored', () => {
  const local = { a: { id: 'a', updatedAt: '2026-10-02', v: 1 } };
  const { records, changedIds } = mergeRecords(local, [
    { id: 'a', updatedAt: '2026-10-01', v: 0 },
    { id: 'b', updatedAt: '2026-10-01', v: 5 },
  ]);
  assert.equal(records.a.v, 1);
  assert.equal(records.b.v, 5);
  assert.deepEqual(changedIds, ['b']);
});

// ---------- Revolut import (made-up data) ----------

const REVOLUT_CSV = [
  'Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance',
  'CARD_PAYMENT,Current,2026-10-26 09:12:01,2026-10-27 10:00:00,Lidl 4521 Berlin,-23.45,0.00,EUR,COMPLETED,812.10',
  'CARD_PAYMENT,Current,2026-10-26 18:40:00,2026-10-27 10:00:00,"Bäckerei Schmidt, Mitte",-4.80,0.00,EUR,COMPLETED,807.30',
  'TOPUP,Current,2026-10-27 08:00:00,2026-10-27 08:00:01,Salary,2500.00,0.00,EUR,COMPLETED,3307.30',
  'EXCHANGE,Current,2026-10-27 09:00:00,2026-10-27 09:00:01,Exchanged to SEK,-50.00,0.00,EUR,COMPLETED,3257.30',
  'CARD_PAYMENT,Current,2026-10-28 12:00:00,,Rewe Markt GmbH,-31.20,0.00,EUR,PENDING,',
  'TRANSFER,Savings,2026-10-28 13:00:00,2026-10-28 13:00:01,To pocket Common,-100.00,0.00,EUR,COMPLETED,0',
  'CARD_PAYMENT,Current,2026-10-29 19:05:00,2026-10-30 10:00:00,Foreign shop,-10.00,0.35,EUR,COMPLETED,3247.30',
].join('\n');

test('Revolut CSV: keeps finished outgoing payments of the main account only', () => {
  const r = parseRevolut(REVOLUT_CSV);
  assert.equal(r.error, null);
  assert.deepEqual(r.transactions.map((t) => t.description), ['Lidl 4521 Berlin', 'Bäckerei Schmidt, Mitte', 'Foreign shop']);
  assert.deepEqual(r.transactions.map((t) => t.amount), [2345, 480, 1035]); // fee included
  assert.equal(r.transactions[0].date, '2026-10-26');
  assert.equal(r.skipped, 4);
});

test('Revolut CSV: the same transaction always gets the same key (no double import)', () => {
  const a = parseRevolut(REVOLUT_CSV).transactions.map((t) => t.key);
  const b = parseRevolut(REVOLUT_CSV).transactions.map((t) => t.key);
  assert.deepEqual(a, b);
  assert.equal(new Set(a).size, a.length);
});

test('Revolut CSV: German headers and semicolons work too', () => {
  const de = 'Typ;Produkt;Startdatum;Abschlussdatum;Beschreibung;Betrag;Gebühr;Währung;Status;Saldo\n'
    + 'CARD_PAYMENT;Aktuell;28.10.2026 10:00;28.10.2026 11:00;Edeka;-12,30;0,00;EUR;ABGESCHLOSSEN;100,00';
  const r = parseRevolut(de);
  assert.equal(r.error, null);
  assert.equal(r.transactions[0].amount, 1230);
  assert.equal(r.transactions[0].date, '2026-10-28');
});

test('Revolut CSV: a wrong file gives a clear error', () => {
  assert.match(parseRevolut('name,age\nTom,3').error, /No transaction list found/);
});

test('Custom statement from the app: finds the EUR section after a long introduction', () => {
  const text = readFileSync(new URL('./fixtures/revolut-custom-statement.csv', import.meta.url), 'utf8');
  const r = parseRevolut(text);
  assert.equal(r.error, null);
  assert.deepEqual(r.transactions.map((t) => t.description), ['Lidl 4521 Berlin', 'Bäckerei Schmidt, Mitte', 'Bio Hofladen Erde']);
  assert.deepEqual(r.transactions.map((t) => t.amount), [2345, 480, 1035]);
  assert.equal(r.transactions[0].date, '2026-10-26');
  assert.equal(r.transactions[0].category, 'Groceries');
  assert.deepEqual(r.otherCurrency, { SEK: 2 }); // SEK payments left out and reported
});

test('dates and amounts in the forms Revolut uses', () => {
  for (const [text, date] of [['Oct 28, 2026', '2026-10-28'], ['28 Oct 2026', '2026-10-28'], ['28 Okt. 2026', '2026-10-28'],
    ['28/10/2026', '2026-10-28'], ['2026-10-28 14:00:00', '2026-10-28'], ['Mai 3, 2026', '2026-05-03']]) {
    assert.equal(parseDateTime(text).date, date, text);
  }
  assert.equal(parseDateTime('Total'), null);
  assert.equal(parseAmount('-€23.45'), -2345);
  assert.equal(parseAmount('−23,45 €'), -2345);
  assert.equal(parseAmount('SEK -1,234.00'), -123400);
  assert.equal(parseAmount('(10.00)'), -1000);
  assert.equal(parseAmount('+2,500.00'), 250000);
  assert.equal(parseAmount(''), null);
});

test('the same purchase gets the same key in both export formats', () => {
  const plain = parseRevolut(readFileSync(new URL('./fixtures/revolut-week1.csv', import.meta.url), 'utf8')).transactions.map((t) => t.key);
  const custom = parseRevolut(readFileSync(new URL('./fixtures/revolut-custom-statement.csv', import.meta.url), 'utf8')).transactions.map((t) => t.key);
  assert.deepEqual(custom, plain);
});

test('two identical purchases on one day are both kept', () => {
  const text = 'Date,Description,Money in/out\n"Oct 28, 2026",Coffee,-3.00\n"Oct 28, 2026",Coffee,-3.00';
  const keys = parseRevolut(text).transactions.map((t) => t.key);
  assert.equal(keys.length, 2);
  assert.notEqual(keys[0], keys[1]);
});

test('Custom statement with semicolons and German decimals', () => {
  const text = 'Kontoauszug\nKonto;EUR\nTransaction statement\nDate;Description;Category;Money in/out;Balance;Fees\n'
    + '28.10.2026;Edeka;Groceries;-12,30 €;100,00;0,00';
  const r = parseRevolut(text);
  assert.equal(r.error, null);
  assert.equal(r.transactions[0].amount, 1230);
});

test('CSV parsing handles quotes', () => {
  assert.deepEqual(parseCsv('a,b\n"x, y","say ""hi"""'), [['a', 'b'], ['x, y', 'say "hi"']]);
  assert.deepEqual(parseDateTime('2026-10-28 14:23:11'), { date: '2026-10-28', time: '14:23:11' });
});

test('merchant key ignores store numbers and city noise', () => {
  assert.equal(merchantKey('LIDL 4521 Berlin'), 'lidl berlin');
  assert.equal(merchantKey('Lidl 1100 Berlin'), 'lidl berlin');
  assert.equal(merchantKey('Rewe Markt GmbH*123'), 'rewe markt gmbh');
});

// ---------- spending with common purchases ----------

const ck = (date, createdAt, balance) => ({ date, createdAt, balance });

test('common purchases count as spent before they are withdrawn', () => {
  const r = walletSpent({
    checkins: [ck('2026-10-20', '2026-10-20T10:00:00Z', 70000)], startBalance: 93000, monthKey: '2026-10',
    expenses: [{ id: 'e1', month: '2026-10', amount: 5000, settlementId: null }],
  });
  assert.equal(r.spent, 23000 + 5000);
  assert.equal(r.pending, 5000);
});

test('a withdrawal before the check-in is already in the balance (no double count)', () => {
  const settlements = [{ id: 's1', month: '2026-10', date: '2026-10-21', createdAt: '2026-10-21T09:00:00Z', parts: { '2026-10': 5000 } }];
  const expenses = [{ id: 'e1', month: '2026-10', amount: 5000, settlementId: 's1' }];
  // Balance dropped by the 50 € withdrawal: 70000 → 65000
  const r = walletSpent({ checkins: [ck('2026-10-22', '2026-10-22T10:00:00Z', 65000)], startBalance: 93000, expenses, settlements, monthKey: '2026-10' });
  assert.equal(r.spent, 28000);
  assert.equal(r.pending, 0);
});

test('a withdrawal after the check-in still counts the purchase', () => {
  const settlements = [{ id: 's1', month: '2026-10', date: '2026-10-25', createdAt: '2026-10-25T09:00:00Z', parts: { '2026-10': 5000 } }];
  const expenses = [{ id: 'e1', month: '2026-10', amount: 5000, settlementId: 's1' }];
  const r = walletSpent({ checkins: [ck('2026-10-22', '2026-10-22T10:00:00Z', 70000)], startBalance: 93000, expenses, settlements, monthKey: '2026-10' });
  assert.equal(r.spent, 28000);
});

test('withdrawing in November for October purchases does not count as November spending', () => {
  const settlements = [{ id: 's1', month: '2026-11', date: '2026-11-02', createdAt: '2026-11-02T09:00:00Z', parts: { '2026-10': 5000 } }];
  const expenses = [{ id: 'e1', month: '2026-10', amount: 5000, settlementId: 's1' }];
  // October: last check-in 31 Oct before the withdrawal → purchase counted in October
  const oct = walletSpent({ checkins: [ck('2026-10-31', '2026-10-31T20:00:00Z', 20000)], startBalance: 93000, expenses, settlements, monthKey: '2026-10' });
  assert.equal(oct.spent, 73000 + 5000);
  // November starts with the carried 200 €; balance after withdrawal and 100 € spending: 93000 + 20000 − 5000 − 10000
  const nov = walletSpent({ checkins: [ck('2026-11-05', '2026-11-05T10:00:00Z', 98000)], startBalance: 113000, expenses, settlements, monthKey: '2026-11' });
  assert.equal(nov.spent, 10000);
});

// ---------- garbled characters (as in a real Revolut custom statement) ----------

const REAL_LAYOUT = 'Transaction statement\nDate,Description,Category,Money in/out,Balance,Tax withheld,Other taxes,Fees,,,,,\n'
  + '"Oct 1, 2026",REWE.de,Merchant,-€33.94,"€3,841.75",€0.00,€0.00,€0.00,,,,,\n'
  + '"Oct 1, 2026",Bäckerei Zenvital,Merchant,-€4.00,"€3,837.75",€0.00,€0.00,€0.00,,,,,\n';

test('the real Revolut row layout imports (correct encoding)', () => {
  const r = parseRevolut(REAL_LAYOUT);
  assert.deepEqual(r.transactions.map((t) => [t.description, t.amount, t.date]),
    [['REWE.de', 3394, '2026-10-01'], ['Bäckerei Zenvital', 400, '2026-10-01']]);
});

test('garbled euro signs and umlauts are repaired (Latin-1 and Windows-1252 variants)', () => {
  const bytes = Buffer.from(REAL_LAYOUT, 'utf8');
  const latin1 = bytes.toString('latin1');                               // "-â\u0082¬33.94"
  const cp1252 = new TextDecoder('windows-1252').decode(bytes);          // "-â‚¬33.94"
  for (const garbled of [latin1, cp1252]) {
    assert.notEqual(garbled, REAL_LAYOUT);
    const r = parseRevolut(garbled);
    assert.deepEqual(r.transactions.map((t) => [t.description, t.amount]), [['REWE.de', 3394], ['Bäckerei Zenvital', 400]]);
  }
  assert.equal(repairEncoding('Lidl Berlin, -12.00'), 'Lidl Berlin, -12.00'); // fine text untouched
  assert.equal(repairEncoding('Café ŽŠ'), 'Café ŽŠ');                       // real accents untouched
});

test('a file mixing garbled and correct lines is repaired line by line', () => {
  const garbledLine = Buffer.from('"Oct 2, 2026",Café,Merchant,-€2.50,"€10.00",€0.00,€0.00,€0.00', 'utf8').toString('latin1');
  const text = 'Date,Description,Category,Money in/out,Balance,Tax withheld,Other taxes,Fees\n'
    + garbledLine + '\n"Oct 3, 2026",Žabka,Merchant,-€1.00,"€9.00",€0.00,€0.00,€0.00';
  assert.deepEqual(parseRevolut(text).transactions.map((t) => t.description), ['Café', 'Žabka']);
});

test('amounts with stray symbols still read', () => {
  assert.equal(parseAmount('-â¬33.94'), -3394);
  assert.equal(parseAmount('â¬3,841.75'), 384175);
});

// ---------- locking together ----------

const plan = { fixed: [{ name: 'Rent', amount: 100000, payer: 'k', paid: false }], incomes: { t: 300000, k: 250000 }, walletBudget: 90000, carryOver: 0, spreadShares: [] };

test('fingerprint changes with the agreed numbers, not with paid ticks', () => {
  const a = budgetFingerprint(plan);
  assert.equal(budgetFingerprint({ ...plan, fixed: [{ ...plan.fixed[0], paid: true }] }), a);
  assert.notEqual(budgetFingerprint({ ...plan, walletBudget: 95000 }), a);
  assert.notEqual(budgetFingerprint({ ...plan, incomes: { t: 300000, k: 260000 } }), a);
  assert.notEqual(budgetFingerprint({ ...plan, fixed: [...plan.fixed, { name: 'Phone', amount: 5000, payer: 't' }] }), a);
});

test('locks only when both approved the same, current numbers', () => {
  const fp = budgetFingerprint(plan);
  assert.equal(lockDecision({ locked: false, votes: { t: { want: 'lock', fp }, k: null }, currentFp: fp }).action, null);
  assert.equal(lockDecision({ locked: false, votes: { t: { want: 'lock', fp }, k: { want: 'lock', fp } }, currentFp: fp }).action, 'lock');
  const stale = lockDecision({ locked: false, votes: { t: { want: 'lock', fp: 'old' }, k: { want: 'lock', fp } }, currentFp: fp });
  assert.equal(stale.action, null);
  assert.equal(stale.status.t, 'stale');
});

test('unlocks only when both asked to unlock', () => {
  const fp = 'x';
  assert.equal(lockDecision({ locked: true, votes: { t: { want: 'unlock' }, k: { want: 'lock', fp } }, currentFp: fp }).action, null);
  assert.equal(lockDecision({ locked: true, votes: { t: { want: 'unlock' }, k: { want: 'unlock' } }, currentFp: fp }).action, 'unlock');
  assert.equal(lockDecision({ locked: true, votes: { t: null, k: null }, currentFp: fp }).status.t, 'waiting');
});

test('custom statement: a payment without a balance yet (pending) is left out until it completes', () => {
  const head = 'Date,Description,Category,Money out,Money in,Balance\n';
  const pending = parseRevolut(head + '"Oct 31, 2026",Testmarkt,Groceries,€12.00,,\n"Oct 30, 2026",Musterladen,Groceries,€5.00,,"€100.00"\n');
  assert.equal(pending.transactions.length, 1);
  assert.equal(pending.reasons.unfinished, 1);
  // A week later the same payment has gone through and carries a balance: it is imported, dated 31 Oct.
  const done = parseRevolut(head + '"Oct 31, 2026",Testmarkt,Groceries,€12.00,,"€88.00"\n');
  assert.equal(done.transactions.length, 1);
  assert.equal(done.transactions[0].date, '2026-10-31');
});

// ---------- closing down a month ----------
import { closeDecision, closeFingerprint } from '../js/lib/budget.js';

test('closing down needs both, with the same final result', () => {
  const fp = closeFingerprint({ finalBalance: 12000, finalDate: '2026-10-31', spent: 81000 });
  const v = (want, f = fp) => ({ want, fp: f });
  assert.equal(closeDecision({ closed: false, votes: { t: v('close'), k: null }, currentFp: fp }).action, null);
  assert.deepEqual(closeDecision({ closed: false, votes: { t: v('close'), k: null }, currentFp: fp }).status, { t: 'approved', k: 'waiting' });
  assert.equal(closeDecision({ closed: false, votes: { t: v('close'), k: v('close') }, currentFp: fp }).action, 'close');
  // One closed down with another balance → needs to confirm again, nothing happens.
  const other = closeFingerprint({ finalBalance: 11000, finalDate: '2026-10-31', spent: 82000 });
  const stale = closeDecision({ closed: false, votes: { t: v('close', other), k: v('close') }, currentFp: fp });
  assert.equal(stale.action, null);
  assert.equal(stale.status.t, 'stale');
  // No final balance yet: nobody's close-down counts.
  assert.equal(closeDecision({ closed: false, votes: { t: v('close', null), k: v('close', null) }, currentFp: null }).action, null);
});

test('reopening a closed month needs both', () => {
  const r = { want: 'reopen', fp: null };
  assert.equal(closeDecision({ closed: true, votes: { t: r, k: null }, currentFp: 'x' }).action, null);
  assert.deepEqual(closeDecision({ closed: true, votes: { t: r, k: null }, currentFp: 'x' }).status, { t: 'reopen', k: 'waiting' });
  assert.equal(closeDecision({ closed: true, votes: { t: r, k: r }, currentFp: 'x' }).action, 'reopen');
  // After reopening, the old "reopen" votes don't close it again.
  assert.equal(closeDecision({ closed: false, votes: { t: r, k: r }, currentFp: 'x' }).action, null);
});

test('close fingerprint changes when the result changes', () => {
  const a = closeFingerprint({ finalBalance: 12000, finalDate: '2026-10-31', spent: 81000 });
  assert.equal(a, closeFingerprint({ finalBalance: 12000, finalDate: '2026-10-31', spent: 81000 }));
  assert.notEqual(a, closeFingerprint({ finalBalance: 12000, finalDate: '2026-10-31', spent: 81500 }));
  assert.notEqual(a, closeFingerprint({ finalBalance: 12100, finalDate: '2026-10-31', spent: 81000 }));
});

// ---------- rentals: Swedbank statements and calculations ----------
import { parseSwedbank, decodeStatement } from '../js/lib/swedbank.js';
import {
  yearSummary, monthGrid, toEur, split, dueDates, paymentFor, upcomingPayments, addMonthsToDate, payeeKey, detailsKey,
  ruleFor, matchText, partsOf, makeParts, rangeAround, monthOf,
} from '../js/lib/rentals.js';

test('Swedbank Estonia: transactions with D/K signs and the closing balance', () => {
  const s = parseSwedbank(readFileSync(new URL('./fixtures/swedbank-ee.csv', import.meta.url), 'utf8'));
  assert.equal(s.bank, 'ee');
  assert.equal(s.currency, 'EUR');
  assert.equal(s.account, 'EE001234567890123456');
  assert.equal(s.transactions.length, 6); // opening/turnover/closing rows are not transactions
  const rent = s.transactions[0];
  assert.deepEqual([rent.date, rent.amount, rent.party], ['2026-10-03', 65000, 'Mari Maasikas']);
  assert.equal(s.transactions[1].amount, -5500);
  assert.equal(s.transactions[4].party, 'Šokolaadi Remont OÜ');
  assert.ok(s.transactions[0].key.startsWith('ee:'));
  assert.equal(new Set(s.transactions.map((t) => t.key)).size, 6);
  assert.deepEqual(s.balance, { amount: 258033, date: '2026-10-31' });
});

test('Swedbank Estonia in Windows-1257 encoding keeps š and õ', () => {
  const text = readFileSync(new URL('./fixtures/swedbank-ee.csv', import.meta.url), 'utf8');
  const map = { 'š': 0xf0, 'Š': 0xd0, 'õ': 0xf5, 'ä': 0xe4, 'ü': 0xfc, 'Ü': 0xdc, 'ö': 0xf6, 'Õ': 0xd5, 'Ä': 0xc4 };
  const bytes = Uint8Array.from([...text].map((ch) => map[ch] ?? ch.charCodeAt(0)));
  const s = parseSwedbank(decodeStatement(bytes));
  assert.equal(s.transactions[4].party, 'Šokolaadi Remont OÜ');
  assert.equal(s.transactions.length, 6);
});

test('Swedbank Sweden: signed SEK amounts, title line, newest booked balance', () => {
  const s = parseSwedbank(readFileSync(new URL('./fixtures/swedbank-se.csv', import.meta.url), 'utf8'));
  assert.equal(s.bank, 'se');
  assert.equal(s.currency, 'SEK');
  assert.equal(s.account, '8327-9-123 456 789-0');
  assert.equal(s.transactions.length, 3);
  assert.deepEqual([s.transactions[0].amount, s.transactions[0].party, s.transactions[0].details], [-41200, 'Exempel Försäkring AB', 'Hemförsäkring']);
  assert.equal(s.transactions[2].date, '2026-10-01'); // transaction day, not booking day
  assert.deepEqual(s.balance, { amount: 818800, date: '2026-10-28' });
  // Same file twice → same keys (no double import)
  const again = parseSwedbank(readFileSync(new URL('./fixtures/swedbank-se.csv', import.meta.url), 'utf8'));
  assert.deepEqual(again.transactions.map((t) => t.key), s.transactions.map((t) => t.key));
});

test('Swedbank Estonia in English: shared transfer references and identical lines stay separate', () => {
  const text = readFileSync(new URL('./fixtures/swedbank-ee-en-oct.csv', import.meta.url), 'utf8');
  const s = parseSwedbank(text);
  assert.equal(s.bank, 'ee');
  assert.equal(s.transactions.length, 9);
  // payment + fee share a reference; loan principal + interest share one; two identical fee lines on one day
  assert.equal(new Set(s.transactions.map((t) => t.key)).size, 9);
  assert.deepEqual(s.balance, { amount: 105968, date: '2026-10-31' });
  // Same file again → the same keys, so nothing is imported twice
  assert.deepEqual(parseSwedbank(text).transactions.map((t) => t.key), s.transactions.map((t) => t.key));
  assert.equal(detailsKey('', 'Kogunenud intress: 11-000001-EL'), '|kogunenud intress 11 000001 el');
  assert.notEqual(detailsKey('OMANIK', 'Laenu põhiosa: 11-000001-EL'), detailsKey('OMANIK', 'Laenu põhiosa: 22-000002-EL'));
});

test('a Revolut file is not taken for a Swedbank statement', () => {
  assert.throws(() => parseSwedbank('Type,Product,Started Date,Description,Amount\nCARD_PAYMENT,Current,2026-10-01,Shop,-1.00\n'), /Swedbank/);
});

test('rentals: SEK converted with the year rate, split for both apartments', () => {
  assert.equal(toEur(112000, 'SEK', 2026, { 2026: 11.2 }), 10000);
  assert.equal(toEur(112000, 'SEK', 2025, { 2026: 11.2 }), null);
  assert.equal(toEur(5000, 'EUR', 2026, {}), 5000);
  assert.deepEqual(split(-101, 'both'), { a: -51, b: -50 });
  assert.deepEqual(split(500, 'none'), { a: 0, b: 0 });
});

test('rentals: year summary per apartment', () => {
  const txs = [
    { date: '2026-01-03', amount: 65000, currency: 'EUR', apartment: 'a', category: 'rent' },
    { date: '2026-01-05', amount: -5500, currency: 'EUR', apartment: 'a', category: 'management' },
    { date: '2026-01-10', amount: 72000, currency: 'EUR', apartment: 'b', category: 'rent' },
    { date: '2026-02-01', amount: -2000, currency: 'EUR', apartment: 'both', category: 'fees' },
    { date: '2026-03-01', amount: -112000, currency: 'SEK', apartment: 'b', category: 'insurance' },
    { date: '2026-03-02', amount: -13000, currency: 'EUR', apartment: 'a', category: 'tax-ee' },
    { date: '2026-03-03', amount: 99999, currency: 'EUR', apartment: 'none', category: null },
    { date: '2025-12-31', amount: 65000, currency: 'EUR', apartment: 'a', category: 'rent' },
  ];
  const s = yearSummary(txs, 2026, { 2026: 11.2 });
  assert.equal(s.a.income, 65000);
  assert.equal(s.a.costs, -5500 - 1000);
  assert.equal(s.a.tax, -13000);
  assert.equal(s.a.result, 65000 - 6500); // tax is shown separately, not in the result
  assert.equal(s.b.costs, -1000 - 10000);
  assert.equal(s.total.byCategory.rent, 137000);
  assert.equal(s.unconverted, 0);
  assert.equal(yearSummary(txs, 2026, {}).unconverted, 1);
  const grid = monthGrid(txs, 2026, { 2026: 11.2 });
  assert.equal(grid[0].a.rent, 65000);
  assert.equal(grid[0].b.rent, 72000);
  assert.equal(grid[1].a.costs, -1000);
  assert.equal(grid[2].b.costs, -10000);
});

test('rentals: due dates and matching payments', () => {
  assert.equal(addMonthsToDate('2026-01-31', 1), '2026-02-28');
  const bill = { id: 'b1', name: 'Management', apartment: 'a', category: 'management', amount: 5500, currency: 'EUR', everyMonths: 1, firstDue: '2026-01-05' };
  assert.deepEqual(dueDates(bill, '2026-09-01', '2026-11-30'), ['2026-09-05', '2026-10-05', '2026-11-05']);
  const quarterly = { ...bill, everyMonths: 3, firstDue: '2025-03-20' };
  assert.deepEqual(dueDates(quarterly, '2026-01-01', '2026-12-31'), ['2026-03-20', '2026-06-20', '2026-09-20', '2026-12-20']);
  const txs = [
    { date: '2026-10-06', amount: -5500, currency: 'EUR', apartment: 'a', category: 'management', party: 'Haldus OÜ', details: '' },
    { date: '2026-09-04', amount: -5500, currency: 'EUR', apartment: 'b', category: 'management', party: 'Haldus OÜ', details: '' },
  ];
  assert.equal(paymentFor(bill, '2026-10-05', txs), txs[0]);
  assert.equal(paymentFor(bill, '2026-09-05', txs), null); // other apartment
  assert.equal(paymentFor({ ...bill, match: 'other company' }, '2026-10-05', txs), null);
  const up = upcomingPayments([bill], txs, new Set(), '2026-11-02');
  assert.deepEqual(up.map((u) => [u.due, u.status]), [['2026-09-05', 'overdue'], ['2026-11-05', 'due-soon']]);
  const marked = upcomingPayments([bill], txs, new Set(['b1|2026-09-05']), '2026-11-02');
  assert.deepEqual(marked.map((u) => u.status), ['due-soon']);
  // Before the first imported transaction, payments can't be checked: not shown as overdue.
  assert.deepEqual(upcomingPayments([bill], txs, new Set(), '2026-11-02', { since: '2026-10-01' }).map((u) => u.status), ['due-soon']);
  assert.equal(payeeKey('Näidis Haldus OÜ arve 4412'), 'naidis haldus ou arve');
});

test('rentals: rules match text in payee, description or reference; the longest wins', () => {
  const rules = [
    { text: 'Vabriku', apartment: 'a', category: 'association' },
    { text: '90000222', apartment: 'b', category: 'insurance' },
    { text: 'Arve', apartment: 'a', category: 'insurance' }, // short, general rule
  ];
  assert.equal(ruleFor({ party: 'TALLINN, LINDA TN 2 // VABRIKU TN 8A KÜ', details: 'Arve M089401514' }, rules).apartment, 'a');
  // Both "Arve" and "90000222" fit: the longer (more specific) text wins.
  assert.equal(ruleFor({ party: 'KINDLUSTUS AS', details: 'Arve 1', ref: '90000222' }, rules).apartment, 'b');
  assert.equal(ruleFor({ party: 'KINDLUSTUS AS', details: 'Arve 1', ref: '90000111' }, rules).apartment, 'a');
  assert.equal(ruleFor({ party: 'Elisa', details: 'Bill 9000022', ref: '' }, rules), null);
  assert.equal(matchText('Kungla tn 12A KÜ'), 'kungla tn 12a ku');
});

test('rentals: one payment split into rent + utilities', () => {
  assert.deepEqual(makeParts(57981, 'rent', 45000, 'utilities-in'), [
    { category: 'rent', amount: 45000 }, { category: 'utilities-in', amount: 12981 },
  ]);
  assert.deepEqual(makeParts(-10000, 'repairs', 2500, 'cost-other'), [
    { category: 'repairs', amount: -2500 }, { category: 'cost-other', amount: -7500 },
  ]);
  assert.equal(makeParts(40000, 'rent', 45000, 'utilities-in'), null); // rent part bigger than the payment
  const t = { date: '2026-10-05', amount: 57981, currency: 'EUR', apartment: 'b', category: 'rent',
    parts: makeParts(57981, 'rent', 45000, 'utilities-in') };
  assert.equal(partsOf(t).length, 2);
  assert.equal(partsOf({ ...t, parts: [{ category: 'rent', amount: 1 }, { category: 'x', amount: 1 }] }).length, 1); // doesn't add up → ignored
  const y = yearSummary([t], 2026, {});
  assert.equal(y.b.byCategory.rent, 45000);
  assert.equal(y.b.byCategory['utilities-in'], 12981);
  assert.equal(y.b.income, 57981);
  assert.equal(monthGrid([t], 2026, {})[9].b.rent, 45000); // the month grid shows the rent part only
});

test('rentals: rules with an amount range (one manager, two flats)', () => {
  const rules = [
    { text: 'Kaanon', min: 4500, max: 5600, apartment: 'a', category: 'management' },
    { text: 'Kaanon', min: 8000, max: 9900, apartment: 'b', category: 'management' },
    { text: 'Kaanon', apartment: 'none', category: null }, // without a range: only when no range fits
  ];
  const line = (amount) => ({ party: 'KAANON TALLINN OÜ', details: 'Arve nr 2026-305', amount });
  assert.equal(ruleFor(line(-5022), rules).apartment, 'a');
  assert.equal(ruleFor(line(-8928), rules).apartment, 'b');
  assert.equal(ruleFor(line(-12000), rules).apartment, 'none');
  assert.equal(ruleFor(line(-12000), rules.slice(0, 2)), null);
  assert.deepEqual(rangeAround(-5022), { min: 4500, max: 5600 });
  assert.deepEqual(rangeAround(8928), { min: 8000, max: 9900 });
});

test('rentals: rent paid early counts in the month it is for (Month by month), the year by payment date', () => {
  const april = { date: '2026-04-28', amount: 45000, currency: 'EUR', apartment: 'a', category: 'rent' };
  const may = { ...april, forMonth: '2026-05' };
  const grid = monthGrid([april, may], 2026, {});
  assert.equal(grid[3].a.rent, 45000);
  assert.equal(grid[4].a.rent, 45000);
  assert.equal(yearSummary([april, may], 2026, {}).a.income, 90000);
  // December's rent paid for January next year: in next year's grid, this year's Year table.
  const jan = { date: '2026-12-29', amount: 45000, currency: 'SEK', apartment: 'b', category: 'rent', forMonth: '2027-01' };
  assert.equal(monthOf(jan), '2027-01');
  assert.equal(monthGrid([jan], 2027, { 2026: 10 })[0].b.rent, 4500); // SEK rate of the year it was paid
  assert.equal(monthGrid([jan], 2026, { 2026: 10 })[11].b.rent, 0);
  assert.equal(yearSummary([jan], 2026, { 2026: 10 }).b.income, 4500);
});

// ---------- household items for the tax return ----------
import { taxItems, taxSummary, eligibleOf, warningsFor } from '../js/lib/tax.js';

test('tax: items from purchases, big costs and separate items; per year', () => {
  const expenses = [
    { id: 'ex1', date: '2026-03-04', description: 'Clean & Co', amount: 12000, tax: { kind: 'services', invoice: true } },
    { id: 'ex2', date: '2026-05-10', description: 'Plumber', amount: 30000, tax: { kind: 'craft', labor: 18000, invoice: true } },
    { id: 'ex3', date: '2025-12-30', description: 'Old', amount: 5000, tax: { kind: 'services' } },
    { id: 'ex4', date: '2026-06-01', description: 'Groceries', amount: 8000 },
  ];
  const spreads = [
    { id: 'sp1', name: 'Laptop', kind: 'oneoff', start: '2026-02', amount: 120000, tax: { kind: 'work', person: 't' } },
    { id: 'sp2', name: 'Chimney sweep', kind: 'periodic', period: 6, start: '2025-10', amount: 9000, tax: { kind: 'craft', labor: 9000, invoice: true } },
  ];
  const extra = [{ id: 'tx1', year: 2026, description: 'Utility statement: stairwell cleaning', amount: 14000, tax: { kind: 'services', invoice: true } }];
  const items = taxItems({ expenses, spreads, extra }, 2026);
  assert.deepEqual(items.map((i) => i.description), ['Laptop', 'Clean & Co', 'Chimney sweep', 'Plumber', 'Chimney sweep', 'Utility statement: stairwell cleaning']);
  const s = taxSummary(items);
  assert.equal(s.services.eligible, 12000 + 14000);
  assert.equal(s.services.credit, 5200); // 20 %
  assert.equal(s.craft.eligible, 18000 + 9000 + 9000);
  assert.equal(s.craft.credit, 7200);
  assert.equal(s.work.byPerson.t, 120000);
  assert.equal(s.services.warnings, 0);
});

test('tax: caps, labour part, warnings', () => {
  const big = { kind: 'craft', amount: 1000000, labor: 800000, invoice: true };
  const s = taxSummary([big]);
  assert.equal(s.craft.credit, 120000); // at most 1.200 € off the tax
  assert.equal(s.craft.capped, true);
  assert.equal(eligibleOf({ kind: 'craft', amount: 5000 }), 0); // labour part missing → not counted
  assert.equal(eligibleOf({ kind: 'services', amount: 5000 }), 5000);
  assert.equal(eligibleOf({ kind: 'services', amount: 5000, labor: 9000 }), 5000); // never more than paid
  assert.deepEqual(warningsFor({ kind: 'craft', amount: 5000, cash: true }).map((w) => w.code), ['cash', 'invoice', 'labor']);
  assert.deepEqual(warningsFor({ kind: 'work', amount: 5000 }).map((w) => w.code), ['person']);
  // A monitor in a bigger order: only its part counts
  assert.equal(eligibleOf({ kind: 'work', amount: 35000, part: 21000, person: 't' }), 21000);
  assert.equal(taxSummary([{ kind: 'work', amount: 35000, part: 21000, person: 't' }]).work.byPerson.t, 21000);
});

// ---------- salary account pots (lib/pots.js) ----------
import { potBalances, commonShareOf, nextMonth } from '../js/lib/pots.js';

test('potBalances splits the account into apartments, common and personal', () => {
  const r = potBalances({
    balance: 500000, balanceDate: '2026-11-30', start: '2026-11', openApt: 100000, openCommon: 0,
    lines: [
      { date: '2026-10-30', amount: 350000, apartment: 'none' }, // before the start: ignored
      { date: '2026-11-02', amount: -90000, apartment: 'common' }, // transfer to Revolut
      { date: '2026-11-05', amount: 45000, apartment: 'a' }, // rent
      { date: '2026-11-10', amount: -12000, apartment: 'b' }, // association fee
      { date: '2026-11-28', amount: 350000, apartment: 'none' }, // salary
      { date: '2026-11-29', amount: -2000, apartment: null }, // not sorted yet
      { date: '2026-12-01', amount: -50000, apartment: 'a' }, // after the balance date: ignored
    ],
    commonShares: { '2026-10': 99900, '2026-11': 130000, '2026-12': 130000 },
  });
  // apartments 1000 + 450 − 120 = 1330; common 1300 − 900 = 400; personal 5000 − 1330 − 400 = 3270
  assert.equal(r.apt, 133000);
  assert.equal(r.common, 40000);
  assert.equal(r.personal, 327000);
  assert.equal(r.unsorted, 1);
  assert.deepEqual(r.months.map((m) => m.month), ['2026-11']);
  assert.equal(r.months[0].personalIn, 348000);
});

test('potBalances lists every month from the start, newest first', () => {
  const r = potBalances({ balance: 0, balanceDate: '2027-01-15', start: '2026-11', lines: [], commonShares: {} });
  assert.deepEqual(r.months.map((m) => m.month), ['2027-01', '2026-12', '2026-11']);
  assert.equal(r.personal, 0);
});

test('commonShareOf = your salary − your private half', () => {
  const plan = monthPlan({
    fixed: [{ amount: 50000, payer: 't' }], spreadShares: [], walletBudget: 80000,
    incomes: { t: 300000, k: 200000 },
  });
  // household 1300, leftover 3700 → 1850 private each; Tõnis: 3000 − 1850 = 1150 (650 deposit + 500 rent)
  assert.equal(commonShareOf(plan), 115000);
  assert.equal(commonShareOf(monthPlan({ fixed: [], spreadShares: [], walletBudget: 80000, incomes: { t: 0, k: 200000 } })), 0);
});

test('nextMonth rolls over the year', () => {
  assert.equal(nextMonth('2026-12'), '2027-01');
  assert.equal(nextMonth('2026-09'), '2026-10');
});

import { monthTransfer } from '../js/lib/pots.js';

test('monthTransfer: one transfer to Revolut covers deposit, your fixed costs and big-cost shares', () => {
  const fixed = [{ amount: 50000, payer: 't' }, { amount: 4000, payer: 'k' }];
  const spreadShares = [{ amount: 2500, payer: 't' }];
  const plan = monthPlan({ fixed, spreadShares, walletBudget: 80000, incomes: { t: 300000, k: 200000 } });
  // household 500 + 40 + 25 + 800 = 1365; leftover 3635 → Tõnis 1817,50; deposit 3000 − 525 − 1817,50 = 657,50
  const lines = [
    { date: '2026-12-02', amount: -100000, apartment: 'common' },
    { date: '2026-11-28', amount: -50000, apartment: 'common' }, // last month: not counted
    { date: '2026-12-03', amount: -9900, apartment: 'none' },
  ];
  const r = monthTransfer({ plan, fixed, spreadShares }, lines, '2026-12');
  assert.equal(r.deposit, 65750);
  assert.equal(r.fixed, 50000);
  assert.equal(r.bigCosts, 2500);
  assert.equal(r.total, 118250); // = 3000 − 1817,50
  assert.equal(r.total, commonShareOf(plan));
  assert.equal(r.sent, 100000);
  assert.equal(r.left, 18250);
  assert.equal(monthTransfer({ plan: monthPlan({ fixed: [], spreadShares: [], walletBudget: 0, incomes: { t: 0, k: 0 } }) }, [], '2026-12'), null);
});

import { isNewerVersion } from '../js/lib/versions.js';

test('isNewerVersion: date versions, MAJOR.MINOR.PATCH, and the switch between them', () => {
  assert.equal(isNewerVersion('2026-12-06 a', '2026-12-05 b'), true);
  assert.equal(isNewerVersion('2026-12-05 b', '2026-12-05 b'), false);
  assert.equal(isNewerVersion('2026-12-05 a', '2026-12-05 b'), false);
  assert.equal(isNewerVersion('1.0.0', '2026-12-06 a'), true); // the switch counts as an update
  assert.equal(isNewerVersion('2026-12-31 z', '1.0.0'), false);
  assert.equal(isNewerVersion('1.0.10', '1.0.9'), true); // numbers, not text
  assert.equal(isNewerVersion('1.2.0', '1.10.0'), false);
  assert.equal(isNewerVersion('2.0.0', '1.99.99'), true);
  assert.equal(isNewerVersion('', '1.0.0'), false);
  assert.equal(isNewerVersion(undefined, '1.0.0'), false);
});

import { readdirSync, statSync } from 'node:fs';

test('sw.js APP_FILES lists every JS file, so every screen works offline', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const listed = new Set([...sw.matchAll(/^\s*'([^']+)',$/gm)].map((m) => m[1]));
  const walk = (dir) => readdirSync(new URL(`../${dir}`, import.meta.url)).flatMap((name) => {
    const path = `${dir}/${name}`;
    return statSync(new URL(`../${path}`, import.meta.url)).isDirectory() ? walk(path) : [path];
  });
  const missing = walk('js').filter((f) => f.endsWith('.js') && !listed.has(f));
  assert.deepEqual(missing, []);
  for (const f of ['index.html', 'css/style.css', 'manifest.webmanifest']) assert.ok(listed.has(f), f);
});

import { lockRequest } from '../js/lib/budget.js';

test('lockRequest: is the other person waiting for me?', () => {
  const st = (t, k) => ({ t, k });
  assert.equal(lockRequest({ locked: false, status: st('waiting', 'approved'), me: 't' }), 'approve');
  assert.equal(lockRequest({ locked: false, status: st('stale', 'approved'), me: 't' }), 'approve'); // my approval is for old numbers
  assert.equal(lockRequest({ locked: false, status: st('approved', 'waiting'), me: 't' }), null); // I'm the one waiting
  assert.equal(lockRequest({ locked: false, status: st('waiting', 'stale'), me: 't' }), null); // their approval no longer counts
  assert.equal(lockRequest({ locked: true, status: st('waiting', 'unlock'), me: 't' }), 'unlock');
  assert.equal(lockRequest({ locked: true, status: st('unlock', 'waiting'), me: 't' }), null);
  assert.equal(lockRequest({ locked: true, status: st('unlock', 'waiting'), me: 'k' }), 'unlock');
  assert.equal(lockRequest({ locked: false, status: st('approved', 'approved'), me: 'k' }), null);
});

import { nextStep } from '../js/lib/nextstep.js';

test('nextStep: one next action, in routine order', () => {
  const base = {
    monthLabel: 'December 2026', dayOfMonth: 10, close: null, setUp: true, locked: true, lockMine: 'approved',
    otherName: 'Kristiina', deposit: 65750, transferDone: true, toSort: 0, pending: 0, pendingCount: 0,
    sortOverdue: false, walletBudget: 80000, daysSinceCheckin: 2,
  };
  const id = (changes) => nextStep({ ...base, ...changes })?.id ?? null;
  assert.equal(id({}), null); // all done
  assert.equal(id({ close: { key: '2026-11', label: 'November 2026', mine: 'waiting' } }), 'close');
  assert.equal(id({ close: { key: '2026-11', label: 'November 2026', mine: 'approved' } }), null); // waiting for the other one
  assert.equal(id({ setUp: false, locked: false, lockMine: 'waiting' }), 'setup');
  assert.equal(id({ locked: false, lockMine: 'waiting' }), 'approve');
  assert.match(nextStep({ ...base, locked: false, lockMine: 'stale' }).text, /approve again/);
  assert.equal(id({ locked: false, lockMine: 'approved', toSort: 3 }), 'sort'); // approved, waiting: weekly steps go on
  assert.equal(id({ transferDone: false }), 'transfer');
  assert.equal(nextStep({ ...base, transferDone: false }).amount, 65750);
  assert.equal(id({ transferDone: false, locked: false, lockMine: 'approved' }), null); // no transfer before the lock
  assert.equal(id({ toSort: 1, pending: 4210 }), 'sort'); // sort first, then withdraw
  assert.equal(nextStep({ ...base, toSort: 1 }).text, 'Sort 1 purchase: common or personal');
  const w = nextStep({ ...base, pending: 4210, pendingCount: 2 });
  assert.equal(w.id, 'withdraw');
  assert.equal(w.amount, 4210);
  assert.equal(w.text, 'Withdraw 42,10 € from the pocket');
  assert.equal(id({ sortOverdue: true }), 'import');
  assert.equal(id({ daysSinceCheckin: 7 }), 'checkin');
  assert.equal(id({ daysSinceCheckin: null, dayOfMonth: 6 }), null); // first week: no check-in nag yet
  assert.equal(id({ daysSinceCheckin: null, dayOfMonth: 7 }), 'checkin');
  assert.equal(id({ daysSinceCheckin: 9, walletBudget: 0 }), null);
});

import { barHasAction } from '../js/lib/nextstep.js';
import { findConflicts, changedFields } from '../js/lib/merge.js';
import { describeConflict, conflictText } from '../js/lib/conflicts.js';
import { setAmountsHidden } from '../js/lib/money.js';

test('barHasAction: the notice only gives the reason when the bar has its action', () => {
  assert.equal(barHasAction({ id: 'approve' }, 'lock'), true);
  assert.equal(barHasAction({ id: 'transfer' }, 'lock'), false);
  assert.equal(barHasAction({ id: 'close' }, 'close'), true);
  for (const id of ['sort', 'withdraw', 'import']) assert.equal(barHasAction({ id }, 'sort'), true);
  assert.equal(barHasAction({ id: 'checkin' }, 'sort'), false);
  assert.equal(barHasAction(null, 'lock'), false);
  assert.equal(barHasAction({ id: 'approve' }, 'nonsense'), false);
});

test('findConflicts: tells the person whose change was replaced, not after an ordinary later edit', () => {
  const v0 = { id: 'fx1', type: 'fixed', month: '2026-12', name: 'Rent', amount: 50000, updatedAt: '2026-12-01T10:00:00.000Z', by: 'k', base: null };
  const mine = { ...v0, amount: 51000, updatedAt: '2026-12-02T10:00:00.000Z', by: 't', base: v0.updatedAt };
  // 1. Mine still waiting to sync, theirs is newer.
  const theirsBlind = { ...v0, amount: 52000, updatedAt: '2026-12-02T11:00:00.000Z', by: 'k', base: v0.updatedAt };
  let c = findConflicts({ fx1: mine }, [theirsBlind], 't', new Set(['fx1']));
  assert.equal(c.length, 1);
  assert.deepEqual(c[0].fields, ['amount']);
  // 2. Mine was synced, theirs built on the version before mine.
  c = findConflicts({ fx1: mine }, [theirsBlind], 't', new Set());
  assert.equal(c.length, 1);
  // Ordinary later edit: they had seen mine (base = my updatedAt).
  const theirsSeen = { ...theirsBlind, base: mine.updatedAt };
  assert.equal(findConflicts({ fx1: mine }, [theirsSeen], 't').length, 0);
  // Older app without base, and mine already synced: no message (can't tell).
  assert.equal(findConflicts({ fx1: mine }, [{ ...theirsBlind, base: undefined }], 't').length, 0);
  // Theirs is older than mine: mine wins, nothing lost here.
  assert.equal(findConflicts({ fx1: mine }, [{ ...theirsBlind, updatedAt: '2026-12-02T09:00:00.000Z' }], 't', new Set(['fx1'])).length, 0);
  // Both typed the same amount: nothing lost.
  assert.equal(findConflicts({ fx1: mine }, [{ ...theirsBlind, amount: 51000 }], 't', new Set(['fx1'])).length, 0);
  // My own change coming back, or the local version wasn't mine.
  assert.equal(findConflicts({ fx1: mine }, [{ ...theirsBlind, by: 't' }], 't', new Set(['fx1'])).length, 0);
  assert.equal(findConflicts({ fx1: v0 }, [theirsBlind], 't', new Set(['fx1'])).length, 0);
  // Approvals are per person and never collide here.
  const vote = { id: 'lockvote:2026-12:t', type: 'lockvote', want: 'lock', updatedAt: '2026-12-02T10:00:00.000Z', by: 't' };
  assert.equal(findConflicts({ [vote.id]: vote }, [{ ...vote, by: 'k', want: 'unlock', updatedAt: '2026-12-03T10:00:00.000Z' }], 't', new Set([vote.id])).length, 0);
});

test('changedFields: ignores bookkeeping and the automatic lock fields', () => {
  const a = { id: 'month:2026-12', type: 'month', walletBudget: 80000, locked: true, lockedAt: 'x', updatedAt: '1', by: 't' };
  assert.deepEqual(changedFields(a, { ...a, lockedAt: 'y', updatedAt: '2', by: 'k', base: '1' }), []);
  assert.deepEqual(changedFields(a, { ...a, walletBudget: 90000 }), ['walletBudget']);
  assert.deepEqual(changedFields({ ...a, deleted: false }, { ...a }), []); // missing = not deleted
});

test('conflict messages name what changed and both values', () => {
  const names = { t: 'Tõnis', k: 'Kristiina' };
  const mine = { id: 'fx1', type: 'fixed', month: '2026-12', name: 'Rent', amount: 51000 };
  const theirs = { ...mine, amount: 52000 };
  const d = describeConflict({ type: 'fixed', mine, theirs, fields: ['amount'] }, names);
  assert.equal(d.what, 'the fixed cost "Rent" (December 2026)');
  assert.equal(d.mine.replace(' ', ' '), '510,00 €');
  assert.equal(d.theirs.replace(' ', ' '), '520,00 €');
  const t = conflictText({ kind: 'value', type: 'fixed', mine, theirs, fields: ['amount'] }, names, 'Kristiina').replace(/ /g, ' ');
  assert.equal(t, 'You and Kristiina both changed the fixed cost "Rent" (December 2026). Kristiina\'s change was kept: 520,00 € (yours: 510,00 €).');
  const ticked = describeConflict({ type: 'transfer', mine: { type: 'transfer', person: 't', month: '2026-12', done: true }, theirs: { type: 'transfer', person: 't', month: '2026-12', done: false }, fields: ['done'] }, names);
  assert.deepEqual(ticked, { what: "Tõnis's transfer for December 2026", mine: 'ticked', theirs: 'not ticked' });
  assert.match(conflictText({ kind: 'value', mine, theirs: { ...theirs, deleted: true }, fields: ['deleted'] }, names, 'Kristiina'), /Kristiina deleted the fixed cost "Rent" .* stays deleted/);
  assert.match(conflictText({ kind: 'approval', month: '2026-12', close: false }, names, 'Kristiina'), /changed the December 2026 budget after you approved it/);
  assert.match(conflictText({ kind: 'approval', month: '2026-11', close: true }, names, 'Kristiina'), /after you closed it down/);
});

test('Hide amounts: money shows as dots, parsing and inputs keep the numbers', () => {
  setAmountsHidden(true);
  try {
    assert.equal(formatCents(123456), '••• €');
    assert.equal(centsToInput(123456), '1234,56');
    assert.equal(parseCents('12,30'), 1230);
  } finally {
    setAmountsHidden(false);
  }
  assert.equal(formatCents(123456).replace(' ', ' '), '1.234,56 €');
});

// ---------- month picker (js/lib/monthlist.js) ----------
import { monthsToShow, monthStatus } from '../js/lib/monthlist.js';

test('month picker lists whole years from the first data, ending two months ahead', () => {
  const years = monthsToShow({ setUp: ['2026-10', '2026-11'], currentKey: '2026-12', todayKey: '2026-12' });
  assert.deepEqual(years.map((y) => y.year), [2026, 2027]);
  assert.equal(years[0].months.length, 12);
  assert.equal(years[0].months[0], '2026-01');
  assert.deepEqual(years[1].months, ['2027-01', '2027-02']);
});

test('month picker reaches older data and a chosen month far ahead', () => {
  const years = monthsToShow({ setUp: ['2024-05'], currentKey: '2027-06', todayKey: '2026-03' });
  assert.deepEqual(years.map((y) => y.year), [2024, 2025, 2026, 2027]);
  assert.equal(years[3].months.at(-1), '2027-06');
});

test('month status: closed beats locked beats set up', () => {
  const fake = {
    isClosed: (k) => k === 'a',
    isLocked: (k) => k === 'a' || k === 'b',
    monthIsSetUp: (k) => k !== 'd',
  };
  assert.equal(monthStatus('a', fake), 'closed');
  assert.equal(monthStatus('b', fake), 'locked');
  assert.equal(monthStatus('c', fake), 'setup');
  assert.equal(monthStatus('d', fake), 'empty');
});

// ---------- Home's sentence (js/lib/homestatus.js) ----------
import { homeStatus } from '../js/lib/homestatus.js';

test('Home says how the wallet is going in words', () => {
  assert.deepEqual(homeStatus({ pace: 0.936, elapsed: 31, hasData: true }), { level: 'good', text: 'On track' });
  assert.equal(homeStatus({ pace: 1, elapsed: 10, hasData: true }).level, 'good'); // exactly on plan is fine
  assert.deepEqual(homeStatus({ pace: 1.05, elapsed: 10, hasData: true }), { level: 'warn', text: 'Spending a bit fast' });
  assert.deepEqual(homeStatus({ pace: 1.2, elapsed: 10, hasData: true }), { level: 'bad', text: 'Spending too fast' });
  assert.equal(homeStatus({ pace: 0, elapsed: 10, hasData: false }).text, 'No check-in yet');
  assert.equal(homeStatus({ pace: 0, elapsed: 0, hasData: false }).text, "Month hasn't started yet");
});

// ---------- the lines behind a Month by month number ----------
import { monthGridLines } from '../js/lib/rentals.js';
import { potLines } from '../js/lib/pots.js';

test('monthGridLines: the lines behind a cell add up to the cell', () => {
  const txs = [
    { id: 'r1', date: '2026-11-03', amount: 45000, currency: 'EUR', apartment: 'a', category: 'rent' },
    { id: 'r2', date: '2026-10-29', amount: 40000, currency: 'EUR', apartment: 'b', category: 'rent', forMonth: '2026-11' }, // paid early
    { id: 'c1', date: '2026-11-10', amount: -12001, currency: 'EUR', apartment: 'both', category: 'association' }, // halves
    { id: 'c2', date: '2026-11-12', amount: -50000, currency: 'EUR', apartment: 'a',
      parts: [{ category: 'repairs', amount: -30000 }, { category: 'principal', amount: -20000 }] }, // only the cost part
    { id: 's1', date: '2026-11-15', amount: -11000, currency: 'SEK', apartment: 'b', category: 'utilities' }, // 11 SEK/EUR
    { id: 'x1', date: '2026-11-20', amount: -9000, currency: 'EUR', apartment: 'common' }, // not rental
  ];
  const rates = { 2026: 11 };
  const grid = monthGrid(txs, 2026, rates)[10];
  const sum = (list) => list.reduce((s, x) => s + x.eur, 0);
  const costs = monthGridLines(txs, '2026-11', 'costs', rates);
  assert.deepEqual(costs.map((x) => x.t.id), ['s1', 'c2', 'c1']); // newest first
  assert.equal(sum(costs), grid.a.costs + grid.b.costs);
  assert.equal(costs.find((x) => x.t.id === 'c2').eur, -30000);
  assert.equal(costs.find((x) => x.t.id === 's1').eur, -1000);
  assert.equal(sum(monthGridLines(txs, '2026-11', 'rent-a', rates)), grid.a.rent);
  const rentB = monthGridLines(txs, '2026-11', 'rent-b', rates);
  assert.deepEqual(rentB.map((x) => x.t.id), ['r2']);
  assert.equal(sum(rentB), grid.b.rent);
});

test('potLines: the lines behind a Split cell add up to the cell', () => {
  const lines = [
    { id: 'o', date: '2026-10-30', amount: 1000, apartment: 'none' }, // before the start
    { id: 'c', date: '2026-11-02', amount: -90000, apartment: 'common' },
    { id: 'a', date: '2026-11-05', amount: 45000, apartment: 'a' },
    { id: 'b', date: '2026-11-10', amount: -12000, apartment: 'both' },
    { id: 's', date: '2026-11-28', amount: 350000, apartment: 'none' },
    { id: 'u', date: '2026-11-29', amount: -2000, apartment: null },
    { id: 'l', date: '2026-12-01', amount: -500, apartment: 'none' }, // after the balance date
  ];
  const p = { balance: 0, balanceDate: '2026-11-30', start: '2026-11', lines, commonShares: {} };
  const m = potBalances(p).months[0];
  for (const col of ['rental', 'commonOut', 'personalIn']) {
    assert.equal(potLines(p, '2026-11', col).reduce((s, t) => s + t.amount, 0), m[col], col);
  }
  assert.deepEqual(potLines(p, '2026-11', 'personalIn').map((t) => t.id), ['u', 's']);
  assert.deepEqual(potLines(p, '2026-11', 'rental').map((t) => t.id), ['b', 'a']);
});
