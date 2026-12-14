# Moaz Voice v3.0.0 — Windows one-click edition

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

- 15 logic tests + 26 real-browser E2E checks (conversation, neural TTS endpoint,
  real audio playback, offline fallback) — all green.
- Single-file Windows build tested from `file://` in Chrome: audio clips play,
  no console errors.
- CI + GitHub Pages deploy green on every push.
