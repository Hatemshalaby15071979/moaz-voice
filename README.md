# NileVoice — Voice-First Campaign Agent for Moaz

Single-user desktop webapp + installable PWA for **Moaz**, the junior marketing
executive who just took ownership of his first campaign at **Nile Real Estate
(@nilerestate)**. Moaz has **severe eye fatigue** and finds numbers/fonts hard —
so the entire experience runs on **listening and speaking**, with a big,
high-contrast, color-coded visual fallback.

> Built 2026-12-14, replacing a previous failed attempt (app that asked for an
> API key, then silently did nothing). This version: **offline-first brain +
> visible connection test** — a failure is always shown, never silent.

## Run it

```bash
# from this folder
python3 -m http.server 8000
# open http://localhost:8000
```

Or open `index.html` directly (everything is vanilla JS, no build step).
Voice features (STT) require Chrome/Edge on a secure origin — `localhost`
counts; on a phone use `https` when you deploy it (see Deploy below).

## What Moaz gets

| Tab | What it does |
|-----|--------------|
| 🎙️ **الوكيل (Agent)** | Big voice orb: tap → speak (Egyptian Arabic STT) → the agent answers **out loud** (agent name shown in UI: **NILE VOICE**). Quick intents: "where I stand", "next step", "daily brief", "listen to full plan". Chat fallback for typing. **Gemini API key + visible "test connection" button** — the fix for the old silent failure. |
| 🧠 **النبض (Pulse)** | Big colored KPIs (budget / spent / qualified / reply-time), Meta-CSV import, and the **self-evaluating loop**: observe → self-critique → propose action → Moaz approves or rejects (his decision is logged). |
| 📞 **العملاء (Leads)** | 5-point triage (A hot / B nurture / C noise), one-tap WhatsApp deep-link per lead, "add lead + coach me" voice. |
| 🔐 **الصوت (Vault)** | Voice settings (ar-EG voices, rate, pitch), agent actions (**web search, create file, prep WhatsApp message, spoken report**), JSON backup, and **AES-256-GCM PIN-encrypted storage** of leads + API key + decisions. |

Always-available (no API key needed):
- **Eyes-closed mode** (👁️): black screen, giant orb, voice-only — rest the eyes.
- **Hands-free loop**: agent speaks → mic auto-reopens.
- **XL text toggle** (أ+): bumps base font 20px → 24px.
- Campaign **knowledge base** baked in: R5 hero offer, CPL band 100–250 EGP,
  5-min SLA, +20% scale rule, kill rule, Arabic scripts/objections/ideas.

### The campaign brain (offline)
- 5-phase 90-day plan (Foundation → Build → Launch → Optimize → Systemize/Expat)
- Kill rule: 2× target CPQL for 3 days with 0 qualified → kill the ad
- Scale rule: +20% max, only after 3 stable days and reply < 15 min
- Triage: Tier A = call now; B = brochure + 24h follow-up; C = don't chase

## Files

```
index.html   app shell + big-type accessible UI (Arabic RTL labels, LTR layout)
app.js       everything: state, KB, voice STT/TTS, offline brain, Gemini layer,
             AES-256 vault, CSV import, file export, WhatsApp links
sw.js        PWA service worker (offline shell cache)
manifest.json PWA manifest (installable on Android/iOS)
icon-*.png   PWA icons
.claude/product-marketing-context.md   marketing context for Moaz (validated 95/100)
```

## Make it "real" (optional upgrades)

1. **Deploy the PWA to HTTPS** (GitHub Pages / Netlify / Vercel) so Moaz can
   install it on his phone and use mic on cellular data. Service worker +
   manifest are already in place.
2. **Real web research**: the web-search action currently opens Google results
   in a new tab + (with a Gemini key) summarizes from model knowledge. For
   true live results, add a small backend proxy that runs a search API —
   the UI slot is already there (`actSearch` in `app.js`).
3. **Excel/Word editing**: file *creation* (CSV/JSON/txt report) works today.
   For in-browser .xlsx/.docx editing, drop in SheetJS + docx libs and point
   `actFile` at them.
4. **Email sending**: `actWa` covers WhatsApp; for email, add an SMTP backend
   or a Mailgun/Resend key on a small server.

## Known browser limits (honest)

- Web Speech STT works best on Chrome/Edge; ar-EG recognition quality varies by
  device. Typing always works.
- `speechSynthesis` voices depend on the OS — the voice picker lists whatever
  the device offers and prefers Arabic voices automatically.
- Everything (leads, key, decisions) lives in **localStorage** — clearing
  browser data wipes it, so the weekly JSON backup button exists for a reason.
