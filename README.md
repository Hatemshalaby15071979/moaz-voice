# Moaz Voice — Voice-First Campaign Agent (v2)

A single-user desktop webapp + installable PWA for **Moaz**, the junior
marketing executive who just took ownership of his first campaign at
**Nile Real Estate (@nilerestate)**. Moaz has **severe eye fatigue** and finds
numbers/fonts hard, so the entire experience runs on **listening and
speaking** (Egyptian Arabic), with a big, high-contrast, light "paper"
visual fallback.

> v2 is a full senior-dev rebuild of v1: new visual language, Moaz in the
> picture on every screen, a proper Settings flow for the API key with a
> real connection test, dual Arabic TTS, and a dev/test/CI/deploy
> pipeline.

## 🌐 Live app (deployed)

**https://hatemshalaby15071979.github.io/moaz-voice/**

### Windows — one-click download
Download **`MoazVoice-Windows.zip`** from the
[latest release](https://github.com/Hatemshalaby15071979/moaz-voice/releases/latest),
unzip, and double-click **`Moaz Voice.bat`**. It opens the app in the default
browser with everything embedded (app + Arabic audio + icons) — no installer,
no server, no account, no internet required for the core. Rebuild with
`python3 tools/build_windows.py`.

### Android
See [ANDROID-PLAN.md](ANDROID-PLAN.md). Fastest free path: open the HTTPS URL
in Android Chrome → menu → **Install app** (PWA, offline-ready).

Installable PWA on Android/iOS (Chrome/Edge) — add to home screen. GitHub Pages
serves HTTPS, so the microphone works on mobile data too. Every push to `master`
runs CI (logic tests + real-browser E2E + lint) and then auto-deploys (see
`.github/workflows/deploy.yml`). Source: https://github.com/Hatemshalaby15071979/moaz-voice

## Run it locally

```bash
cd .../remotely-active/NileVoice
python3 -m http.server 8000
# open http://localhost:8000 in Chrome or Edge (voice needs a secure origin)
```

Voice (mic) works on `localhost` and on any `https` host.

## What Moaz gets

| Tab | What it does |
|-----|--------------|
| 🎙️ **الوكيل (Agent)** | **Studio-grade Egyptian Arabic** via Gemini 3.8 Flash TTS (free tier, no card) when a free key is set; bundled Arabic clips as offline fallback. Conversational — talk naturally, no IVR menu. Big voice orb: tap → speak (ar-EG STT) → the agent answers **out loud**. Quick intents: "where I stand", "next step", "daily brief", "listen to full plan", "سوق 2027". Chat fallback for typing. Two record buttons: **#recBtn** (next to the chat input — record a prompt and the transcript is sent to the agent) and **#actRec** (next to the agent action input — record a search query or file spec). Tasks card (personal + learning): "أضف مهمة اشتراك من السنة", "تعلم عن X", "أكّل المهمة", "اعرض المهام". |
| 📈 **النبض (Pulse)** | Big colored KPIs (budget / spent / qualified / reply-time), Meta-CSV import, and the **self-evaluating loop**: observe → self-critique → propose → Moaz approves or rejects (his decision, logged). |
| 📞 **العملاء (Leads)** | 5-point triage (A hot / B nurture / C noise), one-tap WhatsApp deep-link per lead, "add lead + coach me". |
| ⚙️ **الإعدادات (Settings)** | **Voice provider choice**: Gemini 3.8 Flash TTS (best quality, free) or bundled offline clips: 3 numbered steps with the live link to `aistudio.google.com/app/apikey`, a paste field, and a **"اختبر الاتصال"** button that actually calls Gemini and shows ✓/✗ with the real HTTP status — no silent failures. Plus: Arabic voice engine (browser vs Google TTS), rate/pitch, agent actions (search / file / WhatsApp / report), **mic auto-detection + open** (auto-finds the default mic on laptop & mobile, lists inputs, refreshes on plug/unplug, and "افتح الميك ده" opens the chosen mic via `getUserMedia` with a live level meter), AES-256 PIN vault, backup/reset. |

Always available (no API key, no network):
- **Eyes-closed mode** (🌙): black screen, giant orb, voice only.
- **XL text toggle** (أ+): 20px → 24px base font.
- **Always-dark UI**: the interface is hardcoded dark (deep near-black base, high-contrast bright numbers) and never follows the OS light theme — easy on fatigued eyes on any device.
- **Auto mic detection + open**: on load the app finds the default microphone (laptop or mobile, any internet browser), lists all audio inputs, and refreshes the list automatically on plug/unplug. A **"🔊 افتح الميك ده"** button then *opens the chosen* mic via `getUserMedia` and shows a live level meter (the choice is persisted). Note: the browser's built-in speech-to-text still uses the **system default** mic, because the Web Speech `SpeechRecognition` API accepts no device ID — the UI says so next to the picker.
  - **No permission prompt on load**: detection only *enumerates* devices. The browser is asked for microphone access the first time you actually press "افتح الميك ده" (or 🔄), never on page load.
  - **Screen-reader friendly**: the mic button carries a live `aria-label` + `aria-pressed`; the status and level boxes are `role="status"` / `aria-live="polite"` live regions, so opening and closing the mic is announced.
  - **Keyboard**: the mic button and the device list are native `<button>`/`<select>` — Tab to them, Space/Enter to activate.
  - **The level meter is a relative indicator** (RMS × 300, clamped to 100%), not a calibrated dBFS reading. It answers "is my mic live and is it picking me up", nothing more.
  - **iPhone/iPad**: Safari only opens the microphone from a real tap and requires HTTPS — the app shows a dedicated note on iOS explaining exactly that.
  - Closing the tab (or navigating away) releases the microphone tracks automatically.
- **Campaign knowledge base** baked in: R5 hero offer, CPL band 100–250 EGP,
  5-min SLA, +20% scale rule, kill rule, 5-phase 90-day plan.

### Why "Moaz in the picture"
- Header: Moaz avatar + "مرحبًا يا **Moaz**".
- Every brief, KPI reading, and lead coaching speaks to him by name.
- Chat is tagged **Moaz** vs **الوكيل**.
- The Settings steps say "امسح يا Moaz...", "ارجع للتطبيق يا Moaz...".

### The two fixes that matter
1. **Best-quality Arabic voice.** Google Translate TTS is a robotic MSA voice
   and is 404 from hosted origins; browser voices usually aren't Arabic. The
   app now uses **Gemini 3.8 Flash TTS** (`gemini-3.8-flash-tts`) — official
   support for **Egyptian Arabic**, studio-grade fidelity, **free tier with no
   card**, called with the same free API key. Every spoken turn (including AI
   answers) goes through it. Bundled MP3 clips remain the offline fallback.
2. **A conversation, not an IVR.** The button grid is gone. Moaz speaks or
   types naturally ("صرفت 1500" → "الرد 4 دقائق"); the agent asks follow-up
   questions, decides, speaks, and logs the decision.
2. **The API key flow is real.** Settings tab → 3 numbered steps → paste →
   "اختبر الاتصال" → the app calls `gemini-2.5-flash` and prints the exact
   result or the exact HTTP error. If the key is missing or dead, the agent
   still answers the *built-in intents* (brief / stand / next-step / plan /
   approve) offline, and shows a visible ⚠️ when a deeper question can't
   reach Gemini — never a silent dead-end.

### Why the API key failed before (and what changed)
Google retired `gemini-2.5-flash` — new keys get **HTTP 404 "model no longer
available to new users"** (confirmed from Google's live model docs, Dec 2026).
The app now:
- uses a **free-tier model fallback chain**: `gemini-4-hydrogen` →
  `gemini-3.5-flash-lite` → `gemini-3.8-flash` → `gemini-3.6-flash` (all have a
  genuine free tier with **no credit card**, per Google's pricing page).
- tries each in order and shows exactly which model answered, or a translated
  error (429 = free daily limit reached, 403 = bad key) with guidance.
- has a model selector in Settings if Moaz wants to force one specific model.
The built-in campaign intents (brief / stand / next step / plan / 2027 market)
still work with **no key at all**.

## Files

```
index.html   app shell: paper-light a11y UI, RTL, Moaz avatar, 5-tab bottom nav
app.js       state, KB, dual TTS, STT ar-EG, offline brain, Gemini layer,
             AES-256 vault, CSV import, file export, WhatsApp links
sw.js        PWA service worker (offline shell cache)
docs/VOICE_EVALUATION_PLAN.md  evaluation + plan (ADHD-shaped: TL;DR, evidence, remaining risks)
manifest.json PWA manifest (installable on Android/iOS)
icon-*.png   PWA icons
test/run-tests.js   Node test suite (pure logic: evaluator, CSV, briefs)
.claude/product-marketing-context.md   marketing context for Moaz
package.json / netlify.toml / .github/workflows/ci.yml   devops
```

## DevOps

```bash
node test/run-tests.js                  # 33 logic checks (evaluator, CSV, briefs, task commands, file-kind, mic helpers)
NODE_PATH=/tmp/opencode/e2e/node_modules node test/e2e.js http://localhost:8000  # 52 browser checks (tabs, record buttons, tasks (incl. voice complete), search/file actions, qMarket, record-flow voice tests, always-dark theme, mic auto-detect + open + a11y, neural TTS)
python3 test/e2e.py http://localhost:8000  # 44 browser checks — conversation, real audio, always-dark theme, mic auto-detect + open + a11y, neural TTS endpoint, offline fallback
npx eslint app.js sw.js                 # lint (browser env, no config file needed)
python3 -m http.server 8000             # run locally
git push origin master                  # CI + auto-deploy to the live URL above
```

CI (GitHub Actions) runs logic + browser E2E + lint on every push.

## Honest limits (what this is NOT)

- **Web search** opens Google in a new tab and (with a key) summarizes from
  model knowledge — it does not crawl live pages. For true live results, add
  a small backend proxy (search API) — the UI slot is `actSearch` in app.js.
- **Email sending** is not wired (WhatsApp is). For email, add SMTP or a
  Mailgun/Resend key on a small server.
- **File editing**: creation works (CSV / report / JSON). In-browser
  .xlsx/.docx editing would need SheetJS/docx libs — drop-in upgrade.
- Everything (leads, key, decisions) lives in **localStorage** on the
  device; the JSON backup + AES-256 PIN vault exist for a reason.
