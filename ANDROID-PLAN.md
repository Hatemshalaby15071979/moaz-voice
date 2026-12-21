# Moaz Voice on Android — plan

Goal: Moaz gets the same voice-first campaign agent on his phone, with the
best Egyptian-Arabic voice (free tier) and offline fallback — no payment
details required.

## Phase 1 — Today, zero cost, zero build (recommended first)

Moaz Voice is already a **PWA** with a manifest and service worker on an **HTTPS**
URL, so Android Chrome can install it like a native app:

1. On the Android phone, open Chrome.
2. Go to **https://hatemshalaby15071979.github.io/moaz-voice/**
3. Chrome menu (⋮) → **Install app / Add to Home screen**.
4. Open the icon — it runs full-screen with its own icon and works offline
   (the service worker caches the app + Arabic audio).
5. In Settings, paste the **free** Gemini key if he wants studio-grade TTS.
   The mic works because the URL is HTTPS.

Nothing to buy, nothing to publish, no Play Store account. This is the version
to give him right now.

## Phase 2 — A real APK (free, direct install, no Play Store)

If he wants a true app icon / launcher entry and an installable APK:

**Option A — PWABuilder (fastest, no local Android SDK)**
1. Open https://www.pwabuilder.com/ and enter the GitHub Pages URL.
2. Choose **Android** → **Package for Android**.
3. Download the generated signed APK (or the TWA project).
4. Send the APK to the phone and install it (Android allows "Install unknown
   apps" for the file manager / browser used).
No card, no developer fee.

**Option B — Capacitor wrapper (full control, 100% local, free)**
1. In a new folder: `npm init -y` then
   `npm i @capacitor/core @capacitor/cli @capacitor/android`.
2. `npx cap init "Moaz Voice" com.nile.moazvoice --web-dir=www`.
3. Copy `dist/Moaz Voice.html` into `www/index.html` (fully self-contained).
4. `npx cap add android` → `npx cap sync`.
5. Open `android/` in **Android Studio** (free) and **Build → Generate Signed
   Bundle / APK**, or run `./gradlew assembleDebug`.
6. Copy `app-debug.apk` to the phone and install.

Both options keep the exact same app; no code changes needed because the
Windows single-file build is already self-contained.

## Phase 3 — Google Play (only if distribution is required)

Play Store requires a **one-time $25 developer account** — the only step in
this plan with a cost. Use a **Trusted Web Activity (TWA)** via Bubblewrap:

```bash
npm i -g @bubblewrap/cli
bubblewrap init --manifest=https://hatemshalaby15071979.github.io/moaz-voice/manifest.json
bubblewrap build
bubblewrap install
```

Then upload the generated AAB to Play Console. Skip this unless Moaz
specifically needs the Play Store listing.

## Notes / constraints (honest)

- **Microphone**: Android Web Speech API works in Chrome. `ar-EG` recognition
  quality varies by device; typing always works as fallback.
- **Mic permission**: the app never asks for the microphone on load. It only
  enumerates the available inputs, and the browser is asked for access the first
  time you press **"افتح الميك ده"** (or 🔄) in the Settings tab — so a first-time
  visitor is not ambushed by a permission dialog before they even start talking.
- **iPhone / iPad (same PWA)**: Safari requires a real user tap to open the
  microphone and requires **HTTPS** (the GitHub Pages URL qualifies; `file://`
  and plain `http://` do not). The app shows this guidance inline when it detects
  iOS. Android Chrome on the HTTPS URL has no such restriction.
- **Best voice**: studio-grade Egyptian Arabic requires the free Gemini key;
  without it the bundled Arabic clips still speak.
- **Offline**: after the first online load, the PWA caches app + audio; the
  single-file APK build is offline from the first launch.
- **Updates**: hosted PWA updates automatically on push to `master`. An APK
  needs a new release and reinstall unless Phase 1 is used.

## Recommendation

Give Moaz **Phase 1 today** (install from the HTTPS link) and the Windows
single-file from the GitHub release. Build the **Phase 2 APK** only if he says
he wants a phone app icon / offline-from-first-launch. Skip Play Store unless
required.
