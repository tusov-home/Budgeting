# Budgeting: status against the phone standard

Level 3. The rules are in `mobile.md` in `tusov-home/app-standards` (sections § below); this file only says where
Budgeting stands. Fix a gap when touching that area, then update the row here in the same commit.

✓ done · ✗ missing · **to check** = not confirmed · n/a = does not apply. "shared" = measured by the shared phone
checks. Last checked: 26/12/2026, version 2.1.3.

| Rule | Budgeting |
|---|---|
| §1 Bottom bar, thumb zone, swipe between pages | ✓ |
| §1 No sideways-scrolling navigation strips | ✓ |
| §1 `viewport-fit=cover` with safe-area insets | ✓ shared |
| §1 `interactive-widget=resizes-content` | ✓ shared |
| §1 Bars step aside while typing; focus never hidden | ✓ shared |
| §1 Landscape / big screens | ✓ shared (no sideways scroll) |
| §2 Targets ≥ 44 px | ✓ shared |
| §3 Money and amounts: `inputmode="decimal"`, comma | ✓ |
| §3 Errors inline in forms | ✓ (form error line) |
| §4 Undo toast instead of questions, no `confirm()` | ✓ shared |
| §4 Error safety net + local log | ✓ shared |
| §4 A save that fails is said | ✓ (since 2.1.3; unreadable data since 2.1.4; `js/ui/savebanner.js`, `save.spec.py`; not a form draft that does not fit) |
| §4 Form drafts survive the app being closed | ✓ (every form) |
| §4 Taps ≤ 200 ms under 4× CPU slowdown (INP) | ✓ shared (7 taps; worst 72 ms with 2 years of data) |
| §5 Page behind a dialog or sheet stays still | ✓ shared (4 dialogs, since 2.1.1) |
| §5 Back closes sheet/dialog, pages have addresses | ✓ (hash pages, native dialog) |
| §6 Next-step bar with pure `nextStep()` | ✓ |
| §6 One channel per message | ✓ (since 1.0.0: notice = reason, bar = action) |
| §6 Tappable notices look tappable | ✓ |
| §7 Offline, `no-cache` fetch, `APP_FILES` | ✓ shared |
| §7 Deletes only its own saved copies | ✓ shared (since 2.1.1; the Reload button: `update.spec.py`) |
| §7 Update banner | ✓ |
| §7 What's new after an update | ✓ (`WHATS_NEW` in `js/version.js`; on phones: to check) |
| §7 Backup restore test from previous version | **to check** |
| §7 Fast start ≤ 1 s, CLS < 0.1, 2 years of data | ✓ shared (start 0,3 s; pages ≤ 65 ms) |
| §7 `storage.persist()`, backup file | ✓ |
| §8 Reminder outside the app | ✗ |
| §9 axe check, no serious findings | ✓ shared (pages + 4 dialogs) |
| §9 TalkBack pass | ✗ |
| §9 200 % text size | ✓ shared (no sideways scroll; cut-off text: look) |
| §10 "Both changed it" shown where it matters | ✓ ("Use mine" message; on phones: to check) |
| §10 Oldest-format fixture test | **to check** |
| §11 Small text ≥ 12 px, contrast | ✓ shared |
| §11 Glossary in STYLE.md | ✓ (`docs/STYLE.md` → Glossary) |
| §11 Hide amounts | ✓ (Settings → Hide amounts; on phones: to check) |
| §12 Content security policy | ✓ shared |
| §14 Runs the shared checks | ✓ (84/84) |
| §14 Saved reference screenshots | ✗ |
| §14 Speed part of the shared checks | ✓ |
| §15 Quick tests before publishing, all after | ✓ (since 22/12/2026) |
| Version MAJOR.MINOR.PATCH | ✓ (since 1.0.0) |
