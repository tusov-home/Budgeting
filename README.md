# Household Budget

A shared household budget for two people, replacing the monthly Google Sheet.
Once a month: enter salaries, the wallet budget and fixed costs, and the app tells each person their
private money and how much to deposit into the shared wallet (Revolut). During the month: check in
with the Revolut balance and see whether you are ahead of or behind plan.

**App address: https://tusov-home.github.io/Budgeting/** (repository `tusov-home/Budgeting`; until October 2026 it was `ttusov-art/Budgeting`, whose old address no longer works).

Setup: see **SETUP.md**. Updates are tested and pushed to this repository directly; after a push, press **Reload** in the app's update banner.

## How the money works

Every month you enter both salaries, agree on the wallet size, and list the fixed costs.

- **Household costs** = fixed costs + this month's share of big costs + wallet budget.
- **Leftover** = both salaries − household costs. It is split **evenly in two** as private money.
- **Deposit into the wallet** = your salary − the costs you pay from your own account − your private half.
  (Kristiina's costs are the old `*`, Tõnis's the old `**`; you pick the payer per cost.)
  Together the two deposits always equal the wallet budget (plus any costs paid from the wallet).
  A negative deposit means that person gets that amount back.
- **Pace** = spent so far ÷ (wallet budget × days elapsed ÷ days in month). Below 100 % = under plan.
- **Check-in** = the actual Revolut balance. Spent = start balance + money added − balance.
- **Start balance** = deposits + carry-over − fixed costs paid from the wallet (ticked as paid).
- **Carry-over** = automatically the previous month's last check-in balance; can be typed over on the
  Month screen (empty = automatic). Check in on the last day of a month for an exact carry-over.
- **Add money** = personal money put into the wallet (e.g. when the pace is too high). Raises the balance,
  never counts as negative spending.
- **Budget vs. actual** always compares spending with the agreed wallet budget only.
- **Lock**: at the start of a month, check the fixed costs and agree on the wallet budget; then **both** approve.
  The month locks when both approvals match the current numbers (changing anything after approving asks for
  approval again). A locked month can't be edited by accident and keeps its big-cost shares. Unlocking also
  needs both: one asks, the other agrees.
- **Purchases paid with private money**: import your Revolut statement each week, mark each purchase
  common or personal, and withdraw the common total from the shared pocket. Common purchases count as
  spent as soon as they are sorted: spent = start + top-ups − balance − withdrawals this month for
  earlier months' purchases + this month's common purchases not yet withdrawn at the check-in.
  Imports take only the month chosen at the top; pending payments are left out until a later
  import, where they count in the month they were paid.
  On Android, a statement generated in Revolut can be shared straight to the app (share target /
  file handler in the manifest; the service worker hands the file to the Purchases screen).
- **Close down**: when a new month starts, both close down last month's wallet on its Home screen.
  The first enters the Revolut balance at the end of the month (the *final balance*), and each confirms all their
  purchases from that month are sorted. When both agree on the same numbers, the month is **closed**: its final
  result (spent vs. budget, final balance = carry-over) is kept, and its check-ins, added money and common purchases
  can't change any more. Its purchases can still be sorted as personal or already settled, and withdrawing still works.
  Reopening needs both, like unlocking.
- **Big costs**: a one-off purchase is spread evenly over N months; a recurring bill (yearly,
  half-yearly, quarterly) sets aside amount ÷ period every month. The share counts as paid by
  whoever pays the bill.

## Salary split (My money → Split)

Tõnis's salary lands on Swedbank Estonia. The fixed costs go out from Revolut.

**To Revolut** (top of Split): this month's one transfer from Swedbank to Revolut = his wallet deposit + the fixed costs
he pays + his big-cost shares (= his salary − his private half). Sent = Swedbank lines of this month sorted as Common;
still to send = transfer − sent. Copy puts the amount on the clipboard.

The pots below show which part of that account's balance is whose:

- **Apartments** = starting amount + every line sorted to an apartment since the start month (rent in, costs, tax, loan out).
- **Common** = starting amount + Tõnis's common share for each month from the start month to the statement's month
  + lines sorted as **Common** (money out, so they lower it). Common share = his salary − his private half
  (Month screen) = his Revolut deposit + the fixed costs and big-cost shares he pays himself. 0 while his salary
  for that month isn't entered. Negative = he sent more than his share.
- **Personal** = real balance (latest statement) − apartments − common. Lines not sorted yet count here.
- Only lines of the chosen account, dated from the 1st of the start month up to the balance date, count.
- Starting point (`rsettings.pots = { accountId, start, apt, common }`): the month and what the apartment and common pots
  held on its 1st. Kept in the private rentals data, never in the household Sheet.

## Screens

Four tabs at most: **Home**, **Month**, **Purchases** and (on Tõnis's devices) **My money**. The app always opens on
Home. Big costs opens from Month (*All big costs*, or `B`), Tax from Purchases, Settings from the ⚙ in the header.

The header names the page on the left; on the right the month as a small chip and the ⚙. Tap the chip (or `M`) for a
list of months by year, each marked closed down ✓, locked 🔒 or set up •, with **This month**. There are no arrows in
the header on purpose: a sideways swipe changes the page, not the month.

Calm by design (after "too much going on" feedback, 2.0.0): **one message at a time** (an error, "both changed it",
a sync problem, a new version, a page's lock or reminder notice, "what's new": only the most important shows, the
others wait; `oneMessage` in `js/main.js`). Plain notices that describe the page (e.g. "October is closed down") always
show. The sync status only appears when something is wrong; the version is in Settings.

| Screen | What it does |
| --- | --- |
| Month | **At a glance** on top: where the month is (Plan → Track → Close down), three numbers (wallet budget, private money each, what the wallet starts with) and the transfers to the wallet (tap when done; on the phone **Open Revolut** copies your amount and asks afterwards whether it's done). **Plan** (until locked): fixed costs, salaries, wallet budget, carry-over, big costs, **lock the budget** (both approve). **Track** (locked): fixed costs fold into one line ("3/8 paid · total", tap to tick), the lock card stays, salaries and big costs fold under *Planned numbers*. *How it adds up* (the full sums) is folded in both. "Copy last month" |
| Home (address `#wallet`; replaced the Wallet page) | One sentence with a colour (*On track* / *Spending a bit fast* / *Spending too fast*, `js/lib/homestatus.js`), what is left ("left for 9 days · about 45 € a day"), the meter, and the **one next step** as a button (or "Nothing to do right now ✓"). Everything else under **Details**: spent of the budget, pace in %, balance line, daily/weekly figures, **Check in balance** (`C`), **+ Add money** (`A`), this month's entries. For a past month: **close down** (both), then the final result |
| Purchases | Helper for the check-in, in steps: 1. import and sort, 2. withdraw; reminds after 7 days without sorting. Import the Revolut CSV, sort purchases into common/personal (with suggestions per shop), withdraw the common total; "Already settled before…" clears old purchases without affecting suggestions; recent withdrawals |
| Big costs (from Month) | Spread purchases and recurring bills |
| Tax (from Purchases) | The year's household items for the joint German tax return: household services and craftsmen (§ 35a; labour part, invoice, cash check, estimated credit) and work items per person. Marked on common purchases and big costs, or added (e.g. from the landlord's utility statement). Copy as a table. |
| My money (was Rentals) | **Only on Tõnis's devices.** Private page for the Swedbank accounts (Estonia EUR, Sweden SEK) and the two rental apartments: **Split** (the salary account in three pots: personal, apartments, common; see below; tap any number in its Month by month table to see the lines behind it), Overview (balances, upcoming payments, month by month: tap a number for its lines), Sort (import Swedbank CSV, sort lines to apartment + category, suggestions per payee or by your text rules, e.g. a policy number), Find (search and filter sorted lines; the Year table's rows and numbers open it), Bills (recurring payments), Year (income, costs, result and your share per apartment; copy as a table), Setup (names, share, SEK rates, private Sheet) |
| Settings (⚙ in the header) | Names, whose phone, **Hide amounts** (this phone: ••• instead of money, also `H`), sync, backup, shortcuts, privacy |

## States and next actions

**The next step** of the routines, with a button that does it (`G` on the keyboard): on Home inside the page (the
card's lower half; "Nothing to do right now ✓" when nothing is due), on every other page as a bar above the tabs (a
floating strip on the laptop) that hides when nothing is due.
`js/lib/nextstep.js` decides, in this order (tested in `tests/lib.test.mjs`):

| # | When | Bar says | Button does |
| --- | --- | --- | --- |
| 1 | Last month over, not closed down by you | Close down October 2026 | Home of that month (close-down card) |
| 2 | This month not set up | Set up December 2026 | Month |
| 3 | Not locked, you haven't approved (or numbers changed) | Approve the December 2026 budget | Month, lock card highlighted |
| 4 | Locked, your deposit not ticked | Transfer 650,00 € to the wallet | **Copy & open Revolut**; on return: "Transferred? · Yes, mark done" |
| 5 | Imported purchases waiting | Sort 3 purchases | Purchases, at the list |
| 6 | Your common purchases not withdrawn | Withdraw 33,80 € from the pocket | **Copy & open Revolut**; on return: "Withdrawn? · Yes, record it" |
| 7 | Last full sort over a week ago | Import this week's Revolut statement | Import dialog |
| 8 | Locked, no check-in for 7 days (from day 7) | Check in the wallet balance | Check-in form (no "sorted?" question: all is sorted) |

Once you approved and wait for the other one, steps 5–8 go on; the lock message at the top of Month/Home shows
who you wait for. On the laptop (no Revolut app) the money buttons say **Copy amount** and ask at once.

**Review pop-up:** sorting the last purchase (on Purchases) opens *All sorted. Quick review*: your common
purchases, **Put back** on each, the total, and **Copy … & open Revolut** / Later. It never replaces a form you
opened, and doesn't open if you left Purchases; the bar then still shows the withdrawal.

Per screen, the top of the page carries what someone waits for: lock request or "not locked yet" (Month, Home),
close-down reminder, sort reminder (Home, Purchases). **One message per screen:** when the bar already offers the
action (approve, close down, sort/withdraw/import), the notice only gives the reason, flat and without ›; otherwise it
is tappable and carries the action (`barHasAction` in `js/lib/nextstep.js`, `barOffers` in `js/ui/nextfacts.js`).

**What's new:** once after an update, a line under the header shows `WHATS_NEW` from `js/version.js` (`{ version, text }`: shown once to a phone that hasn't seen that version yet; OK hides it;
`hb.seenVersion` remembers it). A phone without data just remembers the version. Empty lists say what to do (e.g. "Import CSV").

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `1` … `5` | Tabs: Home / Month / Purchases / (My money), then Settings. My money only shows on Tõnis's devices, so Settings is `5` there and `4` on Kristiina's |
| `B` | Big costs |
| `G` | Do the next step (the button on Home, the bar above the tabs elsewhere) |
| `I` | Import Revolut statement (on Rentals: Swedbank statement) |
| `←` `→` | Previous / next month |
| `M` | Choose month (the month chip) |
| `T` | Jump to this month |
| `C` | Check in the Revolut balance |
| `A` | Add money to the wallet |
| `N` | Add big cost (on Big costs); on Rentals: add by hand, or a recurring payment on Bills |
| `/` | Search sorted lines (Rentals → Find; Tõnis's devices only) |
| `F` | Add fixed cost |
| `Ctrl+Z` / `Ctrl+Y` (or `Ctrl+Shift+Z`) | Undo / redo (on Rentals: the rentals data) |
| `Ctrl+S` | Sync now (on Rentals: the private Sheet) |
| `Enter` / `Esc` | Save / close a form |
| `?` | Show shortcuts |

Shortcuts don't fire while you type in a field.

On a phone, **swipe left / right** to move between the screens.

## Files

```
CLAUDE.md              working rules for Claude sessions
docs/STYLE.md          Budgeting's own look and rules (shared phone rules: mobile.md in app-standards)
docs/STATUS.md         where Budgeting stands against the phone standard
index.html             page structure
css/style.css          the look (light + dark mode)
js/errors.js           safety net: catches errors (plain script, loads first), local error log, "Something went wrong" banner
js/main.js             starts the app, routing, wires modules together
js/state.js            data model; the only place that changes data (incl. undo/redo)
js/storage.js          storage on this device, backup file format
js/purchases.js        imported transactions (this phone only), sorting, shop memory
js/sync.js             sync with the Google Sheet
js/conflicts.js        "both changed it": looks before and after each merge, keeps the messages (this phone only)
js/ui/savebanner.js    the "Not saved" banner when the device's storage is full: Download backup / Try again
js/ui/conflictbanner.js the "both changed it" banner: Use mine / OK, keep it / Review the budget
js/version.js          APP_VERSION (MAJOR.MINOR.PATCH, also in version.json) and WHATS_NEW (`{ version, text }`: the one line shown after an update)
js/lib/money.js        cents, parsing "12,30", formatting
js/lib/months.js       month keys like "2026-10"
js/lib/homestatus.js   Home's one sentence: on track / a bit fast / too fast (pure)
js/lib/monthlist.js    which months the month list shows, and each one's state (pure)
js/lib/budget.js       deposits, big-cost shares, pace (pure functions)
js/lib/merge.js        merging records from two phones; finding "both changed it" (findConflicts)
js/lib/conflicts.js    the words of a "both changed it" message (pure)
js/lib/nextstep.js     the one next action of the routines (pure)
js/lib/versions.js     comparing app versions (date + letter and MAJOR.MINOR.PATCH)
js/ui/*.js             one file per screen + form dialog, shortcuts, helpers
js/ui/monthpicker.js   the month chip's list (in the form dialog)
js/ui/closedown.js     closing down last month's wallet (card, result, reminder)
js/ui/nextbar.js       the next-step bar above the tabs: draws it, runs the step
js/ui/nextfacts.js     the facts the bar decides from; barOffers() tells a notice to give only the reason
js/ui/keyboard.js      while typing on a phone the tab bar and next-step bar step aside
js/ui/revolut.js       "Copy & open Revolut" and the question on the way back
js/ui/lockrequest.js   lock message at the top of Month and Home (request, not locked yet, waiting for); goes to the lock card
js/lib/tax.js          tax kinds, labour part, warnings, totals and credit estimate (pure)
js/ui/taxfields.js     the "For the tax return" form fields (purchases, big costs, tax items)
js/ui/tax.js           the Tax page (#tax)
js/lib/swedbank.js     reading Swedbank Estonia / Sweden CSV statements (pure)
js/lib/rentals.js      rental categories, year and month totals, recurring payments (pure)
js/lib/pots.js         salary split: apartments / common / personal pots (pure)
js/rentals/store.js    Rentals data (own records "hr.*", never in the household Sheet)
js/rentals/sync.js     sync with Tõnis's private Sheet
js/ui/rentals/         the My money screen: index (sections), split, overview, sort, find, bills, year, setup
apps-script/Code.gs    the backend you paste into the Google Sheet
sw.js, manifest.webmanifest, icons/   offline start (APP_FILES: every file, saved at install) and "Add to Home screen"
tests/                 unit tests + Playwright end-to-end tests (made-up data)
```

### Data model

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

## Tests

```
python3 ../app-standards/tests/lint.py   # reads the code for mistakes (app-standards README, Lint)
node --test tests/lib.test.mjs     # logic
python3 tests/app.spec.py          # app on Pixel 7 + 1366 px laptop, incl. two-phone sync (fake Sheet)
python3 tests/update.spec.py       # a new version arrives on reload despite GitHub's caching
python3 tests/close.spec.py        # closing down last month on two phones, reopening
python3 tests/tax.spec.py          # Tax page: marking purchases and big costs, utility statement, warnings, shared
python3 tests/rentals.spec.py      # Rentals: only for Tõnis, Swedbank import, sorting, bills, year, private Sheet
python3 tests/split.spec.py        # My money → Split: the three pots, Common/Personal sorting, phones 340–412 px, laptop
python3 ../app-standards/tests/phone_checks.py tests/phone.config.json   # shared phone checks incl. speed (clone tusov-home/app-standards next to this folder)
python3 tests/nextstep.spec.py     # next-step bar through the whole routine, review pop-up, G key, laptop, 340–412 px
python3 tests/bothchanged.spec.py # both changed it (unsent / sent-but-unseen / approval), Use mine, Hide amounts, What's new
python3 tests/save.spec.py         # full storage and failed copies are said; nothing goes missing
python3 tests/mobile.spec.py       # phone standard: 44 px targets, 12 px text, Forget dialog, bars while typing, error net, CSP, form drafts, offline, 340/360/412 px
```

Test data in `tests/fixtures/` and `tests/bigdata.js` (two years of records for the speed checks) is made up.

## Privacy

- Imported bank statements and purchases marked personal stay on the phone that imported them.
- Data is kept in the browser on each phone and in **your own** Google Sheet via **your own** Apps Script.
- The sync key is stored only on the phones and in the script's properties, never in this repository or in backups.
- **Rentals** data never goes into the shared household Sheet: it stays in the browser and, if set up, in Tõnis's own private Sheet. The tab only shows on devices set to Tõnis. Swedbank statements are read in the app; the files are not uploaded.
- No analytics, no tracking, no third-party code or fonts. A **content security policy** in `index.html` lets the page talk only to itself and Google Apps Script.
- **Error log** (`hb.errors`, last 20) and **form draft** (`hb.draft`, one form, 7 days) stay on the phone, are never synced or backed up; the error log can be copied or cleared in Settings → Privacy.
- "Forget this phone" in Settings removes everything locally; delete the Sheet to remove the rest.

## Credits

No third-party libraries. System fonts. Built with Claude.
