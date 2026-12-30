# TODO

## Next
- Tests (27/12/2026): 165 fixed waits in the browser tests; wait for a state instead (app-standards `rules/testing.md`). On a slow GitHub machine a fixed wait turns a test red without a bug. A session of its own.

## To check
At most 10 (how-i-build §10). The checks from before 2.1.4 went on 30/12/2026: Tõnis uses the app without problems.
- Restore once: Settings → download a backup, then restore it in a private window on the laptop. Are the months and amounts the same?
- Both change the same fixed cost with one phone in flight mode, then sync: the phone whose change was replaced shows the message, "Use mine" brings it back on both. (Kept: daily use does not show it.)

## Ideas
- The "Not saved" message offers the household backup only; My money has no backup file (its copy is the private Sheet).
- Lint: 5 old findings are recorded (`python3 ../app-standards/tests/lint.py --list`): places that use `localStorage` themselves (`js/ui/form.js`, `js/ui/settings.js`).
- Known, not a bug: a month's common share counts from the 1st, so Personal can dip below zero until that month's salary is on a statement. Say so on Split?
- Both changed it: a small history in Settings of the last messages (now they disappear after OK).
- Cleanup: `tests/mobile.spec.py` now overlaps with the shared phone checks (targets, text, widths, CSP, error banner, offline); keep only Budgeting's own parts (Forget dialog, drafts, bars while typing details).
- Next-step bar: a small "why" line on long-press (which rule chose the step).
- Split: a small "move between pots" entry (e.g. lend apartment money to personal) without a bank line.
- Split: show Kristiina's half of the apartment money (Setup → your share).

## Done
- 2.1.4: saved data that cannot be read is put aside and said, not written over; unsent changes are not lost with it.
- 2.1.3: a full storage and a failed copy are said; a change from the other phone is fetched again when it did not fit.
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
