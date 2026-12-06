"""
End-to-end test: "both changed it" messages, What's new, Hide amounts (made-up data only).

Run from the project folder:
    python3 tests/bothchanged.spec.py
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
app.PORT = 8767
BASE = f"http://localhost:{app.PORT}/"
SHOTS = app.SHOTS
check = app.check


def sync(*pages):
    for p in pages:
        p.keyboard.press("Control+s")
        p.wait_for_timeout(400)


def set_budget(page, euros):
    page.locator('.tabs [data-view="month"]').click()
    page.fill("#wallet-budget", euros)
    page.keyboard.press("Enter")
    page.wait_for_timeout(150)


def banner(page):
    el = page.locator("#conflict-banner")
    return el.inner_text().replace("\xa0", " ") if el.is_visible() else ""


def run(p):
    browser = p.chromium.launch()
    pixel = p.devices["Pixel 7"]
    sheet = app.FakeSheet()
    ctx_t, tonis = app.new_page(browser, device=pixel, sheet=sheet)
    ctx_k, kris = app.new_page(browser, device=pixel, sheet=sheet)

    def connect(page, me):
        page.goto(BASE + "#settings")
        page.get_by_text(me, exact=True).first.click()
        page.fill("#sync-url", app.SYNC_URL)
        page.fill("#sync-key", app.KEY)
        page.get_by_role("button", name="Test and save").click()
        page.locator('.tabs [data-view="wallet"]').click()
        expect(page.locator("html")).to_have_attribute("data-sync", "ok", timeout=5000)

    connect(tonis, "Tõnis")
    connect(kris, "Kristiina")
    print("What's new")
    # The version the current WHATS_NEW line is about (js/version.js), so a new release needs no test change.
    wn_version = re.search(r"WHATS_NEW = \{\s*version: '([^']+)'", (app.ROOT / "js" / "version.js").read_text()).group(1)
    check("a phone without data doesn't show What's new", not tonis.locator("#whatsnew-banner").is_visible())

    tonis.goto(BASE + "#month")
    tonis.get_by_role("button", name="Start empty").click()
    tonis.fill("#income-t", "3000")
    tonis.keyboard.press("Enter")
    tonis.fill("#income-k", "2500")
    tonis.keyboard.press("Enter")
    set_budget(tonis, "800")
    sync(tonis, kris)
    kris.locator('.tabs [data-view="month"]').click()
    check("Kristiina has the October budget", kris.locator("#wallet-budget").input_value() == "800,00")

    # ----- 1. Tõnis's change is still waiting (offline) when Kristiina's newer one arrives -----
    print("Both changed it: mine not sent yet")
    ctx_t.set_offline(True)
    set_budget(tonis, "850")
    kris.wait_for_timeout(300)
    set_budget(kris, "900")
    sync(kris)
    ctx_t.set_offline(False)
    tonis.wait_for_timeout(300)
    sync(tonis)
    text = banner(tonis)
    check(f"Tõnis is told whose change was kept ({text[:90]}…)",
          "You and Kristiina both changed the October 2026 wallet budget" in text
          and "Kristiina's change was kept: 900,00 € (yours: 850,00 €)" in text)
    check("…the newer change is the one in the app", tonis.locator("#wallet-budget").input_value() == "900,00")
    check("…with 'Use mine' and 'OK, keep it'", "Use mine" in text and "OK, keep it" in text)
    check("Kristiina (whose change was kept) gets no message", banner(kris) == "")
    for w in (412, 360, 340):
        tonis.set_viewport_size({"width": w, "height": 800})
        check(f"no sideways scrolling with the message at {w} px",
              not tonis.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
        tonis.screenshot(path=str(SHOTS / f"bothchanged-{w}.png"))
    tonis.emulate_media(color_scheme="dark")
    tonis.screenshot(path=str(SHOTS / "bothchanged-360-dark.png"))
    tonis.emulate_media(color_scheme="light")
    tonis.set_viewport_size({"width": 412, "height": 915})

    tonis.locator("#conflict-banner").get_by_role("button", name="Use mine").click()
    tonis.wait_for_timeout(150)
    check("'Use mine' puts 850 back and closes the message",
          tonis.locator("#wallet-budget").input_value() == "850,00" and banner(tonis) == "")
    sync(tonis, kris)
    kris.wait_for_timeout(200)
    check("…it reaches Kristiina", kris.locator("#wallet-budget").input_value() == "850,00")
    check("…as an ordinary later change: no message for her", banner(kris) == "")

    # ----- 2. Tõnis's change was sent, Kristiina changed it later without having seen it -----
    print("Both changed it: mine sent, theirs blind")
    ctx_k.set_offline(True)
    set_budget(tonis, "870")
    sync(tonis)
    kris.wait_for_timeout(300)
    set_budget(kris, "880")
    ctx_k.set_offline(False)
    kris.wait_for_timeout(300)
    sync(kris, tonis)
    tonis.wait_for_timeout(200)
    text = banner(tonis)
    check(f"Tõnis is told even though his change had reached the Sheet ({text[:60]}…)",
          "880,00 € (yours: 870,00 €)" in text)
    check("Kristiina (newer) gets no message", banner(kris) == "")
    tonis.locator("#conflict-banner").get_by_role("button", name="OK, keep it").click()
    check("'OK, keep it' closes the message and keeps hers", banner(tonis) == "" and tonis.locator("#wallet-budget").input_value() == "880,00")

    # Ordinary edits one after the other: no message.
    set_budget(kris, "890")
    sync(kris, tonis)
    set_budget(tonis, "895")
    sync(tonis, kris)
    check("edits one after the other: no message on either phone", banner(tonis) == "" and banner(kris) == "")

    # ----- 3. Tõnis approved, then Kristiina changed the budget -----
    print("Approval")
    tonis.get_by_role("button", name=re.compile("I approve the October 2026 budget")).click()
    sync(tonis, kris)
    kris.reload()
    kris.wait_for_timeout(300)
    kris.locator('.tabs [data-view="month"]').click()
    kris.fill("#income-k", "2600")
    kris.keyboard.press("Enter")
    kris.wait_for_timeout(150)
    sync(kris, tonis)
    tonis.wait_for_timeout(200)
    text = banner(tonis)
    check(f"Tõnis is told his approval no longer counts ({text[:70]}…)",
          "Kristiina changed the October 2026 budget after you approved it" in text and "Review the budget" in text)
    tonis.locator("#conflict-banner").get_by_role("button", name="Review the budget").click()
    tonis.wait_for_timeout(700)
    check("'Review the budget' opens the lock card", "flash" in tonis.get_by_test_id("lock-card").get_attribute("class") and banner(tonis) == "")

    # ----- Hide amounts -----
    print("Hide amounts")
    tonis.locator('.tabs [data-view="wallet"]').click()
    tonis.keyboard.press("h")
    tonis.wait_for_timeout(150)
    remaining = tonis.get_by_test_id("remaining").inner_text()
    check(f"H hides the amounts on Wallet ({remaining!r})", "•••" in remaining and not re.search(r"\d", remaining))
    check("…and in the next-step bar", not re.search(r"\d+,\d\d", tonis.locator("#nextbar").inner_text()))
    tonis.locator('.tabs [data-view="month"]').click()
    tonis.wait_for_timeout(200)
    sec = tonis.evaluate("getComputedStyle(document.querySelector('#income-t')).webkitTextSecurity")
    check(f"…money fields show dots while not typed in ({sec})", sec == "disc")
    tonis.locator("#income-t").focus()
    sec = tonis.evaluate("getComputedStyle(document.querySelector('#income-t')).webkitTextSecurity")
    check("…and the number while typing", sec == "none")
    tonis.locator("#income-t").blur()
    tonis.screenshot(path=str(SHOTS / "hide-amounts-month.png"))
    tonis.locator("#settings-btn").click()
    check("Settings shows the switch on", tonis.get_by_test_id("hide-amounts").is_checked())
    check("only this phone: Kristiina still sees numbers", re.search(r"\d", kris.locator("main").inner_text().split("Fixed costs")[0] + kris.locator("#wallet-budget").input_value()) is not None)
    tonis.get_by_test_id("hide-amounts").uncheck()
    tonis.locator('.tabs [data-view="wallet"]').click()
    check("unticking shows the numbers again", re.search(r"\d", tonis.get_by_test_id("remaining").inner_text()) is not None)

    # ----- What's new after an update -----
    print("What's new")
    # The version the current WHATS_NEW line is about (js/version.js), so a new release needs no test change.
    wn_version = re.search(r"WHATS_NEW = \{\s*version: '([^']+)'", (app.ROOT / "js" / "version.js").read_text()).group(1)
    tonis.evaluate("localStorage.setItem('hb.seenVersion', JSON.stringify('2026-12-06 h'))")
    tonis.reload()
    tonis.wait_for_timeout(300)
    wn = tonis.locator("#whatsnew-banner")
    check("after an update, one line says what's new", wn.is_visible() and f"New in {wn_version}" in wn.inner_text())
    tonis.screenshot(path=str(SHOTS / "whatsnew-412.png"))
    wn.get_by_role("button", name="OK").click()
    tonis.reload()
    tonis.wait_for_timeout(300)
    check("OK: not shown again", not tonis.locator("#whatsnew-banner").is_visible())
    tonis.evaluate("localStorage.setItem('hb.seenVersion', JSON.stringify('" + wn_version + "'))")
    tonis.reload()
    tonis.wait_for_timeout(300)
    check("a later release that leaves the line alone shows nothing to a phone that saw it", not tonis.locator("#whatsnew-banner").is_visible())
    kris.evaluate("localStorage.removeItem('hb.seenVersion')")
    kris.reload()
    kris.wait_for_timeout(300)
    wn_k = kris.locator("#whatsnew-banner")
    shown = kris.evaluate("""[...document.querySelectorAll('.banner, #sync-alert, main .notice-tap, main .notice.reason')]
        .filter(e => !e.hidden && getComputedStyle(e).display !== 'none').length""")
    check("a phone with data that never saw a What's new line gets it once (shown, or waiting its turn)",
          wn_k.get_attribute("hidden") is None)
    check(f"only one message shows at a time ({shown})", shown == 1)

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
