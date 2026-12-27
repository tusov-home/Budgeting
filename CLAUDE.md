# Working on Budgeting

Notes for Claude sessions on this repository. Read this first; the README explains the app itself (how the money
works, screens, shortcuts, files, data model, tests, privacy).

## Standards (read first)

Three levels, nothing copied:
1. **Every app:** the `how-i-build` skill (values and workflow: questions first, teaching note, keyboard, privacy).
2. **Phone apps:** `mobile.md` in `tusov-home/app-standards` and the parts its table names for the task (the `phone-apps` skill points there).
3. **Budgeting only:** this file; when the README's *What to read* says so, `docs/STYLE.md` (look, mood, the app's own rules and the **glossary**: use its words), and `docs/STATUS.md`
   (Budgeting's status against `mobile.md`: fix a gap when touching that area and update its row there).

## The app and the people

- Shared household budget for Tõnis and Kristiina, replacing a monthly Google Sheet. **My money** (salary split,
  rental flats) shows only on Tõnis's devices and syncs to his own private Sheet, never the household one.
- Live at https://tusov-home.github.io/Budgeting/ (GitHub Pages, published from `main` by `.github/workflows/publish.yml` after the quick tests). Installed on both phones.

## Rules for every change

1. **No build step:** plain HTML/CSS and native ES modules. UI modules go through `js/state.js` (or
   `js/rentals/store.js`); pure logic in `js/lib/` with unit tests.
2. **Bump the version** in `js/version.js` **and** `version.json` (same value, MAJOR.MINOR.PATCH since 1.0.0: PATCH a
   fix, MINOR something new, MAJOR a relearn or data change) and add a CHANGELOG entry. When there is something
   worth telling, set `WHATS_NEW` in `js/version.js` to `{ version: <this version>, text: <one short line> }`;
   otherwise leave it alone (phones that already saw it see nothing new).
3. **Run the tests** before pushing: `python3 ../app-standards/tests/check_public.py`, `python3 ../app-standards/tests/lint.py`
   (reads the code: undefined names, hidden errors …; its files are in `tests/lint.json`, old findings in
   `tests/lint.known.json`), `node --test tests/lib.test.mjs` and the Playwright `tests/*.spec.py` that touch the change (README, *Tests*). GitHub runs all of them after every
   push (`mobile.md` §15). Saved data, sync, `sw.js` or `Code.gs`: push to a `try-…` branch first (all tests, nothing
   published). For anything visible, also the **shared phone checks**: clone `tusov-home/app-standards` next to this repo once, then
   `python3 ../app-standards/tests/phone_checks.py tests/phone.config.json`. New page or dialog? Add it to the config. For layout changes,
   look at screenshots at 340, 360 and 412 px, light and dark.
4. **Update README, its parts in `docs/`, TODO.md** (Next / To check / Ideas / Done) when behaviour or files change.
5. **Money and data:** amounts are whole cents; never rename a record type, field or storage key (`hb.*`, `hr.*`)
   without a migration; a change to `apps-script/Code.gs` must be said clearly, Tõnis pastes it by hand.
6. **Public repo:** made-up data only in tests, fixtures and screenshots: no real amounts, account numbers, tenant
   names or addresses. Made-up streets that look real go into `tests/public-check.allow`.
7. Commit and push to `main` with the session's attribution lines, then follow the "Test and publish" run (`mobile.md`
   §15): live when *1 Quick tests* and *2 Publish* are green; report the *3 …* jobs too.
   `gh run list -R tusov-home/Budgeting --commit "$(git rev-parse HEAD)" --json status,conclusion,databaseId`.
