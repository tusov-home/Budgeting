"""
End-to-end test: "Saved" and "Copied" only when it is true (made-up data only).
A full storage is said and can be tried again; a failed copy never says "Copied".
Saved data that cannot be read is put aside and said, never taken for "empty" and written over.

Run from the project folder:
    python3 tests/save.spec.py
Reuses the server, fake Sheet and helpers from app.spec.py.
"""
import importlib.util
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("appspec", HERE / "app.spec.py")
app = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app)
app.PORT = 8773
BASE = f"http://localhost:{app.PORT}/"
check = app.check

# Fill what is left of the real storage, down to the last characters, as another app on the same address could.
FILL = """() => {
  for (let n = 1 << 20, i = 0; n >= 1; n = n >> 1) {
    for (;;) { try { localStorage.setItem('other-app-' + i, 'x'.repeat(n)); i++; } catch { break; } }
  }
}"""
FREE = "() => { for (const k of Object.keys(localStorage)) if (k.startsWith('other-app-')) localStorage.removeItem(k); }"
ADD = """async (n) => { const s = await import('/js/state.js');
  s.put({ id: 'fixed:made-up-' + n, type: 'fixed', month: '2026-10', name: 'Made up ' + n, amount: 1234, payer: 't', order: n }); }"""
ADD_RENT = """async () => { const s = await import('/js/rentals/store.js');
  s.put({ id: 'rpaid:made-up', type: 'rpaid', billId: 'made-up', due: '2026-10-01' }); }"""
NO_COPY = "() => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('no', 'NotAllowedError')); }"


def stored(page, key="hb.records"):
    return page.evaluate("(k) => Object.keys(JSON.parse(localStorage.getItem(k) || '{}'))", key)


def toast(page):
    return page.locator("#toast").inner_text().replace("\xa0", " ")


def full_storage(browser, pixel):
    print("Full storage")
    _, page = app.new_page(browser, device=pixel)
    page.goto(BASE + "#month")
    banner = page.locator("#save-banner")
    page.evaluate(ADD, 1)
    check("a normal save says nothing", not banner.is_visible() and "fixed:made-up-1" in stored(page))
    page.evaluate(FILL)
    page.evaluate(ADD, 2)
    page.wait_for_timeout(200)
    check("the change is not in the storage", "fixed:made-up-2" not in stored(page))
    check("the app says it is not saved", banner.is_visible() and "Not saved" in banner.inner_text())
    if not banner.is_visible():
        return
    check("no sideways scrolling with the banner", page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
    page.screenshot(path=str(app.SHOTS / "phone-not-saved.png"))
    banner.get_by_role("button", name="Try again").click()
    check("still full: it stays and says so", banner.is_visible() and "Still no room" in toast(page))
    with page.expect_download() as dl:
        banner.get_by_role("button", name="Download backup").click()
    check("the backup holds the unsaved change", "fixed:made-up-2" in Path(dl.value.path()).read_text(encoding="utf-8"))
    page.evaluate(FREE)
    banner.get_by_role("button", name="Try again").click()
    check("room again: saved, and the message goes", not banner.is_visible() and "fixed:made-up-2" in stored(page))
    page.reload()
    check("still there after a reload", "fixed:made-up-2" in stored(page))
    page.evaluate(FILL)
    page.evaluate(ADD_RENT)
    page.wait_for_timeout(200)
    check("My money says it too", banner.is_visible())
    page.evaluate(FREE)
    page.evaluate(ADD_RENT)
    check("the next save that works clears it", not banner.is_visible() and "rpaid:made-up" in stored(page, "hr.records"))
    page.evaluate(FILL)
    page.evaluate(ADD, 3)
    page.evaluate("""async () => { (await import('/js/state.js')).resetDevice(); }""")
    page.evaluate(FREE)
    page.evaluate("""async () => { (await import('/js/storage.js')).saveAgain?.(); }""")
    check("Forget this phone: nothing comes back", stored(page) == [])


def full_while_syncing(browser, pixel):
    print("Full storage while the other phone's change arrives")
    sheet = app.FakeSheet()
    _, a = app.new_page(browser, device=pixel, sheet=sheet)
    _, b = app.new_page(browser, device=pixel, sheet=sheet)
    for page in (a, b):
        page.goto(BASE + "#settings")
        page.fill("#sync-url", app.SYNC_URL)
        page.fill("#sync-key", app.KEY)
        page.get_by_role("button", name="Test and save").click()
        expect(page.locator("html")).to_have_attribute("data-sync", "ok", timeout=5000)
    a.evaluate(ADD, 7)
    a.evaluate("async () => (await import('/js/sync.js')).syncNow()")
    # Room for small notes (the sync position) but not for the record: the risky case.
    b.evaluate(FILL)
    b.evaluate("() => { localStorage.removeItem(Object.keys(localStorage).filter((k) => k.startsWith('other-app-')).sort((x, y) => localStorage[x].length - localStorage[y].length).find((k) => localStorage[k].length >= 32)); }")
    b.evaluate("async () => (await import('/js/sync.js')).syncNow()")
    check("the arriving change did not fit", "fixed:made-up-7" not in stored(b))
    b.evaluate(FREE)
    b.reload()
    expect(b.locator("html")).to_have_attribute("data-sync", "ok", timeout=5000)
    b.evaluate("async () => (await import('/js/sync.js')).syncNow()")
    check("after a restart with room it is fetched again", "fixed:made-up-7" in stored(b))


BROKEN = '{"fixed:old":{"id":"fixed:old","type":"fixed","name":"Made up rent","amount":9'  # cut off halfway
HOLDS = "(t) => Object.keys(localStorage).filter((k) => localStorage[k] === t)"


def set_up_sync(page):
    page.goto(BASE + "#settings")
    page.fill("#sync-url", app.SYNC_URL)
    page.fill("#sync-key", app.KEY)
    page.get_by_role("button", name="Test and save").click()
    expect(page.locator("html")).to_have_attribute("data-sync", "ok", timeout=5000)


def unreadable(browser, pixel):
    print("Saved data that cannot be read")
    _, page = app.new_page(browser, device=pixel)
    page.goto(BASE + "#month")
    banner = page.locator("#unreadable-banner")
    page.evaluate(ADD, 1)
    page.reload()
    check("readable data: no message", not banner.is_visible() and "fixed:made-up-1" in stored(page))
    page.evaluate("(t) => localStorage.setItem('hb.records', t)", BROKEN)
    page.reload()
    page.evaluate(ADD, 2)
    check("a change does not write over the unreadable text", len(page.evaluate(HOLDS, BROKEN)) == 1)
    check("the new change is saved too", page.evaluate("() => localStorage['hb.records'].includes('made-up-2')"))
    check("the app says so", banner.is_visible() and "could not be read" in banner.inner_text())
    if not banner.is_visible():
        return
    for width in (340, 360, 412):
        page.set_viewport_size({"width": width, "height": 800})
        check(f"no sideways scrolling at {width} px", page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
    page.screenshot(path=str(app.SHOTS / "phone-unreadable.png"))
    with page.expect_download() as dl:
        banner.get_by_role("button", name="Download the copy").click()
    got = json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))
    check("the download holds the whole text", BROKEN in got["texts"].values())
    page.reload()
    check("still said after a restart", banner.is_visible() and "fixed:made-up-2" in stored(page))
    page.evaluate("() => localStorage.setItem('hb.records', 'null')")
    page.reload()
    check("a second one is kept beside the first", len(page.evaluate(HOLDS, BROKEN)) == 1 and len(page.evaluate(HOLDS, "null")) == 1)
    banner.get_by_role("button", name="Delete the copy").click()
    check("deleted, and the message goes", not banner.is_visible() and not page.evaluate(HOLDS, BROKEN))
    page.locator("#toast").get_by_role("button", name="Undo").click()
    check("Undo brings the copy back", banner.is_visible() and len(page.evaluate(HOLDS, BROKEN)) == 1)
    page.evaluate("async () => { (await import('/js/state.js')).resetDevice(); }")
    check("Forget this phone removes it too", not page.evaluate(HOLDS, BROKEN))

    print("The same with a full storage: no room for a copy")
    _, full = app.new_page(browser, device=pixel)
    full.goto(BASE + "#month")
    full.evaluate("(t) => localStorage.setItem('hb.records', t)", BROKEN)
    full.evaluate(FILL)
    full.reload()
    full.evaluate(FREE)
    full.evaluate(ADD, 3)
    check("the unreadable text stays in its place", full.evaluate("() => localStorage['hb.records']") == BROKEN)
    check("and the change is said to be not saved", full.locator("#save-banner").is_visible())


def unreadable_with_sync(browser, pixel):
    print("Unreadable data with the Sheet connected")
    sheet = app.FakeSheet()
    _, page = app.new_page(browser, device=pixel, sheet=sheet)
    set_up_sync(page)
    sync_now = "async () => (await import('/js/sync.js')).syncNow()"
    page.evaluate(ADD, 7)
    page.evaluate(sync_now)
    page.evaluate("(t) => localStorage.setItem('hb.records', t)", BROKEN)
    page.reload()
    page.evaluate(sync_now)
    check("everything comes back from the Sheet", "fixed:made-up-7" in page.evaluate(
        "async () => Object.keys((await import('/js/state.js')).allRecords())"))
    # A change that was not sent yet, and then the list of unsent changes cannot be read.
    page.evaluate(ADD, 8)  # sent 2 s later; the app is closed before that
    page.evaluate("() => localStorage.setItem('hb.dirty', '[\"fixed:ma')")
    page.reload()
    page.evaluate(sync_now)
    _, other = app.new_page(browser, device=pixel, sheet=sheet)
    set_up_sync(other)
    check("an unsent change still reaches the other phone", "fixed:made-up-8" in stored(other))


def failed_copy(browser, pixel):
    print("Copying fails")
    ask = """async () => { const m = await import('/js/ui/revolut.js');
      m.copyAndAsk(3380, { question: 'Withdrawn?', yes: 'Yes, record it', markDone() {} }); }"""
    _, laptop = app.new_page(browser, viewport={"width": 1366, "height": 768})
    laptop.goto(BASE + "#month")
    laptop.evaluate("() => { navigator.clipboard.writeText = () => Promise.resolve(); }")
    laptop.evaluate(ask)
    laptop.wait_for_timeout(100)
    check("laptop: a copy that works says Copied 33.80", "Copied 33.80" in toast(laptop) and "Yes, record it" in toast(laptop))
    laptop.evaluate(NO_COPY)
    laptop.evaluate(ask)
    laptop.wait_for_timeout(100)
    t = toast(laptop)
    check("laptop: a failed copy says so, with the amount to type", "Copied" not in t and "not copied" in t and "33.80" in t)
    _, phone = app.new_page(browser, device=pixel)
    phone.goto(BASE + "#month")
    phone.evaluate(NO_COPY)
    phone.evaluate(ask)
    phone.wait_for_timeout(100)
    check("phone: said at once", "not copied" in toast(phone) and "33.80" in toast(phone))
    phone.goto(BASE + "#settings")
    phone.evaluate("() => { window.hbErrors.list(); localStorage.setItem('hb.errors', JSON.stringify([{ at: '2026-10-01', message: 'made up' }])); }")
    phone.reload()
    phone.evaluate(NO_COPY)
    phone.locator('[data-act="copy-errors"]').evaluate("(b) => b.click()")
    phone.wait_for_timeout(100)
    check("the error log: no false Copied", "not copied" in toast(phone))


def run(p):
    browser = p.chromium.launch()
    pixel = p.devices["Pixel 7"]
    full_storage(browser, pixel)
    full_while_syncing(browser, pixel)
    unreadable(browser, pixel)
    unreadable_with_sync(browser, pixel)
    failed_copy(browser, pixel)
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
    # The full storage and the refused copies are written to the console on purpose.
    app.errors[:] = [e for e in app.errors if "Could not save" not in e]
    if app.errors:
        print("Page errors:")
        for e in app.errors:
            print("  " + e)
    failed = [n for n, ok in app.checks if not ok]
    print(f"\n{len(app.checks) - len(failed)}/{len(app.checks)} checks passed, {len(app.errors)} page errors")
    sys.exit(1 if failed or app.errors else 0)
