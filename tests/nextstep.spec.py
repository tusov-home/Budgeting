"""
The next-step bar and the review pop-up (made-up data only).

Walks Tõnis's routine on a Pixel 7 with only the bar: set up → approve → transfer → sort →
review → withdraw → check in, and checks that the bar is on every page, never covers the
page's last line, works with G on a laptop, and fits at 340/360/412 px in light and dark.

Run from the project folder:
    python3 tests/nextstep.spec.py
"""
import importlib.util
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("appspec", HERE / "app.spec.py")
app = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app)
app.PORT = 8772
app.NOW = "2026-10-31T10:00:00+01:00"
BASE = f"http://localhost:{app.PORT}/"
FIX = HERE / "fixtures"
SHOTS = app.SHOTS
check = app.check
REVOLUT = "https://www.revolut.com/app/"


def bar_text(page):
    return page.locator("#nextbar").inner_text().replace("\xa0", " ")


def step(page):
    """The next step on screen: the bar above the tabs, or on Home the step inside the page."""
    if page.locator("#nextbar").is_visible():
        return page.locator("#nextbar .nextbar-inner").get_attribute("data-step")
    inline = page.locator("main [data-testid=home-next] .nextbar-btn")
    return inline.get_attribute("data-step") if inline.count() else None


def setup_month(page):
    page.evaluate("""async () => {
      const s = await import('/js/state.js');
      s.setIncome('2026-10', 't', 300000);
      s.setIncome('2026-10', 'k', 200000);
      s.put({ id: 'month:2026-10', type: 'month', month: '2026-10', walletBudget: 80000 });
      s.put({ id: 'fixed:test-rent', type: 'fixed', month: '2026-10', name: 'Rent', amount: 50000, payer: 't', order: 1 });
    }""")


def run(p):
    browser = p.chromium.launch()
    pixel = p.devices["Pixel 7"]
    ctx, t = app.new_page(browser, device=pixel)
    t.route("https://www.revolut.com/**", lambda r: r.fulfill(body="Revolut"))
    t.goto(BASE + "#settings")
    t.wait_for_timeout(200)
    t.get_by_text("Tõnis", exact=True).first.click()
    t.wait_for_timeout(200)

    print("Monthly: set up → approve → transfer")
    check(f"set up the month first ({bar_text(t)!r})", step(t) == "setup" and "Set up October 2026" in bar_text(t))
    t.get_by_test_id("nextbar-btn").click()
    t.wait_for_timeout(200)
    check("tapping it opens Month", t.url.endswith("#month"))
    setup_month(t)
    t.wait_for_timeout(100)
    check("then: approve the budget", step(t) == "approve" and "Approve the October 2026 budget" in bar_text(t))
    t.evaluate("location.hash = 'settings'")
    t.wait_for_timeout(200)
    t.get_by_test_id("nextbar-btn").click()
    t.wait_for_timeout(700)
    check("from any page, tapping it opens Month at the lock card",
          t.url.endswith("#month") and "flash" in t.get_by_test_id("lock-card").get_attribute("class"))
    t.get_by_role("button", name="I approve the October 2026 budget").click()
    check("after approving (waiting for Kristiina): nothing else to do yet, bar hidden", step(t) is None)
    app.be(t, "Kristiina")
    t.get_by_role("button", name="I approve the October 2026 budget").click()
    app.be(t, "Tõnis")
    # Leftover 3.700 → 1.850 each; Tõnis's deposit 3.000 − 500 − 1.850 = 650
    check(f"locked: transfer the deposit ({bar_text(t)!r})", step(t) == "transfer" and "Transfer 650,00 € to the wallet" in bar_text(t))
    btn = t.get_by_test_id("nextbar-btn")
    check("…one tap copies and opens Revolut (a link on Android)", btn.get_attribute("href") == REVOLUT and "Copy & open Revolut" in btn.inner_text())
    t.screenshot(path=str(SHOTS / "nextbar-transfer.png"))
    t.evaluate("navigator.clipboard.writeText = (x) => { sessionStorage.setItem('copied', x); return Promise.resolve(); }")
    with t.expect_navigation():
        btn.click()
    t.go_back()
    t.wait_for_timeout(300)
    check("the deposit was copied (650.00)", t.evaluate("sessionStorage.getItem('copied')") == "650.00")
    # Coming back from Revolut (simulated: the page shows again) asks to tick it
    t.evaluate("""async () => {
      const m = await import('/js/ui/month.js');
      m.askTransferDone('2026-10', 65000);
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      await new Promise(r => setTimeout(r, 600));
      document.dispatchEvent(new Event('visibilitychange'));
    }""")
    expect(t.locator("#toast")).to_contain_text("Transferred 650,00", timeout=2000)
    t.locator("#toast").get_by_role("button", name="Yes, mark done").click()
    t.wait_for_timeout(200)
    check(f"transfer ticked → next: check in (day 31, none yet) ({bar_text(t)!r})", step(t) == "checkin")

    print("Weekly: import → sort → review → withdraw")
    t.evaluate("location.hash = 'buys'")
    t.wait_for_timeout(200)
    t.set_input_files("#csv-file", str(FIX / "revolut-week1.csv"))
    expect(t.get_by_test_id("sort-count")).to_have_text("3", timeout=3000)
    t.locator("#toast").get_by_role("button", name="OK").click()
    t.evaluate("location.hash = 'month'")
    t.wait_for_timeout(200)
    check(f"sorting comes before the check-in ({bar_text(t)!r})", step(t) == "sort" and "Sort 3 purchases" in bar_text(t))
    t.get_by_test_id("nextbar-btn").click()
    t.wait_for_timeout(400)
    first_row = t.locator(".sort-row").first
    box = first_row.bounding_box()
    bar_top = t.locator("#nextbar").bounding_box()["y"]
    check("tapping it opens Purchases with the list in view (above the bar)", t.url.endswith("#buys") and box and box["y"] + box["height"] <= bar_top)
    t.get_by_role("button", name="Lidl 4521 Berlin: common").click()
    t.get_by_role("button", name="Bäckerei Schmidt, Mitte: personal").click()
    t.get_by_role("button", name="Bio Hofladen Erde: common").click()
    dlg = t.locator("#form-dialog")
    expect(dlg).to_contain_text("All sorted", timeout=2000)
    check("last sort: the review pops up with 33,80 €", "33,80" in t.get_by_test_id("review-total").inner_text())
    dlg.get_by_role("button", name="Later").click()
    check(f"Later: the bar keeps the withdrawal in view ({bar_text(t)!r})",
          step(t) == "withdraw" and "Withdraw 33,80 € from the pocket" in bar_text(t)
          and t.get_by_test_id("nextbar-btn").get_attribute("href") == REVOLUT)
    t.screenshot(path=str(SHOTS / "nextbar-withdraw.png"))
    t.evaluate("""async () => {
      const p = await import('/js/ui/purchases.js');
      p.askWithdrawn();
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      await new Promise(r => setTimeout(r, 600));
      document.dispatchEvent(new Event('visibilitychange'));
    }""")
    expect(t.locator("#toast")).to_contain_text("Withdrawn 33,80", timeout=2000)
    t.locator("#toast").get_by_role("button", name="Yes, record it").click()
    t.wait_for_timeout(200)
    check("back from Revolut: one tap records the withdrawal", "0,00" in t.get_by_test_id("withdraw-total").inner_text())
    check("…and the bar moves on to the check-in", step(t) == "checkin")
    t.get_by_test_id("nextbar-btn").click()
    expect(dlg).to_be_visible(timeout=2000)
    check("tapping it opens the check-in form on Wallet straight away (all is sorted, so no question first)",
          t.url.endswith("#wallet") and "Check in balance" in dlg.inner_text())
    dlg.locator("input").first.fill("700")
    dlg.locator('button[type="submit"]').click()
    t.wait_for_timeout(200)
    check("all done: the bar disappears", step(t) is None)

    print("Never covers the page")
    t.evaluate("""async () => { (await import('/js/state.js')).setTransferDone('2026-10', 't', false); }""")
    t.evaluate("location.hash = 'wallet'")
    t.wait_for_timeout(200)
    check("Home: the step sits inside the page, the bar above the tabs is hidden",
          step(t) == "transfer" and t.locator("#nextbar").is_hidden() and t.get_by_test_id("nextbar-btn").count() == 1)
    for name in ["month", "buys", "big", "rentals", "settings"]:
        t.evaluate(f"location.hash = '{name}'")
        t.wait_for_timeout(200)
        t.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        t.wait_for_timeout(100)
        last = t.evaluate("(() => { const k = [...document.querySelectorAll('main > .stack > *, main > *')].filter(e => e.offsetHeight); return k[k.length-1].getBoundingClientRect().bottom; })()")
        top = t.locator("#nextbar").bounding_box()["y"]
        check(f"{name}: bar shown, page's last item ends above it ({round(last)} ≤ {round(top)})", step(t) == "transfer" and last <= top + 1)
    ctx.close()

    print("Laptop: floating bar, G key, Copy amount")
    ctx, lap = app.new_page(browser, viewport={"width": 1366, "height": 768})
    lap.goto(BASE + "#settings")
    lap.get_by_text("Tõnis", exact=True).first.click()
    setup_month(lap)
    lap.evaluate("location.hash = 'big'")
    lap.wait_for_timeout(200)
    b = lap.locator("#nextbar").bounding_box()
    check("laptop: the bar floats at the bottom, centred, not full width", b and b["width"] < 800 and 768 - (b["y"] + b["height"]) >= 8)
    check("laptop: the button names its key in the tooltip", "(G)" in (lap.get_by_test_id("nextbar-btn").get_attribute("title") or ""))
    lap.keyboard.press("g")
    lap.wait_for_timeout(700)
    check("G does the next step (approve → lock card)", lap.url.endswith("#month") and "flash" in lap.get_by_test_id("lock-card").get_attribute("class"))
    lap.evaluate("""async () => {
      const s = await import('/js/state.js');
      s.voteLock('2026-10', 'lock');
      s.setDevice({ me: 'k' }); s.voteLock('2026-10', 'lock'); s.setDevice({ me: 't' });
    }""")
    lap.wait_for_timeout(200)
    check(f"laptop (no Revolut app): the money step says Copy amount ({bar_text(lap)!r})",
          step(lap) == "transfer" and lap.get_by_test_id("nextbar-btn").get_attribute("href") is None and "Copy amount" in bar_text(lap))
    # Until 2.1.3 the app said "Copied" here although this browser was not allowed to copy.
    lap.context.grant_permissions(["clipboard-read", "clipboard-write"])
    lap.get_by_test_id("nextbar-btn").click()
    expect(lap.locator("#toast")).to_contain_text("Copied 650.00", timeout=2000)
    check("the amount is really on the clipboard", lap.evaluate("navigator.clipboard.readText()") == "650.00")
    check("…copies and asks at once whether it's done", lap.locator("#toast").get_by_role("button", name="Yes, mark done").count() == 1)
    lap.screenshot(path=str(SHOTS / "nextbar-laptop.png"))
    ctx.close()

    print("Widths and dark mode")
    for scheme in ["light", "dark"]:
        for w in [340, 360, 412]:
            c, pg = app.new_page(browser, device={**pixel, "viewport": {"width": w, "height": 800}})
            pg.emulate_media(color_scheme=scheme)
            pg.goto(BASE + "#settings")
            pg.get_by_text("Tõnis", exact=True).first.click()
            setup_month(pg)
            pg.evaluate("location.hash = 'wallet'")
            pg.wait_for_timeout(250)
            over = pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
            bb = pg.get_by_test_id("nextbar-btn").bounding_box()
            check(f"{scheme} {w} px: bar fits (no sideways scroll, button ≥ 48 px high, fully on screen)",
                  not over and bb["height"] >= 47.5 and bb["x"] + bb["width"] <= w)
            pg.screenshot(path=str(SHOTS / f"nextbar-{scheme}-{w}.png"))
            c.close()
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
    for e in app.errors:
        print("  " + e)
    failed = [n for n, ok in app.checks if not ok]
    print(f"\n{len(app.checks) - len(failed)}/{len(app.checks)} checks passed, {len(app.errors)} page errors")
    sys.exit(1 if failed or app.errors else 0)
