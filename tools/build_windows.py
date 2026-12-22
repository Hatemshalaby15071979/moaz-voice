#!/usr/bin/env python3
"""
Build the one-click Windows edition: a SINGLE self-contained HTML file.
Everything (app code, CSS, Arabic voice clips, icons) is embedded as data URIs,
so Moaz just double-clicks it and it opens in his default browser — no server,
no install, no API key, no internet needed for the core.

Output:
  dist/Moaz Voice.html      <- double-click this
  dist/Moaz Voice.bat       <- optional launcher (starts default browser)
  dist/README - START HERE.txt
"""
import base64
import json
import os
import re
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')
os.makedirs(DIST, exist_ok=True)

html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
app = open(os.path.join(ROOT, 'app.js'), encoding='utf-8').read()
manifest = json.load(open(os.path.join(ROOT, 'voice', 'manifest.json'), encoding='utf-8'))

# Embed every audio clip as a data URI.
embedded = dict(manifest)
embedded['clips'] = {}
embedded['numbers'] = {}
for group in ('clips', 'numbers'):
    for key, fname in manifest[group].items():
        path = os.path.join(ROOT, 'voice', 'clips', fname)
        with open(path, 'rb') as f:
            b64 = base64.b64encode(f.read()).decode('ascii')
        embedded[group][key] = 'data:audio/mp3;base64,' + b64

manifest_json = json.dumps(embedded, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
app_safe = app.replace('</script>', '<\\/script>')

# Inline app code and embedded manifest; strip things that need a web server.
html = html.replace('<script src="app.js"></script>',
                    '<script>window.__EMBEDDED_VOICE__=' + manifest_json + ';</script>\n<script>' + app_safe + '</script>')
html = re.sub(r'<script>if\s*\(\'serviceWorker\' in navigator\)[\s\S]*?</script>', '', html)
html = re.sub(r'<link rel="(?:manifest|icon|apple-touch-icon|preconnect)"[^>]*>', '', html)
html = re.sub(r'<link href="https://fonts\.googleapis\.com[^>]*>', '', html)

out_html = os.path.join(DIST, 'Moaz Voice.html')
with open(out_html, 'w', encoding='utf-8') as f:
    f.write(html)

bat = '''@echo off
chcp 65001 >nul
title Moaz Voice
echo Starting Moaz Voice in your default browser...
start "" "%~dp0Moaz Voice.html"
echo.
echo If the app opened, you can close this window.
echo Keep "Moaz Voice.html" wherever you like - it works offline.
timeout /t 6 >nul
'''
with open(os.path.join(DIST, 'Moaz Voice.bat'), 'w', encoding='utf-8') as f:
    f.write(bat)

readme = '''MOAZ VOICE - WINDOWS EDITION (one click)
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

'''
with open(os.path.join(DIST, 'README - START HERE.txt'), 'w', encoding='utf-8') as f:
    f.write(readme)

size = os.path.getsize(out_html)
print(f'Built {out_html} ({size/1024/1024:.2f} MB)')

# Release asset: the same three files, zipped. Built here so the archive can
# never drift from the HTML next to it.
zip_path = os.path.join(DIST, 'MoazVoice-Windows.zip')
with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as z:
    for name in ('Moaz Voice.html', 'Moaz Voice.bat', 'README - START HERE.txt'):
        z.write(os.path.join(DIST, name), name)
print(f'Built {zip_path} ({os.path.getsize(zip_path)/1024/1024:.2f} MB)')

