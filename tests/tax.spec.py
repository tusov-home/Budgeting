"""
End-to-end test: collecting household items for the joint tax return (made-up data only).

Run from the project folder:
    python3 tests/tax.spec.py
Reuses the server, fake Sheet and helpers from app.spec.py.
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
BASE = f"http://localhost:{app.PORT}/"
FIX = HERE / "fixtures"
SHOTS = app.SHOTS
check = app.check


def text(loc):
    return loc.inner_text().replace("\xa0", " ")


def toast(page):
    return text(page.locator("#toast"))


def run(p):
    browser = p.chromium.launch()
    pixel = p.devices["Pixel 7"]
    sheet = app.FakeSheet()
    ctx_t, t = app.new_page(browser, device=pixel, sheet=sheet)
    ctx_k, k = app.new_page(browser, device=pixel, sheet=sheet)

    def connect(page, me):
        page.goto(BASE + "#settings")
        page.get_by_text(me, exact=True).first.click()
        page.fill("#sync-url", app.SYNC_URL)
        page.fill("#sync-key", app.KEY)
        page.get_by_role("button", name="Test and save").click()
        page.wait_for_timeout(300)

    connect(t, "Tõnis")
    connect(k, "Kristiina")

    print("Mark common purchases")
    t.locator('.tabs [data-view="buys"]').click()
    expect(t.get_by_test_id("tax-card")).to_be_visible(timeout=3000)
    check("Purchases has a Tax card explaining how to start", "For the tax return" in t.get_by_test_id("tax-card").inner_text())
    t.set_input_files("#csv-file", str(FIX / "revolut-tax-1.csv"))
    t.keyboard.press("Escape")
    expect(t.locator(".sort-row").first).to_be_visible(timeout=3000)
    t.locator(".sort-row", has_text="Glanz").locator('[data-choice="common"]').click()
    t.locator(".sort-row", has_text="Klempner").locator('[data-choice="common"]').click()
    t.locator(".sort-row", has_text="Lidl").locator('[data-choice="personal"]').click()
    dlg = t.locator("#form-dialog")
    expect(dlg).to_contain_text("All sorted", timeout=2000)  # the review after the last sort
    dlg.get_by_role("button", name="Later").click()

    t.locator("[data-expense]", has_text="Glanz").click()
    dlg = t.locator("#form-dialog")
    check("a common purchase's form has 'For the tax return'", dlg.locator('input[name="taxKind"][value="none"]').is_checked())
    check("…labour part hidden until a § 35a kind is chosen", not dlg.locator('[name="taxLabor"]').is_visible())
    dlg.locator(".seg label", has_text=re.compile("^Services$")).click()
    check("…then labour part, invoice and cash appear", dlg.locator('[name="taxLabor"]').is_visible() and dlg.locator('[name="taxInvoice"]').is_visible())
    dlg.locator('[name="taxInvoice"]').check()
    dlg.locator('[name="taxNote"]').fill("Drive / Steuer 2026")
    t.screenshot(path=str(SHOTS / "tax-phone-purchase-form.png"))
    dlg.get_by_role("button", name="Save").click()
    check("saved: 'Marked for the tax return'", "Marked for the tax return" in toast(t))
    check("the purchase shows a Tax tag", "Tax: Household services" in text(t.locator("[data-expense]", has_text="Glanz")))

    t.locator("[data-expense]", has_text="Klempner").click()
    dlg.locator(".seg label", has_text=re.compile("^Craftsmen$")).click()
    dlg.locator('[name="taxLabor"]').fill("180")
    dlg.locator('[name="taxInvoice"]').check()
    dlg.get_by_role("button", name="Save").click()
    t.wait_for_timeout(100)

    print("Big cost as a work item")
    t.locator('.tabs [data-view="big"]').click()
    expect(t).to_have_url(re.compile("#big$"), timeout=3000)
    t.wait_for_timeout(200)
    t.keyboard.press("n")
    expect(dlg.locator('[name="name"]')).to_be_visible(timeout=3000)
    dlg.locator('[name="name"]').fill("Laptop")
    dlg.locator('[name="amount"]').fill("1200")
    dlg.locator('[name="months"]').fill("12")
    dlg.locator(".seg label", has_text=re.compile("^Work item$")).click()
    check("work item asks whose it is", dlg.locator('input[name="taxPerson"][value="t"]').is_checked())
    dlg.get_by_role("button", name="Save").click()
    t.wait_for_timeout(100)

    print("Tax page")
    t.locator('.tabs [data-view="buys"]').click()
    card = text(t.get_by_test_id("tax-card"))
    check(f"Tax card: 3 items, estimate 60,00 € ({card[:80]}…)", "3 items" in card and "60,00 €" in card)
    t.get_by_test_id("tax-open").click()
    expect(t.get_by_test_id("tax-hero")).to_be_visible(timeout=3000)
    check("the Tax page keeps the Purchases tab highlighted", t.locator('.tabs [data-view="buys"]').get_attribute("aria-current") == "page")
    check("estimate 60,00 € (20 % of 120 + 20 % of the 180 labour part)", "60,00 €" in text(t.get_by_test_id("tax-hero")))
    check("craftsmen count only the labour part (180,00)", "180,00" in text(t.get_by_test_id("tax-eligible-craft")))
    check("work items per person (Tõnis 1.200,00)", "1.200,00" in text(t.get_by_test_id("tax-kind-work")))
    check("each block says where it goes in ELSTER", "Handwerkerleistungen" in t.get_by_test_id("tax-kind-craft").inner_text())

    t.get_by_role("button", name="From the utility statement").click()
    dlg.locator('[name="description"]').fill("Utility statement: stairwell cleaning")
    dlg.locator('[name="amount"]').fill("140")
    check("utility statement items start as household services with invoice", dlg.locator('input[name="taxKind"][value="services"]').is_checked()
          and dlg.locator('[name="taxInvoice"]').is_checked())
    dlg.get_by_role("button", name="Add").click()
    t.wait_for_timeout(100)
    check("…adds to household services (counts 260,00, estimate now 88,00 €)",
          "260,00" in text(t.get_by_test_id("tax-eligible-services")) and "88,00 €" in text(t.get_by_test_id("tax-hero")))

    t.get_by_role("button", name="Other item").click()
    dlg.locator('[name="description"]').fill("Electrician")
    dlg.locator('[name="amount"]').fill("90")
    dlg.locator(".seg label", has_text=re.compile("^Craftsmen$")).click()
    dlg.locator('[name="taxCash"]').check()
    dlg.get_by_role("button", name="Add").click()
    t.wait_for_timeout(100)
    warns = t.get_by_test_id("tax-kind-craft").get_by_test_id("tax-warn").all_inner_texts()
    check(f"cash, missing invoice and missing labour part are flagged ({len(warns)})",
          any("cash" in w for w in warns) and any("Invoice" in w for w in warns) and any("Labour part missing" in w for w in warns))
    check("…and an item without a labour part isn't counted yet", "180,00" in text(t.get_by_test_id("tax-eligible-craft")))

    print("Mark a purchase from the Tax page")
    t.locator('a[href="#buys"]').first.click()
    t.get_by_role("button", name=re.compile("Add common purchase by hand")).click()
    dlg.locator('[name="amount"]').fill("60")
    dlg.locator('[name="description"]').fill("Fenster Putz")
    dlg.get_by_role("button", name="Save").click()
    t.get_by_test_id("tax-open").click()
    expect(t.get_by_test_id("tax-mark")).to_be_visible(timeout=3000)
    t.locator("#tax-q").fill("fenster")
    check("search keeps the focus while typing", t.evaluate("document.activeElement.id") == "tax-q")
    t.get_by_test_id("tax-mark").locator("[data-mark]").first.click()
    dlg.locator(".seg label", has_text=re.compile("^Services$")).click()
    dlg.get_by_role("button", name="Save").click()
    t.wait_for_timeout(150)
    check("the marked purchase joins household services", "Fenster Putz" in t.get_by_test_id("tax-kind-services").inner_text())

    t.context.grant_permissions(["clipboard-read", "clipboard-write"])
    t.get_by_role("button", name="Copy table").click()
    t.wait_for_timeout(200)
    copied = t.evaluate("navigator.clipboard.readText()")
    check("Copy table: one block per kind with totals", copied.startswith("Tax return 2026 (joint)")
          and "Household services" in copied and "Estimate off the tax" in copied and "Klempner Meier\t300,00\t180,00\tyes" in copied)
    t.screenshot(path=str(SHOTS / "tax-phone-page.png"), full_page=True)
    for w in (360, 340):
        t.set_viewport_size({"width": w, "height": 800})
        check(f"no sideways scrolling at {w} px", not t.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    t.set_viewport_size({"width": 412, "height": 915})

    print("The shop is remembered")
    t.locator('a[href="#buys"]').first.click()
    t.locator("#next-month").click()
    t.set_input_files("#csv-file", str(FIX / "revolut-tax-2.csv"))
    t.keyboard.press("Escape")
    expect(t.locator(".sort-row", has_text="Glanz")).to_be_visible(timeout=3000)
    t.locator(".sort-row", has_text="Glanz").locator('[data-choice="common"]').click()
    expect(dlg).to_contain_text("All sorted", timeout=2000)  # the review after the last sort
    dlg.get_by_role("button", name="Later").click()
    nov = t.locator("[data-expense]", has_text="Glanz").filter(has_text="Mon 2")
    check(f"next month the same shop is marked automatically ({text(nov)[:60]})", "Tax: Household services" in text(nov))
    t.get_by_test_id("tax-open").click()
    expect(t.get_by_test_id("tax-hero")).to_be_visible(timeout=3000)
    services = t.get_by_test_id("tax-kind-services")
    check("…and listed, asking for its invoice", services.get_by_test_id("tax-item").filter(has_text="Glanz").count() == 2
          and "Invoice not marked as saved" in services.get_by_test_id("tax-item").filter(has_text="2 Nov").inner_text())

    print("Work item from a shop with many kinds of things (Amazon)")
    t.locator('a[href="#buys"]').first.click()
    t.get_by_role("button", name=re.compile("Add common purchase by hand")).click()
    dlg.locator('[name="amount"]').fill("350")
    dlg.locator('[name="description"]').fill("AMZN Mktp DE monitor + cables")
    dlg.get_by_role("button", name="Save").click()
    t.locator("[data-expense]", has_text="AMZN").first.click()
    dlg.locator(".seg label", has_text=re.compile("^Work item$")).click()
    check("a work item can count only part of the purchase", dlg.locator('[name="taxPart"]').is_visible())
    dlg.locator('[name="taxPart"]').fill("210")
    dlg.get_by_role("button", name="Save").click()
    t.wait_for_timeout(100)
    t.get_by_test_id("tax-open").click()
    expect(t.get_by_test_id("tax-hero")).to_be_visible(timeout=3000)
    work = text(t.get_by_test_id("tax-kind-work"))
    check(f"…only that part counts for Tõnis (1.200 + 210 = 1.410,00)", "1.410,00" in work and "counts 210,00" in work)
    t.get_by_role("button", name="Other item").click()
    dlg.locator('[name="description"]').fill("Monitor (own card)")
    dlg.locator('[name="amount"]').fill("189,99")
    dlg.locator('[name="date"]').fill("2026-03-14")
    dlg.locator(".seg label", has_text=re.compile("^Work item$")).click()
    dlg.get_by_role("button", name="Add").click()
    t.wait_for_timeout(100)
    item = text(t.get_by_test_id("tax-kind-work").get_by_test_id("tax-item").filter(has_text="Monitor (own card)"))
    check(f"a work item paid privately is added with its date ({item})", "14 Mar" in item and "189,99" in item)
    remembered = t.evaluate("JSON.parse(localStorage.getItem('hb.records') || '{}')")
    check("a work item isn't remembered for the shop (Amazon has all kinds of things)",
          not any(r.get("type") == "taxshop" and r.get("kind") == "work" for r in remembered.values()))

    print("A purchase that was already withdrawn")
    t.locator('a[href="#buys"]').first.click()
    t.get_by_role("button", name=re.compile("Add common purchase by hand")).click()
    dlg.locator('[name="amount"]').fill("199")
    dlg.locator('[name="description"]').fill("Monitor 27 inch")
    dlg.get_by_role("button", name="Save").click()
    t.get_by_role("button", name=re.compile("I've withdrawn")).click()
    dlg.get_by_role("button", name=re.compile("^Yes")).click()
    t.wait_for_timeout(150)
    t.get_by_test_id("tax-open").click()
    expect(t.get_by_test_id("tax-mark")).to_be_visible(timeout=3000)
    t.locator("#tax-q").fill("monitor 27")
    t.get_by_test_id("tax-mark").locator("[data-mark]").first.click()
    check("a withdrawn purchase can be opened from the Tax page search", "Monitor 27 inch" in dlg.inner_text())
    check("…without a remove button (it belongs to a withdrawal)", dlg.get_by_role("button", name=re.compile("Not common|Delete")).count() == 0)
    dlg.locator(".seg label", has_text=re.compile("^Work item$")).click()
    dlg.get_by_role("button", name="Save").click()
    t.wait_for_timeout(150)
    check("…and it's now a work item", "Monitor 27 inch" in t.get_by_test_id("tax-kind-work").inner_text())

    print("Shared with Kristiina")
    t.keyboard.press("Control+s")
    t.wait_for_timeout(400)
    k.goto(BASE + "#buys")
    k.keyboard.press("Control+s")
    k.wait_for_timeout(500)
    k.goto(BASE + "#tax")
    expect(k.get_by_test_id("tax-hero")).to_be_visible(timeout=3000)
    check("Kristiina sees the same tax list (joint return)", "Fenster Putz" in k.get_by_test_id("tax-kind-services").inner_text())
    k.keyboard.press("5")
    k.wait_for_timeout(150)
    check("the Tax page has no tab of its own (5 is still Settings on her phone)", "#settings" in k.url)

    ctx_l, lap = app.new_page(browser, viewport={"width": 1366, "height": 900}, sheet=sheet)
    connect(lap, "Tõnis")
    lap.goto(BASE + "#tax")
    lap.keyboard.press("Control+s")
    lap.wait_for_timeout(500)
    lap.screenshot(path=str(SHOTS / "tax-laptop-page.png"), full_page=True)
    check("laptop shows the Tax page", lap.get_by_test_id("tax-hero").is_visible())
    ctx_l.close()
    ctx_t.close()
    ctx_k.close()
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
