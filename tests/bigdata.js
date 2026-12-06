// Two years of MADE-UP data for the speed checks (mobile.md §7: "stays fast with years of data").
// Used by tests/phone.config.json (big_data step). Deterministic, so runs compare: same numbers every time.
// About 24 months × (budget, 8 fixed costs, 4 check-ins, ~45 common purchases, 4 withdrawals) on the
// household side, ~1.000 Swedbank lines on My money, and 1.000 imported purchases on this phone.
async () => {
  const s = await import('/js/state.js');
  const r = await import('/js/rentals/store.js');
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const pad = (n) => String(n).padStart(2, '0');
  const shops = ['Lidl', 'Rewe', 'Edeka', 'Bio Hofladen', 'Bäckerei', 'dm', 'Rossmann', 'Markt', 'Aldi', 'Netto'];
  const fixedNames = ['Rent', 'Electricity', 'Internet', 'Phone T', 'Phone K', 'Insurance', 'Gym', 'Streaming'];

  const now = new Date();
  const months = [];
  for (let i = 24; i >= 1; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
  }

  const changes = [];
  const inbox = {};
  for (const m of months) {
    changes.push({ id: `month:${m}`, type: 'month', month: m, walletBudget: 80000 + Math.round(rnd() * 20000), locked: true, closed: true, lockedAt: `${m}-02T10:00:00Z` });
    s.setIncome(m, 't', 300000 + Math.round(rnd() * 20000));
    s.setIncome(m, 'k', 200000 + Math.round(rnd() * 20000));
    fixedNames.forEach((name, i) => changes.push({
      id: `fixed:big-${m}-${i}`, type: 'fixed', month: m, name, amount: 1000 + Math.round(rnd() * 60000),
      payer: i % 2 ? 'k' : 't', order: i + 1, paid: true,
    }));
    for (const p of ['t', 'k']) changes.push({ id: `transfer:${m}:${p}`, type: 'transfer', month: m, person: p, done: true });
    for (let w = 0; w < 4; w++) {
      const day = pad(5 + w * 7);
      changes.push({ id: `ci-big-${m}-${w}`, type: 'checkin', month: m, date: `${m}-${day}`, balance: 70000 - w * 15000 + Math.round(rnd() * 5000), spent: null, createdAt: `${m}-${day}T19:00:00Z` });
      const stId = `st-big-${m}-${w}`;
      let total = 0;
      for (let k = 0; k < 11; k++) {
        const amount = 300 + Math.round(rnd() * 6000);
        const date = `${m}-${pad(Math.min(28, 1 + w * 7 + (k % 7)))}`;
        const key = `big-${m}-${w}-${k}`;
        total += amount;
        changes.push({ id: `ex_${key}`, type: 'expense', month: m, date, createdAt: `${date}T18:00:00Z`, description: `${pick(shops)} (made up)`, amount, person: k % 2 ? 'k' : 't', settlementId: stId, source: 'revolut' });
        inbox[key] = { key, date, time: '12:00:00', description: `${pick(shops)} (made up)`, amount };
      }
      changes.push({ id: stId, type: 'settlement', month: m, date: `${m}-${pad(7 + w * 7)}`, createdAt: `${m}-${pad(7 + w * 7)}T20:00:00Z`, person: w % 2 ? 'k' : 't', amount: total, count: 11, parts: { [m]: total } });
    }
  }
  s.put(...changes);

  // My money: two accounts' statements, mostly sorted.
  const cats = ['rent', 'management', 'association', 'utilities', 'repairs', 'insurance', 'fees'];
  const txs = [];
  for (const m of months) {
    for (let k = 0; k < 40; k++) {
      const income = k < 4;
      txs.push({ key: `big-${m}-${k}`, date: `${m}-${pad(1 + (k % 28))}`, amount: income ? 65000 : -(500 + Math.round(rnd() * 30000)), currency: 'EUR', party: income ? 'Tenant (made up)' : `${pick(shops)} (made up)`, details: `Made-up line ${k}`, ref: '' });
    }
  }
  r.importStatement({ bank: 'ee', account: 'EE000000000000000000', currency: 'EUR', balance: { date: `${months[months.length - 1]}-28`, amount: 500000 }, transactions: txs });
  const sorted = txs.filter((_, i) => i % 5 !== 0).map((t, i) => ({ id: `rtx:${t.key}`, apartment: i % 3 ? 'a' : 'b', category: t.amount > 0 ? 'rent' : cats[1 + (i % (cats.length - 1))] }));
  r.put(...sorted);

  // This phone's imported purchases (device-only), read at start-up.
  localStorage.setItem('hb.inbox', JSON.stringify({ ...JSON.parse(localStorage.getItem('hb.inbox') || '{}'), ...inbox }));
}
