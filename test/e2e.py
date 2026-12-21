"""
End-to-end browser tests for Moaz Voice — run: python3 test/e2e.py [baseURL]
Real Chrome checks: natural conversation (no IVR buttons), real neural Arabic
audio playback, multi-turn check-in, offline core with ALL external requests
blocked, and a useful test button with no API key.
"""
import base64
import io
import os
import struct
import sys
import wave
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000"
CHROME = os.environ.get("CHROME_PATH") or next(
    (p for p in ["/usr/bin/google-chrome", "/usr/bin/chromium", "/snap/bin/chromium"] if os.path.exists(p)), None)
passed = failed = 0


def check(name, cond, extra=""):
    global passed, failed
    if cond:
        passed += 1; print("  ✓ " + name)
    else:
        failed += 1; print("  ✗ " + name + ("\n      " + str(extra)[:220] if extra else ""))


def tiny_wav_b64():
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000)
        w.writeframes(struct.pack('<h', 0) * 2400)
    return base64.b64encode(buf.getvalue()).decode()


with sync_playwright() as p:
    launch = dict(headless=True, args=["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"])
    if CHROME: launch["executable_path"] = CHROME
    browser = p.chromium.launch(**launch)
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" and "ERR_FAILED" not in m.text else None)
    page.add_init_script("""
      window.__played = [];
      HTMLMediaElement.prototype.play = function() {
        window.__played.push(this.src || '');
        const el = this; setTimeout(() => el.dispatchEvent(new Event('ended')), 4);
        return Promise.resolve();
      };
    """)
    # Deterministic microphone: a 440Hz oscillator at a known amplitude, fed into the
    # app through a real MediaStream. This proves the mic was ACTUALLY opened and the
    # level meter reads a real signal (>0%) — the previous assertion only checked that
    # some text existed, so it passed even when getUserMedia had failed.
    page.add_init_script("""
      (() => {
        const fakeDevices = [
          { kind: 'audioinput', deviceId: 'default', label: '', groupId: 'g1' },
          { kind: 'audioinput', deviceId: 'mic-2', label: '', groupId: 'g1' },
          { kind: 'audiooutput', deviceId: 'spk-1', label: 'Speakers', groupId: 'g1' },
        ];
        let unlocked = false;
        navigator.mediaDevices.enumerateDevices = async () => fakeDevices.map(d => (
          d.kind === 'audioinput'
            ? { kind: d.kind, deviceId: unlocked ? d.deviceId : '', label: unlocked ? 'Fake Mic ' + d.deviceId : '', groupId: d.groupId }
            : d));
        window.__mockGetUserMedia = async () => {
          const ac = new (window.AudioContext || window.webkitAudioContext)();
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          const dest = ac.createMediaStreamDestination();
          osc.frequency.value = 440; gain.gain.value = 0.5;
          osc.connect(gain); gain.connect(dest); osc.start();
          unlocked = true;
          window.__micOpenCount = (window.__micOpenCount || 0) + 1;
          return dest.stream;
        };
        navigator.mediaDevices.getUserMedia = (...a) => window.__mockGetUserMedia(...a);
      })();
    """)
    page.route("**/*", lambda r: r.abort() if not r.request.url.startswith(BASE) and not r.request.url.startswith("data:") else r.continue_())

    print("\nMoaz Voice — conversational E2E (offline, no key) @ " + BASE + "\n")
    page.goto(BASE, wait_until="networkidle")

    check("page title", "Moaz Voice" in page.title())
    check("Moaz named in header", "Moaz" in page.locator(".brand .who").inner_text())
    check("orb visible", page.locator("#orb").is_visible())
    check("conversational prompt (not IVR grid)", "شاغلك" in page.locator("#agentPrompt").inner_text())
    check("no IVR button grid", page.locator("#qBrief").count() == 0)

    # Always-dark theme (hardcoded — does not follow OS light mode)
    scheme = page.locator('meta[name="color-scheme"]').get_attribute("content")
    check("app declares color-scheme: dark", scheme == "dark", scheme)
    body_bg = page.evaluate("getComputedStyle(document.body).backgroundColor")
    check("app background is dark (near-black)", body_bg == "rgb(11, 15, 20)", body_bg)

    # Mic auto-detection settings (default mic auto-found on load, list self-updates)
    page.wait_for_timeout(300)
    page.click('nav.bottom button[data-tab="settings"]')
    check("mic auto-detect card present", page.locator("#micSelect").count() == 1 and page.locator("#micStatus").is_visible())
    check("mic list has the default option", page.locator("#micSelect option").count() >= 1)
    check("mic status message rendered", len(page.locator("#micStatus").inner_text()) > 10, page.locator("#micStatus").inner_text()[:80])

    # Accessibility: the mic controls must be announced by a screen reader.
    check("mic open button has an aria-label", len(page.locator("#micUse").get_attribute("aria-label") or "") > 3)
    check("mic open button exposes aria-pressed", page.locator("#micUse").get_attribute("aria-pressed") == "false")
    check("mic status is a polite live region", page.locator("#micStatus").get_attribute("aria-live") == "polite"
          and page.locator("#micStatus").get_attribute("role") == "status")
    check("mic level is a polite live region", page.locator("#micLevel").get_attribute("aria-live") == "polite"
          and page.locator("#micLevel").get_attribute("role") == "status")
    check("mic select is labelled", bool(page.locator("#micSelect").get_attribute("aria-labelledby") or ""))

    # Opening the mic for real: the status must switch to the running state and the
    # level meter must read a real signal — not merely "some text exists".
    check("mic open/close control present", page.locator("#micUse").count() == 1 and page.locator("#micLevel").count() == 1)
    page.click("#micUse")
    page.wait_for_timeout(600)
    mic_status = page.locator("#micStatus").inner_text()
    mic_level = page.locator("#micLevel").inner_text()
    mic_meter = page.locator("#micMeter").inner_text()
    mic_val = float(page.locator("#micMeter").get_attribute("aria-valuenow") or 0)
    check("mic actually opened (status reports running)", ("🟢" in mic_status or "شغال" in mic_status)
          and ("🟢" in mic_level or "شغال" in mic_level),
          "status=" + mic_status[:80] + " | level=" + mic_level[:80])
    check("mic level meter reads a real signal (>0%)", mic_val > 0, "valuenow=%s meter=%s" % (mic_val, mic_meter))
    check("mic open button reports pressed state", page.locator("#micUse").get_attribute("aria-pressed") == "true")
    check("mic open button label switched to stop", "قف" in (page.locator("#micUse").get_attribute("aria-label") or ""))

    # Closing it again must release the stream and reset the button state.
    page.click("#micUse")
    page.wait_for_timeout(300)
    check("mic closes again", "مفيش ميك مفتوح" in page.locator("#micLevel").inner_text(), page.locator("#micLevel").inner_text()[:80])
    check("mic open button resets pressed state", page.locator("#micUse").get_attribute("aria-pressed") == "false")
    check("mic open button label reset to open", "افتح" in (page.locator("#micUse").get_attribute("aria-label") or ""))
    page.click('nav.bottom button[data-tab="agent"]')

    voice = page.evaluate("async () => { const m = await (await fetch('voice/manifest.json')).json(); return { p: m.provider || m.voice, lines: Object.keys(m.lines).length, clips: Object.keys(m.clips).length, nums: Object.keys(m.numbers).length }; }")
    check("offline Arabic fallback manifest present", bool(voice["p"]), voice["p"][:80])
    check("voice library bundled", voice["lines"] > 40 and voice["clips"] > 45 and voice["nums"] > 40, voice)

    def talk(msg, wait=700):
        page.evaluate("window.__played = []")
        page.fill("#chatIn", msg)
        page.click('#chatForm button[type="submit"]')
        page.wait_for_timeout(wait)
        return page.evaluate("window.__played")

    for msg in ["ملخص النهاردة", "إيه الخطوة الجاية؟", "سوق 2027 والتضخم", "اسمع الخطة", "عملائي الساخنين"]:
        pl = talk(msg)
        check(f"conversation '{msg}' plays real audio", any("voice/clips/" in s for s in pl), pl[:2])

    pl = talk("صرفت 1500 جنيه")
    check("natural number check-in (spend) plays audio", any("voice/clips/" in s for s in pl), pl[:2])
    check("agent asks next question", "سرعة رد" in page.locator("#agentPrompt").inner_text(), page.locator("#agentPrompt").inner_text())
    pl = talk("الرد 4 دقائق")
    check("multi-turn reply check-in plays audio", any("voice/clips/" in s for s in pl), pl[:2])
    check("campaign state updated from speech", page.locator("#kSpend").inner_text() != "–")

    # Test button with no key must self-test voice, not fail
    page.click('nav.bottom button[data-tab="settings"]')
    page.evaluate("window.__played = []")
    page.click("#btnConn")
    page.wait_for_timeout(900)
    conn = page.locator("#connResult").inner_text()
    check("test button self-tests voice with no key", "✓" in conn and "بدون مفتاح" in conn, conn[:180])
    check("test button triggers audio", any("voice/clips/" in s for s in page.evaluate("window.__played")))

    for tab in ["pulse", "leads", "agent"]:
        page.click(f'nav.bottom button[data-tab="{tab}"]')
        check(f"tab {tab} visible", page.locator(f"#tab-{tab}").is_visible())

    # Premium neural TTS with a free key: intercept the Gemini TTS endpoint.
    audio_b64 = tiny_wav_b64()
    tts_calls = []
    def tts_route(route):
        req = route.request
        tts_calls.append(req.post_data or "")
        route.fulfill(status=200, content_type="application/json",
                      body='{"steps":[{"type":"model_output","content":[{"type":"audio","data":"' + audio_b64 + '"}]}]}')
    page.route("https://generativelanguage.googleapis.com/v1beta/interactions", tts_route)
    page.click('nav.bottom button[data-tab="settings"]')
    page.fill("#gemKey", "AIzaFAKEKEYFORTEST123")
    page.select_option("#ttsEngine", "neural")
    page.click('nav.bottom button[data-tab="agent"]')
    page.evaluate("window.__played = []")
    page.fill("#chatIn", "ملخص النهاردة")
    page.click('#chatForm button[type="submit"]')
    page.wait_for_timeout(1200)
    played = page.evaluate("window.__played")
    check("neural TTS endpoint called", len(tts_calls) > 0, len(tts_calls))
    check("Gemini 3.8 Flash TTS model requested", any("gemini-3.8-flash-tts" in (c or "") for c in tts_calls), (tts_calls[0] or "")[:120] if tts_calls else "")
    check("Egyptian Arabic style requested", any("Egyptian Arabic" in (c or "") for c in tts_calls))
    check("neural audio played as blob URL", any(s.startswith("blob:") for s in played), played[:3])

    check("no uncaught page errors", len(errors) == 0, " | ".join(errors)[:300])
    browser.close()

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
