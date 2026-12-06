# Working on Budgeting

Notes for Claude sessions on this repository. Read this first; the README explains the app itself (how the money
works, screens, shortcuts, files, data model, tests, privacy).

## Standards (read first)

Three layers, nothing copied:
1. **Every app:** the `home-web-app-builder` skill.
2. **Phone apps:** `mobile.md` in the same skill (master: `tusov-home/app-standards`). Its status table lists
   Budgeting's open gaps; fix them when touching that area and update the table there.
3. **Budgeting only:** `docs/STYLE.md` (look, mood, the app's own rules and the **glossary**: use its words).

## The app and the people

- Shared household budget for Tõnis and Kristiina, replacing a monthly Google Sheet. **My money** (salary split,
  rental flats) shows only on Tõnis's devices and syncs to his own private Sheet, never the household one.
- Live at https://tusov-home.github.io/Budgeting/ (GitHub Pages from `main`, folder `/`). Installed on both phones.
- Tõnis: Android phone (Chrome) and Windows laptop (keyboard shortcuts). Short answers, a "What changed, and why"
  note after each change, 1–4 questions before bigger features.

## Rules for every change

1. **No build step:** plain HTML/CSS and native ES modules. UI modules go through `js/state.js` (or
   `js/rentals/store.js`); pure logic in `js/lib/` with unit tests.
2. **Bump the version** in `js/version.js` **and** `version.json` (same value, MAJOR.MINOR.PATCH since 1.0.0: PATCH a
   fix, MINOR something new, MAJOR a relearn or data change) and add a CHANGELOG entry. When there is something
   worth telling, set `WHATS_NEW` in `js/version.js` to `{ version: <this version>, text: <one short line> }`;
   otherwise leave it alone (phones that already saw it see nothing new).
3. **Run the tests** listed in the README's *Tests* section before pushing (`node --test tests/lib.test.mjs` and the
   Playwright `tests/*.spec.py` that touch the change; `app.spec.py` and `update.spec.py` always). For anything
   visible, also the **shared phone checks**: clone `tusov-home/app-standards` next to this repo once, then
   `python3 ../app-standards/tests/phone_checks.py tests/phone.config.json`. New page or dialog? Add it to the config. For layout changes,
   look at screenshots at 340, 360 and 412 px, light and dark.
4. **Update README, TODO.md** (Next / To check / Ideas / Done) when behaviour or files change.
5. **Money and data:** amounts are whole cents; never rename a record type, field or storage key (`hb.*`, `hr.*`)
   without a migration; a change to `apps-script/Code.gs` must be said clearly, Tõnis pastes it by hand.
6. **Public repo:** made-up data only in tests, fixtures and screenshots: no real amounts, account numbers, tenant
   names or addresses.
7. Commit and push to `main` with the session's attribution lines, then check the "pages build and deployment" run:
   `gh run list -R tusov-home/Budgeting --commit "$(git rev-parse HEAD)" --json status,conclusion`.
