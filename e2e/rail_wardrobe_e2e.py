"""
The rail, the closer look and the wardrobe, used the way a visitor does, on a laptop and on a phone.
Clothsy is not called: the try-on routes are answered here, with our saved sample picture as the result.

Run: npm run dev -- --port 5191, then  python e2e/rail_wardrobe_e2e.py   (SHOTS=folder saves screenshots)
"""
import os
from playwright.sync_api import sync_playwright, expect

D = os.path.dirname(os.path.abspath(__file__)); URL = os.environ.get("URL", "http://localhost:5191"); SHOTS = os.environ.get("SHOTS")
PIC = os.path.join(D, "../public/samples/shopper-blazer.jpg"); ME = os.path.join(D, "../public/samples/shopper.jpg")

def go(b, w, h, touch):
    c = b.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch); pg = c.new_page()
    errors = []; pg.on("pageerror", lambda e: errors.append(str(e))); pg.on("console", lambda m: errors.append(m.text) if m.type == "error" and not m.text.startswith("INFO:") else None)
    shot = lambda n: SHOTS and pg.screenshot(path=f"{SHOTS}/{w}-{n}.png")
    fits = lambda: pg.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth") or errors.append("sideways scroll at " + pg.url)
    pg.goto(URL, wait_until="networkidle"); fits()
    pg.locator(".rail-stage").scroll_into_view_if_needed(); pg.evaluate("document.querySelector('.rail').scrollIntoView()"); pg.wait_for_timeout(900); shot("rail")
    h3 = pg.locator(".rail-card h3"); expect(h3).to_have_text("Cream knit with a draped front")
    b3 = pg.locator(".rail-item button").nth(3)
    if touch:
        r = b3.bounding_box(); pg.touchscreen.tap(r["x"] + 20, r["y"] + r["height"] * .7)
        expect(h3).to_have_text("Grey cropped denim jacket"); assert pg.locator("dialog").count() == 0, "first tap must only turn the piece"
        pg.wait_for_timeout(700); shot("rail2"); r = b3.bounding_box(); pg.touchscreen.tap(r["x"] + 40, r["y"] + r["height"] * .5)
    else:
        b3.hover(); expect(h3).to_have_text("Grey cropped denim jacket"); pg.wait_for_timeout(700); shot("rail2"); b3.click()
    expect(pg.locator("dialog.look")).to_be_visible(); pg.wait_for_timeout(700); shot("look")
    ink, ground = (pg.evaluate("s => getComputedStyle(document.querySelector(s))[s === 'dialog' ? 'backgroundColor' : 'color']", s) for s in ("dialog h2", "dialog"))
    assert ink == "rgb(26, 20, 24)" and ground == "rgb(244, 239, 231)", f"title {ink} on {ground}"
    pg.keyboard.press("Escape"); expect(pg.locator("dialog")).to_have_count(0); pg.wait_for_timeout(750)
    for i in range(5):  # keyboard: along the whole rail
        b_ = pg.locator(".rail-item button").nth(i); b_.focus() if i == 0 else pg.keyboard.press("ArrowRight")
        if i == 0: pg.keyboard.press("Enter")
        expect(b_).to_have_attribute("aria-pressed", "true"); pg.wait_for_timeout(600); shot(f"piece{i}")
    pg.click("#closer"); pg.click("dialog .keep"); expect(pg.locator("dialog .keep")).to_have_attribute("aria-pressed", "true")
    pg.wait_for_timeout(600); shot("look-long"); pg.click("dialog a:has-text('Compare with yours')"); pg.wait_for_url("**/p/sample-trousers#fit"); fits()
    pg.fill("#m-waist", "38"); pg.fill("#m-hip", "47"); shot("piece")
    # a try-on, answered here instead of by Clothsy, saved to the wardrobe
    pg.route("**/api/tryon", lambda r: r.fulfill(json={"status": "success", "id": "e2e1", "resultUrl": "/samples/shopper-blazer.jpg"}))
    pg.route("**/api/result/e2e1", lambda r: r.fulfill(path=PIC, content_type="image/jpeg"))
    pg.goto(URL + "/p/sample-blazer"); pg.set_input_files("#photo", ME); pg.locator("#consent").check(timeout=40000); pg.click("#go")
    pg.click("#keep-pic"); expect(pg.locator("#keep-pic")).to_have_text("Saved to my wardrobe")
    pg.reload(); pg.click(".bar-link"); expect(pg.locator(".kept li")).to_have_count(1); expect(pg.locator(".kept-vs")).to_contain_text("Fits")
    pg.wait_for_function("[...document.querySelectorAll('.pics img')].every(i => i.naturalWidth > 0) && document.querySelectorAll('.pics img').length === 1"); fits()
    if SHOTS: pg.screenshot(path=f"{SHOTS}/{w}-wardrobe.png", full_page=True)
    pg.click("#clear"); expect(pg.locator(".kept li")).to_have_count(1); pg.click("#clear"); expect(pg.locator("text=Nothing hanging here yet")).to_be_visible()
    pg.reload(); expect(pg.locator("text=Nothing hanging here yet")).to_be_visible(); assert pg.evaluate("Object.keys(localStorage).filter(k => k.startsWith('cobadulu')).length") == 0
    pg.goto(URL + "/privacy"); fits(); c.close()
    assert not errors, errors
    print(f"PASS {w}x{h}{' touch' if touch else ''}")

with sync_playwright() as p:
    b = p.chromium.launch()
    for v in os.environ.get("VIEWS", "1366x800,390x844t,320x640t").split(","):
        w, h = v.rstrip("t").split("x"); go(b, int(w), int(h), v.endswith("t"))
