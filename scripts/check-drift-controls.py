"""Exercise the desktop and multi-touch controls in Chromium with the normal animation loop."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
from threading import Thread

from playwright.sync_api import sync_playwright


class LocalAssets(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_desktop(page):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.set_default_timeout(20000)
    page.goto(f"http://127.0.0.1:{server.server_port}/games.html")
    assert page.get_attribute("[data-mode=street]", "aria-pressed") == "true"
    page.click("#sound")
    assert page.inner_text("#sound") == "Sound on"
    page.click("#start")
    assert page.is_hidden("#touch") and page.is_visible("#keys")
    assert page.is_visible("#position") and page.is_visible("#leaderTwo")
    page.wait_for_function("document.querySelector('#feedback').textContent.includes('Hold ↑')")
    # Check steering on the grid. Holding it while accelerating through the
    # three-wide start would turn this drift check into a collision test.
    page.keyboard.down("d")
    assert page.locator('#touch [data-bit="2"].on').count() == 1
    page.keyboard.up("d")
    assert page.locator("#touch .on").count() == 0
    page.keyboard.down("w")
    page.wait_for_function("Number(document.querySelector('#speed b').textContent) >= 45")
    assert page.inner_text("#place") in ("1/3", "2/3", "3/3")
    page.keyboard.down("Space")
    page.wait_for_function("document.querySelector('#feedback').textContent.includes('Drift ·')")
    page.keyboard.up("Space")
    page.keyboard.up("w")
    page.keyboard.down("ArrowDown")
    page.wait_for_function("document.querySelector('#feedback').textContent === 'Braking'")
    page.keyboard.up("ArrowDown")
    for view in ("Low chase", "Hood", "Cockpit", "Chase"):
        page.keyboard.press("c")
        assert page.get_attribute("#camera", "title").startswith(view)
        assert page.is_hidden("#speed") == (view == "Cockpit")
        page.keyboard.down("v")
        assert page.get_attribute("#camera", "title") == "Rear view"
        assert page.is_visible("#speed")
        page.keyboard.up("v")
        assert page.get_attribute("#camera", "title").startswith(view)
        assert page.is_hidden("#speed") == (view == "Cockpit")
    page.keyboard.down("v")
    page.keyboard.press("p")
    page.wait_for_selector("[data-do=resume]")
    page.keyboard.up("v")
    assert page.get_attribute("#camera", "aria-pressed") == "false"
    page.keyboard.press("p")
    assert page.is_hidden("dialog")
    page.keyboard.press("Escape")
    page.click("[data-do=menu]")
    page.click("[data-mode=solo]")
    page.click("#start")
    assert page.is_hidden("#position") and page.is_hidden("#leaderOne")
    page.keyboard.down("ArrowUp")
    page.wait_for_function("Number(document.querySelector('#speed b').textContent) > 5")
    page.keyboard.up("ArrowUp")
    page.keyboard.press("r")
    assert page.inner_text("#clock") == "0:00.000"
    page.click("#pause")
    page.click("[data-do=menu]")
    assert page.is_visible("#lobby") and not errors, errors


def check_gamepad(page):
    """Exercise the normal input loop with a virtual standard gamepad."""
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.set_default_timeout(20000)
    page.add_init_script("""(() => {
      window.pad = {mapping:'standard',index:0,connected:true,axes:[.05,0],
        buttons:Array.from({length:16},()=>({pressed:false,value:0}))}
      Object.defineProperty(navigator,'getGamepads',{value:()=>pad.connected?[pad]:[null]})
    })()""")
    page.goto(f"http://127.0.0.1:{server.server_port}/games.html")
    page.wait_for_function("document.querySelector('#keys').textContent.includes('RT Gas')")

    def button(index, value):
        page.evaluate("""([index,value]) => new Promise(resolve => {
            pad.buttons[index]={pressed:value>.5,value}
            requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))
        })""", [index, value])

    def tap(index):
        button(index, 1)
        button(index, 0)

    tap(15)
    assert page.inner_text("#routeName") == "Fjord Valley"
    tap(14)
    assert page.inner_text("#routeName") == "Atlantic Road"
    page.evaluate("""() => {
      const tick=Drift.tick
      Drift.tick=(r,input)=>{tick(r,input);window.lastRun=r}
    }""")
    tap(9)
    page.wait_for_function("document.querySelector('#feedback').textContent.includes('Hold RT')")
    tap(3)
    assert page.get_attribute("#camera", "title").startswith("Low chase")
    button(5, 1)
    page.keyboard.down("v")
    button(5, 0)
    assert page.get_attribute("#camera", "title") == "Rear view"
    page.keyboard.up("v")
    assert page.get_attribute("#camera", "title").startswith("Low chase")
    button(7, .55)
    page.wait_for_function("window.lastRun?.throttle > .48")
    assert page.evaluate("lastRun.steer === 0 && lastRun.throttle < .56")
    page.evaluate("pad.axes[0]=-.45")
    page.wait_for_function("lastRun.steer < -.10")
    assert page.evaluate("lastRun.steer > -.4")
    page.evaluate("pad.axes[0]=0")
    button(7, 1)
    page.wait_for_function("lastRun.v*3.6 > 45")
    button(0, 1)
    page.wait_for_function("lastRun.drift > 0")
    button(0, 0)
    button(6, .53)
    page.wait_for_function("lastRun.brake > .42 && lastRun.brake < .6")
    button(6, 0)
    tap(9)
    assert page.is_visible("[data-do=resume]")
    tap(9)
    assert page.is_hidden("dialog")
    page.wait_for_function("lastRun.throttle > .9")
    page.evaluate("pad.connected=false")
    page.wait_for_selector("[data-do=resume]")
    assert "RT Gas" not in page.text_content("#keys")
    page.keyboard.press("p")
    page.wait_for_function("lastRun.throttle < .1")
    assert not errors, errors


def check_touch(page):
    session = page.context.new_cdp_session(page)
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(f"http://127.0.0.1:{server.server_port}/games.html")
    page.locator("#start").tap()
    page.wait_for_function("document.querySelector('#feedback').innerText.includes('Hold Gas')")
    assert page.inner_text("#clock") == "0:00.000"
    assert page.is_visible("#position")
    for view in ("Low chase", "Hood", "Cockpit"):
        page.locator("#camera").tap()
        assert page.get_attribute("#camera", "title").startswith(view)
    assert page.is_hidden("#speed")
    buttons = {}
    for bit in (1, 2, 4, 8, 16):
        button = page.locator(f'#touch [data-bit="{bit}"]')
        box = button.bounding_box()
        assert box and box["height"] >= 42
        buttons[bit] = dict(x=box["x"] + box["width"]/2, y=box["y"] + box["height"]/2)
    camera = page.locator("#camera").bounding_box()
    buttons[0] = dict(x=camera["x"] + camera["width"]/2, y=camera["y"] + camera["height"]/2)

    def touch(event, *contacts):
        points = [dict(id=i, **buttons[bit]) for i, bit in contacts]
        session.send("Input.dispatchTouchEvent", dict(type="touch"+event, touchPoints=points))

    def pressed(*expected):
        page.wait_for_function("""bits => {
          const buttons = Array.from(document.querySelectorAll('#touch .on'), b => Number(b.dataset.bit))
          return buttons.length === bits.length && bits.every(b => buttons.includes(b))
        }""", arg=list(expected))

    # A long camera press only looks back while held, including on cancellation.
    for release in ("End", "Cancel"):
        touch("Start", (1, 0))
        page.wait_for_selector('#camera[aria-pressed="true"]')
        touch(release)
        page.wait_for_selector('#camera[aria-pressed="false"]')
        assert page.get_attribute("#camera", "title").startswith("Cockpit")
        assert page.is_hidden("#speed")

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
            tab = browser.new_page(viewport={"width": 1440, "height": 900})
            check_desktop(tab)
            tab.close()
            print("Passed desktop controls, sound, race modes and cameras at 1440 × 900")
            tab = browser.new_page(viewport={"width": 1024, "height": 600})
            check_gamepad(tab)
            tab.close()
            print("Passed virtual controller checks including loss of connection")
            for width, height in [(390, 844), (844, 390)]:
                tab = browser.new_page(viewport={"width": width, "height": height},
                                       is_mobile=True, has_touch=True)
                check_touch(tab)
                tab.close()
                print(f"Passed touch and keyboard checks at {width} × {height}")
        finally:
            browser.close()
            server.shutdown()
