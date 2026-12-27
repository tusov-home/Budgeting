# Screens, states and next actions

Part of the README, moved out so a session reads only what its task needs.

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
| My money (was Rentals) | **Only on Tõnis's devices.** Private page for the Swedbank accounts (Estonia EUR, Sweden SEK) and the two rental apartments: **Split** (the salary account in three pots: personal, apartments, common; see `MONEY.md`; tap any number in its Month by month table to see the lines behind it), Overview (balances, upcoming payments, month by month: tap a number for its lines), Sort (import Swedbank CSV, sort lines to apartment + category, suggestions per payee or by your text rules, e.g. a policy number), Find (search and filter sorted lines; the Year table's rows and numbers open it), Bills (recurring payments), Year (income, costs, result and your share per apartment; copy as a table), Setup (names, share, SEK rates, private Sheet) |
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
