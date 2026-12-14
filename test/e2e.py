"""
End-to-end browser tests for Moaz Voice — run: python3 test/e2e.py [baseURL]
Uses the installed Playwright + Google Chrome. Verifies real browser behaviour:
boot, no JS errors, tabs, Settings API-key flow, visible connection failure,
2027 market context, lead logging, and Moaz named in the UI.
"""
import os
import sys
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000"
# Prefer a real system Chrome (local dev), fall back to Playwright's
# bundled Chromium (CI). Override with CHROME_PATH if needed.
CHROME = os.environ.get("CHROME_PATH") or next(
    (p for p in ["/usr/bin/google-chrome", "/usr/bin/chromium", "/snap/bin/chromium"] if os.path.exists(p)),
    None,
)
passed = 0
failed = 0


def check(name, cond, extra=""):
    global passed, failed
    if cond:
        passed += 1
        print("  ✓ " + name)
    else:
        failed += 1
        print("  ✗ " + name + ("\n      " + str(extra)[:200] if extra else ""))


with sync_playwright() as p:
    launch_opts = dict(headless=True, args=["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"])
    if CHROME:
        launch_opts["executable_path"] = CHROME
    browser = p.chromium.launch(**launch_opts)
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" and "translate.google" not in m.text else None)

    print("\nMoaz Voice — browser E2E @ " + BASE + "\n")
    page.goto(BASE, wait_until="networkidle")

    check("page title = Moaz Voice", "Moaz Voice" in page.title())
    check("Moaz named in header", "Moaz" in page.locator(".brand .who").inner_text())
    check("agent orb visible on home", page.locator("#orb").is_visible())
    check("chat greeting addresses Moaz", "Moaz" in page.locator("#chat").inner_text())

    for tab in ["pulse", "leads", "settings"]:
        page.click(f'nav.bottom button[data-tab="{tab}"]')
        check(f"tab {tab} becomes visible", page.locator(f"#tab-{tab}").is_visible())

    # Settings flow
    page.click('nav.bottom button[data-tab="settings"]')
    link = page.locator('a[href*="aistudio.google.com"]').first.get_attribute("href")
    check("Settings has live Google AI Studio link", bool(link and "aistudio.google.com/app/apikey" in link), link)
    check("Settings has API key paste field", page.locator("#gemKey").is_visible())
    check("Settings has free-model selector", page.locator("#gemModel").is_visible())
    model_opts = page.locator("#gemModel option").all_text_contents()
    check("model selector offers free models only", any("gemini-4-hydrogen" in o for o in model_opts) and not any("2.5-flash" in o for o in model_opts), model_opts[:3])
    check("Settings says no card needed", "بطاقة" in page.locator("#tab-settings").inner_text())
    check("Settings has connection test button", "اختبر" in page.locator("#btnConn").inner_text())

    page.click("#btnConn")
    page.wait_for_timeout(500)
    conn = page.locator("#connResult").inner_text()
    check("connection test shows VISIBLE error (no silent failure)", ("✗" in conn or "مفيش مفتاح" in conn), conn[:120])

    check("Arabic TTS engine selector present", page.locator("#ttsEngine").is_visible())
    note = page.locator("#voiceNote").inner_text()
    check("Arabic voice note shown", len(note) > 10, note[:100])

    # Pulse
    page.click('nav.bottom button[data-tab="pulse"]')
    check("budget KPI rendered", any(c.isdigit() for c in page.locator("#kBudget").inner_text()))
    check("evaluation loop rendered", len(page.locator("#evTitle").inner_text()) > 5)

    # Leads
    page.click('nav.bottom button[data-tab="leads"]')
    page.fill("#lName", "تست - عميل E2E")
    page.fill("#lPhone", "01012345678")
    page.click("#addLead")
    page.wait_for_timeout(300)
    check("new lead appears in list", "E2E" in page.locator("#leadList").inner_text())

    # 2027 market context
    page.click('nav.bottom button[data-tab="agent"]')
    page.click("#qMarket")
    page.wait_for_timeout(300)
    chat = page.locator("#chat").inner_text()
    check("2027 market context shown", ("12.11" in chat or "التضخم" in chat), chat[-160:])

    check("no uncaught page errors", len(errors) == 0, " | ".join(errors)[:300])

    browser.close()

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
