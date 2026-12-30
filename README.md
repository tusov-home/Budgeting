# Household Budget

A shared household budget for two people, replacing the monthly Google Sheet.
Once a month: enter salaries, the wallet budget and fixed costs, and the app tells each person their
private money and how much to deposit into the shared wallet (Revolut). During the month: check in
with the Revolut balance and see whether you are ahead of or behind plan.

**App address: https://tusov-home.github.io/Budgeting/** (repository `tusov-home/Budgeting`; until October 2026 it was `ttusov-art/Budgeting`, whose old address no longer works).

Setup: see **SETUP.md**. Updates are tested and pushed to this repository directly; after a push, press **Reload** in the app's update banner.

## What to read

| When | Read |
| --- | --- |
| Anything that calculates or explains money: deposits, pace, carry-over, lock, close down, purchases, salary split | `docs/MONEY.md` |
| What a screen shows, a notice, the next step, the review pop-up, What's new | `docs/SCREENS.md` |
| Stored records, sync, "both changed it", rentals data, backup | `docs/DATA.md` |
| Colours, look, words (glossary) | `docs/STYLE.md` |
| A rule of the phone standard this app does not follow yet | `docs/STATUS.md` |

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
docs/MONEY.md          how the money works, salary split
docs/SCREENS.md        what each screen does, states and next actions
docs/DATA.md           the records, sync and conflicts, rentals data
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
js/ui/savebanner.js    the "Not saved" banner when the device's storage is full, and the banner when saved data could not be read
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
python3 tests/save.spec.py         # full storage, unreadable data and failed copies are said; nothing goes missing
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
- Saved data that could not be read is kept as a copy on this device only (`hb.….unreadable`, `hr.….unreadable`) until you delete it; it is never synced.
- "Forget this phone" in Settings removes everything locally; delete the Sheet to remove the rest.

## Credits

No third-party libraries. System fonts. Built with Claude.
