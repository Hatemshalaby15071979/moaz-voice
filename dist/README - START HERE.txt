MOAZ VOICE - WINDOWS EDITION (one click)
=========================================

HOW TO START
1. Unzip this folder anywhere (Desktop is fine).
2. Double-click "Moaz Voice.bat".
   It opens "Moaz Voice.html" in your default browser automatically.
   You can also double-click the HTML file directly - same result.

WHAT WORKS IMMEDIATELY (no key, no internet, no account)
- Natural Egyptian-Arabic voice guidance from bundled audio.
- Voice microphone (Chrome/Edge required; speak in ar-EG).
- Daily brief, where-I-stand, next step, 6-chapter plan, 2027 market context,
  lead triage, Meta CSV import, decision log, encrypted PIN vault, JSON backup.
- Just talk: "صرفت 1500" then "الرد 4 دقائق" - the agent follows up.

MICROPHONE - WHAT TO EXPECT
- Opening the app does NOT ask for microphone permission. The browser asks
  only when you press "افتح الميك ده" in the Settings tab.
- Picking a microphone changes playback and the level meter only. Speech
  recognition always uses the system default mic - the browser's
  SpeechRecognition API does not accept a device id.
- The level meter is a relative indicator (is the mic live?), not a dBFS
  reading.
- Closing the tab releases the microphone automatically.

OPTIONAL (best voice quality, free, no credit card)
1. Open aistudio.google.com/app/apikey in Chrome/Edge.
2. Sign in with a Google account, click "Create API key", copy it.
3. In the app, go to the Settings tab, paste the key, select
   "Gemini 3.8 Flash TTS" and press "اختبر الصوت والاتصال".
4. Now every spoken turn uses studio-grade Egyptian Arabic from Google's
   free tier. No card or payment details are requested.

TROUBLESHOOTING
- Voice not heard: use Chrome or Edge, allow audio, check system volume.
- Microphone not working: allow site access when the browser asks. The
  microphone needs either localhost/HTTPS or a browser that allows file://.
  The prompt appears only when you press "افتح الميك ده" - not on open.
- Typing always works if the mic is unavailable.

Online version / installable PWA for phone:
https://hatemshalaby15071979.github.io/moaz-voice/

