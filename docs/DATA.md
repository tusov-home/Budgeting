# Data model

Part of the README, moved out so a session reads only what its task needs.

## Records

Everything is a flat list of **records**, each with `id`, `type`, `updatedAt`, `deleted`, `by`:
`settings`, `month` (wallet budget), `income` (one per person per month, so both phones can enter theirs at once), `fixed`, `spread`, `checkin` (balance), `topup` (money added), `transfer` (deposit done, one per person per month), `lockvote` (each person's approval or unlock request, with a fingerprint of the approved numbers), `closevote` (each person's close-down or reopen request, with a fingerprint of the final result; the final balance is a `checkin` with `final: true`, and a closed month has `closed` and `closedResult` on its `month` record), `expense` (a common purchase paid with private money), `settlement` (a withdrawal from the pocket, with the months it covers). Imported bank transactions and the per-shop memory are kept only on the phone (`hb.inbox`, `hb.shops`), never synced. Amounts are whole
cents. Deleting marks a record `deleted` so the deletion can reach the other phone. When both phones
changed the same record, the newer change wins, and **the person whose change was replaced is told** (banner
under the header: "You and Kristiina both changed …: Kristiina's change was kept: 520,00 € (yours: 500,00 €)", with
**Use mine** and **OK, keep it**). Every change carries `base`: the `updatedAt` of the last synced version it was built
on (edits while still waiting to sync keep the same base). A change of mine lost when (1) it hadn't been sent yet and a
newer one from the other phone arrives, or (2) the other phone's newer change has a `base` older than my version (they
hadn't seen mine). The same message appears when the other person's change made my lock approval or close-down stale.
Messages wait on this phone only (`hb.conflicts`). Older records without `base` never raise a message.

**Rentals** (Tõnis only) has its own records, stored as `hr.*` in the browser and synced to a separate private Sheet:
`rsettings` (apartment names, your share, SEK per EUR per year), `racct` (account with its latest balance from a statement),
`rtx` (one transaction; `apartment` null until sorted, then `a`, `b`, `both`, `common` (household money: Revolut transfer, shared bills) or `none` (personal), plus a `category`;
`forMonth` (YYYY-MM) when a payment is for another month, used by Month by month; a split payment also has `parts: [{ category, amount }]`, e.g. rent + utilities, remembered as `split: { firstAmount, category2 }` with the payee or rule),
`rpayee` (remembered choice per payee, and per payee + exact description; a payee used for both apartments is marked `mixed` and not guessed),
`rrule` (your rule: lines whose payee, description or reference number contain `text`, optionally only with an amount between `min` and `max`, go to an apartment and category; a rule with an amount range wins, then the longest text),
`rbill` (recurring payment), `rpaid` (a payment marked as paid by hand).
