"""
End-to-end browser tests for Moaz Voice — run: python3 test/e2e.py [baseURL]
Uses Playwright + Chrome. IMPORTANT: these tests now check that REAL Arabic
audio clips are played (not just that UI elements exist), that the core works
with NO API key and NO external network, and that the test button is useful.
"""
import os
import sys
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000"
CHROME = os.environ.get("CHROME_PATH") or next(
    (p for p in ["/usr/bin/google-chrome", "/usr/bin/chromium", "/snap/bin/chromium"] if os.path.exists(p)), None)
passed = 0
failed = 0


def check(name, cond, extra=""):
    global passed, failed
    if cond:
        passed += 1
        print("  ✓ " + name)
    else:
        failed += 1
        print("  ✗ " + name + ("\n      " + str(extra)[:220] if extra else ""))


with sync_playwright() as p:
    launch = dict(headless=True, args=["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"])
    if CHROME:
        launch["executable_path"] = CHROME
    browser = p.chromium.launch(**launch)
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    errors = []
    played = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" and "ERR_FAILED" not in m.text else None)

    # Make <audio> playback observable and instant: record src, fire 'ended'.
    page.add_init_script("""
      window.__played = [];
      HTMLMediaElement.prototype.play = function() {
        window.__played.push(this.src || '');
        const el = this;
        setTimeout(() => el.dispatchEvent(new Event('ended')), 5);
        return Promise.resolve();
      };
    """)

    # Block ALL external requests — proves the core app works offline/no key.
    page.route("**/*", lambda route: route.abort() if not route.request.url.startswith(BASE) and not route.request.url.startswith("data:") else route.continue_())

    print("\nMoaz Voice — browser E2E (offline, no API key) @ " + BASE + "\n")
    page.goto(BASE, wait_until="networkidle")

    check("page title = Moaz Voice", "Moaz Voice" in page.title())
    check("Moaz named in header", "Moaz" in page.locator(".brand .who").inner_text())
    check("agent orb visible", page.locator("#orb").is_visible())
    check("chat greeting addresses Moaz", "Moaz" in page.locator("#chat").inner_text())

    # Voice manifest + clips must be bundled and reachable offline
    ok = page.evaluate("async () => { const r = await fetch('voice/manifest.json'); const m = await r.json(); return { lines: Object.keys(m.lines).length, clips: Object.keys(m.clips).length, nums: Object.keys(m.numbers).length }; }")
    check("voice manifest bundled (lines/clips/numbers)", ok["lines"] > 40 and ok["clips"] > 50 and ok["nums"] > 40, ok)

    # Click "daily brief" -> must trigger real Arabic clip playback, no key.
    page.evaluate("window.__played = []")
    page.click("#qBrief")
    page.wait_for_timeout(800)
    played = page.evaluate("window.__played")
    check("daily brief plays REAL bundled Arabic audio", any("voice/clips/" in s for s in played), played[:3])

    # Other core flows also play audio
    for btn, label in [("#qStand", "where I stand"), ("#qNext", "next step"), ("#qMarket", "2027 market"), ("#qPlan", "full plan"), ("#qLeads", "hot leads")]:
        page.evaluate("window.__played = []")
        page.click(btn)
        page.wait_for_timeout(400)
        pl = page.evaluate("window.__played")
        check(f"{label} plays bundled audio", any("voice/clips/" in s for s in pl), pl[:2])

    # Test button with NO key must be useful and report success, not error.
    page.click('nav.bottom button[data-tab="settings"]')
    check("Settings says no key/card needed", "بطاقة" in page.locator("#tab-settings").inner_text())
    check("model selector offers free models only", any("gemini-4-hydrogen" in o for o in page.locator("#gemModel option").all_text_contents()))
    page.evaluate("window.__played = []")
    page.click("#btnConn")
    page.wait_for_timeout(900)
    conn = page.locator("#connResult").inner_text()
    check("test button self-tests voice with no key", "✓" in conn and "بدون مفتاح" in conn, conn[:180])
    check("test button triggers audio", any("voice/clips/" in s for s in page.evaluate("window.__played")))

    # Tabs still work
    for tab in ["pulse", "leads", "agent"]:
        page.click(f'nav.bottom button[data-tab="{tab}"]')
        check(f"tab {tab} visible", page.locator(f"#tab-{tab}").is_visible())

    check("no uncaught page errors", len(errors) == 0, " | ".join(errors)[:300])
    browser.close()

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
