# Moaz Voice v3.1.0 — Windows one-click edition

**Live app (works in any browser):** https://hatemshalaby15071979.github.io/moaz-voice/

> This release bundles app build **2.3.0**. The `v3.x` line tracks the
> downloadable Windows one-click edition; the app's own `package.json` tracks
> the bundled app build.

## What's new in v3.1.0

**Open and monitor a microphone from the app** (Settings → ⚙️ الإعدادات):

- A **«افتح الميك ده»** button opens the chosen input device via `getUserMedia`
  and shows a **live level meter**. The device list refreshes on plug/unplug,
  and the choice is remembered.
- **No permission prompt when the app opens.** Detection only *enumerates*
  devices; the browser asks for the microphone only when you press the button.
- **Accessible**: the button carries a live `aria-label` and `aria-pressed`, and
  the status/level boxes are `role="status"` `aria-live="polite"` live regions,
  so opening and closing the mic is announced to screen readers. Native
  `<button>`/`<select>` — Tab to them, Space/Enter to activate.
- **The microphone is released when you close the tab**, instead of staying live.
- Clear per-reason error messages when the mic can't be opened (denied, no
  device, device busy), plus dedicated iPhone/iPad guidance.

Also in this release: the always-dark theme, voice-driven tasks, record
buttons, search/file routing and the release-sync work from the previous
builds.

## Windows — one click

1. Download **`MoazVoice-Windows.zip`** below.
2. Unzip it anywhere.
3. Double-click **`Moaz Voice.bat`** — it opens the app in the default browser
   automatically. (Double-clicking `Moaz Voice.html` directly also works.)

That's it. No installer, no server, no Python, no account, no internet needed
for the core app. Everything — the app, the Arabic voice clips, the icons — is
inside one 3 MB HTML file.

## What Moaz can do immediately (no key / offline)

- Talk naturally to the agent in Egyptian Arabic; it listens and answers by voice.
- Open a chosen microphone and watch its level in the Settings tab.
- "صرفت 1500" → "الرد 4 دقائق" → it evaluates and asks for approval.
- Daily brief, where-I-stand, next step, 6-chapter plan, 2027 Egypt market intel.
- Lead triage with one-tap WhatsApp, Meta Ads CSV import, decision log,
  AES-256 PIN vault, JSON backup.

## Optional — studio-grade Egyptian Arabic voice (free, no card)

1. Open https://aistudio.google.com/app/apikey in Chrome/Edge.
2. Sign in with a Google account → **Create API key** → copy it.
3. In the app: **⚙️ الإعدادات** → paste the key → choose **Gemini 3.8 Flash TTS**
   → press **اختبر الصوت والاتصال**.
4. Google's free tier includes this model; **no payment method is requested**.

## Android

See `ANDROID-PLAN.md` in the repository. Short version: open the HTTPS link in
Android Chrome → menu → **Install app**. It is a PWA and installs offline-ready
with no cost. An APK can be produced free via PWABuilder or Capacitor if needed.

## Verification

- 33 logic tests + 52 Node E2E checks + 44 Python E2E checks (conversation,
  neural TTS endpoint, real audio playback, offline fallback, mic open/close
  with a synthetic microphone, ARIA states) — all green.
- The mic checks were mutation-tested: forcing `getUserMedia` to fail makes the
  suite fail loudly instead of passing on placeholder text.
- Single-file Windows build tested from `file://` in Chrome: mic card and ARIA
  attributes present, audio clips play, no console errors.
- CI + GitHub Pages deploy green on every push.

## Microphone notes (honest limits)

- Opening the app **does not** ask for microphone permission. The browser asks
  only when Moaz presses «افتح الميك ده».
- On iPhone/iPad the permission prompt requires a real tap and an HTTPS (or
  localhost) page; the app shows that guidance in the Settings tab.
- The level meter is a **relative** indicator, not a dBFS reading.
- Speech recognition always uses the **system default** microphone — the
  browser's `SpeechRecognition` does not accept a `deviceId`, so choosing a mic
  changes playback and the level meter only.

