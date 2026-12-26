# TODO

## Next
- Bug: a full phone storage is not said. `storage.saveRecords()` returns false, but `js/state.js` ignores it (`js/rentals/store.js` does not return it at all): the change shows on screen and is gone after a reload. Kitchen shares the same storage space. Say it in a toast (`mobile.md` §4, *A save that fails is said*). Seen in a test browser, 26/12/2026.
- Bug: when copying fails, the app still says "Copied" (`js/ui/revolut.js`, `js/ui/rentals/split.js`, the error log in `js/ui/settings.js`): an older amount could be pasted in Revolut or Swedbank. Seen in a test browser for `copyAndAsk`, 26/12/2026.
- Please check on your phone: set the Split starting point with your real November numbers and see if the three pots look right.

## To check
- 2.1.1: open Budgeting and Kitchen once each with internet, then switch on flight mode: do both open?
- 2.1.1: open a form (Month → Add a fixed cost) and drag beside it: the page behind stays still.
- Please check on your phone (2.1.0): My money → Split → tap a number in Month by month; do the lines match what you expect from your statements?
- 2.0.0 on both phones: does Kristiina find Home calm enough? Is anything she needs now too hidden (Check in under Details, Big costs inside Month)?
- Please check on your phone (1.1.0): the month chip and its list feel right; does anything on Month now feel too hidden (e.g. ticking fixed costs one tap deeper)?
- Please check on both phones: after updating, the "New in 1.0.0" line shows once and OK hides it.
- Please check together: both change the same fixed cost with one phone in flight mode, then sync; the phone whose change was replaced shows the message, "Use mine" brings it back on both.
- Please check on your phone: Settings → Hide amounts shows ••• everywhere (also My money) and the salary fields show dots until you tap them.
- Please check on your phone: typing in Month's salary fields hides both bars and the keyboard doesn't cover the field.
- Please check: syncing still works with the new content security policy (Settings → Sync now). Google may redirect to another address; if sync fails, the error log will show it.
- Please check on your phone: after Copy & open Revolut, coming back to the app shows "Withdrawn …? · Yes, record it"; the amount pastes in Revolut.
- Please check: is the bar ever in the way (e.g. on My money)? If so, hide it on chosen pages.
- Please check on your phone: the lock request and its › look clear in dark mode, and tapping it lands on the lock card.
- Please check on your phone: Back closes the Forget-this-phone dialog (Chrome does this for native dialogs; tests can only press Esc).
- Salary timing: a month's common share counts from the 1st, so Personal can dip below zero until that month's salary is on a statement.

## Ideas
- Lint: 9 old findings are recorded (`python3 ../app-standards/tests/lint.py --list`): 4 hidden errors (3 are the copy bug under *Next*; the service worker one only needs its reason in a comment) and 5 places that use `localStorage` themselves (`js/ui/form.js`, `js/ui/settings.js`).
- Both changed it: a small history in Settings of the last messages (now they disappear after OK).
- Cleanup: `tests/mobile.spec.py` now overlaps with the shared phone checks (targets, text, widths, CSP, error banner, offline); keep only Budgeting's own parts (Forget dialog, drafts, bars while typing details).
- Next-step bar: a small "why" line on long-press (which rule chose the step).
- Split: a small "move between pots" entry (e.g. lend apartment money to personal) without a bank line.
- Split: show Kristiina's half of the apartment money (Setup → your share).

## Done
- 26/12/2026 (no new version, the app is unchanged): the shared linter runs first in the quick tests; four leftovers in the tests removed.
- 2.1.2: I (import) and the Import step wait until Purchases is drawn.
- 2.1.1: the page behind an open form stays still; updating no longer removes Kitchen's offline copy; only made-up streets and companies in tests and help texts.
- 2.1.0: My money → Month by month (Split and Overview): tap a number to see the lines behind it.
- 2.0.0: Home replaces Wallet (one sentence + one step, Details folded), always opens on Home, one message at a time, four tabs (Big costs in Month, Settings ⚙), sync status only on problems, version in Settings.
- 1.1.0: month chip + month list (M) instead of title with arrows; Month starts with At a glance; Plan/Track: planning folds away once locked.
- 1.0.1: cleanup: "both changed it" in its own modules (js/conflicts.js, js/ui/conflictbanner.js); What's new tied to its version.
- 1.0.0: one message per screen (notice = reason, bar = action), "both changed it" messages with Use mine, What's new line, Hide amounts (H), glossary in STYLE.md, MAJOR.MINOR.PATCH versions.
- 2026-12-06 h: speed checks (start 0,3 s; pages and taps under 200 ms with two years of data); record cache per type in both stores.
- 2026-12-06 g: shared phone checks (54/54) and the contrast / label fixes they found.
- 2026-12-06 f: bars hide while typing, error safety net + log, CSP, form drafts.
- 2026-12-06 e: My money sections in two rows (no sideways scrolling); swipes inside sideways scrollers stay there.
- 2026-12-06 d: next-step bar (all four routines, G key), review pop-up with Copy & open Revolut after the last sort.
- 2026-12-06 c: budget approval message on top of Month too, with "waiting for" after approving.
- 2026-12-06 b: lock requests on top of the landing page; tappable notices with border, action line and ›.
- 2026-12-06 a: phone standard: 44 px targets, 12 px text, no confirm() (Undo / in-app dialog), APP_FILES precache, version compare ready for 1.0.0, tests/mobile.spec.py.
- 2026-12-05 b: To Revolut card (one monthly transfer: deposit + your fixed costs + big-cost shares). Fixed costs go out from Revolut.
- 2026-12-05 a: My money → Split (salary account in three pots), Common/Personal when sorting.
