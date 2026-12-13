# Budgeting style

Budgeting's own look and rules (layer 3). Shared phone behaviour (touch sizes, Back, undo, offline, type scale,
contrast) is in `mobile.md` in `tusov-home/app-standards`; where this app stands against it: `docs/STATUS.md`.
The values live at the top of `css/style.css`; this file says what they are for and why.

**Mood:** a clear, trustworthy ledger on warm paper. Calm and factual: numbers first, no decoration, nothing that
makes money feel like a game.

## Colours (light / dark swap values only)

| Token | For |
|---|---|
| `--bg`, `--surface`, `--surface-2` | warm paper page, cards, boxes inside cards |
| `--ink`, `--ink-soft`, `--line` | text, muted text, borders |
| `--accent`, `--accent-soft` | the primary action and the active tab (deep green; light green in dark mode) |
| `--good` / `--warn` / `--bad` (+ `-soft`) | under plan / close to plan / over plan; always with the number or a word |
| `--t-color`, `--k-color`, `--w-color` | Tõnis (blue), Kristiina (magenta), the wallet (olive): who pays or owns a line |

The person colours are the app's signature: anything that belongs to one person carries that person's colour, and
also their name or initial (never colour alone).

## Type, shapes, icons

- **System fonts** (`--font`), no web fonts: fast and familiar. Numbers use the same font (`--num`), right-aligned in
  tables, with the currency or unit next to them.
- Rectangles with slightly rounded corners: `--radius` 12 px panels and dialogs, `--radius-sm` 9 px boxes inside,
  `--r-control` 10 px buttons and inputs, `--r-tag` 6 px tags. Soft shadow in light mode, none in dark.
- Tab icons are simple text symbols (◎ ▤ ⇄ ⌂; ⚙ for Settings in the header), no emoji.

## The app's own rules

- **Calm first:** the app opens on Home, which answers "are we OK, and is there anything to do?" in one sentence and
  one button; figures are one tap away (Details, folds). One message at a time. Four tabs at most (Home, Month,
  Purchases, My money); rarely used pages open from another one. Words before percentages.
- **Two people agree:** locking a month, unlocking, closing down and reopening all need both approvals; the screen
  always shows who has approved and what is still missing.
- **Money is exact:** whole cents in the data, decimal comma accepted, totals that must add up (deposits = wallet
  budget, three pots = the real balance) are shown so the user can see they add up.
- **Private stays private:** device-only data (imported statements, shop memory) and Tõnis-only data (My money) are
  named as such on screen and in Settings → Privacy.
- **One message per screen:** a notice at the top of a page and the next-step bar never ask for the same thing.
  When the bar offers the action, the notice only gives the reason (flat, no ›); otherwise the notice is tappable
  and carries the action itself (`barHasAction` in `js/lib/nextstep.js`).
- **Nobody loses a change silently:** the newer change wins, and the person whose change was replaced is told,
  with "Use mine" to put it back.

## Glossary

Use these words, and only these, on screen, in the README and in the CHANGELOG, so the app always speaks the same
language. When a word changes, change it everywhere.

| Word | Means | Not |
|---|---|---|
| **Wallet** | the shared Revolut account for everyday spending | pocket (except below), account, kitty |
| **Wallet budget** | what you agree to spend from the wallet this month | allowance, limit |
| **Pocket** | only in "withdraw from the pocket": the shared Revolut pocket the common money comes from | |
| **Deposit** | what each person puts into the wallet this month (salary − own costs − private half) | contribution, payment |
| **Fixed cost** | a cost that comes every month (rent, phone), paid by one person or from the wallet | bill, expense |
| **Big cost** | a one-off purchase spread over months, or a yearly/quarterly bill set aside monthly | large expense |
| **Share** | the part of a big cost that counts in one month | instalment |
| **Leftover** | salaries − household costs; split in two as **private money** | savings, surplus |
| **Approve** | say yes to this month's numbers; both approvals **lock** the month | confirm, sign |
| **Lock / Unlock** | the month's budget is fixed / open again; both must agree | freeze, finalise |
| **Close down / Reopen** | at month-end both agree on the final balance; the month is **closed** | archive, finish |
| **Final balance** | the Revolut balance at the end of a month; it becomes the next month's **carry-over** | |
| **Carry-over** | what was left in the wallet from last month | rollover |
| **Check in** | enter the wallet's real balance now | update, sync |
| **Add money** | personal money put into the wallet (record: `topup`) | top up (in text) |
| **Purchase** | one line from a Revolut statement | transaction (on Purchases) |
| **Sort** | mark each purchase **Common** or **Personal** | categorise, classify |
| **Withdraw** | take the common total out of the pocket to your own account | settle, refund |
| **Transfer** | your deposit going into the wallet (Month) | send, pay |
| **Line** | one row of a Swedbank statement (My money) | transaction |
| **Pot** | one part of the salary account on My money → Split: Apartments, Common, Personal | bucket, envelope |
| **Next step** | the one action in the bar above the tabs (G) | task, to-do |
| **Notice** | a line at the top of a page: tappable (with ›) or a reason only | alert, banner |
| **Banner** | a strip under the header for the app itself: update, error, "both changed it", what's new | |
| **Both changed it** | you and the other person changed the same thing before seeing each other's change | conflict (on screen) |
| **Hide amounts** | shows ••• instead of money on this device (Settings, H) | privacy mode |
| **This phone / this device** | data or a setting that never syncs | local |
