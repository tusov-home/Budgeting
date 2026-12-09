"""
End-to-end test: My money → Split, the salary account in three pots (made-up data only).

Run from the project folder:
    python3 tests/split.spec.py

Statement (Nov 2026): opening 2.000 €, transfer to Revolut −900, rent +650 (Flat A),
association fee −120 (Flat B), a shop −20, salary +3.500 → closing 5.110 €.
Month screen for November: salaries 3.000 / 2.000, wallet 800, a fixed cost of 500 € that Tõnis pays (from Revolut)
→ leftover 3.700, 1.850 private each → deposit 3.000 − 500 − 1.850 = 650; transfer to Revolut 650 + 500 = 1.150 €.
Starting point: November, 1.000 € apartment money.
Expected: apartments 1.000 + 650 − 120 = 1.530; common 1.150 − 900 = 250; personal 5.110 − 1.530 − 250 = 3.330.
"""
import importlib.util
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("appspec", HERE / "app.spec.py")
app = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app)
app.PORT = 8768
app.NOW = "2026-11-20T10:00:00+01:00"
BASE = f"http://localhost:{app.PORT}/"
FIX = HERE / "fixtures"
SHOTS = app.SHOTS
check = app.check


def text(loc):
    return loc.inner_text().replace("\xa0", " ")


def pot(page, key):
    return text(page.get_by_test_id(f"pot-{key}").locator(".v"))


def run(p):
    browser = p.chromium.launch()
    pixel = p.devices["Pixel 7"]
    ctx, t = app.new_page(browser, device=pixel)
    t.goto(BASE + "#settings")
    t.get_by_text("Tõnis", exact=True).first.click()
    t.wait_for_timeout(200)
    # The household month, put in through the app's own state module (same as typing it on Month).
    t.evaluate("""async () => {
      const s = await import('/js/state.js');
      s.setIncome('2026-11', 't', 300000);
      s.setIncome('2026-11', 'k', 200000);
      s.put({ id: 'month:2026-11', type: 'month', month: '2026-11', walletBudget: 80000 });
      s.put({ id: 'fixed:test-rent', type: 'fixed', month: '2026-11', name: 'Rent', amount: 50000, payer: 't', order: 1 });
      s.setTransferDone('2026-11', 't', true);
    }""")

    print("Rename and empty state")
    tab = t.locator('.tabs [data-view="rentals"]')
    check("the tab is called My money", "My money" in tab.inner_text())
    tab.click()
    t.get_by_test_id("rent-tab-split").click()
    check("Split asks for a statement first", "Import Swedbank CSV" in text(t.get_by_test_id("split-empty")))
    card = t.get_by_test_id("transfer-card")
    check(f"transfer to Revolut: 1.150 € even before any statement ({text(t.get_by_test_id('transfer-total'))})",
          text(t.get_by_test_id("transfer-total")) == "1.150,00 €")
    check("…made of the 650 € deposit and the 500 € fixed cost",
          "650,00" in text(card) and "500,00" in text(card) and "big-cost" not in text(card))
    check("…with a Copy button as the next step", "primary" in t.get_by_test_id("transfer-copy").get_attribute("class"))
    check("…and a note that the month isn't locked yet", "Not locked yet" in text(card))

    print("Import and sort")
    t.get_by_test_id("rent-tab-sort").click()
    t.set_input_files("#rent-file", str(FIX / "swedbank-ee-salary.csv"))
    expect(t.get_by_test_id("rent-unsorted")).to_have_text("5", timeout=5000)

    def sort_line(party, to, category=None):
        t.locator("[data-tx]", has_text=party).first.click()
        dlg = t.locator("#form-dialog")
        dlg.locator(".seg label", has_text=re.compile(f"^{re.escape(to)}$")).first.click()
        if category:
            dlg.locator('select[name="category"]').select_option(category)
        else:
            check(f"{to}: no category or split asked", not dlg.locator('[data-field="category"]').is_visible()
                  and not dlg.locator('[data-field="split"]').is_visible())
        dlg.get_by_role("button", name="Save").click()
        t.wait_for_timeout(100)

    t.locator("[data-tx]", has_text="Näidis Pere").click()
    t.screenshot(path=str(SHOTS / "split-phone-sort-form.png"))
    t.keyboard.press("Escape")
    sort_line("Näidis Pere", "Common")
    sort_line("Mari Maasikas", "Apartment 1", "rent")
    sort_line("Korteriühistu", "Apartment 2", "association")
    sort_line("Näidisfirma", "Personal")
    check("sorted lines show Common", "Common" in text(t.locator("main")))

    print("Starting point")
    t.get_by_test_id("rent-tab-split").click()
    t.get_by_test_id("split-setup").click()
    dlg = t.locator("#form-dialog")
    dlg.locator('[name="start"]').fill("2026-11")
    dlg.locator('[name="apt"]').fill("1000")
    dlg.get_by_role("button", name="Save").click()
    expect(t.get_by_test_id("split-card")).to_be_visible(timeout=3000)

    print("The three pots")
    check(f"apartments 1.530 € ({pot(t, 'apt')})", pot(t, "apt") == "1.530 €")
    check(f"common 250 € ({pot(t, 'common')})", pot(t, "common") == "250 €")
    check(f"personal 3.330 € ({pot(t, 'personal')})", pot(t, "personal") == "3.330 €")
    status = text(t.get_by_test_id("transfer-status"))
    check(f"transfer card: 900 sent, 250 still to send ({status})", "Sent 900,00" in status and "still to send 250,00" in status)
    check("Copy now offers the rest", "250,00" in text(t.get_by_test_id("transfer-copy")))
    check("the unsorted shop line is pointed out", "1 line is not sorted yet" in text(t.get_by_test_id("split-unsorted")))
    months = text(t.get_by_test_id("split-months"))
    check(f"month row: 530 apartments, 1.150 share, −900 sent ✓ ({months.splitlines()[1:3]})",
          "530 €" in months and "1.150 €" in months and "-900 €" in months and "✓" in months)
    t.screenshot(path=str(SHOTS / "split-phone.png"), full_page=True)

    print("Tap a number to see what is behind it")
    dlg = t.locator("#form-dialog")
    t.get_by_test_id("split-months").get_by_role("button", name=re.compile("^Apartments")).first.click()
    rows = dlg.get_by_test_id("lines-row")
    check(f"Apartments: the rent and the association fee ({rows.count()} lines)", rows.count() == 2)
    check(f"…their total matches the cell ({text(dlg.get_by_test_id('lines-total'))})", "530,00" in text(dlg.get_by_test_id("lines-total")))
    t.screenshot(path=str(SHOTS / "split-phone-lines.png"))
    t.keyboard.press("Escape")
    check("Esc closes it", not dlg.is_visible())
    t.get_by_test_id("split-months").get_by_role("button", name=re.compile("^Personal")).first.click()
    p_text = text(dlg)
    check(f"Personal in/out lists the salary and the unsorted shop line", "Näidispood" in p_text and "Not sorted yet" in p_text and dlg.get_by_test_id("lines-row").count() == 2)
    dlg.get_by_test_id("lines-row").filter(has_text="Näidispood").get_by_role("button").click()
    t.wait_for_timeout(200)
    check("tapping a line opens it to sort or change", dlg.is_visible() and dlg.locator('[name="apartment"]').count() > 0)
    t.keyboard.press("Escape")
    t.get_by_test_id("split-months").get_by_role("button", name=re.compile("^Common share")).first.click()
    parts = text(dlg.get_by_test_id("share-parts"))
    check(f"Common share shows its parts from the Month screen ({parts!r})", "650,00" in parts and "500,00" in parts and "1.150,00" in parts)
    t.keyboard.press("Escape")

    print("Sorting the last line moves it, not the total")
    t.get_by_test_id("split-unsorted").get_by_role("button", name="Sort").click()
    sort_line("Näidispood", "Common")
    t.get_by_test_id("rent-tab-split").click()
    check(f"common 230 € after a shared purchase ({pot(t, 'common')})", pot(t, "common") == "230 €")
    # Paid from this account for the household: you sent 20 € more than your share, so it is yours again.
    check(f"…and personal 3.350 € ({pot(t, 'personal')})", pot(t, "personal") == "3.350 €")
    check("no unsorted hint any more", t.get_by_test_id("split-unsorted").count() == 0)

    print("Opens on Split once set up; undo")
    t.goto(BASE + "#month")
    t.goto(BASE + "#rentals")
    check("My money opens on Split", t.get_by_test_id("rent-tab-split").get_attribute("aria-selected") == "true")
    t.get_by_role("button", name="Change starting point").click()
    t.locator("#form-dialog").locator('[name="apt"]').fill("1200")
    t.locator("#form-dialog").get_by_role("button", name="Save").click()
    check("a new starting point moves money from personal to apartments", pot(t, "apt") == "1.730 €" and pot(t, "personal") == "3.150 €")
    t.keyboard.press("Control+z")
    t.wait_for_timeout(200)
    check("Ctrl+Z undoes it", pot(t, "apt") == "1.530 €")

    for w in (340, 360, 412):
        t.set_viewport_size({"width": w, "height": 800})
        t.wait_for_timeout(100)
        overflow = t.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        check(f"no sideways scrolling at {w} px", not overflow)
    t.set_viewport_size({"width": 340, "height": 800})
    t.screenshot(path=str(SHOTS / "split-phone-340.png"), full_page=True)
    ctx.close()

    print("Laptop")
    ctx, lap = app.new_page(browser, viewport={"width": 1366, "height": 768})
    lap.goto(BASE + "#settings")
    lap.get_by_text("Tõnis", exact=True).first.click()
    lap.wait_for_timeout(300)
    lap.locator("body").click(position={"x": 5, "y": 5})
    lap.keyboard.press("4")
    lap.wait_for_timeout(300)
    check("4 opens My money on the laptop", "#rentals" in lap.url and lap.get_by_test_id("rent-tab-split").count() == 1)
    lap.screenshot(path=str(SHOTS / "split-laptop.png"), full_page=True)
    ctx.close()
    browser.close()


if __name__ == "__main__":
    srv = app.start_server()
    try:
        with sync_playwright() as p:
            run(p)
    except Exception as e:
        print("TEST CRASHED:", e)
        app.checks.append(("no crash", False))
    finally:
        srv.shutdown()
    if app.errors:
        print("Page errors:")
        for e in app.errors:
            print("  " + e)
    failed = [n for n, ok in app.checks if not ok]
    print(f"\n{len(app.checks) - len(failed)}/{len(app.checks)} checks passed, {len(app.errors)} page errors")
    sys.exit(1 if failed or app.errors else 0)
