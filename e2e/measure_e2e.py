"""
End-to-end check of the A4 measuring tool, through the real page in a real browser.

a4_fixture.py draws an A4 sheet and four measuring lines on one flat plane seen at an angle,
from one known homography, so the true length of every line is known. This script taps the
four paper corners and both ends of each line on /sell, exactly as a seller would, and checks
that the tool's centimetres match the truth within 0.3 cm. The sleeve starts on the shoulder
seam point, so it also checks that a tap on an existing point places a new, snapped point.

Run: npm run dev (port 5191), then  python e2e/a4_fixture.py && python e2e/measure_e2e.py
At phone size (the photo is ~360 px wide, so some points sit a finger-width apart):  VIEW=390x844 python e2e/measure_e2e.py
"""
import json, os, re, sys
from playwright.sync_api import sync_playwright

D = os.path.dirname(os.path.abspath(__file__))
S = json.load(open(os.path.join(D, "a4_fixture.json")))
URL = os.environ.get("URL", "http://localhost:5191")
DIMS = {"chest": "Chest", "shoulder": "Shoulders", "length": "Length", "sleeve": "Sleeve"}

with sync_playwright() as p:
    vw, vh = map(int, os.environ.get("VIEW", "1366x1400").split("x"))
    b = p.chromium.launch(); pg = b.new_context(viewport={"width": vw, "height": vh}, has_touch=vw < 600).new_page()
    errors = []; pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(URL + "/sell", wait_until="networkidle")
    pg.click("[data-kind=outer]")
    pg.set_input_files("#s-photo", os.path.join(D, "a4_fixture.jpg")); pg.wait_for_selector(".tool canvas")
    pg.locator(".tool canvas").first.scroll_into_view_if_needed()
    box = pg.locator(".tool canvas").first.bounding_box()
    sx, sy = box["width"] / 1600, box["height"] / 1200
    def tap(q):
        bb = pg.locator(".tool canvas").first.bounding_box(); kx, ky = bb["width"] / 1600, bb["height"] / 1200
        pg.mouse.click(bb["x"] + q[0] * kx, bb["y"] + q[1] * ky); pg.wait_for_timeout(100)
    for c in S["corners"]: tap(c)
    for d in DIMS: tap(S[d]["a"]); tap(S[d]["b"])
    text = pg.locator("#s-tool").inner_text()
    b.close()

failed = 0
for d, label in DIMS.items():
    m = re.search(label + r"\s+([\d.]+)\s+±([\d.]+)\s+cm", text)
    got = float(m.group(1)) if m else None
    ok = got is not None and abs(got - S[d]["cm"]) <= 0.3
    failed += not ok
    print(f"{'ok ' if ok else 'BAD'} {label:10} truth {S[d]['cm']:6.2f} cm   tool {got} cm" + (f" ±{m.group(2)}" if m else ""))
if errors: print("page errors:", errors); failed += 1
sys.exit(1 if failed else 0)
