# Changelog

## 2.1.4
- Fix: when data saved on this device could not be read (damaged), the app took it for empty, and the next change was written over it. Its text is now put aside and a message says so, with **Download the copy** and **Delete the copy** (Undo). With sync set up, the app fetches everything from the Sheet again. Also for My money.
- Fix: when only the list of unsent changes could not be read, those changes never reached the other phone. The app now sends everything once.
- Tests: `tests/save.spec.py` damages the saved data on purpose, also with a full storage and with the Sheet connected.

## 2.1.3
- Fix: when this app's storage on the device is full, a change showed on screen but was gone after closing the app, and nothing said so. A message now stays until it is saved, with **Download backup** and **Try again**. Also for My money.
- Fix: with a full storage, a change that arrived from the other phone could stay missing on this device for good. The app now fetches it again.
- Fix: when copying an amount failed, the app still said "Copied", so an older amount could be pasted in Revolut or Swedbank. It now says that the amount is not copied, and which amount to type. The same for the error log.
- My money now saves through the same module as the household data (`js/storage.js`). New test: `tests/save.spec.py`.

## 2.1.2
- Fix: `I` (import) and the **Import** step sometimes did nothing: the file picker was asked for before Purchases was drawn. Both now wait for the page. Found by the first test run on GitHub.

## 2.1.1
- Fix: the page behind an open form or dialog scrolled when your finger dragged beside it. It now stays still and keeps its place.
- Fix: updating Budgeting threw away Kitchen's offline copy (both apps live on one web address), so Kitchen did not open without internet until it had been online again. Each app now removes only its own old copies, and a bank statement you just shared to the app survives an update.
- Tests: one check of `app.spec.py` was out of date since 2.0.0 (Home leaves out the lock notice when its step says the same) and passed only when it looked before Home was drawn; it now waits for Home. New check in `update.spec.py`: Kitchen's saved copy survives an update.
- Test data and help texts name only made-up streets, companies and invoice numbers.

## 2.1.0
- **My money → Month by month: tap a number to see what is behind it.** On Split and on Overview every amount opens a list of the exact lines that make it up, with a total that matches the cell (a flat's half of a "Both" line, only the cost part of a split line, SEK converted). Unsorted lines show as *Not sorted yet*; tap any line to sort or change it. *Common share* opens its parts from the Month screen (deposit, fixed costs, big-cost shares) with **Open Month**.
- The table and the list use the same counting code (`gridShare` in `js/lib/rentals.js`, `potColumn` in `js/lib/pots.js`), so they can't disagree; new unit tests check that the lines add up to each cell.

## 2.0.0
Calmer app, after Kristiina's feedback ("too much going on"). A relearn, hence the new major version; no data changes.
- **Home replaces Wallet** and is where the app always opens: one sentence with a colour (*On track*, *Spending a bit fast*, *Spending too fast*), what is left ("left for 9 days · about 45 € a day"), the meter, and your **one next step** as a button, or "Nothing to do right now ✓". Figures, pace in %, check-ins, added money and the **Check in** / **Add money** buttons are under **Details** (`C` and `A` still work anywhere).
- **One message at a time:** errors, "both changed it", sync problems, a new version, lock and reminder notices and "what's new" no longer stack up; only the most important shows and the next one appears when it's dealt with. On Home a notice that would only repeat the step's reason is left out.
- **Four tabs:** Home, Month, Purchases (and My money on Tõnis's phone). Big costs opens from Month (*All big costs*, or `B`), Settings is the ⚙ in the header. Number keys: `1` Home, `2` Month, `3` Purchases, then My money / Settings.
- **Technical bits out of sight:** the sync status only shows when something is wrong; the version number is in Settings.
- Words before figures: "93,6 % of the expected pace" moved into Details; Home says it in a sentence.

## 1.1.0
- **Month chip instead of the big month title with arrows:** the header shows the page's name on the left and the month as a small chip on the right. Tapping it (or `M`) opens a list of months by year, each marked ✓ closed down, 🔒 locked or • set up, with **This month**. The arrows made the header look swipeable, but a swipe changes the page; now nothing invites that. `←` `→` and `T` still work on the laptop.
- **Month starts with "At a glance":** where the month is (Plan → Track → Close down), three numbers (wallet budget, private money each, what the wallet starts with) and the two transfers.
- **Plan, then Track:** while the budget isn't locked, everything to fill in is open as before. Once it is locked, fixed costs fold into one line ("3/8 paid · 716,00 €", tap to open and tick), and salaries, wallet budget and big costs fold under *Planned numbers*. The full sums are under *How it adds up* (folded). An opened section stays open while you work.
- Each page now has one heading (`h1`) with its name, for screen readers.

## 1.0.1
- **Cleanup:** the "both changed it" logic moved out of `js/state.js` (604 → 554 lines) into `js/conflicts.js`, and its banner out of `js/main.js` (492 → 446 lines) into `js/ui/conflictbanner.js`. `state.js` is back to only holding and changing the data; `sync.js` asks `conflicts.js` to look before and after each merge. No change in behaviour.
- Fix: the "What's new" line now remembers which version it is about, so a later release without news doesn't hide it from a phone that hasn't seen it yet, and doesn't show it twice.

## 1.0.0
- **Version numbers now look like 1.0.0** (MAJOR.MINOR.PATCH). The update banner already counted 1.0.0 as newer than any date version.
- **One message per screen:** when the next-step bar already offers the action, the notice at the top only says why. E.g. Month: "The December 2026 budget isn't locked yet: deposits and the wallet budget can still change until you both approve it." with **Approve the December 2026 budget · Review** in the bar. Same for "Kristiina approved …", the close-down reminder and the sort reminders. When the bar shows something else, the notice stays tappable with its action.
- **"Both changed it":** when you and Kristiina change the same amount, tick or entry before seeing each other's change, the newer change still wins, but the person whose change was replaced now sees: "You and Kristiina both changed the fixed cost "Rent" (December 2026). Kristiina's change was kept: 520,00 € (yours: 500,00 €)." with **Use mine** (puts yours back, Undo works) and **OK, keep it**. Also when her change makes your approval or close-down stale: "… changed the December 2026 budget after you approved it … approve again" with **Review the budget**. Works with changes made from now on (no Sheet or Apps Script change).
- **What's new:** after an update, one line under the header says what changed (once; OK hides it).
- **Hide amounts:** Settings → Hide amounts (or `H`) shows ••• instead of money on this phone; money fields show dots until you tap them.
- **Glossary** in `docs/STYLE.md`: the app's words (wallet, deposit, approve, close down, sort, withdraw, …) and the words not to use.

## 2026-12-06 h
- **Faster with years of data:** the data stores keep each kind of record ready instead of searching all records again for every line. With two years of made-up data on a phone slowed down 4×, My money → Sort now answers in 72 ms (was 216 ms) and opening My money takes 65 ms (was 183 ms).
- New **speed checks** (shared phone checks): start until usable (0,3 s), no layout jumps, every page within 200 ms, every listed tap within 200 ms, also with two years of made-up data (`tests/bigdata.js`).

## 2026-12-06 g
- Runs the **shared phone checks** from `tusov-home/app-standards` (`tests/phone.config.json`): tap sizes, text size, widths, landscape, 200 % text, typing, CSP, error banner, offline and an automatic accessibility check (axe), on every page and four dialogs. All 54 pass.
- Accessibility fixes it found: amber and green status text a little darker (contrast 4.9:1 and 5.0:1 on their tinted backgrounds), the underlined action in notices in text colour with a coloured underline, initials badges (TT/KM) and the version in the sync chip in stronger colours, and fixed-cost rows now tell screen readers their visible text ("Edit TT Rent 500,00 €").

## 2026-12-06 f
- **Typing on the phone:** the tab bar and the next-step bar step aside while a field has focus, so the keyboard leaves room for what you type; a focused field is never left behind a bar.
- **Safety net for errors:** if something breaks, a banner says "Something went wrong. Your data is safe." with **Reload** and **Copy details**. A short note goes into a local error log (this phone only, last 20; Settings → Privacy: copy or clear).
- **Content security policy:** the page may only load its own files and talk to Google Apps Script, so even a bug can't send data anywhere else.
- **Forms survive the app being closed:** what you typed into an open form is kept on the phone; after a restart the app says so, and opening the same form fills it in again ("Start empty" throws it away). Saving or cancelling deletes it.
- Fix: closing a form with Esc/Back and opening another one right away could leave the first one's "closed" event to the second.

## 2026-12-06 e
- **My money sections all visible at once:** Split, Overview, Sort, Find / Bills, Year, Setup in two rows on a phone (one row when there is room). No more swiping the section names to reach Setup.
- **Swiping inside something that scrolls sideways** (e.g. the wide Year table) scrolls that thing and no longer flips to the next screen.

## 2026-12-06 d
- **Next-step bar** above the tabs on every page: the one next thing to do in your routines, with a button that does it, so nothing needs scrolling or searching. Covers close-down, month setup, approving, your transfer to the wallet, sorting, withdrawing, importing and the weekly check-in (order in the README under *States and next actions*). `G` does it on the laptop.
- **Review pop-up after the last sort:** your common purchases with **Put back**, the total, and **Copy … & open Revolut**: one tap copies the amount and opens Revolut. Back in the app, "Withdrawn 33,80 €? · Yes, record it" records the withdrawal.
- The withdraw card on Purchases has the same Copy & open Revolut button (above "✓ I've withdrawn it").
- The check-in from the bar skips the "Are the latest purchases sorted?" question (the bar offers it only when everything is sorted).

## 2026-12-06 c
- **The budget approval message is now also at the top of Month** (the landing page until the month is locked), not only on Wallet: "The budget for December 2026 is not locked yet · Check it and approve it together".
- After you approve, it says who you are waiting for: "You approved the December 2026 budget. Waiting for Kristiina." Same on Wallet.
- Tapping it scrolls to the lock card and highlights it. It disappears once the budget is locked.

## 2026-12-06 b
- **Lock requests on top of the landing page:** when the other person has approved the month's budget and you haven't, "Kristiina approved the December 2026 budget · Check it and approve too" is the first thing on Month. When the budget is locked and they ask to unlock, the request is the first thing on Wallet. On Wallet the request replaces the plain "not locked yet" notice.
- Tapping a lock notice opens Month, scrolls to the lock card and briefly highlights it.
- **Tappable notices look tappable:** a border, the action underlined on its own line, and a › disc on the right; pressing gives feedback. Requests from the other person use the green accent, reminders stay amber. Information-only notices stay flat (no border, no ›), so the look tells them apart. Applies to the lock, close-down and sort reminders.

## 2026-12-06 a
Brought up to the shared phone standard (`mobile.md`). No change to data or the Sheet.
- **Bigger tap targets:** everything tappable is at least 44 px (icon buttons, small buttons, Common/Personal chips, My money section tabs, form choices, month title, list rows, "How to export" and "Sorted away" openers, toast buttons, the sync chip). The Month check boxes keep their look with a 44 px tap area around them.
- **No text under 12 px** (tags, badges and the six-tab labels were 11 px; on a 340 px phone two tab labels now wrap onto two lines).
- **No more browser question boxes:** Purchases → **Put all back** happens at once with **Undo**; Settings → **Forget this phone** asks in the app's own dialog with *Keep data* / *Forget this phone*.
- **Offline from the first visit:** the service worker saves every app file when it installs (`APP_FILES` in `sw.js`), so even My money works offline before it was ever opened. A unit test fails if a new JS file is missing from the list.
- **Ready for version numbers like 1.0.0:** the update banner now understands both schemes and counts 1.0.0 as newer than any date version. The switch itself comes with the next release, once both phones run this one.
- Fix: the Tax card's **Open** button on Purchases looked like a blue link.
- New test `tests/mobile.spec.py`: tap targets and text size on every page and in a form, the Forget dialog, offline start, no sideways scrolling at 340/360/412 px in light and dark.

## 2026-12-05 b
- My money → Split starts with **To Revolut**: this month's one transfer from Swedbank to Revolut. The fixed costs go out from Revolut, so it is your wallet deposit + the fixed costs you pay + your big-cost shares, listed line by line.
  - Shows what was already sent this month (Swedbank lines sorted as **Common**) and what is still to send; **Copy** puts the amount on the clipboard for the Swedbank app.
  - Says whether the month is locked yet (the amount can still change until both approve it on Month), and mentions earlier months still owing.

## 2026-12-05 a
- **Rentals is now "My money"** (still only on Tõnis's devices, same private Sheet).
- **New: Split** (My money's first section): your Swedbank salary account in three pots that always add up to the real balance:
  - **Apartments**: rental money: every line sorted to an apartment (rent in, fees, repairs, tax, loan out).
  - **Common**: your household share from the Month screen (your salary − your private half: the Revolut deposit plus the costs you pay), minus lines sorted as **Common**.
  - **Personal**: the rest.
  - Month by month: apartment result, common share, what was sent (✓ when the transfer is ticked on Month), personal in/out.
  - One-time **starting point**: a month and how much apartment money was on the account on its 1st.
  - Lines not sorted yet count as personal, with a hint and a Sort button.
- Sorting a Swedbank line: **Belongs to** now offers **Common** (Revolut transfer, shared bills) and **Personal** (was "Not rental"). Category and split are only asked for an apartment.
- Forms with five or more choices wrap whole choices onto a second row on narrow phones.

## 2026-11-17 a
- A common purchase that was already withdrawn can still be marked for the tax return, but no longer offers "Not common after all" / "Delete" (that would have broken its withdrawal).

## 2026-11-10 a
- Tax: work items get **Amount that counts (optional)**, e.g. only the monitor in a bigger Amazon order.
- Tax: work items are no longer remembered per shop, so marking one Amazon purchase doesn't mark every Amazon purchase (household services and craftsmen still are).
- Tax: *Other item* and *From the utility statement* ask for a date instead of only a year.

## 2026-11-08 a
- **New: Tax page** for the joint German tax return (Purchases → *Tax 2026* → Open).
  - Tap a common purchase or a big cost and choose **For the tax return**: household services, craftsmen or a work item. § 35a items ask for the labour part (materials don't count), whether the invoice is saved, and whether it was paid in cash; work items ask whose they are.
  - A shop marked once is marked again automatically for its next common purchase.
  - **From the utility statement** and **Other item** add things that aren't purchases in the app, e.g. your share of stairwell cleaning from the landlord's statement.
  - The page shows each block with its ELSTER section, the counted amounts, an estimate of the credit (20 %, capped at 4.000 € / 1.200 €), warnings to check (cash, missing invoice, missing labour part), a search to mark older purchases, and **Copy table** for the tax advisor.
  - Shared with both phones, since you file jointly.

## 2026-11-07 h
- Rentals → each line has **For month**: the month a payment is for (e.g. May's rent paid at the end of April). Month by month shows it under that month; coming months that already have rent appear too. The Year table still counts by the date paid.
- Sorted lines show "for May 2026" when their month differs from the payment date.

## 2026-11-07 g
- Rentals → **Find**: search all sorted lines by payee, description, reference number or amount, and filter by apartment, category and year. Shows how many lines and their total, counted like the Year table. Tap a line to fix it.
- Rentals → Year: tap a category or any number to open Find with exactly the lines behind it.
- `/` opens Find with the cursor in the search field (on Tõnis's devices). Sort's "Recently sorted" shows the last 10, with a Find… button for older lines.

## 2026-11-07 f
- Rentals → rules can also check the **amount**: *Remember: By text* → *Also by amount? Only between…* (prefilled ±10 % around the line's amount). E.g. one manager bills both flats: the smaller invoice goes to one flat, the bigger to the other. A rule with an amount range wins over one without.
- For a payee used by both flats, the form starts with the payee as rule text, the amount range chosen, and the payee's usual category.
- Rentals → Setup shows each rule's amount range.

## 2026-11-07 e
- Rentals → Sort: **split one payment into two parts**, e.g. rent + utilities from the same tenant. Choose *Split: Yes*, enter the rent; the rest goes to the second category (new: *Utilities paid by tenant*, "Umlagen").
- The split is remembered with the payee or rule: next month the same rent amount is suggested with the new rest, and ✓ accepts it in one tap.
- Year and month-by-month count each part in its own category (the rent column shows only the rent part).
- Forms keep open with a message when something doesn't fit (e.g. a rent part larger than the payment).

## 2026-11-07 d
- Rentals → Sort: **remember by text**. When sorting a line, choose *Remember: By text* and keep only the part that tells the apartments apart (the street name, a policy or reference number). Lines whose payee, description or reference number contain it are suggested to that apartment. The longest matching text wins; rules come before the payee memory.
- Reference numbers from the statement are now kept and shown, so rules can use them (also added to lines imported earlier when the statement is imported again).
- A payee sorted to both apartments is no longer guessed: its lines say "Both apartments use this payee: pick one, or add a rule", and the form starts on *By text*.
- Rentals → Setup lists the rules, each with Delete.

## 2026-11-07 c
- Rentals → Import Swedbank CSV: the file picker no longer filters by file type, so the statement can't be greyed out whatever type the phone gives it. A wrong file gets a clear message.

## 2026-11-07 b
- Rentals → Import Swedbank CSV: the file picker now also offers CSV files the phone labels as Excel files (how Android often saves bank downloads), so Swedbank statements are no longer greyed out.
- Statements from the English internet bank ("Transfer reference" column) import fully: lines sharing a reference (payment + fee, loan principal + interest) and identical lines on the same day are all kept.
- Suggestions also remember the exact description, so two loans from the same payee, and interest lines without a payee, are suggested to the right apartment next month.

## 2026-11-07 a
- **New: Rentals**, a private tab only on devices set to Tõnis, for the Swedbank accounts and the two rental apartments.
  - **Sort**: import Swedbank Estonia (EUR) and Sweden (SEK) CSV statements, sort each line to an apartment (or both, or not rental) and a category. The choice is remembered per payee and suggested next time. Add lines by hand too.
  - **Overview**: account balances from the statements (SEK also in euros), upcoming recurring payments (ticked off automatically when a matching transaction is sorted, or by hand), and rent and costs month by month.
  - **Bills**: recurring payments (monthly, quarterly, half-yearly, yearly).
  - **Year**: income, costs and result per apartment and in total, with your share; the usual German words next to each category; copy as a table.
  - **Setup**: apartment names, your share, SEK rate per year, and your own private Sheet (a second Sheet with the same script and its own key).
  - Never in the shared household Sheet. `Ctrl+Z`, `Ctrl+S`, `I` and `N` work on the Rentals data while you're on that tab.
- Number keys follow the visible tabs: on Tõnis's devices `5` = Rentals, `6` = Settings.

## 2026-11-04 d
- Check in balance → **Sort transactions** now goes to Purchases and opens the same menu as **Import CSV** (on the phone: Open Revolut or Choose file; on a computer: the file picker).

## 2026-11-04 c
- Check in balance → "Are the latest purchases sorted?": the main (green) button is now **Sort transactions** (was "No, sort them first"); "Yes, enter balance" is a plain button.

## 2026-11-04 b
- Open Revolut copies the amount with a dot (1177.01): Revolut didn't accept the comma.

## 2026-11-04 a
- Month → Transfers to the wallet: **Open Revolut · copy 1.177,01 €** (phone only, for your own deposit while it's still to transfer). It copies your amount, ready to paste, and opens the Revolut app. When you come back to the Budget app, it asks "Transferred …?" and one tap marks it as done.
- Revolut has no public link that opens a transfer to a joint account or pocket with the amount filled in, so pasting the copied amount is the shortest way.

## 2026-11-01 a
- **Close down last month's wallet.** When a new month starts, the Wallet and Month screens remind you until last month is closed down. On last month's Wallet, each of you presses **Close down**: the first enters the Revolut balance at the end of the month, and each confirms that all their purchases from that month are sorted (if this phone still has unsorted purchases from that month, it sends you to Purchases first).
- The month closes when both have closed down with the same numbers. Changing the final balance, or sorting another common purchase into that month, asks the other one to confirm again.
- A closed month shows its final result: budget left or over, what was spent, the final balance and the carry-over into the next month.
- After closing, that month's wallet can't change: no check-ins, added money or common purchases (also not through undo). Its purchases can still be sorted as personal or already settled, and withdrawing still works.
- Reopening needs both, the same way as unlocking a budget.

## 2026-10-31 zk
- A tiny vibration (8 ms) when tapping buttons on Android. Can be switched off per phone in Settings → This phone belongs to.

## 2026-10-31 zj
- Buttons respond right after a swipe: a sideways swipe no longer also scrolls the page (that leftover glide swallowed the next tap), a new screen starts at the top standing still, and buttons never wait for a possible double tap.

## 2026-10-31 zi
- Check in balance first asks whether the latest purchases are sorted (and says how many are waiting). No → Purchases; Yes → enter the Revolut balance.

## 2026-10-31 zh
- Purchases: Import CSV is a green main button.

## 2026-10-31 zg
- Import results stay on screen until you tap OK. Other messages stay longer when they are longer.

## 2026-10-31 zf
- Open Revolut now opens the Revolut app directly (via revolut.com/app, which the app catches) instead of the Play Store.

## 2026-10-31 ze
- Purchases: on the phone, Import CSV asks: Open Revolut (with the three export steps) or Choose file. On a computer it still opens the file picker straight away.

## 2026-10-31 zd
- Purchases help: Revolut → Generate → open with Sheets → Share → Budget (confirmed on Android). Note that the app must be installed from Chrome to appear in the share list.

## 2026-10-31 zc
- Purchases help: back to the Sheets route for Revolut statements. Revolut only offers "Open with", and Chrome on Android doesn't list web apps there yet; sharing to Budget still works from apps that offer Share.

## 2026-10-31 zb
- Purchases: the month is shown at the top again. Importing a statement takes only the chosen month's purchases; the others are named in the message, with a button to import that month too. "Also to sort: 1 in October" points to purchases waiting in another month.
- Pending card payments (no balance yet in the custom statement) are left out and picked up by a later import once they go through, under the date they were paid.
- Adding a purchase by hand while looking at an earlier month suggests that month's last day.

## 2026-10-31 za
- Revolut statements can be sent straight to the app: after Generate, pick Budget in Android's Share / Open with list, and the purchases are imported on the Purchases screen (share target + file handler). No Google Sheets or saving step needed. The file stays on the phone.

## 2026-10-31 z
- Purchases: "How to export from Revolut" now describes the quicker route from the home screen (… More → Statement → Custom → CSV).

## 2026-10-31 y
- Wallet: the bar's marker is now labelled "expected by today" (was "plan for today"), and the pace message reads "… % of the expected pace".
- "+ Add money" stays on the same line as the pace message in the bottom-right corner of Budget left; the message wraps instead.

## 2026-10-31 x
- Form buttons (Cancel/Save) are pinned to the bottom of the form, so they stay visible above the keyboard; tighter spacing in forms on phones.

## 2026-10-31 w
- On-screen keyboard no longer hides the form you're filling in: the app area shrinks when the keyboard opens (interactive-widget=resizes-content), forms sit at the top on phones, never get taller than the visible area (they scroll inside), and the focused field is kept in view.

## 2026-10-31 v
- Purchases: panels in step order (1. To sort, 2. To withdraw). When everything is sorted it shows when you last sorted.
- Reminder when the last full sort is more than 7 days ago: note on Purchases, "!" on the tab, note on Wallet. An import with nothing new counts as sorted.
- Swiping between screens now works anywhere on the screen, also on empty space below short pages (e.g. Big costs).

## 2026-10-31 u
- Wallet: "Check in balance" is the one main button; "+ Add money" is a quiet link in the lower right of the Budget left panel.
- Progress bar thinner with a calmer green; the "plan for today" marker is a soft grey line. Orange/red stay strong when over plan.

## 2026-10-31 t
- Sync status moved out of the header (too close to the month arrows) into the Wallet panel, merged with the version: "● Synced 16:17 · v31.10 t". Tap to sync.
- Other screens show an orange line under the header only when sync fails or changes wait offline.

## 2026-10-31 s
- Screens follow the monthly routine: Month → Wallet → Purchases → Big costs → Settings (tabs, swiping, keys 1–5).
- Opening the app starts on Month until the current month is locked, then on Wallet.

## 2026-10-31 r
- One corner style everywhere: rectangles with slightly rounded corners (panels 12 px, buttons/inputs/chips 10 px, tags 6 px). No more pill or circle buttons. Set once as tokens at the top of css/style.css.

## 2026-10-31 q
- Locking needs both: the month locks when both have approved the same numbers, and unlocks only when both agree. Each phone votes for its owner (Settings → This phone belongs to).
- An approval is tied to the numbers: changing salaries, wallet budget, carry-over, fixed costs or big-cost shares after approving asks for approval again.

## 2026-10-31 p
- Purchases: new "Personal & already settled" list (collapsed) with "Back" per purchase and "Put all back", to fix wrong choices.

## 2026-10-31 o
- Purchases: "Already settled before…" clears unsorted purchases up to a date (e.g. ones balanced out before using the app) without counting them as common or personal and without teaching the shop memory. Undo available.

## 2026-10-31 n
- Fix: Revolut statements with garbled characters ("-â¬33.94" instead of "-€33.94") imported 0 purchases. Garbled text is now repaired (also umlauts in shop names), and amounts are read even with stray symbols.
- When nothing is imported, the message says why (incoming only, exchanges, unreadable amounts).

## 2026-10-31 m
- Pop-up messages: app colours (no white box), slightly rounded rectangle, long text wraps.
- Revolut import reads the app's "Custom statement" CSV: finds the transaction list after the introduction, handles several account sections, month-name dates and amounts with currency signs.
- Only the EUR account is imported; payments in other currencies (e.g. SEK) are reported as left out.
- Duplicate check uses normalised values, so the same purchase is recognised across export formats; identical purchases on one day are kept apart.
- Revolut's category is shown under each purchase to sort.

## 2026-10-31 l
- New **Purchases** screen for the weekly routine: import the Revolut statement (CSV), sort each purchase into common or personal, then record the withdrawal from the shared pocket.
- The app remembers per shop what you chose and suggests it next time ("Accept suggestions").
- Already-imported transactions are skipped, so overlapping exports are fine.
- Common purchases count as wallet spending as soon as they are sorted; withdrawals in a later month don't count twice.
- Personal purchases and imported statements stay on the phone; only common purchases and withdrawals are shared.
- Manual "add common purchase" for cash. Badge on the tab shows how many purchases wait to be sorted.
- Tabs/shortcuts: 1 Wallet, 2 Purchases, 3 Month, 4 Big costs, 5 Settings; I = import.

## 2026-10-31 k
- Month screen order follows the monthly routine: fixed costs → this month's money → big costs → lock → transfers → summary.
- "Lock budget": once agreed, salaries, wallet budget, carry-over and the fixed-cost list become read-only and the big-cost shares are frozen. Ticking costs as paid and marking transfers still work. "Unlock" reopens it.
- Wallet shows a reminder while the month's budget isn't locked.

## 2026-10-31 j
- Month: tap a deposit box to mark the transfer as done ("To transfer" ↔ "✓ Transferred"); synced, one record per person.
- "Private money each" moved to the bottom of the transfers panel.

## 2026-10-31 i
- Swiping now gives visible feedback: the page follows your finger, slides out when switching, bounces back at the first/last screen, and glides back when the swipe was too short.

## 2026-10-31 h
- Swiping between screens is more sensitive (shorter, slower and more diagonal swipes count).

## 2026-10-31 g
- Swipe left/right to move between Wallet, Month, Big costs and Settings (phones).

## 2026-10-31 f
- Android status and navigation bars now match the app background (no bright green edges).
- Entry titles wrap instead of running under the amount.

## 2026-10-31 e
- Version shown at the top of the Wallet page.
- "Add purchase" removed: check-ins use the actual Revolut balance.
- New "Add money" (shortcut A): personal money put into the wallet. It raises the balance but is not counted as negative spending and does not raise the budget.
- Carry-over is automatic: a month starts with the previous month's last check-in balance (can be overridden on the Month screen).
- Budget vs. actual compares spending with the agreed wallet budget only.

## 2026-10-31 d
- Fix: "Reload" for a new version could bring back the old version on the laptop for up to 10 minutes (GitHub Pages caching). The service worker now has Chrome re-check every file, and Reload clears saved copies first.
- New test: tests/update.spec.py checks updates arrive through GitHub-like caching.

## 2026-10-31 c
- Check-ins now record the **balance left in the wallet**; spent = start balance − balance. A new check-in replaces the previous one instead of mixing totals.
- Month: optional "Left in the wallet from last month"; the summary shows what the wallet starts the month with.
- Older "spent so far" check-ins are still understood.

## 2026-10-31 b
- Salaries per month: the leftover of both salaries (after fixed costs, big costs and the wallet) is split evenly as private money; deposits follow from that.
- Each salary syncs as its own record, so both phones can enter theirs at the same time.
- "Copy last month" also copies the salaries.
- Fix: keyboard shortcuts were ignored right after closing a form with Esc.

## 2026-10-31 a — first version
- Month setup: wallet budget, fixed costs with payer and "paid" tick, copy from last month.
- Deposits for each person (half of the household total minus own payments).
- Wallet: weekly check-ins, single purchases, pace vs. plan, daily/weekly figures.
- Big costs: one-off purchases spread over months, recurring bills set aside monthly.
- Sync between phones through a private Google Sheet (Apps Script), works offline.
- Undo/redo, keyboard shortcuts, backup/restore, install to home screen, new-version banner.
