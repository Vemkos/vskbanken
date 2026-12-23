"""Run the game in Chromium with real multi-touch events and the normal animation loop."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
from threading import Thread

from playwright.sync_api import sync_playwright


class LocalAssets(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page):
    session = page.context.new_cdp_session(page)
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(f"http://127.0.0.1:{server.server_port}/games.html")
    page.locator("#start").tap()
    page.wait_for_function("document.querySelector('#feedback').innerText.includes('Hold Gas')")
    assert page.inner_text("#clock") == "0:00.000"
    buttons = {}
    for bit in (1, 2, 4, 8, 16):
        button = page.locator(f'#touch [data-bit="{bit}"]')
        box = button.bounding_box()
        assert box and box["height"] >= 42
        buttons[bit] = dict(x=box["x"] + box["width"]/2, y=box["y"] + box["height"]/2)

    def touch(event, *contacts):
        points = [dict(id=i, **buttons[bit]) for i, bit in contacts]
        session.send("Input.dispatchTouchEvent", dict(type="touch"+event, touchPoints=points))

    def pressed(*expected):
        page.wait_for_function("""bits => {
          const buttons = Array.from(document.querySelectorAll('#touch .on'), b => Number(b.dataset.bit))
          return buttons.length === bits.length && bits.every(b => buttons.includes(b))
        }""", arg=list(expected))

    # Leave a steering button pressed past the typical text-selection threshold.
    touch("Start", (1, 1))
    page.wait_for_timeout(1200)
    pressed(1)
    assert page.evaluate("""() => {
      const b = document.querySelector('#touch [data-bit="1"]')
      return !getSelection().toString() && getComputedStyle(b).userSelect === 'none' &&
        ['selectstart','dragstart','contextmenu'].every(type =>
          !b.dispatchEvent(new Event(type, {bubbles:true,cancelable:true})))
    }""")
    touch("Move", (1, 2))
    pressed(2)
    touch("End")
    pressed()
    assert page.inner_text("#clock") == "0:00.000"

    # Lift only the steering finger. Roll the remaining thumb onto Drift.
    touch("Start", (1, 4), (2, 2))
    pressed(4, 2)
    touch("End", (2, 2))
    pressed(4)
    page.wait_for_function("Number(document.querySelector('#speed b').textContent) >= 45")
    touch("Move", (1, 16))
    pressed(16)
    page.wait_for_function("document.querySelector('#feedback').textContent.includes('Drift ·')")
    touch("Move", (1, 8))
    pressed(8)
    page.wait_for_function("document.querySelector('#feedback').innerText === 'Braking'")
    touch("Cancel")
    pressed()
    touch("Start", (1, 1), (2, 4))
    pressed(1, 4)
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    pressed()
    touch("End")
    page.locator('[data-do="resume"]').tap()
    pressed()
    page.keyboard.down("ArrowUp")
    page.keyboard.down("a")
    pressed(4, 1)
    page.keyboard.up("ArrowUp")
    page.keyboard.up("a")
    pressed()
    assert not errors, errors


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    handler = partial(LocalAssets, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            for width, height in [(390, 844), (844, 390)]:
                tab = browser.new_page(viewport={"width": width, "height": height},
                                       is_mobile=True, has_touch=True)
                check(tab)
                tab.close()
                print(f"Passed touch and keyboard checks at {width} × {height}")
        finally:
            browser.close()
            server.shutdown()
