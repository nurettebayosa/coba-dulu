"""
Choosing a photo must always answer, whatever the connection or the file. Clothsy is not called.

Run: npm run dev -- --port 5191, then  python e2e/photo_e2e.py   (URL=... for the live site)
"""
import os, time
from playwright.sync_api import sync_playwright, expect

D = os.path.dirname(os.path.abspath(__file__)); URL = os.environ.get("URL", "http://localhost:5191"); LIVE = "localhost" not in URL
S = os.path.join(D, "../public/samples/"); ME = S + "shopper.jpg"; NOT_A_PHOTO = {"name": "IMG_1.HEIC", "mimeType": "image/heic", "buffer": b"\0\0\0\x18ftypheic" + b"\0" * 400}

def page(b):
    pg = b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True).new_page()
    pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e))); return pg
def pick(pg, sel, f):  # through the real button and file dialog, as a person does
    with pg.expect_file_chooser() as fc: pg.locator(f"label[for={sel}]").first.click()
    fc.value.set_files(f)
def done(pg, name): assert not pg.errs, (name, pg.errs); pg.unroute_all(behavior="ignoreErrors"); pg.context.close(); print("PASS", name, flush=True)

def stalled(b):  # the body check never arrives: photo at once, a way on within 10 s, and Clothsy's refusal is said out loud
    pg = page(b); held = []; pg.route("**/models/**", lambda r: held.append(r))
    pg.route("**/api/tryon", lambda r: r.fulfill(status=502, json={"status": "failed", "message": "Virtual try-on isn't available right now. Please try again later."}))
    pg.goto(URL + "/p/sample-knit", wait_until="domcontentloaded"); pick(pg, "photo", ME); t = time.time()
    expect(pg.locator(".me img")).to_be_visible(timeout=2500); expect(pg.locator("#coach .progress")).to_be_in_viewport()
    expect(pg.locator("#consent")).to_be_visible(timeout=11000); print(f"   answer after {time.time() - t:.1f} s without the body check")
    expect(pg.locator("#coach")).to_contain_text("didn't load in time"); pg.locator("#consent").check(); pg.click("#go")
    expect(pg.locator("#tryon-out .stop")).to_be_in_viewport(timeout=4000); expect(pg.locator("#tryon-out a")).to_be_visible()
    pick(pg, "photo", ME); expect(pg.locator("#tryon-out .stop")).to_have_count(0); expect(pg.locator(".me img")).to_be_visible(); done(pg, "slow connection, same photo twice")

def normal(b):
    pg = page(b); pg.goto(URL + "/p/sample-blazer"); pick(pg, "photo", ME); expect(pg.locator("#coach li.ok")).to_be_visible(timeout=12000); done(pg, "normal photo")

def bad_file(b):
    pg = page(b); pg.goto(URL + "/p/sample-blazer"); pick(pg, "photo", NOT_A_PHOTO); expect(pg.locator("#coach .stop")).to_contain_text("JPEG or PNG")
    pg.click("[data-mode=photo]"); pick(pg, "mine-photo", NOT_A_PHOTO); expect(pg.locator("#mine-tool")).to_contain_text("JPEG or PNG")
    pg.goto(URL + "/sell"); pick(pg, "s-photo", NOT_A_PHOTO); expect(pg.locator("#s-tool")).to_contain_text("JPEG or PNG"); done(pg, "unreadable file, all three pickers")

with sync_playwright() as p:
    b = p.chromium.launch()
    for f in (stalled, normal, bad_file): f(b)
