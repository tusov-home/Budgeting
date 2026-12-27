# How the money works

Part of the README, moved out so a session reads only what its task needs.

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
