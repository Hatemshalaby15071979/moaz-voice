# Moaz Voice — Windows one-click edition (rebuild of app v2.3.0)

**Live app (works in any browser):** https://hatemshalaby15071979.github.io/moaz-voice/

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

