"""
Phone standard checks (mobile.md of the home-web-app-builder skill), made-up data only:
- tap targets at least 44 px, small text at least 12 px, on every page (Pixel 7)
- no sideways scrolling at 340, 360 and 412 px, light and dark; screenshots to tests/screenshots/mobile-*
- no browser confirm() boxes: "Forget this phone" asks in the app's own dialog, Esc closes it
- every app file is saved at install, so a screen never opened before works offline

Run from the project folder:
    python3 tests/mobile.spec.py
"""
import importlib.util
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("appspec", HERE / "app.spec.py")
app = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app)
app.PORT = 8771
app.NOW = "2026-11-20T10:00:00+01:00"
BASE = f"http://localhost:{app.PORT}/"
SHOTS = app.SHOTS
check = app.check

PAGES = ["month", "wallet", "buys", "big", "rentals", "settings"]

# Everything a finger can tap, measured as drawn (a label around a check box counts as its tap area).
MEASURE = """() => {
  const visible = (el) => { const r = el.getBoundingClientRect(); const st = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && !el.closest('[hidden], details:not([open]) > :not(summary)'); };
  const small = [];
  const sel = 'button, a[href], [role="button"], input:not([type="hidden"]), select, summary, .seg label';
  for (const el of document.querySelectorAll(sel)) {
    if (!visible(el) || el.closest('#toast:not(.show)') || el.matches('.skip-link')) continue; // skip link: only on keyboard focus
    if (el.matches('.seg input')) continue;          // hidden radio, its label is the target
    let target = el;
    if (el.matches('input[type="checkbox"]')) target = el.closest('label') || el;
    // Fields inside a text block (e.g. a link in a sentence) are exempt in the standard.
    if (el.matches('a') && el.closest('p, li .sub, .hint, .small')) continue;
    if (el.matches('input:not([type="checkbox"]), select')) continue; // fields are measured by height below
    const r = target.getBoundingClientRect();
    // A small-looking control may get its tap area from an invisible ::after (mobile.md allows this).
    const after = getComputedStyle(target, '::after');
    const hitH = after.position === 'absolute' ? Math.max(r.height, parseFloat(after.height) || 0) : r.height;
    if (r.width < 43.5 || hitH < 43.5) small.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  for (const el of document.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="hidden"]), select')) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.height < 43.5) small.push(`${el.tagName.toLowerCase()}#${el.id} height ${Math.round(r.height)}`);
  }
  const tiny = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const n = walker.currentNode; const el = n.parentElement;
    if (!n.textContent.trim() || !el || !visible(el)) continue;
    const px = parseFloat(getComputedStyle(el).fontSize);
    if (px < 11.95) tiny.add(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} ${px}px`);
  }
  return { small: [...new Set(small)], tiny: [...tiny] };
}"""


def run(p):
    browser = p.chromium.launch()
    pixel = p.devices["Pixel 7"]
    ctx, t = app.new_page(browser, device=pixel)
    t.goto(BASE + "#settings")
    t.get_by_text("Tõnis", exact=True).first.click()  # "This is Tõnis's phone": shows My money too
    t.wait_for_timeout(200)
    t.evaluate("""async () => {
      const s = await import('/js/state.js');
      s.setIncome('2026-11', 't', 300000);
      s.setIncome('2026-11', 'k', 200000);
      s.put({ id: 'month:2026-11', type: 'month', month: '2026-11', walletBudget: 80000 });
      s.put({ id: 'fixed:test-rent', type: 'fixed', month: '2026-11', name: 'Rent', amount: 50000, payer: 't', order: 1 });
      s.put({ id: 'fixed:test-net', type: 'fixed', month: '2026-11', name: 'Internet', amount: 3000, payer: 'k', order: 2 });
    }""")
    t.evaluate("location.hash = 'buys'")
    t.wait_for_timeout(200)
    t.set_input_files("#csv-file", str(HERE / "fixtures" / "revolut-week1.csv"))  # rows to sort on Purchases
    t.wait_for_timeout(300)

    print("Tap targets and text size (Pixel 7)")
    for name in PAGES:
        t.evaluate(f"location.hash = '{name}'")
        t.wait_for_timeout(250)
        r = t.evaluate(MEASURE)
        check(f"{name}: every tap target ≥ 44 px" + ("" if not r["small"] else f" — {r['small'][:6]}"), not r["small"])
        check(f"{name}: no text under 12 px" + ("" if not r["tiny"] else f" — {r['tiny'][:6]}"), not r["tiny"])

    print("A form open (Add fixed cost)")
    t.evaluate("location.hash = 'month'")
    t.wait_for_timeout(200)
    t.keyboard.press("f")
    expect(t.locator("#form-dialog")).to_be_visible()
    r = t.evaluate(MEASURE.replace("document.querySelectorAll(sel)", "document.querySelector('#form-dialog').querySelectorAll(sel)"))
    check("form: every tap target ≥ 44 px" + ("" if not r["small"] else f" — {r['small'][:6]}"), not r["small"])
    t.screenshot(path=str(SHOTS / "mobile-form.png"))
    t.keyboard.press("Escape")

    print("Forget this phone: the app's own dialog, not confirm()")
    browser_boxes = []
    t.on("dialog", lambda d: (browser_boxes.append(d.message), d.dismiss()))
    t.evaluate("location.hash = 'settings'")
    t.wait_for_timeout(200)
    t.locator('[data-act="reset"]').click()
    dlg = t.locator("#form-dialog")
    expect(dlg).to_be_visible()
    check("no browser box", not browser_boxes)
    check("buttons say what happens", dlg.get_by_role("button", name="Forget this phone").count() == 1 and dlg.get_by_role("button", name="Keep data").count() == 1)
    check("focus is on the heading, not a button", t.evaluate("document.activeElement.id") == "form-dialog-title")
    t.screenshot(path=str(SHOTS / "mobile-forget-dialog.png"))
    # Back on Android closes a native <dialog> by itself (Chrome's close watcher), which desktop
    # Chromium can't simulate; Esc is the same step on the laptop.
    t.keyboard.press("Escape")
    t.wait_for_timeout(200)
    check("Esc closes the dialog and keeps the page", not dlg.is_visible() and "settings" in t.url)
    check("…and nothing was forgotten", t.evaluate("Object.keys(localStorage).some(k => k.startsWith('hb.'))"))
    t.locator('[data-act="reset"]').click()
    dlg.get_by_role("button", name="Keep data").click()
    check("Keep data keeps the data", t.evaluate("Object.keys(localStorage).some(k => k.startsWith('hb.'))"))

    print("Typing on the phone: the bars step aside")
    t.evaluate("location.hash = 'month'")
    t.wait_for_timeout(250)
    check("before typing: tabs and next-step bar shown", t.locator(".tabs").is_visible() and t.locator("#nextbar").is_visible())
    t.locator("#wallet-budget").focus()
    t.wait_for_timeout(450)
    check("typing in a field: tabs and next-step bar hidden", not t.locator(".tabs").is_visible() and not t.locator("#nextbar").is_visible())
    r = t.locator("#wallet-budget").bounding_box()
    check("…and the field is fully on screen", r["y"] >= 0 and r["y"] + r["height"] <= t.viewport_size["height"])
    t.locator("#income-t").focus()
    t.wait_for_timeout(150)
    check("moving to the next field keeps them hidden", not t.locator(".tabs").is_visible())
    t.locator("#income-t").blur()
    t.wait_for_timeout(150)
    check("done typing: both back", t.locator(".tabs").is_visible() and t.locator("#nextbar").is_visible())

    print("Safety net for errors")
    # (The test page's fake clock swallows errors thrown in timers, so use a failed promise: also a real path.)
    t.evaluate("() => { Promise.reject(new Error('test boom (made up)')); }")
    t.wait_for_timeout(200)
    banner = t.locator("#error-banner")
    check("an unexpected error shows 'Something went wrong. Your data is safe.'", banner.is_visible() and "Your data is safe" in banner.inner_text())
    check("…with Reload and Copy details", banner.get_by_role("button", name="Reload").count() == 1 and banner.get_by_role("button", name="Copy details").count() == 1)
    log = t.evaluate("JSON.parse(localStorage.getItem('hb.errors'))")
    check("…and a note in the local error log (message, page, version)", log and "test boom" in log[-1]["message"] and log[-1]["page"] == "#month" and log[-1]["version"])
    t.screenshot(path=str(SHOTS / "mobile-error-banner.png"))
    banner.get_by_role("button", name="Hide").click()
    t.evaluate("location.hash = 'settings'")
    t.wait_for_timeout(200)
    check("Settings → Privacy shows the error log with Copy", "1 error" in t.get_by_test_id("error-log").inner_text()
          and t.get_by_role("button", name="Copy error log").count() == 1)
    t.get_by_role("button", name="Clear", exact=True).click()
    t.wait_for_timeout(100)
    check("Clear empties it (with Undo)", "empty" in t.get_by_test_id("error-log").inner_text())

    print("Content security policy")
    blocked = t.evaluate("fetch('https://example.com/steal').then(() => false, () => true)")
    check("the page can't send anything to other sites (CSP)", blocked)
    check("…but Google Apps Script (the Sheet sync) is allowed",
          "https://script.google.com" in t.evaluate("document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]').content"))
    app.errors[:] = [e for e in app.errors if "test boom" not in e and "Content Security Policy" not in e and "example.com" not in e]

    print("A form survives the app being closed")
    t.evaluate("location.hash = 'month'")
    t.wait_for_timeout(200)
    t.keyboard.press("f")
    dlg = t.locator("#form-dialog")
    dlg.locator('[name="name"]').fill("Gym (made up)")
    dlg.locator('[name="amount"]').fill("29,90")
    t.reload()  # like Android closing the app in the background
    t.wait_for_timeout(500)
    check("after restart: a note says the unfinished form is kept", "unfinished \"Add fixed cost\" is kept" in t.locator("#toast").inner_text())
    t.locator("#toast").get_by_role("button", name="OK").click()
    t.keyboard.press("f")
    check("opening it again fills in what was typed", dlg.locator('[name="name"]').input_value() == "Gym (made up)"
          and dlg.locator('[name="amount"]').input_value() == "29,90" and t.get_by_test_id("draft-note").is_visible())
    t.keyboard.press("Escape")
    t.keyboard.press("f")
    check("cancelling throws the draft away: next time it starts empty", dlg.locator('[name="name"]').input_value() == ""
          and t.get_by_test_id("draft-note").count() == 0)
    t.keyboard.press("Escape")

    print("Offline: every file saved at install")
    t.evaluate("navigator.serviceWorker.ready")
    t.wait_for_timeout(500)
    cached = t.evaluate("""async () => {
      const c = await caches.open((await caches.keys()).find(k => k.startsWith('household-budget-v')));
      return (await c.keys()).map(r => new URL(r.url).pathname);
    }""")
    check(f"rentals screen code saved before it was ever needed ({len(cached)} files)", "/js/ui/rentals/year.js" in cached and "/js/lib/versions.js" in cached)
    ctx.set_offline(True)
    t.reload()
    t.wait_for_timeout(500)
    t.evaluate("location.hash = 'month'")
    t.wait_for_timeout(200)
    check("opens offline with its data", t.locator(".tabs").is_visible() and "Rent" in t.locator("main").inner_text())
    ctx.set_offline(False)
    # The version check and sync fail while offline; that is expected, not a page error.
    app.errors[:] = [e for e in app.errors if "ERR_INTERNET_DISCONNECTED" not in e]
    ctx.close()

    print("Widths 340 / 360 / 412, light and dark: no sideways scrolling")
    for scheme in ["light", "dark"]:
        for w in [340, 360, 412]:
            c, pg = app.new_page(browser, device={**pixel, "viewport": {"width": w, "height": 800}})
            pg.emulate_media(color_scheme=scheme)
            pg.goto(BASE + "#settings")
            pg.get_by_text("Tõnis", exact=True).first.click()
            pg.wait_for_timeout(150)
            bad = []
            for name in PAGES:
                pg.evaluate(f"location.hash = '{name}'")
                pg.wait_for_timeout(200)
                if pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"):
                    bad.append(name)
                if w == 340 or name == "month":
                    pg.screenshot(path=str(SHOTS / f"mobile-{scheme}-{w}-{name}.png"))
            check(f"{scheme} {w} px: no sideways scrolling" + (f" on {bad}" if bad else ""), not bad)
            c.close()
    browser.close()


if __name__ == "__main__":
    srv = app.start_server()
    try:
        with sync_playwright() as p:
            run(p)
    finally:
        srv.shutdown()
    failed = [n for n, ok in app.checks if not ok]
    for e in app.errors:
        print("  " + e)
    print(f"\n{len(app.checks) - len(failed)}/{len(app.checks)} checks passed, {len(app.errors)} page errors")
    sys.exit(1 if failed or app.errors else 0)
